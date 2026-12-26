/**
 * replay.js — Senaryo Kaydı (TelemetryRecorder) & Zaman Çizelgesi Geri Oynatma (ReplayPlayer)
 *
 * Mod B (Şerit Takibi, LiDAR ve Waypoint Editor) ile tam uyumlu:
 *  - Ayarlanabilir örnekleme hızıyla (20 Hz / 30 Hz) bellek içi telemetri kaydı
 *  - Kompakt LiDAR menzil kaydı ve geri oynatmada birebir ışın rekonstrüksiyonu
 *  - AEB ve kritik CTE olay işaretleyicileri (Event Markers)
 *  - Kayıt özet analizi (RMSE, Maks Hata, Maks Hız, Toplam Süre, AEB Sayısı)
 *  - CSV ve JSON Sim-Bag Dışa/İçe Aktarma
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  const CTE_EVENT_THRESHOLD = 1.2; // Turuncu olay işaretleyicisi için kritik CTE eşiği (m)

  /**
   * Süreyi mm:ss.d formatında biçimlendirir (ör. 00:14.2)
   */
  function formatTime(seconds) {
    const s = Math.max(0, seconds);
    const mins = Math.floor(s / 60);
    const rem = s - mins * 60;
    return `${String(mins).padStart(2, "0")}:${rem.toFixed(1).padStart(4, "0")}`;
  }

  /**
   * =========================================================================
   * 1. Telemetri Kaydedici (TelemetryRecorder)
   * =========================================================================
   */
  class TelemetryRecorder {
    constructor(sampleHz = 30) {
      this.sampleHz = sampleHz;
      this.isRecording = false;
      this.recordedFrames = [];
      this.metadata = null;
      this._startTime = 0;
      this._lastSampleTime = -Infinity;
    }

    setSampleHz(hz) {
      this.sampleHz = hz === 20 ? 20 : 30;
    }

    /**
     * Yeni kayıt oturumu başlatır ve parkur/engel/sensör üst verisini yakalar.
     */
    start(state) {
      this.isRecording = true;
      this.recordedFrames = [];
      this._startTime = state.simTime;
      this._lastSampleTime = -Infinity;

      this.metadata = {
        sampleHz: this.sampleHz,
        roadProfile: state.lateral.roadProfile,
        wheelbase: state.lateral.wheelbase,
        maxSteer: state.lateral.maxSteer,
        customClosedLoop: state.waypointEditor.closedLoop,
        customWaypoints: state.waypointEditor.waypoints.map((p) => ({
          x: Number(p.x.toFixed(3)),
          y: Number(p.y.toFixed(3)),
        })),
        obstacles: state.obstacles.obstacles.map((o) => ({
          type: o.type,
          x: Number(o.x.toFixed(3)),
          y: Number(o.y.toFixed(3)),
          heading: Number((o.heading || 0).toFixed(4)),
        })),
        lidarConfig: {
          enabled: state.lidar.enabled,
          fovDeg: state.lidar.fovDeg,
          maxRange: state.lidar.maxRange,
          numRays: state.lidar.numRays,
          noiseStd: state.lidar.noiseStd,
          aebDistance: state.perception.aebDistance,
        },
      };
    }

    /**
     * Kaydı sonlandırır ve oynatmaya hazır bag paketini döndürür.
     */
    stop() {
      this.isRecording = false;
      return {
        metadata: this.metadata,
        frames: this.recordedFrames,
      };
    }

    getDuration() {
      if (this.recordedFrames.length === 0) return 0;
      return this.recordedFrames[this.recordedFrames.length - 1].timestamp;
    }

    /**
     * Örnekleme periyodu (1 / sampleHz) dolduğunda mevcut kareyi kaydeder.
     */
    captureIfDue(state, latestSample) {
      if (!this.isRecording || state.mode !== "lateral") return;
      const relTime = Math.max(0, state.simTime - this._startTime);
      const minInterval = 1 / this.sampleHz;
      if (relTime - this._lastSampleTime < minInterval - 1e-4) return;
      this._lastSampleTime = relTime;

      const v = state.lateral;
      const l = state.lidar;
      const p = state.perception;
      const dbg = state.lateralDebug;

      const headingErr =
        dbg && dbg.algo === "stanley"
          ? dbg.headingError
          : dbg && dbg.algo === "pure_pursuit"
          ? dbg.alpha
          : ns.wrapAngle(v.findClosestPointOnPath(v.x, v.y).pathHeading - v.psi);

      // Kompakt LiDAR menzil dizisi (boşluğa giden ışınlar null, vuruşlar 2 ondalık)
      const lidarRanges = l.enabled
        ? l.rays.map((r) => (r.hit ? Number(r.dist.toFixed(2)) : null))
        : [];

      const frame = {
        timestamp: Number(relTime.toFixed(4)),
        x: Number(v.x.toFixed(3)),
        y: Number(v.y.toFixed(3)),
        yaw: Number(v.psi.toFixed(4)),
        v: Number(v.speed.toFixed(3)),
        steer_angle: Number(v.steerAngle.toFixed(4)),
        steer_rate_deg: Number(v.steerRateDeg.toFixed(2)),
        cross_track_error: Number(v.getCrossTrackError().toFixed(4)),
        heading_error: Number(headingErr.toFixed(4)),
        target_speed: Number(state.desiredLateralSpeed.toFixed(2)),
        active_controller: state.lateralAlgo,
        aeb_active: Boolean(p.aebActive),
        avoidance_active: Boolean(p.avoidanceActive),
        lateral_offset: Number(v.lateralOffset.toFixed(3)),
        min_obstacle_dist: Number.isFinite(l.minDist) ? Number(l.minDist.toFixed(2)) : null,
        min_obstacle_angle: Number.isFinite(l.minDist) ? Number(l.minAngleDeg.toFixed(1)) : 0,
        ttc: Number.isFinite(l.ttc) && l.ttc < 99 ? Number(l.ttc.toFixed(2)) : null,
        lidar_ranges: lidarRanges,
        ref_y: Number((latestSample ? latestSample.setpoint : v.getReferenceY(v.x)).toFixed(3)),
        measured_y: Number((latestSample ? latestSample.measured : v.y).toFixed(3)),
        params: {
          kp: Number(state.pid.kp.toFixed(3)),
          ki: Number(state.pid.ki.toFixed(3)),
          kd: Number(state.pid.kd.toFixed(3)),
          ld: Number(state.purePursuit.getEffectiveLookahead(v.speed).toFixed(2)),
          k: Number(state.stanley.gain.toFixed(2)),
          ks: Number(state.stanley.softening.toFixed(2)),
        },
        pid_terms: {
          p: Number((latestSample ? latestSample.p : 0).toFixed(4)),
          i: Number((latestSample ? latestSample.i : 0).toFixed(4)),
          d: Number((latestSample ? latestSample.d : 0).toFixed(4)),
        },
      };

      this.recordedFrames.push(frame);
      // Bellek sızıntısı koruması: maksimum 9000 kare (~5 dk @ 30 Hz)
      if (this.recordedFrames.length > 9000) {
        this.recordedFrames.shift();
      }
    }

    /**
     * Kaydedilen karelerden hızlı analiz özetini ve olay işaretleyicilerini hesaplar.
     */
    static analyzeBag(frames) {
      if (!frames || frames.length === 0) {
        return {
          summary: {
            rmse: 0,
            maxCte: 0,
            maxSpeed: 0,
            duration: 0,
            aebCount: 0,
          },
          events: [],
        };
      }

      let sumSqCte = 0;
      let maxCte = 0;
      let maxSpeed = 0;
      let aebCount = 0;
      let prevAeb = false;
      let prevHighCte = false;
      const events = [];

      const total = frames.length;
      const denom = Math.max(1, total - 1);

      for (let i = 0; i < total; i++) {
        const f = frames[i];
        const absCte = Math.abs(f.cross_track_error || 0);
        sumSqCte += absCte * absCte;
        if (absCte > maxCte) maxCte = absCte;
        if ((f.v || 0) > maxSpeed) maxSpeed = f.v;

        const isAeb = Boolean(f.aeb_active);
        if (isAeb && !prevAeb) {
          aebCount++;
          events.push({ index: i, frac: i / denom, type: "aeb" });
        }
        prevAeb = isAeb;

        const isHighCte = absCte >= CTE_EVENT_THRESHOLD;
        if (isHighCte && !prevHighCte) {
          events.push({ index: i, frac: i / denom, type: "cte" });
        }
        prevHighCte = isHighCte;
      }

      return {
        summary: {
          rmse: Math.sqrt(sumSqCte / total),
          maxCte,
          maxSpeed,
          duration: frames[total - 1].timestamp || 0,
          aebCount,
        },
        events,
      };
    }

    /**
     * Kaydedilen tüm sürüş verilerini CSV formatında dışa aktarır:
     * index,timestamp,x,y,yaw,v,steer_angle,cte,heading_error,controller,min_dist,aeb
     */
    static exportCSV(frames) {
      const lines = [
        "index,timestamp,x,y,yaw,v,steer_angle,cte,heading_error,controller,min_dist,aeb",
      ];
      for (let i = 0; i < frames.length; i++) {
        const f = frames[i];
        lines.push(
          [
            i,
            (f.timestamp ?? 0).toFixed(4),
            (f.x ?? 0).toFixed(4),
            (f.y ?? 0).toFixed(4),
            (f.yaw ?? 0).toFixed(5),
            (f.v ?? 0).toFixed(3),
            (f.steer_angle ?? 0).toFixed(5),
            (f.cross_track_error ?? 0).toFixed(4),
            (f.heading_error ?? 0).toFixed(5),
            f.active_controller || "pid",
            f.min_obstacle_dist !== null && f.min_obstacle_dist !== undefined
              ? f.min_obstacle_dist.toFixed(2)
              : "",
            f.aeb_active ? 1 : 0,
          ].join(",")
        );
      }
      return lines.join("\n") + "\n";
    }

    /**
     * Parkur, engeller ve tüm zaman damgalı kareleri tek bir JSON sim-bag olarak üretir.
     */
    static exportBagJSON(metadata, frames) {
      return JSON.stringify(
        {
          format: "pid-simulator-bag-v1",
          createdAt: new Date().toISOString(),
          metadata,
          frames,
        },
        null,
        2
      );
    }

    /**
     * JSON sim-bag metnini ayrıştırıp doğrular.
     */
    static importBagJSON(jsonText) {
      const data = JSON.parse(jsonText);
      if (!data || !Array.isArray(data.frames) || data.frames.length === 0) {
        throw new Error("Geçersiz sim-bag dosyası (frames dizisi boş veya eksik).");
      }
      return {
        metadata: data.metadata || {},
        frames: data.frames,
      };
    }
  }

  /**
   * =========================================================================
   * 2. Zaman Çizelgesi Geri Oynatıcı (ReplayPlayer)
   * =========================================================================
   */
  class ReplayPlayer {
    constructor() {
      this.active = false;
      this.playing = false;
      this.speed = 1.0; // 0.25 | 0.5 | 1 | 2
      this.metadata = null;
      this.frames = [];
      this.currentIndex = 0;
      this.playheadTime = 0;
      this.summary = { rmse: 0, maxCte: 0, maxSpeed: 0, duration: 0, aebCount: 0 };
      this.events = [];
    }

    /**
     * Bir bag paketini yükler ve Replay modunu etkinleştirir.
     */
    load(bag) {
      this.metadata = bag.metadata || {};
      this.frames = bag.frames || [];
      this.currentIndex = 0;
      this.playheadTime = this.frames.length > 0 ? this.frames[0].timestamp : 0;
      this.active = this.frames.length > 0;
      this.playing = false;

      const analysis = TelemetryRecorder.analyzeBag(this.frames);
      this.summary = analysis.summary;
      this.events = analysis.events;
    }

    close() {
      this.active = false;
      this.playing = false;
    }

    setSpeed(mult) {
      this.speed = mult;
    }

    togglePlay() {
      if (!this.active || this.frames.length === 0) return;
      if (this.currentIndex >= this.frames.length - 1) {
        this.seekIndex(0);
      }
      this.playing = !this.playing;
    }

    seekIndex(idx) {
      if (this.frames.length === 0) return;
      this.currentIndex = Math.max(0, Math.min(this.frames.length - 1, Math.round(idx)));
      this.playheadTime = this.frames[this.currentIndex].timestamp;
    }

    seekFraction(frac) {
      if (this.frames.length === 0) return;
      const clamped = Math.max(0, Math.min(1, frac));
      this.seekIndex(clamped * (this.frames.length - 1));
    }

    stepFrame(delta) {
      this.playing = false;
      this.seekIndex(this.currentIndex + delta);
    }

    /**
     * Oynatma aktifse gerçek çerçeve süresine (dt * speed) göre imleci ilerletir.
     */
    advance(dt) {
      if (!this.active || !this.playing || this.frames.length < 2) return;
      this.playheadTime += dt * this.speed;

      const lastTime = this.frames[this.frames.length - 1].timestamp;
      if (this.playheadTime >= lastTime) {
        this.playheadTime = lastTime;
        this.currentIndex = this.frames.length - 1;
        this.playing = false;
        return;
      }

      while (
        this.currentIndex < this.frames.length - 1 &&
        this.frames[this.currentIndex + 1].timestamp <= this.playheadTime
      ) {
        this.currentIndex++;
      }
    }

    getCurrentFrame() {
      if (!this.active || this.frames.length === 0) return null;
      return this.frames[this.currentIndex];
    }

    /**
     * Seçili karedeki durumu Canvas ve LiDAR katmanına birebir uygular
     * (canlı fizik motoru çalıştırılmadan saf görselleştirme durumunu günceller).
     */
    applyFrameToState(state) {
      const f = this.getCurrentFrame();
      if (!f) return null;

      const v = state.lateral;
      v.x = f.x;
      v.y = f.y;
      v.psi = f.yaw;
      v.speed = f.v;
      v.steerAngle = f.steer_angle;
      v.steerRateDeg = f.steer_rate_deg || 0;
      v.lateralOffset = f.lateral_offset || 0;
      v.disturbanceTimer = 0;

      // İz geçmişini mevcut kareye kadar yeniden kur
      const startTrail = Math.max(0, this.currentIndex - 220);
      v.trail = [];
      for (let i = startTrail; i <= this.currentIndex; i++) {
        v.trail.push({ x: this.frames[i].x, y: this.frames[i].y });
      }

      // Güvenlik / AEB / Kaçınma durumu
      state.perception.aebActive = Boolean(f.aeb_active);
      state.perception.avoidanceActive = Boolean(f.avoidance_active);
      state.simTime = f.timestamp;
      state.lateralDebug = null;

      // Kaydedilmiş kompakt LiDAR ışınlarını yeniden oluştur
      const l = state.lidar;
      const cfg = (this.metadata && this.metadata.lidarConfig) || {};
      const fovDeg = cfg.fovDeg ?? l.fovDeg;
      const maxRange = cfg.maxRange ?? l.maxRange;
      const ranges = Array.isArray(f.lidar_ranges) ? f.lidar_ranges : [];

      const bumperOffset = v.wheelbase * 0.5 + 0.65;
      const ox = v.x + bumperOffset * Math.cos(v.psi);
      const oy = v.y + bumperOffset * Math.sin(v.psi);
      l.origin = { x: ox, y: oy };
      l.rays = [];
      l.minDist = f.min_obstacle_dist !== null && f.min_obstacle_dist !== undefined ? f.min_obstacle_dist : Infinity;
      l.minAngleDeg = f.min_obstacle_angle || 0;
      l.ttc = f.ttc !== null && f.ttc !== undefined ? f.ttc : Infinity;

      if (ranges.length > 0) {
        const fovRad = (fovDeg * Math.PI) / 180;
        const startA = -fovRad * 0.5;
        const step = ranges.length > 1 ? fovRad / (ranges.length - 1) : 0;
        for (let i = 0; i < ranges.length; i++) {
          const angleRel = startA + i * step;
          const angleWorld = v.psi + angleRel;
          const hit = ranges[i] !== null && ranges[i] !== undefined;
          const dist = hit ? ranges[i] : maxRange;
          l.rays.push({
            angleRel,
            angleWorld,
            dist,
            rawDist: dist,
            hit,
            hitX: ox + Math.cos(angleWorld) * dist,
            hitY: oy + Math.sin(angleWorld) * dist,
          });
        }
      }

      return f;
    }
  }

  ns.formatTime = formatTime;
  ns.TelemetryRecorder = TelemetryRecorder;
  ns.ReplayPlayer = ReplayPlayer;
})(window.PIDSim);

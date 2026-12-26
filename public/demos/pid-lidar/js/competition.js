/**
 * competition.js — TEKNOFEST Yarışma Görev Objeleri & Otomatik Puan Kartı (Scorecard)
 *
 * Görev Objeleri:
 *  - Trafik Işığı (Kırmızı / Sarı / Yeşil otomatik veya manuel döngü + durma çizgisi)
 *  - Durak Alanı (2.5 sn yolcu indir/bindir beklemesi + tamamlanma onayı)
 *
 * Otomatik Değerlendirme (100 üzerinden):
 *  - Çarpışma (-30), Kırmızı Işık İhlali (-25), Şerit İhlali (-4/sn), Konfor İhlali (-5)
 *  - Durak Tamamlama (+10 bonus, tavan 100) -> GEÇTİ (>=70 & 0 çarpışma) / KALDI
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  const LIGHT_DURATIONS = {
    red: 5.0,
    yellow: 1.5,
    green: 6.0,
  };

  class CompetitionManager {
    constructor() {
      this.autoMissionControl = true; // Otonom araç kırmızı ışıkta ve durakta dursun mu?
      this.trafficLights = [];        // { x, y, heading, state: 'red'|'yellow'|'green', timer, passed }
      this.busStops = [];             // { x, y, heading, length, completed, waitTimer }

      this.activeBanner = null;       // Tuvalde gösterilecek görev durumu etiketi
      this.resetScore();
    }

    resetScore() {
      this.score = 100;
      this.collisions = 0;
      this.laneViolationSec = 0;
      this.redLightViolations = 0;
      this.stopsCompleted = 0;
      this.comfortPenaltyApplied = false;
      this._collisionCooldown = 0;
      this.activeBanner = null;

      for (const tl of this.trafficLights) {
        tl.passed = false;
      }
      for (const st of this.busStops) {
        st.completed = false;
        st.waitTimer = 0;
      }
    }

    clear() {
      this.trafficLights.length = 0;
      this.busStops.length = 0;
      this.resetScore();
    }

    /**
     * Mevcut parkura tam bir TEKNOFEST sınav senaryosu yerleştirir:
     *  - 1 Trafik Işığı (başlangıçta Kırmızı — otonom duruş testi için)
     *  - 1 Durak Alanı (2.5 sn bekleme)
     *  - Opsiyonel 1 trafik konisi (engel yönetimiyle birlikte)
     */
    loadTeknofestScenario(vehicle, obstacleManager) {
      this.clear();

      if (vehicle.roadProfile === "custom" && vehicle.customPath && vehicle.customPath.length >= 20) {
        const path = vehicle.customPath;
        const pLight = path[Math.floor(path.length * 0.22)];
        const pStop = path[Math.floor(path.length * 0.52)];
        const pObs = path[Math.floor(path.length * 0.75)];

        this.trafficLights.push({
          x: pLight.x,
          y: pLight.y,
          heading: pLight.yaw,
          state: "red",
          timer: 4.5,
          passed: false,
        });
        this.busStops.push({
          x: pStop.x,
          y: pStop.y,
          heading: pStop.yaw,
          length: 6.0,
          completed: false,
          waitTimer: 0,
        });
        if (obstacleManager) {
          obstacleManager.clear();
          obstacleManager.addObstacle(pObs.x, pObs.y, "cone", 0);
        }
        return;
      }

      // Standart parkurlar (sine / sharp_s / step)
      const baseX = vehicle.x;
      const xLight = baseX + 24;
      const xStop = baseX + 52;
      const xObs = baseX + 78;

      this.trafficLights.push({
        x: xLight,
        y: vehicle.getBaseReferenceY(xLight),
        heading: vehicle.getReferenceHeading(xLight),
        state: "red",
        timer: 4.5,
        passed: false,
      });

      this.busStops.push({
        x: xStop,
        y: vehicle.getBaseReferenceY(xStop),
        heading: vehicle.getReferenceHeading(xStop),
        length: 6.0,
        completed: false,
        waitTimer: 0,
      });

      if (obstacleManager) {
        obstacleManager.clear();
        obstacleManager.addObstacle(xObs, vehicle.getBaseReferenceY(xObs), "cone", 0);
      }
    }

    /**
     * Tüm trafik ışıklarının rengini manuel olarak Kırmızı <-> Yeşil çevirir.
     */
    toggleLights() {
      for (const tl of this.trafficLights) {
        tl.state = tl.state === "green" ? "red" : "green";
        tl.timer = LIGHT_DURATIONS[tl.state];
      }
    }

    /**
     * Her fizik adımında trafik ışıklarını, durak beklemesini, çarpışma/şerit/ışık
     * ihlallerini ve görev hız sınırını (mustStop) hesaplar.
     *
     * @returns {object} - { mustStop: boolean, speedCap: number|null, telemetry: object }
     */
    step(vehicle, obstacles, dt) {
      this.activeBanner = null;
      if (this._collisionCooldown > 0) {
        this._collisionCooldown = Math.max(0, this._collisionCooldown - dt);
      }

      // 1. Trafik ışığı zamanlayıcıları
      let mustStop = false;
      let speedCap = null;
      let nearestLightState = "none";
      let nearestLightDist = Infinity;

      for (const tl of this.trafficLights) {
        tl.timer -= dt;
        if (tl.timer <= 0) {
          if (tl.state === "red") tl.state = "green";
          else if (tl.state === "green") tl.state = "yellow";
          else tl.state = "red";
          tl.timer = LIGHT_DURATIONS[tl.state];
        }

        const dx = tl.x - vehicle.x;
        const dy = tl.y - vehicle.y;
        const dist = Math.hypot(dx, dy);
        // Aracın burnu yönünde ışığa olan ileri projeksiyon
        const fwd = dx * Math.cos(vehicle.psi) + dy * Math.sin(vehicle.psi);

        if (fwd > -2 && dist < nearestLightDist) {
          nearestLightDist = dist;
          nearestLightState = tl.state;
        }

        // Otonom duruş kontrolü: Kırmızı/Sarı ışık önümüzde 1.5–12 m aralığındaysa yavaşla/dur
        if (this.autoMissionControl && (tl.state === "red" || tl.state === "yellow")) {
          if (fwd > 1.2 && fwd < 12.0 && dist < 13.0) {
            if (fwd <= 3.6) {
              mustStop = true;
              this.activeBanner = `🚦 ${tl.state === "red" ? "KIRMIZI" : "SARI"} IŞIK — BEKLENİYOR`;
            } else {
              const cap = Math.max(1.5, (fwd - 3.0) * 1.1);
              speedCap = speedCap === null ? cap : Math.min(speedCap, cap);
            }
          }
        }

        // Kırmızı ışık ihlali tespiti: Kırmızı yanarken durma çizgisini (fwd < 0.4) geçerse
        if (!tl.passed && dist < 4.5 && fwd < 0.4 && fwd > -2.5) {
          tl.passed = true;
          if (tl.state === "red" && vehicle.speed > 0.8) {
            this.redLightViolations++;
            this.score = Math.max(0, this.score - 25);
          }
        }
      }

      // 2. Durak Alanı (Bus Stop) kontrolü
      let nearestStopDist = Infinity;
      for (const st of this.busStops) {
        const dx = st.x - vehicle.x;
        const dy = st.y - vehicle.y;
        const dist = Math.hypot(dx, dy);
        if (!st.completed && dist < nearestStopDist) {
          nearestStopDist = dist;
        }

        if (st.completed) continue;

        const fwd = dx * Math.cos(vehicle.psi) + dy * Math.sin(vehicle.psi);
        if (this.autoMissionControl && fwd > -1.5 && fwd < 10.0 && dist < 11.0) {
          if (dist <= 2.4) {
            mustStop = true;
            if (vehicle.speed < 0.5) {
              st.waitTimer += dt;
            }
            const rem = Math.max(0, 2.5 - st.waitTimer);
            this.activeBanner = `🚏 DURAKTA BEKLENİYOR (${rem.toFixed(1)}s)`;
            if (st.waitTimer >= 2.5) {
              st.completed = true;
              this.stopsCompleted++;
              this.score = Math.min(100, this.score + 10);
              this.activeBanner = "✓ DURAK GÖREVİ TAMAMLANDI";
            }
          } else if (fwd > 0) {
            const cap = Math.max(2.0, fwd * 0.9);
            speedCap = speedCap === null ? cap : Math.min(speedCap, cap);
          }
        }
      }

      // 3. Engel Çarpışma Tespiti
      if (this._collisionCooldown <= 0 && obstacles && obstacles.length > 0) {
        for (let i = 0; i < obstacles.length; i++) {
          const o = obstacles[i];
          const hitR = o.type === "car" ? 2.2 : o.radius + 0.95;
          if (Math.hypot(vehicle.x - o.x, vehicle.y - o.y) < hitR) {
            this.collisions++;
            this.score = Math.max(0, this.score - 30);
            this._collisionCooldown = 2.0;
            break;
          }
        }
      }

      // 4. Şerit İhlali (|CTE| > 2.6 m) ve Konfor İhlali (|a_lat| > 5.0 m/s^2)
      const absCte = Math.abs(vehicle.getCrossTrackError());
      if (absCte > 2.6 && vehicle.speed > 0.5) {
        this.laneViolationSec += dt;
        this.score = Math.max(0, this.score - 4.0 * dt);
      }

      if (!this.comfortPenaltyApplied && Math.abs(vehicle.lateralAccel || 0) > 5.0) {
        this.comfortPenaltyApplied = true;
        this.score = Math.max(0, this.score - 5);
      }

      return {
        mustStop,
        speedCap,
        telemetry: {
          traffic_light_state: nearestLightState,
          next_stop_dist: Number.isFinite(nearestStopDist) ? Number(nearestStopDist.toFixed(2)) : null,
          score: Math.round(this.score),
          collisions: this.collisions,
        },
      };
    }

    getSummary() {
      const scoreInt = Math.round(this.score);
      const passed = scoreInt >= 70 && this.collisions === 0;
      return {
        score: scoreInt,
        passed,
        collisions: this.collisions,
        laneViolationSec: this.laneViolationSec,
        redLightViolations: this.redLightViolations,
        stopsCompleted: this.stopsCompleted,
      };
    }
  }

  ns.CompetitionManager = CompetitionManager;
})(window.PIDSim);

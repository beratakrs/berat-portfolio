/**
 * ros_bridge.js — Yerel ROS 2 WebSocket Canlı Telemetri & Harici Kontrol Köprüsü
 *
 * Özellikler:
 *  - Ayarlanabilir yayın frekansı (10 / 20 / 50 Hz) ile Sim -> ROS 2 JSON telemetri yayını
 *  - ROS 2 -> Sim harici kontrol komutları:
 *      * Twist formatı: {"linear_x": ..., "angular_z": ...}
 *      * Doğrudan format: {"steer_angle": ..., "target_speed": ...}
 *  - 500 ms Watchdog güvenliği: komut kesilirse aracı otomatik yavaşlatıp durdurur
 *  - Canlı durum (Bağlı / Bekleniyor / Kopuk) ve RTT ping (ms) ölçümü
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  const WATCHDOG_TIMEOUT_MS = 500; // 500 ms boyunca komut gelmezse güvenli duruş

  class RosBridgeClient {
    constructor(options = {}) {
      this.url = options.url || "ws://127.0.0.1:8765";
      this.publishHz = options.publishHz || 20; // 10 | 20 | 50 Hz
      this.status = "disconnected";             // 'disconnected' | 'connecting' | 'connected' | 'error'
      this.pingMs = null;

      this._ws = null;
      this._lastPublishMs = 0;

      // Harici kontrol komut durumu (ROS 2 -> Sim)
      this.lastCmdTimeMs = 0;
      this.cmdTargetSpeed = 0;
      this.cmdSteerAngle = 0;
      this.cmdLinearX = 0;
      this.cmdAngularZ = 0;
      this.hasReceivedCmd = false;
      this.watchdogTriggered = false;

      // Durum değişikliği geri çağırımı (UI güncellemesi için)
      this.onStatusChange = null;
      // Harici CAN RX çerçevesi geldiğinde çağrılır (CanBusMonitor kaydı için)
      this.onCanRx = null;
    }

    setPublishHz(hz) {
      this.publishHz = [10, 20, 50].includes(hz) ? hz : 20;
    }

    _setStatus(newStatus) {
      this.status = newStatus;
      if (typeof this.onStatusChange === "function") {
        this.onStatusChange(newStatus, this.pingMs);
      }
    }

    isConnected() {
      return this._ws !== null && this._ws.readyState === WebSocket.OPEN;
    }

    /**
     * WebSocket sunucusuna bağlanır.
     */
    connect(url) {
      if (url) this.url = url.trim();
      this.disconnect();

      this._setStatus("connecting");
      try {
        const ws = new WebSocket(this.url);
        this._ws = ws;

        ws.onopen = () => {
          this.pingMs = 0;
          this._setStatus("connected");
        };

        ws.onmessage = (event) => {
          this._handleMessage(event.data);
        };

        ws.onerror = () => {
          this._setStatus("error");
        };

        ws.onclose = () => {
          if (this._ws === ws) {
            this._ws = null;
            this.pingMs = null;
            this._setStatus("disconnected");
          }
        };
      } catch (err) {
        this._setStatus("error");
      }
    }

    /**
     * Bağlantıyı temiz şekilde kapatır.
     */
    disconnect() {
      if (this._ws) {
        const old = this._ws;
        this._ws = null;
        try {
          old.close();
        } catch (_) {
          // yoksay
        }
      }
      this.pingMs = null;
      this.hasReceivedCmd = false;
      this.watchdogTriggered = false;
      this._setStatus("disconnected");
    }

    /**
     * ROS 2 köprüsünden gelen JSON kontrol paketini ayrıştırır.
     */
    _handleMessage(rawData) {
      let msg;
      try {
        msg = JSON.parse(rawData);
      } catch (_) {
        return;
      }
      if (!msg || typeof msg !== "object") return;

      const now = performance.now();

      // Sunucu client_ts geri yansıttıysa gerçek RTT gecikmesini (ms) ölç
      if (Number.isFinite(msg.echo_ts)) {
        const rtt = Math.max(0, now - msg.echo_ts);
        this.pingMs = this.pingMs === null ? rtt : this.pingMs * 0.7 + rtt * 0.3;
      }

      // 0) Ham CAN-Bus RX çerçevesi (ör. 0x201 AUTONOMOUS_CTRL_CMD SocketCAN'dan)
      if (msg.type === "can_rx" && Number.isFinite(msg.id) && Array.isArray(msg.data) && ns.CanDbcCodec) {
        const decoded = ns.CanDbcCodec.decodeFrame(msg.id, msg.data);
        if (typeof this.onCanRx === "function") {
          this.onCanRx(msg.id, msg.data, decoded);
        }
        if (decoded && decoded.id === ns.CAN_IDS.CTRL_CMD && decoded.checksumOk) {
          this.lastCmdTimeMs = now;
          this.hasReceivedCmd = true;
          this.watchdogTriggered = false;
          this.cmdTargetSpeed = decoded.signals.estop ? 0 : decoded.signals.target_speed;
          this.cmdSteerAngle = (decoded.signals.target_steer_deg * Math.PI) / 180;
          this.cmdLinearX = this.cmdTargetSpeed;
          this.cmdAngularZ = 0;
          this._cmdFormat = "direct";
        }
        return;
      }

      // 1) Doğrudan direksiyon + hedef hız formatı
      const hasDirect =
        Number.isFinite(msg.steer_angle) || Number.isFinite(msg.target_speed);
      // 2) ROS 2 geometry_msgs/Twist formatı (linear_x, angular_z)
      const hasTwist =
        Number.isFinite(msg.linear_x) || Number.isFinite(msg.angular_z);

      if (hasDirect || hasTwist) {
        this.lastCmdTimeMs = now;
        this.hasReceivedCmd = true;
        this.watchdogTriggered = false;

        if (hasDirect) {
          if (Number.isFinite(msg.target_speed)) this.cmdTargetSpeed = msg.target_speed;
          if (Number.isFinite(msg.steer_angle)) this.cmdSteerAngle = msg.steer_angle;
          this.cmdLinearX = this.cmdTargetSpeed;
          this.cmdAngularZ = 0;
          this._cmdFormat = "direct";
        } else {
          this.cmdLinearX = Number.isFinite(msg.linear_x) ? msg.linear_x : 0;
          this.cmdAngularZ = Number.isFinite(msg.angular_z) ? msg.angular_z : 0;
          this.cmdTargetSpeed = this.cmdLinearX;
          this._cmdFormat = "twist";
        }
      }
    }

    /**
     * Belirlenen frekansta (10/20/50 Hz) telemetri + LiDAR paketini ROS 2'ye yayınlar.
     */
    publishTelemetryIfDue(state) {
      if (!this.isConnected()) return;
      const now = performance.now();
      const intervalMs = 1000 / this.publishHz;
      if (now - this._lastPublishMs < intervalMs - 1) return;
      this._lastPublishMs = now;

      const v = state.lateral;
      const l = state.lidar;
      const fovRad = (l.fovDeg * Math.PI) / 180;

      const payload = {
        type: "telemetry",
        client_ts: Number(now.toFixed(2)),
        timestamp: Number(state.simTime.toFixed(4)),
        x: Number(v.x.toFixed(3)),
        y: Number(v.y.toFixed(3)),
        yaw: Number(v.psi.toFixed(4)),
        v: Number(v.speed.toFixed(3)),
        steer_angle: Number(v.steerAngle.toFixed(4)),
        cross_track_error: Number(v.getCrossTrackError().toFixed(4)),
        active_controller: state.lateralAlgo,
        competition: state.competitionTelemetry || null,
        frenet_path:
          state.frenet && state.frenet.bestPathPoints.length > 0
            ? state.frenet.bestPathPoints.map((p) => [Number(p.x.toFixed(2)), Number(p.y.toFixed(2))])
            : [],
        lidar: l.enabled
          ? {
              angle_min: Number((-fovRad * 0.5).toFixed(5)),
              angle_max: Number((fovRad * 0.5).toFixed(5)),
              range_max: Number(l.maxRange.toFixed(2)),
              ranges: l.rays.map((r) =>
                r.hit ? Number(r.dist.toFixed(3)) : null
              ),
            }
          : null,
      };

      try {
        this._ws.send(JSON.stringify(payload));
      } catch (_) {
        // Gönderim hatası onclose/onerror tarafından yakalanır
      }
    }

    /**
     * Üretilen sanal CAN çerçevelerini WebSocket üzerinden Python SocketCAN köprüsüne yollar.
     */
    publishCanFrames(frames) {
      if (!this.isConnected() || !frames || frames.length === 0) return;
      try {
        this._ws.send(
          JSON.stringify({
            type: "can_tx",
            frames: frames.map((f) => ({
              id: f.id,
              dlc: f.dlc,
              data: Array.from(f.bytes),
            })),
          })
        );
      } catch (_) {
        // yoksay
      }
    }

    /**
     * Harici Kontrol (ROS 2) modunda direksiyon açısı ve hız hedefini (500 ms Watchdog ile) döndürür.
     *
     * @param {LateralBicycleModel} vehicle
     * @param {number} dt
     * @returns {object} - { steerAngle, targetSpeed, watchdogActive }
     */
    getExternalControl(vehicle, dt) {
      const now = performance.now();
      const ageMs = this.hasReceivedCmd ? now - this.lastCmdTimeMs : Infinity;
      const stale = !this.isConnected() || ageMs > WATCHDOG_TIMEOUT_MS;

      this.watchdogTriggered = stale;

      if (stale) {
        // 500 ms Watchdog: Aracı yumuşak-hızlı biçimde durdur
        const nextSpeed = Math.max(0, vehicle.speed - 14.0 * dt);
        return {
          steerAngle: 0,
          targetSpeed: nextSpeed,
          watchdogActive: true,
        };
      }

      let steer = this.cmdSteerAngle;
      if (this._cmdFormat === "twist") {
        // Twist (v, omega) -> Bisiklet modeli direksiyon açısı: delta = atan(L * omega / v)
        const vRef = Math.max(0.5, Math.abs(this.cmdLinearX || vehicle.speed));
        steer = Math.atan((vehicle.wheelbase * this.cmdAngularZ) / vRef);
      }

      steer = Math.max(-vehicle.maxSteer, Math.min(vehicle.maxSteer, steer));
      const targetSpeed = Math.max(0, Math.min(35, this.cmdTargetSpeed));

      // Hız geçişini yumuşat
      const diff = targetSpeed - vehicle.speed;
      const nextSpeed =
        vehicle.speed + Math.sign(diff) * Math.min(Math.abs(diff), 12.0 * dt);

      return {
        steerAngle: steer,
        targetSpeed: nextSpeed,
        watchdogActive: false,
      };
    }
  }

  ns.RosBridgeClient = RosBridgeClient;
})(window.PIDSim);

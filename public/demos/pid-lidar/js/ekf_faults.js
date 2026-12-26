/**
 * ekf_faults.js — 2D Sensör Füzyonu (EKF) & Tek Tıkla Arıza Enjeksiyonu (Fault Injection)
 *
 * Özellikler:
 *  - PoseEKF       : Tekerlek Odometrisi + IMU (120 Hz tahmin) + GNSS/GPS (5 Hz güncelleme)
 *                    3x3 kovaryans matrisiyle canlı konum tahmini ve 2-sigma belirsizlik yarıçapı
 *  - FaultInjector : CAN paket kaybı (%0/%20/%50), LiDAR körlüğü (1.5s), GPS +0.8m sıçrama
 *                    ve Direksiyon aktüatörü donması (1.2s) arıza testleri
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  /**
   * =========================================================================
   * 1. 2D Genişletilmiş Kalman Filtresi (PoseEKF)
   *    Durum: [x, y, psi]
   * =========================================================================
   */
  class PoseEKF {
    constructor() {
      this.enabled = true;
      this.gpsNoiseStd = 0.2;    // GNSS ölçüm gürültüsü σ (m)
      this.imuDriftDegS = 0.4;   // IMU jiroskop sürüklenmesi (°/s)
      this.gpsRateHz = 5;        // GNSS güncelleme hızı (5 Hz)

      this.x = 0;
      this.y = 0;
      this.psi = 0;

      // 3x3 diyagonal ağırlıklı kovaryans matrisi P (satır-öncelikli)
      this.P = [
        [0.05, 0, 0],
        [0, 0.05, 0],
        [0, 0, 0.02],
      ];

      this.posError = 0;         // ||est - true|| (m)
      this.sigmaXY = 0.22;       // Konum belirsizliği (m)
      this._gpsAccum = 0;
      this._pendingGpsJumpY = 0;
    }

    reset(x = 0, y = 0, psi = 0) {
      this.x = x;
      this.y = y;
      this.psi = psi;
      this.P = [
        [0.04, 0, 0],
        [0, 0.04, 0],
        [0, 0, 0.01],
      ];
      this.posError = 0;
      this.sigmaXY = 0.2;
      this._gpsAccum = 0;
      this._pendingGpsJumpY = 0;
    }

    /**
     * Bir sonraki GNSS ölçümüne anlık multipath sıçraması (+0.8 m) enjekte eder.
     */
    injectGpsJump(magnitudeMeters = 0.8) {
      const sign = Math.random() >= 0.5 ? 1 : -1;
      this._pendingGpsJumpY = sign * magnitudeMeters;
      this._gpsAccum = 1.0; // Bir sonraki adımda hemen GPS güncellemesi tetikle
    }

    /**
     * EKF Tahmin (Odometri + IMU) ve Periyodik GNSS Güncelleme adımı.
     *
     * @param {LateralBicycleModel} vehicle - Gerçek araç durumu (Ground Truth)
     * @param {number} dt                   - Zaman adımı (s)
     */
    update(vehicle, dt) {
      if (!this.enabled) {
        this.x = vehicle.x;
        this.y = vehicle.y;
        this.psi = vehicle.psi;
        this.posError = 0;
        return;
      }

      // 1. TAHMİN ADIMI (Predict): Odometri + IMU drift ile durum ilerletme
      const v = vehicle.speed;
      const L = Math.max(1.2, vehicle.wheelbase);
      const driftRad = (this.imuDriftDegS * Math.PI) / 180;
      const omegaMeas = (v / L) * Math.tan(vehicle.steerAngle) + driftRad;

      this.x += v * Math.cos(this.psi) * dt;
      this.y += v * Math.sin(this.psi) * dt;
      this.psi = ns.wrapAngle(this.psi + omegaMeas * dt);

      // Süreç gürültüsü Q ile kovaryans büyümesi (hıza ve drift'e bağlı)
      const qPos = (0.04 + 0.015 * Math.abs(v)) * dt;
      const qPsi = (0.008 + Math.abs(driftRad) * 0.5) * dt;
      this.P[0][0] += qPos;
      this.P[1][1] += qPos;
      this.P[2][2] += qPsi;

      // 2. GÜNCELLEME ADIMI (Update): 5 Hz GNSS ölçümüyle konum düzeltme
      this._gpsAccum += dt;
      const gpsPeriod = 1 / this.gpsRateHz;
      if (this._gpsAccum >= gpsPeriod) {
        this._gpsAccum = 0;

        const jumpY = this._pendingGpsJumpY;
        this._pendingGpsJumpY = 0;

        const zX = vehicle.x + ns.gaussianRandom() * this.gpsNoiseStd;
        const zY = vehicle.y + ns.gaussianRandom() * this.gpsNoiseStd + jumpY;

        const rVar = Math.max(0.01, this.gpsNoiseStd * this.gpsNoiseStd);
        const kx = this.P[0][0] / (this.P[0][0] + rVar);
        const ky = this.P[1][1] / (this.P[1][1] + rVar);

        this.x += kx * (zX - this.x);
        this.y += ky * (zY - this.y);
        // Yumuşak yönelim düzeltmesi (manyetometre / GNSS course fusion)
        const yawErr = ns.wrapAngle(vehicle.psi - this.psi);
        this.psi = ns.wrapAngle(this.psi + 0.25 * yawErr);

        this.P[0][0] *= 1 - kx;
        this.P[1][1] *= 1 - ky;
        this.P[2][2] *= 0.85;
      }

      this.posError = Math.hypot(this.x - vehicle.x, this.y - vehicle.y);
      this.sigmaXY = Math.sqrt(Math.max(1e-4, this.P[0][0] + this.P[1][1]));
    }
  }

  /**
   * =========================================================================
   * 2. Arıza Enjeksiyon Yöneticisi (FaultInjector)
   * =========================================================================
   */
  class FaultInjector {
    constructor() {
      this.canDropRate = 0;          // 0 | 0.20 | 0.50 (CAN paket kaybı oranı)
      this.droppedCanPackets = 0;
      this.lidarBlindTimer = 0;      // >0 iken LiDAR kör (tüm ışınlar boş)
      this.steerFreezeTimer = 0;     // >0 iken direksiyon aktüatörü kilitli
      this.frozenSteerAngle = 0;
      this.gpsJumpBannerTimer = 0;
    }

    reset() {
      this.droppedCanPackets = 0;
      this.lidarBlindTimer = 0;
      this.steerFreezeTimer = 0;
      this.gpsJumpBannerTimer = 0;
    }

    triggerLidarBlind(durationSec = 1.5) {
      this.lidarBlindTimer = durationSec;
    }

    triggerSteerFreeze(currentSteerRad, durationSec = 1.2) {
      this.frozenSteerAngle = currentSteerRad;
      this.steerFreezeTimer = durationSec;
    }

    triggerGpsJump(ekf, magnitudeMeters = 0.8) {
      ekf.injectGpsJump(magnitudeMeters);
      this.gpsJumpBannerTimer = 1.4;
    }

    /**
     * Aktif arıza zamanlayıcılarını günceller.
     */
    step(dt) {
      if (this.lidarBlindTimer > 0) {
        this.lidarBlindTimer = Math.max(0, this.lidarBlindTimer - dt);
      }
      if (this.steerFreezeTimer > 0) {
        this.steerFreezeTimer = Math.max(0, this.steerFreezeTimer - dt);
      }
      if (this.gpsJumpBannerTimer > 0) {
        this.gpsJumpBannerTimer = Math.max(0, this.gpsJumpBannerTimer - dt);
      }
    }

    /**
     * CAN paketinin düşürülüp düşürülmeyeceğine karar verir.
     */
    shouldDropCanPacket() {
      if (this.canDropRate <= 0) return false;
      if (Math.random() < this.canDropRate) {
        this.droppedCanPackets++;
        return true;
      }
      return false;
    }

    getActiveFaultLabel() {
      if (this.steerFreezeTimer > 0) {
        return `⚠ ARIZA: DİREKSİYON DONDU (${this.steerFreezeTimer.toFixed(1)}s)`;
      }
      if (this.lidarBlindTimer > 0) {
        return `⚠ ARIZA: LİDAR KÖRLÜĞÜ (${this.lidarBlindTimer.toFixed(1)}s)`;
      }
      if (this.gpsJumpBannerTimer > 0) {
        return "⚠ ARIZA: GPS +0.8m SIÇRAMA";
      }
      if (this.canDropRate > 0) {
        return `⚠ CAN PAKET KAYBI: %${Math.round(this.canDropRate * 100)}`;
      }
      return null;
    }
  }

  ns.PoseEKF = PoseEKF;
  ns.FaultInjector = FaultInjector;
})(window.PIDSim);

/**
 * metrics.js — Gerçek Zamanlı Kontrol Performans Metrikleri Hesaplayıcısı
 *
 * Mod A (Boylamsal Basamak Yanıtı):
 *  - Aşma Yüzdesi (Overshoot %)
 *  - Yükselme Süresi (Rise Time, %10 -> %90)
 *  - Oturma Süresi (Settling Time, ±%2 bandı)
 *  - Kalıcı Durum Hatası (Steady-State Error, e_ss)
 *
 * Mod B (Yanal Yörünge Takibi — Birincil ve Hayalet Araç için):
 *  - Maksimum Cross-Track Error (m)
 *  - Ortalama Yörünge Sapması (RMSE, m)
 *  - Direksiyon Yumuşaklığı / Değişim Hızı (Steering Smoothness, °/s)
 *  - Anlık CTE (m)
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  class PerformanceMetrics {
    constructor() {
      this.reset(0, 0, 0);
    }

    reset(simTime = 0, initialValue = 0, targetValue = 0) {
      this.stepStartTime = simTime;
      this.initialValue = initialValue;
      this.targetValue = targetValue;
      this.stepDelta = targetValue - initialValue;

      this.t10 = null;
      this.t90 = null;
      this.peakOvershoot = 0;

      this.lastOutOfBandTime = simTime;
      this.hasEnteredBand = false;
      this.settlingTime = null;

      this.recentErrors = [];
      this.steadyStateError = 0;
    }

    update(simTime, setpoint, actual, mode) {
      const error = setpoint - actual;

      this.recentErrors.push(error);
      if (this.recentErrors.length > 40) {
        this.recentErrors.shift();
      }
      const sumErr = this.recentErrors.reduce((acc, v) => acc + v, 0);
      this.steadyStateError = sumErr / this.recentErrors.length;

      if (Math.abs(setpoint - this.targetValue) > (mode === "longitudinal" ? 0.5 : 0.8)) {
        this.reset(simTime, actual, setpoint);
        return;
      }

      const delta = this.stepDelta;
      const absDelta = Math.abs(delta);
      if (absDelta < 1e-3) return;

      const dir = Math.sign(delta);
      const progress = ((actual - this.initialValue) * dir) / absDelta;

      if (this.t10 === null && progress >= 0.1) this.t10 = simTime;
      if (this.t10 !== null && this.t90 === null && progress >= 0.9) this.t90 = simTime;

      if (progress > 1.0) {
        const osPct = (progress - 1.0) * 100;
        if (osPct > this.peakOvershoot) this.peakOvershoot = osPct;
      }

      const tolerance = Math.max(0.02 * absDelta, mode === "longitudinal" ? 0.15 : 0.05);
      const inBand = Math.abs(setpoint - actual) <= tolerance;

      if (!inBand) {
        this.lastOutOfBandTime = simTime;
        this.settlingTime = null;
      } else {
        this.hasEnteredBand = true;
        if (simTime - this.lastOutOfBandTime >= 0.35) {
          this.settlingTime = Math.max(0, this.lastOutOfBandTime - this.stepStartTime);
        }
      }
    }

    getSummary(unit = "") {
      const riseTime =
        this.t10 !== null && this.t90 !== null
          ? `${(this.t90 - this.t10).toFixed(2)} s`
          : "—";

      const settlingTime =
        this.settlingTime !== null ? `${this.settlingTime.toFixed(2)} s` : "—";

      const overshoot = `${Math.min(999, this.peakOvershoot).toFixed(1)}%`;
      const sseVal = this.steadyStateError;
      const sseSign = sseVal >= 0 ? "+" : "";
      const sse = `${sseSign}${sseVal.toFixed(2)}${unit ? " " + unit : ""}`;

      return { overshoot, riseTime, settlingTime, sse };
    }
  }

  /**
   * Mod B Yanal Takip Performans Ölçüm Sınıfı
   */
  class LateralMetrics {
    constructor() {
      this.reset();
    }

    reset() {
      this.sampleCount = 0;
      this.sumSqCte = 0;
      this.maxCte = 0;
      this.currentCte = 0;
      this.sumSteerRate = 0;
      this.recentSteerRates = [];
      this.avgSteerRate = 0;
    }

    /**
     * @param {number} cte          - Anlık çapraz iz hatası (m)
     * @param {number} steerRateDeg - Direksiyon değişim hızı (derece/sn)
     */
    update(cte, steerRateDeg) {
      const absCte = Math.abs(cte);
      this.currentCte = cte;
      this.sampleCount += 1;
      this.sumSqCte += cte * cte;
      if (absCte > this.maxCte) {
        this.maxCte = absCte;
      }

      // Son 90 örnek (~0.75 sn) üzerinden yumuşatılmış direksiyon değişim hızı (konfor metriği)
      this.recentSteerRates.push(steerRateDeg);
      if (this.recentSteerRates.length > 90) {
        this.recentSteerRates.shift();
      }
      const sumR = this.recentSteerRates.reduce((a, b) => a + b, 0);
      this.avgSteerRate = sumR / this.recentSteerRates.length;
    }

    getRmse() {
      if (this.sampleCount === 0) return 0;
      return Math.sqrt(this.sumSqCte / this.sampleCount);
    }

    getSummary() {
      const rmse = this.getRmse();
      const sign = this.currentCte >= 0 ? "+" : "";
      return {
        maxCte: `${this.maxCte.toFixed(2)} m`,
        rmse: `${rmse.toFixed(3)} m`,
        rmseRaw: rmse,
        smoothness: `${this.avgSteerRate.toFixed(1)} °/s`,
        currentCte: `${sign}${this.currentCte.toFixed(2)} m`,
      };
    }
  }

  ns.PerformanceMetrics = PerformanceMetrics;
  ns.LateralMetrics = LateralMetrics;
})(window.PIDSim);

/**
 * pid.js — Ayrık Zamanlı PID Denetleyici, Aktüatör Gecikme Hattı ve Sensör Gürültüsü
 *
 * Özellikler:
 *  - Oransal (P), İntegral (I) ve Türevsel (D) terimlerin ayrı ayrı takibi
 *  - Türev filtresi (yüksek frekanslı sensör gürültüsünü yumuşatmak için 1. derece LPF)
 *  - Opsiyonel Anti-Windup (Clamping) desteği (Integral Windup ön ayarı için açılıp kapatılabilir)
 *  - FIFO tabanlı gerçekçi aktüatör gecikme hattı (0–200 ms)
 *  - Box-Muller dönüşümü ile Gaussian sensör gürültüsü üreteci
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  /**
   * Standart normal dağılımdan (ortalama=0, std=1) rastgele sayı üretir (Box-Muller).
   */
  function gaussianRandom() {
    let u = 0;
    let v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  /**
   * Ayrık Zamanlı PID Denetleyici Sınıfı
   */
  class PIDController {
    constructor(options = {}) {
      this.kp = options.kp ?? 200;
      this.ki = options.ki ?? 40;
      this.kd = options.kd ?? 20;

      // Aktüatör çıkış sınırları (doyum / saturation)
      this.outMin = options.outMin ?? -8000;
      this.outMax = options.outMax ?? 8000;

      // Anti-windup (clamping) açık/kapalı durumu
      this.antiWindup = options.antiWindup ?? true;

      // Türev filtresi katsayısı (0..1; 1 = filtresiz saf türev)
      this.dFilterAlpha = options.dFilterAlpha ?? 0.35;

      // İç durum değişkenleri
      this.integral = 0;
      this.prevError = null;
      this.filteredD = 0;

      // Telemetri için son hesaplanan bileşenler
      this.lastP = 0;
      this.lastI = 0;
      this.lastD = 0;
      this.lastOutput = 0;
      this.lastError = 0;
    }

    /**
     * Denetleyicinin iç belleğini (integral ve önceki hata) sıfırlar.
     */
    reset() {
      this.integral = 0;
      this.prevError = null;
      this.filteredD = 0;
      this.lastP = 0;
      this.lastI = 0;
      this.lastD = 0;
      this.lastOutput = 0;
      this.lastError = 0;
    }

    /**
     * Yeni bir örnekleme adımında PID kontrol çıkışını hesaplar.
     *
     * @param {number} setpoint - Hedef değer
     * @param {number} measured - Sensörden okunan (gürültülü olabilen) anlık değer
     * @param {number} dt       - Örnekleme süresi (saniye)
     * @returns {object}        - { output, error, p, i, d }
     */
    compute(setpoint, measured, dt) {
      if (dt <= 0) {
        return {
          output: this.lastOutput,
          error: this.lastError,
          p: this.lastP,
          i: this.lastI,
          d: this.lastD,
        };
      }

      // 1. Anlık hata
      const error = setpoint - measured;

      // 2. Oransal (P) bileşen
      const pTerm = this.kp * error;

      // 3. Türevsel (D) bileşen (ilk adımda sıçramayı önlemek için 0)
      let rawD = 0;
      if (this.prevError !== null) {
        rawD = ((error - this.prevError) / dt) * this.kd;
      }
      this.filteredD =
        this.dFilterAlpha * rawD + (1 - this.dFilterAlpha) * this.filteredD;
      const dTerm = this.filteredD;

      // 4. İntegral (I) bileşen ve Anti-Windup kontrolü
      const candidateIntegral = this.integral + error * dt;
      const candidateITerm = this.ki * candidateIntegral;
      const rawOutput = pTerm + candidateITerm + dTerm;

      // Aktüatör doyuma ulaştı mı?
      const clampedOutput = Math.max(this.outMin, Math.min(this.outMax, rawOutput));
      const isSaturatedHigh = rawOutput > this.outMax;
      const isSaturatedLow = rawOutput < this.outMin;

      if (this.antiWindup) {
        // Koşullu entegrasyon (Clamping): Çıkış doyumdaysa ve hata doyumu artırıyorsa integrali dondur
        const pushingHigher = isSaturatedHigh && error > 0;
        const pushingLower = isSaturatedLow && error < 0;
        if (!pushingHigher && !pushingLower) {
          this.integral = candidateIntegral;
        }
      } else {
        // Anti-windup kapalı: Integral sınırsız birikmeye devam eder (Windup gözlemi için)
        this.integral = candidateIntegral;
      }

      const iTerm = this.ki * this.integral;
      const finalRaw = pTerm + iTerm + dTerm;
      const output = Math.max(this.outMin, Math.min(this.outMax, finalRaw));

      this.prevError = error;
      this.lastError = error;
      this.lastP = pTerm;
      this.lastI = iTerm;
      this.lastD = dTerm;
      this.lastOutput = output;

      return { output, error, p: pTerm, i: iTerm, d: dTerm };
    }
  }

  /**
   * Aktüatör Gecikme Hattı (FIFO Delay Buffer)
   * Kontrol sinyalini belirlenen milisaniye kadar geciktirerek sisteme iletir.
   */
  class DelayBuffer {
    constructor(delayMs = 0, dt = 1 / 120) {
      this.dt = dt;
      this.queue = [];
      this.setDelay(delayMs);
    }

    setDelay(delayMs) {
      this.delayMs = Math.max(0, delayMs);
      this.delaySteps = Math.round((this.delayMs / 1000) / this.dt);
    }

    reset(initialValue = 0) {
      this.queue = [];
      for (let i = 0; i < this.delaySteps; i++) {
        this.queue.push(initialValue);
      }
    }

    /**
     * Yeni kontrol komutunu kuyruğa ekler ve gecikmiş komutu döndürür.
     */
    push(value) {
      if (this.delaySteps <= 0) {
        this.queue.length = 0;
        return value;
      }
      this.queue.push(value);
      while (this.queue.length > this.delaySteps + 1) {
        this.queue.shift();
      }
      return this.queue.length > this.delaySteps ? this.queue.shift() : 0;
    }
  }

  ns.gaussianRandom = gaussianRandom;
  ns.PIDController = PIDController;
  ns.DelayBuffer = DelayBuffer;
})(window.PIDSim);

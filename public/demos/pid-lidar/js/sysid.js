/**
 * sysid.js — Çevrimiçi Araç Sistem Tanılama (Online SysID — En Küçük Kareler / OLS)
 *
 * Sürüş sırasında toplanan (v, steerAngle, yawRate, lateralAccel) örneklerinden:
 *  - Etkin Dingil Mesafesi (L_est, m)
 *  - Understeer / Oversteer Gradyanı (K_us, deg / g)
 *  - Zemin Tutunma Karakteristiği ve Önerilen Kontrolcü Kazançlarını hesaplar.
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  class VehicleSysID {
    constructor() {
      this.reset();
    }

    reset() {
      this.sampleCount = 0;
      // L_est = sum((v*tan(delta))^2) / sum(v*tan(delta)*r)
      this._sumX2 = 0;
      this._sumXY = 0;

      // Understeer gradyanı regresyonu: delta_excess = delta - L*r/v ≈ K_us * a_lat
      this._sumA2 = 0;
      this._sumAD = 0;

      this.estimatedWheelbase = null;
      this.understeerGradDegPerG = 0;
    }

    /**
     * Anlamlı direksiyon hareketi ve hız varken SysID regresyonunu günceller.
     */
    observe(vehicle) {
      const v = vehicle.speed;
      const delta = vehicle.steerAngle;
      const r = vehicle.yawRate;
      const aLat = vehicle.lateralAccel;

      // Sadece yeterli uyarım (excitation) olan örnekleri topla
      if (v < 3.0 || Math.abs(delta) < 0.03 || Math.abs(r) < 0.02) return;

      const x = v * Math.tan(delta);
      this._sumX2 += x * x;
      this._sumXY += x * r;

      const kinematicSteer = (vehicle.wheelbase * r) / Math.max(1.0, v);
      const excessSteer = delta - kinematicSteer;
      this._sumA2 += aLat * aLat;
      this._sumAD += aLat * excessSteer;

      this.sampleCount++;

      if (this._sumXY > 1e-3 && this.sampleCount >= 20) {
        const lRaw = this._sumX2 / this._sumXY;
        this.estimatedWheelbase = Math.max(1.5, Math.min(4.5, lRaw));
      }

      if (this._sumA2 > 1.0 && this.sampleCount >= 25) {
        const kRadPerMs2 = this._sumAD / this._sumA2;
        // rad/(m/s^2) -> deg / g (1g = 9.81 m/s^2)
        this.understeerGradDegPerG = kRadPerMs2 * 9.81 * (180 / Math.PI);
      }
    }

    /**
     * Tanılanan dinamik karaktere göre kontrolcü kalibrasyon önerisi döndürür.
     */
    getRecommendation() {
      const kus = this.understeerGradDegPerG;
      let behavior = "Nötr";
      if (kus > 1.2) behavior = "Understeer";
      else if (kus < -0.8) behavior = "Oversteer";

      // Kaygan / yüksek understeer durumunda daha yumuşak Stanley k ve daha uzun Pure Pursuit Ld öner
      const recStanleyK = kus > 2.5 ? 1.2 : kus < -1.0 ? 1.3 : 1.8;
      const recPpKdd = kus > 2.5 ? 0.55 : 0.42;

      return {
        samples: this.sampleCount,
        wheelbaseEst: this.estimatedWheelbase,
        kusDegPerG: kus,
        behavior,
        recStanleyK,
        recPpKdd,
      };
    }
  }

  ns.VehicleSysID = VehicleSysID;
})(window.PIDSim);

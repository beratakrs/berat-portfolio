/**
 * lateral_controllers.js — Otonom Yanal Kontrol Algoritmaları (Pure Pursuit & Stanley)
 *
 * Mod B (Şerit Takibi) için PID denetleyicisine ek olarak:
 *  1. PurePursuitController : Geometrik ileri bakış (Lookahead) eğrilik tabanlı kontrol
 *  2. StanleyController     : Ön aks tabanlı Cross-Track + Heading hatası kontrolü
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  /**
   * =========================================================================
   * 1. Pure Pursuit Kontrolcüsü
   * Formül:
   *   alpha = atan2(y_target - y_rear, x_target - x_rear) - psi
   *   kappa = 2 * sin(alpha) / Ld
   *   delta = atan(2 * L * sin(alpha) / Ld)
   * =========================================================================
   */
  class PurePursuitController {
    constructor(options = {}) {
      this.lookaheadDistance = options.lookaheadDistance ?? 5.5; // Sabit Ld (m)
      this.dynamicLookahead = options.dynamicLookahead ?? false; // Hıza bağlı dinamik Ld
      this.kdd = options.kdd ?? 0.42;                            // Dinamik kazanç (s)
      this.minLookahead = options.minLookahead ?? 2.0;           // Minimum ileri bakış L_min (m)
      this.lastDebug = null;
    }

    reset() {
      this.lastDebug = null;
    }

    /**
     * Anlık etkin ileri bakış mesafesini hesaplar (Ld = k_dd * v + L_min).
     */
    getEffectiveLookahead(speed) {
      if (this.dynamicLookahead) {
        const dyn = this.kdd * speed + this.minLookahead;
        return Math.max(1.0, Math.min(15.0, dyn));
      }
      return Math.max(1.0, Math.min(15.0, this.lookaheadDistance));
    }

    /**
     * Aracın mevcut durumuna göre direksiyon açısını (radyan) hesaplar.
     *
     * @param {LateralBicycleModel} vehicle  - Kinematik bisiklet aracı
     * @param {number} noiseY                - Opsiyonel yanal sensör gürültüsü (m)
     * @returns {object}                     - { output, debug }
     */
    compute(vehicle, noiseY = 0) {
      const rear = vehicle.getRearAxle();
      const sensedRearY = rear.y + noiseY;
      const Ld = this.getEffectiveLookahead(vehicle.speed);

      // Yörünge üzerinde arka akstan Ld mesafe ilerideki hedef noktayı bul
      const target = vehicle.findLookaheadPoint(rear.x, sensedRearY, Ld);

      const dx = target.x - rear.x;
      const dy = target.y - sensedRearY;
      const actualLd = Math.max(0.5, Math.hypot(dx, dy));

      // Hedef vektörünün araç eksenine göre açısı (alpha)
      const alpha = ns.wrapAngle(Math.atan2(dy, dx) - vehicle.psi);

      // Pure Pursuit eğrilik ve direksiyon yasası
      const sinAlpha = Math.sin(alpha);
      const curvature = (2.0 * sinAlpha) / actualLd;
      const rawSteer = Math.atan((2.0 * vehicle.wheelbase * sinAlpha) / actualLd);
      const steer = Math.max(-vehicle.maxSteer, Math.min(vehicle.maxSteer, rawSteer));

      // Anlık eğrilik yarıçapı (Canvas çizimi için)
      const radius = Math.abs(curvature) > 1e-4 ? 1.0 / curvature : null;

      const debug = {
        algo: "pure_pursuit",
        rearAxle: rear,
        targetPoint: target,
        effectiveLd: Ld,
        actualLd,
        alpha,
        curvature,
        radius,
        steer,
      };
      this.lastDebug = debug;

      return { output: steer, debug };
    }
  }

  /**
   * =========================================================================
   * 2. Stanley Kontrolcüsü (Stanford DARPA Grand Challenge)
   * Formül:
   *   psi_e = wrapAngle(psi_path - psi)
   *   delta = psi_e + atan2(k * e_fa, v + k_s)
   * =========================================================================
   */
  class StanleyController {
    constructor(options = {}) {
      this.gain = options.gain ?? 1.8;           // Kontrol kazancı k
      this.softening = options.softening ?? 1.0; // Düşük hız yumuşatma sabiti k_s (m/s)
      this.lastDebug = null;
    }

    reset() {
      this.lastDebug = null;
    }

    /**
     * Ön aks tabanlı Cross-Track + Heading hatası direksiyon açısını hesaplar.
     *
     * @param {LateralBicycleModel} vehicle  - Kinematik bisiklet aracı
     * @param {number} noiseY                - Opsiyonel yanal sensör gürültüsü (m)
     * @returns {object}                     - { output, debug }
     */
    compute(vehicle, noiseY = 0) {
      const front = vehicle.getFrontAxle();
      const sensedFrontY = front.y + noiseY;

      // Ön aks merkezine yörünge üzerindeki en yakın noktayı ve teğet açısını bul
      const closest = vehicle.findClosestPointOnPath(front.x, sensedFrontY);

      // 1. Yönelim açısı hatası (Heading Error: psi_e)
      const headingError = ns.wrapAngle(closest.pathHeading - vehicle.psi);

      // 2. Çapraz iz hatası düzeltmesi (Cross-Track terimi)
      const cteTerm = Math.atan2(
        this.gain * closest.signedCte,
        Math.max(0.05, vehicle.speed + this.softening)
      );

      const rawSteer = headingError + cteTerm;
      const steer = Math.max(-vehicle.maxSteer, Math.min(vehicle.maxSteer, rawSteer));

      const debug = {
        algo: "stanley",
        frontAxle: front,
        closestPoint: { x: closest.x, y: closest.y },
        pathHeading: closest.pathHeading,
        headingError,
        signedCte: closest.signedCte,
        cteTerm,
        steer,
      };
      this.lastDebug = debug;

      return { output: steer, debug };
    }
  }

  ns.PurePursuitController = PurePursuitController;
  ns.StanleyController = StanleyController;
})(window.PIDSim);

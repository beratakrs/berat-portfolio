/**
 * physics.js — Araç Fizik Motorları (Mod A: 1D Hız Sabitleme, Mod B: 2D Kinematik Bisiklet)
 *
 * Her iki mod da yüksek doğruluklu 4. Derece Runge-Kutta (RK4) sayısal entegrasyonu kullanır.
 * Mod B, 3 farklı otonom test parkuru (Yumuşak Sinüs, Keskin S-Viraj, Ani Şerit Atlama)
 * ve ön/arka aks geometrik sorgu yardımcılarını destekler.
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  /**
   * Açıyı [-PI, PI] aralığına normalize eder.
   */
  function wrapAngle(angle) {
    let a = angle;
    while (a > Math.PI) a -= 2 * Math.PI;
    while (a < -Math.PI) a += 2 * Math.PI;
    return a;
  }

  /**
   * =========================================================================
   * MOD A: 1D Boylamsal Araç Fiziği (Longitudinal Control — Hız Sabitleme)
   * Diferansiyel Denklem:
   *   m * (dv / dt) = F_motor - b * v - F_disturbance
   * =========================================================================
   */
  class LongitudinalModel {
    constructor() {
      this.mass = 1200;        // Araç kütlesi m (kg)
      this.drag = 45;          // Lineer sürtünme / aerodinamik direnç katsayısı b (N·s/m)
      this.maxForce = 6500;    // Maksimum motor/fren kuvveti (N)

      // Durum değişkenleri
      this.v = 0;              // Anlık hız (m/s)
      this.x = 0;              // Kat edilen mesafe (m)
      this.a = 0;              // Anlık ivme (m/s^2)
      this.appliedForce = 0;   // Aktüatörden gelen net itki kuvveti (N)

      // Dış bozucu etki (ani rüzgar + yokuş eğimi)
      this.disturbanceForce = 0;
      this.disturbanceTimer = 0;
    }

    reset() {
      this.v = 0;
      this.x = 0;
      this.a = 0;
      this.appliedForce = 0;
      this.disturbanceForce = 0;
      this.disturbanceTimer = 0;
    }

    /**
     * 2.2 saniye süren ani ters rüzgar / yokuş direnci bozucu etkisi uygular.
     */
    triggerDisturbance() {
      this.disturbanceTimer = 2.2;
      this.disturbanceForce = 2600; // N
    }

    _accel(v, force, distForce) {
      return (force - this.drag * v - distForce) / Math.max(100, this.mass);
    }

    step(controlForce, dt) {
      if (this.disturbanceTimer > 0) {
        this.disturbanceTimer = Math.max(0, this.disturbanceTimer - dt);
        if (this.disturbanceTimer === 0) {
          this.disturbanceForce = 0;
        }
      }

      const F = Math.max(-this.maxForce, Math.min(this.maxForce, controlForce));
      const Fd = this.disturbanceForce;
      this.appliedForce = F;

      // RK4 eğim hesapları
      const k1 = this._accel(this.v, F, Fd);
      const k2 = this._accel(this.v + 0.5 * dt * k1, F, Fd);
      const k3 = this._accel(this.v + 0.5 * dt * k2, F, Fd);
      const k4 = this._accel(this.v + dt * k3, F, Fd);

      const dv = (dt / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      const vPrev = this.v;
      this.v = Math.max(-10, this.v + dv);
      this.a = (this.v - vPrev) / dt;
      this.x += 0.5 * (vPrev + this.v) * dt;
    }
  }

  /**
   * =========================================================================
   * MOD B: 2D Kinematik Bisiklet Modeli (Robotaksi Lateral Control — Şerit Takibi)
   * Durum Denklemleri:
   *   dx/dt   = v * cos(psi)
   *   dy/dt   = v * sin(psi)
   *   dpsi/dt = (v / L) * tan(delta) + yaw_disturbance
   * =========================================================================
   */
  class LateralBicycleModel {
    constructor() {
      this.wheelbase = 2.7;          // Dingil mesafesi L (metre)
      this.speed = 14;               // Anlık ileri hız v (m/s)
      this.maxSteer = (30 * Math.PI) / 180; // Maksimum direksiyon açısı (±30 derece)
      this.lateralDamping = 4.0;     // Yanal sönüm / lastik tutunma faktörü

      // Gerçekçi direksiyon aktüatörü kısıtları (Sim-to-Real)
      this.steerSlewRateDeg = 110;   // Maksimum direksiyon dönüş hızı (°/s)
      this.steerDeadbandDeg = 0.4;   // Mekanik ölü bölge / boşluk (°)
      this.lateralAccel = 0;         // Anlık yanal ivme a_lat (m/s^2)

      // Dinamik Bisiklet & Pacejka Lastik Modeli (Aşama 2)
      this.physicsMode = "kinematic"; // 'kinematic' | 'dynamic'
      this.surfaceMu = 1.0;           // Zemin tutunma katsayısı μ (1.0 Kuru, 0.55 Islak, 0.28 Kaygan)
      this.mass = 1350;               // Araç kütlesi (kg)
      this.Iz = 2100;                 // Z ekseni atalet momenti (kg·m^2)
      this.vy = 0;                    // Yanal gövde hızı (m/s)
      this.yawRate = 0;               // Açısal hız r = dpsi/dt (rad/s)
      this.slipAngleDeg = 0;          // Gövde kayma açısı β (°)
      this.isDrifting = false;        // Yüksek kayma / drift uyarısı

      // Parkur profili: 'sine' | 'sharp_s' | 'step' | 'custom'
      this.roadProfile = "sine";
      // Özel parkur spline noktaları ve kapalı döngü bilgisi
      this.customPath = [];
      this.customClosedLoop = true;
      // Engel kaçınma (Avoidance) için geçici yanal yörünge kayması (m)
      this.lateralOffset = 0;

      // Durum değişkenleri (Araç geometrik merkezi)
      this.x = 0;
      this.y = 0;
      this.psi = 0;
      this.steerAngle = 0;
      this.prevSteerAngle = 0;
      this.steerRateDeg = 0;         // Direksiyon değişim hızı (derece/saniye)

      this.trail = [];

      // Dış bozucu etki (ani yan rüzgar / lastik kayması)
      this.disturbanceTimer = 0;
      this.lateralSlipRate = 0;
      this.yawKick = 0;
    }

    reset() {
      if (this.roadProfile === "custom" && this.customPath && this.customPath.length >= 2) {
        const start = this.customPath[0];
        this.x = start.x;
        this.y = start.y;
        this.psi = start.yaw;
      } else {
        this.x = 0;
        this.y = this.roadProfile === "step" ? -2.2 : 0;
        this.psi = 0;
      }
      this.steerAngle = 0;
      this.prevSteerAngle = 0;
      this.steerRateDeg = 0;
      this.lateralAccel = 0;
      this.vy = 0;
      this.yawRate = 0;
      this.slipAngleDeg = 0;
      this.isDrifting = false;
      this.lateralOffset = 0;
      this.trail = [{ x: this.x, y: this.y }];
      this.disturbanceTimer = 0;
      this.lateralSlipRate = 0;
      this.yawKick = 0;
    }

    setCustomPath(path, closedLoop) {
      this.customPath = path || [];
      this.customClosedLoop = Boolean(closedLoop);
    }

    /**
     * Arka aks (Rear Axle) dünya koordinatlarını döndürür (Pure Pursuit referans noktası).
     */
    getRearAxle() {
      const halfL = this.wheelbase * 0.5;
      return {
        x: this.x - halfL * Math.cos(this.psi),
        y: this.y - halfL * Math.sin(this.psi),
      };
    }

    /**
     * Ön aks (Front Axle) dünya koordinatlarını döndürür (Stanley referans noktası).
     */
    getFrontAxle() {
      const halfL = this.wheelbase * 0.5;
      return {
        x: this.x + halfL * Math.cos(this.psi),
        y: this.y + halfL * Math.sin(this.psi),
      };
    }

    /**
     * Ham yol merkez çizgisinin y koordinatını (kaçınma ofseti olmadan) döndürür.
     */
    getBaseReferenceY(x) {
      if (this.roadProfile === "step") {
        const period = 50;
        const phase = Math.floor((x + 14) / period);
        return phase % 2 === 0 ? 2.2 : -2.2;
      }
      if (this.roadProfile === "sharp_s") {
        return 3.1 * Math.sin(x * 0.145) + 0.65 * Math.sin(x * 0.29);
      }
      return 2.4 * Math.sin(x * 0.065);
    }

    /**
     * Verilen x konumundaki aktif referans yörünge y koordinatını (Setpoint + kaçınma ofseti) döndürür.
     */
    getReferenceY(x) {
      return this.getBaseReferenceY(x) + this.lateralOffset;
    }

    /**
     * Verilen x noktasındaki yol teğet yönelim açısını (radyan) sayısal türev ile hesaplar.
     */
    getReferenceHeading(x) {
      if (this.roadProfile === "step") {
        // Basamak yol düz şeritlerden oluştuğu için teğet açısı 0'dır
        return 0;
      }
      const eps = 0.05;
      const dy = this.getReferenceY(x + eps) - this.getReferenceY(x - eps);
      return Math.atan2(dy, 2 * eps);
    }

    /**
     * Verilen (px, py) noktasına referans yörünge üzerindeki en yakın noktayı bulur.
     * Stanley ve hassas CTE hesaplamaları için kullanılır.
     */
    findClosestPointOnPath(px, py) {
      // Özel 2D Spline Parkuru (açık veya kapalı döngü)
      if (this.roadProfile === "custom" && this.customPath && this.customPath.length >= 2) {
        const path = this.customPath;
        let bestIdx = 0;
        let bestDistSq = Infinity;
        for (let i = 0; i < path.length; i++) {
          const tx = path[i].x + path[i].nx * this.lateralOffset;
          const ty = path[i].y + path[i].ny * this.lateralOffset;
          const dx = tx - px;
          const dy = ty - py;
          const dSq = dx * dx + dy * dy;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = i;
          }
        }
        const pt = path[bestIdx];
        const cx = pt.x + pt.nx * this.lateralOffset;
        const cy = pt.y + pt.ny * this.lateralOffset;
        const signedCte =
          (cx - px) * -Math.sin(pt.yaw) + (cy - py) * Math.cos(pt.yaw);

        return {
          x: cx,
          y: cy,
          distance: Math.sqrt(bestDistSq),
          signedCte,
          pathHeading: pt.yaw,
          index: bestIdx,
        };
      }

      // Basamak şerit değiştirme parkurunda araç daima mevcut x'teki aktif şeridi hedeflemelidir
      if (this.roadProfile === "step") {
        const targetY = this.getReferenceY(px);
        const signedCte = targetY - py;
        return {
          x: px,
          y: targetY,
          distance: Math.abs(signedCte),
          signedCte,
          pathHeading: 0,
        };
      }

      let bestX = px;
      let bestY = this.getReferenceY(px);
      let bestDistSq = Infinity;

      // Kaba tarama: [px - 6, px + 6] aralığında 0.2 m adımla
      const startX = px - 6.0;
      const endX = px + 6.0;
      for (let x = startX; x <= endX; x += 0.2) {
        const y = this.getReferenceY(x);
        const dx = x - px;
        const dy = y - py;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestX = x;
          bestY = y;
        }
      }

      // İnce tarama: en iyi nokta etrafında ±0.25 m, 0.025 m adımla
      const refStart = bestX - 0.25;
      const refEnd = bestX + 0.25;
      for (let x = refStart; x <= refEnd; x += 0.025) {
        const y = this.getReferenceY(x);
        const dx = x - px;
        const dy = y - py;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestX = x;
          bestY = y;
        }
      }

      const pathHeading = this.getReferenceHeading(bestX);
      // Yol teğetinin sol normali: n = (-sin(theta), cos(theta))
      const signedCte =
        (bestX - px) * -Math.sin(pathHeading) + (bestY - py) * Math.cos(pathHeading);

      return {
        x: bestX,
        y: bestY,
        distance: Math.sqrt(bestDistSq),
        signedCte,
        pathHeading,
      };
    }

    /**
     * Pure Pursuit için arka aks (rx, ry) noktasından ileri yönde tam Ld mesafedeki
     * hedef noktayı (Lookahead Point) yörünge üzerinde bulur.
     */
    findLookaheadPoint(rx, ry, Ld) {
      // Özel 2D Spline Parkuru (ileri yönde yay taraması, kapalı döngü destekli)
      if (this.roadProfile === "custom" && this.customPath && this.customPath.length >= 2) {
        const path = this.customPath;
        const n = path.length;
        const closest = this.findClosestPointOnPath(rx, ry);
        let idx = closest.index ?? 0;

        let targetPt = path[idx];
        const maxSteps = this.customClosedLoop ? n : n - 1 - idx;
        for (let step = 1; step <= maxSteps; step++) {
          const i = this.customClosedLoop ? (idx + step) % n : idx + step;
          const pt = path[i];
          const tx = pt.x + pt.nx * this.lateralOffset;
          const ty = pt.y + pt.ny * this.lateralOffset;
          if (Math.hypot(tx - rx, ty - ry) >= Ld) {
            return { x: tx, y: ty };
          }
          targetPt = pt;
        }
        return {
          x: targetPt.x + targetPt.nx * this.lateralOffset,
          y: targetPt.y + targetPt.ny * this.lateralOffset,
        };
      }

      const targetDistSq = Ld * Ld;
      let bestX = rx + Ld;
      let bestY = this.getReferenceY(bestX);
      let bestErr = Infinity;

      // İleri yönde tarama: [rx + 0.2, rx + Ld + 6.0]
      const maxX = rx + Ld + 6.0;
      for (let x = rx + 0.2; x <= maxX; x += 0.15) {
        const y = this.getReferenceY(x);
        const dSq = (x - rx) * (x - rx) + (y - ry) * (y - ry);
        const err = Math.abs(dSq - targetDistSq);
        if (err < bestErr) {
          bestErr = err;
          bestX = x;
          bestY = y;
        }
        if (dSq > targetDistSq && x > rx + Ld * 0.5) {
          break;
        }
      }

      return { x: bestX, y: bestY };
    }

    /**
     * Aracın önündeki ileri bakış mesafesi (lookaheadMeters) içindeki
     * maksimum yol eğriliğini (|kappa|, 1/m) döndürür (Viraj öncesi hız planlaması için).
     */
    getLookaheadMaxCurvature(lookaheadMeters = 10.0) {
      if (this.roadProfile === "step") {
        // Basamak şerit değişiminde şerit atlama noktası yaklaşıyorsa yüksek eğrilik bildir
        const yNow = this.getBaseReferenceY(this.x);
        const yAhead = this.getBaseReferenceY(this.x + lookaheadMeters);
        return Math.abs(yAhead - yNow) > 0.5 ? 0.14 : 0;
      }

      if (this.roadProfile === "custom" && this.customPath && this.customPath.length >= 3) {
        const path = this.customPath;
        const n = path.length;
        const closest = this.findClosestPointOnPath(this.x, this.y);
        const startIdx = closest.index ?? 0;
        let maxK = 0;
        let accumDist = 0;
        let prev = path[startIdx];
        const maxSteps = this.customClosedLoop ? n : n - 1 - startIdx;

        for (let step = 0; step <= maxSteps; step++) {
          const i = this.customClosedLoop ? (startIdx + step) % n : startIdx + step;
          const pt = path[i];
          if (step > 0) {
            accumDist += Math.hypot(pt.x - prev.x, pt.y - prev.y);
            prev = pt;
          }
          const k = Math.abs(pt.curvature || 0);
          if (k > maxK) maxK = k;
          if (accumDist >= lookaheadMeters) break;
        }
        return maxK;
      }

      // Standart analitik parkurlar ('sine', 'sharp_s'): sayısal 2. türev ile eğrilik
      let maxK = 0;
      const eps = 0.1;
      for (let dx = 0; dx <= lookaheadMeters; dx += 0.8) {
        const x = this.x + dx;
        const yPrev = this.getBaseReferenceY(x - eps);
        const yCurr = this.getBaseReferenceY(x);
        const yNext = this.getBaseReferenceY(x + eps);
        const dy = (yNext - yPrev) / (2 * eps);
        const d2y = (yNext - 2 * yCurr + yPrev) / (eps * eps);
        const k = Math.abs(d2y) / Math.pow(1 + dy * dy, 1.5);
        if (k > maxK) maxK = k;
      }
      return maxK;
    }

    /**
     * Araç merkezi için anlık Çapraz İz Hatası (Cross-Track Error - CTE).
     */
    getCrossTrackError() {
      if (this.roadProfile === "custom" && this.customPath && this.customPath.length >= 2) {
        return this.findClosestPointOnPath(this.x, this.y).signedCte;
      }
      return this.getReferenceY(this.x) - this.y;
    }

    /**
     * Ani yanal kayma / yan rüzgar darbesi uygular.
     */
    triggerDisturbance(forcedDir = null) {
      this.disturbanceTimer = 0.65;
      const dir = forcedDir !== null ? forcedDir : this.y >= 0 ? -1 : 1;
      this.lateralSlipRate = dir * 3.8;
      this.yawKick = dir * 0.45;
    }

    _derivatives(psi, delta, slipY, yawDist) {
      const v = this.speed;
      const L = Math.max(1.2, this.wheelbase);
      const dx = v * Math.cos(psi);
      const dy = v * Math.sin(psi) + slipY;
      const effectiveDelta = delta / (1 + this.lateralDamping * 0.015);
      const dpsi = (v / L) * Math.tan(effectiveDelta) + yawDist;
      return [dx, dy, dpsi];
    }

    step(steerCommand, dt) {
      if (this.disturbanceTimer > 0) {
        this.disturbanceTimer = Math.max(0, this.disturbanceTimer - dt);
        if (this.disturbanceTimer === 0) {
          this.lateralSlipRate = 0;
          this.yawKick = 0;
        }
      }

      const clampedCmd = Math.max(-this.maxSteer, Math.min(this.maxSteer, steerCommand));
      this.prevSteerAngle = this.steerAngle;

      // 1) Mekanik Ölü Bölge (Deadband): Küçük komut farkları aktüatörü hareket ettirmez
      const deadbandRad = (this.steerDeadbandDeg * Math.PI) / 180;
      let targetDelta = clampedCmd;
      if (Math.abs(clampedCmd - this.steerAngle) < deadbandRad) {
        targetDelta = this.steerAngle;
      }

      // 2) Direksiyon Dönüş Hızı Limiti (Slew Rate, °/s)
      const maxDeltaStep = ((this.steerSlewRateDeg * Math.PI) / 180) * dt;
      const diffDelta = targetDelta - this.steerAngle;
      const delta =
        this.steerAngle + Math.sign(diffDelta) * Math.min(Math.abs(diffDelta), maxDeltaStep);

      this.steerAngle = Math.max(-this.maxSteer, Math.min(this.maxSteer, delta));

      // Direksiyon açısal değişim hızı (°/s) ve anlık yanal ivme (m/s^2)
      if (dt > 0) {
        this.steerRateDeg =
          (Math.abs(this.steerAngle - this.prevSteerAngle) * (180 / Math.PI)) / dt;
      }
      this.lateralAccel =
        (this.speed * this.speed * Math.tan(this.steerAngle)) / Math.max(1.2, this.wheelbase);

      const sY = this.lateralSlipRate;
      const yD = this.yawKick;

      if (this.physicsMode === "dynamic" && Math.abs(this.speed) >= 1.8) {
        // === DİNAMİK BİSİKLET MODELİ + PACEJKA MAGIC FORMULA LASTİK FİZİĞİ ===
        const vx = Math.max(1.8, this.speed);
        const L = Math.max(1.2, this.wheelbase);
        const lf = L * 0.48;
        const lr = L * 0.52;
        const g = 9.81;
        const Fzf = this.mass * g * (lr / L);
        const Fzr = this.mass * g * (lf / L);
        const mu = Math.max(0.18, this.surfaceMu);

        // Pacejka Magic Formula (B=8.5, C=1.35, D=mu*Fz)
        const pacejkaFy = (alpha, Fz) => {
          const D = mu * Fz;
          return D * Math.sin(1.35 * Math.atan(8.5 * alpha));
        };

        const dynDeriv = (psi, vy, r) => {
          const alphaF = delta - Math.atan2(vy + lf * r, vx);
          const alphaR = -Math.atan2(vy - lr * r, vx);
          const Fyf = pacejkaFy(alphaF, Fzf);
          const Fyr = pacejkaFy(alphaR, Fzr);

          const cosD = Math.cos(delta);
          const dvy = (Fyf * cosD + Fyr) / this.mass - vx * r;
          const dr = (lf * Fyf * cosD - lr * Fyr) / this.Iz + yD * 2.5;
          const dx = vx * Math.cos(psi) - vy * Math.sin(psi);
          const dy = vx * Math.sin(psi) + vy * Math.cos(psi) + sY;
          return [dx, dy, r, dvy, dr];
        };

        const k1 = dynDeriv(this.psi, this.vy, this.yawRate);
        const k2 = dynDeriv(
          this.psi + 0.5 * dt * k1[2],
          this.vy + 0.5 * dt * k1[3],
          this.yawRate + 0.5 * dt * k1[4]
        );
        const k3 = dynDeriv(
          this.psi + 0.5 * dt * k2[2],
          this.vy + 0.5 * dt * k2[3],
          this.yawRate + 0.5 * dt * k2[4]
        );
        const k4 = dynDeriv(
          this.psi + dt * k3[2],
          this.vy + dt * k3[3],
          this.yawRate + dt * k3[4]
        );

        this.x += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
        this.y += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
        this.psi = wrapAngle(
          this.psi + (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2])
        );
        this.vy = Math.max(-12, Math.min(12, this.vy + (dt / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3])));
        this.yawRate = Math.max(-4, Math.min(4, this.yawRate + (dt / 6) * (k1[4] + 2 * k2[4] + 2 * k3[4] + k4[4])));

        this.slipAngleDeg = (Math.atan2(this.vy, vx) * 180) / Math.PI;
        this.lateralAccel = vx * this.yawRate + k1[3];
        this.isDrifting = Math.abs(this.slipAngleDeg) > 4.5;
      } else {
        // === KİNEMATİK BİSİKLET MODELİ (RK4) ===
        const k1 = this._derivatives(this.psi, delta, sY, yD);
        const k2 = this._derivatives(this.psi + 0.5 * dt * k1[2], delta, sY, yD);
        const k3 = this._derivatives(this.psi + 0.5 * dt * k2[2], delta, sY, yD);
        const k4 = this._derivatives(this.psi + dt * k3[2], delta, sY, yD);

        this.x += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
        this.y += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
        const dPsiAvg = (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]) / 6;
        this.psi = wrapAngle(this.psi + dt * dPsiAvg);
        this.yawRate = dPsiAvg;
        this.vy = 0;
        this.slipAngleDeg = 0;
        this.isDrifting = false;
      }

      if (this.roadProfile !== "custom") {
        this.y = Math.max(-12, Math.min(12, this.y));
      }

      const lastPt = this.trail[this.trail.length - 1];
      if (!lastPt || Math.hypot(this.x - lastPt.x, this.y - lastPt.y) > 0.35) {
        this.trail.push({ x: this.x, y: this.y });
        if (this.trail.length > 260) {
          this.trail.shift();
        }
      }
    }
  }

  ns.wrapAngle = wrapAngle;
  ns.LongitudinalModel = LongitudinalModel;
  ns.LateralBicycleModel = LateralBicycleModel;
})(window.PIDSim);

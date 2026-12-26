/**
 * lidar.js — Sanal 2D LiDAR Sensörü (Ray-Casting), Engel Yöneticisi ve Algılama->Kontrol Katmanı
 *
 * Özellikler:
 *  - ObstacleManager : Koniler (çember) ve duran araçlar (yönelimli dikdörtgen / OBB)
 *  - LidarSensor     : Ön tampon merkezinden 2D ray-casting, Gaussian menzil gürültüsü,
 *                      en yakın engel mesafesi/açısı ve TTC (Time to Collision) tahmini
 *  - PerceptionPlanner : Sadece İzle (Passive), Acil Frenleme (AEB) ve Basit Engel Kaçınma (Avoidance)
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  /**
   * =========================================================================
   * 1. Engel Yöneticisi (ObstacleManager)
   * =========================================================================
   */
  class ObstacleManager {
    constructor() {
      this.obstacles = []; // { id, type: 'cone'|'car', x, y, radius, length, width, heading }
      this._nextId = 1;
    }

    clear() {
      this.obstacles.length = 0;
    }

    /**
     * Parkura yeni engel ekler.
     * @param {number} x       - Dünya X konumu (m)
     * @param {number} y       - Dünya Y konumu (m)
     * @param {string} type    - 'cone' | 'car'
     * @param {number} heading - Duran araç için yol teğet yönelimi (rad)
     */
    addObstacle(x, y, type = "cone", heading = 0) {
      const obs =
        type === "car"
          ? {
              id: this._nextId++,
              type: "car",
              x,
              y,
              length: 4.2,
              width: 1.9,
              heading,
              radius: 2.3, // Hızlı ön eleme (bounding circle)
            }
          : {
              id: this._nextId++,
              type: "cone",
              x,
              y,
              radius: 0.45,
              length: 0.9,
              width: 0.9,
              heading: 0,
            };
      this.obstacles.push(obs);
      return obs;
    }

    /**
     * Verilen dünya koordinatına en yakın engeli (yarıçap toleransı içinde) siler.
     */
    removeAt(wx, wy, hitPadding = 0.85) {
      let bestIdx = -1;
      let bestDist = Infinity;

      for (let i = 0; i < this.obstacles.length; i++) {
        const o = this.obstacles[i];
        const d = Math.hypot(wx - o.x, wy - o.y);
        const threshold = (o.type === "car" ? 2.4 : o.radius) + hitPadding;
        if (d <= threshold && d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }

      if (bestIdx !== -1) {
        this.obstacles.splice(bestIdx, 1);
        return true;
      }
      return false;
    }

    /**
     * Aracın önündeki yol profili boyunca gerçekçi örnek engel senaryosu oluşturur:
     *  - Yakın şerit ortasında trafik konisi
     *  - Orta mesafede şeritte duran araç
     *  - İleride iki kenarda dar geçit konileri
     */
    loadSampleScenario(vehicle) {
      this.clear();

      // Özel spline parkurda engelleri parkurun ilk birkaç segmentine yerleştir
      if (vehicle.roadProfile === "custom" && vehicle.customPath && vehicle.customPath.length >= 15) {
        const path = vehicle.customPath;
        const idx1 = Math.min(path.length - 1, Math.floor(path.length * 0.14));
        const idx2 = Math.min(path.length - 1, Math.floor(path.length * 0.36));
        const idx3 = Math.min(path.length - 1, Math.floor(path.length * 0.60));

        const p1 = path[idx1];
        this.addObstacle(p1.x, p1.y, "cone", 0);

        const p2 = path[idx2];
        this.addObstacle(p2.x + p2.nx * 0.25, p2.y + p2.ny * 0.25, "car", p2.yaw);

        const p3 = path[idx3];
        this.addObstacle(p3.x + p3.nx * 2.1, p3.y + p3.ny * 2.1, "cone", 0);
        this.addObstacle(p3.x - p3.nx * 2.1, p3.y - p3.ny * 2.1, "cone", 0);
        return;
      }

      const baseX = vehicle.x;

      // 1) 18 m ileride şerit merkezinde trafik konisi
      const x1 = baseX + 18;
      this.addObstacle(x1, vehicle.getBaseReferenceY(x1) + 0.15, "cone", 0);

      // 2) 38 m ileride şeritte duran araç
      const x2 = baseX + 38;
      this.addObstacle(
        x2,
        vehicle.getBaseReferenceY(x2) - 0.35,
        "car",
        vehicle.getReferenceHeading(x2)
      );

      // 3) 60 m ileride dar geçit (iki yanda koniler)
      const x3 = baseX + 60;
      const y3 = vehicle.getBaseReferenceY(x3);
      this.addObstacle(x3, y3 + 2.0, "cone", 0);
      this.addObstacle(x3, y3 - 2.0, "cone", 0);
      this.addObstacle(x3 + 5, y3 + 2.0, "cone", 0);
      this.addObstacle(x3 + 5, y3 - 2.0, "cone", 0);
    }
  }

  /**
   * =========================================================================
   * 2. Sanal 2D LiDAR Sensörü (Ray-Casting)
   * =========================================================================
   */
  class LidarSensor {
    constructor(options = {}) {
      this.enabled = options.enabled ?? true;
      this.fovDeg = options.fovDeg ?? 180;       // Görüş açısı (90° - 360°)
      this.maxRange = options.maxRange ?? 12.0;  // Maksimum menzil (5 - 25 m)
      this.numRays = options.numRays ?? 90;      // Işın sayısı (30 - 180)
      this.noiseStd = options.noiseStd ?? 0.04;  // Ölçüm gürültüsü σ (0.0 - 0.3 m)

      // Son tarama sonuçları
      this.origin = { x: 0, y: 0 };
      this.rays = [];
      this.minDist = Infinity;
      this.minAngleDeg = 0;
      this.ttc = Infinity;
      this.frontCorridorMinDist = Infinity;
    }

    /**
     * Işın — Çember kesişimi (en yakın pozitif mesafe t <= maxT, yoksa null)
     */
    _intersectCircle(ox, oy, dx, dy, cx, cy, r, maxT) {
      const fx = ox - cx;
      const fy = oy - cy;
      const b = 2 * (fx * dx + fy * dy);
      const c = fx * fx + fy * fy - r * r;
      const disc = b * b - 4 * c;
      if (disc < 0) return null;
      const sqrtD = Math.sqrt(disc);
      const t1 = (-b - sqrtD) * 0.5;
      if (t1 >= 0 && t1 <= maxT) return t1;
      const t2 = (-b + sqrtD) * 0.5;
      if (t2 >= 0 && t2 <= maxT) return t2;
      return null;
    }

    /**
     * Işın — Yönelimli Dikdörtgen (OBB / Duran Araç) kesişimi (Slab yöntemi)
     */
    _intersectOBB(ox, oy, dx, dy, obs, maxT) {
      // Işını engelin yerel koordinat sistemine taşı
      const cosH = Math.cos(-obs.heading);
      const sinH = Math.sin(-obs.heading);
      const relX = ox - obs.x;
      const relY = oy - obs.y;

      const lx = relX * cosH - relY * sinH;
      const ly = relX * sinH + relY * cosH;
      const ldx = dx * cosH - dy * sinH;
      const ldy = dx * sinH + dy * cosH;

      const halfL = obs.length * 0.5;
      const halfW = obs.width * 0.5;

      let tMin = 0;
      let tMax = maxT;

      // X ekseni slab
      if (Math.abs(ldx) < 1e-8) {
        if (lx < -halfL || lx > halfL) return null;
      } else {
        let t1 = (-halfL - lx) / ldx;
        let t2 = (halfL - lx) / ldx;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) return null;
      }

      // Y ekseni slab
      if (Math.abs(ldy) < 1e-8) {
        if (ly < -halfW || ly > halfW) return null;
      } else {
        let t1 = (-halfW - ly) / ldy;
        let t2 = (halfW - ly) / ldy;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) return null;
      }

      return tMin >= 0 && tMin <= maxT ? tMin : null;
    }

    /**
     * Ön tampon merkezinden 2D LiDAR taramasını gerçekleştirir.
     *
     * @param {LateralBicycleModel} vehicle
     * @param {Array} obstacles
     */
    scan(vehicle, obstacles) {
      // Sensör konumu: aracın ön tampon merkezi
      const bumperOffset = vehicle.wheelbase * 0.5 + 0.65;
      const ox = vehicle.x + bumperOffset * Math.cos(vehicle.psi);
      const oy = vehicle.y + bumperOffset * Math.sin(vehicle.psi);
      this.origin = { x: ox, y: oy };

      this.rays.length = 0;
      this.minDist = Infinity;
      this.minAngleDeg = 0;
      this.ttc = Infinity;
      this.frontCorridorMinDist = Infinity;

      if (!this.enabled) return;

      const fovRad = (this.fovDeg * Math.PI) / 180;
      const startAngle = -fovRad * 0.5;
      const count = Math.max(10, Math.round(this.numRays));
      const step = count > 1 ? fovRad / (count - 1) : 0;

      // Sadece menzil + tampon payı içindeki engelleri ön elemeden geçir (60 FPS performans)
      const nearby = [];
      for (let j = 0; j < obstacles.length; j++) {
        const obs = obstacles[j];
        const dCenter = Math.hypot(obs.x - ox, obs.y - oy);
        if (dCenter <= this.maxRange + obs.radius + 0.5) {
          nearby.push(obs);
        }
      }

      for (let i = 0; i < count; i++) {
        const angleRel = startAngle + i * step;
        const angleWorld = vehicle.psi + angleRel;
        const dx = Math.cos(angleWorld);
        const dy = Math.sin(angleWorld);

        let bestT = this.maxRange;
        let hit = false;

        for (let j = 0; j < nearby.length; j++) {
          const obs = nearby[j];
          const t =
            obs.type === "car"
              ? this._intersectOBB(ox, oy, dx, dy, obs, bestT)
              : this._intersectCircle(ox, oy, dx, dy, obs.x, obs.y, obs.radius, bestT);
          if (t !== null && t < bestT) {
            bestT = t;
            hit = true;
          }
        }

        // Engele çarpan ışınlara opsiyonel Gaussian sensör gürültüsü ekle
        let measuredDist = bestT;
        if (hit && this.noiseStd > 0) {
          const n = ns.gaussianRandom() * this.noiseStd;
          measuredDist = Math.max(0.1, Math.min(this.maxRange, bestT + n));
        }

        const hitX = ox + dx * measuredDist;
        const hitY = oy + dy * measuredDist;

        this.rays.push({
          angleRel,
          angleWorld,
          dist: measuredDist,
          rawDist: bestT,
          hit,
          hitX,
          hitY,
        });

        if (hit) {
          if (measuredDist < this.minDist) {
            this.minDist = measuredDist;
            this.minAngleDeg = (angleRel * 180) / Math.PI;
          }

          // Ön çarpışma koridoru kontrolü (aracın genişliği ±1.15 m içinde veya ±25° konide)
          const lateralDist = Math.abs(measuredDist * Math.sin(angleRel));
          const forwardDist = measuredDist * Math.cos(angleRel);
          if (forwardDist > 0 && lateralDist <= 1.15) {
            if (measuredDist < this.frontCorridorMinDist) {
              this.frontCorridorMinDist = measuredDist;
            }
            // TTC = mesafe / yaklaşma hızı (v * cos(angleRel))
            const closingSpeed = vehicle.speed * Math.cos(angleRel);
            if (closingSpeed > 0.25) {
              const rayTtc = measuredDist / closingSpeed;
              if (rayTtc < this.ttc) {
                this.ttc = rayTtc;
              }
            }
          }
        }
      }
    }
  }

  /**
   * =========================================================================
   * 3. Algılama -> Kontrol Güvenlik & Reaksiyon Planlayıcısı
   *    Modlar: 'passive' (Sadece İzle) | 'aeb' (Acil Frenleme) | 'avoidance' (Kaçınma)
   * =========================================================================
   */
  class PerceptionPlanner {
    constructor() {
      this.reactionMode = "passive"; // 'passive' | 'aeb' | 'avoidance'
      this.aebDistance = 3.5;        // Kritik AEB mesafesi (m)
      this.aebActive = false;
      this.avoidanceActive = false;
      this.currentOffset = 0;        // Mevcut yumuşatılmış yanal kaçınma ofseti (m)
      this.targetOffset = 0;
      this.holdTimer = 0;            // Engeli geçtikten sonra güvenli geri dönüş beklemesi
    }

    reset() {
      this.aebActive = false;
      this.avoidanceActive = false;
      this.currentOffset = 0;
      this.targetOffset = 0;
      this.holdTimer = 0;
    }

    /**
     * LiDAR verisine göre hız (AEB) ve referans yanal ofset (Avoidance) kararını üretir.
     *
     * @param {LidarSensor} lidar
     * @param {LateralBicycleModel} vehicle
     * @param {number} desiredSpeed - Kullanıcının sürgüden seçtiği hedef ileri hız (m/s)
     * @param {number} dt           - Zaman adımı (s)
     * @returns {object}            - { targetSpeed, lateralOffset, aebActive, avoidanceActive }
     */
    update(lidar, vehicle, desiredSpeed, dt) {
      if (!lidar.enabled || this.reactionMode === "passive") {
        this.aebActive = false;
        this.avoidanceActive = false;
        this.targetOffset = 0;
        this.currentOffset += (0 - this.currentOffset) * Math.min(1, dt * 4);
        return {
          targetSpeed: desiredSpeed,
          lateralOffset: this.currentOffset,
          aebActive: false,
          avoidanceActive: false,
        };
      }

      // 1. ACİL FRENLEME (AEB)
      if (this.reactionMode === "aeb") {
        this.avoidanceActive = false;
        this.targetOffset = 0;
        this.currentOffset += (0 - this.currentOffset) * Math.min(1, dt * 5);

        const trigger = lidar.frontCorridorMinDist <= this.aebDistance;
        this.aebActive = trigger;

        // AEB aktifse yüksek ivmeyle frenle, değilse hedef hıza yumuşakça dön
        let nextSpeed = vehicle.speed;
        if (trigger) {
          nextSpeed = Math.max(0, vehicle.speed - 16.0 * dt);
        } else {
          const diff = desiredSpeed - vehicle.speed;
          nextSpeed = vehicle.speed + Math.sign(diff) * Math.min(Math.abs(diff), 6.0 * dt);
        }

        return {
          targetSpeed: nextSpeed,
          lateralOffset: 0,
          aebActive: this.aebActive,
          avoidanceActive: false,
        };
      }

      // 2. BASİT ENGEL KAÇINMA (AVOIDANCE)
      this.aebActive = false;
      const detectRange = Math.min(lidar.maxRange, Math.max(7.5, desiredSpeed * 0.72));

      // Ön bölgedeki ışın vuruşlarını sol (+angleRel) ve sağ (-angleRel) olarak analiz et
      let blockedCenter = false;
      let leftClearScore = 0;
      let rightClearScore = 0;
      let closestForward = Infinity;

      for (let i = 0; i < lidar.rays.length; i++) {
        const r = lidar.rays[i];
        const fwd = r.dist * Math.cos(r.angleRel);
        const lat = r.dist * Math.sin(r.angleRel);

        if (r.angleRel > 0.08 && r.angleRel < 0.75) {
          leftClearScore += r.dist;
        } else if (r.angleRel < -0.08 && r.angleRel > -0.75) {
          rightClearScore += r.dist;
        }

        if (r.hit && fwd > 0.2 && fwd <= detectRange && Math.abs(lat) <= 1.35) {
          blockedCenter = true;
          if (fwd < closestForward) closestForward = fwd;
        }
      }

      if (blockedCenter) {
        // Daha geniş boşluk olan tarafa (+2.4 m sol veya -2.4 m sağ) geçici ofset belirle
        if (Math.abs(this.targetOffset) < 0.5) {
          this.targetOffset = leftClearScore >= rightClearScore ? 2.4 : -2.4;
        }
        this.holdTimer = 0.65;
        this.avoidanceActive = true;
      } else if (this.holdTimer > 0) {
        this.holdTimer = Math.max(0, this.holdTimer - dt);
        this.avoidanceActive = true;
      } else {
        this.targetOffset = 0;
        this.avoidanceActive = Math.abs(this.currentOffset) > 0.15;
      }

      // Yanal ofseti yumuşak birinci derece filtre ile uygula (ani sıçramayı önler)
      const rate = blockedCenter ? 4.5 : 2.4;
      this.currentOffset += (this.targetOffset - this.currentOffset) * Math.min(1, dt * rate);

      // Kaçınma sırasında çok yakın engel varsa hızı hafifçe düşür (güvenlik)
      const safeSpeed =
        closestForward < 4.0 ? Math.max(5.0, desiredSpeed * 0.65) : desiredSpeed;
      const speedDiff = safeSpeed - vehicle.speed;
      const nextSpeed =
        vehicle.speed + Math.sign(speedDiff) * Math.min(Math.abs(speedDiff), 8.0 * dt);

      return {
        targetSpeed: nextSpeed,
        lateralOffset: this.currentOffset,
        aebActive: false,
        avoidanceActive: this.avoidanceActive,
      };
    }
  }

  ns.ObstacleManager = ObstacleManager;
  ns.LidarSensor = LidarSensor;
  ns.PerceptionPlanner = PerceptionPlanner;
})(window.PIDSim);

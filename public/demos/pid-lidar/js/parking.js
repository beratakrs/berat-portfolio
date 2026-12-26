/**
 * parking.js — Mod D: Otonom Park Etme (Paralel & 90° Dikey), Çarpışma Kontrolü ve 60 FPS Çizici
 *
 * Sınıflar:
 *  - CollisionChecker : Yönelimli dikdörtgenler (OBB) arası SAT çarpışma ve en yakın tampon mesafesi
 *  - ParkingPlanner   : İki-daire S-eğrisi (Paralel) ve 90° çeyrek daire (Dikey) yol planlayıcı +
 *                       6 aşamalı Durum Makinesi (SCANNING -> ALIGNING -> ARC1 -> ARC2 -> ADJUST -> PARKED)
 *  - ParkingRenderer  : 60 FPS Canvas 2D çizici (park kutusu, park araçları, bounding box, planlanan yay, LiDAR)
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  const PARKING_STATES = [
    { key: "SCANNING", label: "ARAMA (SCANNING)" },
    { key: "ALIGNING", label: "HİZALANMA (ALIGNING)" },
    { key: "ARC1", label: "GERİ GİRİŞ 1 (ARC 1)" },
    { key: "ARC2", label: "GERİ DÜZLEME (ARC 2)" },
    { key: "ADJUST", label: "ORTALAMA (ADJUST)" },
    { key: "PARKED", label: "PARK EDİLDİ (PARKED)" },
  ];

  /**
   * =========================================================================
   * 1. Çarpışma ve Tampon Mesafesi Kontrolcüsü (CollisionChecker — SAT)
   * =========================================================================
   */
  class CollisionChecker {
    /**
     * Bir dikdörtgen aracın 4 dünya köşesini döndürür.
     */
    static getCorners(x, y, heading, length, width) {
      const c = Math.cos(heading);
      const s = Math.sin(heading);
      const hl = length * 0.5;
      const hw = width * 0.5;
      return [
        { x: x + hl * c - hw * s, y: y + hl * s + hw * c }, // Ön-Sol
        { x: x + hl * c + hw * s, y: y + hl * s - hw * c }, // Ön-Sağ
        { x: x - hl * c + hw * s, y: y - hl * s - hw * c }, // Arka-Sağ
        { x: x - hl * c - hw * s, y: y - hl * s + hw * c }, // Arka-Sol
      ];
    }

    static _project(corners, ax, ay) {
      let min = Infinity;
      let max = -Infinity;
      for (let i = 0; i < corners.length; i++) {
        const p = corners[i].x * ax + corners[i].y * ay;
        if (p < min) min = p;
        if (p > max) max = p;
      }
      return { min, max };
    }

    /**
     * İki OBB arasında SAT çarpışma testi ve yaklaşık minimum ayrım mesafesi (m).
     */
    static checkOBB(cA, cB) {
      const axes = [];
      for (const poly of [cA, cB]) {
        for (let i = 0; i < 2; i++) {
          const p1 = poly[i];
          const p2 = poly[(i + 1) % 4];
          const ex = p2.x - p1.x;
          const ey = p2.y - p1.y;
          const len = Math.hypot(ex, ey) || 1;
          axes.push({ x: -ey / len, y: ex / len });
        }
      }

      let maxGap = -Infinity;
      for (let i = 0; i < axes.length; i++) {
        const a = axes[i];
        const pA = CollisionChecker._project(cA, a.x, a.y);
        const pB = CollisionChecker._project(cB, a.x, a.y);
        const gap = Math.max(pB.min - pA.max, pA.min - pB.max);
        if (gap > maxGap) maxGap = gap;
      }

      return {
        colliding: maxGap < 0,
        clearance: Math.max(0, maxGap),
      };
    }

    /**
     * Ego aracı tüm park etmiş araçlar ve kaldırım sınırına karşı test eder.
     */
    static evaluate(ego, parkedCars, curbY) {
      const egoCorners = CollisionChecker.getCorners(
        ego.x,
        ego.y,
        ego.psi,
        ego.length,
        ego.width
      );

      let colliding = false;
      let minClearance = Infinity;

      for (let i = 0; i < parkedCars.length; i++) {
        const p = parkedCars[i];
        const pCorners = CollisionChecker.getCorners(p.x, p.y, p.heading, p.length, p.width);
        const res = CollisionChecker.checkOBB(egoCorners, pCorners);
        if (res.colliding) colliding = true;
        if (res.clearance < minClearance) minClearance = res.clearance;
      }

      // Kaldırım / arka duvar sınırı kontrolü
      if (curbY !== null && curbY !== undefined) {
        for (let i = 0; i < egoCorners.length; i++) {
          const dCurb = egoCorners[i].y - curbY;
          if (dCurb < 0) colliding = true;
          if (Math.max(0, dCurb) < minClearance) minClearance = Math.max(0, dCurb);
        }
      }

      return { colliding, minClearance, egoCorners };
    }
  }

  /**
   * =========================================================================
   * 2. Otonom Park Planlayıcısı & Durum Makinesi (ParkingPlanner)
   * =========================================================================
   */
  class ParkingPlanner {
    constructor() {
      this.scenario = "parallel";  // 'parallel' | 'perpendicular'
      this.controlMode = "auto";   // 'auto' | 'manual'
      this.running = false;

      // Ayarlanabilir park parametreleri
      this.slotLength = 6.8;       // Paralel park boşluğu (m)
      this.slotWidth = 2.6;        // Park cebi genişliği (m)
      this.maxSteerDeg = 32;       // Maksimum direksiyon açısı (±°)

      // Ego araç (Geri vites destekli kinematik bisiklet)
      this.ego = {
        x: -8.5,
        y: 2.8,
        psi: 0,
        v: 0,
        steerAngle: 0,
        wheelbase: 2.7,
        length: 4.2,
        width: 1.85,
      };

      // Sahne nesneleri
      this.slot = { x: 0, y: 0, length: 6.4, width: 2.6, targetYaw: 0 };
      this.parkedCars = [];
      this.curbY = -1.6;
      this.plannedPath = [];

      // Mevcut LidarSensor sınıfını 360° park sensörü olarak kullan
      this.lidar = new ns.LidarSensor({
        enabled: true,
        fovDeg: 360,
        maxRange: 7.5,
        numRays: 72,
        noiseStd: 0.01,
      });

      // Durum Makinesi & Metrikler
      this.state = "SCANNING";
      this.elapsedTime = 0;
      this.collisionOccurred = false;
      this.currentlyColliding = false;
      this.minBumperDist = Infinity;
      this.egoCorners = [];

      // Planlanan geometrik dönüm noktaları
      this._plan = { alignX: 0, theta: 0, steerMag: 0.5, R: 4.8 };
      this._manualKeys = { w: false, s: false, a: false, d: false };

      this.reset();
    }

    /**
     * Senaryoyu (Paralel veya 90° Dikey) ve geometrik S-eğrisini/çeyrek yayı kurar.
     */
    reset(randomize = false) {
      if (randomize) {
        if (this.scenario === "parallel") {
          this.slotLength = Number((5.6 + Math.random() * 2.0).toFixed(1));
          this.slotWidth = Number((2.3 + Math.random() * 0.6).toFixed(1));
        } else {
          this.slotWidth = Number((2.5 + Math.random() * 0.8).toFixed(1));
        }
      }

      const carL = this.ego.length;
      const carW = this.ego.width;
      const maxSteerRad = (this.maxSteerDeg * Math.PI) / 180;
      const useSteer = maxSteerRad;
      const R = this.ego.wheelbase / Math.tan(useSteer);

      this.parkedCars = [];
      this.plannedPath = [];

      if (this.scenario === "parallel") {
        // Paralel Park: İki araç arası geri geri S-eğrisi
        const laneY = 2.65;
        this.slot = { x: 0, y: 0, length: this.slotLength, width: this.slotWidth, targetYaw: 0 };
        this.curbY = -this.slotWidth * 0.5 - 0.45;

        const halfGap = this.slotLength * 0.5;
        this.parkedCars.push(
          { type: "car", x: -(halfGap + carL * 0.5), y: 0, heading: 0, length: carL, width: carW, radius: 2.3 },
          { type: "car", x: +(halfGap + carL * 0.5), y: 0, heading: 0, length: carL, width: carW, radius: 2.3 }
        );

        // İki eşit teğet daire yayı hesabı: dy = 2 * R * (1 - cos(theta))
        const dy = laneY - this.slot.y;
        const cosTheta = Math.max(-0.5, Math.min(0.98, 1 - dy / (2 * R)));
        const theta = Math.acos(cosTheta);
        const dx = 2 * R * Math.sin(theta);

        this._plan = {
          alignX: this.slot.x + dx - 1.3,
          theta,
          steerMag: useSteer,
          R,
          laneY,
          dx,
        };

        this.ego.x = -8.5 + (randomize ? (Math.random() - 0.5) * 2.0 : 0);
        this.ego.y = laneY;
        this.ego.psi = 0;
        this.ego.v = 0;
        this.ego.steerAngle = 0;

        // Planlanan S-eğrisi (Arc 1 + Arc 2) noktalarını ön-hesapla
        this._buildParallelPlannedPath();
      } else {
        // Dikey Park (90° Geri Geri Park)
        const slotY = -1.6;
        const laneY = slotY + R + 1.4;
        this.slot = {
          x: 0,
          y: slotY,
          length: 5.0,
          width: this.slotWidth,
          targetYaw: Math.PI / 2,
        };
        this.curbY = slotY - 2.85;

        const sideOffset = this.slotWidth * 0.5 + carW * 0.5 + 0.18;
        this.parkedCars.push(
          { type: "car", x: -sideOffset, y: slotY, heading: Math.PI / 2, length: carL, width: carW, radius: 2.3 },
          { type: "car", x: +sideOffset, y: slotY, heading: Math.PI / 2, length: carL, width: carW, radius: 2.3 }
        );

        this._plan = {
          alignX: this.slot.x + R,
          theta: Math.PI / 2,
          steerMag: useSteer,
          R,
          laneY,
        };

        this.ego.x = -7.5 + (randomize ? (Math.random() - 0.5) * 1.6 : 0);
        this.ego.y = laneY;
        this.ego.psi = 0;
        this.ego.v = 0;
        this.ego.steerAngle = 0;

        this._buildPerpendicularPlannedPath();
      }

      this.state = "SCANNING";
      this.elapsedTime = 0;
      this.collisionOccurred = false;
      this.currentlyColliding = false;
      this._updateSensors();
    }

    _buildParallelPlannedPath() {
      const { alignX, theta, R, laneY, dx } = this._plan;
      const pts = [];
      const endX = alignX - dx;
      // Arc 1: (alignX, laneY) -> orta nokta (çember merkezi: (alignX, laneY - R))
      const c1x = alignX;
      const c1y = laneY - R;
      for (let i = 0; i <= 18; i++) {
        const a = Math.PI / 2 + (theta * i) / 18;
        pts.push({ x: c1x + R * Math.cos(a), y: c1y + R * Math.sin(a) });
      }
      // Arc 2: orta nokta -> (endX, slot.y) -> ardından ADJUST ile (slot.x, slot.y)
      const c2x = endX;
      const c2y = this.slot.y + R;
      for (let i = 1; i <= 18; i++) {
        const a = -Math.PI / 2 + theta * (1 - i / 18);
        pts.push({ x: c2x + R * Math.cos(a), y: c2y + R * Math.sin(a) });
      }
      pts.push({ x: this.slot.x, y: this.slot.y });
      this.plannedPath = pts;
    }

    _buildPerpendicularPlannedPath() {
      const { alignX, R, laneY } = this._plan;
      const pts = [];
      // 90° çeyrek daire yayı: merkez (alignX, laneY - R)
      const cx = alignX;
      const cy = laneY - R;
      for (let i = 0; i <= 20; i++) {
        const a = Math.PI / 2 + ((Math.PI / 2) * i) / 20;
        pts.push({ x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) });
      }
      // Düz geri giriş: (slot.x, laneY - R) -> (slot.x, slot.y)
      for (let i = 1; i <= 10; i++) {
        const frac = i / 10;
        pts.push({
          x: this.slot.x,
          y: cy + (this.slot.y - cy) * frac,
        });
      }
      this.plannedPath = pts;
    }

    _updateSensors() {
      const evalRes = CollisionChecker.evaluate(this.ego, this.parkedCars, this.curbY);
      this.currentlyColliding = evalRes.colliding;
      if (evalRes.colliding) this.collisionOccurred = true;
      this.minBumperDist = evalRes.minClearance;
      this.egoCorners = evalRes.egoCorners;

      // Mevcut LidarSensor sınıfı ile park halindeki araçları tara
      this.lidar.scan(this.ego, this.parkedCars);
    }

    /**
     * Geri vites destekli RK4 kinematik bisiklet adımı (v < 0 ve v > 0).
     */
    _stepVehicle(targetV, targetSteer, dt) {
      const maxSteerRad = (this.maxSteerDeg * Math.PI) / 180;
      const clampedSteer = Math.max(-maxSteerRad, Math.min(maxSteerRad, targetSteer));

      // Gerçekçi direksiyon hız limiti (180 °/s) ve hızlanma/frenleme
      const maxSteerStep = ((180 * Math.PI) / 180) * dt;
      const ds = clampedSteer - this.ego.steerAngle;
      this.ego.steerAngle += Math.sign(ds) * Math.min(Math.abs(ds), maxSteerStep);

      const dv = targetV - this.ego.v;
      this.ego.v += Math.sign(dv) * Math.min(Math.abs(dv), 4.5 * dt);

      const v = this.ego.v;
      const L = this.ego.wheelbase;
      const delta = this.ego.steerAngle;

      const deriv = (psi) => [
        v * Math.cos(psi),
        v * Math.sin(psi),
        (v / L) * Math.tan(delta),
      ];

      const k1 = deriv(this.ego.psi);
      const k2 = deriv(this.ego.psi + 0.5 * dt * k1[2]);
      const k3 = deriv(this.ego.psi + 0.5 * dt * k2[2]);
      const k4 = deriv(this.ego.psi + dt * k3[2]);

      this.ego.x += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
      this.ego.y += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
      this.ego.psi = ns.wrapAngle(
        this.ego.psi + (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2])
      );
    }

    /**
     * Tek bir simülasyon adımı (Otonom Durum Makinesi veya Manuel W/A/S/D).
     */
    step(dt) {
      if (!this.running) return;

      if (this.controlMode === "manual") {
        this.elapsedTime += dt;
        const k = this._manualKeys;
        const targetV = k.w ? 3.2 : k.s ? -2.4 : 0;
        const maxS = (this.maxSteerDeg * Math.PI) / 180;
        const targetSteer = k.a ? maxS : k.d ? -maxS : 0;
        this._stepVehicle(targetV, targetSteer, dt);
        this._updateSensors();

        // Manuel modda park kutusuna yerleşip durduysa PARKED bildir
        const m = this.getMetrics();
        if (Math.abs(this.ego.v) < 0.15 && m.centerErrorCm < 45 && m.angleErrorDeg < 6) {
          this.state = "PARKED";
        } else {
          this.state = "ADJUST";
        }
        return;
      }

      // === OTONOM PARK DURUM MAKİNESİ ===
      if (this.state === "PARKED") {
        this._stepVehicle(0, 0, dt);
        this._updateSensors();
        return;
      }

      this.elapsedTime += dt;
      const { alignX, theta, steerMag } = this._plan;
      let cmdV = 0;
      let cmdSteer = 0;

      if (this.state === "SCANNING") {
        cmdV = 3.2;
        cmdSteer = 0;
        if (this.ego.x >= this.slot.x - 0.5) {
          this.state = "ALIGNING";
        }
      } else if (this.state === "ALIGNING") {
        const remX = alignX - this.ego.x;
        cmdV = Math.max(0.6, Math.min(2.6, remX * 1.1));
        cmdSteer = 0;
        if (remX <= 0.06) {
          this.ego.v = 0;
          this.state = "ARC1";
        }
      } else if (this.state === "ARC1") {
        // Geri vites (v < 0) + sağa tam kırış (psi artar: 0 -> theta)
        // Not: v < 0 ve delta < 0 => dpsi = (v/L)*tan(delta) > 0
        cmdSteer = -steerMag;
        const steerReady = Math.abs(this.ego.steerAngle - cmdSteer) < 0.08;
        cmdV = steerReady ? -1.85 : 0;
        if (this.ego.psi >= theta - 0.015) {
          this.ego.v = 0;
          this.state = "ARC2";
        }
      } else if (this.state === "ARC2") {
        if (this.scenario === "parallel") {
          // Paralel düzleme: Geri vites + sola kırış (psi: theta -> 0)
          cmdSteer = +steerMag;
          const steerReady = Math.abs(this.ego.steerAngle - cmdSteer) < 0.08;
          cmdV = steerReady ? -1.75 : 0;
          if (this.ego.psi <= 0.015) {
            this.ego.v = 0;
            this.state = "ADJUST";
          }
        } else {
          // Dikey 90° düz geri giriş: (x=0, y=slot.y) hedefine düz geri in
          const errY = this.ego.y - this.slot.y;
          const yawErr = ns.wrapAngle(this.slot.targetYaw - this.ego.psi);
          const latErr = this.slot.x - this.ego.x;
          cmdSteer = Math.max(-0.35, Math.min(0.35, -1.6 * yawErr + 0.5 * latErr));
          cmdV = -Math.max(0.55, Math.min(1.6, errY * 0.9));
          if (errY <= 0.06) {
            this.ego.v = 0;
            this.state = "ADJUST";
          }
        }
      } else if (this.state === "ADJUST") {
        if (this.scenario === "parallel") {
          const errX = this.slot.x - this.ego.x;
          const yawErr = ns.wrapAngle(this.slot.targetYaw - this.ego.psi);
          cmdSteer = Math.max(-0.25, Math.min(0.25, (errX >= 0 ? 1 : -1) * 1.4 * yawErr));
          cmdV = Math.abs(errX) > 0.05 ? Math.sign(errX) * Math.min(1.0, Math.abs(errX) * 1.4) : 0;
          if (Math.abs(errX) <= 0.05 && Math.abs(this.ego.v) < 0.15) {
            this.ego.v = 0;
            this.ego.steerAngle = 0;
            this.state = "PARKED";
          }
        } else {
          const errY = this.slot.y - this.ego.y;
          cmdSteer = 0;
          cmdV = Math.abs(errY) > 0.04 ? Math.sign(errY) * Math.min(0.8, Math.abs(errY) * 1.2) : 0;
          if (Math.abs(errY) <= 0.05 && Math.abs(this.ego.v) < 0.15) {
            this.ego.v = 0;
            this.ego.steerAngle = 0;
            this.state = "PARKED";
          }
        }
      }

      this._stepVehicle(cmdV, cmdSteer, dt);
      this._updateSensors();
    }

    getMetrics() {
      const centerErrM = Math.hypot(this.ego.x - this.slot.x, this.ego.y - this.slot.y);
      const angleErrRad = Math.abs(ns.wrapAngle(this.slot.targetYaw - this.ego.psi));
      return {
        elapsedSec: this.elapsedTime,
        angleErrorDeg: (angleErrRad * 180) / Math.PI,
        centerErrorCm: centerErrM * 100,
        minBumperDist: this.minBumperDist,
        collisionOccurred: this.collisionOccurred,
        currentlyColliding: this.currentlyColliding,
      };
    }
  }

  /**
   * =========================================================================
   * 3. Mod D Park Tuvali Çizicisi (ParkingRenderer — 60 FPS)
   * =========================================================================
   */
  class ParkingRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
    }

    render(planner) {
      const canvas = this.canvas;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = this.ctx;
      ctx.save();
      ctx.scale(dpr, dpr);

      const W = rect.width;
      const H = rect.height;
      ctx.fillStyle = "#0b0b0e";
      ctx.fillRect(0, 0, W, H);

      const pxPerM = Math.min(W / 24, H / 13.5);
      const originX = W * 0.48;
      const originY = H * 0.58;
      const toScr = (wx, wy) => ({
        sx: originX + wx * pxPerM,
        sy: originY - wy * pxPerM,
      });

      // 1. İnce ızgara & asfalt alanı
      ctx.strokeStyle = "rgba(255,255,255,0.03)";
      ctx.lineWidth = 1;
      for (let gx = -14; gx <= 14; gx += 2) {
        const p = toScr(gx, 0);
        ctx.beginPath();
        ctx.moveTo(p.sx, 0);
        ctx.lineTo(p.sx, H);
        ctx.stroke();
      }

      // Kaldırım / Arka duvar sınırı
      const curbScr = toScr(0, planner.curbY);
      ctx.fillStyle = "#18181f";
      ctx.fillRect(0, curbScr.sy, W, H - curbScr.sy);
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, curbScr.sy);
      ctx.lineTo(W, curbScr.sy);
      ctx.stroke();

      // 2. Hedef Park Kutusu (Kesikli yeşil/mavi çerçeve)
      const sl = planner.slot;
      const slPt = toScr(sl.x, sl.y);
      ctx.save();
      ctx.translate(slPt.sx, slPt.sy);
      ctx.rotate(-sl.targetYaw);
      const slLenPx = sl.length * pxPerM;
      const slWidPx = sl.width * pxPerM;
      ctx.fillStyle =
        planner.state === "PARKED"
          ? "rgba(34, 197, 94, 0.16)"
          : "rgba(56, 189, 248, 0.08)";
      ctx.strokeStyle = planner.state === "PARKED" ? "#22c55e" : "#38bdf8";
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(-slLenPx / 2, -slWidPx / 2, slLenPx, slWidPx);
      ctx.fillRect(-slLenPx / 2, -slWidPx / 2, slLenPx, slWidPx);
      ctx.setLineDash([]);
      ctx.restore();

      // 3. Planlanan Geri Vites Yörüngesi (S-eğrisi / 90° yay)
      if (planner.plannedPath.length > 1) {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < planner.plannedPath.length; i++) {
          const pt = toScr(planner.plannedPath[i].x, planner.plannedPath[i].y);
          if (i === 0) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        ctx.strokeStyle = "rgba(34, 211, 238, 0.72)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 4. Park Halindeki Araçlar (Koyu/mat dikdörtgenler)
      for (const pc of planner.parkedCars) {
        const pt = toScr(pc.x, pc.y);
        ctx.save();
        ctx.translate(pt.sx, pt.sy);
        ctx.rotate(-pc.heading);
        const lPx = pc.length * pxPerM;
        const wPx = pc.width * pxPerM;
        ctx.fillStyle = "#1c1c23";
        ctx.strokeStyle = "rgba(161, 161, 170, 0.48)";
        ctx.lineWidth = 1.4;
        this._roundRect(ctx, -lPx / 2, -wPx / 2, lPx, wPx, 6);
        ctx.fill();
        ctx.stroke();
        // Cam silüeti
        ctx.fillStyle = "rgba(255,255,255,0.06)";
        this._roundRect(ctx, -lPx * 0.24, -wPx * 0.36, lPx * 0.48, wPx * 0.72, 3);
        ctx.fill();
        ctx.restore();
      }

      // 5. LiDAR Park Sensörü Işınları (Mevcut LidarSensor sınıfından)
      if (planner.lidar && planner.lidar.rays.length > 0) {
        const oPt = toScr(planner.lidar.origin.x, planner.lidar.origin.y);
        for (const r of planner.lidar.rays) {
          if (!r.hit) continue;
          const hPt = toScr(r.hitX, r.hitY);
          const close = r.dist < 1.2;
          ctx.strokeStyle = close ? "rgba(239, 68, 68, 0.45)" : "rgba(56, 189, 248, 0.22)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(oPt.sx, oPt.sy);
          ctx.lineTo(hPt.sx, hPt.sy);
          ctx.stroke();
          ctx.fillStyle = close ? "#ef4444" : "#38bdf8";
          ctx.beginPath();
          ctx.arc(hPt.sx, hPt.sy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 6. Ego Araç & Dönen Ön Tekerlekler
      const e = planner.ego;
      const ePt = toScr(e.x, e.y);
      ctx.save();
      ctx.translate(ePt.sx, ePt.sy);
      ctx.rotate(-e.psi);
      const eLPx = e.length * pxPerM;
      const eWPx = e.width * pxPerM;

      // Tekerlekler
      const drawW = (wx, wy, ang) => {
        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate(ang);
        ctx.fillStyle = "#e4e4e7";
        this._roundRect(ctx, -6, -2.6, 12, 5.2, 2);
        ctx.fill();
        ctx.restore();
      };
      drawW(-eLPx * 0.31, -eWPx / 2 - 2, 0);
      drawW(-eLPx * 0.31, eWPx / 2 + 2, 0);
      drawW(eLPx * 0.31, -eWPx / 2 - 2, -e.steerAngle);
      drawW(eLPx * 0.31, eWPx / 2 + 2, -e.steerAngle);

      // Gövde
      ctx.fillStyle = "#181922";
      ctx.strokeStyle = planner.currentlyColliding ? "#ef4444" : "#f4f4f5";
      ctx.lineWidth = 1.8;
      this._roundRect(ctx, -eLPx / 2, -eWPx / 2, eLPx, eWPx, 7);
      ctx.fill();
      ctx.stroke();

      // Ön cam
      ctx.fillStyle = "rgba(56, 189, 248, 0.3)";
      this._roundRect(ctx, eLPx * 0.08, -eWPx * 0.34, eLPx * 0.22, eWPx * 0.68, 3);
      ctx.fill();

      // Geri vites lambası (v < -0.05 iken beyaz yanar)
      if (e.v < -0.05) {
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = "#ffffff";
        ctx.shadowBlur = 8;
        ctx.fillRect(-eLPx / 2 - 1, -eWPx * 0.34, 3, 6);
        ctx.fillRect(-eLPx / 2 - 1, eWPx * 0.34 - 6, 3, 6);
        ctx.shadowBlur = 0;
      }
      ctx.restore();

      // 7. 4 Köşe Çarpışma Zarfı (Bounding Box)
      if (planner.egoCorners.length === 4) {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const p = toScr(planner.egoCorners[i].x, planner.egoCorners[i].y);
          if (i === 0) ctx.moveTo(p.sx, p.sy);
          else ctx.lineTo(p.sx, p.sy);
        }
        ctx.closePath();
        ctx.strokeStyle = planner.currentlyColliding
          ? "#ef4444"
          : "rgba(34, 197, 94, 0.45)";
        ctx.lineWidth = planner.currentlyColliding ? 2 : 1;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 8. Sağ Alt Canlı Telemetri HUD
      const steerDeg = (e.steerAngle * 180) / Math.PI;
      const gear = e.v < -0.05 ? "R" : e.v > 0.05 ? "D" : "P";
      ctx.font = '600 11.5px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = "right";
      ctx.fillStyle = planner.minBumperDist < 0.45 ? "#ef4444" : "#a1a1aa";
      ctx.fillText(
        `Vites: ${gear} · Hız: ${e.v.toFixed(1)} m/s · δ: ${steerDeg >= 0 ? "+" : ""}${steerDeg.toFixed(1)}°`,
        W - 16,
        H - 28
      );
      ctx.fillStyle = planner.minBumperDist < 0.45 ? "#fca5a5" : "#38bdf8";
      ctx.fillText(
        `En Yakın Tampon: ${Number.isFinite(planner.minBumperDist) ? planner.minBumperDist.toFixed(2) + " m" : "—"}`,
        W - 16,
        H - 12
      );

      ctx.restore();
    }

    _roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
  }

  ns.PARKING_STATES = PARKING_STATES;
  ns.CollisionChecker = CollisionChecker;
  ns.ParkingPlanner = ParkingPlanner;
  ns.ParkingRenderer = ParkingRenderer;
})(window.PIDSim);

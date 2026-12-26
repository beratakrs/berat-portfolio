/**
 * frenet_planner.js — Yerel Yörünge Planlayıcı (Frenet Lattice Planner)
 *
 * Aracın önünde 7 adet 5. derece minimum-jerk (quintic) aday yörünge üretir:
 *   d(u) = d0 + (df - d0) * (10u^3 - 15u^4 + 6u^5)
 * Her aday için engel çarpışma kontrolü ve maliyet (merkez sapması + yumuşaklık + engel payı)
 * hesaplayarak en güvenli ve konforlu yerel yörüngeyi seçer.
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  const CANDIDATE_OFFSETS = [-2.7, -1.8, -0.9, 0.0, 0.9, 1.8, 2.7];

  class FrenetLatticePlanner {
    constructor() {
      this.horizonMeters = 15.0; // İleri planlama ufku (m)
      this.numSamples = 18;      // Her aday yörüngedeki nokta sayısı
      this.selectedOffset = 0;   // Seçilen hedef yanal ofset (m)
      this.currentOffset = 0;    // Yumuşatılmış anlık ofset (m)
      this.candidates = [];      // Canvas çizimi için: [{ targetD, points, collision, cost, selected }]
      this.bestPathPoints = [];  // ROS 2 RViz2 / Foxglove MarkerArray için
    }

    reset() {
      this.selectedOffset = 0;
      this.currentOffset = 0;
      this.candidates = [];
      this.bestPathPoints = [];
    }

    _quinticBlend(u) {
      return u * u * u * (10 + u * (-15 + 6 * u));
    }

    _sampleTrackPoint(vehicle, ds, d, customStartIdx) {
      if (vehicle.roadProfile === "custom" && vehicle.customPath && vehicle.customPath.length >= 2) {
        const path = vehicle.customPath;
        const n = path.length;
        const stepIdx = Math.round(ds / 0.45);
        const idx = vehicle.customClosedLoop
          ? (customStartIdx + stepIdx) % n
          : Math.min(n - 1, customStartIdx + stepIdx);
        const pt = path[idx];
        return {
          x: pt.x + pt.nx * d,
          y: pt.y + pt.ny * d,
        };
      }

      const wx = vehicle.x + ds;
      const baseY = vehicle.getBaseReferenceY(wx);
      return { x: wx, y: baseY + d };
    }

    plan(vehicle, obstacles, desiredSpeed, dt) {
      const d0 = this.currentOffset;
      const horizon = Math.max(10.0, Math.min(18.0, desiredSpeed * 1.1));
      const customStartIdx =
        vehicle.roadProfile === "custom" && vehicle.customPath && vehicle.customPath.length >= 2
          ? vehicle.findClosestPointOnPath(vehicle.x, vehicle.y).index ?? 0
          : 0;

      const results = [];
      let best = null;

      for (let c = 0; c < CANDIDATE_OFFSETS.length; c++) {
        const targetD = CANDIDATE_OFFSETS[c];
        const points = [];
        let collision = false;
        let minClearance = Infinity;

        for (let i = 0; i <= this.numSamples; i++) {
          const u = i / this.numSamples;
          const ds = u * horizon;
          const d = d0 + (targetD - d0) * this._quinticBlend(u);
          const pt = this._sampleTrackPoint(vehicle, ds, d, customStartIdx);
          points.push(pt);

          for (let j = 0; j < obstacles.length; j++) {
            const obs = obstacles[j];
            const safeR = obs.type === "car" ? 2.15 : obs.radius + 1.05;
            const dist = Math.hypot(pt.x - obs.x, pt.y - obs.y);
            const clear = dist - safeR;
            if (clear < minClearance) minClearance = clear;
            if (clear <= 0) collision = true;
          }
        }

        const centerCost = 1.4 * targetD * targetD;
        const smoothCost = 0.85 * Math.pow(targetD - this.selectedOffset, 2);
        const obsCost =
          minClearance < 2.2 ? 6.0 * Math.pow(Math.max(0, 2.2 - minClearance), 2) : 0;
        const totalCost = collision ? Infinity : centerCost + smoothCost + obsCost;

        const cand = { targetD, points, collision, cost: totalCost, selected: false };
        results.push(cand);

        if (!collision && (!best || cand.cost < best.cost)) {
          best = cand;
        }
      }

      const allBlocked = best === null;
      if (best) {
        best.selected = true;
        this.selectedOffset = best.targetD;
        this.bestPathPoints = best.points;
      } else {
        this.bestPathPoints = [];
      }

      this.candidates = results;
      this.currentOffset += (this.selectedOffset - this.currentOffset) * Math.min(1, dt * 4.2);

      const targetSpeed = allBlocked
        ? Math.max(0, vehicle.speed - 14.0 * dt)
        : Math.abs(this.selectedOffset) > 0.5
        ? Math.min(desiredSpeed, Math.max(6.0, desiredSpeed * 0.82))
        : desiredSpeed;

      return { targetSpeed, lateralOffset: this.currentOffset, allBlocked };
    }
  }

  ns.FrenetLatticePlanner = FrenetLatticePlanner;
})(window.PIDSim);

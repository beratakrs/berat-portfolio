/**
 * waypoint_editor.js — Catmull-Rom Spline Üreticisi & İnteraktif Waypoint Parkur Editörü
 *
 * Özellikler:
 *  - SplineGenerator : Centripetal Catmull-Rom Spline ile pürüzsüz 2D yörünge (x, y, yaw, curvature, nx, ny, s)
 *  - Fiziksel uygunluk kontrolü: max_steer ve wheelbase değerine göre keskin viraj tespiti
 *  - WaypointEditor  : Ekleme, sürükle-bırak taşıma, silme, Kapalı Döngü (Loop), Undo/Temizle
 *  - JSON İçe/Dışa Aktarma (waypoint + loop + engeller) ve ROS 2 / CAN-Bus uyumlu CSV Dışa Aktarma
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  /**
   * =========================================================================
   * 1. Catmull-Rom Spline Üreticisi (SplineGenerator)
   * =========================================================================
   */
  class SplineGenerator {
    /**
     * Centripetal Catmull-Rom interpolasyon noktası (alpha = 0.5).
     */
    static _catmullRomPoint(p0, p1, p2, p3, t) {
      const alpha = 0.5;
      const dist = (a, b) => Math.max(1e-4, Math.hypot(b.x - a.x, b.y - a.y));

      const t0 = 0;
      const t1 = t0 + Math.pow(dist(p0, p1), alpha);
      const t2 = t1 + Math.pow(dist(p1, p2), alpha);
      const t3 = t2 + Math.pow(dist(p2, p3), alpha);

      const u = t1 + t * (t2 - t1);

      const lerp = (a, b, ta, tb) => {
        const denom = Math.max(1e-6, tb - ta);
        const w1 = (tb - u) / denom;
        const w2 = (u - ta) / denom;
        return { x: a.x * w1 + b.x * w2, y: a.y * w1 + b.y * w2 };
      };

      const A1 = lerp(p0, p1, t0, t1);
      const A2 = lerp(p1, p2, t1, t2);
      const A3 = lerp(p2, p3, t2, t3);

      const B1 = lerp(A1, A2, t0, t2);
      const B2 = lerp(A2, A3, t1, t3);

      return lerp(B1, B2, t1, t2);
    }

    /**
     * Waypoint listesinden pürüzsüz, eşit yoğunluklu 2D spline yörüngesi üretir.
     *
     * @param {Array<{x:number, y:number}>} waypoints
     * @param {boolean} closedLoop
     * @param {number} samplesPerSegment
     * @returns {Array<{x, y, s, yaw, curvature, nx, ny}>}
     */
    static generate(waypoints, closedLoop = true, samplesPerSegment = 24) {
      const n = waypoints.length;
      if (n < 2) return [];

      const rawPoints = [];

      if (n === 2) {
        // Sadece 2 nokta varsa doğrusal interpolasyon
        for (let i = 0; i <= samplesPerSegment; i++) {
          const t = i / samplesPerSegment;
          rawPoints.push({
            x: waypoints[0].x + (waypoints[1].x - waypoints[0].x) * t,
            y: waypoints[0].y + (waypoints[1].y - waypoints[0].y) * t,
          });
        }
      } else {
        const segCount = closedLoop ? n : n - 1;
        for (let i = 0; i < segCount; i++) {
          let p0, p1, p2, p3;
          if (closedLoop) {
            p0 = waypoints[(i - 1 + n) % n];
            p1 = waypoints[i % n];
            p2 = waypoints[(i + 1) % n];
            p3 = waypoints[(i + 2) % n];
          } else {
            p1 = waypoints[i];
            p2 = waypoints[i + 1];
            // Uç noktalar için hayalet yansıma noktası
            p0 = i === 0 ? { x: 2 * p1.x - p2.x, y: 2 * p1.y - p2.y } : waypoints[i - 1];
            p3 =
              i === n - 2
                ? { x: 2 * p2.x - p1.x, y: 2 * p2.y - p1.y }
                : waypoints[i + 2];
          }

          const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
          const steps = Math.max(10, Math.min(48, Math.round(segLen * 2.2)));
          const endStep = !closedLoop && i === segCount - 1 ? steps : steps - 1;

          for (let s = 0; s <= endStep; s++) {
            const t = s / steps;
            rawPoints.push(SplineGenerator._catmullRomPoint(p0, p1, p2, p3, t));
          }
        }
      }

      // Yay uzunluğu (s), yönelim (yaw), eğrilik (curvature) ve sol normal (nx, ny) hesapla
      const count = rawPoints.length;
      const result = [];
      let accumS = 0;

      for (let i = 0; i < count; i++) {
        const curr = rawPoints[i];
        if (i > 0) {
          accumS += Math.hypot(curr.x - rawPoints[i - 1].x, curr.y - rawPoints[i - 1].y);
        }

        const prev = closedLoop
          ? rawPoints[(i - 1 + count) % count]
          : rawPoints[Math.max(0, i - 1)];
        const next = closedLoop
          ? rawPoints[(i + 1) % count]
          : rawPoints[Math.min(count - 1, i + 1)];

        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const yaw = Math.atan2(dy, dx);

        // Üç noktalı çember eğriliği: kappa = 2 * cross(a, b) / (|a| * |b| * |c|)
        const ax = curr.x - prev.x;
        const ay = curr.y - prev.y;
        const bx = next.x - curr.x;
        const by = next.y - curr.y;
        const cx = next.x - prev.x;
        const cy = next.y - prev.y;
        const lenA = Math.hypot(ax, ay);
        const lenB = Math.hypot(bx, by);
        const lenC = Math.hypot(cx, cy);

        let curvature = 0;
        const denom = lenA * lenB * lenC;
        if (denom > 1e-6) {
          const cross = ax * by - ay * bx;
          curvature = (2 * cross) / denom;
        }

        result.push({
          x: curr.x,
          y: curr.y,
          s: accumS,
          yaw,
          curvature,
          nx: -Math.sin(yaw),
          ny: Math.cos(yaw),
        });
      }

      return result;
    }

    /**
     * Aracın fiziksel maksimum dönüş eğriliğini (kappa_max = tan(max_steer) / L) hesaplar
     * ve sınırı aşan keskin viraj kesitlerini sayar.
     */
    static analyzeFeasibility(path, wheelbase, maxSteerRad) {
      const maxCurvature = Math.tan(maxSteerRad) / Math.max(1.0, wheelbase);
      const warnCurvature = maxCurvature * 0.78;
      let criticalCount = 0;
      let warnCount = 0;
      let maxObserved = 0;

      for (let i = 0; i < path.length; i++) {
        const k = Math.abs(path[i].curvature);
        if (k > maxObserved) maxObserved = k;
        if (k > maxCurvature) criticalCount++;
        else if (k > warnCurvature) warnCount++;
      }

      return {
        maxCurvature,
        warnCurvature,
        minTurnRadius: maxCurvature > 1e-4 ? 1 / maxCurvature : Infinity,
        maxObserved,
        criticalCount,
        warnCount,
      };
    }
  }

  /**
   * =========================================================================
   * 2. Waypoint Parkur Editörü (WaypointEditor)
   * =========================================================================
   */
  class WaypointEditor {
    constructor() {
      this.waypoints = [];
      this.closedLoop = true;
      this.editMode = false;
      this.showLaneBounds = true;
      this.path = [];

      // Sürükle-bırak ve seçim durumu
      this.draggingIndex = -1;
      this.hoverIndex = -1;
      this._history = [];

      // Başlangıçta örnek bir TEKNOFEST / Robotaksi kapalı pisti yükle
      this.loadDefaultTrack();
    }

    loadDefaultTrack() {
      this.waypoints = [
        { x: -16, y: -4.5 },
        { x: -2, y: -5.2 },
        { x: 14, y: -4.2 },
        { x: 20, y: 1.5 },
        { x: 13, y: 6.2 },
        { x: 1, y: 3.4 },
        { x: -11, y: 6.0 },
        { x: -20, y: 1.8 },
      ];
      this.closedLoop = true;
      this._history = [];
      this.rebuild();
    }

    _pushHistory() {
      this._history.push({
        closedLoop: this.closedLoop,
        waypoints: this.waypoints.map((p) => ({ x: p.x, y: p.y })),
      });
      if (this._history.length > 40) {
        this._history.shift();
      }
    }

    rebuild() {
      this.path = SplineGenerator.generate(this.waypoints, this.closedLoop);
      return this.path;
    }

    addWaypoint(x, y) {
      this._pushHistory();
      this.waypoints.push({ x, y });
      this.rebuild();
    }

    removeWaypointAt(wx, wy, radius = 1.4) {
      const idx = this.findWaypointAt(wx, wy, radius);
      if (idx === -1) return false;
      this._pushHistory();
      this.waypoints.splice(idx, 1);
      this.rebuild();
      return true;
    }

    findWaypointAt(wx, wy, radius = 1.4) {
      let bestIdx = -1;
      let bestDist = Infinity;
      for (let i = 0; i < this.waypoints.length; i++) {
        const d = Math.hypot(wx - this.waypoints[i].x, wy - this.waypoints[i].y);
        if (d <= radius && d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      return bestIdx;
    }

    beginDrag(idx) {
      if (idx < 0 || idx >= this.waypoints.length) return;
      this._pushHistory();
      this.draggingIndex = idx;
    }

    moveDragged(wx, wy) {
      if (this.draggingIndex < 0 || this.draggingIndex >= this.waypoints.length) return;
      this.waypoints[this.draggingIndex].x = wx;
      this.waypoints[this.draggingIndex].y = wy;
      this.rebuild();
    }

    endDrag() {
      this.draggingIndex = -1;
    }

    undo() {
      if (this._history.length === 0) return false;
      const prev = this._history.pop();
      this.closedLoop = prev.closedLoop;
      this.waypoints = prev.waypoints;
      this.rebuild();
      return true;
    }

    clear() {
      if (this.waypoints.length === 0) return;
      this._pushHistory();
      this.waypoints = [];
      this.path = [];
    }

    setClosedLoop(loop) {
      if (this.closedLoop === loop) return;
      this._pushHistory();
      this.closedLoop = loop;
      this.rebuild();
    }

    /**
     * Waypoint listesi, kapalı döngü ve mevcut engelleri tek JSON nesnesine dönüştürür.
     */
    exportJSON(obstacles = []) {
      return JSON.stringify(
        {
          format: "pid-simulator-track-v1",
          closedLoop: this.closedLoop,
          waypoints: this.waypoints.map((p) => ({
            x: Number(p.x.toFixed(3)),
            y: Number(p.y.toFixed(3)),
          })),
          obstacles: obstacles.map((o) => ({
            type: o.type,
            x: Number(o.x.toFixed(3)),
            y: Number(o.y.toFixed(3)),
            heading: Number((o.heading || 0).toFixed(4)),
          })),
        },
        null,
        2
      );
    }

    /**
     * JSON metninden parkuru ve engelleri geri yükler.
     */
    importJSON(jsonText) {
      const data = JSON.parse(jsonText);
      if (!data || !Array.isArray(data.waypoints)) {
        throw new Error("Geçersiz parkur JSON formatı (waypoints dizisi eksik).");
      }
      this._pushHistory();
      this.waypoints = data.waypoints
        .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
        .map((p) => ({ x: Number(p.x), y: Number(p.y) }));
      this.closedLoop = Boolean(data.closedLoop);
      this.rebuild();
      return Array.isArray(data.obstacles) ? data.obstacles : [];
    }

    /**
     * Yumuşatılmış spline noktalarını ROS 2 / CAN-Bus uyumlu CSV formatında üretir:
     *   index,x,y,yaw,curvature,target_speed
     */
    exportCSV(maxSpeed = 14.0, maxLatAccel = 4.5) {
      const lines = ["index,x,y,yaw,curvature,target_speed"];
      for (let i = 0; i < this.path.length; i++) {
        const pt = this.path[i];
        const absK = Math.abs(pt.curvature);
        // Viraj eğriliğine göre güvenli hız profili: v <= sqrt(a_lat_max / |kappa|)
        const safeV =
          absK > 1e-4 ? Math.min(maxSpeed, Math.sqrt(maxLatAccel / absK)) : maxSpeed;
        const targetSpeed = Math.max(2.5, safeV);

        lines.push(
          [
            i,
            pt.x.toFixed(4),
            pt.y.toFixed(4),
            pt.yaw.toFixed(5),
            pt.curvature.toFixed(5),
            targetSpeed.toFixed(2),
          ].join(",")
        );
      }
      return lines.join("\n") + "\n";
    }
  }

  ns.SplineGenerator = SplineGenerator;
  ns.WaypointEditor = WaypointEditor;
})(window.PIDSim);

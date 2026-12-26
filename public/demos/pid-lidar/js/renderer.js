/**
 * renderer.js — 60 FPS Canvas 2D Simülasyon Tuvali Çizicisi
 *
 * Mod A: 1D Hız Sabitleme görselleştirmesi.
 * Mod B: 2D Robotaksi Şerit Takibi + Algoritmaya özel geometrik çizimler:
 *   - PID          : Araç merkezinden hedef çizgiye CTE vektörü
 *   - Pure Pursuit : Arka akstan Lookahead noktasına kesikli çizgi + anlık eğrilik yayı (curvature arc)
 *   - Stanley      : Ön akstan en yakın dik mesafe vektörü (e_fa) + yönelim açısı hatası yayı (psi_e)
 *   - Ghost Car    : Karşılaştırma modunda yarı saydam ikinci algoritma aracı ve izi
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  const ALGO_LABELS = {
    pid: "PID",
    pure_pursuit: "Pure Pursuit",
    stanley: "Stanley",
  };

  class SimRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.wheelPhase = 0;
      this.lateralPxPerMeter = 19;
      this._cssW = 0;
      this._cssH = 0;

      // Per-frame getBoundingClientRect() reflow'unu önlemek için ResizeObserver önbelleği
      if (typeof ResizeObserver !== "undefined") {
        this._ro = new ResizeObserver((entries) => {
          for (const entry of entries) {
            this._cssW = entry.contentRect.width;
            this._cssH = entry.contentRect.height;
          }
        });
        this._ro.observe(canvas);
      }
    }

    /**
     * Mod B kamera dönüşüm parametrelerini hesaplar (standart, özel takip ve düzenleme modu).
     */
    _getLateralCamera(W, H, phys, state) {
      const isCustom = phys.roadProfile === "custom";
      const isEdit = isCustom && state && state.waypointEditor && state.waypointEditor.editMode;

      if (isEdit) {
        return {
          pxPerMeter: 13.5,
          originX: W * 0.5,
          originY: H * 0.54,
          camX: 0,
          camY: 0.5,
        };
      }
      if (isCustom) {
        return {
          pxPerMeter: 15.5,
          originX: W * 0.44,
          originY: H * 0.54,
          camX: phys.x,
          camY: phys.y,
        };
      }
      return {
        pxPerMeter: this.lateralPxPerMeter,
        originX: W * 0.30,
        originY: H * 0.56,
        camX: phys.x,
        camY: 0,
      };
    }

    /**
     * Mod B'de tuval üzerindeki fare (CSS piksel) konumunu dünya (metre) koordinatına çevirir.
     */
    screenToWorldLateral(sx, sy, phys, state) {
      const rect = this.canvas.getBoundingClientRect();
      const W = rect.width || 1;
      const H = rect.height || 1;
      const cam = this._getLateralCamera(W, H, phys, state);
      return {
        wx: cam.camX + (sx - cam.originX) / cam.pxPerMeter,
        wy: cam.camY + (cam.originY - sy) / cam.pxPerMeter,
      };
    }

    render(state) {
      const canvas = this.canvas;
      const dpr = window.devicePixelRatio || 1;
      let W = this._cssW;
      let H = this._cssH;
      if (W === 0 || H === 0) {
        const rect = canvas.getBoundingClientRect();
        W = rect.width;
        H = rect.height;
        this._cssW = W;
        this._cssH = H;
      }
      if (W === 0 || H === 0) return;

      const targetW = Math.round(W * dpr);
      const targetH = Math.round(H * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = this.ctx;
      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.fillStyle = "#0b0b0e";
      ctx.fillRect(0, 0, W, H);

      if (state.mode === "longitudinal") {
        this._renderLongitudinal(ctx, W, H, state);
      } else {
        this._renderLateral(ctx, W, H, state);
      }

      ctx.restore();
    }

    /**
     * =====================================================================
     * MOD A ÇİZİMİ: 1D Hız Sabitleme
     * =====================================================================
     */
    _renderLongitudinal(ctx, W, H, state) {
      const phys = state.longitudinal;
      const setpoint = state.setpoint;
      const error = setpoint - phys.v;
      const roadY = H * 0.70;
      const pxPerMeter = 16;

      // Arka plan yumuşak derinlik gradyanı
      const bgGrad = ctx.createLinearGradient(0, 0, 0, roadY);
      bgGrad.addColorStop(0, "#09090c");
      bgGrad.addColorStop(1, "#101118");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, roadY);

      // İnce paralaks yol kenarı mesafe direkleri (hız hissini güçlendirir)
      const postSpacing = 140;
      const postOffset = ((phys.x * pxPerMeter * 0.45) % postSpacing + postSpacing) % postSpacing;
      ctx.strokeStyle = "rgba(255,255,255,0.045)";
      ctx.lineWidth = 1;
      for (let x = -postOffset; x < W + postSpacing; x += postSpacing) {
        ctx.beginPath();
        ctx.moveTo(x, roadY - 78);
        ctx.lineTo(x, roadY);
        ctx.stroke();
        ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
        ctx.fillRect(x - 1.5, roadY - 78, 3, 5);
      }

      // Yol yüzeyi (gradyanlı koyu asfalt)
      const roadGrad = ctx.createLinearGradient(0, roadY, 0, H);
      roadGrad.addColorStop(0, "#15161d");
      roadGrad.addColorStop(1, "#0d0d11");
      ctx.fillStyle = roadGrad;
      ctx.fillRect(0, roadY, W, H - roadY);

      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, roadY);
      ctx.lineTo(W, roadY);
      ctx.stroke();

      // Akan asfalt şerit çizgileri
      const dashSpacing = 76;
      const offset = ((phys.x * pxPerMeter) % dashSpacing + dashSpacing) % dashSpacing;
      ctx.strokeStyle = "rgba(255,255,255,0.2)";
      ctx.lineWidth = 2.2;
      for (let x = -offset; x < W + dashSpacing; x += dashSpacing) {
        ctx.beginPath();
        ctx.moveTo(x, roadY + 26);
        ctx.lineTo(x + 32, roadY + 26);
        ctx.stroke();
      }

      const carX = Math.max(150, Math.min(W - 190, W * 0.38 + (phys.v - setpoint) * 2.0));
      const carY = roadY - 1;
      const wheelRadius = 17;
      this.wheelPhase = phys.x / 0.36;

      // İvme/frenlemeye bağlı gerçekçi süspansiyon yunuslama (pitch) açısı
      const pitch = Math.max(-0.032, Math.min(0.032, -phys.a * 0.0055));
      const isBraking = phys.appliedForce < -220;

      // Yüksek hızda zarif aerodinamik hava akışı çizgileri
      if (phys.v > 12) {
        const alpha = Math.min(0.28, (phys.v - 12) * 0.014);
        const t = performance.now() * 0.018;
        ctx.save();
        ctx.strokeStyle = `rgba(125, 211, 252, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.1;
        for (let i = 0; i < 3; i++) {
          const sy = carY - 58 + i * 16;
          const sx = carX + 40 - ((t * phys.v * 0.7 + i * 65) % 190);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - 36, sy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Hacimsel LED far hüzmesi
      const beamGrad = ctx.createLinearGradient(carX + 80, carY - 26, carX + 245, carY - 6);
      beamGrad.addColorStop(0, "rgba(125, 211, 252, 0.28)");
      beamGrad.addColorStop(0.5, "rgba(56, 189, 248, 0.09)");
      beamGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(carX + 78, carY - 29);
      ctx.lineTo(carX + 245, carY - 46);
      ctx.lineTo(carX + 245, carY + 1);
      ctx.lineTo(carX + 78, carY - 19);
      ctx.closePath();
      ctx.fill();

      // Araç altı zemin gölgesi ve hafif yansıma
      ctx.fillStyle = "rgba(0,0,0,0.68)";
      ctx.beginPath();
      ctx.ellipse(carX + 2, carY + 1, 90, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // === ARAÇ GÖVDESİ (Süspansiyon pitch ile birlikte) ===
      ctx.save();
      ctx.translate(carX, carY);
      ctx.save();
      ctx.translate(0, -wheelRadius);
      ctx.rotate(pitch);
      ctx.translate(0, wheelRadius);

      // 1. Tavan Otonom LiDAR Sensör Podu (Mod B ile görsel bütünlük)
      ctx.fillStyle = "#161820";
      ctx.strokeStyle = "rgba(255,255,255,0.32)";
      ctx.lineWidth = 1.2;
      this._roundRect(ctx, -18, -68, 28, 8.5, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#38bdf8";
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 7;
      ctx.fillRect(-10, -65, 16, 2.5);
      ctx.shadowBlur = 0;

      // 2. Ana Aerodinamik Fastback EV Şasisi (Metalik koyu gradyan)
      const bodyGrad = ctx.createLinearGradient(0, -62, 0, -14);
      bodyGrad.addColorStop(0, "#323544");
      bodyGrad.addColorStop(0.48, "#222430");
      bodyGrad.addColorStop(1, "#14151c");

      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = "rgba(244, 244, 245, 0.85)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-82, -16);
      ctx.lineTo(-85, -24);
      ctx.quadraticCurveTo(-84, -37, -76, -42); // Arka tampon / ducktail spoyler
      ctx.lineTo(-68, -44);
      ctx.bezierCurveTo(-50, -58, -26, -61, 4, -60); // Fastback tavan eğrisi
      ctx.bezierCurveTo(24, -59, 36, -50, 48, -40);  // Ön cam eğimi
      ctx.bezierCurveTo(64, -38, 78, -34, 86, -26);  // Alçak aerodinamik kaput
      ctx.quadraticCurveTo(89, -20, 86, -15);        // Ön tampon ucu
      ctx.lineTo(72, -14);
      // Ön çamurluk kemeri
      ctx.arc(49, -wheelRadius, wheelRadius + 3.5, 0.15, Math.PI - 0.15, true);
      ctx.lineTo(-27, -14);
      // Arka çamurluk kemeri
      ctx.arc(-49, -wheelRadius, wheelRadius + 3.5, 0.15, Math.PI - 0.15, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 3. Alt Marşpiyel / Karbon Etek Vurgusu
      ctx.fillStyle = "#0e0f14";
      ctx.fillRect(-26, -17, 52, 3.5);

      // 4. Yan Omuz Çizgisi (Character Line) & Kapı Kolu
      ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-74, -36);
      ctx.quadraticCurveTo(0, -40, 74, -31);
      ctx.stroke();

      // Gömme elektrikli araç kapı kolları
      ctx.fillStyle = "rgba(244, 244, 245, 0.45)";
      this._roundRect(ctx, -20, -37, 9, 2.2, 1);
      ctx.fill();
      this._roundRect(ctx, 10, -37, 9, 2.2, 1);
      ctx.fill();

      // 5. Panoramik Yan Camlar + B Sütunu + Diyagonal Yansıma
      const glassGrad = ctx.createLinearGradient(0, -57, 0, -38);
      glassGrad.addColorStop(0, "rgba(56, 189, 248, 0.26)");
      glassGrad.addColorStop(1, "rgba(15, 23, 42, 0.78)");
      ctx.fillStyle = glassGrad;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-48, -40);
      ctx.bezierCurveTo(-34, -54, -14, -56, 4, -56);
      ctx.bezierCurveTo(20, -55, 31, -48, 41, -40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // B Sütunu (ön/arka cam ayrımı)
      ctx.strokeStyle = "#181920";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-4, -56);
      ctx.lineTo(-7, -40);
      ctx.stroke();

      // İnce cam yansıma parıltısı
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(8, -53);
      ctx.lineTo(18, -42);
      ctx.stroke();

      // Yan ayna
      ctx.fillStyle = "#2b2e3b";
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 1;
      this._roundRect(ctx, 29, -42, 7.5, 4.5, 2);
      ctx.fill();
      ctx.stroke();

      // 6. Ön LED Gündüz Farı (DRL)
      ctx.fillStyle = "#e0f2fe";
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(73, -29);
      ctx.lineTo(85, -26);
      ctx.lineTo(83, -23);
      ctx.lineTo(72, -26);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;

      // 7. Arka LED Stop Şeridi (Fren yapınca güçlü parlar)
      ctx.fillStyle = isBraking ? "#ff3b3b" : "#991b1b";
      if (isBraking) {
        ctx.shadowColor = "#ef4444";
        ctx.shadowBlur = 16;
      }
      this._roundRect(ctx, -84, -36, 7, 4.5, 1.5);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.restore(); // pitch bitişi

      // 8. Çift Katmanlı Alaşım Jantlar & Sabit Fren Kaliperleri
      this._drawWheel(ctx, -49, -wheelRadius, wheelRadius, this.wheelPhase, isBraking);
      this._drawWheel(ctx, 49, -wheelRadius, wheelRadius, this.wheelPhase, isBraking);

      // 9. Net Motor / Fren Kuvvet Vektörü
      const forceScale = 0.015;
      const forceLen = Math.max(-95, Math.min(95, phys.appliedForce * forceScale));
      if (Math.abs(forceLen) > 4) {
        const isPos = forceLen > 0;
        const vecColor = isPos ? "#22c55e" : "#ef4444";
        const startX = isPos ? 94 : -92;
        this._drawArrow(ctx, startX, -30, startX + forceLen, -30, vecColor, 2.2);
      }

      ctx.restore();

      if (phys.disturbanceTimer > 0) {
        ctx.save();
        ctx.strokeStyle = "rgba(245, 158, 11, 0.72)";
        ctx.lineWidth = 1.6;
        const t = performance.now() * 0.014;
        for (let i = 0; i < 6; i++) {
          const wy = roadY - 72 + i * 12;
          const wx = carX + 160 - ((t * 14 + i * 47) % 190);
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx - 34, wy);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(245, 158, 11, 0.16)";
        ctx.strokeStyle = "rgba(245, 158, 11, 0.5)";
        ctx.lineWidth = 1;
        this._roundRect(ctx, W - 228, 14, 212, 26, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fbbf24";
        ctx.font = '600 11px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = "center";
        ctx.fillText("⚡ BOZUCU ETKİ: -2600 N RÜZGAR", W - 122, 31);
        ctx.restore();
      }

      this._renderSpeedBarHUD(ctx, W, phys, setpoint, error);
    }

    _renderSpeedBarHUD(ctx, W, phys, setpoint, error) {
      const barX = 20;
      const barY = 20;
      const barW = Math.min(440, W - 260);
      const barH = 10;
      const maxSpeed = 45;

      ctx.font = '600 12px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = "left";
      ctx.fillStyle = "#38bdf8";
      ctx.fillText(
        `Hız: ${phys.v.toFixed(1)} m/s (${(phys.v * 3.6).toFixed(0)} km/h)`,
        barX,
        barY + 2
      );

      ctx.fillStyle = "#a1a1aa";
      ctx.fillText(
        `Hedef: ${setpoint.toFixed(1)} m/s   Hata: ${error >= 0 ? "+" : ""}${error.toFixed(2)} m/s`,
        barX,
        barY + 38
      );

      const trackY = barY + 12;
      ctx.fillStyle = "#1c1c22";
      this._roundRect(ctx, barX, trackY, barW, barH, 5);
      ctx.fill();

      const vFrac = Math.max(0, Math.min(1, phys.v / maxSpeed));
      ctx.fillStyle = "#38bdf8";
      if (vFrac > 0.005) {
        this._roundRect(ctx, barX, trackY, barW * vFrac, barH, 5);
        ctx.fill();
      }

      const spFrac = Math.max(0, Math.min(1, setpoint / maxSpeed));
      const spX = barX + barW * spFrac;
      ctx.strokeStyle = "#f4f4f5";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(spX, trackY - 4);
      ctx.lineTo(spX, trackY + barH + 4);
      ctx.stroke();

      const vX = barX + barW * vFrac;
      if (Math.abs(spX - vX) > 2) {
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(vX, trackY + barH / 2);
        ctx.lineTo(spX, trackY + barH / 2);
        ctx.stroke();
      }
    }

    _drawWheel(ctx, cx, cy, r, angle, isBraking = false) {
      ctx.save();
      ctx.translate(cx, cy);

      // Lastik yanağı
      ctx.fillStyle = "#0a0a0d";
      ctx.strokeStyle = "#3f3f46";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // İç jant çemberi
      const rimR = r - 4.2;
      ctx.fillStyle = "#181920";
      ctx.strokeStyle = "#d4d4d8";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, rimR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Sabit duran fren diski & kırmızı fren kaliperi (jantın arkasında)
      ctx.fillStyle = "#27272f";
      ctx.beginPath();
      ctx.arc(0, 0, rimR * 0.72, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isBraking ? "#ff3b3b" : "#dc2626";
      ctx.beginPath();
      ctx.arc(0, 0, rimR * 0.75, -0.55, 0.45);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();

      // Dönen 5 kollu spor alaşım jant
      ctx.save();
      ctx.rotate(angle);
      ctx.strokeStyle = "#a1a1aa";
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (rimR - 1), Math.sin(a) * (rimR - 1));
        ctx.stroke();
      }
      ctx.restore();

      // Merkez bijon kapağı
      ctx.fillStyle = "#e4e4e7";
      ctx.beginPath();
      ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    /**
     * =====================================================================
     * MOD B ÇİZİMİ: 2D Robotaksi Şerit Takibi + Pure Pursuit / Stanley / Ghost
     * =====================================================================
     */
    _renderLateral(ctx, W, H, state) {
      const phys = state.lateral;
      const cam = this._getLateralCamera(W, H, phys, state);
      const pxPerMeter = cam.pxPerMeter;
      const isCustom = phys.roadProfile === "custom";
      const isEdit = isCustom && state.waypointEditor && state.waypointEditor.editMode;

      const worldToScreen = (wx, wy) => ({
        sx: cam.originX + (wx - cam.camX) * pxPerMeter,
        sy: cam.originY - (wy - cam.camY) * pxPerMeter,
      });

      if (isCustom) {
        this._renderCustomTrack(ctx, W, H, worldToScreen, pxPerMeter, phys, state);
      } else {
        const xMin = phys.x - cam.originX / pxPerMeter - 5;
        const xMax = phys.x + (W - cam.originX) / pxPerMeter + 6;

        // 1. Yol gövdesi (ham yol profili - kaçınma ofsetinden bağımsız)
        const laneHalfWidth = 3.4 * pxPerMeter;
        ctx.save();
        ctx.beginPath();
        let first = true;
        for (let wx = xMin; wx <= xMax; wx += 0.55) {
          const pt = worldToScreen(wx, phys.getBaseReferenceY(wx));
          if (first) {
            ctx.moveTo(pt.sx, pt.sy - laneHalfWidth);
            first = false;
          } else {
            ctx.lineTo(pt.sx, pt.sy - laneHalfWidth);
          }
        }
        for (let wx = xMax; wx >= xMin; wx -= 0.55) {
          const pt = worldToScreen(wx, phys.getBaseReferenceY(wx));
          ctx.lineTo(pt.sx, pt.sy + laneHalfWidth);
        }
        ctx.closePath();
        ctx.fillStyle = "#131318";
        ctx.fill();
        ctx.restore();

        // Yol kenar sınırları
        [-3.4, 3.4].forEach((offsetY) => {
          ctx.beginPath();
          let started = false;
          for (let wx = xMin; wx <= xMax; wx += 0.55) {
            const pt = worldToScreen(wx, phys.getBaseReferenceY(wx) + offsetY);
            if (!started) {
              ctx.moveTo(pt.sx, pt.sy);
              started = true;
            } else {
              ctx.lineTo(pt.sx, pt.sy);
            }
          }
          ctx.strokeStyle = "rgba(255, 255, 255, 0.13)";
          ctx.lineWidth = 1.4;
          ctx.stroke();
        });

        // 2. Referans Yörünge Çizgisi (Setpoint + varsa Engel Kaçınma ofseti)
        ctx.beginPath();
        let refStarted = false;
        for (let wx = xMin; wx <= xMax; wx += 0.4) {
          const pt = worldToScreen(wx, phys.getReferenceY(wx));
          if (!refStarted) {
            ctx.moveTo(pt.sx, pt.sy);
            refStarted = true;
          } else {
            ctx.lineTo(pt.sx, pt.sy);
          }
        }
        ctx.strokeStyle =
          Math.abs(phys.lateralOffset) > 0.15
            ? "rgba(251, 191, 36, 0.85)"
            : "rgba(34, 197, 94, 0.78)";
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 2.4 Yarışma Görev Objeleri (Durak Alanları & Trafik Işıkları)
      if (state.competition) {
        this._renderCompetitionObjects(ctx, worldToScreen, pxPerMeter, state.competition);
      }

      // 2.5 Engeller (Koniler ve Duran Araçlar)
      if (state.obstacles && state.obstacles.obstacles.length > 0) {
        this._renderObstacles(ctx, worldToScreen, pxPerMeter, state.obstacles.obstacles);
      }

      // 2.6 Sanal 2D LiDAR Işınları ve Vuruş Noktaları (Hit Points)
      if (state.lidar && state.lidar.enabled && state.lidar.rays.length > 0) {
        this._renderLidar(ctx, worldToScreen, state.lidar, state.perception.aebDistance);
      }

      // 2.7 Frenet Lattice Aday Yörüngeleri (Frenet modu aktifken)
      if (
        state.perception &&
        state.perception.reactionMode === "frenet" &&
        state.frenet &&
        state.frenet.candidates.length > 0 &&
        !isEdit
      ) {
        this._renderFrenetCandidates(ctx, worldToScreen, state.frenet.candidates);
      }

      // 3. Hayalet Araç (Karşılaştırma Modu açıksa)
      if (state.compareMode && state.ghostVehicle) {
        const ghost = state.ghostVehicle;
        // Hayalet iz
        if (ghost.trail.length > 1) {
          ctx.beginPath();
          for (let i = 0; i < ghost.trail.length; i++) {
            const pt = worldToScreen(ghost.trail[i].x, ghost.trail[i].y);
            if (i === 0) ctx.moveTo(pt.sx, pt.sy);
            else ctx.lineTo(pt.sx, pt.sy);
          }
          ctx.strokeStyle = "rgba(168, 85, 247, 0.48)";
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Hayalet araç gövdesi
        const ghostPt = worldToScreen(ghost.x, ghost.y);
        this._drawRobotaxi(ctx, ghostPt.sx, ghostPt.sy, ghost.psi, ghost.steerAngle, true);

        // Hayalet etiketi
        ctx.save();
        ctx.font = '600 10px "Cascadia Code", Consolas, monospace';
        ctx.fillStyle = "rgba(192, 132, 252, 0.9)";
        ctx.textAlign = "center";
        ctx.fillText(
          `GHOST · ${ALGO_LABELS[state.ghostAlgo] || state.ghostAlgo}`,
          ghostPt.sx,
          ghostPt.sy - 24
        );
        ctx.restore();
      }

      // 4. Birincil Aracın İz Geçmişi
      if (phys.trail.length > 1) {
        ctx.beginPath();
        for (let i = 0; i < phys.trail.length; i++) {
          const pt = worldToScreen(phys.trail[i].x, phys.trail[i].y);
          if (i === 0) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        ctx.strokeStyle = "rgba(56, 189, 248, 0.78)";
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      // 5. Algoritmaya Özel Geometrik Görselleştirme
      const carPt = worldToScreen(phys.x, phys.y);
      const debug = state.lateralDebug;

      if (state.lateralAlgo === "pure_pursuit" && debug && debug.algo === "pure_pursuit") {
        this._renderPurePursuitOverlay(ctx, worldToScreen, pxPerMeter, phys, debug);
      } else if (state.lateralAlgo === "stanley" && debug && debug.algo === "stanley") {
        this._renderStanleyOverlay(ctx, worldToScreen, phys, debug);
      } else {
        // PID varsayılan: araç merkezinden referans çizgisine dik CTE vektörü
        const closestPid = phys.findClosestPointOnPath(phys.x, phys.y);
        const refPt = worldToScreen(closestPid.x, closestPid.y);
        if (Math.hypot(refPt.sx - carPt.sx, refPt.sy - carPt.sy) > 2) {
          this._drawArrow(ctx, carPt.sx, carPt.sy, refPt.sx, refPt.sy, "#ef4444", 2.2);
          ctx.fillStyle = "#22c55e";
          ctx.beginPath();
          ctx.arc(refPt.sx, refPt.sy, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 6. Birincil Robotaksi Gövdesi ve Dönen Ön Tekerlekler
      this._drawRobotaxi(ctx, carPt.sx, carPt.sy, phys.psi, phys.steerAngle, false);

      // 6.2 EKF Tahmin Edilen Konum (Estimated Pose) ve 2-Sigma Belirsizlik Çemberi
      if (state.ekf && state.ekf.enabled && !isEdit) {
        const estPt = worldToScreen(state.ekf.x, state.ekf.y);
        const radPx = Math.max(6, Math.min(70, state.ekf.sigmaXY * 2 * pxPerMeter));

        ctx.save();
        // 2-sigma belirsizlik çemberi
        ctx.fillStyle = "rgba(250, 204, 21, 0.10)";
        ctx.strokeStyle = "rgba(250, 204, 21, 0.55)";
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(estPt.sx, estPt.sy, radPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        // Gerçek konum -> EKF tahmini fark çizgisi
        if (Math.hypot(estPt.sx - carPt.sx, estPt.sy - carPt.sy) > 2) {
          ctx.strokeStyle = "rgba(250, 204, 21, 0.85)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(carPt.sx, carPt.sy);
          ctx.lineTo(estPt.sx, estPt.sy);
          ctx.stroke();
        }

        // EKF merkez çarpı işareti
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.arc(estPt.sx, estPt.sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 6.5 Düzenleme modu aktifse waypoint tutamaçlarını en üstte çiz
      if (isEdit && state.waypointEditor) {
        this._renderWaypointHandles(ctx, worldToScreen, state.waypointEditor);
      }

      // 7. Bozucu Etki / CAN E-Stop / AEB / ROS 2 Watchdog / Engel Kaçınma Uyarıları
      let badgeY = 12;
      if (state.canBus && state.canBus.estopInjected) {
        ctx.save();
        ctx.fillStyle = "rgba(239, 68, 68, 0.3)";
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 1.6;
        this._roundRect(ctx, W - 244, badgeY, 228, 28, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = '700 11.5px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = "center";
        ctx.fillText("🛑 CAN E-STOP AKTİF (0x201)", W - 130, badgeY + 18);
        ctx.restore();
        badgeY += 34;
      }

      if (state.faults) {
        const faultMsg = state.faults.getActiveFaultLabel();
        if (faultMsg) {
          ctx.save();
          ctx.fillStyle = "rgba(245, 158, 11, 0.22)";
          ctx.strokeStyle = "rgba(245, 158, 11, 0.8)";
          ctx.lineWidth = 1.2;
          this._roundRect(ctx, W - 266, badgeY, 250, 26, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#fde047";
          ctx.font = '700 10.5px "Cascadia Code", Consolas, monospace';
          ctx.textAlign = "center";
          ctx.fillText(faultMsg, W - 141, badgeY + 17);
          ctx.restore();
          badgeY += 32;
        }
      }

      if (state.lateralAlgo === "ros2" && state.rosBridge && state.rosBridge.watchdogTriggered) {
        ctx.save();
        ctx.fillStyle = "rgba(239, 68, 68, 0.24)";
        ctx.strokeStyle = "rgba(239, 68, 68, 0.85)";
        ctx.lineWidth = 1.4;
        this._roundRect(ctx, W - 266, badgeY, 250, 28, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fca5a5";
        ctx.font = '700 11px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = "center";
        ctx.fillText("⚠ ROS 2 WATCHDOG (500ms) — DURDU", W - 141, badgeY + 18);
        ctx.restore();
        badgeY += 34;
      }

      if (phys.isDrifting) {
        ctx.save();
        ctx.fillStyle = "rgba(249, 115, 22, 0.24)";
        ctx.strokeStyle = "#f97316";
        ctx.lineWidth = 1.3;
        this._roundRect(ctx, W - 244, badgeY, 228, 26, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fed7aa";
        ctx.font = '700 10.5px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = "center";
        const bSign = phys.slipAngleDeg >= 0 ? "+" : "";
        ctx.fillText(`⚠ KAYMA / DRIFT (β: ${bSign}${phys.slipAngleDeg.toFixed(1)}°)`, W - 130, badgeY + 17);
        ctx.restore();
        badgeY += 32;
      }

      if (state.competition && state.competition.activeBanner) {
        ctx.save();
        ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
        ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
        ctx.lineWidth = 1.2;
        this._roundRect(ctx, W - 266, badgeY, 250, 26, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#e0f2fe";
        ctx.font = '700 10.5px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = "center";
        ctx.fillText(state.competition.activeBanner, W - 141, badgeY + 17);
        ctx.restore();
        badgeY += 32;
      }

      if (state.perception && state.perception.aebActive) {
        ctx.save();
        ctx.fillStyle = "rgba(239, 68, 68, 0.24)";
        ctx.strokeStyle = "rgba(239, 68, 68, 0.85)";
        ctx.lineWidth = 1.4;
        this._roundRect(ctx, W - 234, badgeY, 218, 28, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fca5a5";
        ctx.font = '700 11.5px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = "center";
        ctx.fillText("🛑 AEB AKTİF — ACİL FREN", W - 125, badgeY + 18);
        ctx.restore();
        badgeY += 34;
      } else if (state.perception && state.perception.avoidanceActive) {
        ctx.save();
        ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
        ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
        ctx.lineWidth = 1;
        this._roundRect(ctx, W - 234, badgeY, 218, 26, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#7dd3fc";
        ctx.font = '600 11px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = "center";
        const off = phys.lateralOffset;
        ctx.fillText(
          `↪ KAÇINMA (${off >= 0 ? "+" : ""}${off.toFixed(1)} m)`,
          W - 125,
          badgeY + 17
        );
        ctx.restore();
        badgeY += 32;
      }

      if (phys.disturbanceTimer > 0) {
        ctx.save();
        ctx.fillStyle = "rgba(245, 158, 11, 0.16)";
        ctx.strokeStyle = "rgba(245, 158, 11, 0.5)";
        ctx.lineWidth = 1;
        this._roundRect(ctx, W - 220, badgeY, 204, 26, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fbbf24";
        ctx.font = '600 11px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = "center";
        ctx.fillText("⚡ BOZUCU ETKİ: YANAL KAYMA", W - 118, badgeY + 17);
        ctx.restore();
      }

      // 8. Sağ alt telemetri etiketi (CTE, Direksiyon, Hız Profili & Yanal İvme)
      const cte = phys.getCrossTrackError();
      const steerDeg = (phys.steerAngle * 180) / Math.PI;
      const aLat = Math.abs(phys.lateralAccel || 0);
      const vTarget = state.curveTargetSpeed ?? phys.speed;

      ctx.font = '600 11px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = "right";
      ctx.fillStyle = aLat > state.maxLatAccel * 0.92 ? "#f59e0b" : "#a1a1aa";
      const slipStr = phys.physicsMode === "dynamic" ? ` · β: ${phys.slipAngleDeg.toFixed(1)}°` : "";
      ctx.fillText(
        `v: ${phys.speed.toFixed(1)}/${vTarget.toFixed(1)} m/s · a_lat: ${aLat.toFixed(1)} m/s²${slipStr}`,
        W - 16,
        H - 46
      );
      ctx.fillStyle = "#ef4444";
      ctx.fillText(`CTE: ${cte >= 0 ? "+" : ""}${cte.toFixed(2)} m`, W - 16, H - 29);
      ctx.fillStyle = "#38bdf8";
      ctx.fillText(
        `Direksiyon (δ): ${steerDeg >= 0 ? "+" : ""}${steerDeg.toFixed(1)}°`,
        W - 16,
        H - 12
      );
    }

    /**
     * Özel Catmull-Rom Spline Parkuru, şerit sınırları ve eğrilik (curvature) uyarı çizimi
     */
    _renderCustomTrack(ctx, W, H, worldToScreen, pxPerMeter, phys, state) {
      const ed = state.waypointEditor;
      if (!ed) return;
      const path = ed.path;

      // Arka plan ince koordinat ızgarası (düzenleme modunda daha net)
      ctx.save();
      ctx.strokeStyle = ed.editMode ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.025)";
      ctx.lineWidth = 1;
      const gridStepPx = 5 * pxPerMeter;
      const origin0 = worldToScreen(0, 0);
      const startX = ((origin0.sx % gridStepPx) + gridStepPx) % gridStepPx;
      const startY = ((origin0.sy % gridStepPx) + gridStepPx) % gridStepPx;
      for (let x = startX; x < W; x += gridStepPx) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = startY; y < H; y += gridStepPx) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      ctx.restore();

      if (path.length < 2) {
        if (ed.editMode) {
          ctx.save();
          ctx.fillStyle = "#71717a";
          ctx.font = '500 12.5px -apple-system, "Segoe UI", sans-serif';
          ctx.textAlign = "center";
          ctx.fillText(
            "Parkur oluşturmak için tuvale sol tıklayarak en az 2 waypoint ekleyin",
            W * 0.5,
            H * 0.5
          );
          ctx.restore();
        }
        return;
      }

      const laneHalf = 2.8; // metre

      // 1. Opsiyonel yol asfaltı ve sağ/sol şerit sınırları
      if (ed.showLaneBounds) {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < path.length; i++) {
          const p = path[i];
          const pt = worldToScreen(p.x + p.nx * laneHalf, p.y + p.ny * laneHalf);
          if (i === 0) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        if (ed.closedLoop) ctx.closePath();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.beginPath();
        for (let i = 0; i < path.length; i++) {
          const p = path[i];
          const pt = worldToScreen(p.x - p.nx * laneHalf, p.y - p.ny * laneHalf);
          if (i === 0) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        if (ed.closedLoop) ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }

      // 2. Eğrilik (Curvature) fiziksel uygunluk analizi ve renkli spline çizimi
      const feas = ns.SplineGenerator.analyzeFeasibility(path, phys.wheelbase, phys.maxSteer);
      const segLimit = ed.closedLoop ? path.length : path.length - 1;

      ctx.save();
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      for (let i = 0; i < segLimit; i++) {
        const p1 = path[i];
        const p2 = path[(i + 1) % path.length];
        const s1 = worldToScreen(p1.x, p1.y);
        const s2 = worldToScreen(p2.x, p2.y);

        const k = Math.max(Math.abs(p1.curvature), Math.abs(p2.curvature));
        if (k > feas.maxCurvature) {
          ctx.strokeStyle = "#ef4444"; // Kritik: max_steer ile dönülemez
        } else if (k > feas.warnCurvature) {
          ctx.strokeStyle = "#f97316"; // Uyarı: sınıra yakın keskin viraj
        } else {
          ctx.strokeStyle = "rgba(34, 197, 94, 0.82)"; // Güvenli
        }

        ctx.beginPath();
        ctx.moveTo(s1.sx, s1.sy);
        ctx.lineTo(s2.sx, s2.sy);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Keskin viraj uyarısı etiketi
      if (feas.criticalCount > 0 || feas.warnCount > 0) {
        ctx.save();
        const isCrit = feas.criticalCount > 0;
        ctx.fillStyle = isCrit ? "rgba(239, 68, 68, 0.2)" : "rgba(249, 115, 22, 0.2)";
        ctx.strokeStyle = isCrit ? "rgba(239, 68, 68, 0.7)" : "rgba(249, 115, 22, 0.65)";
        ctx.lineWidth = 1;
        this._roundRect(ctx, W - 266, H - 58, 250, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isCrit ? "#fca5a5" : "#fdba74";
        ctx.font = '600 10.5px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = "center";
        const msg = isCrit
          ? `⚠ KESKİN VİRAJ (R_min=${feas.minTurnRadius.toFixed(1)}m aşıldı)`
          : `⚠ DAR VİRAJ (max_steer sınırına yakın)`;
        ctx.fillText(msg, W - 141, H - 42);
        ctx.restore();
      }
    }

    /**
     * Düzenleme Modunda sürüklenebilir Waypoint noktalarını ve W0 başlangıç yönünü çizer.
     */
    _renderWaypointHandles(ctx, worldToScreen, ed) {
      ctx.save();
      for (let i = 0; i < ed.waypoints.length; i++) {
        const wp = ed.waypoints[i];
        const pt = worldToScreen(wp.x, wp.y);
        const isStart = i === 0;
        const isActive = i === ed.draggingIndex || i === ed.hoverIndex;

        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, isActive ? 8.5 : 7, 0, Math.PI * 2);
        ctx.fillStyle = isStart
          ? "rgba(34, 197, 94, 0.28)"
          : isActive
          ? "rgba(56, 189, 248, 0.32)"
          : "rgba(17, 17, 20, 0.9)";
        ctx.fill();
        ctx.lineWidth = isActive ? 2.2 : 1.6;
        ctx.strokeStyle = isStart ? "#22c55e" : isActive ? "#38bdf8" : "#e4e4e7";
        ctx.stroke();

        ctx.fillStyle = "#f4f4f5";
        ctx.font = '600 9.5px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(i), pt.sx, pt.sy + 0.5);
      }

      // Düzenleme modu üst bilgi şeridi
      ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
      ctx.lineWidth = 1;
      this._roundRect(ctx, 14, 48, 290, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#7dd3fc";
      ctx.font = '600 10.5px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("✎ DÜZENLEME: Tıkla=Ekle · Sürükle=Taşı · Sağ=Sil", 22, 60);

      ctx.restore();
    }

    /**
     * Frenet Lattice Planlayıcısının 7 aday yörüngesini (çarpışmalı=kırmızı, güvenli=gri, seçili=turkuaz) çizer.
     */
    _renderFrenetCandidates(ctx, worldToScreen, candidates) {
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      for (const cand of candidates) {
        if (cand.selected || cand.points.length < 2) continue;
        ctx.beginPath();
        for (let i = 0; i < cand.points.length; i++) {
          const pt = worldToScreen(cand.points[i].x, cand.points[i].y);
          if (i === 0) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        ctx.strokeStyle = cand.collision
          ? "rgba(239, 68, 68, 0.24)"
          : "rgba(148, 163, 184, 0.22)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      const best = candidates.find((c) => c.selected);
      if (best && best.points.length >= 2) {
        ctx.beginPath();
        for (let i = 0; i < best.points.length; i++) {
          const pt = worldToScreen(best.points[i].x, best.points[i].y);
          if (i === 0) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        ctx.strokeStyle = "#22d3ee";
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }
      ctx.restore();
    }

    /**
     * Yarışma Görev Objelerini (Durak Cepleri ve Trafik Işıkları) çizer.
     */
    _renderCompetitionObjects(ctx, worldToScreen, pxPerMeter, comp) {
      ctx.save();

      // 1. Durak Alanları (Bus Stops)
      for (const st of comp.busStops) {
        const pt = worldToScreen(st.x, st.y);
        ctx.save();
        ctx.translate(pt.sx, pt.sy);
        ctx.rotate(-st.heading);

        const lenPx = st.length * pxPerMeter;
        const widPx = 3.2 * pxPerMeter;
        ctx.fillStyle = st.completed
          ? "rgba(34, 197, 94, 0.14)"
          : "rgba(56, 189, 248, 0.14)";
        ctx.strokeStyle = st.completed ? "#22c55e" : "#38bdf8";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 4]);
        this._roundRect(ctx, -lenPx / 2, -widPx / 2, lenPx, widPx, 6);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = st.completed ? "#4ade80" : "#7dd3fc";
        ctx.font = '700 10px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = "center";
        ctx.fillText(st.completed ? "✓ DURAK" : "🚏 DURAK", 0, -widPx / 2 - 6);
        ctx.restore();
      }

      // 2. Trafik Işıkları & Durma Çizgileri
      for (const tl of comp.trafficLights) {
        const pt = worldToScreen(tl.x, tl.y);
        ctx.save();
        ctx.translate(pt.sx, pt.sy);
        ctx.rotate(-tl.heading);

        // Beyaz durma çizgisi
        const laneW = 3.0 * pxPerMeter;
        ctx.strokeStyle = "rgba(244, 244, 245, 0.78)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -laneW);
        ctx.lineTo(0, laneW);
        ctx.stroke();

        // Yol kenarında 3 lambalı trafik ışığı direği
        const poleY = -laneW - 18;
        ctx.fillStyle = "#18181c";
        ctx.strokeStyle = "rgba(255,255,255,0.28)";
        ctx.lineWidth = 1.2;
        this._roundRect(ctx, -18, poleY - 9, 36, 18, 5);
        ctx.fill();
        ctx.stroke();

        const lamps = [
          { key: "red", x: -10, color: "#ef4444" },
          { key: "yellow", x: 0, color: "#f59e0b" },
          { key: "green", x: 10, color: "#22c55e" },
        ];
        for (const lamp of lamps) {
          const active = tl.state === lamp.key;
          ctx.fillStyle = active ? lamp.color : "rgba(255,255,255,0.12)";
          if (active) {
            ctx.shadowColor = lamp.color;
            ctx.shadowBlur = 10;
          }
          ctx.beginPath();
          ctx.arc(lamp.x, poleY, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
        ctx.restore();
      }

      ctx.restore();
    }

    /**
     * Parkurdaki trafik konilerini ve duran araçları çizer.
     */
    _renderObstacles(ctx, worldToScreen, pxPerMeter, obstacles) {
      ctx.save();
      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
        const pt = worldToScreen(obs.x, obs.y);

        if (obs.type === "car") {
          ctx.save();
          ctx.translate(pt.sx, pt.sy);
          ctx.rotate(-obs.heading);
          const lenPx = obs.length * pxPerMeter;
          const widPx = obs.width * pxPerMeter;

          ctx.fillStyle = "#27272f";
          ctx.strokeStyle = "#a1a1aa";
          ctx.lineWidth = 1.5;
          this._roundRect(ctx, -lenPx / 2, -widPx / 2, lenPx, widPx, 6);
          ctx.fill();
          ctx.stroke();

          // Camlar
          ctx.fillStyle = "rgba(161, 161, 170, 0.18)";
          this._roundRect(ctx, -lenPx * 0.22, -widPx * 0.36, lenPx * 0.44, widPx * 0.72, 3);
          ctx.fill();

          // Arka stop lambaları (duran araç vurgusu)
          ctx.fillStyle = "#ef4444";
          ctx.fillRect(-lenPx / 2, -widPx / 2 + 3, 3, 6);
          ctx.fillRect(-lenPx / 2, widPx / 2 - 9, 3, 6);
          ctx.restore();
        } else {
          // Trafik Konisi (turuncu gövde + beyaz reflektör halka)
          const rPx = Math.max(6, obs.radius * pxPerMeter);
          ctx.fillStyle = "rgba(249, 115, 22, 0.22)";
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, rPx + 3, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#f97316";
          ctx.strokeStyle = "#fed7aa";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, rPx, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, rPx * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    /**
     * Sanal 2D LiDAR ışınlarını ve mesafeye göre renklendirilmiş hit-point noktalarını çizer.
     */
    _renderLidar(ctx, worldToScreen, lidar, aebDistance) {
      const originPt = worldToScreen(lidar.origin.x, lidar.origin.y);
      const rays = lidar.rays;
      const maxR = lidar.maxRange;

      ctx.save();

      // 1. Boşluğa giden ışınları tek path içinde çok silik çiz (60 FPS optimize)
      ctx.beginPath();
      for (let i = 0; i < rays.length; i++) {
        const r = rays[i];
        if (!r.hit) {
          const endPt = worldToScreen(r.hitX, r.hitY);
          ctx.moveTo(originPt.sx, originPt.sy);
          ctx.lineTo(endPt.sx, endPt.sy);
        }
      }
      ctx.strokeStyle = "rgba(56, 189, 248, 0.085)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // 2. Engele çarpan ışınlar ve parlak hit point'ler (mesafeye göre renk)
      for (let i = 0; i < rays.length; i++) {
        const r = rays[i];
        if (!r.hit) continue;

        const endPt = worldToScreen(r.hitX, r.hitY);
        const frac = r.dist / maxR;

        let rayColor, pointColor;
        if (r.dist <= aebDistance || frac < 0.28) {
          rayColor = "rgba(239, 68, 68, 0.38)";
          pointColor = "#ef4444"; // Kritik yakın: Kırmızı
        } else if (frac < 0.62) {
          rayColor = "rgba(245, 158, 11, 0.32)";
          pointColor = "#f59e0b"; // Orta: Sarı/Amber
        } else {
          rayColor = "rgba(34, 197, 94, 0.28)";
          pointColor = "#22c55e"; // Uzak: Yeşil
        }

        ctx.strokeStyle = rayColor;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(originPt.sx, originPt.sy);
        ctx.lineTo(endPt.sx, endPt.sy);
        ctx.stroke();

        ctx.fillStyle = pointColor;
        ctx.beginPath();
        ctx.arc(endPt.sx, endPt.sy, 2.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Ön tampon LiDAR merkez noktası
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(originPt.sx, originPt.sy, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    /**
     * Pure Pursuit Görselleştirmesi:
     * - Arka akstan Lookahead noktasına kesikli çizgi
     * - Hedef nokta halkası + Ld etiketi
     * - Arka akstan hedef noktaya uzanan anlık eğrilik çemberi / yayı (Curvature Arc)
     */
    _renderPurePursuitOverlay(ctx, worldToScreen, pxPerMeter, phys, debug) {
      const rearPt = worldToScreen(debug.rearAxle.x, debug.rearAxle.y);
      const targetPt = worldToScreen(debug.targetPoint.x, debug.targetPoint.y);

      ctx.save();

      // 1. Anlık Eğrilik Yayı (Curvature Arc)
      if (debug.radius !== null && Math.abs(debug.radius) < 160) {
        const R = debug.radius; // İşaretli yarıçap (pozitif = sola / +y dönüş)
        // Çember merkezi arka aksa dik yönde R uzaklıkta:
        const nx = -Math.sin(phys.psi);
        const ny = Math.cos(phys.psi);
        const cxW = debug.rearAxle.x + nx * R;
        const cyW = debug.rearAxle.y + ny * R;
        const centerPt = worldToScreen(cxW, cyW);
        const rPx = Math.abs(R) * pxPerMeter;

        const startA = Math.atan2(rearPt.sy - centerPt.sy, rearPt.sx - centerPt.sx);
        const endA = Math.atan2(targetPt.sy - centerPt.sy, targetPt.sx - centerPt.sx);
        // Canvas'ta y ekseni aşağı olduğu için sola dönüş (+R) saat yönünün tersi (anticlockwise=true)
        const anticlockwise = R > 0;

        ctx.beginPath();
        ctx.arc(centerPt.sx, centerPt.sy, rPx, startA, endA, anticlockwise);
        ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
        ctx.lineWidth = 2.2;
        ctx.stroke();
      } else {
        // Neredeyse düz gidiş: doğrudan düz yay çiz
        ctx.beginPath();
        ctx.moveTo(rearPt.sx, rearPt.sy);
        ctx.lineTo(targetPt.sx, targetPt.sy);
        ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // 2. Arka Akstan Lookahead Noktasına Kesikli Çizgi
      ctx.beginPath();
      ctx.moveTo(rearPt.sx, rearPt.sy);
      ctx.lineTo(targetPt.sx, targetPt.sy);
      ctx.strokeStyle = "rgba(245, 158, 11, 0.85)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // 3. Arka aks noktası
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(rearPt.sx, rearPt.sy, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // 4. Lookahead Hedef Noktası
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(targetPt.sx, targetPt.sy, 6.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(targetPt.sx, targetPt.sy, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '600 10.5px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = "left";
      ctx.fillText(`Ld: ${debug.effectiveLd.toFixed(1)}m`, targetPt.sx + 10, targetPt.sy - 6);

      ctx.restore();
    }

    /**
     * Stanley Görselleştirmesi:
     * - Ön aks merkezinden yörüngeye inen en kısa dik mesafe vektörü (Cross-Track Error)
     * - Araç burnu ile yol teğeti arasındaki yönelim açısı hatası (Heading Error / ψ_e) yayı
     */
    _renderStanleyOverlay(ctx, worldToScreen, phys, debug) {
      const frontPt = worldToScreen(debug.frontAxle.x, debug.frontAxle.y);
      const closestPt = worldToScreen(debug.closestPoint.x, debug.closestPoint.y);

      ctx.save();

      // 1. Ön aks -> En yakın yörünge noktası dik CTE vektörü
      if (Math.hypot(closestPt.sx - frontPt.sx, closestPt.sy - frontPt.sy) > 2) {
        this._drawArrow(ctx, frontPt.sx, frontPt.sy, closestPt.sx, closestPt.sy, "#ef4444", 2.2);
      }

      // En yakın nokta vurgusu
      ctx.fillStyle = "#22c55e";
      ctx.beginPath();
      ctx.arc(closestPt.sx, closestPt.sy, 4, 0, Math.PI * 2);
      ctx.fill();

      // 2. Yönelim Açısı Hatası (Heading Error / ψ_e) görselleştirmesi
      const rayLen = 46;
      const carAngleCanvas = -phys.psi;
      const pathAngleCanvas = -debug.pathHeading;

      // Yol teğet ışını (yeşil kesikli)
      ctx.strokeStyle = "rgba(34, 197, 94, 0.8)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(frontPt.sx, frontPt.sy);
      ctx.lineTo(
        frontPt.sx + Math.cos(pathAngleCanvas) * rayLen,
        frontPt.sy + Math.sin(pathAngleCanvas) * rayLen
      );
      ctx.stroke();
      ctx.setLineDash([]);

      // Araç burnu yönelim ışını (mavi)
      ctx.strokeStyle = "rgba(56, 189, 248, 0.8)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(frontPt.sx, frontPt.sy);
      ctx.lineTo(
        frontPt.sx + Math.cos(carAngleCanvas) * rayLen,
        frontPt.sy + Math.sin(carAngleCanvas) * rayLen
      );
      ctx.stroke();

      // İnce açı yayı (ψ_e)
      const arcRadius = 28;
      const anticlockwise = debug.headingError > 0;
      ctx.beginPath();
      ctx.arc(frontPt.sx, frontPt.sy, arcRadius, carAngleCanvas, pathAngleCanvas, anticlockwise);
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2;
      ctx.stroke();

      // ψ_e etiket değeri
      const heDeg = (debug.headingError * 180) / Math.PI;
      ctx.fillStyle = "#fbbf24";
      ctx.font = '600 10.5px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = "left";
      ctx.fillText(
        `ψ_e: ${heDeg >= 0 ? "+" : ""}${heDeg.toFixed(1)}°`,
        frontPt.sx + 34,
        frontPt.sy - 14
      );

      ctx.restore();
    }

    _drawRobotaxi(ctx, sx, sy, psi, steerAngle, isGhost) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-psi);

      if (isGhost) {
        ctx.globalAlpha = 0.45;
      }

      const carLen = 52;
      const carWid = 24;

      // Arka tekerlekler
      this._drawTopWheel(ctx, -15, -carWid / 2 - 2, 0, isGhost);
      this._drawTopWheel(ctx, -15, carWid / 2 + 2, 0, isGhost);

      // Ön tekerlekler (direksiyon açısı ile döner)
      this._drawTopWheel(ctx, 15, -carWid / 2 - 2, -steerAngle, isGhost);
      this._drawTopWheel(ctx, 15, carWid / 2 + 2, -steerAngle, isGhost);

      // Gövde
      ctx.fillStyle = isGhost ? "#2e1065" : "#18181f";
      ctx.strokeStyle = isGhost ? "#c084fc" : "#f4f4f5";
      ctx.lineWidth = 1.6;
      this._roundRect(ctx, -carLen / 2, -carWid / 2, carLen, carWid, 7);
      ctx.fill();
      ctx.stroke();

      // Ön cam
      ctx.fillStyle = isGhost ? "rgba(192, 132, 252, 0.35)" : "rgba(56, 189, 248, 0.28)";
      this._roundRect(ctx, 4, -carWid / 2 + 4, 11, carWid - 8, 3);
      ctx.fill();

      // Tavan LiDAR kubbesi
      ctx.fillStyle = isGhost ? "#c084fc" : "#38bdf8";
      ctx.beginPath();
      ctx.arc(-2, 0, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _drawTopWheel(ctx, x, y, angle, isGhost) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = isGhost ? "#c084fc" : "#d4d4d8";
      this._roundRect(ctx, -5.5, -2.5, 11, 5, 2);
      ctx.fill();
      ctx.restore();
    }

    _drawArrow(ctx, x1, y1, x2, y2, color, width) {
      const headLen = 7;
      const angle = Math.atan2(y2 - y1, x2 - x1);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(
        x2 - headLen * Math.cos(angle - Math.PI / 6),
        y2 - headLen * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        x2 - headLen * Math.cos(angle + Math.PI / 6),
        y2 - headLen * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fill();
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

  ns.SimRenderer = SimRenderer;
})(window.PIDSim);

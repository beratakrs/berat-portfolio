/**
 * charts.js — Gerçek Zamanlı Kayan Zaman Çizelgesi (Scrolling Line Chart)
 *
 * İki adet yüksek kontrastlı Canvas 2D grafiği yönetir:
 *  1) Sistem Çıkışı vs Hedef (Output, Setpoint, Ölçüm)
 *  2) Hata (Error) ve P, I, D bileşenlerinin ayrı ayrı katkıları
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  class ScrollingChart {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {object} config
     */
    constructor(canvas, config) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.maxPoints = config.maxPoints || 360; // ~6 saniye @ 60 Hz
      this.series = config.series;              // [{ key, color, dashed, width, visible }]
      this.unit = config.unit || "";
      this.data = [];

      // Replay modu durumu (tüm kayıt verisi + dikey oynatma imleci)
      this.replayMode = false;
      this.replayData = [];
      this.replayCursorIndex = 0;
      this._plotBounds = { padLeft: 48, padRight: 14, plotW: 1 };
      this._cssW = 0;
      this._cssH = 0;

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

    clear() {
      this.data.length = 0;
    }

    setReplayMode(samples, cursorIndex = 0) {
      this.replayMode = true;
      this.replayData = samples || [];
      this.replayCursorIndex = cursorIndex;
    }

    setReplayCursor(cursorIndex) {
      this.replayCursorIndex = cursorIndex;
    }

    clearReplayMode() {
      this.replayMode = false;
      this.replayData = [];
      this.replayCursorIndex = 0;
    }

    /**
     * Grafik üzerindeki fare X koordinatını [0..1] zaman kesrine çevirir (Replay tıklama için).
     */
    getFractionFromClientX(clientX) {
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const { padLeft, plotW } = this._plotBounds;
      return Math.max(0, Math.min(1, (x - padLeft) / Math.max(1, plotW)));
    }

    setUnit(unit) {
      this.unit = unit;
    }

    setSeriesVisible(key, visible) {
      const s = this.series.find((item) => item.key === key);
      if (s) s.visible = visible;
    }

    push(sample) {
      this.data.push(sample);
      if (this.data.length > this.maxPoints) {
        this.data.shift();
      }
    }

    /**
     * High-DPI uyumlu yeniden boyutlandırma ve çizim.
     */
    render() {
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

      // Arka plan
      ctx.fillStyle = "#0b0b0e";
      ctx.fillRect(0, 0, W, H);

      const padLeft = 48;
      const padRight = 14;
      const padTop = 14;
      const padBottom = 22;
      const plotW = W - padLeft - padRight;
      const plotH = H - padTop - padBottom;
      this._plotBounds = { padLeft, padRight, plotW };

      const activeData = this.replayMode ? this.replayData : this.data;

      // Görünür serilerden dinamik Y ekseni aralığını hesapla
      let minVal = Infinity;
      let maxVal = -Infinity;

      for (let i = 0; i < activeData.length; i++) {
        const pt = activeData[i];
        for (let s = 0; s < this.series.length; s++) {
          const ser = this.series[s];
          if (!ser.visible) continue;
          const v = pt[ser.key];
          if (Number.isFinite(v)) {
            if (v < minVal) minVal = v;
            if (v > maxVal) maxVal = v;
          }
        }
      }

      if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
        minVal = -1;
        maxVal = 1;
      }

      // Sıfır çizgisi görünürlüğü ve dikey nefes payı
      const span = Math.max(0.5, maxVal - minVal);
      const margin = span * 0.14;
      minVal -= margin;
      maxVal += margin;

      const yToPx = (val) =>
        padTop + plotH - ((val - minVal) / (maxVal - minVal)) * plotH;

      // Yatay ızgara çizgileri (4 aralık)
      ctx.strokeStyle = "rgba(255, 255, 255, 0.055)";
      ctx.lineWidth = 1;
      ctx.font = '10px "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = "#71717a";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";

      const gridLines = 4;
      for (let g = 0; g <= gridLines; g++) {
        const frac = g / gridLines;
        const y = padTop + frac * plotH;
        const val = maxVal - frac * (maxVal - minVal);

        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(W - padRight, y);
        ctx.stroke();

        const label = Math.abs(val) >= 100 ? val.toFixed(0) : val.toFixed(1);
        ctx.fillText(label, padLeft - 7, y);
      }

      // Sıfır referans çizgisi (aralıktaysa vurgula)
      if (minVal < 0 && maxVal > 0) {
        const yZero = yToPx(0);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(padLeft, yZero);
        ctx.lineTo(W - padRight, yZero);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Serileri çiz
      const count = activeData.length;
      if (count > 1) {
        const stepX = this.replayMode
          ? plotW / (count - 1)
          : plotW / (this.maxPoints - 1);
        const startOffset = this.replayMode ? 0 : (this.maxPoints - count) * stepX;

        for (let s = 0; s < this.series.length; s++) {
          const ser = this.series[s];
          if (!ser.visible) continue;

          ctx.beginPath();
          ctx.strokeStyle = ser.color;
          ctx.lineWidth = ser.width || 1.75;
          ctx.lineJoin = "round";
          if (ser.dashed) {
            ctx.setLineDash([5, 4]);
          } else {
            ctx.setLineDash([]);
          }

          for (let i = 0; i < count; i++) {
            const x = padLeft + startOffset + i * stepX;
            const y = yToPx(activeData[i][ser.key]);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();

          // Birincil 'output' eğrisinin altına çok hafif derinlik dolgusu ekle
          if (ser.key === "output" && count > 2) {
            const lastX = padLeft + startOffset + (count - 1) * stepX;
            const firstX = padLeft + startOffset;
            ctx.lineTo(lastX, padTop + plotH);
            ctx.lineTo(firstX, padTop + plotH);
            ctx.closePath();
            const areaGrad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
            areaGrad.addColorStop(0, "rgba(56, 189, 248, 0.14)");
            areaGrad.addColorStop(1, "rgba(56, 189, 248, 0.0)");
            ctx.fillStyle = areaGrad;
            ctx.fill();
          }
          ctx.setLineDash([]);
        }

        // Replay Modu: Dikey Oynatma İmleci (Vertical Playhead Line)
        if (this.replayMode) {
          const clampedIdx = Math.max(0, Math.min(count - 1, this.replayCursorIndex));
          const cursorX = padLeft + clampedIdx * stepX;

          ctx.strokeStyle = "#f4f4f5";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cursorX, padTop);
          ctx.lineTo(cursorX, padTop + plotH);
          ctx.stroke();

          // Üst küçük üçgen imleç başı
          ctx.fillStyle = "#38bdf8";
          ctx.beginPath();
          ctx.moveTo(cursorX - 4, padTop);
          ctx.lineTo(cursorX + 4, padTop);
          ctx.lineTo(cursorX, padTop + 6);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Sağ alt birim etiketi
      if (this.unit) {
        ctx.fillStyle = "#52525b";
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        ctx.fillText(this.unit, W - padRight, H - 5);
      }

      ctx.restore();
    }
  }

  ns.ScrollingChart = ScrollingChart;
})(window.PIDSim);

/**
 * can_log_analyzer.js — Mod C: CAN-Bus Log Parser, Anomali Tespitçisi & Senkronize Grafikler
 *
 * Sınıflar:
 *  - CanLogParser       : .log/.candump ve .csv ayrıştırıcı, özelleştirilebilir DBC byte eşleyici,
 *                         Mod B recordedFrames aktarıcı ve yapay anomalili örnek CAN log üreteci
 *  - TelemetryAnalyzer  : Ani sıçrama (spike) ve sensör kopması/gecikmesi (drop) tespitçisi + CSV çıktı
 *  - SyncedChartGroup   : Fare crosshair senkronizasyonlu ve kırmızı anomali işaretçili zaman çizelgeleri
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  const DEFAULT_MAPPINGS = {
    classic: {
      speed: { id: 0x100, startByte: 0, length: 2, signed: false, scale: 0.01, label: "Hız", unit: "m/s", color: "#38bdf8" },
      steer: { id: 0x101, startByte: 0, length: 2, signed: true, scale: 0.01, label: "Direksiyon Açısı", unit: "°", color: "#22c55e" },
      brake: { id: 0x102, startByte: 0, length: 1, signed: false, scale: 1.0, label: "Fren Basıncı", unit: "%", color: "#f59e0b" },
      cte:   { id: 0x101, startByte: 4, length: 2, signed: true, scale: 0.001, label: "Cross-Track Error", unit: "m", color: "#a855f7" },
    },
    simulator: {
      speed: { id: 0x101, startByte: 0, length: 2, signed: false, scale: 0.01, label: "Hız", unit: "m/s", color: "#38bdf8" },
      steer: { id: 0x101, startByte: 2, length: 2, signed: true, scale: 0.01, label: "Direksiyon Açısı", unit: "°", color: "#22c55e" },
      brake: { id: 0x201, startByte: 4, length: 1, signed: false, scale: 1.0, label: "Fren Basıncı", unit: "%", color: "#f59e0b" },
      cte:   { id: 0x101, startByte: 4, length: 2, signed: true, scale: 0.001, label: "Cross-Track Error", unit: "m", color: "#a855f7" },
    },
  };

  function cloneMap(src) {
    const out = {};
    for (const k of Object.keys(src)) out[k] = { ...src[k] };
    return out;
  }

  /**
   * =========================================================================
   * 1. CAN-Bus Log & CSV Ayrıştırıcı (CanLogParser)
   * =========================================================================
   */
  class CanLogParser {
    constructor() {
      this.signalMap = cloneMap(DEFAULT_MAPPINGS.classic);
      this.rawFrames = []; // Son yüklenen ham CAN çerçeveleri (yeniden ayrıştırma için)
    }

    applyPresetMap(presetName) {
      if (DEFAULT_MAPPINGS[presetName]) {
        this.signalMap = cloneMap(DEFAULT_MAPPINGS[presetName]);
      }
    }

    /**
     * Ham byte dizisinden Little-Endian (Intel) sinyal değerini okur.
     */
    _extractSignal(bytes, cfg) {
      if (!bytes || cfg.startByte + cfg.length > bytes.length) return null;
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      let raw = 0;
      if (cfg.length === 1) {
        raw = cfg.signed ? view.getInt8(cfg.startByte) : view.getUint8(cfg.startByte);
      } else {
        raw = cfg.signed
          ? view.getInt16(cfg.startByte, true)
          : view.getUint16(cfg.startByte, true);
      }
      return raw * cfg.scale;
    }

    /**
     * candump (.log / .candump) metnini ayrıştırır:
     * Örnek: (1700000000.123456) vcan0 100#1A2B3C4D5E6F7080
     */
    parseCandumpText(text) {
      const lines = text.split(/\r?\n/);
      const regex = /^\s*\(([\d.]+)\)\s+(\S+)\s+([0-9A-Fa-f]+)#([0-9A-Fa-f]*)/;
      const frames = [];
      let t0 = null;

      for (let i = 0; i < lines.length; i++) {
        const m = regex.exec(lines[i]);
        if (!m) continue;

        const ts = parseFloat(m[1]);
        if (!Number.isFinite(ts)) continue;
        if (t0 === null) t0 = ts;

        const id = parseInt(m[3], 16);
        const hexStr = m[4];
        const byteLen = Math.floor(hexStr.length / 2);
        const bytes = new Uint8Array(byteLen);
        for (let b = 0; b < byteLen; b++) {
          bytes[b] = parseInt(hexStr.slice(b * 2, b * 2 + 2), 16);
        }

        frames.push({
          timestamp: ts,
          t: Math.max(0, ts - t0),
          iface: m[2],
          id,
          idHex: "0x" + id.toString(16).toUpperCase().padStart(3, "0"),
          bytes,
        });
      }

      this.rawFrames = frames;
      return this.decodeRawFrames(frames);
    }

    /**
     * Ham CAN çerçevelerini mevcut DBC sinyal eşleştirme tablosuna göre zaman serilerine dönüştürür.
     */
    decodeRawFrames(frames = this.rawFrames) {
      const series = { speed: [], steer: [], brake: [], cte: [] };
      const uniqueIds = new Set();

      for (let i = 0; i < frames.length; i++) {
        const f = frames[i];
        uniqueIds.add(f.id);

        for (const key of Object.keys(this.signalMap)) {
          const cfg = this.signalMap[key];
          if (f.id === cfg.id) {
            const val = this._extractSignal(f.bytes, cfg);
            if (val !== null && Number.isFinite(val)) {
              series[key].push({ t: f.t, v: val });
            }
          }
        }
      }

      const duration = frames.length > 1 ? frames[frames.length - 1].t : 0;
      return {
        source: "candump",
        totalMessages: frames.length,
        uniqueCanIds: uniqueIds.size,
        duration,
        series,
      };
    }

    /**
     * CSV dosyasını ayrıştırır (Mod B telemetri CSV'si veya harici CSV'ler).
     */
    parseCsvText(text) {
      this.rawFrames = [];
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
      if (lines.length < 2) {
        throw new Error("CSV dosyasında yeterli veri satırı yok.");
      }

      const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
      const findCol = (candidates) =>
        headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));

      const iTime = findCol(["timestamp", "time", "t"]);
      const iSpeed = findCol(["v", "speed", "velocity", "target_speed"]);
      const iSteer = findCol(["steer_angle", "steer", "delta"]);
      const iBrake = findCol(["brake", "aeb"]);
      const iCte = findCol(["cte", "cross_track_error", "error"]);

      const series = { speed: [], steer: [], brake: [], cte: [] };
      let t0 = null;
      let count = 0;

      for (let r = 1; r < lines.length; r++) {
        const cols = lines[r].split(",");
        const rawT = iTime >= 0 ? parseFloat(cols[iTime]) : r * 0.033;
        if (!Number.isFinite(rawT)) continue;
        if (t0 === null) t0 = rawT;
        const t = Math.max(0, rawT - t0);
        count++;

        if (iSpeed >= 0 && Number.isFinite(parseFloat(cols[iSpeed]))) {
          series.speed.push({ t, v: parseFloat(cols[iSpeed]) });
        }
        if (iSteer >= 0 && Number.isFinite(parseFloat(cols[iSteer]))) {
          const rawSteer = parseFloat(cols[iSteer]);
          // Radyan ise (küçük değerler) dereceye çevir
          const isRad = headers[iSteer].includes("angle") && Math.abs(rawSteer) <= 1.2;
          series.steer.push({ t, v: isRad ? (rawSteer * 180) / Math.PI : rawSteer });
        }
        if (iBrake >= 0 && Number.isFinite(parseFloat(cols[iBrake]))) {
          const rawB = parseFloat(cols[iBrake]);
          series.brake.push({ t, v: headers[iBrake].includes("aeb") ? rawB * 100 : rawB });
        }
        if (iCte >= 0 && Number.isFinite(parseFloat(cols[iCte]))) {
          series.cte.push({ t, v: parseFloat(cols[iCte]) });
        }
      }

      const lastT = series.speed.length > 0 ? series.speed[series.speed.length - 1].t : 0;
      const activeChannels = Object.values(series).filter((arr) => arr.length > 0).length;

      return {
        source: "csv",
        totalMessages: count,
        uniqueCanIds: activeChannels,
        duration: lastT,
        series,
      };
    }

    /**
     * Mod B'de kaydedilmiş recordedFrames dizisini doğrudan Mod C veri yapısına aktarır.
     */
    fromRecordedFrames(frames) {
      this.rawFrames = [];
      const series = { speed: [], steer: [], brake: [], cte: [] };
      if (!frames || frames.length === 0) {
        return { source: "simulator", totalMessages: 0, uniqueCanIds: 0, duration: 0, series };
      }

      for (const f of frames) {
        const t = f.timestamp || 0;
        series.speed.push({ t, v: f.v || 0 });
        series.steer.push({ t, v: ((f.steer_angle || 0) * 180) / Math.PI });
        series.brake.push({ t, v: f.aeb_active ? 100 : 0 });
        series.cte.push({ t, v: f.cross_track_error || 0 });
      }

      return {
        source: "simulator",
        totalMessages: frames.length * 3,
        uniqueCanIds: 3,
        duration: frames[frames.length - 1].timestamp || 0,
        series,
      };
    }

    /**
     * İçinde hız, direksiyon, fren, CTE ve 3 adet yapay anomali (spike + drop)
     * bulunan 14 saniyelik gerçekçi örnek candump logu üretir.
     */
    static generateSampleCandump() {
      const lines = [];
      const baseEpoch = 1734700000.0;
      const dt = 0.02; // 50 Hz
      const totalSteps = 700; // 14.0 saniye

      const toHex = (buf) =>
        Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).toUpperCase().padStart(2, "0"))
          .join("");

      for (let i = 0; i <= totalSteps; i++) {
        const t = i * dt;
        const epoch = (baseEpoch + t).toFixed(6);

        // Gerçekçi sürüş profili
        let speed = Math.min(16.0, 2.5 + t * 2.2);
        if (t > 9.5 && t < 12.0) speed = Math.max(4.5, 16.0 - (t - 9.5) * 4.5);
        else if (t >= 12.0) speed = Math.min(13.5, 4.5 + (t - 12.0) * 4.0);

        let steerDeg = 11.5 * Math.sin(t * 0.95) + 2.0 * Math.sin(t * 2.1);
        let brakePct = t > 9.6 && t < 11.6 ? Math.min(90, (t - 9.6) * 75) : 0;
        let cte = 0.22 * Math.sin(t * 1.1 + 0.4);

        // YAPAY ANOMALİ 1 (t = 4.60s): Hız sensöründe ani sıçrama (Spike)
        if (i === 230) speed = 37.8;

        // YAPAY ANOMALİ 2 (t = 8.00s - 8.38s): Direksiyon 0x101 paket kopması (380 ms Drop)
        const dropSteer = t >= 8.0 && t <= 8.38;

        // YAPAY ANOMALİ 3 (t = 11.80s): Direksiyon ve CTE sensör sıçraması
        if (i === 590) {
          steerDeg = -28.5;
          cte = 1.95;
        }

        // 0x100: Hız (uint16 LE, scale 0.01)
        const b100 = new ArrayBuffer(8);
        new DataView(b100).setUint16(0, Math.round(speed * 100), true);
        lines.push(`(${epoch}) vcan0 100#${toHex(b100)}`);

        // 0x101: Direksiyon (Byte 0-1, int16 LE, scale 0.01) & CTE (Byte 4-5, int16 LE, scale 0.001)
        if (!dropSteer) {
          const b101 = new ArrayBuffer(8);
          const v101 = new DataView(b101);
          v101.setInt16(0, Math.round(steerDeg * 100), true);
          v101.setInt16(4, Math.round(cte * 1000), true);
          lines.push(`(${epoch}) vcan0 101#${toHex(b101)}`);
        }

        // 0x102: Fren Basıncı (Byte 0, uint8, %)
        if (i % 2 === 0) {
          const b102 = new ArrayBuffer(8);
          new DataView(b102).setUint8(0, Math.round(brakePct));
          lines.push(`(${epoch}) vcan0 102#${toHex(b102)}`);
        }
      }

      return lines.join("\n") + "\n";
    }
  }

  /**
   * =========================================================================
   * 2. Telemetri Anomali Tespitçisi & CSV Dışa Aktarıcı (TelemetryAnalyzer)
   * =========================================================================
   */
  class TelemetryAnalyzer {
    /**
     * Sinyallerde ani sıçramaları (Spike) ve sensör kopmalarını/gecikmelerini (Drop) tespit eder.
     */
    static analyze(parsed, signalMap) {
      const thresholds = {
        speed: 6.0,  // m/s ani sıçrama
        steer: 14.0, // ° ani sıçrama
        brake: 55.0, // % ani sıçrama
        cte: 1.1,    // m ani sıçrama
      };

      const anomalies = [];

      for (const key of Object.keys(parsed.series)) {
        const arr = parsed.series[key];
        if (!arr || arr.length < 3) continue;
        const label = (signalMap[key] && signalMap[key].label) || key;
        const unit = (signalMap[key] && signalMap[key].unit) || "";
        const spikeThr = thresholds[key] || 10.0;

        // Medyan örnekleme periyodunu hesapla (kopma tespiti için)
        const dts = [];
        for (let i = 1; i < Math.min(arr.length, 150); i++) {
          const d = arr[i].t - arr[i - 1].t;
          if (d > 1e-4) dts.push(d);
        }
        dts.sort((a, b) => a - b);
        const medianDt = dts.length > 0 ? dts[Math.floor(dts.length / 2)] : 0.02;
        const dropThr = Math.max(0.14, medianDt * 4.5);

        let lastAnomT = -1;
        for (let i = 1; i < arr.length; i++) {
          const prev = arr[i - 1];
          const curr = arr[i];
          const dt = curr.t - prev.t;
          const dv = Math.abs(curr.v - prev.v);

          if (dt > dropThr) {
            anomalies.push({
              t: curr.t,
              signalKey: key,
              signalLabel: label,
              type: "DROP",
              detail: `${Math.round(dt * 1000)} ms veri kopması / gecikme`,
              value: curr.v,
            });
            lastAnomT = curr.t;
          } else if (dv > spikeThr && curr.t - lastAnomT > 0.15) {
            anomalies.push({
              t: curr.t,
              signalKey: key,
              signalLabel: label,
              type: "SPIKE",
              detail: `Ani sıçrama (${prev.v.toFixed(1)} → ${curr.v.toFixed(1)} ${unit})`,
              value: curr.v,
            });
            lastAnomT = curr.t;
          }
        }
      }

      anomalies.sort((a, b) => a.t - b.t);
      return anomalies;
    }

    /**
     * İncelenen zaman serilerini ortak zaman ekseninde temiz CSV olarak dışa aktarır.
     */
    static exportCleanCSV(parsed) {
      const lines = ["timestamp,speed_ms,steer_deg,brake_pct,cte_m"];
      const s = parsed.series;
      const baseArr =
        s.speed.length >= s.steer.length ? s.speed : s.steer.length > 0 ? s.steer : s.cte;

      const sampleAt = (arr, t) => {
        if (!arr || arr.length === 0) return "";
        // İkili arama ile en yakın zaman örneği
        let lo = 0;
        let hi = arr.length - 1;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (arr[mid].t < t) lo = mid + 1;
          else hi = mid;
        }
        return arr[lo].v.toFixed(4);
      };

      for (let i = 0; i < baseArr.length; i++) {
        const t = baseArr[i].t;
        lines.push(
          [
            t.toFixed(4),
            sampleAt(s.speed, t),
            sampleAt(s.steer, t),
            sampleAt(s.brake, t),
            sampleAt(s.cte, t),
          ].join(",")
        );
      }
      return lines.join("\n") + "\n";
    }
  }

  /**
   * =========================================================================
   * 3. Senkronize Crosshair Destekli Telemetri Grafikleri (SyncedChartGroup)
   * =========================================================================
   */
  class SyncedChartGroup {
    constructor(canvasMap) {
      this.canvases = canvasMap; // { speed, steer, brake, cte }
      this.parsed = null;
      this.anomalies = [];
      this.signalMap = DEFAULT_MAPPINGS.classic;
      this.hoverTime = null;     // Tüm grafiklerde senkronize crosshair zamanı (s)

      this._bindEvents();
    }

    _bindEvents() {
      const padLeft = 52;
      const padRight = 14;

      for (const key of Object.keys(this.canvases)) {
        const canvas = this.canvases[key];
        if (!canvas) continue;

        canvas.addEventListener("mousemove", (e) => {
          if (!this.parsed || this.parsed.duration <= 0) return;
          const rect = canvas.getBoundingClientRect();
          const plotW = Math.max(1, rect.width - padLeft - padRight);
          const frac = Math.max(0, Math.min(1, (e.clientX - rect.left - padLeft) / plotW));
          this.hoverTime = frac * this.parsed.duration;
          this.renderAll();
        });

        canvas.addEventListener("mouseleave", () => {
          this.hoverTime = null;
          this.renderAll();
        });
      }
    }

    setData(parsed, anomalies, signalMap) {
      this.parsed = parsed;
      this.anomalies = anomalies || [];
      this.signalMap = signalMap || DEFAULT_MAPPINGS.classic;
      this.hoverTime = null;
      this.renderAll();
    }

    focusTime(t) {
      this.hoverTime = t;
      this.renderAll();
    }

    renderAll() {
      for (const key of Object.keys(this.canvases)) {
        this._renderOne(key, this.canvases[key]);
      }
    }

    _renderOne(key, canvas) {
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext("2d");
      ctx.save();
      ctx.scale(dpr, dpr);

      const W = rect.width;
      const H = rect.height;
      ctx.fillStyle = "#0b0b0e";
      ctx.fillRect(0, 0, W, H);

      const padLeft = 52;
      const padRight = 14;
      const padTop = 12;
      const padBottom = 18;
      const plotW = W - padLeft - padRight;
      const plotH = H - padTop - padBottom;

      const data = this.parsed && this.parsed.series[key] ? this.parsed.series[key] : [];
      const dur = this.parsed && this.parsed.duration > 0 ? this.parsed.duration : 1;
      const cfg = this.signalMap[key] || { color: "#38bdf8", unit: "" };

      if (data.length < 2) {
        ctx.fillStyle = "#52525b";
        ctx.font = '11px "Cascadia Code", Consolas, monospace';
        ctx.textAlign = "center";
        ctx.fillText("Bu kanal için veri yok", W / 2, H / 2);
        ctx.restore();
        return;
      }

      let minV = Infinity;
      let maxV = -Infinity;
      for (let i = 0; i < data.length; i++) {
        if (data[i].v < minV) minV = data[i].v;
        if (data[i].v > maxV) maxV = data[i].v;
      }
      const span = Math.max(0.5, maxV - minV);
      minV -= span * 0.14;
      maxV += span * 0.14;

      const tToX = (t) => padLeft + (t / dur) * plotW;
      const vToY = (v) => padTop + plotH - ((v - minV) / (maxV - minV)) * plotH;

      // Yatay ızgara
      ctx.strokeStyle = "rgba(255,255,255,0.05)";
      ctx.lineWidth = 1;
      ctx.font = '10px "Cascadia Code", Consolas, monospace';
      ctx.fillStyle = "#71717a";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";

      for (let g = 0; g <= 3; g++) {
        const frac = g / 3;
        const y = padTop + frac * plotH;
        const val = maxV - frac * (maxV - minV);
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(W - padRight, y);
        ctx.stroke();
        ctx.fillText(Math.abs(val) >= 100 ? val.toFixed(0) : val.toFixed(1), padLeft - 7, y);
      }

      // Sinyal çizgisi
      ctx.beginPath();
      ctx.strokeStyle = cfg.color;
      ctx.lineWidth = 1.75;
      ctx.lineJoin = "round";
      for (let i = 0; i < data.length; i++) {
        const x = tToX(data[i].t);
        const y = vToY(data[i].v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Anomali kırmızı işaretçileri
      for (const an of this.anomalies) {
        if (an.signalKey !== key) continue;
        const ax = tToX(an.t);
        const ay = vToY(an.value);

        ctx.strokeStyle = "rgba(239, 68, 68, 0.45)";
        ctx.lineWidth = 1.1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(ax, padTop);
        ctx.lineTo(ax, padTop + plotH);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(ax, ay, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Senkronize dikey Crosshair ve anlık değer etiketi
      if (this.hoverTime !== null) {
        const hx = tToX(this.hoverTime);
        ctx.strokeStyle = "rgba(244, 244, 245, 0.65)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, padTop);
        ctx.lineTo(hx, padTop + plotH);
        ctx.stroke();

        // En yakın noktayı bul
        let lo = 0;
        let hi = data.length - 1;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (data[mid].t < this.hoverTime) lo = mid + 1;
          else hi = mid;
        }
        const pt = data[lo];
        const py = vToY(pt.v);

        ctx.fillStyle = cfg.color;
        ctx.beginPath();
        ctx.arc(tToX(pt.t), py, 3.5, 0, Math.PI * 2);
        ctx.fill();

        const tag = `t=${pt.t.toFixed(2)}s · ${pt.v.toFixed(2)} ${cfg.unit}`;
        ctx.font = '600 10.5px "Cascadia Code", Consolas, monospace';
        const tw = ctx.measureText(tag).width + 12;
        const bx = hx + 8 + tw > W - padRight ? hx - tw - 8 : hx + 8;
        ctx.fillStyle = "rgba(17, 17, 20, 0.92)";
        ctx.strokeStyle = "rgba(255,255,255,0.2)";
        ctx.lineWidth = 1;
        ctx.fillRect(bx, padTop + 2, tw, 18);
        ctx.strokeRect(bx, padTop + 2, tw, 18);
        ctx.fillStyle = "#f4f4f5";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(tag, bx + 6, padTop + 11);
      }

      ctx.restore();
    }
  }

  ns.CanLogParser = CanLogParser;
  ns.TelemetryAnalyzer = TelemetryAnalyzer;
  ns.SyncedChartGroup = SyncedChartGroup;
})(window.PIDSim);

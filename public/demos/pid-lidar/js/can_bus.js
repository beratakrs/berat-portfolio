/**
 * can_bus.js — Sanal CAN-Bus & DBC Kodlayıcı/Çözücü ve Canlı Hat İzleyici
 *
 * Yarışma aracı (VCU / STM32 <-> Otonom Bilgisayar) CAN 2.0B standart çerçeveleri:
 *  - 0x101 VEHICLE_FEEDBACK     (50 Hz): Hız, gerçek direksiyon açısı, CTE, durum bayrakları, alive, checksum
 *  - 0x102 LIDAR_SAFETY_STATUS  (20 Hz): En yakın engel mesafesi, açısı, TTC, güvenlik durumu, alive, checksum
 *  - 0x201 AUTONOMOUS_CTRL_CMD  (50 Hz): Hedef hız, hedef direksiyon, fren %, mod, E-Stop/Enable, alive, checksum
 *
 * Tüm çok baytlı sinyaller Intel (Little-Endian) formatında paketlenir;
 * Byte 7 her çerçevede Byte 0..6 XOR doğrulama toplamı (checksum) taşır.
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  const CAN_IDS = {
    VEHICLE_FEEDBACK: 0x101,
    LIDAR_SAFETY: 0x102,
    CTRL_CMD: 0x201,
  };

  const CTRL_MODE_MAP = {
    pid: 1,
    pure_pursuit: 2,
    stanley: 3,
    ros2: 4,
  };

  function clampInt(val, min, max) {
    return Math.max(min, Math.min(max, Math.round(val)));
  }

  function xorChecksum(bytes) {
    let cs = 0;
    for (let i = 0; i < 7; i++) cs ^= bytes[i];
    return cs & 0xff;
  }

  function bytesToHex(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i++) {
      if (i > 0) out += " ";
      out += bytes[i].toString(16).toUpperCase().padStart(2, "0");
    }
    return out;
  }

  function bytesToCompactHex(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i++) {
      out += bytes[i].toString(16).toUpperCase().padStart(2, "0");
    }
    return out;
  }

  /**
   * =========================================================================
   * 1. DBC Kodlayıcı & Çözücü (CanDbcCodec)
   * =========================================================================
   */
  class CanDbcCodec {
    /**
     * 0x101 — VEHICLE_FEEDBACK çerçevesini paketler.
     */
    static encodeVehicleFeedback(params, aliveCounter = 0) {
      const buf = new ArrayBuffer(8);
      const view = new DataView(buf);
      const bytes = new Uint8Array(buf);

      const speedRaw = clampInt((params.speed || 0) * 100, 0, 65535);
      const steerDegRaw = clampInt((params.steerDeg || 0) * 100, -32768, 32767);
      const cteRaw = clampInt((params.cte || 0) * 1000, -32768, 32767);

      view.setUint16(0, speedRaw, true);
      view.setInt16(2, steerDegRaw, true);
      view.setInt16(4, cteRaw, true);

      let flags = 0;
      if (params.aebActive) flags |= 1 << 0;
      if (params.avoidanceActive) flags |= 1 << 1;
      if (params.estop) flags |= 1 << 2;
      if (params.autoMode !== false) flags |= 1 << 3;
      flags |= (aliveCounter & 0x0f) << 4;
      bytes[6] = flags;
      bytes[7] = xorChecksum(bytes);

      return {
        id: CAN_IDS.VEHICLE_FEEDBACK,
        idHex: "0x101",
        name: "VEHICLE_FEEDBACK",
        dir: "TX",
        dlc: 8,
        bytes,
        hex: bytesToHex(bytes),
        compactHex: bytesToCompactHex(bytes),
        alive: aliveCounter & 0x0f,
      };
    }

    /**
     * 0x102 — LIDAR_SAFETY_STATUS çerçevesini paketler.
     */
    static encodeLidarSafety(params, aliveCounter = 0) {
      const buf = new ArrayBuffer(8);
      const view = new DataView(buf);
      const bytes = new Uint8Array(buf);

      const hasObs = Number.isFinite(params.minDist);
      const distRaw = hasObs ? clampInt(params.minDist * 100, 0, 65534) : 0xffff;
      const angleRaw = hasObs ? clampInt((params.minAngleDeg || 0) * 10, -32768, 32767) : 0;
      const ttcRaw =
        Number.isFinite(params.ttc) && params.ttc < 65
          ? clampInt(params.ttc * 1000, 0, 65534)
          : 0xffff;

      view.setUint16(0, distRaw, true);
      view.setInt16(2, angleRaw, true);
      view.setUint16(4, ttcRaw, true);

      let safetyState = 0;
      if (params.aebActive) safetyState = 2;
      else if (params.avoidanceActive) safetyState = 3;
      else if (hasObs && params.minDist < 6.0) safetyState = 1;

      bytes[6] = (safetyState & 0x0f) | ((aliveCounter & 0x0f) << 4);
      bytes[7] = xorChecksum(bytes);

      return {
        id: CAN_IDS.LIDAR_SAFETY,
        idHex: "0x102",
        name: "LIDAR_SAFETY_STATUS",
        dir: "TX",
        dlc: 8,
        bytes,
        hex: bytesToHex(bytes),
        compactHex: bytesToCompactHex(bytes),
        alive: aliveCounter & 0x0f,
      };
    }

    /**
     * 0x201 — AUTONOMOUS_CTRL_CMD çerçevesini paketler.
     */
    static encodeControlCmd(params, aliveCounter = 0) {
      const buf = new ArrayBuffer(8);
      const view = new DataView(buf);
      const bytes = new Uint8Array(buf);

      const targetSpeedRaw = clampInt((params.targetSpeed || 0) * 100, 0, 65535);
      const targetSteerRaw = clampInt((params.targetSteerDeg || 0) * 100, -32768, 32767);
      const brakePct = clampInt(params.brakePct || 0, 0, 100);
      const modeCode = CTRL_MODE_MAP[params.controller] || 0;

      view.setUint16(0, targetSpeedRaw, true);
      view.setInt16(2, targetSteerRaw, true);
      bytes[4] = brakePct;
      bytes[5] = modeCode;

      let flags = 0;
      if (params.enable !== false) flags |= 1 << 0;
      if (params.estop) flags |= 1 << 1;
      flags |= (aliveCounter & 0x0f) << 4;
      bytes[6] = flags;
      bytes[7] = xorChecksum(bytes);

      return {
        id: CAN_IDS.CTRL_CMD,
        idHex: "0x201",
        name: "AUTONOMOUS_CTRL_CMD",
        dir: params.dir || "TX",
        dlc: 8,
        bytes,
        hex: bytesToHex(bytes),
        compactHex: bytesToCompactHex(bytes),
        alive: aliveCounter & 0x0f,
      };
    }

    /**
     * Ham 8 baytlık CAN çerçevesini DBC şemasına göre çözümler ve checksum doğrular.
     */
    static decodeFrame(id, byteArray) {
      const bytes = byteArray instanceof Uint8Array ? byteArray : new Uint8Array(byteArray);
      if (bytes.length < 8) return null;

      const view = new DataView(bytes.buffer, bytes.byteOffset, 8);
      const expectedCs = xorChecksum(bytes);
      const checksumOk = bytes[7] === expectedCs;
      const alive = (bytes[6] >> 4) & 0x0f;

      if (id === CAN_IDS.VEHICLE_FEEDBACK) {
        const flags = bytes[6];
        return {
          id,
          name: "VEHICLE_FEEDBACK",
          checksumOk,
          alive,
          signals: {
            vehicle_speed: Number((view.getUint16(0, true) * 0.01).toFixed(2)),
            steer_angle_deg: Number((view.getInt16(2, true) * 0.01).toFixed(2)),
            cross_track_error: Number((view.getInt16(4, true) * 0.001).toFixed(3)),
            aeb_active: Boolean(flags & (1 << 0)),
            avoidance_active: Boolean(flags & (1 << 1)),
            estop: Boolean(flags & (1 << 2)),
          },
        };
      }

      if (id === CAN_IDS.LIDAR_SAFETY) {
        const rawDist = view.getUint16(0, true);
        const rawTtc = view.getUint16(4, true);
        return {
          id,
          name: "LIDAR_SAFETY_STATUS",
          checksumOk,
          alive,
          signals: {
            min_obstacle_dist: rawDist === 0xffff ? null : Number((rawDist * 0.01).toFixed(2)),
            min_obstacle_angle: Number((view.getInt16(2, true) * 0.1).toFixed(1)),
            ttc_ms: rawTtc === 0xffff ? null : rawTtc,
            safety_state: bytes[6] & 0x0f,
          },
        };
      }

      if (id === CAN_IDS.CTRL_CMD) {
        const flags = bytes[6];
        return {
          id,
          name: "AUTONOMOUS_CTRL_CMD",
          checksumOk,
          alive,
          signals: {
            target_speed: Number((view.getUint16(0, true) * 0.01).toFixed(2)),
            target_steer_deg: Number((view.getInt16(2, true) * 0.01).toFixed(2)),
            brake_pct: bytes[4],
            ctrl_mode: bytes[5],
            enable: Boolean(flags & (1 << 0)),
            estop: Boolean(flags & (1 << 1)),
          },
        };
      }

      return null;
    }

    /**
     * Vector CANoe / SavvyCAN / cantools / Foxglove uyumlu standart .dbc dosyası üretir.
     */
    static generateDbcFile() {
      return `VERSION ""

NS_ :
\tNS_DESC_
\tCM_
\tBA_DEF_
\tBA_
\tVAL_

BS_:

BU_: VCU AUTONOMOUS_PC LIDAR_NODE

BO_ 257 VEHICLE_FEEDBACK: 8 VCU
 SG_ vehicle_speed : 0|16@1+ (0.01,0) [0|655.35] "m/s" AUTONOMOUS_PC
 SG_ steer_angle_actual : 16|16@1- (0.01,0) [-327.68|327.67] "deg" AUTONOMOUS_PC
 SG_ cross_track_error : 32|16@1- (0.001,0) [-32.768|32.767] "m" AUTONOMOUS_PC
 SG_ aeb_active : 48|1@1+ (1,0) [0|1] "" AUTONOMOUS_PC
 SG_ avoidance_active : 49|1@1+ (1,0) [0|1] "" AUTONOMOUS_PC
 SG_ estop_active : 50|1@1+ (1,0) [0|1] "" AUTONOMOUS_PC
 SG_ auto_mode : 51|1@1+ (1,0) [0|1] "" AUTONOMOUS_PC
 SG_ alive_counter : 52|4@1+ (1,0) [0|15] "" AUTONOMOUS_PC
 SG_ checksum : 56|8@1+ (1,0) [0|255] "" AUTONOMOUS_PC

BO_ 258 LIDAR_SAFETY_STATUS: 8 LIDAR_NODE
 SG_ min_obstacle_dist : 0|16@1+ (0.01,0) [0|655.34] "m" AUTONOMOUS_PC
 SG_ min_obstacle_angle : 16|16@1- (0.1,0) [-180|180] "deg" AUTONOMOUS_PC
 SG_ ttc_ms : 32|16@1+ (1,0) [0|65534] "ms" AUTONOMOUS_PC
 SG_ safety_state : 48|4@1+ (1,0) [0|15] "" AUTONOMOUS_PC
 SG_ alive_counter : 52|4@1+ (1,0) [0|15] "" AUTONOMOUS_PC
 SG_ checksum : 56|8@1+ (1,0) [0|255] "" AUTONOMOUS_PC

BO_ 513 AUTONOMOUS_CTRL_CMD: 8 AUTONOMOUS_PC
 SG_ target_speed : 0|16@1+ (0.01,0) [0|655.35] "m/s" VCU
 SG_ target_steer_angle : 16|16@1- (0.01,0) [-327.68|327.67] "deg" VCU
 SG_ brake_pct : 32|8@1+ (1,0) [0|100] "%" VCU
 SG_ ctrl_mode : 40|8@1+ (1,0) [0|15] "" VCU
 SG_ enable : 48|1@1+ (1,0) [0|1] "" VCU
 SG_ estop_req : 49|1@1+ (1,0) [0|1] "" VCU
 SG_ alive_counter : 52|4@1+ (1,0) [0|15] "" VCU
 SG_ checksum : 56|8@1+ (1,0) [0|255] "" VCU

CM_ BO_ 257 "Arac VCU durum ve geri besleme mesaji (50 Hz)";
CM_ BO_ 258 "2D LiDAR engel guvenlik ozet mesaji (20 Hz)";
CM_ BO_ 513 "Otonom bilgisayar surus kontrol komutu (50 Hz)";
`;
    }
  }

  /**
   * =========================================================================
   * 2. Canlı CAN-Bus Hat İzleyici & Log Kaydedici (CanBusMonitor)
   * =========================================================================
   */
  class CanBusMonitor {
    constructor() {
      this.estopInjected = false;
      this.selectedId = CAN_IDS.VEHICLE_FEEDBACK;
      this.latestFrames = {};   // id -> { frame, decoded, count, hz, lastTs }
      this.logBuffer = [];      // Linux SocketCAN candump satırları (son 3000 çerçeve)
      this._counters = { 0x101: 0, 0x102: 0, 0x201: 0 };
      this._lastEmit = { 0x101: -1, 0x102: -1, 0x201: -1 };
      this._epochBase = Date.now() / 1000;
    }

    reset() {
      this._lastEmit = { 0x101: -1, 0x102: -1, 0x201: -1 };
      this.logBuffer.length = 0;
      this._epochBase = Date.now() / 1000;
    }

    _recordFrame(frame, simTime) {
      const prev = this.latestFrames[frame.id];
      const dt = prev ? simTime - prev.lastTs : 0;
      const instHz = dt > 1e-3 ? 1 / dt : 0;
      const smoothHz = prev && prev.hz > 0 ? prev.hz * 0.8 + instHz * 0.2 : instHz;
      const decoded = CanDbcCodec.decodeFrame(frame.id, frame.bytes);

      this.latestFrames[frame.id] = {
        frame,
        decoded,
        count: prev ? prev.count + 1 : 1,
        hz: smoothHz,
        lastTs: simTime,
      };

      // SocketCAN candump log formatı: (epoch.usec) vcan0 ID#HEX
      const ts = (this._epochBase + simTime).toFixed(6);
      const idStr = frame.id.toString(16).toUpperCase().padStart(3, "0");
      this.logBuffer.push(`(${ts}) vcan0 ${idStr}#${frame.compactHex}`);
      if (this.logBuffer.length > 3000) {
        this.logBuffer.shift();
      }
    }

    /**
     * Simülasyon adımında 0x101 (50 Hz), 0x102 (20 Hz) ve 0x201 (50 Hz) çerçevelerini üretir.
     *
     * @returns {Array} Bu adımda yeni üretilen CAN çerçeveleri (WebSocket üzerinden iletmek için)
     */
    update(state) {
      if (state.mode !== "lateral") return [];
      const t = state.simTime;
      const v = state.lateral;
      const l = state.lidar;
      const p = state.perception;
      const emitted = [];

      // 1) 0x101 VEHICLE_FEEDBACK @ 50 Hz (0.02 s)
      if (t - this._lastEmit[0x101] >= 0.02 - 1e-4) {
        this._lastEmit[0x101] = t;
        const alive = this._counters[0x101]++ & 0x0f;
        const f = CanDbcCodec.encodeVehicleFeedback(
          {
            speed: v.speed,
            steerDeg: (v.steerAngle * 180) / Math.PI,
            cte: v.getCrossTrackError(),
            aebActive: p.aebActive,
            avoidanceActive: p.avoidanceActive,
            estop: this.estopInjected,
            autoMode: true,
          },
          alive
        );
        this._recordFrame(f, t);
        emitted.push(f);
      }

      // 2) 0x102 LIDAR_SAFETY_STATUS @ 20 Hz (0.05 s)
      if (t - this._lastEmit[0x102] >= 0.05 - 1e-4) {
        this._lastEmit[0x102] = t;
        const alive = this._counters[0x102]++ & 0x0f;
        const f = CanDbcCodec.encodeLidarSafety(
          {
            minDist: l.enabled ? l.minDist : Infinity,
            minAngleDeg: l.minAngleDeg,
            ttc: l.ttc,
            aebActive: p.aebActive,
            avoidanceActive: p.avoidanceActive,
          },
          alive
        );
        this._recordFrame(f, t);
        emitted.push(f);
      }

      // 3) 0x201 AUTONOMOUS_CTRL_CMD @ 50 Hz (0.02 s)
      if (t - this._lastEmit[0x201] >= 0.02 - 1e-4) {
        this._lastEmit[0x201] = t;
        const alive = this._counters[0x201]++ & 0x0f;
        const brakePct = this.estopInjected || p.aebActive ? 100 : 0;
        const f = CanDbcCodec.encodeControlCmd(
          {
            targetSpeed: this.estopInjected ? 0 : v.speed,
            targetSteerDeg: (v.steerAngle * 180) / Math.PI,
            brakePct,
            controller: state.lateralAlgo,
            enable: !this.estopInjected,
            estop: this.estopInjected,
            dir: state.lateralAlgo === "ros2" ? "RX" : "TX",
          },
          alive
        );
        this._recordFrame(f, t);
        emitted.push(f);
      }

      return emitted;
    }

    /**
     * Harici CAN (WebSocket can_rx) çerçevesini kaydedip çözümler.
     */
    ingestExternalFrame(id, byteArray, simTime) {
      const bytes = new Uint8Array(byteArray);
      const frame = {
        id,
        idHex: "0x" + id.toString(16).toUpperCase(),
        name: id === 0x201 ? "AUTONOMOUS_CTRL_CMD" : "EXT_CAN",
        dir: "RX",
        dlc: bytes.length,
        bytes,
        hex: bytesToHex(bytes),
        compactHex: bytesToCompactHex(bytes),
        alive: bytes.length >= 7 ? (bytes[6] >> 4) & 0x0f : 0,
      };
      this._recordFrame(frame, simTime);
      return this.latestFrames[id].decoded;
    }

    /**
     * Linux SocketCAN canplayer ile doğrudan oynatılabilir .candump log metni döndürür.
     */
    exportCandumpLog() {
      return this.logBuffer.join("\n") + "\n";
    }
  }

  ns.CAN_IDS = CAN_IDS;
  ns.CanDbcCodec = CanDbcCodec;
  ns.CanBusMonitor = CanBusMonitor;
})(window.PIDSim);

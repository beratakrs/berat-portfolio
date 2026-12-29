import React, { useEffect, useRef, useState } from 'react';
import { BusTransaction, disassembleRange, EmulatorSnapshot } from '../emulator';
import {
  ActiveBusPulse,
  BOARD_BLOCKS,
  BOARD_WORLD_HEIGHT,
  BOARD_WORLD_WIDTH,
  BoardRect,
  buildBusPath,
  BUS_SPINE_X,
  BusTargetDevice,
  CameraFocusRequest,
  getZoomLayerInfo,
  hitTestBoard,
  Point2D,
  SelectableComponentId,
} from '../visualization/boardLayout';
import {
  computeFullAdderBit,
  deriveControlSignals,
  getVramColor,
  VRAM_PALETTE,
} from '../visualization/phase2Helpers';

interface MotherboardCanvasProps {
  snapshot: EmulatorSnapshot;
  selectedId: SelectableComponentId;
  onSelectComponent: (id: SelectableComponentId) => void;
  focusRequest: CameraFocusRequest;
  onZoomChange?: (zoomPercent: number) => void;
}

const COLORS = {
  bgDark: '#090d13',
  pcbBase: '#0d131c',
  pcbGridMinor: 'rgba(38, 53, 74, 0.28)',
  pcbGridMajor: 'rgba(56, 189, 248, 0.09)',
  copperTrace: 'rgba(217, 119, 6, 0.22)',
  copperGold: '#eab308',
  copperAccent: '#d97706',
  chipFill: '#131a24',
  chipSubFill: '#17202d',
  chipBorder: '#2b394d',
  textPrimary: '#e6edf3',
  textMuted: '#8b949e',
  addressBus: '#f59e0b', // Amber/Sarı
  dataBus: '#22d3ee',    // Cyan
  controlBus: '#10b981', // Zümrüt Yeşil
  controlAlt: '#a855f7', // Mor
  wireHigh: '#22d3ee',
  wireHighAlt: '#10b981',
  wireLow: '#334155',
};

const hex2 = (n: number) => `0x${(n & 0xff).toString(16).padStart(2, '0').toUpperCase()}`;
const hex4 = (n: number) => `0x${(n & 0xffff).toString(16).padStart(4, '0').toUpperCase()}`;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

function getPointAlongPolyline(points: Point2D[], t: number): Point2D {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1 || t <= 0) return points[0];
  if (t >= 1) return points[points.length - 1];

  let totalLen = 0;
  const segLens: number[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    const len = Math.hypot(dx, dy);
    segLens.push(len);
    totalLen += len;
  }

  const targetDist = t * totalLen;
  let acc = 0;
  for (let i = 0; i < segLens.length; i++) {
    const segLen = segLens[i];
    if (acc + segLen >= targetDist) {
      const localT = segLen === 0 ? 0 : (targetDist - acc) / segLen;
      return {
        x: points[i].x + (points[i + 1].x - points[i].x) * localT,
        y: points[i].y + (points[i + 1].y - points[i].y) * localT,
      };
    }
    acc += segLen;
  }
  return points[points.length - 1];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

interface CameraState {
  x: number;
  y: number;
  scale: number;
}

interface CameraAnimation {
  start: CameraState;
  target: CameraState;
  startTime: number;
  durationMs: number;
}

export const MotherboardCanvas: React.FC<MotherboardCanvasProps> = ({
  snapshot,
  selectedId,
  onSelectComponent,
  focusRequest,
  onZoomChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const cameraRef = useRef<CameraState>({ x: 40, y: 20, scale: 0.9 });
  const cameraAnimRef = useRef<CameraAnimation | null>(null);

  const dragRef = useRef({
    isDragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    camStartX: 0,
    camStartY: 0,
  });

  const hoveredIdRef = useRef<SelectableComponentId | null>(null);
  const pulsesRef = useRef<ActiveBusPulse[]>([]);
  const lastSeenTxIdRef = useRef<number>(0);
  const snapshotRef = useRef<EmulatorSnapshot>(snapshot);
  const selectedIdRef = useRef<SelectableComponentId>(selectedId);

  // Register bit değişimi parlaması (key: "R1:3" -> timestamp)
  const prevRegValuesRef = useRef<Record<string, number>>({});
  const bitFlashRef = useRef<Map<string, number>>(new Map());

  // RAM son erişim parlaması (addr -> { time, type })
  const ramFlashRef = useRef<Map<number, { time: number; type: 'READ' | 'WRITE' }>>(
    new Map()
  );

  // Aktif veri yolu parlaması (hem Öğrenme hem Turbo modda hangi bus & cihaz aktifse sadece o hat parlar)
  const activeBusRouteRef = useRef<{
    target: BusTargetDevice;
    time: number;
    addressActive: boolean;
    dataActive: boolean;
    controlActive: boolean;
  } | null>(null);

  const [cursorStyle, setCursorStyle] = useState<'grab' | 'grabbing' | 'pointer'>('grab');
  const [hudZoomPct, setHudZoomPct] = useState<number>(90);

  snapshotRef.current = snapshot;
  selectedIdRef.current = selectedId;

  // Register bit değişikliklerini takip et (parlama efekti için)
  useEffect(() => {
    const now = performance.now();
    const cpu = snapshot.cpu;
    const currentMap: Record<string, number> = {
      PC: cpu.PC & 0xff,
      IR: cpu.IR & 0xff,
      SP: cpu.SP & 0xff,
    };
    for (let i = 0; i < 8; i++) {
      currentMap[`R${i}`] = cpu.registers[i] & 0xff;
    }

    const prev = prevRegValuesRef.current;
    if (Object.keys(prev).length > 0) {
      for (const key of Object.keys(currentMap)) {
        const diff = (prev[key] ?? 0) ^ currentMap[key];
        if (diff !== 0) {
          for (let bit = 0; bit < 8; bit++) {
            if ((diff >> bit) & 1) {
              bitFlashRef.current.set(`${key}:${bit}`, now);
            }
          }
        }
      }
    }
    prevRegValuesRef.current = currentMap;
  }, [snapshot.cpu]);

  // Yeni BusTransaction geldiğinde saat hızıyla senkronize gerçek Hex veri paketleri üret
  useEffect(() => {
    const txs = snapshot.recentTransactions;
    if (txs.length === 0) {
      lastSeenTxIdRef.current = 0;
      return;
    }

    const newestId = txs[0].id;
    if (newestId <= lastSeenTxIdRef.current) return;

    const unseen = txs
      .filter((tx) => tx.id > lastSeenTxIdRef.current)
      .slice(0, 4)
      .reverse();

    lastSeenTxIdRef.current = newestId;
    const now = performance.now();

    const toTargetDevice = (tx: BusTransaction): BusTargetDevice => {
      if (tx.controlSignal === 'CACHE_HIT') return 'CACHE';
      if (tx.controlSignal === 'CACHE_MISS') return 'CACHE_MISS_RAM';
      const dev = tx.targetDevice;
      return dev === 'VRAM'
        ? 'VRAM'
        : dev === 'IO'
        ? 'IO'
        : dev === 'DISK'
        ? 'DISK'
        : dev === 'AUDIO'
        ? 'AUDIO'
        : dev === 'DISPLAY'
        ? 'DISPLAY'
        : dev === 'CACHE'
        ? 'CACHE'
        : dev === 'ROM'
        ? 'ROM'
        : dev === 'UART'
        ? 'UART'
        : 'RAM';
    };

    // Son işlem için aktif bus & hedef cihaz parlamasını kaydet
    const latestTx = unseen[unseen.length - 1];
    if (latestTx) {
      const tgt = toTargetDevice(latestTx);
      activeBusRouteRef.current = {
        target: tgt,
        time: now,
        addressActive: latestTx.type === 'READ' || latestTx.type === 'WRITE',
        dataActive: latestTx.type === 'READ' || latestTx.type === 'WRITE',
        controlActive: true,
      };
    }

    // DMA_BLIT için hem Öğrenme hem Turbo modda parlak toplu veri akışı (burst pulse) üret
    for (const tx of unseen) {
      if (tx.controlSignal === 'DMA_BLIT') {
        const vramPath = buildBusPath('DATA', 'CPU_TO_DEV', 'VRAM');
        for (let b = 0; b < 4; b++) {
          pulsesRef.current.push({
            id: Math.random(),
            busKind: 'DATA',
            points: vramPath,
            progress: b * 0.08,
            speed: 2.6,
            color: '#22d3ee',
            glowColor: 'rgba(34, 211, 238, 1)',
            label: 'DMA',
            hexValue: b === 0 ? 'DMA' : hex2(tx.data),
          });
        }
      } else if (tx.controlSignal === 'IRQ_ACK') {
        pulsesRef.current.push({
          id: Math.random(),
          busKind: 'CONTROL',
          points: buildBusPath('CONTROL', 'DEV_TO_CPU', 'IO'),
          progress: 0,
          speed: 2.8,
          color: '#ef4444',
          glowColor: 'rgba(239, 68, 68, 0.95)',
          label: 'IRQ',
          hexValue: 'IRQ!',
        });
      }
    }

    // Turbo modda performans için ağır paket animasyonu yerine sadece son aktif hattı parlat
    if (snapshot.executionMode === 'TURBO') {
      if (latestTx && latestTx.controlSignal === 'IO_IRQ') {
        pulsesRef.current.push({
          id: Math.random(),
          busKind: 'CONTROL',
          points: buildBusPath('CONTROL', 'DEV_TO_CPU', 'IO'),
          progress: 0,
          speed: 3.2,
          color: COLORS.controlBus,
          glowColor: 'rgba(16, 185, 129, 0.95)',
          label: 'IRQ',
          hexValue: hex2(latestTx.data),
        });
      }
      return;
    }

    // Öğrenme modu (1 Hz - 10 Hz): saat hızıyla senkronize hareketli veri paketleri
    const hz = Math.max(1, snapshot.clockHz);
    const baseSpeed = Math.min(11.5, Math.max(1.05, hz * 1.12));

    unseen.forEach((tx: BusTransaction) => {
      const targetDev = toTargetDevice(tx);

      if (tx.targetDevice === 'RAM') {
        ramFlashRef.current.set(tx.address & 0x03ff, {
          time: now,
          type: tx.type === 'WRITE' ? 'WRITE' : 'READ',
        });
      }

      if (tx.controlSignal === 'IO_IRQ') {
        pulsesRef.current.push({
          id: Math.random(),
          busKind: 'CONTROL',
          points: buildBusPath('CONTROL', 'DEV_TO_CPU', 'IO'),
          progress: 0,
          speed: Math.max(1.8, baseSpeed * 1.2),
          color: COLORS.controlBus,
          glowColor: 'rgba(16, 185, 129, 0.95)',
          label: 'KEY',
          hexValue: hex2(tx.data),
        });
        return;
      }

      if (tx.type === 'READ') {
        if (tx.controlSignal === 'CACHE_HIT') {
          // L1 Cache HIT: Sadece CPU <-> L1 Cache arası kısa yeşil/cyan paket (RAM'e gitmez!)
          pulsesRef.current.push({
            id: Math.random(),
            busKind: 'DATA',
            points: buildBusPath('DATA', 'DEV_TO_CPU', 'CACHE'),
            progress: 0,
            speed: baseSpeed * 1.4,
            color: '#10b981',
            glowColor: 'rgba(16, 185, 129, 0.95)',
            label: 'HIT',
            hexValue: `HIT ${hex2(tx.data)}`,
          });
          return;
        }

        if (tx.controlSignal === 'CACHE_MISS') {
          // L1 Cache MISS: RAM -> L1 Cache -> CPU üzerinden veri paketi akar!
          pulsesRef.current.push({
            id: Math.random(),
            busKind: 'ADDRESS',
            points: buildBusPath('ADDRESS', 'CPU_TO_DEV', 'RAM'),
            progress: 0,
            speed: baseSpeed * 1.2,
            color: COLORS.addressBus,
            glowColor: 'rgba(245, 158, 11, 0.9)',
            label: 'MISS',
            hexValue: hex2(tx.address),
          });
          pulsesRef.current.push({
            id: Math.random(),
            busKind: 'DATA',
            points: buildBusPath('DATA', 'DEV_TO_CPU', 'CACHE_MISS_RAM'),
            progress: 0,
            speed: baseSpeed * 0.95,
            color: COLORS.dataBus,
            glowColor: 'rgba(34, 211, 238, 0.95)',
            label: 'FILL',
            hexValue: hex2(tx.data),
          });
          return;
        }

        pulsesRef.current.push({
          id: Math.random(),
          busKind: 'ADDRESS',
          points: buildBusPath('ADDRESS', 'CPU_TO_DEV', targetDev),
          progress: 0,
          speed: baseSpeed * 1.15,
          color: COLORS.addressBus,
          glowColor: 'rgba(245, 158, 11, 0.9)',
          label: 'ADDR',
          hexValue: targetDev === 'RAM' ? hex2(tx.address) : hex4(tx.address),
        });
        pulsesRef.current.push({
          id: Math.random(),
          busKind: 'CONTROL',
          points: buildBusPath('CONTROL', 'CPU_TO_DEV', targetDev),
          progress: 0.04,
          speed: baseSpeed * 1.2,
          color: COLORS.controlBus,
          glowColor: 'rgba(16, 185, 129, 0.9)',
          label: 'CTRL',
          hexValue: tx.controlSignal === 'FETCH_OP' ? 'FETCH' : 'RD',
        });
        pulsesRef.current.push({
          id: Math.random(),
          busKind: 'DATA',
          points: buildBusPath('DATA', 'DEV_TO_CPU', targetDev),
          progress: 0,
          speed: baseSpeed * 0.98,
          color: COLORS.dataBus,
          glowColor: 'rgba(34, 211, 238, 0.95)',
          label: 'DATA',
          hexValue: hex2(tx.data),
        });
      } else if (tx.type === 'WRITE') {
        pulsesRef.current.push({
          id: Math.random(),
          busKind: 'ADDRESS',
          points: buildBusPath('ADDRESS', 'CPU_TO_DEV', targetDev),
          progress: 0,
          speed: baseSpeed * 1.15,
          color: COLORS.addressBus,
          glowColor: 'rgba(245, 158, 11, 0.9)',
          label: 'ADDR',
          hexValue: targetDev === 'RAM' ? hex2(tx.address) : hex4(tx.address),
        });
        pulsesRef.current.push({
          id: Math.random(),
          busKind: 'DATA',
          points: buildBusPath('DATA', 'CPU_TO_DEV', targetDev),
          progress: 0.03,
          speed: baseSpeed * 1.05,
          color: COLORS.dataBus,
          glowColor: 'rgba(34, 211, 238, 0.95)',
          label: 'DATA',
          hexValue: hex2(tx.data),
        });
        pulsesRef.current.push({
          id: Math.random(),
          busKind: 'CONTROL',
          points: buildBusPath('CONTROL', 'CPU_TO_DEV', targetDev),
          progress: 0.06,
          speed: baseSpeed * 1.2,
          color: COLORS.controlAlt,
          glowColor: 'rgba(168, 85, 247, 0.9)',
          label: 'CTRL',
          hexValue: targetDev === 'VRAM' ? 'VRAM_WR' : 'WR',
        });
      } else if (tx.type === 'CONTROL') {
        pulsesRef.current.push({
          id: Math.random(),
          busKind: 'CONTROL',
          points: buildBusPath('CONTROL', 'CPU_INTERNAL'),
          progress: 0,
          speed: baseSpeed * 1.35,
          color: COLORS.controlAlt,
          glowColor: 'rgba(168, 85, 247, 0.95)',
          label: 'EXEC',
          hexValue: hex2(tx.data),
        });
      }
    });

    if (pulsesRef.current.length > 36) {
      pulsesRef.current = pulsesRef.current.slice(-36);
    }
  }, [snapshot]);

  // Hedef kamera pozisyonu hesaplama (Overview veya belirli bir bloğa odaklanma)
  const computeTargetCamera = (
    targetId: SelectableComponentId | 'OVERVIEW',
    explicitScale?: number
  ): CameraState | null => {
    const container = containerRef.current;
    if (!container) return null;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (cw === 0 || ch === 0) return null;

    if (targetId === 'OVERVIEW') {
      const padding = 36;
      const scaleX = (cw - padding * 2) / BOARD_WORLD_WIDTH;
      const scaleY = (ch - padding * 2) / BOARD_WORLD_HEIGHT;
      const scale = Math.max(0.45, Math.min(0.95, Math.min(scaleX, scaleY)));
      return {
        scale,
        x: (cw - BOARD_WORLD_WIDTH * scale) / 2,
        y: (ch - BOARD_WORLD_HEIGHT * scale) / 2,
      };
    }

    const block = BOARD_BLOCKS.find((b) => b.id === targetId);
    if (!block) return null;

    const padding = 80;
    const fitScale = Math.min((cw - padding) / block.w, (ch - padding) / block.h);
    const scale = explicitScale
      ? Math.max(0.5, Math.min(3.6, explicitScale))
      : Math.max(1.25, Math.min(2.8, fitScale));

    const centerX = block.x + block.w / 2;
    const centerY = block.y + block.h / 2;
    return {
      scale,
      x: cw / 2 - centerX * scale,
      y: ch / 2 - centerY * scale,
    };
  };

  // İlk açılışta ekrana sığdır, sonraki focusRequest'lerde pürüzsüz animasyonla kaydır
  const isFirstMountRef = useRef(true);
  useEffect(() => {
    const target = computeTargetCamera(focusRequest.id, focusRequest.targetScale);
    if (!target) return;

    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      cameraRef.current = target;
      const pct = Math.round(target.scale * 100);
      setHudZoomPct(pct);
      onZoomChange?.(pct);
      return;
    }

    cameraAnimRef.current = {
      start: { ...cameraRef.current },
      target,
      startTime: performance.now(),
      durationMs: 440,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest]);

  // Pencere veya konteyner (sağ panel açılıp kapanınca) boyutu değişince genel görünümdeyse yeniden ortala
  useEffect(() => {
    const handleResize = () => {
      if (cameraRef.current.scale <= 1.02) {
        const target = computeTargetCamera('OVERVIEW');
        if (target) {
          cameraRef.current = target;
          const pct = Math.round(target.scale * 100);
          setHudZoomPct(pct);
          onZoomChange?.(pct);
        }
      }
    };
    window.addEventListener('resize', handleResize);
    const container = containerRef.current;
    let observer: ResizeObserver | null = null;
    if (container && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => handleResize());
      observer.observe(container);
    }
    return () => {
      window.removeEventListener('resize', handleResize);
      observer?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mouse tekerleği ile pürüzsüz imleç merkezli Zoom (38% - 380% arası, L3 Logic Gates için)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      // Kullanıcı manuel zoom yaparsa aktif kamera animasyonunu iptal et
      cameraAnimRef.current = null;

      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const cam = cameraRef.current;
      const zoomFactor = e.deltaY < 0 ? 1.12 : 0.89;
      const nextScale = Math.max(0.38, Math.min(3.8, cam.scale * zoomFactor));

      const worldX = (mouseX - cam.x) / cam.scale;
      const worldY = (mouseY - cam.y) / cam.scale;

      cameraRef.current = {
        scale: nextScale,
        x: mouseX - worldX * nextScale,
        y: mouseY - worldY * nextScale,
      };

      const pct = Math.round(nextScale * 100);
      setHudZoomPct(pct);
      onZoomChange?.(pct);
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [onZoomChange]);

  // Ana 60 FPS HTML5 Canvas Render Döngüsü
  useEffect(() => {
    let animId = 0;
    let lastTime = performance.now();
    let lastReportedPct = -1;

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Aktif kamera odaklanma animasyonu varsa ilerlet
      const anim = cameraAnimRef.current;
      if (anim) {
        const rawT = (now - anim.startTime) / anim.durationMs;
        const eased = easeOutCubic(rawT);
        cameraRef.current = {
          x: anim.start.x + (anim.target.x - anim.start.x) * eased,
          y: anim.start.y + (anim.target.y - anim.start.y) * eased,
          scale: anim.start.scale + (anim.target.scale - anim.start.scale) * eased,
        };
        const pct = Math.round(cameraRef.current.scale * 100);
        if (pct !== lastReportedPct) {
          lastReportedPct = pct;
          setHudZoomPct(pct);
          onZoomChange?.(pct);
        }
        if (rawT >= 1) {
          cameraRef.current = { ...anim.target };
          cameraAnimRef.current = null;
        }
      }

      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        animId = requestAnimationFrame(render);
        return;
      }

      const dpr = window.devicePixelRatio || 1;
      const width = container.clientWidth;
      const height = container.clientHeight;

      if (
        canvas.width !== Math.floor(width * dpr) ||
        canvas.height !== Math.floor(height * dpr)
      ) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        animId = requestAnimationFrame(render);
        return;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.fillStyle = COLORS.bgDark;
      ctx.fillRect(0, 0, width, height);

      const cam = cameraRef.current;
      ctx.translate(cam.x, cam.y);
      ctx.scale(cam.scale, cam.scale);

      const snap = snapshotRef.current;
      const activeSelected = selectedIdRef.current;
      const hovered = hoveredIdRef.current;

      // 1. PCB Anakart Tabanı
      drawMotherboardSubstrate(ctx);

      // 2. Dekoratif Bakır İzler
      drawDecorativeCopperTraces(ctx);

      // 3. Üç Ana Veri Yolu (45° Pahlı Bus Demetleri + Lehim Noktaları + Aktif Hat Parlaması)
      drawSystemBuses(
        ctx,
        snap,
        activeSelected === 'SYSTEM_BUS' || hovered === 'SYSTEM_BUS',
        now,
        activeBusRouteRef.current,
        pulsesRef.current
      );

      // 4. Semantic Zoom destekli Donanım Blokları
      for (const block of BOARD_BLOCKS) {
        drawHardwareBlock(
          ctx,
          block,
          snap,
          activeSelected === block.id,
          hovered === block.id,
          cam.scale,
          now,
          bitFlashRef.current,
          ramFlashRef.current
        );
      }

      // 5. Gerçek Hex Değerli Hareketli Veri Paketleri
      const nextPulses: ActiveBusPulse[] = [];
      for (const pulse of pulsesRef.current) {
        pulse.progress += pulse.speed * dt;
        if (pulse.progress <= 1.0) {
          drawBusDataPacket(ctx, pulse);
          nextPulses.push(pulse);
        }
      }
      pulsesRef.current = nextPulses;

      ctx.restore();
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [onZoomChange]);

  const screenToWorld = (clientX: number, clientY: number): Point2D => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = cameraRef.current;
    return {
      x: (sx - cam.x) / cam.scale,
      y: (sy - cam.y) / cam.scale,
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    cameraAnimRef.current = null;
    dragRef.current = {
      isDragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      camStartX: cameraRef.current.x,
      camStartY: cameraRef.current.y,
    };
    setCursorStyle('grabbing');
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current.isDragging) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 4) {
        dragRef.current.moved = true;
      }
      cameraRef.current.x = dragRef.current.camStartX + dx;
      cameraRef.current.y = dragRef.current.camStartY + dy;
      return;
    }

    const world = screenToWorld(e.clientX, e.clientY);
    const hit = hitTestBoard(world.x, world.y);
    hoveredIdRef.current = hit;
    setCursorStyle(hit ? 'pointer' : 'grab');
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.isDragging = false;

    const world = screenToWorld(e.clientX, e.clientY);
    const hit = hitTestBoard(world.x, world.y);

    if (!wasMoved && hit) {
      onSelectComponent(hit);
    }
    setCursorStyle(hit ? 'pointer' : 'grab');
  };

  const zoomLayer = getZoomLayerInfo(hudZoomPct / 100);
  const layerBadgeStyle =
    zoomLayer.level === 3
      ? 'border-[#10b981]/60 bg-[#10b981]/15 text-[#34d399]'
      : zoomLayer.level === 2
      ? 'border-[#22d3ee]/60 bg-[#22d3ee]/15 text-[#22d3ee]'
      : 'border-[#eab308]/50 bg-[#eab308]/12 text-[#fde047]';

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden bg-[#090d13]">
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          dragRef.current.isDragging = false;
          hoveredIdRef.current = null;
          setCursorStyle('grab');
        }}
        style={{ cursor: cursorStyle }}
        className="block w-full h-full"
      />

      {/* Sağ Alt: Yarı Saydam Kompakt Zoom & Aktif Katman Rozeti */}
      <div
        className={`pointer-events-none absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10.5px] font-semibold backdrop-blur-md opacity-85 shadow-md ${layerBadgeStyle}`}
      >
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
        <span>
          Zoom: {hudZoomPct}% • {zoomLayer.label}
        </span>
      </div>

      {/* Sol Alt: Bus Renk Lejantı */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-3 rounded-md border border-[#263244] bg-[#0d1117]/90 px-3 py-1.5 text-[11px] font-mono text-[#8b949e] backdrop-blur-sm">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#f59e0b] shadow-[0_0_8px_#f59e0b]" />
          ADDRESS BUS (16-bit)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#22d3ee] shadow-[0_0_8px_#22d3ee]" />
          DATA BUS (8-bit)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#10b981] shadow-[0_0_8px_#10b981]" />
          CONTROL BUS
        </span>
        <span className="text-[#586577]">|</span>
        <span className="text-[#9ca3af]">
          L1 ≤100% • L2 100–220% • L3 ≥220% (Logic Gates)
        </span>
      </div>
    </div>
  );
};

/* ============================================================================
 * CANVAS YARDIMCI ÇİZİM FONKSİYONLARI
 * ========================================================================== */

function drawMotherboardSubstrate(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
  ctx.shadowBlur = 36;
  drawRoundedRect(ctx, 16, 16, BOARD_WORLD_WIDTH - 32, BOARD_WORLD_HEIGHT - 32, 16);
  ctx.fillStyle = COLORS.pcbBase;
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, 16, 16, BOARD_WORLD_WIDTH - 32, BOARD_WORLD_HEIGHT - 32, 16);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.45)';
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  for (let x = 40; x < BOARD_WORLD_WIDTH - 32; x += 20) {
    ctx.moveTo(x, 20);
    ctx.lineTo(x, BOARD_WORLD_HEIGHT - 20);
  }
  for (let y = 40; y < BOARD_WORLD_HEIGHT - 32; y += 20) {
    ctx.moveTo(20, y);
    ctx.lineTo(BOARD_WORLD_WIDTH - 20, y);
  }
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = COLORS.pcbGridMinor;
  ctx.stroke();

  ctx.beginPath();
  for (let x = 100; x < BOARD_WORLD_WIDTH - 32; x += 100) {
    ctx.moveTo(x, 20);
    ctx.lineTo(x, BOARD_WORLD_HEIGHT - 20);
  }
  for (let y = 100; y < BOARD_WORLD_HEIGHT - 32; y += 100) {
    ctx.moveTo(20, y);
    ctx.lineTo(BOARD_WORLD_WIDTH - 20, y);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = COLORS.pcbGridMajor;
  ctx.stroke();
  ctx.restore();

  const holes = [
    { x: 40, y: 40 },
    { x: BOARD_WORLD_WIDTH - 40, y: 40 },
    { x: 40, y: BOARD_WORLD_HEIGHT - 40 },
    { x: BOARD_WORLD_WIDTH - 40, y: BOARD_WORLD_HEIGHT - 40 },
  ];
  for (const h of holes) {
    ctx.beginPath();
    ctx.arc(h.x, h.y, 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(234, 179, 8, 0.18)';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = COLORS.copperAccent;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(h.x, h.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#070a0f';
    ctx.fill();
  }

  ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Consolas, monospace';
  ctx.fillStyle = 'rgba(234, 179, 8, 0.55)';
  ctx.fillText('MC-816 MODULAR ARCHITECTURE BOARD • 32 KB DISK & BIOS ROM', 60, 29);
}

function drawDecorativeCopperTraces(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.strokeStyle = COLORS.copperTrace;
  ctx.lineWidth = 1.5;

  const traces: Point2D[][] = [
    [
      { x: 95, y: 205 },
      { x: 95, y: 230 },
      { x: 115, y: 250 },
    ],
    [
      { x: 125, y: 205 },
      { x: 125, y: 225 },
      { x: 145, y: 250 },
    ],
    [
      { x: 270, y: 120 },
      { x: 560, y: 120 },
      { x: 585, y: 145 },
    ],
    [
      { x: 380, y: 720 },
      { x: 380, y: 752 },
      { x: 590, y: 752 },
    ],
  ];

  for (const t of traces) {
    ctx.beginPath();
    ctx.moveTo(t[0].x, t[0].y);
    for (let i = 1; i < t.length; i++) {
      ctx.lineTo(t[i].x, t[i].y);
    }
    ctx.stroke();

    const end = t[t.length - 1];
    ctx.beginPath();
    ctx.arc(end.x, end.y, 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(234, 179, 8, 0.35)';
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Çoklu paralel ince devre izlerinden oluşan (Bus Bundle) 45° pahlı PCB veri yolu çizicisi.
 */
function strokeChamferedBundle(
  ctx: CanvasRenderingContext2D,
  points: Point2D[],
  traceOffsets: number[],
  color: string,
  alpha: number,
  lineWidth: number,
  glowBlur = 0
) {
  if (points.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (glowBlur > 0) {
    ctx.shadowColor = color;
    ctx.shadowBlur = glowBlur;
  }

  for (const offset of traceOffsets) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      const curr = points[i];
      // Segment normalini hesaplayıp paralel iz ofseti uygula
      let nx = 0;
      let ny = 0;
      if (i === 0) {
        const dx = points[1].x - curr.x;
        const dy = points[1].y - curr.y;
        const len = Math.hypot(dx, dy) || 1;
        nx = -dy / len;
        ny = dx / len;
      } else if (i === points.length - 1) {
        const dx = curr.x - points[i - 1].x;
        const dy = curr.y - points[i - 1].y;
        const len = Math.hypot(dx, dy) || 1;
        nx = -dy / len;
        ny = dx / len;
      } else {
        const dx1 = curr.x - points[i - 1].x;
        const dy1 = curr.y - points[i - 1].y;
        const len1 = Math.hypot(dx1, dy1) || 1;
        const dx2 = points[i + 1].x - curr.x;
        const dy2 = points[i + 1].y - curr.y;
        const len2 = Math.hypot(dx2, dy2) || 1;
        const n1x = -dy1 / len1;
        const n1y = dx1 / len1;
        const n2x = -dy2 / len2;
        const n2y = dx2 / len2;
        const bx = n1x + n2x;
        const by = n1y + n2y;
        const blen = Math.hypot(bx, by) || 1;
        // 45° köşede tutarlı genişlik koruması
        const miter = 1 / Math.max(0.7, (bx * n1x + by * n1y) / blen);
        nx = (bx / blen) * miter;
        ny = (by / blen) * miter;
      }
      const ox = curr.x + nx * offset;
      const oy = curr.y + ny * offset;
      if (i === 0) ctx.moveTo(ox, oy);
      else ctx.lineTo(ox, oy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Gerçek PCB lehim noktası (Solder Pad / Via): Dış bakır/renkli halka + iç matkap deliği.
 */
function drawSolderPad(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  active: boolean,
  radius = 4.2
) {
  ctx.save();
  if (active) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
  }
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = active ? color : 'rgba(217, 119, 6, 0.32)';
  ctx.fill();
  ctx.lineWidth = active ? 1.5 : 1.0;
  ctx.strokeStyle = active ? '#ffffff' : color;
  ctx.globalAlpha = active ? 1 : 0.65;
  ctx.stroke();

  // İç delik (via drill)
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.44, 0, Math.PI * 2);
  ctx.fillStyle = '#070b11';
  ctx.fill();
  ctx.restore();
}

function drawSystemBuses(
  ctx: CanvasRenderingContext2D,
  snapshot: EmulatorSnapshot,
  isHighlighted: boolean,
  now: number,
  activeRoute: {
    target: BusTargetDevice;
    time: number;
    addressActive: boolean;
    dataActive: boolean;
    controlActive: boolean;
  } | null,
  livePulses: ActiveBusPulse[]
) {
  // CLOCK -> CPU Saat Hattı (BIOS ROM'un solundan temiz koridordan iner)
  ctx.save();
  const clkPulse = snapshot.clockRunning ? (Math.sin(now / 140) + 1) * 0.5 : 0.2;
  ctx.beginPath();
  ctx.moveTo(76, 152);
  ctx.lineTo(76, 250);
  ctx.strokeStyle = snapshot.clockRunning
    ? `rgba(234, 179, 8, ${0.45 + clkPulse * 0.55})`
    : 'rgba(234, 179, 8, 0.28)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  drawSolderPad(ctx, 76, 152, '#eab308', snapshot.clockRunning, 3.4);
  drawSolderPad(ctx, 76, 250, '#eab308', snapshot.clockRunning, 3.4);
  ctx.font = '700 8px ui-monospace, monospace';
  ctx.fillStyle = '#eab308';
  ctx.fillText('CLK', 62, 204);
  ctx.restore();

  // Yerel BIOS ROM <-> CPU Hattı (x = 188, y = 238..250)
  const romActive =
    (snapshot.cpu.PC >= 0x0900 && snapshot.cpu.PC <= 0x09ff) ||
    now - snapshot.rom.lastActivityTime < 550;
  strokeChamferedBundle(
    ctx,
    [
      { x: 188, y: 238 },
      { x: 188, y: 250 },
    ],
    [-4, 0, 4],
    '#a855f7',
    romActive ? 0.95 : 0.28,
    romActive ? 1.4 : 0.95,
    romActive ? 10 : 0
  );
  drawSolderPad(ctx, 188, 238, '#a855f7', romActive, 3.5);
  drawSolderPad(ctx, 188, 250, '#a855f7', romActive, 3.5);

  // Yerel Yüksek Hızlı L1 CACHE <-> CPU Hattı (x = 420, y = 238..250)
  const cacheHitRecent =
    snapshot.cache.enabled &&
    snapshot.cache.lastOutcome === 'HIT' &&
    Date.now() - snapshot.cache.lastEventTime < 650;
  const cacheMissRecent =
    snapshot.cache.enabled &&
    snapshot.cache.lastOutcome === 'MISS' &&
    Date.now() - snapshot.cache.lastEventTime < 650;
  const localCacheLit = cacheHitRecent || cacheMissRecent;
  const localCacheCol = cacheHitRecent ? '#10b981' : '#22d3ee';

  strokeChamferedBundle(
    ctx,
    [
      { x: 420, y: 238 },
      { x: 420, y: 250 },
    ],
    [-5, -1.7, 1.7, 5],
    localCacheCol,
    localCacheLit ? 0.98 : 0.3,
    localCacheLit ? 1.5 : 0.95,
    localCacheLit ? 12 : 0
  );
  drawSolderPad(ctx, 420, 238, localCacheCol, localCacheLit, 3.8);
  drawSolderPad(ctx, 420, 250, localCacheCol, localCacheLit, 3.8);

  const spines: Array<{
    kind: 'ADDRESS' | 'DATA' | 'CONTROL';
    x: number;
    color: string;
    label: string;
    shortPort: string;
    yOffset: number;
    traces: number[];
  }> = [
    {
      kind: 'ADDRESS',
      x: BUS_SPINE_X.ADDRESS,
      color: COLORS.addressBus,
      label: 'ADDR',
      shortPort: 'A16',
      yOffset: -24,
      traces: [-3.6, -1.2, 1.2, 3.6], // 4 paralel ince iz
    },
    {
      kind: 'DATA',
      x: BUS_SPINE_X.DATA,
      color: COLORS.dataBus,
      label: 'DATA',
      shortPort: 'D8',
      yOffset: 0,
      traces: [-3.6, -1.2, 1.2, 3.6], // 4 paralel ince iz
    },
    {
      kind: 'CONTROL',
      x: BUS_SPINE_X.CONTROL,
      color: COLORS.controlBus,
      label: 'CTRL',
      shortPort: 'CTL',
      yOffset: 24,
      traces: [-2.6, 0, 2.6], // 3 paralel ince iz
    },
  ];

  if (isHighlighted) {
    drawRoundedRect(ctx, 578, 52, 134, 814, 10);
    ctx.fillStyle = 'rgba(34, 211, 238, 0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  const targets: BusTargetDevice[] = ['RAM', 'DISK', 'VRAM', 'IO', 'AUDIO', 'DISPLAY'];
  const routeFadeWindow = snapshot.executionMode === 'TURBO' ? 220 : 650;
  const hasRecentRoute =
    activeRoute !== null && now - activeRoute.time < routeFadeWindow;

  for (const s of spines) {
    // 1. Sönük (idle) dikey ana bus demeti (Y: 84 -> 838)
    const idleAlpha = isHighlighted ? 0.55 : 0.22;
    strokeChamferedBundle(
      ctx,
      [
        { x: s.x, y: 84 },
        { x: s.x, y: 838 },
      ],
      s.traces,
      s.color,
      idleAlpha,
      0.95
    );

    // 2. Tüm cihazlara 45° pahlı sönük (idle) bağlantı kolları + L1 Cache fill kolu
    for (const tgt of targets) {
      const path = buildBusPath(s.kind, 'CPU_TO_DEV', tgt);
      strokeChamferedBundle(ctx, path, s.traces, s.color, idleAlpha * 0.9, 0.9);
    }
    const cacheSpineOffset = s.kind === 'ADDRESS' ? -16 : s.kind === 'DATA' ? 0 : 16;
    const cachePortY = 201 + cacheSpineOffset;
    strokeChamferedBundle(
      ctx,
      [
        { x: 550, y: cachePortY },
        { x: s.x, y: cachePortY },
      ],
      s.traces,
      s.color,
      idleAlpha * 0.85,
      0.85
    );

    // 3. Aktif veri akışı olan hat & bağlı lehim noktaları parlak yansın
    // Not: CACHE HIT durumunda Tri-Bus ve RAM sönük kalır, sadece kısa CPU<->Cache hattı parlar!
    const busHasLivePulse = livePulses.some(
      (p) => p.busKind === s.kind && p.label !== 'HIT'
    );
    const isCacheOnly =
      activeRoute?.target === 'CACHE' || activeRoute?.target === 'ROM';
    const busRouteActive =
      !isCacheOnly &&
      hasRecentRoute &&
      activeRoute !== null &&
      ((s.kind === 'ADDRESS' && activeRoute.addressActive) ||
        (s.kind === 'DATA' && activeRoute.dataActive) ||
        (s.kind === 'CONTROL' && activeRoute.controlActive));

    const isBusLit = busHasLivePulse || busRouteActive;
    const activeTarget: BusTargetDevice | null =
      isBusLit && activeRoute ? activeRoute.target : null;

    if (activeTarget) {
      const litPath =
        activeTarget === 'CACHE_MISS_RAM'
          ? buildBusPath(s.kind, 'DEV_TO_CPU', 'CACHE_MISS_RAM')
          : buildBusPath(s.kind, 'CPU_TO_DEV', activeTarget);
      strokeChamferedBundle(ctx, litPath, s.traces, s.color, 0.95, 1.35, 10);
    }

    // 4. Blok bağlantı noktalarına dairesel lehim noktaları (Solder Pads) ve mini port etiketleri
    const cpuY = 440 + s.yOffset;
    const diskOffset = s.kind === 'ADDRESS' ? -18 : s.kind === 'DATA' ? 0 : 18;
    const diskY = 97 + diskOffset;
    const audioY = 804 + s.yOffset;
    const ramY = 182 + s.yOffset;
    const gpuY = 447 + s.yOffset;
    const ioY = 660 + s.yOffset;
    const dispY = 808 + s.yOffset;

    const portConnections: Array<{
      x: number;
      y: number;
      side: 'LEFT' | 'RIGHT';
      target: BusTargetDevice | 'CPU';
    }> = [
      { x: 550, y: cpuY, side: 'LEFT', target: 'CPU' },
      { x: 550, y: diskY, side: 'LEFT', target: 'DISK' },
      { x: 550, y: cachePortY, side: 'LEFT', target: 'CACHE_MISS_RAM' },
      { x: 550, y: audioY, side: 'LEFT', target: 'AUDIO' },
      { x: 740, y: ramY, side: 'RIGHT', target: 'RAM' },
      { x: 740, y: gpuY, side: 'RIGHT', target: 'VRAM' },
      { x: 740, y: ioY, side: 'RIGHT', target: 'IO' },
      { x: 740, y: dispY, side: 'RIGHT', target: 'DISPLAY' },
    ];

    for (const p of portConnections) {
      const padLit =
        isBusLit &&
        activeTarget !== null &&
        (p.target === 'CPU' ||
          p.target === activeTarget ||
          (activeTarget === 'UART' && p.target === 'AUDIO') ||
          (activeTarget === 'CACHE_MISS_RAM' && p.target === 'RAM'));

      drawSolderPad(ctx, p.x, p.y, s.color, padLit, 4.1);

      // Okunaklı mini port etiketi (A16 / D8 / CTL)
      ctx.save();
      ctx.font = '700 7.2px ui-monospace, monospace';
      ctx.fillStyle = padLit ? s.color : 'rgba(139, 148, 158, 0.65)';
      if (p.side === 'LEFT') {
        ctx.textAlign = 'left';
        ctx.fillText(s.shortPort, p.x + 8, p.y - 4.5);
      } else {
        ctx.textAlign = 'right';
        ctx.fillText(s.shortPort, p.x - 8, p.y - 4.5);
      }
      ctx.restore();
    }

    // 5. Üst Silkscreen Bus Etiketi (ADDR / DATA / CTRL) — Blok başlıklarından tamamen ayrı temiz boşlukta
    ctx.save();
    const pillW = 34;
    const pillH = 16;
    const pillX = s.x - pillW / 2;
    const pillY = 58;

    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 4);
    ctx.fillStyle = isBusLit ? 'rgba(13, 19, 28, 0.96)' : '#0b1017';
    ctx.fill();
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = isBusLit ? 0.95 : 0.45;
    ctx.lineWidth = isBusLit ? 1.3 : 0.9;
    ctx.stroke();

    ctx.globalAlpha = isBusLit ? 1 : 0.78;
    ctx.font = '700 8.5px ui-monospace, monospace';
    ctx.fillStyle = s.color;
    ctx.textAlign = 'center';
    ctx.fillText(s.label, s.x, pillY + 11);

    // Etiket altı via noktası
    drawSolderPad(ctx, s.x, 82, s.color, isBusLit, 3.0);
    ctx.restore();
  }
}

/**
 * Gerçek Hex değerini üzerinde taşıyan parlayan hareketli veri paketi (Bus Data Packet).
 */
function drawBusDataPacket(ctx: CanvasRenderingContext2D, pulse: ActiveBusPulse) {
  const pos = getPointAlongPolyline(pulse.points, pulse.progress);
  const trailPos = getPointAlongPolyline(
    pulse.points,
    Math.max(0, pulse.progress - 0.11)
  );

  ctx.save();

  // Parlayan kuyruk izi
  ctx.beginPath();
  ctx.moveTo(trailPos.x, trailPos.y);
  ctx.lineTo(pos.x, pos.y);
  ctx.strokeStyle = pulse.color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.shadowColor = pulse.glowColor;
  ctx.shadowBlur = 14;
  ctx.stroke();

  // Hareketli Veri Paketi Kapsülü (Hex Değeri İçinde)
  ctx.font = '700 9.5px ui-monospace, monospace';
  const text = pulse.hexValue;
  const textW = ctx.measureText(text).width;
  const boxW = Math.max(36, textW + 12);
  const boxH = 18;
  const bx = pos.x - boxW / 2;
  const by = pos.y - boxH / 2;

  ctx.shadowColor = pulse.glowColor;
  ctx.shadowBlur = 16;
  drawRoundedRect(ctx, bx, by, boxW, boxH, 5);
  ctx.fillStyle = '#090f17';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = pulse.color;
  ctx.stroke();

  // Paket içi Hex değeri
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, pos.x, pos.y + 0.5);

  ctx.restore();
}

function drawHardwareBlock(
  ctx: CanvasRenderingContext2D,
  block: BoardRect,
  snapshot: EmulatorSnapshot,
  isSelected: boolean,
  isHovered: boolean,
  scale: number,
  now: number,
  bitFlashMap: Map<string, number>,
  ramFlashMap: Map<number, { time: number; type: 'READ' | 'WRITE' }>
) {
  ctx.save();

  const { x, y, w, h } = block;

  // IC Pinleri
  if (!block.isSubBlock && !block.isExpansion) {
    ctx.fillStyle = 'rgba(217, 119, 6, 0.65)';
    const pinSpacing = 22;
    for (let py = y + 20; py < y + h - 16; py += pinSpacing) {
      ctx.fillRect(x - 6, py, 6, 5);
      ctx.fillRect(x + w, py, 6, 5);
    }
  }

  // Kutu Arka Planı
  drawRoundedRect(ctx, x, y, w, h, block.isSubBlock ? 8 : 11);
  if (block.isExpansion) {
    ctx.fillStyle = 'rgba(17, 24, 35, 0.58)';
  } else if (block.isSubBlock) {
    ctx.fillStyle = COLORS.chipSubFill;
  } else {
    ctx.fillStyle = COLORS.chipFill;
  }
  ctx.fill();

  let strokeColor = COLORS.chipBorder;
  let lineWidth = 1.5;

  const cpu = snapshot.cpu;
  const isActiveStageBlock =
    (block.id === 'CONTROL_UNIT' && (cpu.stage === 'FETCH' || cpu.stage === 'DECODE')) ||
    (block.id === 'ALU' && cpu.alu.active) ||
    (block.id === 'REGISTERS' && cpu.lastModifiedRegister !== null);

  if (isSelected) {
    strokeColor = '#22d3ee';
    lineWidth = 2.4;
    ctx.shadowColor = 'rgba(34, 211, 238, 0.35)';
    ctx.shadowBlur = 16;
  } else if (isHovered) {
    strokeColor = '#eab308';
    lineWidth = 2;
  } else if (isActiveStageBlock) {
    strokeColor = '#f59e0b';
    lineWidth = 2;
    ctx.shadowColor = 'rgba(245, 158, 11, 0.25)';
    ctx.shadowBlur = 12;
  } else if (block.id === 'CPU') {
    strokeColor = '#364760';
    lineWidth = 2;
  }

  if (block.isExpansion) {
    ctx.setLineDash([7, 5]);
    if (!isSelected && !isHovered) {
      strokeColor = 'rgba(217, 119, 6, 0.38)';
    }
  }

  drawRoundedRect(ctx, x, y, w, h, block.isSubBlock ? 8 : 11);
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = strokeColor;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;

  // Başlık Şeridi (Kompakt özel şeritler MMU_SLOT ve PIPELINE_SLOT kendi özel çizimini kullanır; ROM_SLOT L2/L3'te kendi başlığını çizer)
  const hideStandardTitle =
    block.id === 'MMU_SLOT' ||
    block.id === 'PIPELINE_SLOT' ||
    (block.id === 'ROM_SLOT' && scale >= 1.12);

  if (!hideStandardTitle) {
    ctx.font = block.isSubBlock
      ? '700 10.5px ui-monospace, SFMono-Regular, monospace'
      : '700 12.5px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = block.isExpansion ? '#d97706' : COLORS.textPrimary;
    ctx.fillText(block.title, x + 12, y + 20);

    const subtitleAlpha =
      block.id === 'REGISTERS' || block.id === 'RAM' || block.id === 'ROM_SLOT'
        ? 1 - smoothstep(0.95, 1.15, scale) * 0.85
        : 1;
    ctx.save();
    ctx.globalAlpha = subtitleAlpha;
    ctx.font = '400 9.5px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = COLORS.textMuted;
    ctx.fillText(block.subtitle, x + 12, y + 34);
    ctx.restore();
  }

  // Semantic Zoom Geçiş Opaklıkları
  const l1Alpha = 1 - smoothstep(0.94, 1.12, scale);
  const l2AlphaFull = smoothstep(0.94, 1.14, scale);
  const l3Alpha = smoothstep(2.05, 2.32, scale);
  const l2AlphaCross = l2AlphaFull * (1 - l3Alpha);

  switch (block.id) {
    case 'CLOCK':
      drawClockContent(ctx, block, snapshot, now);
      break;
    case 'CONTROL_UNIT':
      if (l1Alpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = l1Alpha;
        drawControlUnitMacroL1(ctx, block, snapshot);
        ctx.restore();
      }
      if (l2AlphaCross > 0.02) {
        ctx.save();
        ctx.globalAlpha = l2AlphaCross;
        drawControlUnitL2(ctx, block, snapshot);
        ctx.restore();
      }
      if (l3Alpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = l3Alpha;
        drawControlUnitPinMatrixL3(ctx, block, snapshot);
        ctx.restore();
      }
      break;
    case 'REGISTERS':
      if (l1Alpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = l1Alpha;
        drawRegistersMacroL1(ctx, block, snapshot);
        ctx.restore();
      }
      if (l2AlphaFull > 0.02) {
        ctx.save();
        ctx.globalAlpha = l2AlphaFull;
        drawRegistersBitsL2(ctx, block, snapshot, now, bitFlashMap);
        ctx.restore();
      }
      break;
    case 'ALU':
      if (l1Alpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = l1Alpha;
        drawALUMacroL1(ctx, block, snapshot);
        ctx.restore();
      }
      if (l2AlphaCross > 0.02) {
        ctx.save();
        ctx.globalAlpha = l2AlphaCross;
        drawALUComponentL2(ctx, block, snapshot);
        ctx.restore();
      }
      if (l3Alpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = l3Alpha;
        drawALUFullAdderL3(ctx, block, snapshot);
        ctx.restore();
      }
      break;
    case 'FLAGS':
      drawFlagsContent(ctx, block, snapshot);
      break;
    case 'RAM':
      if (l1Alpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = l1Alpha;
        drawRAMMacroL1(ctx, block, snapshot);
        ctx.restore();
      }
      if (l2AlphaFull > 0.02) {
        ctx.save();
        ctx.globalAlpha = l2AlphaFull;
        drawRAMGrid256L2(ctx, block, snapshot, now, ramFlashMap);
        ctx.restore();
      }
      break;
    case 'GPU_SLOT':
      drawMiniGPUDisplay(ctx, block, snapshot, scale);
      break;
    case 'IO_SLOT':
      drawIOControllerContent(ctx, block, snapshot);
      break;
    case 'DISK_SLOT':
      drawDiskStorageContent(ctx, block, snapshot);
      break;
    case 'AUDIO_SLOT':
      drawAudioBuzzerContent(ctx, block, snapshot, now);
      break;
    case 'DISPLAY_SLOT':
      drawSevenSegAndLCDContent(ctx, block, snapshot);
      break;
    case 'CACHE_SLOT':
      drawL1CacheContent(ctx, block, snapshot);
      break;
    case 'ROM_SLOT':
      if (l1Alpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = l1Alpha;
        drawBiosRomMacroL1(ctx, block, snapshot);
        ctx.restore();
      }
      if (l2AlphaCross > 0.02) {
        ctx.save();
        ctx.globalAlpha = l2AlphaCross;
        drawBiosRomGridL2(ctx, block, snapshot);
        ctx.restore();
      }
      if (l3Alpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = l3Alpha;
        drawBiosRomDisasmL3(ctx, block, snapshot);
        ctx.restore();
      }
      break;
    case 'UART_SLOT':
      drawUartSerialContent(ctx, block, snapshot);
      break;
    case 'MMU_SLOT':
      drawMmuGuardBadge(ctx, block, snapshot);
      break;
    case 'PIPELINE_SLOT':
      drawPipelineStripContent(ctx, block, snapshot);
      break;
    case 'CPU':
      drawCPUBadge(ctx, block, snapshot);
      break;
  }

  ctx.restore();
}

function drawCPUBadge(
  ctx: CanvasRenderingContext2D,
  block: BoardRect,
  snapshot: EmulatorSnapshot
) {
  // Yetki Modu Rozeti (KERNEL / USER)
  const isUser = snapshot.cpu.privilegeMode === 'USER';
  const modeText = isUser ? 'USER' : 'KERNEL';
  ctx.font = '700 9.5px ui-monospace, monospace';
  const mw = ctx.measureText(modeText).width + 14;

  const badgeText = snapshot.cpu.halted ? 'HALTED' : `CYC #${snapshot.cpu.cycleCount}`;
  ctx.font = '700 10px ui-monospace, monospace';
  const tw = ctx.measureText(badgeText).width;
  const bx = block.x + block.w - tw - 26;
  const by = block.y + 11;

  // Solunda KERNEL / USER rozeti
  const mx = bx - mw - 6;
  drawRoundedRect(ctx, mx, by, mw, 19, 4);
  ctx.fillStyle = isUser
    ? 'rgba(245, 158, 11, 0.18)'
    : 'rgba(16, 185, 129, 0.14)';
  ctx.fill();
  ctx.strokeStyle = isUser ? '#f59e0b' : '#10b981';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = isUser ? '#fde047' : '#34d399';
  ctx.fillText(modeText, mx + 7, by + 13);

  drawRoundedRect(ctx, bx, by, tw + 14, 19, 4);
  ctx.fillStyle = snapshot.cpu.halted
    ? 'rgba(239, 68, 68, 0.16)'
    : 'rgba(34, 211, 238, 0.12)';
  ctx.fill();
  ctx.strokeStyle = snapshot.cpu.halted ? '#ef4444' : '#22d3ee';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = snapshot.cpu.halted ? '#f87171' : '#22d3ee';
  ctx.fillText(badgeText, bx + 7, by + 13);
}

function drawClockContent(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot,
  now: number
) {
  const waveX = b.x + 14;
  const waveY = b.y + 60;
  const waveW = b.w - 28;
  const phase = snapshot.clockRunning
    ? Math.floor((now / (500 / snapshot.clockHz)) % 2)
    : 0;

  ctx.beginPath();
  const step = waveW / 6;
  for (let i = 0; i < 6; i++) {
    const high = (i + phase) % 2 === 0;
    const yVal = high ? waveY - 8 : waveY + 10;
    const nextY = !high ? waveY - 8 : waveY + 10;
    const sx = waveX + i * step;
    if (i === 0) ctx.moveTo(sx, yVal);
    ctx.lineTo(sx + step, yVal);
    if (i < 5) ctx.lineTo(sx + step, nextY);
  }
  ctx.strokeStyle = snapshot.clockRunning ? '#eab308' : '#4b5563';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = '700 12px ui-monospace, monospace';
  ctx.fillStyle = snapshot.clockRunning ? '#eab308' : '#9ca3af';
  ctx.fillText(
    snapshot.executionMode === 'TURBO'
      ? `${snapshot.turboHz} Hz`
      : `${snapshot.clockHz.toFixed(1)} Hz`,
    b.x + 14,
    b.y + 96
  );

  ctx.font = '600 9.5px ui-monospace, monospace';
  ctx.fillStyle = snapshot.clockRunning ? '#10b981' : '#f59e0b';
  ctx.fillText(
    snapshot.clockRunning ? '● RUNNING' : '● PAUSED',
    b.x + 106,
    b.y + 96
  );
}

/* ============================================================================
 * CONTROL UNIT — L1 (Macro), L2 (Component), L3 (Pin Matrix)
 * ========================================================================== */

function drawControlUnitMacroL1(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const stage = snapshot.cpu.stage;
  drawRoundedRect(ctx, b.x + 16, b.y + 62, b.w - 32, 46, 6);
  ctx.fillStyle = '#0d131c';
  ctx.fill();
  ctx.strokeStyle = stage === 'HALTED' ? '#ef4444' : 'rgba(34, 211, 238, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.font = '700 14px ui-monospace, monospace';
  ctx.fillStyle = stage === 'HALTED' ? '#f87171' : '#22d3ee';
  ctx.textAlign = 'center';
  ctx.fillText(stage, b.x + b.w / 2, b.y + 90);

  ctx.font = '600 10px ui-monospace, monospace';
  ctx.fillStyle = '#eab308';
  ctx.fillText(snapshot.cpu.currentDecodedText, b.x + b.w / 2, b.y + 138);

  ctx.font = '400 9px ui-monospace, monospace';
  ctx.fillStyle = '#6e7681';
  ctx.fillText('Zoom >220% for Control Pins', b.x + b.w / 2, b.y + 166);
  ctx.textAlign = 'left';
}

function drawControlUnitL2(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const stages: Array<'FETCH' | 'DECODE' | 'EXECUTE'> = ['FETCH', 'DECODE', 'EXECUTE'];
  const current = snapshot.cpu.stage;

  stages.forEach((st, idx) => {
    const sx = b.x + 14 + idx * 62;
    const sy = b.y + 50;
    const active = current === st;

    drawRoundedRect(ctx, sx, sy, 56, 22, 4);
    ctx.fillStyle = active ? 'rgba(34, 211, 238, 0.2)' : '#0f151e';
    ctx.fill();
    ctx.strokeStyle = active ? '#22d3ee' : '#283548';
    ctx.lineWidth = active ? 1.5 : 1;
    ctx.stroke();

    ctx.font = '700 9.5px ui-monospace, monospace';
    ctx.fillStyle = active ? '#22d3ee' : '#6e7681';
    ctx.fillText(st, sx + 7, sy + 14);
  });

  ctx.font = '600 10px ui-monospace, monospace';
  ctx.fillStyle = '#8b949e';
  ctx.fillText(`IR: ${hex2(snapshot.cpu.IR)}`, b.x + 14, b.y + 94);
  ctx.fillText(`MAR: ${hex4(snapshot.cpu.MAR)}`, b.x + 95, b.y + 94);

  drawRoundedRect(ctx, b.x + 14, b.y + 108, b.w - 28, 58, 6);
  ctx.fillStyle = '#0c1118';
  ctx.fill();
  ctx.strokeStyle = 'rgba(234, 179, 8, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = '600 8.5px ui-monospace, monospace';
  ctx.fillStyle = '#8b949e';
  ctx.fillText('ACTIVE INSTRUCTION', b.x + 22, b.y + 124);

  ctx.font = '700 11px ui-monospace, monospace';
  ctx.fillStyle = '#eab308';
  ctx.fillText(snapshot.cpu.currentDecodedText, b.x + 22, b.y + 146);
}

/**
 * L3 Control Unit: Aktif Fetch/Decode/Execute aşaması ve 8'li canlı kontrol sinyali pin matrisi.
 */
function drawControlUnitPinMatrixL3(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const stages: Array<'FETCH' | 'DECODE' | 'EXECUTE'> = ['FETCH', 'DECODE', 'EXECUTE'];
  const current = snapshot.cpu.stage;

  // Üst FSM Durum Çubuğu
  stages.forEach((st, idx) => {
    const sx = b.x + 12 + idx * 63;
    const sy = b.y + 42;
    const active = current === st;

    drawRoundedRect(ctx, sx, sy, 58, 17, 3);
    ctx.fillStyle = active ? 'rgba(34, 211, 238, 0.25)' : '#0c1118';
    ctx.fill();
    ctx.strokeStyle = active ? '#22d3ee' : '#263244';
    ctx.lineWidth = active ? 1.2 : 0.8;
    ctx.stroke();

    ctx.font = '700 8px ui-monospace, monospace';
    ctx.fillStyle = active ? '#22d3ee' : '#64748b';
    ctx.textAlign = 'center';
    ctx.fillText(st, sx + 29, sy + 11.5);
  });
  ctx.textAlign = 'left';

  // Pin Matrisi Başlığı
  ctx.font = '600 7.5px ui-monospace, monospace';
  ctx.fillStyle = '#8b949e';
  ctx.fillText('CONTROL SIGNAL PIN MATRIX (LIVE)', b.x + 12, b.y + 71);

  const signals = deriveControlSignals(snapshot);
  const colorMap = {
    cyan: '#22d3ee',
    amber: '#f59e0b',
    emerald: '#10b981',
    purple: '#a855f7',
    red: '#ef4444',
  };

  // 2 sütun x 4 satır canlı pin matrisi
  signals.forEach((sig, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const px = b.x + 12 + col * 95;
    const py = b.y + 78 + row * 23;
    const colHex = colorMap[sig.color];

    drawRoundedRect(ctx, px, py, 90, 19, 3);
    ctx.fillStyle = sig.active ? 'rgba(16, 185, 129, 0.14)' : '#0b1017';
    ctx.fill();
    ctx.strokeStyle = sig.active ? colHex : '#1f2937';
    ctx.lineWidth = sig.active ? 1.2 : 0.8;
    ctx.stroke();

    // Pin LED noktası
    ctx.beginPath();
    ctx.arc(px + 9, py + 9.5, 3.2, 0, Math.PI * 2);
    if (sig.active) {
      ctx.fillStyle = colHex;
      ctx.shadowColor = colHex;
      ctx.shadowBlur = 8;
    } else {
      ctx.fillStyle = '#334155';
      ctx.shadowBlur = 0;
    }
    ctx.fill();
    ctx.shadowBlur = 0;

    // Pin etiketi
    ctx.font = '700 7.5px ui-monospace, monospace';
    ctx.fillStyle = sig.active ? '#f8fafc' : '#64748b';
    ctx.fillText(sig.label, px + 17, py + 12.2);

    // 1/0 bit durumu
    ctx.font = '700 7.5px ui-monospace, monospace';
    ctx.fillStyle = sig.active ? colHex : '#475569';
    ctx.textAlign = 'right';
    ctx.fillText(sig.active ? '1' : '0', px + 85, py + 12.2);
    ctx.textAlign = 'left';
  });

  // Alt mini durum
  ctx.font = '600 7.5px ui-monospace, monospace';
  ctx.fillStyle = '#eab308';
  ctx.fillText(`IR:${hex2(snapshot.cpu.IR)}  ${snapshot.cpu.currentDecodedText}`, b.x + 12, b.y + 176);
}

/* ============================================================================
 * REGISTERS — L1 (Macro) & L2/L3 (8-bit Binary Kutucuklar + Bit Flash)
 * ========================================================================== */

function drawRegistersMacroL1(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const { PC, SP, IR, lastModifiedRegister, registers } = snapshot.cpu;

  // Özel Yazmaçlar: PC, IR, SP (kompakt tek kutu)
  drawRoundedRect(ctx, b.x + 12, b.y + 44, b.w - 24, 42, 6);
  ctx.fillStyle = '#0d131c';
  ctx.fill();
  ctx.strokeStyle = '#243040';
  ctx.stroke();

  ctx.font = '700 10px ui-monospace, monospace';
  ctx.fillStyle = '#f59e0b';
  ctx.fillText(`PC:${hex4(PC)}`, b.x + 20, b.y + 61);
  ctx.fillStyle = '#22d3ee';
  ctx.fillText(`IR:${hex2(IR)}`, b.x + 114, b.y + 61);
  ctx.fillStyle = '#9ca3af';
  ctx.fillText(`SP:${hex4(SP)}`, b.x + 20, b.y + 78);

  // R0 - R7 Tamamı (2 Sütun × 4 Satır + Son Değişen Register Parlak Vurgusu)
  const gridY = b.y + 94;
  const colW = (b.w - 30) / 2;
  const rowH = 26;

  for (let i = 0; i < 8; i++) {
    const col = i < 4 ? 0 : 1;
    const row = i % 4;
    const rx = b.x + 12 + col * (colW + 6);
    const ry = gridY + row * (rowH + 4);
    const isMod = lastModifiedRegister === i;

    drawRoundedRect(ctx, rx, ry, colW, rowH, 4);
    if (isMod) {
      ctx.fillStyle = 'rgba(34, 211, 238, 0.22)';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.4;
      ctx.shadowColor = 'rgba(34, 211, 238, 0.45)';
      ctx.shadowBlur = 7;
    } else {
      ctx.fillStyle = '#0d131c';
      ctx.strokeStyle = registers[i] !== 0 ? '#2b3d54' : '#1e2736';
      ctx.lineWidth = 0.9;
      ctx.shadowBlur = 0;
    }
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.font = '700 9.5px ui-monospace, monospace';
    ctx.fillStyle = isMod ? '#fde047' : '#8b949e';
    ctx.fillText(`R${i}`, rx + 7, ry + 16);

    ctx.textAlign = 'right';
    ctx.font = '700 10px ui-monospace, monospace';
    ctx.fillStyle = isMod ? '#67e8f9' : registers[i] !== 0 ? '#e6edf3' : '#526071';
    ctx.fillText(hex2(registers[i]), rx + colW - 7, ry + 16);
    ctx.textAlign = 'left';
  }

  ctx.font = '400 8.5px ui-monospace, monospace';
  ctx.fillStyle = '#6e7681';
  ctx.textAlign = 'center';
  ctx.fillText('Zoom >100% for 8-Bit Binary View', b.x + b.w / 2, b.y + 229);
  ctx.textAlign = 'left';
}

/**
 * L2/L3 Registers: R0-R7, PC, IR ve SP ayrı satırlar halinde 8-bit ikili kutucuklar + Hex değeri.
 * Değişen bit hücresi 750ms boyunca sarı/cyan parlar.
 */
function drawRegistersBitsL2(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot,
  now: number,
  bitFlashMap: Map<string, number>
) {
  const { registers, PC, IR, SP, lastModifiedRegister } = snapshot.cpu;

  const rows: Array<{
    key: string;
    label: string;
    byteVal: number;
    hexLabel: string;
    isSpecial?: boolean;
    isMod?: boolean;
  }> = [
    { key: 'PC', label: 'PC', byteVal: PC & 0xff, hexLabel: hex4(PC), isSpecial: true },
    { key: 'IR', label: 'IR', byteVal: IR & 0xff, hexLabel: hex2(IR), isSpecial: true },
    { key: 'SP', label: 'SP', byteVal: SP & 0xff, hexLabel: hex4(SP), isSpecial: true },
    ...registers.map((val, idx) => ({
      key: `R${idx}`,
      label: `R${idx}`,
      byteVal: val & 0xff,
      hexLabel: hex2(val),
      isMod: lastModifiedRegister === idx,
    })),
  ];

  const startY = b.y + 38;
  const rowH = 18.2;

  rows.forEach((row, rIdx) => {
    const ry = startY + rIdx * rowH;

    // Satır arka planı
    drawRoundedRect(ctx, b.x + 8, ry, b.w - 16, rowH - 2, 3);
    ctx.fillStyle = row.isMod
      ? 'rgba(34, 211, 238, 0.14)'
      : row.isSpecial
      ? 'rgba(245, 158, 11, 0.08)'
      : '#0d131c';
    ctx.fill();

    // Register adı
    ctx.font = '700 8.5px ui-monospace, monospace';
    ctx.fillStyle = row.isSpecial ? '#f59e0b' : row.isMod ? '#22d3ee' : '#9ca3af';
    ctx.fillText(row.label, b.x + 12, ry + 11.2);

    // 8 adet bit kutucuğu (MSB 7 -> LSB 0)
    const bitsStartX = b.x + 32;
    const cellW = 14.5;
    for (let bit = 7; bit >= 0; bit--) {
      const bitIdx = 7 - bit;
      const bitVal = (row.byteVal >> bit) & 1;
      const cx = bitsStartX + bitIdx * (cellW + 1.2);

      const flashTime = bitFlashMap.get(`${row.key}:${bit}`);
      const flashAge = flashTime ? now - flashTime : 9999;
      const isFlashing = flashAge < 750;
      const flashIntensity = isFlashing ? 1 - flashAge / 750 : 0;

      drawRoundedRect(ctx, cx, ry + 2, cellW, 12.2, 2);
      if (isFlashing) {
        ctx.fillStyle =
          bitVal === 1
            ? `rgba(34, 211, 238, ${0.35 + flashIntensity * 0.55})`
            : `rgba(234, 179, 8, ${0.3 + flashIntensity * 0.5})`;
        ctx.strokeStyle = bitVal === 1 ? '#22d3ee' : '#fde047';
      } else if (bitVal === 1) {
        ctx.fillStyle = 'rgba(34, 211, 238, 0.2)';
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.65)';
      } else {
        ctx.fillStyle = '#090e15';
        ctx.strokeStyle = '#1f2937';
      }
      ctx.lineWidth = isFlashing ? 1.2 : 0.7;
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 8px ui-monospace, monospace';
      ctx.fillStyle = isFlashing
        ? '#ffffff'
        : bitVal === 1
        ? '#67e8f9'
        : '#475569';
      ctx.textAlign = 'center';
      ctx.fillText(String(bitVal), cx + cellW / 2, ry + 10.8);
    }

    // Sağda Hex değeri
    ctx.textAlign = 'right';
    ctx.font = '700 8px ui-monospace, monospace';
    ctx.fillStyle = row.isSpecial ? '#fde047' : '#e6edf3';
    ctx.fillText(row.hexLabel, b.x + b.w - 11, ry + 11.2);
    ctx.textAlign = 'left';
  });
}

/* ============================================================================
 * ALU — L1 (Macro), L2 (Component), L3 (Full Adder Logic Gates)
 * ========================================================================== */

function drawALUMacroL1(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const alu = snapshot.cpu.alu;
  const cx = b.x + b.w / 2;
  const topY = b.y + 58;

  ctx.beginPath();
  ctx.moveTo(cx - 64, topY);
  ctx.lineTo(cx - 18, topY);
  ctx.lineTo(cx, topY + 18);
  ctx.lineTo(cx + 18, topY);
  ctx.lineTo(cx + 64, topY);
  ctx.lineTo(cx + 42, topY + 68);
  ctx.lineTo(cx - 42, topY + 68);
  ctx.closePath();

  ctx.fillStyle = alu.active ? 'rgba(245, 158, 11, 0.18)' : '#0e141d';
  ctx.fill();
  ctx.strokeStyle = alu.active ? '#f59e0b' : '#314156';
  ctx.lineWidth = alu.active ? 2 : 1.5;
  ctx.stroke();

  ctx.font = '700 13px ui-monospace, monospace';
  ctx.fillStyle = alu.active ? '#eab308' : '#8b949e';
  ctx.textAlign = 'center';
  ctx.fillText(alu.op, cx, topY + 46);

  ctx.font = '400 9px ui-monospace, monospace';
  ctx.fillStyle = '#6e7681';
  ctx.fillText('Zoom >220% for Full Adder Gates', cx, b.y + 160);
  ctx.textAlign = 'left';
}

function drawALUComponentL2(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const alu = snapshot.cpu.alu;
  const flags = snapshot.cpu.flags;
  const cx = b.x + b.w / 2;

  // Giriş A ve B hatları
  drawRoundedRect(ctx, b.x + 12, b.y + 44, 86, 24, 4);
  ctx.fillStyle = '#0c1118';
  ctx.fill();
  ctx.strokeStyle = alu.active ? '#f59e0b' : '#263244';
  ctx.stroke();
  ctx.font = '700 9px ui-monospace, monospace';
  ctx.fillStyle = '#eab308';
  ctx.fillText(`A: ${hex2(alu.inputA)}`, b.x + 18, b.y + 59);

  drawRoundedRect(ctx, b.x + 112, b.y + 44, 86, 24, 4);
  ctx.fillStyle = '#0c1118';
  ctx.fill();
  ctx.strokeStyle = alu.active ? '#f59e0b' : '#263244';
  ctx.stroke();
  ctx.fillStyle = '#eab308';
  ctx.fillText(`B: ${hex2(alu.inputB)}`, b.x + 118, b.y + 59);

  // Giriş bağlantı çizgileri
  ctx.strokeStyle = alu.active ? '#f59e0b' : '#334155';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(b.x + 55, b.y + 68);
  ctx.lineTo(b.x + 55, b.y + 78);
  ctx.moveTo(b.x + 155, b.y + 68);
  ctx.lineTo(b.x + 155, b.y + 78);
  ctx.stroke();

  // Merkez ALU Yamuğu
  const topY = b.y + 78;
  ctx.beginPath();
  ctx.moveTo(cx - 68, topY);
  ctx.lineTo(cx - 16, topY);
  ctx.lineTo(cx, topY + 14);
  ctx.lineTo(cx + 16, topY);
  ctx.lineTo(cx + 68, topY);
  ctx.lineTo(cx + 46, topY + 46);
  ctx.lineTo(cx - 46, topY + 46);
  ctx.closePath();

  ctx.fillStyle = alu.active ? 'rgba(245, 158, 11, 0.2)' : '#0e141d';
  ctx.fill();
  ctx.strokeStyle = alu.active ? '#f59e0b' : '#3b4d63';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.font = '700 12px ui-monospace, monospace';
  ctx.fillStyle = alu.active ? '#fde047' : '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText(alu.op, cx, topY + 32);
  ctx.textAlign = 'left';

  // Çıkış sonucu + Flag LED'leri (Z, C, N, V)
  drawRoundedRect(ctx, b.x + 10, b.y + 136, 86, 30, 4);
  ctx.fillStyle = '#0c1118';
  ctx.fill();
  ctx.strokeStyle = alu.active ? '#22d3ee' : '#263244';
  ctx.stroke();
  ctx.font = '700 9px ui-monospace, monospace';
  ctx.fillStyle = '#22d3ee';
  ctx.fillText(`OUT:${hex2(alu.result)}`, b.x + 15, b.y + 155);

  // Z, C, N, V Çıkış LED'leri
  const flagItems = [
    { k: 'Z', on: flags.Z, col: '#10b981' },
    { k: 'C', on: flags.C, col: '#10b981' },
    { k: 'N', on: flags.N, col: '#10b981' },
    { k: 'V', on: flags.V, col: '#f59e0b' },
  ];
  flagItems.forEach((f, idx) => {
    const fx = b.x + 102 + idx * 24.5;
    const fy = b.y + 136;
    drawRoundedRect(ctx, fx, fy, 22, 30, 3.5);
    ctx.fillStyle = f.on ? `${f.col}30` : '#0c1118';
    ctx.fill();
    ctx.strokeStyle = f.on ? f.col : '#263244';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(fx + 11, fy + 10, 2.8, 0, Math.PI * 2);
    ctx.fillStyle = f.on ? f.col : '#334155';
    ctx.fill();

    ctx.font = '700 7.5px ui-monospace, monospace';
    ctx.fillStyle = f.on ? f.col : '#64748b';
    ctx.textAlign = 'center';
    ctx.fillText(f.k, fx + 11, fy + 24);
  });
  ctx.textAlign = 'left';
}

/**
 * L3 ALU: Gerçek LSB (Bit 0) değerleriyle çalışan 1-Bit Full Adder (Tam Toplayıcı) Mantık Kapıları Şeması.
 * XOR1, XOR2, AND1, AND2 ve OR1 kapıları + canlı "1" (parlak cyan/yeşil) / "0" (gri) kablolar.
 */
function drawALUFullAdderL3(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const alu = snapshot.cpu.alu;
  const sig = computeFullAdderBit(alu.inputA & 1, alu.inputB & 1, 0);

  // Başlık satırı (L3 etiketi)
  ctx.font = '700 7.5px ui-monospace, monospace';
  ctx.fillStyle = '#34d399';
  ctx.fillText(
    `1-BIT FULL ADDER (LSB) • A0=${sig.a} B0=${sig.b} Cin=${sig.cin}`,
    b.x + 12,
    b.y + 46
  );

  // İç devre paneli
  const sx = b.x + 10;
  const sy = b.y + 52;
  const sw = b.w - 20;
  const sh = 118;
  drawRoundedRect(ctx, sx, sy, sw, sh, 5);
  ctx.fillStyle = '#090e15';
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.stroke();

  const wireColor = (bit: 0 | 1, alt = false) =>
    bit === 1 ? (alt ? COLORS.wireHighAlt : COLORS.wireHigh) : COLORS.wireLow;

  const drawWire = (pts: Point2D[], bit: 0 | 1, alt = false) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.strokeStyle = wireColor(bit, alt);
    ctx.lineWidth = bit === 1 ? 1.8 : 1.0;
    if (bit === 1) {
      ctx.shadowColor = wireColor(bit, alt);
      ctx.shadowBlur = 6;
    }
    ctx.stroke();
    ctx.restore();
  };

  // Giriş pin koordinatları
  const inX = sx + 14;
  const yA = sy + 20;
  const yB = sy + 42;
  const yCin = sy + 88;

  // Kapı merkez koordinatları
  const xor1X = sx + 52;
  const xor1Y = sy + 30;

  const xor2X = sx + 114;
  const xor2Y = sy + 26;

  const and1X = sx + 104;
  const and1Y = sy + 64;

  const and2X = sx + 74;
  const and2Y = sy + 96;

  const or1X = sx + 146;
  const or1Y = sy + 82;

  // KABLOLAR (Canlı 1/0 renklendirmeli)
  // A -> XOR1 & AND2
  drawWire(
    [
      { x: inX, y: yA },
      { x: xor1X - 10, y: yA },
    ],
    sig.a
  );
  drawWire(
    [
      { x: sx + 26, y: yA },
      { x: sx + 26, y: and2Y - 5 },
      { x: and2X - 10, y: and2Y - 5 },
    ],
    sig.a
  );

  // B -> XOR1 & AND2
  drawWire(
    [
      { x: inX, y: yB },
      { x: xor1X - 10, y: yB },
    ],
    sig.b
  );
  drawWire(
    [
      { x: sx + 34, y: yB },
      { x: sx + 34, y: and2Y + 5 },
      { x: and2X - 10, y: and2Y + 5 },
    ],
    sig.b
  );

  // XOR1 çıkışı -> XOR2 & AND1
  drawWire(
    [
      { x: xor1X + 12, y: xor1Y },
      { x: xor2X - 10, y: xor2Y - 4 },
    ],
    sig.xor1Out
  );
  drawWire(
    [
      { x: sx + 78, y: xor1Y },
      { x: sx + 78, y: and1Y - 5 },
      { x: and1X - 10, y: and1Y - 5 },
    ],
    sig.xor1Out
  );

  // Cin -> XOR2 & AND1
  drawWire(
    [
      { x: inX, y: yCin },
      { x: sx + 44, y: yCin },
      { x: sx + 44, y: and1Y + 5 },
      { x: and1X - 10, y: and1Y + 5 },
    ],
    sig.cin
  );
  drawWire(
    [
      { x: sx + 88, y: and1Y + 5 },
      { x: sx + 88, y: xor2Y + 6 },
      { x: xor2X - 10, y: xor2Y + 6 },
    ],
    sig.cin
  );

  // AND1 -> OR1 & AND2 -> OR1
  drawWire(
    [
      { x: and1X + 12, y: and1Y },
      { x: sx + 128, y: and1Y },
      { x: sx + 128, y: or1Y - 5 },
      { x: or1X - 10, y: or1Y - 5 },
    ],
    sig.and1Out,
    true
  );
  drawWire(
    [
      { x: and2X + 12, y: and2Y },
      { x: sx + 128, y: and2Y },
      { x: sx + 128, y: or1Y + 5 },
      { x: or1X - 10, y: or1Y + 5 },
    ],
    sig.and2Out,
    true
  );

  // Çıkışlar: SUM & COUT
  const outX = sx + sw - 16;
  drawWire(
    [
      { x: xor2X + 12, y: xor2Y },
      { x: outX, y: xor2Y },
    ],
    sig.sumOut,
    true
  );
  drawWire(
    [
      { x: or1X + 12, y: or1Y },
      { x: outX, y: or1Y },
    ],
    sig.cout,
    true
  );

  // MANTIK KAPILARINI ÇİZ (XOR, AND, OR)
  drawLogicGateSymbol(ctx, 'XOR', xor1X, xor1Y, sig.xor1Out === 1);
  drawLogicGateSymbol(ctx, 'XOR', xor2X, xor2Y, sig.sumOut === 1);
  drawLogicGateSymbol(ctx, 'AND', and1X, and1Y, sig.and1Out === 1);
  drawLogicGateSymbol(ctx, 'AND', and2X, and2Y, sig.and2Out === 1);
  drawLogicGateSymbol(ctx, 'OR', or1X, or1Y, sig.cout === 1);

  // Giriş & Çıkış Pin LED'leri
  const drawPinLed = (x: number, y: number, label: string, bit: 0 | 1, isRight = false) => {
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = bit === 1 ? '#10b981' : '#334155';
    ctx.fill();
    ctx.font = '700 6.8px ui-monospace, monospace';
    ctx.fillStyle = bit === 1 ? '#67e8f9' : '#64748b';
    ctx.textAlign = isRight ? 'right' : 'left';
    ctx.fillText(label, isRight ? x - 5 : x - 11, y - 5);
    ctx.textAlign = 'left';
  };

  drawPinLed(inX, yA, `A0:${sig.a}`, sig.a);
  drawPinLed(inX, yB, `B0:${sig.b}`, sig.b);
  drawPinLed(inX, yCin, `Ci:${sig.cin}`, sig.cin);
  drawPinLed(outX, xor2Y, `S0:${sig.sumOut}`, sig.sumOut, true);
  drawPinLed(outX, or1Y, `Co:${sig.cout}`, sig.cout, true);
}

function drawLogicGateSymbol(
  ctx: CanvasRenderingContext2D,
  kind: 'XOR' | 'AND' | 'OR',
  cx: number,
  cy: number,
  isHigh: boolean
) {
  ctx.save();
  ctx.fillStyle = isHigh ? 'rgba(34, 211, 238, 0.2)' : '#111827';
  ctx.strokeStyle = isHigh ? '#22d3ee' : '#475569';
  ctx.lineWidth = isHigh ? 1.4 : 1.0;

  if (kind === 'AND') {
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 9);
    ctx.lineTo(cx + 1, cy - 9);
    ctx.arc(cx + 1, cy, 9, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(cx - 10, cy + 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // OR / XOR gövdesi
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 9);
    ctx.quadraticCurveTo(cx + 4, cy - 9, cx + 11, cy);
    ctx.quadraticCurveTo(cx + 4, cy + 9, cx - 10, cy + 9);
    ctx.quadraticCurveTo(cx - 5, cy, cx - 10, cy - 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (kind === 'XOR') {
      ctx.beginPath();
      ctx.moveTo(cx - 13, cy - 8.5);
      ctx.quadraticCurveTo(cx - 8, cy, cx - 13, cy + 8.5);
      ctx.stroke();
    }
  }

  ctx.font = '700 5.5px ui-monospace, monospace';
  ctx.fillStyle = isHigh ? '#e0f2fe' : '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText(kind, cx - 1, cy + 2);
  ctx.restore();
}

/* ============================================================================
 * FLAGS
 * ========================================================================== */

function drawFlagsContent(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const { Z, C, N, V } = snapshot.cpu.flags;
  const items = [
    { key: 'Z', label: 'ZERO', val: Z, col: '#10b981' },
    { key: 'C', label: 'CARRY', val: C, col: '#10b981' },
    { key: 'N', label: 'NEG', val: N, col: '#10b981' },
    { key: 'V', label: 'OVF', val: V, col: '#f59e0b' },
  ];

  items.forEach((f, idx) => {
    const fx = b.x + 11 + idx * 47.5;
    const fy = b.y + 50;

    drawRoundedRect(ctx, fx, fy, 43, 54, 6);
    ctx.fillStyle = f.val ? `${f.col}2c` : '#0e141d';
    ctx.fill();
    ctx.strokeStyle = f.val ? f.col : '#263345';
    ctx.lineWidth = f.val ? 1.8 : 1;
    ctx.stroke();

    ctx.font = '700 12.5px ui-monospace, monospace';
    ctx.fillStyle = f.val ? f.col : '#6b7280';
    ctx.textAlign = 'center';
    ctx.fillText(`${f.key}:${f.val ? 1 : 0}`, fx + 21.5, fy + 26);

    ctx.font = '600 7.5px ui-monospace, monospace';
    ctx.fillStyle = '#8b949e';
    ctx.fillText(f.label, fx + 21.5, fy + 43);
  });
  ctx.textAlign = 'left';
}

/* ============================================================================
 * RAM — L1 (Macro Summary) & L2/L3 (Full 256-Byte 16x16 Memory Grid)
 * ========================================================================== */

function drawRAMMacroL1(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const ram = snapshot.ram;
  const lastAddr = snapshot.cpu.lastAccessedAddress;
  const sp = snapshot.cpu.SP;

  // 4 adet 256-Byte Bank Özeti (Bank 0..2: Code/Data, Bank 3: Stack 0x0300-0x03FF)
  const banks = [
    { idx: 0, title: 'PAGE 0 • CODE', range: '0x0000–0x00FF', isStack: false },
    { idx: 1, title: 'PAGE 1 • DATA', range: '0x0100–0x01FF', isStack: false },
    { idx: 2, title: 'PAGE 2 • HEAP', range: '0x0200–0x02FF', isStack: false },
    { idx: 3, title: 'PAGE 3 • STACK', range: '0x0300–0x03FF', isStack: true },
  ];

  banks.forEach((bk, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = b.x + 16 + col * 224;
    const by = b.y + 48 + row * 74;
    const base = bk.idx * 256;

    let usedBytes = 0;
    for (let k = 0; k < 256; k++) {
      if (ram[base + k] !== 0) usedBytes++;
    }
    const isHit =
      lastAddr !== null && lastAddr >= base && lastAddr < base + 256;

    drawRoundedRect(ctx, bx, by, 214, 64, 6);
    ctx.fillStyle = bk.isStack
      ? 'rgba(168, 85, 247, 0.11)'
      : isHit
      ? 'rgba(34, 211, 238, 0.14)'
      : '#0d131c';
    ctx.fill();
    ctx.strokeStyle = isHit
      ? '#22d3ee'
      : bk.isStack
      ? 'rgba(168, 85, 247, 0.55)'
      : '#243040';
    ctx.lineWidth = isHit ? 1.6 : 1.1;
    ctx.stroke();

    ctx.font = '700 9.5px ui-monospace, monospace';
    ctx.fillStyle = bk.isStack ? '#c084fc' : '#e6edf3';
    ctx.fillText(bk.title, bx + 10, by + 18);

    ctx.font = '600 8.5px ui-monospace, monospace';
    ctx.fillStyle = '#8b949e';
    ctx.fillText(bk.range, bx + 10, by + 35);

    ctx.fillStyle = bk.isStack ? '#e9d5ff' : '#22d3ee';
    ctx.fillText(
      bk.isStack ? `SP: ${hex4(sp)} • Used: ${usedBytes}B` : `Non-Zero: ${usedBytes}B`,
      bx + 10,
      by + 52
    );
  });

  ctx.font = '600 10px ui-monospace, monospace';
  ctx.fillStyle = '#22d3ee';
  ctx.fillText(
    `PC: ${hex4(snapshot.cpu.PC)}  •  SP: ${hex4(sp)}  •  Zoom >100% for Code & Stack Grid`,
    b.x + 16,
    b.y + 216
  );

  ctx.font = '400 9px ui-monospace, monospace';
  ctx.fillStyle = '#6e7681';
  ctx.fillText(
    '1 KB Total Addressable RAM (0x0000 – 0x03FF)',
    b.x + 16,
    b.y + 236
  );
}

/**
 * L2/L3 RAM: Üstte 0x0000-0x00BF Kod/Veri ızgarası (12x16),
 * Altta ayrı mor/amber vurgulu 0x03C0-0x03FF Stack Bölgesi (4x16) + canlı SP işaretçisi!
 */
function drawRAMGrid256L2(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot,
  now: number,
  ramFlashMap: Map<number, { time: number; type: 'READ' | 'WRITE' }>
) {
  const ram = snapshot.ram;
  const pc = snapshot.cpu.PC;
  const sp = snapshot.cpu.SP;
  const lastAddr = snapshot.cpu.lastAccessedAddress;

  const gridX = b.x + 38;
  const gridY = b.y + 42;
  const cellW = 26.0;
  const cellH = 12.1;

  ctx.font = '700 6.8px ui-monospace, monospace';
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'center';
  for (let col = 0; col < 16; col++) {
    ctx.fillText(
      col.toString(16).toUpperCase(),
      gridX + col * cellW + cellW / 2,
      gridY - 3
    );
  }

  // İlk 11 satır: 0x0000 - 0x00AF (Program & Değişkenler)
  // Son 5 satır: 0x03B0 - 0x03FF (Stack Bölgesi 0x0300-0x03FF tepesi, mor vurgulu!)
  for (let row = 0; row < 16; row++) {
    const isStackRow = row >= 11;
    const baseAddr = isStackRow ? 0x03b0 + (row - 11) * 16 : row * 16;
    const ry = gridY + row * cellH + (isStackRow ? 5 : 0);

    // Stack ayırıcı etiket çizgisi
    if (row === 11) {
      ctx.save();
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(b.x + 10, ry - 2.5);
      ctx.lineTo(b.x + b.w - 10, ry - 2.5);
      ctx.stroke();
      ctx.restore();
    }

    // Satır başlığı (000..0A0 ve 3B0..3F0)
    ctx.textAlign = 'right';
    ctx.font = '700 6.6px ui-monospace, monospace';
    ctx.fillStyle = isStackRow ? '#c084fc' : '#64748b';
    ctx.fillText(
      baseAddr.toString(16).padStart(3, '0').toUpperCase(),
      gridX - 4,
      ry + 8.8
    );

    ctx.textAlign = 'center';
    for (let col = 0; col < 16; col++) {
      const addr = baseAddr + col;
      const val = ram[addr];
      const cx = gridX + col * cellW;

      const isPC = addr === pc;
      const isSP = addr === sp;
      const isLast = addr === lastAddr;
      const flash = ramFlashMap.get(addr);
      const flashAge = flash ? now - flash.time : 9999;
      const isFlashing = flashAge < 850;
      const flashAmt = isFlashing ? 1 - flashAge / 850 : 0;

      drawRoundedRect(ctx, cx + 1, ry + 0.7, cellW - 2, cellH - 1.5, 2);
      if (isPC) {
        ctx.fillStyle = 'rgba(234, 179, 8, 0.36)';
        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = 1.1;
      } else if (isSP) {
        ctx.fillStyle = 'rgba(168, 85, 247, 0.38)';
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 1.2;
      } else if (isFlashing && flash) {
        ctx.fillStyle =
          flash.type === 'WRITE'
            ? `rgba(168, 85, 247, ${0.28 + flashAmt * 0.55})`
            : `rgba(34, 211, 238, ${0.25 + flashAmt * 0.55})`;
        ctx.strokeStyle = flash.type === 'WRITE' ? '#c084fc' : '#22d3ee';
        ctx.lineWidth = 1.1;
      } else if (isLast) {
        ctx.fillStyle = 'rgba(34, 211, 238, 0.2)';
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 0.9;
      } else if (isStackRow) {
        ctx.fillStyle = val !== 0 ? 'rgba(168, 85, 247, 0.18)' : 'rgba(88, 28, 135, 0.12)';
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.28)';
        ctx.lineWidth = 0.55;
      } else if (val !== 0) {
        ctx.fillStyle = '#151e2c';
        ctx.strokeStyle = '#263447';
        ctx.lineWidth = 0.6;
      } else {
        ctx.fillStyle = '#0b1017';
        ctx.strokeStyle = '#161e29';
        ctx.lineWidth = 0.5;
      }
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 7px ui-monospace, monospace';
      ctx.fillStyle = isPC
        ? '#fef08a'
        : isSP
        ? '#f5d0fe'
        : isFlashing || isLast
        ? '#ffffff'
        : val !== 0
        ? '#e2e8f0'
        : isStackRow
        ? '#6b4c8c'
        : '#3b4758';
      ctx.fillText(
        val.toString(16).padStart(2, '0').toUpperCase(),
        cx + cellW / 2,
        ry + 8.7
      );
    }
  }
  ctx.textAlign = 'left';
}

/**
 * Aktif Mini GPU (16x16 VRAM Display • 0x0100 - 0x01FF)
 * Semantic Zoom: Yaklaşıldığında (scale >= 1.45) her pikselin içinde adres ve renk kodu görünür.
 */
function drawMiniGPUDisplay(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot,
  scale: number
) {
  const vram = snapshot.vram;
  const lastAddr = snapshot.vramLastWrittenAddress;

  // Sol: 16x16 Piksel Ekran Çerçevesi
  const screenX = b.x + 16;
  const screenY = b.y + 42;
  const screenSize = 184;
  const cell = screenSize / 16;

  drawRoundedRect(ctx, screenX - 3, screenY - 3, screenSize + 6, screenSize + 6, 5);
  ctx.fillStyle = '#05080d';
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const detailAlpha = smoothstep(1.38, 1.85, scale);

  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 16; col++) {
      const idx = row * 16 + col;
      const addr = 0x0400 + idx;
      const val = vram[idx];
      const px = screenX + col * cell;
      const py = screenY + row * cell;
      const isLast = addr === lastAddr;

      ctx.fillStyle = getVramColor(val);
      ctx.fillRect(px + 0.5, py + 0.5, cell - 1, cell - 1);

      // Piksel sınır çizgisi
      ctx.strokeStyle = isLast
        ? '#ffffff'
        : val !== 0
        ? 'rgba(255,255,255,0.16)'
        : '#111824';
      ctx.lineWidth = isLast ? 1.1 : 0.45;
      ctx.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);

      // Semantic Zoom: yaklaşıldığında piksel adresi ve renk kodu
      if (detailAlpha > 0.05) {
        ctx.save();
        ctx.globalAlpha = detailAlpha;
        const addrShort = addr.toString(16).toUpperCase(); // 100..1FF
        ctx.font = '600 3.3px ui-monospace, monospace';
        ctx.fillStyle = val === 0x05 || val === 0x01 || val === 0x03 ? '#090d13' : '#94a3b8';
        ctx.fillText(addrShort, px + 1.2, py + 4.3);

        ctx.font = '700 3.6px ui-monospace, monospace';
        ctx.fillStyle = val === 0x05 || val === 0x01 || val === 0x03 ? '#090d13' : '#cbd5e1';
        ctx.fillText(val.toString(16).toUpperCase(), px + cell - 3.6, py + cell - 1.4);
        ctx.restore();
      }
    }
  }

  // Sağ: GPU Telemetri ve Renk Paleti
  const infoX = screenX + screenSize + 18;
  const infoW = b.x + b.w - infoX - 14;

  drawRoundedRect(ctx, infoX, screenY, infoW, 74, 6);
  ctx.fillStyle = '#0c1118';
  ctx.fill();
  ctx.strokeStyle = '#243040';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = '700 9.5px ui-monospace, monospace';
  ctx.fillStyle = '#22d3ee';
  ctx.fillText('16×16 FRAMEBUFFER', infoX + 10, screenY + 18);

  ctx.font = '600 9.5px ui-monospace, monospace';
  ctx.fillStyle = '#9ca3af';
  ctx.fillText(
    `LAST WR: ${lastAddr !== null ? hex4(lastAddr) : '—'}`,
    infoX + 10,
    screenY + 38
  );
  ctx.fillText(`WRITES: ${snapshot.vramWriteCount}`, infoX + 10, screenY + 56);

  // Renk Paleti Lejantı (0x00 - 0x05)
  drawRoundedRect(ctx, infoX, screenY + 84, infoW, 100, 6);
  ctx.fillStyle = '#0c1118';
  ctx.fill();
  ctx.strokeStyle = '#243040';
  ctx.stroke();

  ctx.font = '700 9px ui-monospace, monospace';
  ctx.fillStyle = '#8b949e';
  ctx.fillText('COLOR PALETTE (8-BIT)', infoX + 10, screenY + 100);

  for (let c = 0; c <= 5; c++) {
    const col = c % 2;
    const row = Math.floor(c / 2);
    const lx = infoX + 10 + col * 114;
    const ly = screenY + 114 + row * 22;
    const entry = VRAM_PALETTE[c];

    ctx.fillStyle = entry.hex;
    ctx.fillRect(lx, ly, 11, 11);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(lx, ly, 11, 11);

    ctx.font = '600 8.5px ui-monospace, monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`0x0${c} ${entry.name}`, lx + 16, ly + 9);
  }
}

/**
 * Aktif MMIO & Hardware Timer Controller (0x0500 Key, 0x0501 Ready, 0x0502 PRNG, 0x0503 Timer)
 */
function drawIOControllerContent(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const io = snapshot.io;
  const irq = snapshot.irq;
  const dma = snapshot.dma;
  const now = Date.now();
  const irqLit =
    (irq.interruptFlags & irq.interruptEnable) !== 0 ||
    now - irq.lastIrqTime < 750;
  const dmaLit = now - dma.lastActivityTime < 750;

  // Sağ Üst: Canlı IRQ (Kehribar/Kırmızı) ve DMA (Cyan) Durum LED'leri
  const drawMiniLed = (
    x: number,
    y: number,
    label: string,
    lit: boolean,
    color: string
  ) => {
    drawRoundedRect(ctx, x, y, 48, 17, 4);
    ctx.fillStyle = lit ? `${color}28` : '#0b1017';
    ctx.fill();
    ctx.strokeStyle = lit ? color : '#263244';
    ctx.lineWidth = lit ? 1.2 : 0.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x + 9, y + 8.5, 3, 0, Math.PI * 2);
    if (lit) {
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
    } else {
      ctx.fillStyle = '#334155';
      ctx.shadowBlur = 0;
    }
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.font = '700 8px ui-monospace, monospace';
    ctx.fillStyle = lit ? '#ffffff' : '#64748b';
    ctx.fillText(label, x + 17, y + 11.4);
  };

  const ctxRecent =
    snapshot.scheduler.enabled &&
    now - snapshot.scheduler.lastSwitchTime < 750;
  drawMiniLed(
    b.x + b.w - 114,
    b.y + 11,
    ctxRecent ? 'CTX' : 'IRQ',
    irqLit || ctxRecent,
    ctxRecent ? '#a855f7' : '#ef4444'
  );
  drawMiniLed(b.x + b.w - 60, b.y + 11, 'DMA', dmaLit, '#22d3ee');

  const startY = b.y + 46;

  // 1. Klavye Portu (0x0500)
  drawRoundedRect(ctx, b.x + 12, startY, 118, 90, 6);
  ctx.fillStyle = io.inputReady ? 'rgba(16, 185, 129, 0.14)' : '#0c1118';
  ctx.fill();
  ctx.strokeStyle = io.inputReady ? '#10b981' : '#263244';
  ctx.lineWidth = io.inputReady ? 1.5 : 1;
  ctx.stroke();

  ctx.font = '700 8.5px ui-monospace, monospace';
  ctx.fillStyle = '#8b949e';
  ctx.fillText('0x0500 • KEY', b.x + 20, startY + 17);

  ctx.font = '700 13.5px ui-monospace, monospace';
  ctx.fillStyle = io.inputReady ? '#34d399' : '#22d3ee';
  ctx.fillText(`${hex2(io.lastKeyCode)} '${io.lastKeyLabel}'`, b.x + 20, startY + 47);

  ctx.font = '400 8px ui-monospace, monospace';
  ctx.fillStyle = '#6e7681';
  ctx.fillText('W/A/S/D, Arrows', b.x + 20, startY + 73);

  // 2. Input Ready Bayrağı (0x0501)
  drawRoundedRect(ctx, b.x + 138, startY, 102, 90, 6);
  ctx.fillStyle = '#0c1118';
  ctx.fill();
  ctx.strokeStyle = io.inputReady ? '#eab308' : '#263244';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.font = '700 8.5px ui-monospace, monospace';
  ctx.fillStyle = '#8b949e';
  ctx.fillText('0x0501 • RDY', b.x + 146, startY + 17);

  ctx.beginPath();
  ctx.arc(b.x + 155, startY + 44, 5, 0, Math.PI * 2);
  ctx.fillStyle = io.inputReady ? '#10b981' : '#334155';
  ctx.fill();

  ctx.font = '700 11.5px ui-monospace, monospace';
  ctx.fillStyle = io.inputReady ? '#34d399' : '#64748b';
  ctx.fillText(io.inputReady ? 'RDY: 1' : 'RDY: 0', b.x + 166, startY + 48);

  ctx.font = '400 8px ui-monospace, monospace';
  ctx.fillStyle = '#6e7681';
  ctx.fillText('Auto-clear', b.x + 146, startY + 73);

  // 3. PRNG Portu (0x0502)
  drawRoundedRect(ctx, b.x + 248, startY, 100, 90, 6);
  ctx.fillStyle = '#0c1118';
  ctx.fill();
  ctx.strokeStyle = '#263244';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = '700 8.5px ui-monospace, monospace';
  ctx.fillStyle = '#8b949e';
  ctx.fillText('0x0502 • PRNG', b.x + 256, startY + 17);

  ctx.font = '700 14.5px ui-monospace, monospace';
  ctx.fillStyle = '#f59e0b';
  ctx.fillText(hex2(io.lastRandom), b.x + 256, startY + 48);

  ctx.font = '400 8px ui-monospace, monospace';
  ctx.fillStyle = '#6e7681';
  ctx.fillText('Xorshift Byte', b.x + 256, startY + 73);

  // 4. Hardware Timer Portu (0x0503 - Canlı Artan Sayaç)
  drawRoundedRect(ctx, b.x + 356, startY, 102, 90, 6);
  ctx.fillStyle = '#0c1118';
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.font = '700 8.5px ui-monospace, monospace';
  ctx.fillStyle = '#22d3ee';
  ctx.fillText('0x0503 • TMR', b.x + 364, startY + 17);

  ctx.font = '700 14.5px ui-monospace, monospace';
  ctx.fillStyle = '#67e8f9';
  ctx.fillText(hex2(io.timerCounter), b.x + 364, startY + 46);

  // Mini ilerleme çubuğu (0x00 - 0xFF)
  const barW = 84;
  drawRoundedRect(ctx, b.x + 364, startY + 58, barW, 6, 3);
  ctx.fillStyle = '#16202e';
  ctx.fill();
  const fillW = Math.max(3, (io.timerCounter / 255) * barW);
  drawRoundedRect(ctx, b.x + 364, startY + 58, fillW, 6, 3);
  ctx.fillStyle = '#22d3ee';
  ctx.fill();

  ctx.font = '400 8px ui-monospace, monospace';
  ctx.fillStyle = '#6e7681';
  ctx.fillText(`DEC: ${io.timerCounter}`, b.x + 364, startY + 78);
}

/**
 * Kalıcı Mini Disk / Storage Controller (0x0600 - 0x07FF, localStorage destekli) + R/W Aktivite LED'i
 */
function drawDiskStorageContent(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const disk = snapshot.disk;
  const recentActive = Date.now() - disk.lastActivityTime < 900;

  // R/W Aktivite LED Rozeti (Sağ üst)
  const ledX = b.x + b.w - 64;
  const ledY = b.y + 13;
  drawRoundedRect(ctx, ledX, ledY, 52, 18, 4);
  ctx.fillStyle = recentActive
    ? disk.lastOp === 'WRITE'
      ? 'rgba(245, 158, 11, 0.22)'
      : 'rgba(16, 185, 129, 0.22)'
    : '#0b1017';
  ctx.fill();
  ctx.strokeStyle = recentActive
    ? disk.lastOp === 'WRITE'
      ? '#f59e0b'
      : '#10b981'
    : '#263244';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(ledX + 10, ledY + 9, 3.5, 0, Math.PI * 2);
  if (recentActive) {
    const col = disk.lastOp === 'WRITE' ? '#f59e0b' : '#10b981';
    ctx.fillStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = 8;
  } else {
    ctx.fillStyle = '#334155';
  }
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.font = '700 8px ui-monospace, monospace';
  ctx.fillStyle = recentActive ? '#f8fafc' : '#64748b';
  ctx.fillText(recentActive ? disk.lastOp : 'R/W', ledX + 18, ledY + 12);

  // 1. Yatay Doluluk Çubuğu (Progress Bar: OS Cyan + User Amber)
  const barX = b.x + 12;
  const barY = b.y + 41;
  const barW = b.w - 24;
  const barH = 9;

  drawRoundedRect(ctx, barX, barY, barW, barH, 3);
  ctx.fillStyle = '#0b1017';
  ctx.fill();
  ctx.strokeStyle = '#263244';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  const osW = (disk.osBytes / Math.max(1, disk.totalBytes)) * (barW - 2);
  const usrW = (disk.userBytes / Math.max(1, disk.totalBytes)) * (barW - 2);
  if (osW > 0.5) {
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(barX + 1, barY + 1, osW, barH - 2);
  }
  if (usrW > 0.5) {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(barX + 1 + osW, barY + 1, usrW, barH - 2);
  }

  // Yüzdelik ve byte etiketi + renk lejantı
  ctx.font = '700 8px ui-monospace, monospace';
  ctx.fillStyle = '#e6edf3';
  ctx.fillText(
    `USED: ${disk.usedBytes} / ${disk.totalBytes} B (${disk.usagePercent}%)`,
    barX,
    barY + 19
  );

  ctx.textAlign = 'right';
  ctx.font = '700 7.2px ui-monospace, monospace';
  ctx.fillStyle = '#22d3ee';
  ctx.fillText('■ OS', b.x + b.w - 44, barY + 19);
  ctx.fillStyle = '#f59e0b';
  ctx.fillText('■ USR', b.x + b.w - 12, barY + 19);
  ctx.textAlign = 'left';

  // 2. 64-Sektör Renkli Blok Haritası (32 sütun x 2 satır, her hücre 64 byte = 4 KB)
  const secY = b.y + 64;
  const cols = 32;
  const cellW = (barW - (cols - 1) * 1.4) / cols;
  const cellH = 10;
  const bytesPerSector = Math.max(1, Math.floor(disk.totalBytes / 64));

  for (let s = 0; s < 64; s++) {
    const col = s % cols;
    const row = Math.floor(s / cols);
    const sx = barX + col * (cellW + 1.4);
    const sy = secY + row * (cellH + 2);

    const byteStart = s * bytesPerSector;
    let hasOs = false;
    let hasUsr = false;
    let isLastHit = false;
    for (let k = 0; k < bytesPerSector; k++) {
      const idx = byteStart + k;
      if (idx >= disk.totalBytes) break;
      const kind = disk.cellKinds[idx];
      if (kind === 1) hasOs = true;
      if (kind === 2) hasUsr = true;
      if (disk.lastAccessedAddress === 0x1000 + idx) {
        isLastHit = true;
      }
    }

    ctx.fillStyle = hasUsr
      ? 'rgba(245, 158, 11, 0.85)'
      : hasOs
      ? 'rgba(34, 211, 238, 0.72)'
      : '#161f2d';
    ctx.fillRect(sx, sy, cellW, cellH);

    if (isLastHit) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(sx - 0.5, sy - 0.5, cellW + 1, cellH + 1);
    }
  }

  // 3. Alt durum bilgisi
  ctx.font = '600 8px ui-monospace, monospace';
  ctx.fillStyle = disk.osImageValid ? '#34d399' : '#fde047';
  ctx.fillText(
    disk.osImageValid ? '● MICRO-OS VALID' : '● NO OS IMAGE',
    barX,
    b.y + 101
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8b949e';
  ctx.fillText(`RD:${disk.readCount} WR:${disk.writeCount}`, b.x + b.w - 12, b.y + 101);
  ctx.textAlign = 'left';
}

/**
 * Mini Sound Chip / Piezo Buzzer (0x0504 Freq, 0x0505 Trigger/Dur)
 * Hoparlör ikonu + canlı ses dalgası halkaları + aktivite LED'i.
 */
function drawAudioBuzzerContent(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot,
  now: number
) {
  const audio = snapshot.audio;
  const active = audio.isPlaying && !audio.muted;

  // Sağ üst Aktivite / Mute LED Rozeti
  const ledX = b.x + b.w - 78;
  const ledY = b.y + 12;
  drawRoundedRect(ctx, ledX, ledY, 66, 18, 4);
  ctx.fillStyle = audio.muted
    ? 'rgba(239, 68, 68, 0.16)'
    : active
    ? 'rgba(34, 211, 238, 0.22)'
    : '#0b1017';
  ctx.fill();
  ctx.strokeStyle = audio.muted ? '#ef4444' : active ? '#22d3ee' : '#263244';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(ledX + 10, ledY + 9, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = audio.muted ? '#ef4444' : active ? '#22d3ee' : '#334155';
  ctx.fill();

  ctx.font = '700 8px ui-monospace, monospace';
  ctx.fillStyle = audio.muted ? '#fca5a5' : active ? '#67e8f9' : '#64748b';
  ctx.fillText(audio.muted ? 'MUTED' : active ? 'BEEP!' : 'IDLE', ledX + 18, ledY + 12);

  // Sol: Piezo Hoparlör İkonu + Canlı Ses Dalgaları (298px kompakt kutu)
  const spkX = b.x + 12;
  const spkY = b.y + 44;
  drawRoundedRect(ctx, spkX, spkY, 92, 62, 6);
  ctx.fillStyle = '#0b1017';
  ctx.fill();
  ctx.strokeStyle = active ? '#22d3ee' : '#243040';
  ctx.lineWidth = active ? 1.4 : 1;
  ctx.stroke();

  // Hoparlör gövdesi
  ctx.fillStyle = active ? '#22d3ee' : '#64748b';
  ctx.fillRect(spkX + 12, spkY + 23, 9, 16);
  ctx.beginPath();
  ctx.moveTo(spkX + 21, spkY + 23);
  ctx.lineTo(spkX + 36, spkY + 13);
  ctx.lineTo(spkX + 36, spkY + 49);
  ctx.lineTo(spkX + 21, spkY + 39);
  ctx.closePath();
  ctx.fill();

  // Ses dalgası yayları
  for (let w = 1; w <= 3; w++) {
    const r = 7 + w * 7 + (active ? ((now / 45) % 5) : 0);
    ctx.beginPath();
    ctx.arc(spkX + 38, spkY + 31, r, -0.55, 0.55);
    ctx.strokeStyle = audio.muted
      ? 'rgba(239, 68, 68, 0.22)'
      : active
      ? '#22d3ee'
      : 'rgba(100, 116, 139, 0.28)';
    ctx.lineWidth = active ? 1.8 : 1.1;
    ctx.stroke();
  }

  // Sağ: Frekans (0x0504) & Süre (0x0505)
  const infoX = spkX + 102;
  const infoW = b.w - 126;
  drawRoundedRect(ctx, infoX, spkY, infoW, 62, 6);
  ctx.fillStyle = '#0c1118';
  ctx.fill();
  ctx.strokeStyle = '#243040';
  ctx.stroke();

  ctx.font = '700 13px ui-monospace, monospace';
  ctx.fillStyle = active ? '#67e8f9' : '#eab308';
  ctx.fillText(
    audio.frequencyHz > 0 ? `${audio.frequencyHz} Hz` : '0 Hz (OFF)',
    infoX + 10,
    spkY + 23
  );

  ctx.font = '700 11px ui-monospace, monospace';
  ctx.fillStyle = '#34d399';
  ctx.fillText(`DUR: ${audio.durationMs} ms`, infoX + 10, spkY + 42);

  ctx.font = '600 8px ui-monospace, monospace';
  ctx.fillStyle = '#6e7681';
  ctx.fillText(
    `F:${hex2(audio.frequencyByte)} • T:${hex2(audio.durationByte)} • #${audio.playCount}`,
    infoX + 10,
    spkY + 56
  );
}

const SEVEN_SEG_MAP: Record<string, number[]> = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
  A: [1, 1, 1, 0, 1, 1, 1],
  B: [0, 0, 1, 1, 1, 1, 1],
  C: [1, 0, 0, 1, 1, 1, 0],
  D: [0, 1, 1, 1, 1, 0, 1],
  E: [1, 0, 0, 1, 1, 1, 1],
  F: [1, 0, 0, 0, 1, 1, 1],
};

function drawSevenSegDigit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  char: string
) {
  const segs = SEVEN_SEG_MAP[char.toUpperCase()] ?? [0, 0, 0, 0, 0, 0, 0];
  const t = 3.2; // segment kalınlığı
  const midY = y + h / 2;

  const rects: Array<[number, number, number, number]> = [
    [x + t, y, w - t * 2, t],                       // a (top)
    [x + w - t, y + t, t, h / 2 - t * 1.3],         // b (top-right)
    [x + w - t, midY + t * 0.3, t, h / 2 - t * 1.3],// c (bottom-right)
    [x + t, y + h - t, w - t * 2, t],               // d (bottom)
    [x, midY + t * 0.3, t, h / 2 - t * 1.3],        // e (bottom-left)
    [x, y + t, t, h / 2 - t * 1.3],                 // f (top-left)
    [x + t, midY - t / 2, w - t * 2, t],            // g (middle)
  ];

  rects.forEach(([rx, ry, rw, rh], idx) => {
    const on = segs[idx] === 1;
    ctx.save();
    if (on) {
      ctx.fillStyle = '#f97316';
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 7;
    } else {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.1)';
    }
    ctx.fillRect(rx, ry, rw, rh);
    ctx.restore();
  });
}

/**
 * 2 Haneli 7-Segment LED Skor (0x0506-0x0507) + Retro Yeşil 16x2 Karakter LCD (0x0800-0x081F)
 */
function drawSevenSegAndLCDContent(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const disp = snapshot.display;
  const recentActive = Date.now() - disp.lastActivityTime < 750;

  // Sağ üst Aktivite LED Rozeti
  const ledX = b.x + b.w - 66;
  const ledY = b.y + 12;
  drawRoundedRect(ctx, ledX, ledY, 54, 17, 4);
  ctx.fillStyle = recentActive ? 'rgba(16, 185, 129, 0.22)' : '#0b1017';
  ctx.fill();
  ctx.strokeStyle = recentActive ? '#10b981' : '#263244';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(ledX + 9, ledY + 8.5, 3, 0, Math.PI * 2);
  ctx.fillStyle = recentActive ? '#10b981' : '#334155';
  ctx.fill();
  ctx.font = '700 7.5px ui-monospace, monospace';
  ctx.fillStyle = recentActive ? '#34d399' : '#64748b';
  ctx.fillText(recentActive ? 'SYNC' : 'IDLE', ledX + 17, ledY + 11.2);

  const rowY = b.y + 42;

  // Sol: 2 Haneli 7-Segment LED Kutusu
  drawRoundedRect(ctx, b.x + 14, rowY, 108, 58, 6);
  ctx.fillStyle = '#090707';
  ctx.fill();
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const text2 = disp.sevenSegText;
  drawSevenSegDigit(ctx, b.x + 27, rowY + 10, 26, 36, text2[0] ?? '0');
  drawSevenSegDigit(ctx, b.x + 63, rowY + 10, 26, 36, text2[1] ?? '0');

  ctx.font = '700 7.5px ui-monospace, monospace';
  ctx.fillStyle = '#fb923c';
  ctx.fillText(
    disp.sevenSegMode === 1 ? 'HEX' : 'DEC',
    b.x + 96,
    rowY + 51
  );

  // Sağ: Retro Yeşil Arka Aydınlatmalı 16x2 Karakter LCD Ekranı
  const lcdX = b.x + 134;
  const lcdW = b.w - 148;
  drawRoundedRect(ctx, lcdX, rowY, lcdW, 58, 6);
  ctx.fillStyle = '#0b1f14'; // Retro LCD yeşil arka aydınlatma
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // LCD İç Cam Çerçevesi
  drawRoundedRect(ctx, lcdX + 6, rowY + 6, lcdW - 12, 46, 3);
  ctx.fillStyle = '#11301e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.28)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.font = '700 13.5px ui-monospace, SFMono-Regular, Consolas, monospace';
  ctx.fillStyle = '#6ee7b7';
  ctx.shadowColor = 'rgba(52, 211, 153, 0.45)';
  ctx.shadowBlur = 4;
  ctx.fillText(disp.lcdLine1, lcdX + 16, rowY + 25);
  ctx.fillText(disp.lcdLine2, lcdX + 16, rowY + 44);
  ctx.shadowBlur = 0;
}

/**
 * Direct-Mapped L1 Cache Bloğu: HIT (Yeşil LED), MISS (Kehribar LED) ve Canlı HIT Oranı (%)
 */
function drawL1CacheContent(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const cache = snapshot.cache;
  const recent = Date.now() - cache.lastEventTime < 750;
  const isHit = cache.enabled && recent && cache.lastOutcome === 'HIT';
  const isMiss = cache.enabled && recent && cache.lastOutcome === 'MISS';

  // Sağ Üst: HIT (Yeşil) & MISS (Kehribar) LED'leri
  const drawCacheLed = (x: number, y: number, label: string, lit: boolean, color: string) => {
    drawRoundedRect(ctx, x, y, 44, 16, 3.5);
    ctx.fillStyle = lit ? `${color}28` : '#0b1017';
    ctx.fill();
    ctx.strokeStyle = lit ? color : '#263244';
    ctx.lineWidth = lit ? 1.2 : 0.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x + 8, y + 8, 2.8, 0, Math.PI * 2);
    if (lit) {
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 7;
    } else {
      ctx.fillStyle = '#334155';
    }
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.font = '700 7.5px ui-monospace, monospace';
    ctx.fillStyle = lit ? '#ffffff' : '#64748b';
    ctx.fillText(label, x + 15, y + 10.8);
  };

  drawCacheLed(b.x + b.w - 102, b.y + 10, 'HIT', isHit, '#10b981');
  drawCacheLed(b.x + b.w - 53, b.y + 10, 'MISS', isMiss, '#f59e0b');

  // Alt Satır: 32 Satır Doluluk Mini Barları + Canlı HIT % Oranı
  const barY = b.y + 44;
  for (let i = 0; i < 32; i++) {
    const entry = cache.entries[i];
    const cx = b.x + 12 + i * 4.7;
    const isLastLine = cache.lastLineIndex === i && recent;
    ctx.fillStyle = !cache.enabled
      ? '#1e293b'
      : isLastLine
      ? isHit
        ? '#10b981'
        : '#f59e0b'
      : entry.valid
      ? 'rgba(34, 211, 238, 0.58)'
      : '#0c1118';
    ctx.fillRect(cx, barY, 3.6, 17);
  }

  // Sağda Canlı HIT Oranı
  ctx.font = '700 11px ui-monospace, monospace';
  ctx.textAlign = 'right';
  if (!cache.enabled) {
    ctx.fillStyle = '#f87171';
    ctx.fillText('BYPASS (OFF)', b.x + b.w - 12, barY + 13);
  } else {
    ctx.fillStyle = cache.hitRate >= 50 ? '#34d399' : '#fde047';
    ctx.fillText(`HIT: ${cache.hitRate.toFixed(0)}%`, b.x + b.w - 12, barY + 13);
  }
  ctx.textAlign = 'left';
}

/**
 * BIOS / ROM — L1 Makro (%100 ve altı): Blok adı, READ-ONLY kilidi ve aktif LED
 */
function drawBiosRomMacroL1(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const inRom = snapshot.cpu.PC >= 0x0900 && snapshot.cpu.PC <= 0x09ff;
  const recentViolation =
    snapshot.rom.writeViolationCount > 0 &&
    Date.now() - snapshot.rom.lastActivityTime < 900;

  // Sağ üst READ-ONLY Kilidi & Aktif LED Rozeti
  const bx = b.x + b.w - 66;
  const by = b.y + 9;
  drawRoundedRect(ctx, bx, by, 56, 16, 3.5);
  ctx.fillStyle = recentViolation
    ? 'rgba(239, 68, 68, 0.22)'
    : inRom
    ? 'rgba(168, 85, 247, 0.25)'
    : '#0b1017';
  ctx.fill();
  ctx.strokeStyle = recentViolation ? '#ef4444' : inRom ? '#c084fc' : '#263244';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Mini Aktivite LED'i
  ctx.beginPath();
  ctx.arc(bx + 8, by + 8, 2.7, 0, Math.PI * 2);
  if (recentViolation) {
    ctx.fillStyle = '#ef4444';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 6;
  } else if (inRom) {
    ctx.fillStyle = '#10b981';
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 7;
  } else {
    ctx.fillStyle = '#a855f7';
  }
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.font = '700 7px ui-monospace, monospace';
  ctx.fillStyle = recentViolation ? '#fca5a5' : inRom ? '#6ee7b7' : '#c084fc';
  ctx.fillText(recentViolation ? 'RO ERR' : inRom ? 'BOOT!' : 'READ-ONLY', bx + 13, by + 10.6);

  ctx.font = '600 8.5px ui-monospace, monospace';
  ctx.fillStyle = inRom ? '#fde047' : '#9ca3af';
  ctx.fillText(
    inRom
      ? `● EXEC @ ${hex4(snapshot.cpu.PC)}`
      : snapshot.biosBootEnabled
      ? '● BIOS BOOT ARMED'
      : '● FAST RAM BOOT',
    b.x + 12,
    b.y + 54
  );

  ctx.font = '400 7px ui-monospace, monospace';
  ctx.fillStyle = '#64748b';
  ctx.fillText('Zoom >100% Grid • >220% Disasm', b.x + 12, b.y + 66);
}

/**
 * BIOS / ROM — L2 Bileşen (%100 - %220):
 * 256B Kompakt Hex Izgarası (32x8) + Aktif PC Parlaması + Alt Bölüm Etiketleri
 */
function drawBiosRomGridL2(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const romData = snapshot.rom.data;
  const pc = snapshot.cpu.PC;
  const inRom = pc >= 0x0900 && pc <= 0x09ff;

  // Kompakt Üst Başlık
  ctx.font = '700 7.5px ui-monospace, monospace';
  ctx.fillStyle = '#e9d5ff';
  ctx.fillText('BIOS / ROM • 256B HEX GRID (0x0900–0x09FF)', b.x + 7, b.y + 10);

  if (inRom) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fde047';
    ctx.fillText(`PC:${hex4(pc)}`, b.x + b.w - 7, b.y + 10);
    ctx.textAlign = 'left';
  }

  // 256 Byte -> 32 sütun x 8 satır kompakt ızgara
  const gx = b.x + 7;
  const gy = b.y + 14;
  const cols = 32;
  const cellW = (b.w - 14 - (cols - 1) * 0.7) / cols;
  const cellH = 4.5;

  for (let i = 0; i < 256; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = gx + col * (cellW + 0.7);
    const cy = gy + row * (cellH + 0.8);
    const addr = 0x0900 + i;
    const val = romData[i];
    const isPc = addr === pc;
    const isLast = addr === snapshot.rom.lastAccessedAddress;
    const isStr = i >= 0x90 && i <= 0xaf;

    if (isPc) {
      ctx.fillStyle = '#fde047';
      ctx.shadowColor = '#34d399';
      ctx.shadowBlur = 6;
    } else if (isLast && inRom) {
      ctx.fillStyle = '#34d399';
    } else if (isStr && val !== 0) {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.55)';
    } else if (val !== 0) {
      ctx.fillStyle = 'rgba(168, 85, 247, 0.55)';
    } else {
      ctx.fillStyle = '#0e1520';
    }
    ctx.fillRect(cx, cy, cellW, cellH);
    ctx.shadowBlur = 0;

    // Hücre içinde mikro hex (zoom ~150-210% arası okunaklı)
    if (val !== 0 || isPc) {
      ctx.font = '700 3px ui-monospace, monospace';
      ctx.fillStyle = isPc ? '#090d13' : '#e2e8f0';
      ctx.textAlign = 'center';
      ctx.fillText(
        val.toString(16).padStart(2, '0').toUpperCase(),
        cx + cellW / 2,
        cy + 3.4
      );
    }
  }
  ctx.textAlign = 'left';

  // Alt Bölüm Etiketleri: POST Check | LCD Init | Disk->RAM | JMP 0x0000
  const sections: Array<{ label: string; start: number; end: number; color: string }> = [
    { label: 'POST Check', start: 0x0900, end: 0x090d, color: '#c084fc' },
    { label: 'LCD Init', start: 0x090e, end: 0x0933, color: '#34d399' },
    { label: 'Disk→RAM', start: 0x0934, end: 0x0951, color: '#22d3ee' },
    { label: 'JMP 0x0000', start: 0x0952, end: 0x096b, color: '#fde047' },
  ];

  const pillY = b.y + 59;
  const pillW = (b.w - 14 - 9) / 4;
  sections.forEach((sec, idx) => {
    const px = b.x + 7 + idx * (pillW + 3);
    const active = inRom && pc >= sec.start && pc <= sec.end;

    drawRoundedRect(ctx, px, pillY, pillW, 11, 2.5);
    ctx.fillStyle = active ? `${sec.color}30` : '#0c1118';
    ctx.fill();
    ctx.strokeStyle = active ? sec.color : '#243040';
    ctx.lineWidth = active ? 0.9 : 0.5;
    ctx.stroke();

    ctx.font = '700 4.6px ui-monospace, monospace';
    ctx.fillStyle = active ? '#ffffff' : sec.color;
    ctx.textAlign = 'center';
    ctx.fillText(sec.label, px + pillW / 2, pillY + 7.2);
  });
  ctx.textAlign = 'left';
}

/**
 * BIOS / ROM — L3 Mikro / Disassembly (%220 ve üzeri):
 * Gerçek BIOS Bootloader Assembly/Makine Kodu satırları + ROM_WRITE_PROTECT kilidi
 */
function drawBiosRomDisasmL3(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const romData = snapshot.rom.data;
  const pc = snapshot.cpu.PC;
  const inRom = pc >= 0x0900 && pc <= 0x09ff;
  const violations = snapshot.rom.writeViolationCount;

  // Üst Başlık + ROM_WRITE_PROTECT Güvenlik Kilidi
  ctx.font = '700 6px ui-monospace, monospace';
  ctx.fillStyle = '#e9d5ff';
  ctx.fillText('BIOS BOOTLOADER DISASM (0x0900)', b.x + 6, b.y + 8.5);

  // ROM_WRITE_PROTECT Kilit Rozeti (Sağ Üst)
  const lockW = 60;
  const lockX = b.x + b.w - lockW - 5;
  const lockY = b.y + 2.5;
  drawRoundedRect(ctx, lockX, lockY, lockW, 8.5, 2);
  ctx.fillStyle = violations > 0 ? 'rgba(239, 68, 68, 0.25)' : 'rgba(16, 185, 129, 0.16)';
  ctx.fill();
  ctx.strokeStyle = violations > 0 ? '#ef4444' : '#10b981';
  ctx.lineWidth = 0.6;
  ctx.stroke();

  // Mini Asma Kilit İkonu
  const kx = lockX + 4.5;
  const ky = lockY + 4.2;
  ctx.strokeStyle = violations > 0 ? '#fca5a5' : '#34d399';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(kx, ky - 0.5, 1.4, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = violations > 0 ? '#ef4444' : '#10b981';
  ctx.fillRect(kx - 1.8, ky - 0.3, 3.6, 2.7);

  ctx.font = '700 4.3px ui-monospace, monospace';
  ctx.fillStyle = violations > 0 ? '#fecaca' : '#6ee7b7';
  ctx.fillText(
    violations > 0 ? `RO_PROTECT (${violations})` : 'ROM_WRITE_PROTECT',
    lockX + 9,
    lockY + 5.8
  );

  // Gerçek BIOS Disassembly Satırları (2 sütun × 9 satır = 18 komut)
  const disasm = disassembleRange(
    (addr) => romData[(addr - 0x0900) & 0xff],
    0x0900,
    0x6c
  );

  const listY = b.y + 13;
  const colW = (b.w - 14) / 2;
  const rowH = 6.2;
  const maxPerCol = 9;
  const maxVisible = maxPerCol * 2;

  // PC ROM içindeyse ve 18. satırın altındaysa pencereyi aktif PC'ye kaydır
  let startIdx = 0;
  if (inRom) {
    const activeIdx = disasm.findIndex((ins) => ins.address === pc);
    if (activeIdx >= maxVisible) {
      startIdx = Math.min(
        Math.max(0, activeIdx - maxVisible + 4),
        Math.max(0, disasm.length - maxVisible)
      );
    }
  }

  for (let slot = 0; slot < Math.min(disasm.length - startIdx, maxVisible); slot++) {
    const ins = disasm[startIdx + slot];
    const col = Math.floor(slot / maxPerCol);
    const row = slot % maxPerCol;
    const ix = b.x + 5 + col * (colW + 4);
    const iy = listY + row * rowH;
    const isActive = inRom && ins.address === pc;

    if (isActive) {
      drawRoundedRect(ctx, ix - 1, iy - 0.6, colW + 1, rowH - 0.4, 1.5);
      ctx.fillStyle = 'rgba(234, 179, 8, 0.28)';
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }

    ctx.font = '700 4.2px ui-monospace, monospace';
    ctx.fillStyle = isActive ? '#fde047' : '#a78bfa';
    ctx.fillText(
      `${ins.address.toString(16).padStart(4, '0').toUpperCase()}:`,
      ix + 1,
      iy + 3.8
    );

    ctx.font = '600 4.2px ui-monospace, monospace';
    ctx.fillStyle = isActive ? '#ffffff' : '#cbd5e1';
    const text = ins.formatted.length > 17 ? `${ins.formatted.slice(0, 16)}…` : ins.formatted;
    ctx.fillText(text, ix + 15.5, iy + 3.8);
  }
}

/**
 * UART / Serial Port Modülü (0x0510 TX, 0x0511 RX, 0x0512 Status, 0x0513 Cmd)
 * TX (Cyan) ve RX (Yeşil) aktivite LED'leri + FIFO kuyruk göstergesi.
 */
function drawUartSerialContent(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const uart = snapshot.uart;
  const now = Date.now();
  const txLit = now - uart.lastTxTime < 550;
  const rxLit = now - uart.lastRxTime < 550 || uart.rxQueueLength > 0;

  const drawLed = (x: number, y: number, label: string, lit: boolean, color: string) => {
    drawRoundedRect(ctx, x, y, 74, 24, 4);
    ctx.fillStyle = lit ? `${color}24` : '#0c1118';
    ctx.fill();
    ctx.strokeStyle = lit ? color : '#243040';
    ctx.lineWidth = lit ? 1.3 : 0.9;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x + 10, y + 12, 3.2, 0, Math.PI * 2);
    if (lit) {
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
    } else {
      ctx.fillStyle = '#334155';
    }
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.font = '700 8.5px ui-monospace, monospace';
    ctx.fillStyle = lit ? '#ffffff' : '#8b949e';
    ctx.fillText(label, x + 19, y + 15);
  };

  const txChar =
    uart.lastTxByte >= 0x20 && uart.lastTxByte <= 0x7e
      ? `'${String.fromCharCode(uart.lastTxByte)}'`
      : hex2(uart.lastTxByte);
  const rxChar =
    uart.lastRxByte >= 0x20 && uart.lastRxByte <= 0x7e
      ? `'${String.fromCharCode(uart.lastRxByte)}'`
      : hex2(uart.lastRxByte);

  drawLed(b.x + 12, b.y + 44, `TX ${txChar}`, txLit, '#22d3ee');
  drawLed(b.x + 94, b.y + 44, `RX ${rxChar}`, rxLit, '#10b981');

  // Alt durum kutusu: FIFO & Status
  drawRoundedRect(ctx, b.x + 12, b.y + 76, b.w - 24, 30, 4);
  ctx.fillStyle = '#0b1017';
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.stroke();

  ctx.font = '600 8.5px ui-monospace, monospace';
  ctx.fillStyle = '#34d399';
  ctx.fillText(`FIFO: ${uart.rxQueueLength}B`, b.x + 20, b.y + 95);

  ctx.fillStyle = '#8b949e';
  ctx.textAlign = 'right';
  ctx.fillText(`ST:${hex2(uart.statusByte)}`, b.x + b.w - 20, b.y + 95);
  ctx.textAlign = 'left';
}

/**
 * SystemBus Girişinde MMU Güvenlik Kapısı (OK Yeşil / FAULT Kırmızı LED + Yetki Modu)
 */
function drawMmuGuardBadge(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const mmu = snapshot.mmu;
  const hasFault =
    mmu.faultCode !== 0 &&
    (Date.now() - mmu.lastFaultTime < 2500 || snapshot.cpu.halted);

  drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 5);
  ctx.fillStyle = hasFault
    ? 'rgba(239, 68, 68, 0.22)'
    : mmu.enabled
    ? '#0c1618'
    : '#11161f';
  ctx.fill();
  ctx.strokeStyle = hasFault
    ? '#ef4444'
    : mmu.enabled
    ? 'rgba(16, 185, 129, 0.55)'
    : '#2b3648';
  ctx.lineWidth = hasFault ? 1.5 : 1;
  ctx.stroke();

  // MMU Durum LED'i
  ctx.beginPath();
  ctx.arc(b.x + 11, b.y + b.h / 2, 3.5, 0, Math.PI * 2);
  if (hasFault) {
    ctx.fillStyle = '#ef4444';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 9;
  } else if (mmu.enabled) {
    ctx.fillStyle = '#10b981';
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 6;
  } else {
    ctx.fillStyle = '#475569';
  }
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.font = '700 8.5px ui-monospace, monospace';
  ctx.fillStyle = hasFault ? '#fecaca' : mmu.enabled ? '#6ee7b7' : '#8b949e';
  const label = hasFault
    ? 'MMU: SEGFAULT!'
    : mmu.enabled
    ? `MMU: OK (${mmu.privilegeMode === 'USER' ? 'USR' : 'KRN'})`
    : 'MMU: OFF';
  ctx.fillText(label, b.x + 20, b.y + 16);
}

/**
 * CPU İçi 3 Aşamalı Komut Hattı (Pipeline) Şeridi: [F: 0x0004] -> [D: 0x0002] -> [E: 0x0000] + FLUSH!
 */
function drawPipelineStripContent(
  ctx: CanvasRenderingContext2D,
  b: BoardRect,
  snapshot: EmulatorSnapshot
) {
  const pipe = snapshot.cpu.pipeline;
  const recentFlush =
    pipe.flushedJustNow ||
    (pipe.lastFlushTime > 0 && Date.now() - pipe.lastFlushTime < 900);

  // Sol Etiket: PIPE ON/OFF + IPC
  ctx.font = '700 8px ui-monospace, monospace';
  ctx.fillStyle = pipe.enabled ? '#22d3ee' : '#8b949e';
  ctx.fillText(
    pipe.enabled ? `PIPE ON • IPC ${pipe.ipc.toFixed(2)}` : `CLASSIC • IPC ${pipe.ipc.toFixed(2)}`,
    b.x + 8,
    b.y + 13.5
  );

  // 3 Aşama Kutusu: [F: amber] -> [D: cyan] -> [E: yeşil]
  const slots = [
    { tag: 'F', slot: pipe.fetchSlot, col: '#f59e0b' },
    { tag: 'D', slot: pipe.decodeSlot, col: '#22d3ee' },
    { tag: 'E', slot: pipe.executeSlot, col: '#10b981' },
  ];

  const startX = b.x + 122;
  slots.forEach((s, idx) => {
    const sx = startX + idx * 88;
    const sy = b.y + 2.5;
    const sw = 80;
    const sh = 16;

    drawRoundedRect(ctx, sx, sy, sw, sh, 3);
    ctx.fillStyle = s.slot.valid ? `${s.col}24` : '#0b1017';
    ctx.fill();
    ctx.strokeStyle = s.slot.valid ? s.col : '#243040';
    ctx.lineWidth = s.slot.valid ? 1.1 : 0.7;
    ctx.stroke();

    ctx.font = '700 7.8px ui-monospace, monospace';
    ctx.fillStyle = s.slot.valid ? s.col : '#64748b';
    const addrText = s.slot.valid ? hex4(s.slot.address) : '----';
    ctx.fillText(`${s.tag}: ${addrText}`, sx + 6, sy + 11);

    if (idx < 2) {
      ctx.fillStyle = '#475569';
      ctx.fillText('→', sx + sw + 1.5, sy + 11);
    }
  });

  // Sağda FLUSH! Uyarısı (Dallanma temizliği anında parlak kırmızı/kehribar yanar)
  const fx = b.x + b.w - 48;
  const fy = b.y + 2.5;
  drawRoundedRect(ctx, fx, fy, 44, 16, 3);
  ctx.fillStyle = recentFlush ? 'rgba(239, 68, 68, 0.28)' : '#0b1017';
  ctx.fill();
  ctx.strokeStyle = recentFlush ? '#ef4444' : '#1f2937';
  ctx.lineWidth = recentFlush ? 1.2 : 0.7;
  ctx.stroke();

  ctx.font = '700 7.5px ui-monospace, monospace';
  ctx.fillStyle = recentFlush ? '#fecaca' : '#4b5563';
  ctx.textAlign = 'center';
  ctx.fillText(recentFlush ? 'FLUSH!' : `FL:${pipe.flushCount}`, fx + 22, fy + 11);
  ctx.textAlign = 'left';
}

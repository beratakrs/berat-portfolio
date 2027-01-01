'use client';

import { useEffect, useRef, useState } from 'react';
import { useSimStore } from 'app/components/neural-network/controller';

const GRID_RES = 36;
const CANVAS_SIZE = 160;
const MIN_PAINT_DIST = 0.08;

type FieldMode = 'probe' | 'paint';

/**
 * Interactive Monochrome 2D Decision Boundary Field:
 * - PROBE mode: hovering feeds live (x, y) coordinates into the 3D network.
 * - PAINT mode: left-click/drag paints active class, right-click paints Class 0,
 *   and CLR wipes the field to draw a custom problem from scratch.
 */
export function DecisionBoundaryMini() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gridBufferRef = useRef<Float32Array>(new Float32Array(GRID_RES * GRID_RES));
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const isPaintingRef = useRef(false);
  const paintLabelRef = useRef<0 | 1>(1);
  const lastPaintPtRef = useRef<[number, number] | null>(null);

  const [mode, setMode] = useState<FieldMode>('probe');
  const [brushClass, setBrushClass] = useState<0 | 1>(1);

  const boundaryVersion = useSimStore((s) => s.boundaryVersion);
  const datasetId = useSimStore((s) => s.datasetId);
  const sampleCount = useSimStore((s) => s.sampleCount);
  const probeReadout = useSimStore((s) => s.probeReadout);

  const mapPointerToDomain = (
    e: React.PointerEvent<HTMLCanvasElement>
  ): [number, number] | null => {
    const canvas = canvasRef.current;
    const bridge = useSimStore.getState().bridge;
    if (!canvas || !bridge) return null;

    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const u = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const [minVal, maxVal] = bridge.getDataset().domain;
    const span = maxVal - minVal;

    const x = minVal + u * span;
    const y = maxVal - v * span;
    return [x, y];
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const bridge = useSimStore.getState().bridge;
    if (!canvas || !bridge) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!offscreenRef.current) {
      const off = document.createElement('canvas');
      off.width = GRID_RES;
      off.height = GRID_RES;
      offscreenRef.current = off;
    }

    const offscreen = offscreenRef.current;
    const offCtx = offscreen.getContext('2d');
    if (!offCtx) return;

    const grid = gridBufferRef.current;
    bridge.predictDecisionBoundary(GRID_RES, grid);

    const imgData = offCtx.createImageData(GRID_RES, GRID_RES);
    const pixels = imgData.data;

    for (let i = 0; i < grid.length; i++) {
      const p = grid[i]!;
      const o = i * 4;
      const boundaryEdge = Math.max(0, 1 - Math.abs(p - 0.5) * 14);

      if (p >= 0.5) {
        const conf = (p - 0.5) * 2;
        const luma = Math.round(14 + conf * 62 + boundaryEdge * 90);
        pixels[o] = luma;
        pixels[o + 1] = luma;
        pixels[o + 2] = Math.min(255, luma + Math.round(boundaryEdge * 18));
      } else {
        const conf = (0.5 - p) * 2;
        pixels[o] = Math.round(4 + conf * 10 + boundaryEdge * 70);
        pixels[o + 1] = Math.round(6 + conf * 28 + boundaryEdge * 110);
        pixels[o + 2] = Math.round(8 + conf * 34 + boundaryEdge * 125);
      }
      pixels[o + 3] = 255;
    }

    offCtx.putImageData(imgData, 0, 0);

    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(offscreen, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Fine 1px technical axes
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(CANVAS_SIZE * 0.5, 0);
    ctx.lineTo(CANVAS_SIZE * 0.5, CANVAS_SIZE);
    ctx.moveTo(0, CANVAS_SIZE * 0.5);
    ctx.lineTo(CANVAS_SIZE, CANVAS_SIZE * 0.5);
    ctx.stroke();

    // Overlay dataset sample markers
    const dataset = bridge.getDataset();
    const [minVal, maxVal] = dataset.domain;
    const span = maxVal - minVal;

    for (let i = 0; i < dataset.samples.length; i++) {
      const s = dataset.samples[i]!;
      const px = ((s.inputs[0]! - minVal) / span) * CANVAS_SIZE;
      const py = ((maxVal - s.inputs[1]!) / span) * CANVAS_SIZE;

      if (s.label === 1) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
      } else {
        ctx.fillStyle = '#74d4e4';
        ctx.beginPath();
        ctx.arc(px, py, 1.75, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw live probe reticle when hovering/probing
    if (probeReadout) {
      const rx = ((probeReadout.x - minVal) / span) * CANVAS_SIZE;
      const ry = ((maxVal - probeReadout.y) / span) * CANVAS_SIZE;
      const isPos = probeReadout.prediction >= 0.5;

      ctx.strokeStyle = isPos
        ? 'rgba(255, 255, 255, 0.65)'
        : 'rgba(116, 212, 228, 0.75)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx, CANVAS_SIZE);
      ctx.moveTo(0, ry);
      ctx.lineTo(CANVAS_SIZE, ry);
      ctx.stroke();

      ctx.strokeStyle = isPos ? '#ffffff' : '#74d4e4';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(rx - 4, ry - 4, 8, 8);
    }
  }, [boundaryVersion, datasetId, sampleCount, probeReadout]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = mapPointerToDomain(e);
    if (!pt) return;

    if (mode === 'paint') {
      e.currentTarget.setPointerCapture(e.pointerId);
      const label: 0 | 1 = e.button === 2 || e.shiftKey ? 0 : brushClass;
      isPaintingRef.current = true;
      paintLabelRef.current = label;
      lastPaintPtRef.current = pt;
      useSimStore.getState().bridge?.addCustomSample(pt[0], pt[1], label);
    } else {
      useSimStore.getState().bridge?.probePoint2D(pt[0], pt[1]);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = mapPointerToDomain(e);
    if (!pt) return;

    if (mode === 'paint') {
      if (isPaintingRef.current) {
        const prev = lastPaintPtRef.current;
        if (
          !prev ||
          Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) >= MIN_PAINT_DIST
        ) {
          lastPaintPtRef.current = pt;
          useSimStore
            .getState()
            .bridge?.addCustomSample(pt[0], pt[1], paintLabelRef.current);
        }
      } else {
        useSimStore.getState().bridge?.probePoint2D(pt[0], pt[1]);
      }
    } else {
      useSimStore.getState().bridge?.probePoint2D(pt[0], pt[1]);
    }
  };

  const handlePointerUp = () => {
    isPaintingRef.current = false;
    lastPaintPtRef.current = null;
  };

  const handlePointerLeave = () => {
    isPaintingRef.current = false;
    lastPaintPtRef.current = null;
    useSimStore.getState().bridge?.clearProbe();
  };

  return (
    <div className="flex flex-col gap-1.5">
      {/* Header + Mode Switch */}
      <div className="flex items-center justify-between font-mono text-[9px] tracking-[0.14em] uppercase">
        <span className="text-zinc-400">FIELD — 2D</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMode('probe')}
            className={`px-1.5 py-[1px] transition-colors ${
              mode === 'probe'
                ? 'bg-[#74d4e4] font-semibold text-black'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            PROBE
          </button>
          <button
            type="button"
            onClick={() => setMode('paint')}
            className={`px-1.5 py-[1px] transition-colors ${
              mode === 'paint'
                ? 'bg-white font-semibold text-black'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            PAINT
          </button>
        </div>
      </div>

      {/* Paint Brush Sub-bar (shown in PAINT mode) */}
      {mode === 'paint' && (
        <div className="flex items-center justify-between border border-white/15 bg-black/80 px-2 py-1 font-mono text-[9px]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setBrushClass(1)}
              className={`flex items-center gap-1 px-1 py-[0.5px] ${
                brushClass === 1
                  ? 'bg-white font-semibold text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span className="inline-block h-1.5 w-1.5 bg-current" />
              C1
            </button>
            <button
              type="button"
              onClick={() => setBrushClass(0)}
              className={`flex items-center gap-1 px-1 py-[0.5px] ${
                brushClass === 0
                  ? 'bg-[#74d4e4] font-semibold text-black'
                  : 'text-zinc-400 hover:text-[#74d4e4]'
              }`}
            >
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-current" />
              C0
            </button>
          </div>
          <button
            type="button"
            onClick={() => useSimStore.getState().bridge?.clearDatasetSamples()}
            className="text-zinc-500 transition-colors hover:text-[#74d4e4]"
            title="Tüm noktaları temizle ve sıfırdan çiz"
          >
            [ CLR ]
          </button>
        </div>
      )}

      {/* Interactive 2D Canvas */}
      <div className="border border-white/20 bg-black p-1">
        <canvas
          ref={canvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          onContextMenu={(e) => e.preventDefault()}
          className="block h-[150px] w-full cursor-crosshair touch-none"
        />
      </div>

      {/* Live Probe Telemetry Footer */}
      <div className="flex items-center justify-between font-mono text-[9px] text-zinc-500 tabular-nums">
        {probeReadout ? (
          <>
            <span>
              ({probeReadout.x >= 0 ? '+' : ''}
              {probeReadout.x.toFixed(2)}, {probeReadout.y >= 0 ? '+' : ''}
              {probeReadout.y.toFixed(2)})
            </span>
            <span
              className={
                probeReadout.prediction >= 0.5 ? 'text-white' : 'text-[#74d4e4]'
              }
            >
              OUT {probeReadout.prediction.toFixed(3)}
            </span>
          </>
        ) : (
          <>
            <span>{mode === 'paint' ? 'L:C1 · R:C0' : 'HOVER TO PROBE'}</span>
            <span>{sampleCount} PTS</span>
          </>
        )}
      </div>
    </div>
  );
}

'use client';

import { useRef, useState } from 'react';
import { SHAPE_LABELS } from 'app/components/neural-network/engine';
import { useSimStore } from 'app/components/neural-network/controller';

function makePresetGrid(cls: number): Float32Array {
  const g = new Float32Array(64);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const dx = x - 3.5;
      const dy = y - 3.5;
      let on = false;
      if (cls === 0) on = Math.abs(Math.hypot(dx, dy) - 2.35) <= 0.72;
      else if (cls === 1)
        on =
          (Math.abs(dx) <= 0.75 && Math.abs(dy) <= 2.9) ||
          (Math.abs(dy) <= 0.75 && Math.abs(dx) <= 2.9);
      else if (cls === 2)
        on =
          Math.max(Math.abs(dx), Math.abs(dy)) <= 2.8 &&
          (Math.abs(dx - dy) * 0.7071 <= 0.72 ||
            Math.abs(dx + dy) * 0.7071 <= 0.72);
      else on = Math.abs(Math.max(Math.abs(dx), Math.abs(dy)) - 2.4) <= 0.72;
      g[y * 8 + x] = on ? 1 : 0;
    }
  }
  return g;
}

/**
 * Interactive 8×8 pixel drawing pad for the 64-input 4-class Softmax shape recognizer.
 * Left-click/drag draws white pixels; right-click erases; live Softmax bars update below.
 */
export function GridDrawPad() {
  const [pixels, setPixels] = useState<Float32Array>(() => makePresetGrid(0));
  const isDrawingRef = useRef(false);
  const drawValRef = useRef<number>(1);
  const shapeProbs = useSimStore((s) => s.shapeProbs);

  const commitGrid = (next: Float32Array) => {
    setPixels(next);
    useSimStore.getState().bridge?.probeGrid8x8(next);
  };

  const paintCell = (idx: number, val: number) => {
    if (pixels[idx] === val) return;
    const next = new Float32Array(pixels);
    next[idx] = val;
    commitGrid(next);
  };

  const handleClear = () => {
    commitGrid(new Float32Array(64));
  };

  const handleStamp = (cls: number) => {
    commitGrid(makePresetGrid(cls));
  };

  // Find winning class
  let bestClass = 0;
  let bestProb = -1;
  for (let i = 0; i < shapeProbs.length; i++) {
    if (shapeProbs[i]! > bestProb) {
      bestProb = shapeProbs[i]!;
      bestClass = i;
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between font-mono text-[9px] tracking-[0.14em] uppercase">
        <span className="text-zinc-400">GRID — 8×8</span>
        <div className="flex items-center gap-1">
          {SHAPE_LABELS.map((sym, cls) => (
            <button
              key={sym}
              type="button"
              onClick={() => handleStamp(cls)}
              title={`Örnek ${sym} çiz`}
              className="px-1 text-[10px] text-zinc-400 hover:bg-white/15 hover:text-white"
            >
              {sym}
            </button>
          ))}
          <button
            type="button"
            onClick={handleClear}
            className="ml-0.5 text-zinc-500 hover:text-[#74d4e4]"
          >
            [CLR]
          </button>
        </div>
      </div>

      {/* 8×8 Interactive Pixel Matrix */}
      <div
        className="grid grid-cols-8 gap-[2px] border border-white/20 bg-black p-1.5 touch-none"
        onPointerUp={() => {
          isDrawingRef.current = false;
        }}
        onPointerLeave={() => {
          isDrawingRef.current = false;
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {Array.from({ length: 64 }, (_, idx) => {
          const v = pixels[idx] ?? 0;
          return (
            <div
              key={idx}
              onPointerDown={(e) => {
                e.preventDefault();
                isDrawingRef.current = true;
                const val = e.button === 2 || e.shiftKey ? 0 : 1;
                drawValRef.current = val;
                paintCell(idx, val);
              }}
              onPointerEnter={() => {
                if (isDrawingRef.current) {
                  paintCell(idx, drawValRef.current);
                }
              }}
              className={`aspect-square cursor-crosshair transition-colors ${
                v > 0.5
                  ? 'bg-white shadow-[0_0_6px_rgba(255,255,255,0.65)]'
                  : 'bg-white/[0.06] hover:bg-white/20'
              }`}
            />
          );
        })}
      </div>

      {/* 4-Class Softmax Probability Bars */}
      <div className="flex flex-col gap-1 border border-white/10 bg-black/80 p-1.5 font-mono text-[9px]">
        {SHAPE_LABELS.map((sym, cls) => {
          const prob = shapeProbs[cls] ?? 0;
          const isBest = cls === bestClass;
          return (
            <div key={sym} className="flex items-center gap-2">
              <span
                className={`w-3 text-center text-[10px] ${
                  isBest ? 'font-bold text-[#74d4e4]' : 'text-zinc-500'
                }`}
              >
                {sym}
              </span>
              <div className="h-[3px] flex-1 bg-white/10">
                <div
                  className={`h-full transition-all duration-75 ${
                    isBest ? 'bg-[#74d4e4]' : 'bg-white/50'
                  }`}
                  style={{ width: `${Math.round(prob * 100)}%` }}
                />
              </div>
              <span
                className={`w-8 text-right tabular-nums ${
                  isBest ? 'text-white' : 'text-zinc-500'
                }`}
              >
                {Math.round(prob * 100)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

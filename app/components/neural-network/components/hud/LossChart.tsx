'use client';

import { useSimStore } from 'app/components/neural-network/controller';

const WIDTH = 200;
const HEIGHT = 52;
const PAD = 3;

/**
 * Raw hairline SVG oscilloscope for Loss (white) and Accuracy (glacial cyan).
 */
export function LossChart() {
  const lossHistory = useSimStore((s) => s.lossHistory);

  const count = lossHistory.length;
  let lossPath = '';
  let accPath = '';

  if (count >= 2) {
    let maxLoss = 0.75;
    for (let i = 0; i < count; i++) {
      if (lossHistory[i]!.loss > maxLoss) maxLoss = lossHistory[i]!.loss;
    }

    const plotW = WIDTH - PAD * 2;
    const plotH = HEIGHT - PAD * 2;
    const lossPts: string[] = [];
    const accPts: string[] = [];

    for (let i = 0; i < count; i++) {
      const pt = lossHistory[i]!;
      const x = PAD + (i / (count - 1)) * plotW;
      const lossNorm = Math.min(1, pt.loss / maxLoss);
      const yLoss = PAD + (1 - lossNorm) * plotH;
      const yAcc = PAD + (1 - Math.max(0, Math.min(1, pt.accuracy))) * plotH;

      lossPts.push(`${x.toFixed(1)},${yLoss.toFixed(1)}`);
      accPts.push(`${x.toFixed(1)},${yAcc.toFixed(1)}`);
    }

    lossPath = `M ${lossPts.join(' L ')}`;
    accPath = `M ${accPts.join(' L ')}`;
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between font-mono text-[9px] tracking-[0.16em] text-zinc-400 uppercase">
        <span>LOSS / ACC</span>
        <span className="flex items-center gap-2 text-[8px] text-zinc-500">
          <span className="text-white">— L</span>
          <span className="text-[#74d4e4]">— A</span>
        </span>
      </div>

      <div className="border border-white/15 bg-black/80 px-1 py-1">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-[52px] w-full"
          preserveAspectRatio="none"
        >
          <line
            x1={PAD}
            y1={HEIGHT * 0.5}
            x2={WIDTH - PAD}
            y2={HEIGHT * 0.5}
            stroke="rgba(255,255,255,0.1)"
            strokeDasharray="1 3"
          />

          {count >= 2 ? (
            <>
              <path
                d={accPath}
                fill="none"
                stroke="#74d4e4"
                strokeOpacity="0.85"
                strokeWidth="1"
              />
              <path
                d={lossPath}
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.25"
              />
            </>
          ) : (
            <text
              x={WIDTH * 0.5}
              y={HEIGHT * 0.55}
              textAnchor="middle"
              className="fill-zinc-600 font-mono text-[8px] tracking-widest uppercase"
            >
              AWAITING SIGNAL
            </text>
          )}
        </svg>
      </div>
    </div>
  );
}

'use client';

import { useSimStore } from 'app/components/neural-network/controller';

/**
 * Minimal hairline bottom dock:
 * - Epoch Timeline Scrubber (time-travel through historical weight checkpoints)
 * - Layer Camera Fly-To pills (IN, L1, L2, ..., OUT)
 * - Playback transport controls (RUN/PAUSE, STEP, PULSE, RESET, RATE, CAM)
 */
export function PlaybackControls() {
  const isPlaying = useSimStore((s) => s.isPlaying);
  const epochsPerSecond = useSimStore((s) => s.epochsPerSecond);
  const layerSizes = useSimStore((s) => s.layerSizes);
  const datasetId = useSimStore((s) => s.datasetId);
  const bloomEnabled = useSimStore((s) => s.bloomEnabled);
  const manifoldEnabled = useSimStore((s) => s.manifoldEnabled);
  const checkpointEpochs = useSimStore((s) => s.checkpointEpochs);
  const activeCheckpointIndex = useSimStore((s) => s.activeCheckpointIndex);

  const hasTimeline = checkpointEpochs.length > 1;
  const maxIdx = Math.max(0, checkpointEpochs.length - 1);
  const clampedIdx = Math.max(0, Math.min(maxIdx, activeCheckpointIndex));
  const currentCpEpoch = checkpointEpochs[clampedIdx] ?? 0;

  return (
    <div className="pointer-events-auto fixed bottom-5 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] uppercase">
      {/* Row 1: Epoch Timeline Scrubber + Layer Camera Fly-To */}
      <div className="flex flex-wrap items-center justify-center gap-3 border border-white/15 bg-black/80 px-3 py-1">
        {/* Layer Fly-To Pills */}
        <div className="flex items-center gap-1">
          <span className="mr-1 text-[8px] text-zinc-500">FLY</span>
          {layerSizes.map((_, idx) => {
            const label =
              idx === 0
                ? 'IN'
                : idx === layerSizes.length - 1
                  ? 'OUT'
                  : `L${idx}`;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => useSimStore.getState().bridge?.flyToLayer(idx)}
                className="px-1.5 py-[1px] text-[9px] text-zinc-400 transition-colors hover:bg-[#74d4e4] hover:text-black"
                title={`${label} katmanına odaklan`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {hasTimeline && (
          <>
            <span className="h-3 w-px bg-white/15" />
            <div className="flex items-center gap-2">
              <span className="text-[8px] text-zinc-500">TIME</span>
              <input
                type="range"
                min={0}
                max={maxIdx}
                step={1}
                value={clampedIdx}
                onChange={(e) =>
                  useSimStore
                    .getState()
                    .bridge?.scrubToCheckpoint(Number(e.target.value))
                }
                className="fui-slider w-24"
                aria-label="Eğitim zaman tüneli (Epoch Scrubber)"
              />
              <span className="w-12 text-right text-[9px] text-[#74d4e4] tabular-nums">
                EP-{currentCpEpoch}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Row 2: Main Transport Controls */}
      <div className="flex items-center gap-3 border border-white/15 bg-black/85 px-3.5 py-1.5">
        <button
          type="button"
          onClick={() => useSimStore.getState().bridge?.togglePlay()}
          title="Space"
          className={`px-2 py-0.5 font-semibold transition-colors ${
            isPlaying
              ? 'bg-[#74d4e4] text-black'
              : 'bg-white text-black hover:bg-[#74d4e4]'
          }`}
        >
          {isPlaying ? 'PAUSE' : 'RUN'}
        </button>

        <button
          type="button"
          onClick={() => useSimStore.getState().bridge?.stepOnce()}
          className="text-zinc-300 transition-colors hover:text-[#74d4e4]"
        >
          STEP
        </button>

        <button
          type="button"
          onClick={() => useSimStore.getState().bridge?.probeForward()}
          className="text-zinc-300 transition-colors hover:text-[#74d4e4]"
        >
          PULSE
        </button>

        <button
          type="button"
          onClick={() => useSimStore.getState().bridge?.reset()}
          className="text-zinc-400 transition-colors hover:text-white"
        >
          RESET
        </button>

        <span className="h-3 w-px bg-white/15" />

        <div className="flex items-center gap-2">
          <span className="text-[9px] text-zinc-500">RATE</span>
          <input
            type="range"
            min={1}
            max={60}
            step={1}
            value={epochsPerSecond}
            onChange={(e) =>
              useSimStore.getState().bridge?.setEpochsPerSecond(Number(e.target.value))
            }
            className="fui-slider w-16"
            aria-label="Eğitim hızı"
          />
          <span className="w-8 text-right text-zinc-200 tabular-nums">
            {epochsPerSecond}s
          </span>
        </div>

        <span className="h-3 w-px bg-white/15" />

        {datasetId !== 'shapes' && (
          <button
            type="button"
            onClick={() => useSimStore.getState().bridge?.toggleManifold()}
            className={`transition-colors ${
              manifoldEnabled
                ? 'text-[#74d4e4] hover:text-white'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
            title="3D Karar Yüzeyi (Manifold Topoğrafisi) Aç/Kapat"
          >
            MANIFOLD
          </button>
        )}

        <button
          type="button"
          onClick={() => useSimStore.getState().bridge?.toggleBloom()}
          className={`transition-colors ${
            bloomEnabled
              ? 'text-[#74d4e4] hover:text-white'
              : 'text-zinc-500 hover:text-zinc-300'
          }`}
          title="Optik Bloom (Parlama) Efektini Aç/Kapat"
        >
          BLOOM
        </button>

        <button
          type="button"
          onClick={() => useSimStore.getState().bridge?.resetCamera()}
          className="text-zinc-500 transition-colors hover:text-white"
          title="Kamerayı Ortala"
        >
          CAM
        </button>
      </div>
    </div>
  );
}

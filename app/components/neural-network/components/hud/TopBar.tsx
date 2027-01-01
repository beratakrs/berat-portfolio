'use client';

import { DATASET_META } from 'app/components/neural-network/engine';
import { useSimStore } from 'app/components/neural-network/controller';

/**
 * Frameless editorial FUI header & telemetry block (left edge).
 * Zero glassmorphic cards — pure Swiss typography, 1px hairlines, and glacial-cyan tags.
 */
export function TopBar() {
  const isPlaying = useSimStore((s) => s.isPlaying);
  const datasetId = useSimStore((s) => s.datasetId);
  const epoch = useSimStore((s) => s.epoch);
  const loss = useSimStore((s) => s.loss);
  const accuracy = useSimStore((s) => s.accuracy);
  const layerSizes = useSimStore((s) => s.layerSizes);
  const totalEdges = useSimStore((s) => s.totalEdges);
  const activeEdges = useSimStore((s) => s.activeEdges);
  const mutedCount = useSimStore((s) => s.mutedCount);

  const handleSelectDataset = (id: (typeof DATASET_META)[number]['id']) => {
    useSimStore.getState().bridge?.setDataset(id);
  };

  return (
    <header className="pointer-events-auto fixed left-6 top-6 z-20 flex flex-col gap-5">
      {/* Raw Title + Status Code */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-3">
          <h1 className="font-sans text-[13px] font-light tracking-[0.28em] text-zinc-200 uppercase">
            NEURAL NETWORK
          </h1>
          <span
            className={`px-1.5 py-[1px] font-mono text-[9px] font-semibold tracking-wider uppercase ${
              isPlaying
                ? 'bg-[#74d4e4] text-black'
                : 'border border-white/25 text-zinc-400'
            }`}
          >
            {isPlaying ? 'LIVE' : 'IDLE'}
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.12em] text-zinc-500">
          <span>[{layerSizes.join('·')}]</span>
          <span className="text-white/20">/</span>
          <span>
            {activeEdges < totalEdges
              ? `${activeEdges.toLocaleString()}/${totalEdges.toLocaleString()}`
              : totalEdges.toLocaleString()}{' '}
            SYN
          </span>
          {mutedCount > 0 && (
            <>
              <span className="text-white/20">/</span>
              <span className="text-rose-400">{mutedCount} MUTED</span>
            </>
          )}
        </div>
      </div>

      {/* Dataset Switcher (raw inline technical links) */}
      <div className="flex items-center gap-1 font-mono text-[10px]">
        <span className="mr-1.5 text-zinc-600 uppercase">DS:</span>
        {DATASET_META.map((ds) => {
          const active = ds.id === datasetId;
          return (
            <button
              key={ds.id}
              type="button"
              onClick={() => handleSelectDataset(ds.id)}
              title={ds.description}
              className={`px-2 py-0.5 tracking-wider uppercase transition-colors ${
                active
                  ? 'bg-[#74d4e4] font-semibold text-black'
                  : 'text-zinc-400 hover:bg-white/10 hover:text-white'
              }`}
            >
              {ds.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Swiss Editorial Telemetry Box (inspired by vertical hairline readout) */}
      <div className="flex items-stretch gap-4">
        <div className="relative flex w-14 flex-col justify-between border border-white/20 px-2 py-2.5 font-mono text-[9px] leading-[1.45] text-zinc-400 tabular-nums">
          <span className="absolute -left-[3px] top-1/2 h-1.5 w-1.5 -translate-y-1/2 bg-[#74d4e4]" />
          <span>{epoch > 0 ? (loss * 100).toFixed(0).padStart(5, '0') : '00000'}</span>
          <span>{String(epoch).padStart(5, '0')}</span>
          <span>{layerSizes.reduce((a, b) => a + b, 0).toString().padStart(5, '0')}</span>
          <span>{epoch > 0 ? Math.round(accuracy * 1000).toString().padStart(5, '0') : '00000'}</span>
        </div>

        <div className="flex flex-col justify-center font-mono">
          <div className="flex items-baseline gap-2">
            <span className="text-[17px] font-light tracking-tight text-zinc-100 tabular-nums">
              {epoch > 0 ? `${(accuracy * 100).toFixed(0)}%` : '0%'}
            </span>
            <span className="text-[9px] tracking-[0.14em] text-zinc-500 uppercase">
              ACC
            </span>
          </div>

          <div className="my-2 h-px w-16 bg-white/25" />

          <div className="flex items-baseline gap-2">
            <span className="text-[14px] font-light tracking-tight text-zinc-300 tabular-nums">
              {loss > 0 ? loss.toFixed(4) : '0.0000'}
            </span>
            <span className="text-[9px] tracking-[0.14em] text-zinc-500 uppercase">
              LOSS
            </span>
          </div>
        </div>
      </div>

      {/* Tiny registration cross */}
      <span className="font-mono text-[11px] leading-none text-[#74d4e4]/70">×</span>
    </header>
  );
}

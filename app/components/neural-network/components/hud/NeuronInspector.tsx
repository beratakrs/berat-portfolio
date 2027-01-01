'use client';

import type { WeightConnectionInfo } from 'app/components/neural-network/engine';
import { useSimStore } from 'app/components/neural-network/controller';

function formatLayerCode(layerIdx: number, totalLayers: number): string {
  if (layerIdx === 0) return 'IN';
  if (layerIdx === totalLayers - 1) return 'OUT';
  return `H${layerIdx}`;
}

function WeightRow({
  item,
  totalLayers,
  direction,
}: {
  item: WeightConnectionInfo;
  totalLayers: number;
  direction: 'in' | 'out';
}) {
  const isPos = item.weight >= 0;
  const barPct = Math.min(100, (Math.abs(item.weight) / 3.0) * 100);
  const peerCode = `${formatLayerCode(item.peerLayerIndex, totalLayers)}-${String(
    item.peerIndexInLayer + 1
  ).padStart(2, '0')}`;

  return (
    <div className="flex items-center justify-between gap-2 font-mono text-[9px]">
      <span className="text-zinc-400">
        {direction === 'in' ? '←' : '→'} {peerCode}
      </span>
      <div className="flex items-center gap-1.5">
        <div className="h-[2px] w-12 bg-white/10">
          <div
            className={`h-full ${isPos ? 'bg-white' : 'bg-[#74d4e4]'}`}
            style={{ width: `${barPct}%` }}
          />
        </div>
        <span
          className={`w-11 text-right tabular-nums ${
            isPos ? 'text-zinc-100' : 'text-[#74d4e4]'
          }`}
        >
          {item.weight >= 0 ? '+' : ''}
          {item.weight.toFixed(2)}
        </span>
      </div>
    </div>
  );
}

/**
 * Editorial technical callout shown when a node is hovered or locked-selected.
 */
export function NeuronInspector() {
  const detail = useSimStore((s) => s.selectedNeuronDetail);
  const dominantPath = useSimStore((s) => s.dominantPathSummary);
  const selectedNode = useSimStore((s) => s.selectedNode);
  const layerSizes = useSimStore((s) => s.layerSizes);

  if (!detail) return null;

  const totalLayers = layerSizes.length;
  const nodeCode = `${formatLayerCode(detail.layerIndex, totalLayers)}-${String(
    detail.indexInLayer + 1
  ).padStart(2, '0')}`;
  const isLocked = selectedNode === detail.nodeIndex;

  const topIncoming = [...detail.incoming]
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
    .slice(0, 5);
  const topOutgoing = [...detail.outgoing]
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
    .slice(0, 5);

  const isHidden =
    detail.layerIndex > 0 && detail.layerIndex < totalLayers - 1;

  return (
    <div className="pointer-events-auto fixed bottom-16 left-6 z-20 w-[236px] border border-white/20 bg-black/85 p-3 font-mono">
      <div className="flex items-center justify-between border-b border-white/15 pb-1.5">
        <div className="flex items-center gap-2">
          <span
            className={`px-1.5 py-[1px] text-[9px] font-semibold ${
              detail.muted
                ? 'bg-rose-400 text-black'
                : 'bg-[#74d4e4] text-black'
            }`}
          >
            {nodeCode}
          </span>
          <span className="text-[9px] tracking-widest text-zinc-500 uppercase">
            {detail.muted ? 'MUTED' : isLocked ? 'LOCKED' : 'PROBE'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {isHidden && (
            <button
              type="button"
              onClick={() =>
                useSimStore.getState().bridge?.toggleMuteNode(detail.nodeIndex)
              }
              className={`px-1.5 py-[1px] text-[9px] uppercase transition-colors ${
                detail.muted
                  ? 'border border-rose-400/60 text-rose-300 hover:bg-rose-400/20'
                  : 'border border-white/20 text-zinc-300 hover:border-rose-400 hover:text-rose-300'
              }`}
              title="Nöronu sustur / aç (Ablation Test)"
            >
              {detail.muted ? 'UNMUTE' : 'MUTE'}
            </button>
          )}
          {isLocked && (
            <button
              type="button"
              onClick={() => useSimStore.getState().bridge?.setSelectedNode(null)}
              className="text-[10px] text-zinc-400 hover:text-white"
              title="Esc"
            >
              [×]
            </button>
          )}
        </div>
      </div>

      {/* Activation & Bias */}
      <div className="mt-2 grid grid-cols-2 gap-2 border-b border-white/10 pb-2 text-[10px]">
        <div>
          <span className="block text-[8px] tracking-widest text-zinc-500 uppercase">
            ACT
          </span>
          <span
            className={`tabular-nums ${
              detail.activation >= 0 ? 'text-white' : 'text-[#74d4e4]'
            }`}
          >
            {detail.activation >= 0 ? '+' : ''}
            {detail.activation.toFixed(4)}
          </span>
        </div>
        <div>
          <span className="block text-[8px] tracking-widest text-zinc-500 uppercase">
            BIAS
          </span>
          <span className="text-zinc-300 tabular-nums">
            {detail.layerIndex === 0
              ? '—'
              : `${detail.bias >= 0 ? '+' : ''}${detail.bias.toFixed(4)}`}
          </span>
        </div>
      </div>

      {/* Dominant Path Summary */}
      {dominantPath && (
        <div className="mt-2 flex items-center justify-between border-b border-white/10 pb-2 text-[9px]">
          <span className="text-zinc-500 uppercase">DOMINANT SRC</span>
          <span className="text-[#74d4e4]">
            {dominantPath.topInputNode !== null
              ? `IN-0${dominantPath.topInputNode + 1}`
              : '—'}{' '}
            · {dominantPath.pathEdgeCount}E
          </span>
        </div>
      )}

      {topIncoming.length > 0 && (
        <div className="mt-2 flex flex-col gap-1">
          <span className="text-[8px] tracking-[0.16em] text-zinc-500 uppercase">
            IN // {detail.incoming.length}
          </span>
          {topIncoming.map((w) => (
            <WeightRow
              key={w.edgeIndex}
              item={w}
              totalLayers={totalLayers}
              direction="in"
            />
          ))}
        </div>
      )}

      {topOutgoing.length > 0 && (
        <div className="mt-2 flex flex-col gap-1">
          <span className="text-[8px] tracking-[0.16em] text-zinc-500 uppercase">
            OUT // {detail.outgoing.length}
          </span>
          {topOutgoing.map((w) => (
            <WeightRow
              key={w.edgeIndex}
              item={w}
              totalLayers={totalLayers}
              direction="out"
            />
          ))}
        </div>
      )}
    </div>
  );
}

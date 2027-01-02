'use client';

import { useState } from 'react';
import { SCALE_PRESETS, type ActivationType } from 'app/components/neural-network/engine';
import { useSimStore } from 'app/components/neural-network/controller';
import { DecisionBoundaryMini } from './DecisionBoundaryMini';
import { GridDrawPad } from './GridDrawPad';
import { LossChart } from './LossChart';

const ACTIVATIONS: Array<{ id: ActivationType; label: string }> = [
  { id: 'tanh', label: 'TANH' },
  { id: 'relu', label: 'RELU' },
  { id: 'leaky_relu', label: 'LRLU' },
  { id: 'sigmoid', label: 'SIGM' },
];

/**
 * Frameless Swiss-grid right technical rail (0px corners, 1px hairlines, matte black).
 */
export function ArchitecturePanel() {
  const [open, setOpen] = useState(true);
  const datasetId = useSimStore((s) => s.datasetId);
  const scalePreset = useSimStore((s) => s.scalePreset);
  const layerSizes = useSimStore((s) => s.layerSizes);
  const learningRate = useSimStore((s) => s.learningRate);
  const hiddenActivation = useSimStore((s) => s.hiddenActivation);
  const pruneRatio = useSimStore((s) => s.pruneRatio);
  const activeEdges = useSimStore((s) => s.activeEdges);
  const totalEdges = useSimStore((s) => s.totalEdges);
  const optimizer = useSimStore((s) => s.optimizer);
  const dropoutRate = useSimStore((s) => s.dropoutRate);
  const residualConnections = useSimStore((s) => s.residualConnections);
  const l2Regularization = useSimStore((s) => s.l2Regularization);
  const noiseLevel = useSimStore((s) => s.noiseLevel);
  const layerStats = useSimStore((s) => s.layerStats);
  const layerSpread = useSimStore((s) => s.layerSpread);
  const mutedCount = useSimStore((s) => s.mutedCount);

  const hiddenLayers = layerSizes.slice(1, -1);
  const hiddenStats = layerStats.slice(1, -1);
  const maxGradNorm = Math.max(
    0.001,
    ...hiddenStats.map((st) => st.meanGradNorm)
  );

  const updateHiddenNeuron = (hiddenIdx: number, delta: number) => {
    const next = [...layerSizes];
    const targetIdx = hiddenIdx + 1;
    next[targetIdx] = Math.max(2, Math.min(48, (next[targetIdx] ?? 12) + delta));
    useSimStore.getState().bridge?.setLayerSizes(next);
  };

  const addHiddenLayer = () => {
    if (hiddenLayers.length >= 6) return;
    const next = [
      layerSizes[0]!,
      ...hiddenLayers,
      16,
      layerSizes[layerSizes.length - 1]!,
    ];
    useSimStore.getState().bridge?.setLayerSizes(next);
  };

  const removeHiddenLayer = (hiddenIdx: number) => {
    if (hiddenLayers.length <= 1) return;
    const nextHidden = hiddenLayers.filter((_, idx) => idx !== hiddenIdx);
    const next = [
      layerSizes[0]!,
      ...nextHidden,
      layerSizes[layerSizes.length - 1]!,
    ];
    useSimStore.getState().bridge?.setLayerSizes(next);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="pointer-events-auto fixed right-6 top-6 z-20 border border-white/20 bg-black/85 px-2.5 py-1 font-mono text-[10px] tracking-[0.18em] text-zinc-300 uppercase transition-colors hover:border-[#74d4e4] hover:text-white"
      >
        [ + PARAMS ]
      </button>
    );
  }

  return (
    <aside className="pointer-events-auto fixed right-6 top-6 z-20 flex max-h-[calc(100vh-3rem)] w-[218px] flex-col gap-3.5 overflow-y-auto border-l border-white/15 bg-black/70 pl-4 pr-1 py-1">
      {/* Rail Header */}
      <div className="flex items-center justify-between border-b border-white/15 pb-1.5 font-mono text-[10px]">
        <span className="tracking-[0.2em] text-zinc-300 uppercase">
          SYS // PARAMS
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          title="Gizle"
          className="text-zinc-500 transition-colors hover:text-[#74d4e4]"
        >
          [ — ]
        </button>
      </div>

      {/* Scale Presets (STD / DENSE / MACRO) */}
      <div className="flex flex-col gap-1.5">
        <span className="font-mono text-[9px] tracking-[0.16em] text-zinc-400 uppercase">
          SCALE
        </span>
        <div className="grid grid-cols-3 border border-white/15">
          {SCALE_PRESETS.map((preset) => {
            const active = scalePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  useSimStore.getState().bridge?.setScalePreset(preset.id)
                }
                className={`py-1 font-mono text-[9px] tracking-wider transition-colors ${
                  active
                    ? 'bg-white font-semibold text-black'
                    : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2D Decision Boundary OR 8×8 Shape Drawing Pad */}
      {datasetId === 'shapes' ? <GridDrawPad /> : <DecisionBoundaryMini />}

      {/* Loss & Accuracy Trace */}
      <LossChart />

      {/* X-Spread (Exploded Layer View) */}
      <div className="flex flex-col gap-1 border-t border-white/10 pt-2">
        <div className="flex items-center justify-between font-mono text-[9px] tracking-[0.14em] uppercase">
          <span className="text-zinc-400">X-SPREAD</span>
          <span className="text-zinc-300 tabular-nums">
            {layerSpread.toFixed(2)}×
          </span>
        </div>
        <input
          type="range"
          min={0.5}
          max={2.0}
          step={0.05}
          value={layerSpread}
          onChange={(e) =>
            useSimStore.getState().bridge?.setLayerSpread(Number(e.target.value))
          }
          className="fui-slider w-full"
          aria-label="Katman aralığı (Patlatılmış görünüm)"
        />
      </div>

      {/* Learning Rate */}
      <div className="flex flex-col gap-1.5 border-t border-white/10 pt-2.5">
        <div className="flex items-center justify-between font-mono text-[9px] tracking-[0.16em] uppercase">
          <span className="text-zinc-400">LR</span>
          <span className="bg-white px-1 py-[0.5px] font-semibold text-black tabular-nums">
            {learningRate.toFixed(3)}
          </span>
        </div>
        <input
          type="range"
          min={0.002}
          max={0.1}
          step={0.002}
          value={learningRate}
          onChange={(e) =>
            useSimStore.getState().bridge?.setLearningRate(Number(e.target.value))
          }
          className="fui-slider w-full"
          aria-label="Öğrenme hızı"
        />
      </div>

      {/* Data Noise (for 2D datasets — triggers real Overfitting vs Regularization) */}
      {datasetId !== 'shapes' && (
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between font-mono text-[9px] tracking-[0.14em] uppercase">
            <span className="text-zinc-400">NOISE</span>
            <span className="text-zinc-300 tabular-nums">
              {Math.round(noiseLevel * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={0.4}
            step={0.02}
            value={noiseLevel}
            onChange={(e) =>
              useSimStore.getState().bridge?.setNoiseLevel(Number(e.target.value))
            }
            className="fui-slider w-full"
            aria-label="Veri gürültüsü oranı"
          />
        </div>
      )}

      {/* Weight Pruning (Lottery Ticket Explorer) */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between font-mono text-[9px] tracking-[0.14em] uppercase">
          <span className="text-zinc-400">PRUNE</span>
          <span className="text-zinc-300 tabular-nums">
            {Math.round(pruneRatio * 100)}% ·{' '}
            <span className="text-[#74d4e4]">{activeEdges}</span>/{totalEdges}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={0.9}
          step={0.05}
          value={pruneRatio}
          onChange={(e) =>
            useSimStore.getState().bridge?.setPruneRatio(Number(e.target.value))
          }
          className="fui-slider w-full"
          aria-label="Ağırlık budama oranı"
        />
      </div>

      {/* Optimizer & Dropout */}
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <span className="font-mono text-[9px] tracking-[0.14em] text-zinc-400 uppercase">
            OPT
          </span>
          <div className="grid grid-cols-2 border border-white/15">
            {(['adam', 'sgd'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => useSimStore.getState().bridge?.setOptimizer(opt)}
                className={`py-1 font-mono text-[9px] uppercase transition-colors ${
                  optimizer === opt
                    ? 'bg-white font-semibold text-black'
                    : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <span className="font-mono text-[9px] tracking-[0.14em] text-zinc-400 uppercase">
            DROP
          </span>
          <div className="grid grid-cols-3 border border-white/15">
            {[0, 0.2, 0.4].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => useSimStore.getState().bridge?.setDropoutRate(d)}
                className={`py-1 font-mono text-[9px] transition-colors ${
                  Math.abs(dropoutRate - d) < 0.01
                    ? 'bg-[#74d4e4] font-semibold text-black'
                    : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                {Math.round(d * 100)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* L2 Weight Decay & Residual Skip Connections */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[9px] tracking-[0.14em] text-zinc-400 uppercase">
            L2 DECAY
          </span>
          <button
            type="button"
            onClick={() =>
              useSimStore.getState().bridge?.toggleResidualConnections()
            }
            disabled={hiddenLayers.length < 3}
            title="Katmanlar arası Residual/Skip atlama bağlantıları (L → L+2)"
            className={`px-1.5 py-[1px] font-mono text-[8.5px] tracking-wider uppercase transition-colors disabled:opacity-30 ${
              residualConnections
                ? 'bg-[#74d4e4] font-semibold text-black'
                : 'border border-white/20 text-zinc-400 hover:border-[#74d4e4] hover:text-white'
            }`}
          >
            RES {residualConnections ? 'ON' : 'OFF'}
          </button>
        </div>
        <div className="grid grid-cols-4 border border-white/15">
          {[
            { val: 0, label: '0' },
            { val: 0.0001, label: '1e-4' },
            { val: 0.001, label: '1e-3' },
            { val: 0.01, label: '1e-2' },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() =>
                useSimStore.getState().bridge?.setL2Regularization(item.val)
              }
              className={`py-1 font-mono text-[8.5px] transition-colors ${
                Math.abs(l2Regularization - item.val) < 1e-6
                  ? 'bg-white font-semibold text-black'
                  : 'text-zinc-400 hover:bg-white/10 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Layer Gradient Flow & Dead ReLU Diagnostics */}
      {hiddenStats.length > 0 && (
        <div className="flex flex-col gap-1 border-t border-white/10 pt-2">
          <div className="flex items-center justify-between font-mono text-[9px] tracking-[0.14em] uppercase">
            <span className="text-zinc-400">GRAD FLOW</span>
            <span className="text-[8px] text-zinc-500">DIAG</span>
          </div>
          <div className="flex flex-col gap-1">
            {hiddenStats.map((st, idx) => {
              const barPct = Math.min(100, (st.meanGradNorm / maxGradNorm) * 100);
              const isDeadWarn = st.deadNeuronRatio > 0.3;
              const isVanishing = st.meanGradNorm > 0 && st.meanGradNorm < 0.0005;
              return (
                <div
                  key={st.layerIndex}
                  className="flex items-center gap-1.5 font-mono text-[8.5px]"
                >
                  <span className="w-5 text-zinc-500">H{idx + 1}</span>
                  <div className="h-[4px] flex-1 bg-white/10">
                    <div
                      className={`h-full transition-all ${
                        isDeadWarn || isVanishing ? 'bg-rose-400' : 'bg-[#74d4e4]'
                      }`}
                      style={{ width: `${Math.max(4, barPct)}%` }}
                    />
                  </div>
                  <span
                    className={`w-12 text-right tabular-nums ${
                      isDeadWarn ? 'text-rose-400' : 'text-zinc-400'
                    }`}
                  >
                    {isDeadWarn
                      ? `D:${Math.round(st.deadNeuronRatio * 100)}%`
                      : st.meanGradNorm.toFixed(3)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {mutedCount > 0 && (
        <button
          type="button"
          onClick={() => useSimStore.getState().bridge?.clearMutedNodes()}
          className="border border-rose-400/40 bg-rose-500/10 py-1 font-mono text-[9px] tracking-[0.16em] text-rose-300 uppercase transition-colors hover:bg-rose-500/20"
        >
          UNMUTE ALL ({mutedCount})
        </button>
      )}

      {/* Activation */}
      <div className="flex flex-col gap-1.5">
        <span className="font-mono text-[9px] tracking-[0.16em] text-zinc-400 uppercase">
          ACT FN
        </span>
        <div className="grid grid-cols-4 border border-white/15">
          {ACTIVATIONS.map((act) => {
            const active = hiddenActivation === act.id;
            return (
              <button
                key={act.id}
                type="button"
                onClick={() =>
                  useSimStore.getState().bridge?.setHiddenActivation(act.id)
                }
                className={`py-1 font-mono text-[9px] tracking-wider transition-colors ${
                  active
                    ? 'bg-[#74d4e4] font-semibold text-black'
                    : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                {act.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hidden Layers (up to 6 layers × 48 neurons) */}
      <div className="flex flex-col gap-1.5 border-t border-white/10 pt-2.5">
        <div className="flex items-center justify-between font-mono text-[9px] tracking-[0.16em] uppercase">
          <span className="text-zinc-400">LAYERS ({hiddenLayers.length})</span>
          <button
            type="button"
            onClick={addHiddenLayer}
            disabled={hiddenLayers.length >= 6}
            className="text-[#74d4e4] transition-opacity hover:underline disabled:opacity-30"
          >
            + ADD
          </button>
        </div>

        <div className="flex flex-col gap-1">
          {hiddenLayers.map((count, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between border-b border-white/[0.08] py-1 font-mono text-[10px]"
            >
              <span className="text-zinc-500">H{idx + 1}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateHiddenNeuron(idx, -4)}
                  disabled={count <= 2}
                  className="px-1 text-zinc-400 hover:text-white disabled:opacity-25"
                  title="-4 nöron"
                >
                  −
                </button>
                <span className="w-6 text-center text-zinc-100 tabular-nums">
                  {String(count).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => updateHiddenNeuron(idx, 4)}
                  disabled={count >= 48}
                  className="px-1 text-zinc-400 hover:text-white disabled:opacity-25"
                  title="+4 nöron"
                >
                  +
                </button>
                {hiddenLayers.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeHiddenLayer(idx)}
                    className="ml-0.5 text-zinc-600 hover:text-[#74d4e4]"
                    title="Katmanı Kaldır"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}

import {
  DATASET_META,
  NeuralEngine,
  SCALE_PRESETS,
  generateDataset,
  splitDatasetSamples,
  type ActivationType,
  type DataSample,
  type Dataset,
  type DatasetId,
  type DominantPathResult,
  type EngineCheckpoint,
  type NetworkSnapshot,
  type OptimizerType,
  type ScalePresetId,
  type SynapseLensMode,
} from 'app/components/neural-network/engine';
import type { SceneController } from 'app/components/neural-network/scene';
import { useSimStore, type LossHistoryPoint } from './useSimStore';

const MAX_LOSS_HISTORY = 180;
const MAX_CHECKPOINTS = 40;
const HUD_SYNC_INTERVAL_MS = 110;
const PULSE_WAVE_INTERVAL_SEC = 0.2;
const FRAME_TRAINING_BUDGET_MS = 8.0; // Protect 60 FPS even on MACRO 3,400-edge nets

/**
 * Coordinates the headless NeuralEngine, 3D SceneController, Dominant Path
 * tracing, and throttled Zustand HUD store.
 */
export class SimulationBridge {
  private scene: SceneController;
  private engine: NeuralEngine;
  private dataset: Dataset;
  private trainSamples: DataSample[] = [];
  private valSamples: DataSample[] = [];

  private isPlaying = true;
  private datasetId: DatasetId = 'circles';
  private scalePreset: ScalePresetId | 'custom' = 'dense';
  private layerSizes: number[] = [2, 20, 28, 20, 12, 1];
  private hiddenActivation: ActivationType = 'tanh';
  private optimizer: OptimizerType = 'adam';
  private dropoutRate = 0;
  private residualConnections = false;
  private manifoldEnabled = false;
  private manifoldGridBuffer: Float32Array;
  private l2Regularization = 0.0001;
  private noiseLevel = 0.06;
  private layerSpread = 1.0;
  private learningRate = 0.018;
  private epochsPerSecond = 10;

  private epochAccumulator = 0;
  private pulseCooldown = 0;
  private lastHudSyncMs = 0;
  private lossHistory: LossHistoryPoint[] = [];
  private checkpoints: EngineCheckpoint[] = [];
  private activeCheckpointIndex = -1;
  private shapeProbs: number[] = [0.25, 0.25, 0.25, 0.25];
  private boundaryVersion = 0;

  private selectedNode: number | null = null;
  private hoveredNode: number | null = null;
  private currentDominantPath: DominantPathResult | null = null;
  private probeCursor = 0;
  private probeInputBuffer = new Float32Array(2);
  private lastProbePulseMs = 0;

  constructor(scene: SceneController) {
    this.scene = scene;
    const mRes = scene.getManifoldResolution();
    this.manifoldGridBuffer = new Float32Array(mRes * mRes);
    this.dataset = generateDataset(this.datasetId, undefined, this.noiseLevel);
    this.rebuildSplits();
    this.engine = this.createEngine();

    this.mountEngineToScene();
    this.scene.setOnFrame((dt) => this.onFrame(dt));

    useSimStore.getState().setBridge(this);
    this.syncHudImmediate();
  }

  private rebuildSplits(): void {
    const split = splitDatasetSamples(this.dataset.samples, 0.8);
    this.trainSamples = split.train;
    this.valSamples = split.val;
  }

  private createEngine(): NeuralEngine {
    return new NeuralEngine({
      layerSizes: this.layerSizes,
      hiddenActivation: this.hiddenActivation,
      outputActivation: this.dataset.outputSize > 1 ? 'softmax' : 'sigmoid',
      optimizer: this.optimizer,
      dropoutRate: this.dropoutRate,
      residualConnections: this.residualConnections,
      l2Regularization: this.l2Regularization,
      learningRate: this.learningRate,
      momentum: 0.9,
      batchSize: 24,
    });
  }

  private mountEngineToScene(): void {
    const firstSample = this.dataset.samples[0];
    if (firstSample) {
      const out = this.engine.forwardAndSync(firstSample.inputs);
      if (this.dataset.outputSize === 4) {
        this.shapeProbs = [out[0] ?? 0, out[1] ?? 0, out[2] ?? 0, out[3] ?? 0];
      }
    }
    this.scene.setTopology(
      this.engine.getTopology(),
      this.engine.getSnapshot(),
      this.engine.getLayerStats()
    );
    this.scene.setResidualVisible(this.residualConnections);
    this.refreshManifold3D();
    this.selectedNode = null;
    this.hoveredNode = null;
    this.currentDominantPath = null;
    this.lossHistory = [];
    this.checkpoints = [this.engine.exportCheckpoint()];
    this.activeCheckpointIndex = 0;
    this.boundaryVersion += 1;
  }

  private onFrame(deltaSeconds: number): void {
    if (!this.isPlaying) return;

    this.epochAccumulator += deltaSeconds * this.epochsPerSecond;
    this.pulseCooldown -= deltaSeconds;

    const requestedSteps = Math.min(4, Math.floor(this.epochAccumulator));

    if (requestedSteps > 0) {
      const startMs = performance.now();
      let executed = 0;
      let snapshot: NetworkSnapshot = this.engine.getSnapshot();

      for (let i = 0; i < requestedSteps; i++) {
        snapshot = this.engine.stepEpoch(this.trainSamples, this.valSamples);
        this.recordHistory(snapshot);
        executed++;
        if (performance.now() - startMs >= FRAME_TRAINING_BUDGET_MS) break;
      }

      this.epochAccumulator = Math.max(0, this.epochAccumulator - executed);

      // Direct 60 FPS GPU buffer update (zero React re-renders)
      this.scene.updateSnapshot(snapshot, this.engine.getLayerStats());

      // Refresh dominant path live as weights evolve only when a node is click-selected
      if (this.selectedNode !== null) {
        this.currentDominantPath = this.engine.traceDominantPath(this.selectedNode, 2);
        this.scene.setDominantIsolation(this.currentDominantPath);
      }

      if (this.pulseCooldown <= 0) {
        this.scene.emitPulseWave(snapshot, 'train');
        this.pulseCooldown = PULSE_WAVE_INTERVAL_SEC;
      }

      const now = performance.now();
      if (now - this.lastHudSyncMs >= HUD_SYNC_INTERVAL_MS) {
        this.lastHudSyncMs = now;
        this.boundaryVersion += 1;
        this.refreshManifold3D();
        this.syncHudTelemetry(snapshot);
      }
    }
  }

  private recordHistory(snapshot: NetworkSnapshot): void {
    this.lossHistory.push({
      epoch: snapshot.epoch,
      loss: snapshot.loss,
      accuracy: snapshot.accuracy,
      valLoss: snapshot.valLoss,
      valAccuracy: snapshot.valAccuracy,
    });
    if (this.lossHistory.length > MAX_LOSS_HISTORY) {
      this.lossHistory.shift();
    }

    // Capture periodic lightweight weight checkpoints for Epoch Timeline Scrubber
    const ep = snapshot.epoch;
    const shouldCapture =
      ep === 1 ||
      ep === 3 ||
      (ep <= 50 && ep % 5 === 0) ||
      (ep > 50 && ep % 10 === 0);

    if (shouldCapture) {
      // If user scrubbed backward and resumed training, trim future checkpoints
      if (
        this.activeCheckpointIndex >= 0 &&
        this.activeCheckpointIndex < this.checkpoints.length - 1
      ) {
        this.checkpoints = this.checkpoints.slice(0, this.activeCheckpointIndex + 1);
      }

      const lastCp = this.checkpoints[this.checkpoints.length - 1];
      if (!lastCp || lastCp.epoch !== ep) {
        this.checkpoints.push(this.engine.exportCheckpoint());
        if (this.checkpoints.length > MAX_CHECKPOINTS) {
          // Keep epoch 0 anchor and drop the second oldest
          this.checkpoints.splice(1, 1);
        }
      }
      this.activeCheckpointIndex = this.checkpoints.length - 1;
    }
  }

  private syncHudTelemetry(snapshot: NetworkSnapshot): void {
    useSimStore.getState().patchTelemetry({
      epoch: snapshot.epoch,
      loss: snapshot.loss,
      accuracy: snapshot.accuracy,
      valLoss: snapshot.valLoss,
      valAccuracy: snapshot.valAccuracy,
      layerStats: this.engine.getLayerStats(),
      lossHistory: [...this.lossHistory],
      boundaryVersion: this.boundaryVersion,
      checkpointEpochs: this.checkpoints.map((c) => c.epoch),
      activeCheckpointIndex: this.activeCheckpointIndex,
      selectedNeuronDetail:
        this.selectedNode !== null
          ? this.engine.getNeuronDetail(this.selectedNode)
          : null,
      dominantPathSummary: this.currentDominantPath
        ? {
            topInputNode: this.currentDominantPath.topInputNode,
            pathEdgeCount: this.currentDominantPath.pathEdgeCount,
          }
        : null,
    });
  }

  private syncHudImmediate(): void {
    const snapshot = this.engine.getSnapshot();
    const topology = this.engine.getTopology();
    this.lastHudSyncMs = performance.now();

    useSimStore.getState().patchTelemetry({
      isPlaying: this.isPlaying,
      datasetId: this.datasetId,
      scalePreset: this.scalePreset,
      layerSizes: [...this.layerSizes],
      totalEdges: topology.totalEdges,
      activeEdges: this.engine.getActiveEdgeCount(),
      pruneRatio: this.engine.getPruneRatio(),
      mutedCount: this.engine.getMutedNodeCount(),
      optimizer: this.optimizer,
      dropoutRate: this.dropoutRate,
      residualConnections: this.residualConnections,
      manifoldEnabled: this.manifoldEnabled && this.dataset.inputSize === 2,
      l2Regularization: this.l2Regularization,
      noiseLevel: this.noiseLevel,
      layerSpread: this.layerSpread,
      hiddenActivation: this.hiddenActivation,
      learningRate: this.learningRate,
      epochsPerSecond: this.epochsPerSecond,
      epoch: snapshot.epoch,
      loss: snapshot.loss,
      accuracy: snapshot.accuracy,
      valLoss: snapshot.valLoss,
      valAccuracy: snapshot.valAccuracy,
      layerStats: this.engine.getLayerStats(),
      lossHistory: [...this.lossHistory],
      boundaryVersion: this.boundaryVersion,
      sampleCount: this.dataset.samples.length,
      checkpointEpochs: this.checkpoints.map((c) => c.epoch),
      activeCheckpointIndex: this.activeCheckpointIndex,
      shapeProbs: [...this.shapeProbs],
      selectedNode: this.selectedNode,
      hoveredNode: this.hoveredNode,
      selectedNeuronDetail:
        this.selectedNode !== null
          ? this.engine.getNeuronDetail(this.selectedNode)
          : null,
      dominantPathSummary: this.currentDominantPath
        ? {
            topInputNode: this.currentDominantPath.topInputNode,
            pathEdgeCount: this.currentDominantPath.pathEdgeCount,
          }
        : null,
    });
  }

  // --- Public Controls for HUD & Interaction ---

  public play(): void {
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.epochAccumulator = 0;
    this.syncHudImmediate();
  }

  public pause(): void {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    this.syncHudImmediate();
  }

  public togglePlay(): void {
    if (this.isPlaying) this.pause();
    else this.play();
  }

  public stepOnce(): void {
    this.isPlaying = false;
    const snapshot = this.engine.stepEpoch(this.trainSamples, this.valSamples);
    this.recordHistory(snapshot);
    this.boundaryVersion += 1;

    this.scene.updateSnapshot(snapshot, this.engine.getLayerStats());
    this.refreshDominantIsolation();
    this.scene.emitPulseWave(snapshot, 'train');
    this.syncHudImmediate();
  }

  public probeForward(): void {
    const sample =
      this.dataset.samples[this.probeCursor % this.dataset.samples.length];
    this.probeCursor += 1;
    if (!sample) return;

    this.engine.forwardAndSync(sample.inputs);
    const snapshot = this.engine.getSnapshot();
    this.scene.updateSnapshot(snapshot, this.engine.getLayerStats());
    this.refreshDominantIsolation();
    this.scene.emitPulseWave(snapshot, 'forward');
    this.syncHudImmediate();
  }

  /**
   * Feeds a live 2D coordinate (x, y) from the FIELD-2D canvas directly into
   * the 3D neural network, illuminating activations and emitting forward pulses.
   */
  public probePoint2D(x: number, y: number): number {
    this.probeInputBuffer[0] = x;
    this.probeInputBuffer[1] = y;

    const out = this.engine.forwardAndSync(this.probeInputBuffer);
    const prediction = out[0] ?? 0;
    const snapshot = this.engine.getSnapshot();
    this.scene.updateSnapshot(snapshot, this.engine.getLayerStats());

    const now = performance.now();
    if (now - this.lastProbePulseMs >= 140) {
      this.lastProbePulseMs = now;
      this.scene.emitPulseWave(snapshot, 'forward');
    }

    useSimStore.getState().patchTelemetry({
      probeReadout: { x, y, prediction },
      selectedNeuronDetail:
        this.selectedNode !== null
          ? this.engine.getNeuronDetail(this.selectedNode)
          : null,
    });

    return prediction;
  }

  public clearProbe(): void {
    if (useSimStore.getState().probeReadout !== null) {
      useSimStore.getState().patchTelemetry({ probeReadout: null });
    }
  }

  /**
   * Appends a user-painted 2D sample (class 1 or 0) directly into the active dataset
   * so the network learns and reshapes its decision boundary in real time.
   */
  public addCustomSample(x: number, y: number, label: 0 | 1): void {
    const sample: DataSample = {
      inputs: new Float32Array([x, y]),
      targets: new Float32Array([label]),
      label,
    };
    this.dataset.samples.push(sample);
    this.trainSamples.push(sample);
    this.boundaryVersion += 1;

    // Immediately fire a forward signal for the newly painted point
    this.probePoint2D(x, y);
    useSimStore.getState().patchTelemetry({
      boundaryVersion: this.boundaryVersion,
      sampleCount: this.dataset.samples.length,
    });
  }

  /**
   * Clears all samples on the 2D field so the user can paint a custom dataset from scratch.
   */
  public clearDatasetSamples(): void {
    this.dataset = {
      ...this.dataset,
      samples: [],
    };
    this.trainSamples = [];
    this.valSamples = [];
    this.lossHistory = [];
    this.boundaryVersion += 1;
    this.engine.reset();
    this.scene.updateSnapshot(
      this.engine.getSnapshot(),
      this.engine.getLayerStats()
    );
    this.syncHudImmediate();
  }

  public reset(): void {
    this.engine.reset();
    const firstSample = this.dataset.samples[0];
    if (firstSample) {
      this.engine.forwardAndSync(firstSample.inputs);
    }
    this.lossHistory = [];
    this.checkpoints = [this.engine.exportCheckpoint()];
    this.activeCheckpointIndex = 0;
    this.boundaryVersion += 1;
    this.epochAccumulator = 0;
    this.scene.updateSnapshot(
      this.engine.getSnapshot(),
      this.engine.getLayerStats()
    );
    this.refreshDominantIsolation();
    this.syncHudImmediate();
  }

  public setDataset(id: DatasetId): void {
    if (this.datasetId === id) return;
    const prevInputSize = this.dataset.inputSize;
    this.datasetId = id;
    this.dataset = generateDataset(id, undefined, this.noiseLevel);
    this.rebuildSplits();

    // Switch architecture cleanly when moving between 2D (2->1) and 8×8 (64->4)
    if (this.dataset.inputSize !== prevInputSize) {
      const meta = DATASET_META.find((m) => m.id === id);
      if (meta) {
        this.layerSizes = [...meta.recommendedLayers];
      }
      this.scalePreset = id === 'shapes' ? 'custom' : 'dense';
    }

    this.engine = this.createEngine();
    this.mountEngineToScene();
    this.syncHudImmediate();
  }

  public setScalePreset(presetId: ScalePresetId): void {
    const preset = SCALE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    this.scalePreset = presetId;
    const hidden = preset.layerSizes.slice(1, -1);
    this.layerSizes = [this.dataset.inputSize, ...hidden, this.dataset.outputSize];
    this.engine = this.createEngine();
    this.mountEngineToScene();
    this.syncHudImmediate();
  }

  /**
   * Feeds a user-drawn 8×8 pixel vector (64 floats) directly into the 3D network
   * and returns the 4 Softmax class probabilities (○, +, ×, □).
   */
  public probeGrid8x8(pixels: Float32Array): number[] {
    if (this.dataset.inputSize !== 64) return this.shapeProbs;
    const out = this.engine.forwardAndSync(pixels);
    this.shapeProbs = [out[0] ?? 0, out[1] ?? 0, out[2] ?? 0, out[3] ?? 0];

    const snapshot = this.engine.getSnapshot();
    this.scene.updateSnapshot(snapshot, this.engine.getLayerStats());

    const now = performance.now();
    if (now - this.lastProbePulseMs >= 130) {
      this.lastProbePulseMs = now;
      this.scene.emitPulseWave(snapshot, 'forward');
    }

    useSimStore.getState().patchTelemetry({
      shapeProbs: [...this.shapeProbs],
      selectedNeuronDetail:
        this.selectedNode !== null
          ? this.engine.getNeuronDetail(this.selectedNode)
          : null,
    });

    return this.shapeProbs;
  }

  /**
   * Time-travels the live 3D network to a historical training checkpoint.
   */
  public scrubToCheckpoint(index: number): void {
    const cp = this.checkpoints[index];
    if (!cp) return;
    this.isPlaying = false;
    this.activeCheckpointIndex = index;

    const snapshot = this.engine.restoreCheckpoint(cp);
    this.boundaryVersion += 1;
    this.scene.updateSnapshot(snapshot, this.engine.getLayerStats());
    this.refreshDominantIsolation();
    this.syncHudImmediate();
  }

  public setLayerSpread(multiplier: number): void {
    const clamped = Math.max(0.5, Math.min(2.0, multiplier));
    this.layerSpread = clamped;
    this.scene.setLayerSpread(clamped);
    this.syncHudImmediate();
  }

  public flyToLayer(layerIndex: number): void {
    this.scene.flyToLayer(layerIndex);
  }

  public setLayerSizes(nextSizes: number[]): void {
    const clampedHidden = nextSizes
      .slice(1, -1)
      .slice(0, 6)
      .map((n) => Math.max(2, Math.min(48, Math.round(n))));

    this.scalePreset = 'custom';
    this.layerSizes = [
      this.dataset.inputSize,
      ...clampedHidden,
      this.dataset.outputSize,
    ];
    this.engine = this.createEngine();
    this.mountEngineToScene();
    this.syncHudImmediate();
  }

  public setHiddenActivation(act: ActivationType): void {
    if (this.hiddenActivation === act) return;
    this.hiddenActivation = act;
    this.engine.updateHyperparameters({ hiddenActivation: act });
    this.syncHudImmediate();
  }

  public setOptimizer(opt: OptimizerType): void {
    if (this.optimizer === opt) return;
    this.optimizer = opt;
    this.engine.updateHyperparameters({ optimizer: opt });
    this.syncHudImmediate();
  }

  public setDropoutRate(rate: number): void {
    const clamped = Math.max(0, Math.min(0.5, rate));
    this.dropoutRate = clamped;
    this.engine.updateHyperparameters({ dropoutRate: clamped });
    this.syncHudImmediate();
  }

  public setL2Regularization(l2: number): void {
    const clamped = Math.max(0, Math.min(0.05, l2));
    this.l2Regularization = clamped;
    this.engine.updateHyperparameters({ l2Regularization: clamped });
    this.syncHudImmediate();
  }

  public setNoiseLevel(noise: number): void {
    const clamped = Math.max(0, Math.min(0.45, noise));
    if (Math.abs(this.noiseLevel - clamped) < 0.005) return;
    this.noiseLevel = clamped;
    this.dataset = generateDataset(this.datasetId, undefined, this.noiseLevel);
    this.rebuildSplits();
    const snapshot = this.engine.evaluateDataset(this.trainSamples, this.valSamples);
    this.boundaryVersion += 1;
    this.scene.updateSnapshot(snapshot, this.engine.getLayerStats());
    this.syncHudImmediate();
  }

  public setPruneRatio(ratio: number): void {
    this.engine.setPruneRatio(ratio);
    const snapshot = this.engine.evaluateDataset(this.trainSamples, this.valSamples);
    this.boundaryVersion += 1;
    this.scene.updateSnapshot(snapshot, this.engine.getLayerStats());
    this.refreshDominantIsolation();
    this.syncHudImmediate();
  }

  public toggleMuteNode(nodeIndex: number): void {
    this.engine.toggleMuteNode(nodeIndex);
    const snapshot = this.engine.evaluateDataset(this.trainSamples, this.valSamples);
    this.boundaryVersion += 1;
    this.scene.updateSnapshot(snapshot, this.engine.getLayerStats());
    this.refreshDominantIsolation();
    this.syncHudImmediate();
  }

  public clearMutedNodes(): void {
    this.engine.clearMutedNodes();
    const snapshot = this.engine.evaluateDataset(this.trainSamples, this.valSamples);
    this.boundaryVersion += 1;
    this.scene.updateSnapshot(snapshot, this.engine.getLayerStats());
    this.refreshDominantIsolation();
    this.syncHudImmediate();
  }

  public setLearningRate(lr: number): void {
    const clamped = Math.max(0.001, Math.min(0.2, lr));
    this.learningRate = clamped;
    this.engine.updateHyperparameters({ learningRate: clamped });
    this.syncHudImmediate();
  }

  public setEpochsPerSecond(eps: number): void {
    this.epochsPerSecond = Math.max(1, Math.min(60, Math.round(eps)));
    this.syncHudImmediate();
  }

  public setSelectedNode(nodeIndex: number | null): void {
    if (this.selectedNode === nodeIndex) return;
    this.selectedNode = nodeIndex;
    this.refreshDominantIsolation();
    if (nodeIndex !== null) {
      this.scene.emitPulseWave(this.engine.getSnapshot(), 'forward');
    }
    this.syncHudImmediate();
  }

  public setHoveredNode(nodeIndex: number | null): void {
    if (this.hoveredNode === nodeIndex) return;
    this.hoveredNode = nodeIndex;
    // Hover never dims or isolates the network — isolation is click-only for smooth navigation
    useSimStore.getState().patchTelemetry({
      hoveredNode: this.hoveredNode,
    });
  }

  private refreshDominantIsolation(): void {
    if (this.selectedNode === null) {
      this.currentDominantPath = null;
      this.scene.setDominantIsolation(null);
      return;
    }
    this.currentDominantPath = this.engine.traceDominantPath(this.selectedNode, 2);
    this.scene.setDominantIsolation(this.currentDominantPath);
  }

  public resetCamera(): void {
    this.scene.resetCamera();
  }

  public toggleResidualConnections(): void {
    this.residualConnections = !this.residualConnections;
    this.engine.updateHyperparameters({
      residualConnections: this.residualConnections,
    });
    this.scene.setResidualVisible(this.residualConnections);
    const snapshot = this.engine.evaluateDataset(this.trainSamples, this.valSamples);
    this.boundaryVersion += 1;
    this.scene.updateSnapshot(snapshot, this.engine.getLayerStats());
    this.refreshManifold3D();
    this.syncHudImmediate();
  }

  public toggleManifold(): void {
    this.manifoldEnabled = !this.manifoldEnabled;
    this.refreshManifold3D();
    this.syncHudImmediate();
  }

  private refreshManifold3D(): void {
    const show = this.manifoldEnabled && this.dataset.inputSize === 2;
    this.scene.setManifoldVisible(show);
    if (show) {
      this.engine.predictGrid2D(
        this.scene.getManifoldResolution(),
        this.dataset.domain,
        this.manifoldGridBuffer
      );
      this.scene.updateManifoldGrid(this.manifoldGridBuffer);
    }
  }

  public toggleBloom(): void {
    const next = !this.scene.isBloomEnabled();
    this.scene.setBloomEnabled(next);
    useSimStore.getState().patchTelemetry({ bloomEnabled: next });
  }

  public setLensMode(mode: SynapseLensMode): void {
    this.scene.setLensMode(mode);
    useSimStore.getState().patchTelemetry({ lensMode: mode });
  }

  public predictNodeField2D(
    layerIndex: number,
    localIndex: number,
    resolution: number,
    outBuffer: Float32Array
  ): void {
    this.engine.predictNodeGrid2D(
      layerIndex,
      localIndex,
      resolution,
      this.dataset.domain,
      outBuffer
    );
  }

  public getNodeReceptiveField8x8(
    layerIndex: number,
    localIndex: number,
    outBuffer: Float32Array
  ): boolean {
    return this.engine.getReceptiveField8x8(layerIndex, localIndex, outBuffer);
  }

  public getDataset(): Dataset {
    return this.dataset;
  }

  public predictDecisionBoundary(
    resolution: number,
    outBuffer: Float32Array
  ): void {
    this.engine.predictGrid2D(resolution, this.dataset.domain, outBuffer);
  }

  public dispose(): void {
    this.scene.setOnFrame(null);
    if (useSimStore.getState().bridge === this) {
      useSimStore.getState().setBridge(null);
    }
  }
}

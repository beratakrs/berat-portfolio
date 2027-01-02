import {
  activate,
  activateDerivative,
  sigmoid,
  softmaxInto,
} from './math/activations';
import {
  binaryCrossEntropy,
  categoricalCrossEntropy,
  clipGradient,
} from './math/losses';
import { createPRNG, gaussianRandom } from './math/prng';
import type { DataSample } from './datasets/types';
import type {
  ActivationType,
  DominantPathResult,
  EngineCheckpoint,
  LayerStat,
  NetworkConfig,
  NetworkSnapshot,
  NetworkTopology,
  NeuronDetail,
  WeightConnectionInfo,
} from './types';

/**
 * Pure TypeScript Multi-Layer Perceptron (MLP) engine.
 * Completely decoupled from React, DOM, and Three.js.
 * Uses flat Float32Array buffers for zero-allocation 60 FPS visual snapshots.
 */
export class NeuralEngine {
  private config: NetworkConfig;
  private topology: NetworkTopology;
  private rand: () => number;

  // Per-layer parameter & activation buffers (index 0 = input layer)
  private weights: Float32Array[] = [];
  private biases: Float32Array[] = [];
  // Adam first & second moment buffers
  private weightM: Float32Array[] = [];
  private weightV: Float32Array[] = [];
  private biasM: Float32Array[] = [];
  private biasV: Float32Array[] = [];
  private adamStep = 0;
  private weightGrads: Float32Array[] = [];
  private biasGrads: Float32Array[] = [];
  private preActivations: Float32Array[] = [];
  private activations: Float32Array[] = [];
  private deltas: Float32Array[] = [];

  // Scratch buffers for non-destructive grid inference
  private scratchPre: Float32Array[] = [];
  private scratchAct: Float32Array[] = [];
  private dropoutMasks: Float32Array[] = [];
  private neuronMaxAbsAct: Float32Array[] = [];
  private sampleOrder: Int32Array = new Int32Array(0);
  private absWeightScratch: Float32Array = new Float32Array(0);

  // Surgical experiment state (Phase 6)
  private pruneRatio = 0;
  private activeEdgeCount = 0;
  private mutedNodeCount = 0;

  // Zero-allocation snapshot exposed to 3D renderer
  private snapshot: NetworkSnapshot;

  constructor(config: NetworkConfig) {
    this.config = {
      l2Regularization: 0.0001,
      optimizer: 'adam',
      dropoutRate: 0,
      residualConnections: false,
      ...config,
      layerSizes: [...config.layerSizes],
    };
    this.rand = createPRNG(config.seed ?? Date.now());
    this.topology = this.computeTopology(this.config.layerSizes);
    this.activeEdgeCount = this.topology.totalEdges;
    this.absWeightScratch = new Float32Array(this.topology.totalEdges);
    this.snapshot = this.allocateSnapshot(this.topology);
    this.allocateLayerBuffers();
    this.initializeParameters();
    this.syncSnapshotBuffers();
  }

  private computeTopology(layerSizes: number[]): NetworkTopology {
    if (layerSizes.length < 2) {
      throw new Error('Network must have at least an input and output layer.');
    }

    const layerNodeOffsets: number[] = [];
    const layerEdgeOffsets: number[] = [];
    let totalNodes = 0;
    let totalEdges = 0;

    for (let l = 0; l < layerSizes.length; l++) {
      layerNodeOffsets.push(totalNodes);
      totalNodes += layerSizes[l]!;
      if (l > 0) {
        layerEdgeOffsets.push(totalEdges);
        totalEdges += layerSizes[l - 1]! * layerSizes[l]!;
      }
    }

    return {
      layerSizes: [...layerSizes],
      totalNodes,
      totalEdges,
      layerNodeOffsets,
      layerEdgeOffsets,
    };
  }

  private allocateSnapshot(topology: NetworkTopology): NetworkSnapshot {
    return {
      epoch: 0,
      loss: 0,
      accuracy: 0,
      valLoss: 0,
      valAccuracy: 0,
      activations: new Float32Array(topology.totalNodes),
      biases: new Float32Array(topology.totalNodes),
      weights: new Float32Array(topology.totalEdges),
      gradientMagnitudes: new Float32Array(topology.totalEdges),
      prunedEdges: new Uint8Array(topology.totalEdges),
      mutedNodes: new Uint8Array(topology.totalNodes),
    };
  }

  private allocateLayerBuffers(): void {
    const sizes = this.topology.layerSizes;
    const numLayers = sizes.length;

    this.weights = new Array(numLayers);
    this.biases = new Array(numLayers);
    this.weightM = new Array(numLayers);
    this.weightV = new Array(numLayers);
    this.biasM = new Array(numLayers);
    this.biasV = new Array(numLayers);
    this.weightGrads = new Array(numLayers);
    this.biasGrads = new Array(numLayers);
    this.preActivations = new Array(numLayers);
    this.activations = new Array(numLayers);
    this.deltas = new Array(numLayers);
    this.scratchPre = new Array(numLayers);
    this.scratchAct = new Array(numLayers);
    this.dropoutMasks = new Array(numLayers);
    this.neuronMaxAbsAct = new Array(numLayers);

    for (let l = 0; l < numLayers; l++) {
      const size = sizes[l]!;
      this.activations[l] = new Float32Array(size);
      this.preActivations[l] = new Float32Array(size);
      this.deltas[l] = new Float32Array(size);
      this.scratchPre[l] = new Float32Array(size);
      this.scratchAct[l] = new Float32Array(size);
      this.dropoutMasks[l] = new Float32Array(size).fill(1);
      this.neuronMaxAbsAct[l] = new Float32Array(size);

      if (l > 0) {
        const prevSize = sizes[l - 1]!;
        const edgeCount = prevSize * size;
        this.weights[l] = new Float32Array(edgeCount);
        this.biases[l] = new Float32Array(size);
        this.weightM[l] = new Float32Array(edgeCount);
        this.weightV[l] = new Float32Array(edgeCount);
        this.biasM[l] = new Float32Array(size);
        this.biasV[l] = new Float32Array(size);
        this.weightGrads[l] = new Float32Array(edgeCount);
        this.biasGrads[l] = new Float32Array(size);
      } else {
        this.weights[l] = new Float32Array(0);
        this.biases[l] = new Float32Array(0);
        this.weightM[l] = new Float32Array(0);
        this.weightV[l] = new Float32Array(0);
        this.biasM[l] = new Float32Array(0);
        this.biasV[l] = new Float32Array(0);
        this.weightGrads[l] = new Float32Array(0);
        this.biasGrads[l] = new Float32Array(0);
      }
    }
  }

  private initializeParameters(): void {
    const sizes = this.topology.layerSizes;
    const isRelu =
      this.config.hiddenActivation === 'relu' ||
      this.config.hiddenActivation === 'leaky_relu';

    for (let l = 1; l < sizes.length; l++) {
      const inSize = sizes[l - 1]!;
      const outSize = sizes[l]!;
      const w = this.weights[l]!;
      const b = this.biases[l]!;
      const isLast = l === sizes.length - 1;

      // He init for ReLU hidden layers, Xavier/Glorot for tanh/sigmoid/output
      const std =
        !isLast && isRelu
          ? Math.sqrt(2 / inSize)
          : Math.sqrt(2 / (inSize + outSize));

      for (let i = 0; i < w.length; i++) {
        w[i] = gaussianRandom(this.rand) * std;
      }

      const initBias = !isLast && isRelu ? 0.01 : 0;
      b.fill(initBias);
      this.weightM[l]!.fill(0);
      this.weightV[l]!.fill(0);
      this.biasM[l]!.fill(0);
      this.biasV[l]!.fill(0);
    }

    this.adamStep = 0;
    this.pruneRatio = 0;
    this.activeEdgeCount = this.topology.totalEdges;
    this.mutedNodeCount = 0;
    this.snapshot.epoch = 0;
    this.snapshot.loss = 0;
    this.snapshot.accuracy = 0;
    this.snapshot.valLoss = 0;
    this.snapshot.valAccuracy = 0;
    this.snapshot.activations.fill(0);
    this.snapshot.gradientMagnitudes.fill(0);
    this.snapshot.prunedEdges.fill(0);
    this.snapshot.mutedNodes.fill(0);
    for (let l = 0; l < sizes.length; l++) {
      this.neuronMaxAbsAct[l]!.fill(0);
    }
  }

  /**
   * Resets weights and training state with a fresh seed.
   */
  public reset(seed?: number): void {
    this.rand = createPRNG(seed ?? Math.floor(Math.random() * 1e9));
    this.initializeParameters();
    this.syncSnapshotBuffers();
  }

  /**
   * Dynamically updates hyperparameters without resetting weights.
   */
  public updateHyperparameters(
    patch: Partial<
      Pick<
        NetworkConfig,
        | 'learningRate'
        | 'momentum'
        | 'batchSize'
        | 'hiddenActivation'
        | 'l2Regularization'
        | 'optimizer'
        | 'dropoutRate'
        | 'residualConnections'
      >
    >
  ): void {
    this.config = { ...this.config, ...patch };
  }

  /**
   * Non-destructive magnitude pruning mask (Lottery Ticket exploration).
   * Masks out the weakest `ratio` (0..0.95) fraction of synaptic weights.
   */
  public setPruneRatio(ratio: number): number {
    const clamped = Math.max(0, Math.min(0.95, ratio));
    this.pruneRatio = clamped;
    this.recomputePruneMask();
    return this.activeEdgeCount;
  }

  public getPruneRatio(): number {
    return this.pruneRatio;
  }

  public getActiveEdgeCount(): number {
    return this.activeEdgeCount;
  }

  private recomputePruneMask(): void {
    const pruned = this.snapshot.prunedEdges;
    const totalEdges = this.topology.totalEdges;

    if (this.pruneRatio <= 0.001 || totalEdges === 0) {
      pruned.fill(0);
      this.activeEdgeCount = totalEdges;
      return;
    }

    const weights = this.snapshot.weights;
    for (let e = 0; e < totalEdges; e++) {
      this.absWeightScratch[e] = Math.abs(weights[e]!);
    }
    this.absWeightScratch.sort();

    const cutIndex = Math.min(
      totalEdges - 1,
      Math.floor(totalEdges * this.pruneRatio)
    );
    const threshold = this.absWeightScratch[cutIndex]!;

    let active = 0;
    for (let e = 0; e < totalEdges; e++) {
      if (Math.abs(weights[e]!) <= threshold) {
        pruned[e] = 1;
      } else {
        pruned[e] = 0;
        active++;
      }
    }
    this.activeEdgeCount = active;
  }

  /**
   * Toggles lesion/ablation mute on a hidden neuron (clamps its activation to 0).
   */
  public toggleMuteNode(nodeIndex: number): boolean {
    const { layerSizes, layerNodeOffsets, totalNodes } = this.topology;
    if (nodeIndex < 0 || nodeIndex >= totalNodes) return false;

    // Protect Input and Output layers from being muted
    const firstHiddenStart = layerNodeOffsets[1]!;
    const outputStart = layerNodeOffsets[layerSizes.length - 1]!;
    if (nodeIndex < firstHiddenStart || nodeIndex >= outputStart) return false;

    const nextMuted = this.snapshot.mutedNodes[nodeIndex] === 1 ? 0 : 1;
    this.snapshot.mutedNodes[nodeIndex] = nextMuted;
    this.mutedNodeCount += nextMuted === 1 ? 1 : -1;
    if (nextMuted === 1) {
      this.snapshot.activations[nodeIndex] = 0;
    }
    return nextMuted === 1;
  }

  public clearMutedNodes(): void {
    this.snapshot.mutedNodes.fill(0);
    this.mutedNodeCount = 0;
  }

  public getMutedNodeCount(): number {
    return this.mutedNodeCount;
  }

  /**
   * Non-destructively evaluates loss & accuracy on any sample subset
   * using scratch buffers (no dropout, honors pruning & muting).
   */
  public evaluateMetrics(samples: DataSample[]): { loss: number; accuracy: number } {
    const count = samples.length;
    if (count === 0) return { loss: 0, accuracy: 0 };

    const { layerSizes: sizes, layerNodeOffsets, layerEdgeOffsets } = this.topology;
    const numLayers = sizes.length;
    const hiddenAct = this.config.hiddenActivation;
    const isSigmoidOut = this.config.outputActivation === 'sigmoid';
    const pruned = this.snapshot.prunedEdges;
    const muted = this.snapshot.mutedNodes;
    const inScratch = this.scratchAct[0]!;
    const outScratch = this.scratchAct[numLayers - 1]!;

    let totalLoss = 0;
    let correct = 0;

    for (let s = 0; s < count; s++) {
      const sample = samples[s]!;
      inScratch.set(sample.inputs);

      for (let l = 1; l < numLayers; l++) {
        const inSize = sizes[l - 1]!;
        const outSize = sizes[l]!;
        const prevAct = this.scratchAct[l - 1]!;
        const w = this.weights[l]!;
        const b = this.biases[l]!;
        const z = this.scratchPre[l]!;
        const a = this.scratchAct[l]!;
        const nodeOffset = layerNodeOffsets[l]!;
        const edgeOffset = layerEdgeOffsets[l - 1]!;
        const isLast = l === numLayers - 1;
        const skipAct =
          this.config.residualConnections && !isLast && l >= 3
            ? this.scratchAct[l - 2]!
            : null;

        for (let o = 0; o < outSize; o++) {
          if (!isLast && muted[nodeOffset + o] === 1) {
            z[o] = 0;
            a[o] = 0;
            continue;
          }
          let sum = b[o]!;
          const rowOffset = o * inSize;
          for (let i = 0; i < inSize; i++) {
            if (pruned[edgeOffset + rowOffset + i] === 1) continue;
            sum += w[rowOffset + i]! * prevAct[i]!;
          }
          if (skipAct !== null && o < skipAct.length) {
            sum += 0.5 * skipAct[o]!;
          }
          z[o] = sum;
          if (!isLast) {
            a[o] = activate(sum, hiddenAct);
          } else if (isSigmoidOut) {
            a[o] = sigmoid(sum);
          }
        }
        if (isLast && !isSigmoidOut) {
          softmaxInto(z, a);
        }
      }

      if (isSigmoidOut) {
        const pred = outScratch[0]!;
        totalLoss += binaryCrossEntropy(pred, sample.targets[0]!);
        if ((pred >= 0.5 ? 1 : 0) === sample.label) correct++;
      } else {
        totalLoss += categoricalCrossEntropy(outScratch, sample.targets);
        let bestIdx = 0;
        let bestVal = -Infinity;
        for (let k = 0; k < outScratch.length; k++) {
          if (outScratch[k]! > bestVal) {
            bestVal = outScratch[k]!;
            bestIdx = k;
          }
        }
        if (bestIdx === sample.label) correct++;
      }
    }

    return {
      loss: totalLoss / count,
      accuracy: correct / count,
    };
  }

  public evaluateDataset(
    samples: DataSample[],
    valSamples?: DataSample[]
  ): NetworkSnapshot {
    if (samples.length === 0) return this.snapshot;
    let totalLoss = 0;
    let correct = 0;
    const isSigmoidOut = this.config.outputActivation === 'sigmoid';

    for (let s = 0; s < samples.length; s++) {
      const sample = samples[s]!;
      const out = this.forward(sample.inputs, false);
      if (isSigmoidOut) {
        const pred = out[0]!;
        totalLoss += binaryCrossEntropy(pred, sample.targets[0]!);
        if ((pred >= 0.5 ? 1 : 0) === sample.label) correct++;
      } else {
        totalLoss += categoricalCrossEntropy(out, sample.targets);
        let bestIdx = 0;
        let bestVal = -Infinity;
        for (let k = 0; k < out.length; k++) {
          if (out[k]! > bestVal) {
            bestVal = out[k]!;
            bestIdx = k;
          }
        }
        if (bestIdx === sample.label) correct++;
      }
    }

    this.snapshot.loss = totalLoss / samples.length;
    this.snapshot.accuracy = correct / samples.length;

    if (valSamples && valSamples.length > 0) {
      const valMetrics = this.evaluateMetrics(valSamples);
      this.snapshot.valLoss = valMetrics.loss;
      this.snapshot.valAccuracy = valMetrics.accuracy;
    } else {
      this.snapshot.valLoss = this.snapshot.loss;
      this.snapshot.valAccuracy = this.snapshot.accuracy;
    }

    this.syncActivationsOnly();
    return this.snapshot;
  }

  public getConfig(): NetworkConfig {
    return { ...this.config, layerSizes: [...this.config.layerSizes] };
  }

  public getTopology(): NetworkTopology {
    return this.topology;
  }

  public getSnapshot(): NetworkSnapshot {
    return this.snapshot;
  }

  /**
   * Captures a lightweight immutable copy of weights & biases for Epoch Timeline scrubbing.
   */
  public exportCheckpoint(): EngineCheckpoint {
    return {
      epoch: this.snapshot.epoch,
      loss: this.snapshot.loss,
      accuracy: this.snapshot.accuracy,
      weights: new Float32Array(this.snapshot.weights),
      biases: new Float32Array(this.snapshot.biases),
    };
  }

  /**
   * Restores a historical checkpoint into the live layer buffers (Epoch Scrubber).
   */
  public restoreCheckpoint(cp: EngineCheckpoint): NetworkSnapshot {
    const { layerSizes, layerNodeOffsets, layerEdgeOffsets } = this.topology;
    if (
      cp.weights.length !== this.topology.totalEdges ||
      cp.biases.length !== this.topology.totalNodes
    ) {
      return this.snapshot;
    }

    for (let l = 1; l < layerSizes.length; l++) {
      const edgeOff = layerEdgeOffsets[l - 1]!;
      const nodeOff = layerNodeOffsets[l]!;
      const w = this.weights[l]!;
      const b = this.biases[l]!;

      w.set(cp.weights.subarray(edgeOff, edgeOff + w.length));
      b.set(cp.biases.subarray(nodeOff, nodeOff + b.length));
    }

    this.snapshot.epoch = cp.epoch;
    this.snapshot.loss = cp.loss;
    this.snapshot.accuracy = cp.accuracy;
    this.syncSnapshotBuffers();
    if (this.pruneRatio > 0.001) {
      this.recomputePruneMask();
    }
    return this.snapshot;
  }

  /**
   * Runs forward propagation for a single input vector, honoring pruned weights,
   * muted (ablated) hidden neurons, and optional inverted training dropout.
   */
  public forward(inputs: Float32Array, isTraining = false): Float32Array {
    const { layerSizes, layerNodeOffsets, layerEdgeOffsets } = this.topology;
    const numLayers = layerSizes.length;
    const pruned = this.snapshot.prunedEdges;
    const muted = this.snapshot.mutedNodes;
    const dropoutRate = isTraining ? (this.config.dropoutRate ?? 0) : 0;
    const keepProb = 1 - dropoutRate;
    const invKeep = dropoutRate > 0 ? 1 / keepProb : 1;

    const inputAct = this.activations[0]!;
    inputAct.set(inputs);

    for (let l = 1; l < numLayers; l++) {
      const inSize = layerSizes[l - 1]!;
      const outSize = layerSizes[l]!;
      const prevAct = this.activations[l - 1]!;
      const w = this.weights[l]!;
      const b = this.biases[l]!;
      const z = this.preActivations[l]!;
      const a = this.activations[l]!;
      const dropMask = this.dropoutMasks[l]!;
      const nodeOffset = layerNodeOffsets[l]!;
      const edgeOffset = layerEdgeOffsets[l - 1]!;
      const isLast = l === numLayers - 1;
      const skipAct =
        this.config.residualConnections && !isLast && l >= 3
          ? this.activations[l - 2]!
          : null;

      for (let o = 0; o < outSize; o++) {
        if (!isLast && muted[nodeOffset + o] === 1) {
          z[o] = 0;
          a[o] = 0;
          dropMask[o] = 0;
          continue;
        }

        let sum = b[o]!;
        const rowOffset = o * inSize;
        for (let i = 0; i < inSize; i++) {
          const edgeIdx = edgeOffset + rowOffset + i;
          if (pruned[edgeIdx] === 1) continue;
          sum += w[rowOffset + i]! * prevAct[i]!;
        }
        if (skipAct !== null && o < skipAct.length) {
          sum += 0.5 * skipAct[o]!;
        }
        z[o] = sum;

        if (!isLast) {
          let actVal = activate(sum, this.config.hiddenActivation);
          if (dropoutRate > 0) {
            if (this.rand() < dropoutRate) {
              dropMask[o] = 0;
              actVal = 0;
            } else {
              dropMask[o] = invKeep;
              actVal *= invKeep;
            }
          } else {
            dropMask[o] = 1;
          }
          a[o] = actVal;
        } else if (this.config.outputActivation === 'sigmoid') {
          a[o] = sigmoid(sum);
        }
      }

      if (isLast && this.config.outputActivation === 'softmax') {
        softmaxInto(z, a);
      }
    }

    return this.activations[numLayers - 1]!;
  }

  /**
   * Runs a single forward pass and updates the snapshot activations immediately
   * (useful for live interactive probing).
   */
  public forwardAndSync(inputs: Float32Array): Float32Array {
    const out = this.forward(inputs);
    this.syncActivationsOnly();
    return out;
  }

  /**
   * Executes one full training epoch over the provided training samples and
   * optionally evaluates generalization on a held-out validation split.
   */
  public stepEpoch(
    samples: DataSample[],
    valSamples?: DataSample[]
  ): NetworkSnapshot {
    const sampleCount = samples.length;
    if (sampleCount === 0) return this.snapshot;

    const sizes = this.topology.layerSizes;
    const numLayers = sizes.length;
    for (let l = 1; l < numLayers - 1; l++) {
      this.neuronMaxAbsAct[l]!.fill(0);
    }

    if (this.sampleOrder.length !== sampleCount) {
      this.sampleOrder = new Int32Array(sampleCount);
      for (let i = 0; i < sampleCount; i++) this.sampleOrder[i] = i;
    }

    // Fisher-Yates in-place shuffle
    for (let i = sampleCount - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1));
      const tmp = this.sampleOrder[i]!;
      this.sampleOrder[i] = this.sampleOrder[j]!;
      this.sampleOrder[j] = tmp;
    }

    const batchSize = Math.max(1, Math.min(this.config.batchSize, sampleCount));
    const lr = this.config.learningRate;
    const momentum = this.config.momentum;
    const l2 = this.config.l2Regularization ?? 0.0001;
    const hiddenAct: ActivationType = this.config.hiddenActivation;

    let totalLoss = 0;
    let correctCount = 0;

    for (let start = 0; start < sampleCount; start += batchSize) {
      const end = Math.min(start + batchSize, sampleCount);
      const actualBatch = end - start;

      // Zero gradient accumulators
      for (let l = 1; l < numLayers; l++) {
        this.weightGrads[l]!.fill(0);
        this.biasGrads[l]!.fill(0);
      }

      for (let s = start; s < end; s++) {
        const sample = samples[this.sampleOrder[s]!]!;
        const output = this.forward(sample.inputs, true);

        // Track peak absolute activation per hidden neuron for Dead ReLU / dead neuron diagnostics
        for (let l = 1; l < numLayers - 1; l++) {
          const actL = this.activations[l]!;
          const maxL = this.neuronMaxAbsAct[l]!;
          for (let i = 0; i < actL.length; i++) {
            const av = Math.abs(actL[i]!);
            if (av > maxL[i]!) maxL[i] = av;
          }
        }

        // Loss & Accuracy
        if (this.config.outputActivation === 'sigmoid') {
          const pred = output[0]!;
          const target = sample.targets[0]!;
          totalLoss += binaryCrossEntropy(pred, target);
          if ((pred >= 0.5 ? 1 : 0) === sample.label) {
            correctCount++;
          }
        } else {
          totalLoss += categoricalCrossEntropy(output, sample.targets);
          let bestIdx = 0;
          let bestVal = -Infinity;
          for (let k = 0; k < output.length; k++) {
            if (output[k]! > bestVal) {
              bestVal = output[k]!;
              bestIdx = k;
            }
          }
          if (bestIdx === sample.label) correctCount++;
        }

        // Output layer delta: (a - y) for both Sigmoid+BCE and Softmax+CCE
        const lastLayer = numLayers - 1;
        const lastDelta = this.deltas[lastLayer]!;
        const lastAct = this.activations[lastLayer]!;
        for (let o = 0; o < sizes[lastLayer]!; o++) {
          lastDelta[o] = lastAct[o]! - sample.targets[o]!;
        }

        // Backpropagate deltas through hidden layers (honoring muted, pruned & dropout)
        const pruned = this.snapshot.prunedEdges;
        const muted = this.snapshot.mutedNodes;
        for (let l = lastLayer - 1; l >= 1; l--) {
          const curSize = sizes[l]!;
          const nextSize = sizes[l + 1]!;
          const nextW = this.weights[l + 1]!;
          const nextDelta = this.deltas[l + 1]!;
          const curDelta = this.deltas[l]!;
          const curZ = this.preActivations[l]!;
          const curA = this.activations[l]!;
          const curDrop = this.dropoutMasks[l]!;
          const curNodeOffset = this.topology.layerNodeOffsets[l]!;
          const nextEdgeOffset = this.topology.layerEdgeOffsets[l]!;
          const skipTargetDelta =
            this.config.residualConnections && l + 2 < lastLayer
              ? this.deltas[l + 2]!
              : null;

          for (let i = 0; i < curSize; i++) {
            if (muted[curNodeOffset + i] === 1 || curDrop[i] === 0) {
              curDelta[i] = 0;
              continue;
            }
            let errSum = 0;
            for (let o = 0; o < nextSize; o++) {
              const localEdge = o * curSize + i;
              if (pruned[nextEdgeOffset + localEdge] === 1) continue;
              errSum += nextW[localEdge]! * nextDelta[o]!;
            }
            if (skipTargetDelta !== null && i < skipTargetDelta.length) {
              errSum += 0.5 * skipTargetDelta[i]!;
            }
            curDelta[i] =
              errSum *
              activateDerivative(curZ[i]!, curA[i]!, hiddenAct) *
              curDrop[i]!;
          }
        }

        // Accumulate gradients
        for (let l = 1; l < numLayers; l++) {
          const inSize = sizes[l - 1]!;
          const outSize = sizes[l]!;
          const prevAct = this.activations[l - 1]!;
          const delta = this.deltas[l]!;
          const wGrad = this.weightGrads[l]!;
          const bGrad = this.biasGrads[l]!;

          for (let o = 0; o < outSize; o++) {
            const d = delta[o]!;
            bGrad[o] = bGrad[o]! + d;
            const rowOffset = o * inSize;
            for (let i = 0; i < inSize; i++) {
              wGrad[rowOffset + i] = wGrad[rowOffset + i]! + d * prevAct[i]!;
            }
          }
        }
      }

      // Apply mini-batch optimizer (Adam or SGD+Momentum) with gradient clipping
      const useSgd = this.config.optimizer === 'sgd';
      this.adamStep += 1;
      const beta1 = Math.max(0, Math.min(0.99, momentum));
      const beta2 = 0.999;
      const eps = 1e-8;
      const invBc1 = 1 / (1 - Math.pow(beta1, this.adamStep));
      const invBc2 = 1 / (1 - Math.pow(beta2, this.adamStep));
      const invBatch = 1 / actualBatch;
      const gradMags = this.snapshot.gradientMagnitudes;
      const pruned = this.snapshot.prunedEdges;

      for (let l = 1; l < numLayers; l++) {
        const w = this.weights[l]!;
        const b = this.biases[l]!;
        const wm = this.weightM[l]!;
        const wv = this.weightV[l]!;
        const bm = this.biasM[l]!;
        const bv = this.biasV[l]!;
        const wg = this.weightGrads[l]!;
        const bg = this.biasGrads[l]!;
        const edgeOffset = this.topology.layerEdgeOffsets[l - 1]!;

        for (let idx = 0; idx < w.length; idx++) {
          if (pruned[edgeOffset + idx] === 1) {
            gradMags[edgeOffset + idx] = 0;
            continue;
          }
          const g = clipGradient(wg[idx]! * invBatch + l2 * w[idx]!);

          if (useSgd) {
            const vel = beta1 * wm[idx]! - lr * g;
            wm[idx] = vel;
            w[idx] = w[idx]! + vel;
          } else {
            const m = beta1 * wm[idx]! + (1 - beta1) * g;
            const v = beta2 * wv[idx]! + (1 - beta2) * g * g;
            wm[idx] = m;
            wv[idx] = v;

            const mHat = m * invBc1;
            const vHat = v * invBc2;
            w[idx] = w[idx]! - (lr * mHat) / (Math.sqrt(vHat) + eps);
          }

          const prevMag = gradMags[edgeOffset + idx]!;
          gradMags[edgeOffset + idx] = prevMag * 0.7 + Math.abs(g) * 0.3;
        }

        for (let o = 0; o < b.length; o++) {
          const g = clipGradient(bg[o]! * invBatch);
          if (useSgd) {
            const vel = beta1 * bm[o]! - lr * g;
            bm[o] = vel;
            b[o] = b[o]! + vel;
          } else {
            const m = beta1 * bm[o]! + (1 - beta1) * g;
            const v = beta2 * bv[o]! + (1 - beta2) * g * g;
            bm[o] = m;
            bv[o] = v;

            const mHat = m * invBc1;
            const vHat = v * invBc2;
            b[o] = b[o]! - (lr * mHat) / (Math.sqrt(vHat) + eps);
          }
        }
      }
    }

    this.snapshot.epoch += 1;
    this.snapshot.loss = totalLoss / sampleCount;
    this.snapshot.accuracy = correctCount / sampleCount;

    if (valSamples && valSamples.length > 0) {
      const valMetrics = this.evaluateMetrics(valSamples);
      this.snapshot.valLoss = valMetrics.loss;
      this.snapshot.valAccuracy = valMetrics.accuracy;
    } else {
      this.snapshot.valLoss = this.snapshot.loss;
      this.snapshot.valAccuracy = this.snapshot.accuracy;
    }

    this.syncSnapshotBuffers();

    return this.snapshot;
  }

  /**
   * Non-destructively evaluates the 2D Feature Map (Receptive Field) of ANY
   * specific hidden or output neuron across the 2D coordinate domain.
   */
  public predictNodeGrid2D(
    targetLayer: number,
    targetLocalIndex: number,
    resolution: number,
    domain: [number, number],
    outBuffer: Float32Array
  ): void {
    const { layerSizes: sizes, layerNodeOffsets, layerEdgeOffsets } = this.topology;
    const numLayers = sizes.length;
    if (
      sizes[0] !== 2 ||
      targetLayer < 1 ||
      targetLayer >= numLayers ||
      targetLocalIndex < 0 ||
      targetLocalIndex >= sizes[targetLayer]!
    ) {
      outBuffer.fill(0);
      return;
    }

    const [minVal, maxVal] = domain;
    const span = maxVal - minVal;
    const hiddenAct = this.config.hiddenActivation;
    const isSoftmax = this.config.outputActivation === 'softmax';
    const pruned = this.snapshot.prunedEdges;
    const muted = this.snapshot.mutedNodes;
    const inputScratch = this.scratchAct[0]!;
    const targetAct = this.scratchAct[targetLayer]!;

    for (let row = 0; row < resolution; row++) {
      const y = maxVal - (row / (resolution - 1)) * span;
      for (let col = 0; col < resolution; col++) {
        const x = minVal + (col / (resolution - 1)) * span;
        inputScratch[0] = x;
        inputScratch[1] = y;

        // Early-exit forward pass stopping at targetLayer
        for (let l = 1; l <= targetLayer; l++) {
          const inSize = sizes[l - 1]!;
          const outSize = sizes[l]!;
          const prevAct = this.scratchAct[l - 1]!;
          const w = this.weights[l]!;
          const b = this.biases[l]!;
          const z = this.scratchPre[l]!;
          const a = this.scratchAct[l]!;
          const nodeOffset = layerNodeOffsets[l]!;
          const edgeOffset = layerEdgeOffsets[l - 1]!;
          const isLast = l === numLayers - 1;
          const skipAct =
            this.config.residualConnections && !isLast && l >= 3
              ? this.scratchAct[l - 2]!
              : null;

          for (let o = 0; o < outSize; o++) {
            if (!isLast && muted[nodeOffset + o] === 1) {
              z[o] = 0;
              a[o] = 0;
              continue;
            }
            let sum = b[o]!;
            const rowOffset = o * inSize;
            for (let i = 0; i < inSize; i++) {
              if (pruned[edgeOffset + rowOffset + i] === 1) continue;
              sum += w[rowOffset + i]! * prevAct[i]!;
            }
            if (skipAct !== null && o < skipAct.length) {
              sum += 0.5 * skipAct[o]!;
            }
            z[o] = sum;
            if (!isLast) {
              a[o] = activate(sum, hiddenAct);
            } else if (!isSoftmax) {
              a[o] = sigmoid(sum);
            }
          }

          if (isLast && isSoftmax) {
            softmaxInto(z, a);
          }
        }

        outBuffer[row * resolution + col] = targetAct[targetLocalIndex]!;
      }
    }
  }

  /**
   * Computes an interpretable 8×8 (64-pixel) linear receptive field template for
   * any neuron in the 8×8 shapes network by back-projecting weights to the input grid.
   */
  public getReceptiveField8x8(
    targetLayer: number,
    targetLocalIndex: number,
    outBuffer: Float32Array
  ): boolean {
    const { layerSizes: sizes, layerEdgeOffsets } = this.topology;
    if (
      sizes[0] !== 64 ||
      targetLayer < 1 ||
      targetLayer >= sizes.length ||
      targetLocalIndex < 0 ||
      targetLocalIndex >= sizes[targetLayer]! ||
      outBuffer.length < 64
    ) {
      return false;
    }

    const pruned = this.snapshot.prunedEdges;
    let cur = new Float32Array(sizes[targetLayer]!);
    cur[targetLocalIndex] = 1.0;

    for (let l = targetLayer; l >= 1; l--) {
      const inSize = sizes[l - 1]!;
      const outSize = sizes[l]!;
      const w = this.weights[l]!;
      const edgeOff = layerEdgeOffsets[l - 1]!;
      const next = new Float32Array(inSize);

      for (let o = 0; o < outSize; o++) {
        const coeff = cur[o]!;
        if (Math.abs(coeff) < 1e-6) continue;
        const rowOff = o * inSize;
        for (let i = 0; i < inSize; i++) {
          if (pruned[edgeOff + rowOff + i] === 1) continue;
          next[i] = next[i]! + coeff * w[rowOff + i]!;
        }
      }
      cur = next;
    }

    outBuffer.set(cur.subarray(0, 64));
    return true;
  }

  /**
   * Non-destructively evaluates the 2D decision boundary onto `outBuffer`
   * (length = resolution * resolution, row-major top-to-bottom).
   */
  public predictGrid2D(
    resolution: number,
    domain: [number, number],
    outBuffer: Float32Array
  ): void {
    const [minVal, maxVal] = domain;
    const span = maxVal - minVal;
    const { layerSizes: sizes, layerNodeOffsets, layerEdgeOffsets } = this.topology;
    const numLayers = sizes.length;
    const hiddenAct = this.config.hiddenActivation;
    const isSoftmax = this.config.outputActivation === 'softmax';
    const pruned = this.snapshot.prunedEdges;
    const muted = this.snapshot.mutedNodes;

    const inputScratch = this.scratchAct[0]!;
    const outScratch = this.scratchAct[numLayers - 1]!;

    for (let row = 0; row < resolution; row++) {
      // Top row = +maxVal (canvas Y goes down, math Y goes up)
      const y = maxVal - (row / (resolution - 1)) * span;
      for (let col = 0; col < resolution; col++) {
        const x = minVal + (col / (resolution - 1)) * span;
        inputScratch[0] = x;
        inputScratch[1] = y;

        for (let l = 1; l < numLayers; l++) {
          const inSize = sizes[l - 1]!;
          const outSize = sizes[l]!;
          const prevAct = this.scratchAct[l - 1]!;
          const w = this.weights[l]!;
          const b = this.biases[l]!;
          const z = this.scratchPre[l]!;
          const a = this.scratchAct[l]!;
          const nodeOffset = layerNodeOffsets[l]!;
          const edgeOffset = layerEdgeOffsets[l - 1]!;
          const isLast = l === numLayers - 1;
          const skipAct =
            this.config.residualConnections && !isLast && l >= 3
              ? this.scratchAct[l - 2]!
              : null;

          for (let o = 0; o < outSize; o++) {
            if (!isLast && muted[nodeOffset + o] === 1) {
              z[o] = 0;
              a[o] = 0;
              continue;
            }
            let sum = b[o]!;
            const rowOffset = o * inSize;
            for (let i = 0; i < inSize; i++) {
              if (pruned[edgeOffset + rowOffset + i] === 1) continue;
              sum += w[rowOffset + i]! * prevAct[i]!;
            }
            if (skipAct !== null && o < skipAct.length) {
              sum += 0.5 * skipAct[o]!;
            }
            z[o] = sum;
            if (!isLast) {
              a[o] = activate(sum, hiddenAct);
            } else if (!isSoftmax) {
              a[o] = sigmoid(sum);
            }
          }
          if (isLast && isSoftmax) {
            softmaxInto(z, a);
          }
        }

        outBuffer[row * resolution + col] = outScratch[0]!;
      }
    }
  }

  /**
   * Returns detailed activation, bias, and incoming/outgoing weights for a neuron
   * identified by its global node index.
   */
  public getNeuronDetail(nodeIndex: number): NeuronDetail | null {
    if (nodeIndex < 0 || nodeIndex >= this.topology.totalNodes) return null;

    const { layerSizes, layerNodeOffsets, layerEdgeOffsets } = this.topology;
    let layerIndex = 0;
    for (let l = 0; l < layerSizes.length; l++) {
      const start = layerNodeOffsets[l]!;
      const end = start + layerSizes[l]!;
      if (nodeIndex >= start && nodeIndex < end) {
        layerIndex = l;
        break;
      }
    }

    const indexInLayer = nodeIndex - layerNodeOffsets[layerIndex]!;
    const incoming: WeightConnectionInfo[] = [];
    const outgoing: WeightConnectionInfo[] = [];

    if (layerIndex > 0) {
      const prevSize = layerSizes[layerIndex - 1]!;
      const prevNodeOffset = layerNodeOffsets[layerIndex - 1]!;
      const edgeBase = layerEdgeOffsets[layerIndex - 1]!;
      const w = this.weights[layerIndex]!;
      const rowOffset = indexInLayer * prevSize;

      for (let i = 0; i < prevSize; i++) {
        const edgeIdx = edgeBase + rowOffset + i;
        incoming.push({
          edgeIndex: edgeIdx,
          peerNodeIndex: prevNodeOffset + i,
          peerLayerIndex: layerIndex - 1,
          peerIndexInLayer: i,
          weight: w[rowOffset + i]!,
          pruned: this.snapshot.prunedEdges[edgeIdx] === 1,
        });
      }
    }

    if (layerIndex < layerSizes.length - 1) {
      const curSize = layerSizes[layerIndex]!;
      const nextSize = layerSizes[layerIndex + 1]!;
      const nextNodeOffset = layerNodeOffsets[layerIndex + 1]!;
      const edgeBase = layerEdgeOffsets[layerIndex]!;
      const nextW = this.weights[layerIndex + 1]!;

      for (let o = 0; o < nextSize; o++) {
        const localIdx = o * curSize + indexInLayer;
        const edgeIdx = edgeBase + localIdx;
        outgoing.push({
          edgeIndex: edgeIdx,
          peerNodeIndex: nextNodeOffset + o,
          peerLayerIndex: layerIndex + 1,
          peerIndexInLayer: o,
          weight: nextW[localIdx]!,
          pruned: this.snapshot.prunedEdges[edgeIdx] === 1,
        });
      }
    }

    return {
      nodeIndex,
      layerIndex,
      indexInLayer,
      activation: this.snapshot.activations[nodeIndex]!,
      bias: this.snapshot.biases[nodeIndex]!,
      muted: this.snapshot.mutedNodes[nodeIndex] === 1,
      incoming,
      outgoing,
    };
  }

  /**
   * Traces the dominant end-to-end signal highway passing through `focusNode`,
   * walking backward to the Input layer and forward to the Output layer by
   * highest effective contribution |w_ij * a_i| (or |w_ij| when idle).
   */
  public traceDominantPath(
    focusNode: number,
    branchingFactor = 2
  ): DominantPathResult | null {
    if (focusNode < 0 || focusNode >= this.topology.totalNodes) return null;

    const { layerSizes, layerNodeOffsets, layerEdgeOffsets, totalNodes, totalEdges } =
      this.topology;
    const numLayers = layerSizes.length;

    let focusLayer = 0;
    for (let l = 0; l < numLayers; l++) {
      const start = layerNodeOffsets[l]!;
      const end = start + layerSizes[l]!;
      if (focusNode >= start && focusNode < end) {
        focusLayer = l;
        break;
      }
    }

    const pathNodes = new Uint8Array(totalNodes);
    const pathEdges = new Uint8Array(totalEdges);
    const neighborNodes = new Uint8Array(totalNodes);
    const neighborEdges = new Uint8Array(totalEdges);

    pathNodes[focusNode] = 1;
    let pathEdgeCount = 0;

    // Mark direct 1-hop incoming & outgoing neighbors
    const focusLocal = focusNode - layerNodeOffsets[focusLayer]!;
    if (focusLayer > 0) {
      const prevSize = layerSizes[focusLayer - 1]!;
      const prevOffset = layerNodeOffsets[focusLayer - 1]!;
      const edgeBase = layerEdgeOffsets[focusLayer - 1]!;
      const rowOffset = focusLocal * prevSize;
      for (let i = 0; i < prevSize; i++) {
        neighborNodes[prevOffset + i] = 1;
        neighborEdges[edgeBase + rowOffset + i] = 1;
      }
    }
    if (focusLayer < numLayers - 1) {
      const curSize = layerSizes[focusLayer]!;
      const nextSize = layerSizes[focusLayer + 1]!;
      const nextOffset = layerNodeOffsets[focusLayer + 1]!;
      const edgeBase = layerEdgeOffsets[focusLayer]!;
      for (let o = 0; o < nextSize; o++) {
        neighborNodes[nextOffset + o] = 1;
        neighborEdges[edgeBase + o * curSize + focusLocal] = 1;
      }
    }

    // Helper: pick top-K scored indices
    const pickTopK = (
      scores: Array<{ idx: number; edgeIdx: number; score: number }>,
      k: number
    ) => {
      scores.sort((a, b) => b.score - a.score);
      return scores.slice(0, k);
    };

    // Walk BACKWARD from focusLayer down to Input (layer 0)
    let frontier: number[] = [focusNode];
    const inputScores = new Float32Array(layerSizes[0]!);

    for (let l = focusLayer; l >= 1; l--) {
      const prevSize = layerSizes[l - 1]!;
      const prevOffset = layerNodeOffsets[l - 1]!;
      const curOffset = layerNodeOffsets[l]!;
      const edgeBase = layerEdgeOffsets[l - 1]!;
      const w = this.weights[l]!;
      const prevAct = this.activations[l - 1]!;
      const nextFrontierSet = new Set<number>();

      // Narrow branching slightly as we get further so the highway stays readable
      const k = l === focusLayer ? branchingFactor : Math.max(1, branchingFactor - 1);

      for (const nodeIdx of frontier) {
        const localOut = nodeIdx - curOffset;
        const rowOffset = localOut * prevSize;
        const candidates: Array<{ idx: number; edgeIdx: number; score: number }> = [];

        for (let i = 0; i < prevSize; i++) {
          const edgeIdx = edgeBase + rowOffset + i;
          if (
            this.snapshot.prunedEdges[edgeIdx] === 1 ||
            this.snapshot.mutedNodes[prevOffset + i] === 1
          ) {
            continue;
          }
          const weight = Math.abs(w[rowOffset + i]!);
          const actBoost = 0.25 + Math.abs(prevAct[i]!);
          candidates.push({
            idx: prevOffset + i,
            edgeIdx,
            score: weight * actBoost,
          });
        }

        const chosen = pickTopK(candidates, k);
        for (const c of chosen) {
          pathNodes[c.idx] = 1;
          if (pathEdges[c.edgeIdx] === 0) {
            pathEdges[c.edgeIdx] = 1;
            pathEdgeCount++;
          }
          nextFrontierSet.add(c.idx);
          if (l === 1) {
            inputScores[c.idx - prevOffset] =
              inputScores[c.idx - prevOffset]! + c.score;
          }
        }
      }
      frontier = Array.from(nextFrontierSet);
    }

    // Determine dominant input node
    let topInputNode: number | null = focusLayer === 0 ? focusNode : null;
    if (focusLayer > 0) {
      let bestScore = -1;
      for (let i = 0; i < inputScores.length; i++) {
        if (inputScores[i]! > bestScore) {
          bestScore = inputScores[i]!;
          topInputNode = i;
        }
      }
    }

    // Walk FORWARD from focusLayer up to Output (layer numLayers - 1)
    frontier = [focusNode];
    for (let l = focusLayer; l < numLayers - 1; l++) {
      const curSize = layerSizes[l]!;
      const nextSize = layerSizes[l + 1]!;
      const curOffset = layerNodeOffsets[l]!;
      const nextOffset = layerNodeOffsets[l + 1]!;
      const edgeBase = layerEdgeOffsets[l]!;
      const nextW = this.weights[l + 1]!;
      const curAct = this.activations[l]!;
      const nextFrontierSet = new Set<number>();

      const k = l === focusLayer ? branchingFactor : Math.max(1, branchingFactor - 1);

      for (const nodeIdx of frontier) {
        const localIn = nodeIdx - curOffset;
        const actBoost = 0.25 + Math.abs(curAct[localIn]!);
        const candidates: Array<{ idx: number; edgeIdx: number; score: number }> = [];

        for (let o = 0; o < nextSize; o++) {
          const localEdge = o * curSize + localIn;
          const edgeIdx = edgeBase + localEdge;
          if (
            this.snapshot.prunedEdges[edgeIdx] === 1 ||
            this.snapshot.mutedNodes[nextOffset + o] === 1
          ) {
            continue;
          }
          candidates.push({
            idx: nextOffset + o,
            edgeIdx,
            score: Math.abs(nextW[localEdge]!) * actBoost,
          });
        }

        const chosen = pickTopK(candidates, k);
        for (const c of chosen) {
          pathNodes[c.idx] = 1;
          if (pathEdges[c.edgeIdx] === 0) {
            pathEdges[c.edgeIdx] = 1;
            pathEdgeCount++;
          }
          nextFrontierSet.add(c.idx);
        }
      }
      frontier = Array.from(nextFrontierSet);
    }

    return {
      focusNode,
      pathNodes,
      pathEdges,
      neighborNodes,
      neighborEdges,
      topInputNode,
      pathEdgeCount,
    };
  }

  /**
   * Computes per-layer activation and weight magnitude stats for Semantic Zoom overlays.
   */
  public getLayerStats(): LayerStat[] {
    const { layerSizes: sizes, layerNodeOffsets, layerEdgeOffsets } = this.topology;
    const stats: LayerStat[] = [];
    const gradMags = this.snapshot.gradientMagnitudes;
    const muted = this.snapshot.mutedNodes;
    const hasTrained = this.snapshot.epoch > 0;

    for (let l = 0; l < sizes.length; l++) {
      const act = this.activations[l]!;
      let sumAct = 0;
      for (let i = 0; i < act.length; i++) sumAct += Math.abs(act[i]!);

      let meanWeight = 0;
      let meanGradNorm = 0;
      if (l > 0) {
        const w = this.weights[l]!;
        let sumW = 0;
        for (let i = 0; i < w.length; i++) sumW += Math.abs(w[i]!);
        meanWeight = w.length > 0 ? sumW / w.length : 0;

        const edgeOff = layerEdgeOffsets[l - 1]!;
        let sumG = 0;
        for (let i = 0; i < w.length; i++) sumG += gradMags[edgeOff + i]!;
        meanGradNorm = w.length > 0 ? sumG / w.length : 0;
      }

      let deadNeuronRatio = 0;
      if (hasTrained && l > 0 && l < sizes.length - 1) {
        const maxL = this.neuronMaxAbsAct[l]!;
        const nodeOff = layerNodeOffsets[l]!;
        let aliveEligible = 0;
        let deadCount = 0;
        for (let i = 0; i < maxL.length; i++) {
          if (muted[nodeOff + i] === 1) continue;
          aliveEligible++;
          if (maxL[i]! <= 1e-4) deadCount++;
        }
        deadNeuronRatio = aliveEligible > 0 ? deadCount / aliveEligible : 0;
      }

      stats.push({
        layerIndex: l,
        nodeCount: sizes[l]!,
        meanAbsActivation: act.length > 0 ? sumAct / act.length : 0,
        meanAbsWeight: meanWeight,
        meanGradNorm,
        deadNeuronRatio,
      });
    }

    return stats;
  }

  private syncActivationsOnly(): void {
    const { layerSizes, layerNodeOffsets } = this.topology;
    for (let l = 0; l < layerSizes.length; l++) {
      this.snapshot.activations.set(this.activations[l]!, layerNodeOffsets[l]!);
    }
  }

  private syncSnapshotBuffers(): void {
    const { layerSizes, layerNodeOffsets, layerEdgeOffsets } = this.topology;
    for (let l = 0; l < layerSizes.length; l++) {
      const nodeOffset = layerNodeOffsets[l]!;
      this.snapshot.activations.set(this.activations[l]!, nodeOffset);
      if (l > 0) {
        this.snapshot.biases.set(this.biases[l]!, nodeOffset);
        this.snapshot.weights.set(this.weights[l]!, layerEdgeOffsets[l - 1]!);
      }
    }
  }
}

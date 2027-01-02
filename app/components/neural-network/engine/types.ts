export type ActivationType = 'tanh' | 'sigmoid' | 'relu' | 'leaky_relu';
export type OutputActivationType = 'sigmoid' | 'softmax';
export type OptimizerType = 'adam' | 'sgd';
export type SynapseLensMode = 'weights' | 'gradient' | 'signal';
export type DatasetId = 'circles' | 'spiral' | 'xor' | 'shapes';
export type ScalePresetId = 'compact' | 'dense' | 'macro';

export interface NetworkConfig {
  /** Number of neurons per layer, e.g. [2, 20, 28, 20, 12, 1] */
  layerSizes: number[];
  hiddenActivation: ActivationType;
  outputActivation: OutputActivationType;
  optimizer?: OptimizerType;
  dropoutRate?: number;
  residualConnections?: boolean;
  learningRate: number;
  momentum: number;
  batchSize: number;
  l2Regularization?: number;
  seed?: number;
}

export interface NetworkTopology {
  layerSizes: number[];
  totalNodes: number;
  totalEdges: number;
  /** Starting index in flat node buffers for each layer */
  layerNodeOffsets: number[];
  /** Starting index in flat edge buffers for each weight matrix (layer l -> l+1) */
  layerEdgeOffsets: number[];
}

/**
 * Zero-allocation snapshot exposed by NeuralEngine.
 * TypedArrays are mutated in place on every forward/training step
 * so Three.js BufferAttributes can read them directly at 60 FPS.
 */
export interface NetworkSnapshot {
  epoch: number;
  loss: number;
  accuracy: number;
  /** Validation split loss (equals loss if no validation set provided) */
  valLoss: number;
  /** Validation split accuracy (equals accuracy if no validation set provided) */
  valAccuracy: number;
  /** Flat activation per neuron across all layers */
  activations: Float32Array;
  /** Flat bias per neuron (0 for input layer) */
  biases: Float32Array;
  /** Flat weights across all connections, row-major [outIdx * inSize + inIdx] */
  weights: Float32Array;
  /** Smoothed magnitude of recent gradients per connection (for signal pulse intensity) */
  gradientMagnitudes: Float32Array;
  /** 1 = connection pruned (masked out), 0 = active */
  prunedEdges: Uint8Array;
  /** 1 = neuron muted/ablated (clamped to 0), 0 = active */
  mutedNodes: Uint8Array;
}

export interface WeightConnectionInfo {
  edgeIndex: number;
  peerNodeIndex: number;
  peerLayerIndex: number;
  peerIndexInLayer: number;
  weight: number;
  pruned: boolean;
}

export interface NeuronDetail {
  nodeIndex: number;
  layerIndex: number;
  indexInLayer: number;
  activation: number;
  bias: number;
  muted: boolean;
  incoming: WeightConnectionInfo[];
  outgoing: WeightConnectionInfo[];
}

/**
 * End-to-end sub-network & dominant signal path traced from a selected neuron
 * backward to the Input layer and forward to the Output layer.
 */
export interface DominantPathResult {
  focusNode: number;
  /** 1 = part of dominant end-to-end pathway, 0 = otherwise */
  pathNodes: Uint8Array;
  /** 1 = edge on dominant end-to-end pathway, 0 = otherwise */
  pathEdges: Uint8Array;
  /** 1 = direct 1-hop neighbor of focusNode */
  neighborNodes: Uint8Array;
  /** 1 = direct 1-hop edge of focusNode */
  neighborEdges: Uint8Array;
  /** Input node index (0..inputSize-1) with highest traced influence */
  topInputNode: number | null;
  /** Number of edges in the traced dominant pathway */
  pathEdgeCount: number;
}

export interface LayerStat {
  layerIndex: number;
  nodeCount: number;
  meanAbsActivation: number;
  meanAbsWeight: number;
  /** Average smoothed incoming gradient magnitude for this layer */
  meanGradNorm: number;
  /** Fraction (0..1) of non-muted hidden neurons with near-zero activation across the last epoch */
  deadNeuronRatio: number;
}

export interface EngineCheckpoint {
  epoch: number;
  loss: number;
  accuracy: number;
  weights: Float32Array;
  biases: Float32Array;
}

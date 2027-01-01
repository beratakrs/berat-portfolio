import { create } from 'zustand';
import type {
  ActivationType,
  DatasetId,
  NeuronDetail,
  OptimizerType,
  ScalePresetId,
} from 'app/components/neural-network/engine';
import type { SimulationBridge } from './SimulationBridge';

export interface LossHistoryPoint {
  epoch: number;
  loss: number;
  accuracy: number;
}

export interface DominantPathSummary {
  topInputNode: number | null;
  pathEdgeCount: number;
}

export interface ProbeReadout {
  x: number;
  y: number;
  prediction: number;
}

export interface SimStoreState {
  // Non-reactive handle to the live simulation controller
  bridge: SimulationBridge | null;

  // Training & architecture configuration
  isPlaying: boolean;
  datasetId: DatasetId;
  scalePreset: ScalePresetId | 'custom';
  layerSizes: number[];
  totalEdges: number;
  activeEdges: number;
  pruneRatio: number;
  mutedCount: number;
  optimizer: OptimizerType;
  dropoutRate: number;
  layerSpread: number;
  hiddenActivation: ActivationType;
  learningRate: number;
  epochsPerSecond: number;

  // Throttled live telemetry (max ~10 Hz)
  epoch: number;
  loss: number;
  accuracy: number;
  lossHistory: LossHistoryPoint[];
  boundaryVersion: number;
  sampleCount: number;

  // Epoch Timeline Scrubber & 8×8 Shape Softmax readouts
  checkpointEpochs: number[];
  activeCheckpointIndex: number;
  shapeProbs: number[];

  // Node inspection, Dominant Path & 2D Live Probe state
  selectedNode: number | null;
  hoveredNode: number | null;
  selectedNeuronDetail: NeuronDetail | null;
  dominantPathSummary: DominantPathSummary | null;
  probeReadout: ProbeReadout | null;

  // Internal setters called by SimulationBridge
  setBridge: (bridge: SimulationBridge | null) => void;
  patchTelemetry: (patch: Partial<SimStoreState>) => void;
}

export const useSimStore = create<SimStoreState>((set) => ({
  bridge: null,

  isPlaying: true,
  datasetId: 'circles',
  scalePreset: 'dense',
  layerSizes: [2, 20, 28, 20, 12, 1],
  totalEdges: 1412,
  activeEdges: 1412,
  pruneRatio: 0,
  mutedCount: 0,
  optimizer: 'adam',
  dropoutRate: 0,
  layerSpread: 1.0,
  hiddenActivation: 'tanh',
  learningRate: 0.018,
  epochsPerSecond: 10,

  epoch: 0,
  loss: 0,
  accuracy: 0,
  lossHistory: [],
  boundaryVersion: 0,
  sampleCount: 240,

  checkpointEpochs: [],
  activeCheckpointIndex: -1,
  shapeProbs: [0.25, 0.25, 0.25, 0.25],

  selectedNode: null,
  hoveredNode: null,
  selectedNeuronDetail: null,
  dominantPathSummary: null,
  probeReadout: null,

  setBridge: (bridge) => set({ bridge }),
  patchTelemetry: (patch) => set(patch),
}));

export { NeuralEngine } from './NeuralEngine';
export {
  DATASET_META,
  DATASET_REGISTRY,
  SCALE_PRESETS,
  generateDataset,
  splitDatasetSamples,
} from './datasets/registry';
export type { ScalePreset } from './datasets/registry';
export type {
  Dataset,
  DatasetGeneratorFn,
  DatasetMeta,
  DataSample,
} from './datasets/types';
export { SHAPE_LABELS } from './datasets/shapes';
export type {
  ActivationType,
  DatasetId,
  DominantPathResult,
  EngineCheckpoint,
  LayerStat,
  NetworkConfig,
  NetworkSnapshot,
  NetworkTopology,
  NeuronDetail,
  OptimizerType,
  OutputActivationType,
  ScalePresetId,
  SynapseLensMode,
  WeightConnectionInfo,
} from './types';

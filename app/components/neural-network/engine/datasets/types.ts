import type { DatasetId } from '../types';

export interface DataSample {
  inputs: Float32Array;
  targets: Float32Array;
  /** Discrete class label (0 or 1 for binary classification) */
  label: number;
}

export interface Dataset {
  id: DatasetId;
  name: string;
  description: string;
  inputSize: number;
  outputSize: number;
  samples: DataSample[];
  /** Input coordinate bounds [min, max] for 2D decision boundary rendering */
  domain: [number, number];
}

export interface DatasetMeta {
  id: DatasetId;
  name: string;
  shortLabel: string;
  description: string;
  recommendedLayers: number[];
}

export type DatasetGeneratorFn = (
  sampleCount?: number,
  noise?: number,
  seed?: number
) => Dataset;

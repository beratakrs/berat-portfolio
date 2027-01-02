import type { DatasetId, ScalePresetId } from '../types';
import { createPRNG } from '../math/prng';
import { generateCirclesDataset } from './circles';
import { generateShapesDataset } from './shapes';
import { generateSpiralDataset } from './spiral';
import { generateXorDataset } from './xor';
import type { DataSample, Dataset, DatasetGeneratorFn, DatasetMeta } from './types';

export const DATASET_REGISTRY: Record<DatasetId, DatasetGeneratorFn> = {
  circles: generateCirclesDataset,
  spiral: generateSpiralDataset,
  xor: generateXorDataset,
  shapes: generateShapesDataset,
};

export interface ScalePreset {
  id: ScalePresetId;
  label: string;
  layerSizes: number[];
}

export const SCALE_PRESETS: ScalePreset[] = [
  { id: 'compact', label: 'STD', layerSizes: [2, 10, 12, 8, 1] },
  { id: 'dense', label: 'DENSE', layerSizes: [2, 20, 28, 20, 12, 1] },
  { id: 'macro', label: 'MACRO', layerSizes: [2, 28, 40, 32, 20, 1] },
];

export const DATASET_META: DatasetMeta[] = [
  {
    id: 'circles',
    name: 'Concentric Circles',
    shortLabel: 'Halka',
    description: 'İç içe iki halka — doğrusal olmayan sınıflandırma',
    recommendedLayers: [2, 20, 28, 20, 12, 1],
  },
  {
    id: 'spiral',
    name: 'Twin Spiral',
    shortLabel: 'Spiral',
    description: 'Çift sarmal — derin gizli katman gerektiren zorlu problem',
    recommendedLayers: [2, 24, 32, 24, 16, 1],
  },
  {
    id: 'xor',
    name: 'XOR Quadrants',
    shortLabel: 'XOR',
    description: 'Dört kadranlı klasik XOR mantık problemi',
    recommendedLayers: [2, 16, 22, 16, 10, 1],
  },
  {
    id: 'shapes',
    name: '8×8 Shape Grid',
    shortLabel: '8×8',
    description: '64 pikselli çizim ızgarası — 4 sınıflı şekil tanıma',
    recommendedLayers: [64, 24, 16, 4],
  },
];

export function generateDataset(
  id: DatasetId,
  sampleCount?: number,
  noise?: number,
  seed?: number
): Dataset {
  return DATASET_REGISTRY[id](sampleCount, noise, seed);
}

/**
 * Deterministically partitions samples into class-stratified Train & Validation splits
 * so every class is proportionally represented in both subsets.
 */
export function splitDatasetSamples(
  samples: DataSample[],
  trainRatio = 0.8,
  seed = 1337
): { train: DataSample[]; val: DataSample[] } {
  const groups = new Map<number, DataSample[]>();
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i]!;
    let list = groups.get(s.label);
    if (!list) {
      list = [];
      groups.set(s.label, list);
    }
    list.push(s);
  }

  const rand = createPRNG(seed);
  const train: DataSample[] = [];
  const val: DataSample[] = [];

  for (const list of Array.from(groups.values())) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = copy[i]!;
      copy[i] = copy[j]!;
      copy[j] = tmp;
    }
    const splitIdx = Math.max(1, Math.min(copy.length - 1, Math.round(copy.length * trainRatio)));
    for (let i = 0; i < copy.length; i++) {
      if (i < splitIdx) train.push(copy[i]!);
      else val.push(copy[i]!);
    }
  }

  return { train, val };
}

import { createPRNG, gaussianRandom } from '../math/prng';
import type { DataSample, Dataset } from './types';

/**
 * Concentric Circles: inner disc (class 1) surrounded by outer ring (class 0).
 * Non-linearly separable — clearly demonstrates the role of hidden layers.
 */
export function generateCirclesDataset(
  sampleCount = 240,
  noise = 0.06,
  seed = 42
): Dataset {
  const rand = createPRNG(seed);
  const samples: DataSample[] = [];
  const half = Math.floor(sampleCount / 2);

  for (let i = 0; i < sampleCount; i++) {
    const isInner = i < half;
    const angle = rand() * Math.PI * 2;
    const radius = isInner
      ? Math.sqrt(rand()) * 0.42
      : 0.68 + rand() * 0.24;

    const x = Math.cos(angle) * radius + gaussianRandom(rand) * noise;
    const y = Math.sin(angle) * radius + gaussianRandom(rand) * noise;
    const label = isInner ? 1 : 0;

    samples.push({
      inputs: new Float32Array([x, y]),
      targets: new Float32Array([label]),
      label,
    });
  }

  return {
    id: 'circles',
    name: 'Concentric Circles',
    description: 'İç içe iki halka — doğrusal olmayan sınıflandırma',
    inputSize: 2,
    outputSize: 1,
    samples,
    domain: [-1.15, 1.15],
  };
}

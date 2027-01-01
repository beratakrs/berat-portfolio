import { createPRNG, gaussianRandom } from '../math/prng';
import type { DataSample, Dataset } from './types';

/**
 * Two-arm Archimedean Spiral — classic deep MLP benchmark.
 */
export function generateSpiralDataset(
  sampleCount = 260,
  noise = 0.045,
  seed = 108
): Dataset {
  const rand = createPRNG(seed);
  const samples: DataSample[] = [];
  const half = Math.floor(sampleCount / 2);

  for (let arm = 0; arm < 2; arm++) {
    for (let i = 0; i < half; i++) {
      const t = i / half;
      const r = 0.12 + t * 0.85;
      const theta = t * 2.25 * Math.PI + arm * Math.PI;

      const x = r * Math.cos(theta) + gaussianRandom(rand) * noise;
      const y = r * Math.sin(theta) + gaussianRandom(rand) * noise;

      samples.push({
        inputs: new Float32Array([x, y]),
        targets: new Float32Array([arm]),
        label: arm,
      });
    }
  }

  return {
    id: 'spiral',
    name: 'Twin Spiral',
    description: 'Çift sarmal — derin gizli katman gerektiren zorlu problem',
    inputSize: 2,
    outputSize: 1,
    samples,
    domain: [-1.15, 1.15],
  };
}

import { createPRNG, gaussianRandom } from '../math/prng';
import type { DataSample, Dataset } from './types';

/**
 * Classic 2D XOR problem across four quadrants.
 */
export function generateXorDataset(
  sampleCount = 200,
  noise = 0.12,
  seed = 7
): Dataset {
  const rand = createPRNG(seed);
  const samples: DataSample[] = [];
  const centers: Array<[number, number, number]> = [
    [0.55, 0.55, 1],
    [-0.55, -0.55, 1],
    [0.55, -0.55, 0],
    [-0.55, 0.55, 0],
  ];

  for (let i = 0; i < sampleCount; i++) {
    const [cx, cy, label] = centers[i % 4]!;
    const x = cx + gaussianRandom(rand) * noise;
    const y = cy + gaussianRandom(rand) * noise;

    samples.push({
      inputs: new Float32Array([x, y]),
      targets: new Float32Array([label]),
      label,
    });
  }

  return {
    id: 'xor',
    name: 'XOR Quadrants',
    description: 'Dört kadranlı klasik XOR mantık problemi',
    inputSize: 2,
    outputSize: 1,
    samples,
    domain: [-1.15, 1.15],
  };
}

import { createPRNG, gaussianRandom } from '../math/prng';
import type { DataSample, Dataset } from './types';

export const SHAPE_LABELS = ['○', '+', '×', '□'] as const;

/**
 * Generates an 8×8 (64-input) 4-class geometric shape recognition dataset:
 * Class 0: ○ (Ring), Class 1: + (Plus), Class 2: × (Cross), Class 3: □ (Square)
 * Includes random shifts, scale jitter, and noise so the MLP generalizes to user sketches.
 */
export function generateShapesDataset(
  sampleCount = 240,
  noise = 0.08,
  seed = 777
): Dataset {
  const rand = createPRNG(seed);
  const samples: DataSample[] = [];
  const perClass = Math.floor(sampleCount / 4);

  for (let cls = 0; cls < 4; cls++) {
    for (let s = 0; s < perClass; s++) {
      const grid = new Float32Array(64);
      const cx = 3.5 + (rand() - 0.5) * 1.1;
      const cy = 3.5 + (rand() - 0.5) * 1.1;
      const radius = 2.25 + (rand() - 0.5) * 0.55;
      const thickness = 0.68 + rand() * 0.25;

      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          const dx = x - cx;
          const dy = y - cy;
          let val = 0;

          if (cls === 0) {
            // ○ Ring
            const dist = Math.hypot(dx, dy);
            val = Math.abs(dist - radius) <= thickness ? 1 : 0;
          } else if (cls === 1) {
            // + Plus
            const inVert = Math.abs(dx) <= thickness && Math.abs(dy) <= radius + 0.5;
            const inHoriz = Math.abs(dy) <= thickness && Math.abs(dx) <= radius + 0.5;
            val = inVert || inHoriz ? 1 : 0;
          } else if (cls === 2) {
            // × Diagonal X
            const d1 = Math.abs(dx - dy) * 0.7071;
            const d2 = Math.abs(dx + dy) * 0.7071;
            const inBounds = Math.max(Math.abs(dx), Math.abs(dy)) <= radius + 0.4;
            val = inBounds && (d1 <= thickness || d2 <= thickness) ? 1 : 0;
          } else {
            // □ Square frame
            const cheb = Math.max(Math.abs(dx), Math.abs(dy));
            val = Math.abs(cheb - radius) <= thickness ? 1 : 0;
          }

          const noisy = val + gaussianRandom(rand) * noise;
          grid[y * 8 + x] = Math.max(0, Math.min(1, noisy));
        }
      }

      const targets = new Float32Array(4);
      targets[cls] = 1;

      samples.push({
        inputs: grid,
        targets,
        label: cls,
      });
    }
  }

  return {
    id: 'shapes',
    name: '8×8 Shape Grid',
    description: '64 pikselli ızgara üzerinde ○, +, ×, □ şekil tanıma (4 sınıf)',
    inputSize: 64,
    outputSize: 4,
    samples,
    domain: [0, 1],
  };
}

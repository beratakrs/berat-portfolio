import type { ActivationType } from '../types';

const LEAKY_ALPHA = 0.05;

export function sigmoid(x: number): number {
  const clamped = x < -20 ? -20 : x > 20 ? 20 : x;
  return 1 / (1 + Math.exp(-clamped));
}

export function activate(x: number, type: ActivationType): number {
  switch (type) {
    case 'tanh':
      return Math.tanh(x);
    case 'sigmoid':
      return sigmoid(x);
    case 'relu':
      return x > 0 ? x : 0;
    case 'leaky_relu':
      return x > 0 ? x : LEAKY_ALPHA * x;
  }
}

/**
 * Computes derivative f'(z) given the pre-activation z and post-activation a = f(z).
 */
export function activateDerivative(
  z: number,
  a: number,
  type: ActivationType
): number {
  switch (type) {
    case 'tanh':
      return 1 - a * a;
    case 'sigmoid':
      return a * (1 - a);
    case 'relu':
      return z > 0 ? 1 : 0;
    case 'leaky_relu':
      return z > 0 ? 1 : LEAKY_ALPHA;
  }
}

/**
 * Numerically stable Softmax written into `out` buffer (zero allocation).
 */
export function softmaxInto(
  logits: Float32Array,
  out: Float32Array
): void {
  let maxVal = -Infinity;
  for (let i = 0; i < logits.length; i++) {
    const val = logits[i]!;
    if (val > maxVal) maxVal = val;
  }

  let sum = 0;
  for (let i = 0; i < logits.length; i++) {
    const e = Math.exp(logits[i]! - maxVal);
    out[i] = e;
    sum += e;
  }

  const invSum = sum > 0 ? 1 / sum : 1 / logits.length;
  for (let i = 0; i < out.length; i++) {
    out[i] = out[i]! * invSum;
  }
}

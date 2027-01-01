const EPS = 1e-7;

export function binaryCrossEntropy(pred: number, target: number): number {
  const p = pred < EPS ? EPS : pred > 1 - EPS ? 1 - EPS : pred;
  return -(target * Math.log(p) + (1 - target) * Math.log(1 - p));
}

export function categoricalCrossEntropy(
  preds: Float32Array,
  targets: Float32Array
): number {
  let loss = 0;
  for (let i = 0; i < preds.length; i++) {
    const t = targets[i]!;
    if (t > 0) {
      const p = preds[i]!;
      const clamped = p < EPS ? EPS : p;
      loss -= t * Math.log(clamped);
    }
  }
  return loss;
}

export function clipGradient(value: number, limit = 5.0): number {
  if (Number.isNaN(value)) return 0;
  if (value > limit) return limit;
  if (value < -limit) return -limit;
  return value;
}

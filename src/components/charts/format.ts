/**
 * Display helpers. Data values are IEEE floats parsed from JSON; `JSON.stringify`
 * round-trips every figure in the cost-router file back to the literal that was
 * stored (no trailing zeros added, no binary noise). Axis ticks are a separate,
 * coarser formatting and must not be used for a measured value.
 */

/** The number as it survives a JSON round-trip. This is the full figure. */
export function exactNum(n: number): string {
  return JSON.stringify(n);
}

/** Full dollar figure, `$` plus {@link exactNum}. Zero stays `$0`. */
export function exactUsd(n: number): string {
  if (n === 0) return '$0';
  const sign = n < 0 ? '-' : '';
  return `${sign}$${exactNum(Math.abs(n))}`;
}

/** Scale ticks only, e.g. 0 → `$0`, 0.02 → `$0.02`. Not for data labels. */
export function axisUsd(n: number): string {
  if (n === 0) return '$0';
  return `$${n.toFixed(2)}`;
}

/** Scale ticks only, e.g. 0.8 → `0.80`, 1 → `1.00`. */
export function axisRate(n: number): string {
  return n.toFixed(2);
}

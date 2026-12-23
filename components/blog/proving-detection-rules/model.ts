/**
 * The small models behind the figures of "Detection rules you can prove".
 *
 * Every verdict a figure shows is computed here, from the events on the screen. This is not
 * opentide's engine: each function below models one rule of the post, and nothing else.
 */

/* ------- a baseline that holds the row it judges ------- */

export interface Baseline {
  mean: number;
  /** The sample deviation, as Splunk's `stdev` computes it. */
  deviation: number;
  threshold: number;
  alerts: boolean;
}

export const SIGMAS = 3;
export const FLOOR = 20;

export function meanAndDeviation(values: readonly number[]): [number, number] {
  const n = values.length;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const squares = values.reduce((a, b) => a + (b - mean) ** 2, 0);
  return [mean, n > 1 ? Math.sqrt(squares / (n - 1)) : 0];
}

/** `writes > 20 and writes >= mean + 3 * deviation`, over all the slots or over the other slots. */
export function judge(quiet: readonly number[], now: number, leaveOut: boolean): Baseline {
  const [mean, deviation] = meanAndDeviation(leaveOut ? quiet : [...quiet, now]);
  const threshold = mean + SIGMAS * deviation;
  return { mean, deviation, threshold, alerts: now > FLOOR && now >= threshold };
}

/** The most deviations one of n values can be above their mean: (n - 1) / √n. */
export function ceiling(n: number): number {
  return (n - 1) / Math.sqrt(n);
}

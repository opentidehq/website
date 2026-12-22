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

/* ------- two events: every pair of times ------- */

export const HOUR = 60;
export type PairQuery = 'bin' | 'ordered' | 'span';

/** The contract: the registry write first, the process at most an hour later. Times are minutes. */
export function pairOwed(write: number, start: number): boolean {
  return start >= write && start - write <= HOUR;
}

export function pairAlerts(query: PairQuery, write: number, start: number): boolean {
  if (query === 'span') return pairOwed(write, start);
  const sameHour = Math.floor(write / HOUR) === Math.floor(start / HOUR);
  return sameHour && (query === 'bin' || start >= write);
}

/* ------- a burst of failures, then a sign-in ------- */

export const BURST = 20;
export const WINDOW = 600;
export const GAP = 1800;

export interface SignIn {
  /** Seconds. */
  t: number;
  ok: boolean;
}

export type BurstQuery = 'bins' | 'overlap' | 'sliding';

const failures = (trace: readonly SignIn[]) =>
  trace
    .filter((e) => !e.ok)
    .map((e) => e.t)
    .sort((a, b) => a - b);

const signedInAfter = (trace: readonly SignIn[], last: number) =>
  trace.some((e) => e.ok && e.t >= last && e.t <= last + GAP);

/** The contract, for one account: 20 failures within ten minutes, then a sign-in within thirty. */
export function burstOwed(trace: readonly SignIn[]): boolean {
  const f = failures(trace);
  return f.some(
    (t, i) => f.filter((u, j) => j <= i && t - u <= WINDOW).length >= BURST && signedInAfter(trace, t),
  );
}

/** What each version of the query does with one account's events. */
export function burstAlerts(query: BurstQuery, trace: readonly SignIn[]): boolean {
  const f = failures(trace);
  if (query === 'sliding') {
    return f.some((t, i) => i >= BURST - 1 && t - f[i - BURST + 1] <= WINDOW && signedInAfter(trace, t));
  }
  return (query === 'bins' ? [0] : [0, WINDOW / 2]).some((shift) => {
    const bins = new Map<number, number[]>();
    for (const t of f) {
      const bin = Math.floor((t + shift) / WINDOW);
      bins.set(bin, [...(bins.get(bin) ?? []), t]);
    }
    return [...bins.values()].some((b) => b.length >= BURST && signedInAfter(trace, b[b.length - 1]));
  });
}

/** One more failure after the sign-in: none, in the same stretch as the burst's last one, or in the next. */
export type After = 'none' | 'same' | 'next';

export interface Case {
  /** Failures in each of the three five-minute stretches a ten-minute window can touch. */
  counts: [number, number, number];
  /** Where the window starts, in seconds from a bin's edge. */
  start: number;
  after: After;
  trace: SignIn[];
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const spread = (n: number, from: number, to: number) =>
  Array.from({ length: n }, (_, i) => Math.round(from + ((i + 0.5) * (to - from)) / n));

/** A folded case, unfolded into a trace of real events. */
export function unfold(counts: Case['counts'], start: number, after: After): SignIn[] {
  const edges = [start, start + 60, start + 360, start + 660];
  const ends = [edges[1], edges[2], start + WINDOW];
  const final = counts.findLastIndex((n) => n > 0);
  // The last stretch keeps room for the sign-in, and for the failure that may follow it.
  const f = counts.flatMap((n, i) => spread(n, edges[i], i === final ? mix(edges[i], ends[i], 0.7) : ends[i]));
  const last = f[f.length - 1];
  const trace: SignIn[] = f.map((t) => ({ t, ok: false }));
  const room = ends[final] - last;
  trace.push({ t: last + room * 0.3, ok: true });
  if (after === 'same') trace.push({ t: last + room * 0.8, ok: false });
  if (after === 'next') trace.push({ t: edges[final + 1] + 5, ok: false });
  return trace;
}

/**
 * What is left of every possible trace once it is folded for this rule: which stretch each of the
 * twenty failures is in, on which side of the bins' edges the window lies, and whether a failure
 * follows the sign-in, and where. Every case holds an attack, so together they settle whether one can be
 * missed, which is half of the contract. How many accounts, runs and other events there were no longer matters.
 */
export function cases(): Case[] {
  const all: Case[] = [];
  for (const start of [240, 540]) {
    for (let a = 0; a <= BURST; a++) {
      for (let b = 0; a + b <= BURST; b++) {
        for (const after of ['none', 'same', 'next'] as const) {
          const counts: Case['counts'] = [a, b, BURST - a - b];
          all.push({ counts, start, after, trace: unfold(counts, start, after) });
        }
      }
    }
  }
  return all;
}

export interface Verdict {
  checked: number;
  /** The cases the contract asks an alert for and the query is silent on. */
  missed: Case[];
}

export function prove(query: BurstQuery): Verdict {
  const all = cases();
  return { checked: all.length, missed: all.filter((c) => burstOwed(c.trace) && !burstAlerts(query, c.trace)) };
}

/** The recorded examples every version is tested on, with what each should do. */
export const TESTS: { name: string; alert: boolean; trace: SignIn[] }[] = [
  {
    name: '25 failures in four minutes, then a sign-in',
    alert: true,
    trace: [...spread(25, 610, 850).map((t) => ({ t, ok: false })), { t: 900, ok: true }],
  },
  {
    name: 'Five failures, then a sign-in',
    alert: false,
    trace: [...spread(5, 610, 850).map((t) => ({ t, ok: false })), { t: 900, ok: true }],
  },
  {
    name: '25 failures and no sign-in',
    alert: false,
    trace: spread(25, 610, 850).map((t) => ({ t, ok: false })),
  },
];

export interface Counted {
  /** Seconds: where the count starts and ends. */
  from: number;
  to: number;
  failures: number;
  /** The last failure counted, which the sign-in has to follow. */
  last: number;
}

/** What a version of the query counts in a trace: its bins, or the best sliding window. */
export function counted(query: BurstQuery, trace: readonly SignIn[]): Counted[][] {
  const f = failures(trace);
  if (query === 'sliding') {
    const i = f.findIndex((t, k) => k >= BURST - 1 && t - f[k - BURST + 1] <= WINDOW);
    if (i < 0) return [[]];
    return [[{ from: f[i - BURST + 1], to: f[i], failures: BURST, last: f[i] }]];
  }
  return (query === 'bins' ? [0] : [0, WINDOW / 2]).map((shift) => {
    const bins = new Map<number, number[]>();
    for (const t of f) {
      const bin = Math.floor((t + shift) / WINDOW);
      bins.set(bin, [...(bins.get(bin) ?? []), t]);
    }
    return [...bins].map(([bin, ts]) => ({
      from: bin * WINDOW - shift,
      to: (bin + 1) * WINDOW - shift,
      failures: ts.length,
      last: ts[ts.length - 1],
    }));
  });
}

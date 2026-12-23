/**
 * The replay behind the figures: opentide's folded replay of one rule, on one server's log.
 *
 * The log is `auth.log` of SecRepo (https://www.secrepo.com, Mike Sconzo, CC BY 4.0): every SSH
 * login with an unknown user name on a public server, 9 to 22 December 2014, dated 2026 here.
 * Addresses are numbers in order of appearance. `replay.test.ts` holds the counts to what
 * opentide 1.4.1 measured on Graylog 7.2 with the same log.
 */
export const MINUTE = 60;
export const HOUR = 3600;
export const DAY = 86400;
export const DAYS = 14;
/** The log starts this long before the window, so that the first runs have something to read. */
const LEAD = 25 * HOUR;

export interface Attempt {
  /** Seconds since 9 December, 00:00 UTC. */
  at: number;
  from: number;
}

/** The file is pairs: the seconds since the attempt before it, and the address. */
export function unpack(pairs: number[]): Attempt[] {
  const attempts: Attempt[] = [];
  let at = -LEAD;
  for (let i = 0; i < pairs.length; i += 2) {
    at += pairs[i];
    attempts.push({ at, from: pairs[i + 1] });
  }
  return attempts;
}

export interface Rule {
  /** Seconds between two runs, and how far back each one reads. */
  every: number;
  window: number;
  /** Attempts from one address, within one run, that raise an alert. */
  atLeast: number;
}

export interface Replay {
  /** Alerts on each day. */
  daily: number[];
  total: number;
  /** The addresses that raised one. */
  caught: Set<number>;
}

export function byAddress(attempts: Attempt[]): Map<number, number[]> {
  const times = new Map<number, number[]>();
  for (const { at, from } of attempts) {
    const list = times.get(from);
    if (list) list.push(at);
    else times.set(from, [at]);
  }
  return times;
}

/** Every run of 14 days, each reading `[run - window, run)`, with one alert per address over the line. */
export function replay(times: Map<number, number[]>, { every, window, atLeast }: Rule): Replay {
  const daily = Array<number>(DAYS).fill(0);
  const caught = new Set<number>();
  let total = 0;
  for (const [from, list] of times) {
    if (list.length < atLeast) continue;
    let first = 0;
    let end = 0;
    // The first run that can see this address's first attempt.
    let run = Math.max(0, Math.floor(list[0] / every) * every);
    const last = Math.min(DAYS * DAY - 1, list[list.length - 1] + window);
    for (; run <= last; run += every) {
      while (end < list.length && list[end] < run) end++;
      while (first < end && list[first] < run - window) first++;
      if (end - first < atLeast) continue;
      daily[Math.floor(run / DAY)]++;
      total++;
      caught.add(from);
    }
  }
  return { daily, total, caught };
}

export const BUDGET = { mean: 5, peak: 25 };

export function within({ daily, total }: Replay) {
  return total / DAYS <= BUDGET.mean && Math.max(...daily) <= BUDGET.peak;
}

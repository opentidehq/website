import { chance } from './stage.ts';

/**
 * The sign-ins that the reader folds: five accounts over four hourly runs, with one attack that the
 * reader places. Every verdict on the page is worked out from the events a fold leaves.
 */
export type Counting = 'slots' | 'back';

export interface Event {
  /** Minutes from the first run's start. */
  t: number;
  account: number;
  ok: boolean;
  /** Part of the attack: before the slot's edge (1), after it (2), or neither (0). */
  part: 0 | 1 | 2;
  n: number;
}

export interface Attack {
  account: number;
  run: number;
}

export const ACCOUNTS = ['alice', 'bob', 'chen', 'dana', 'elif'];
export const RUNS = 4;
/** Failed sign-ins that make an attack, and the minutes they fall in. A slot is as long. */
export const ENOUGH = 20;
export const MINUTES = 10;

/** How many of the 20 failures come before the edge. */
export const before = (at: Attack) => 7 + ((at.account * 5 + at.run * 3 + 3) % 8);
/** The edge between two ten-minute slots that the attack crosses. */
export const edge = (at: Attack) => at.run * 60 + 20 + ((at.account + at.run) % 3) * 10;

const OTHERS: Event[] = Array.from({ length: ACCOUNTS.length * RUNS * 8 }, (_, n) => {
  const cell = Math.floor(n / 8);
  return {
    // Spread over the hour, a little unevenly.
    t: (cell % RUNS) * 60 + ((n % 8) + 0.15 + chance(n) * 0.7) * 7.5,
    account: Math.floor(cell / RUNS),
    ok: chance(n + 900) > 0.55,
    part: 0,
    n,
  };
});

export function trace(at: Attack): Event[] {
  const a = before(at);
  const line = edge(at);
  const attack = Array.from({ length: ENOUGH }, (_, i): Event => {
    const early = i < a;
    const t = early ? line - 4.4 + ((i + 0.5) / a) * 4.2 : line + 0.2 + ((i - a + 0.5) / (ENOUGH - a)) * 4.2;
    return { t, account: at.account, ok: false, part: early ? 1 : 2, n: 2000 + i };
  });
  return [...OTHERS, ...attack];
}

/**
 * A log that holds nothing but an attack: its ten minutes begin at `start`, with `a` failures before the
 * next edge of a slot and `b` after it. When they fit one slot, all of them are in it.
 */
export function attack(start: number, a: number, b: number): Event[] {
  const line = Math.ceil(start / MINUTES) * MINUTES;
  const spread = (n: number, from: number, to: number, part: 1 | 2, first: number) =>
    Array.from({ length: n }, (_, i): Event => ({ t: from + ((i + 0.5) / n) * (to - from), account: 2, ok: false, part, n: first + i }));
  if (line === start) return spread(a + b, start, start + MINUTES, 2, 0);
  return [...spread(a, start, line, 1, 0), ...spread(b, line, start + MINUTES, 2, a)];
}

/** What is left after a number of folds: one run, one account, the attack alone. */
export const left = (events: Event[], at: Attack, folds: number) =>
  events.filter(
    (e) => (folds < 1 || Math.floor(e.t / 60) === at.run) && (folds < 2 || e.account === at.account) && (folds < 3 || e.part > 0),
  );

const failures = (events: readonly Event[], account: number) =>
  events
    .filter((e) => !e.ok && e.account === account)
    .map((e) => e.t)
    .sort((x, y) => x - y);

/** Twenty failures of one account within ten minutes: what the rule must detect. */
export const should = (events: readonly Event[]) =>
  ACCOUNTS.some((_, account) => {
    const f = failures(events, account);
    return f.some((t, i) => f.filter((u, j) => j <= i && t - u <= MINUTES).length >= ENOUGH);
  });

/** What each query does: count per fixed slot, or compare each failure with the one 19 before it. */
export const does = (how: Counting, events: readonly Event[]) =>
  ACCOUNTS.some((_, account) => {
    const f = failures(events, account);
    if (how === 'back') return f.some((t, i) => i >= ENOUGH - 1 && t - f[i - ENOUGH + 1] <= MINUTES);
    const slots = new Map<number, number>();
    for (const t of f) slots.set(Math.floor(t / MINUTES), (slots.get(Math.floor(t / MINUTES)) ?? 0) + 1);
    return [...slots.values()].some((n) => n >= ENOUGH);
  });

/**
 * One case: `a` failures before the edge and `b` after it, all within ten minutes. Each is 0 to 19, or
 * 20 for "20 or more", so there are 441 cases, whatever the size of the trace they came from.
 */
export const SIDE = ENOUGH + 1;
export const mustAlert = (a: number, b: number) => a + b >= ENOUGH;
/** `limit` is the number that the query with slots asks of one slot. */
export const alertsOn = (how: Counting, a: number, b: number, limit = ENOUGH) => (how === 'slots' ? a >= limit || b >= limit : a + b >= ENOUGH);

/** The cases in which the query is wrong: attacks that it misses, and alerts with no attack. */
export function wrong(how: Counting, limit = ENOUGH): { missed: number; false: number } {
  const n = { missed: 0, false: 0 };
  for (let a = 0; a < SIDE; a++) {
    for (let b = 0; b < SIDE; b++) {
      if (mustAlert(a, b) !== alertsOn(how, a, b, limit)) n[mustAlert(a, b) ? 'missed' : 'false']++;
    }
  }
  return n;
}

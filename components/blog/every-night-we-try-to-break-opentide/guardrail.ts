/**
 * opentide's `guardrail_crossed` (crates/opentide-connectors/src/backtest/exec.rs), which says
 * whether a platform would switch a rule off for sending too many alerts, and the eight changes
 * cargo-mutants makes to it. Everything the figure shows is computed from these.
 */
export interface Case {
  /** The rows of the table: what the platform's limit is. */
  guardrail: null | { verified: boolean; perDay: boolean };
  /** The busiest day, in alerts. The limit is always 150. */
  alerts: number;
}
export const LIMIT = 150;

export interface Mutant {
  id: string;
  /** The part of the code it replaces, and with what. */
  part: 'body' | 'and1' | 'eq' | 'and2' | 'gt';
  was: string;
  now: string;
  run: (c: Case) => boolean;
}

type Guardrail = NonNullable<Case['guardrail']>;
const some = (test: (g: Guardrail, alerts: number) => boolean) => (c: Case) => c.guardrail !== null && test(c.guardrail, c.alerts);

/** The function as it is. In Rust, `&&` binds tighter than `||`, as it does here. */
export const original = some((g, n) => g.verified && g.perDay && n > LIMIT);

/** In the order `cargo mutants --list` prints them. */
export const MUTANTS: Mutant[] = [
  { id: 'true', part: 'body', was: 'the whole body', now: 'true', run: () => true },
  { id: 'false', part: 'body', was: 'the whole body', now: 'false', run: () => false },
  { id: 'and2-or', part: 'and2', was: '&&', now: '||', run: some((g, n) => (g.verified && g.perDay) || n > LIMIT) },
  { id: 'and1-or', part: 'and1', was: '&&', now: '||', run: some((g, n) => g.verified || (g.perDay && n > LIMIT)) },
  { id: 'eq-ne', part: 'eq', was: '==', now: '!=', run: some((g, n) => g.verified && !g.perDay && n > LIMIT) },
  { id: 'gt-eq', part: 'gt', was: '>', now: '==', run: some((g, n) => g.verified && g.perDay && n === LIMIT) },
  { id: 'gt-lt', part: 'gt', was: '>', now: '<', run: some((g, n) => g.verified && g.perDay && n < LIMIT) },
  { id: 'gt-ge', part: 'gt', was: '>', now: '>=', run: some((g, n) => g.verified && g.perDay && n >= LIMIT) },
];

export const ROWS: { label: string; guardrail: Case['guardrail'] }[] = [
  { label: '150 a day', guardrail: { verified: true, perDay: true } },
  { label: '150 a day, not confirmed', guardrail: { verified: false, perDay: true } },
  { label: '150 an hour', guardrail: { verified: true, perDay: false } },
  { label: 'no limit', guardrail: null },
];
export const ALERTS = [0, 75, 149, 150, 151, 900];

export const cell = (row: number, column: number) => row * ALERTS.length + column;
export const caseOf = (index: number): Case => ({
  guardrail: ROWS[Math.floor(index / ALERTS.length)].guardrail,
  alerts: ALERTS[index % ALERTS.length],
});
export const CELLS = ROWS.length * ALERTS.length;

/** The checks opentide has today, and the one it did not have until 17 December 2026. */
export const MISSING = cell(0, 3);
export const CHECKS = [cell(0, 4), cell(1, 5), cell(2, 5), cell(3, 5)];

/** The cells whose answer a mutant changes. */
export const changed = (mutant: Mutant) =>
  Array.from({ length: CELLS }, (_, i) => i).filter((i) => mutant.run(caseOf(i)) !== original(caseOf(i)));
/** The first check that notices a mutant, or undefined when it survives. */
export const caughtBy = (mutant: Mutant, checks: readonly number[]) => changed(mutant).find((i) => checks.includes(i));

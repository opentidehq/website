import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CELLS, CHECKS, LIMIT, MISSING, MUTANTS, caseOf, caughtBy, changed, original } from './guardrail.ts';
import { depthOf, generators, shrink } from './kql.ts';
import { LONGEST, before, payload, today } from './lookback.ts';

test('plant a bug: only the changed boundary survives, and the missing check catches it', () => {
  const survivors = MUTANTS.filter((mutant) => caughtBy(mutant, CHECKS) === undefined);
  assert.deepEqual(survivors.map(({ id }) => id), ['gt-ge']);
  assert.deepEqual(changed(survivors[0]), [MISSING]);
  assert.equal(caseOf(MISSING).alerts, LIMIT);
  for (const mutant of MUTANTS) assert.notEqual(caughtBy(mutant, [...CHECKS, MISSING]), undefined, mutant.id);
});

test('plant a bug: a rule is over the limit in two cases of the table', () => {
  assert.equal(Array.from({ length: CELLS }, (_, i) => original(caseOf(i))).filter(Boolean).length, 2);
});

test('lookback: the old code wraps as #1928 reported, and today refuses', () => {
  assert.equal(payload(9999999999999999n), '--4046744073709553152m@m');
  assert.equal(payload(7n), '-10080m@m');
  assert.equal(today(9999999999999999n), null);
  assert.equal(today(LONGEST), LONGEST * 1440n);
  assert.equal(today(LONGEST + 1n), null);
  assert.ok(before(LONGEST + 1n) < 0n);
});

test('fuzz: a seed repeats its queries, and the shaped ones look like KQL', () => {
  const [a, b] = [generators(7), generators(7)];
  for (let i = 0; i < 200; i++) assert.equal(a.shaped(), b.shaped());
  const c = generators(3);
  const asks = Array.from({ length: 2000 }, () => c.shaped());
  // The bug in 1.0.0 needs a named arg_max or arg_min without a column.
  assert.ok(asks.some((text) => /= arg_(max|min)\(\)/.test(text)));
});

test('fuzz: shrinking keeps the crash and nothing else', () => {
  const steps: string[] = [];
  const crashes = (text: string) => /summarize\s+\w+\s*=\s*arg_max\(/.test(text);
  const smallest = shrink('SigninLogs\n| where x > 3\n| summarize Seen = arg_max() by Timestamp\n| take 5', crashes, (text) => steps.push(text));
  assert.equal(smallest, 'summarize Seen=arg_max(');
  assert.equal(steps.at(-1), smallest);
  assert.ok(steps.every(crashes));
});

test('fuzz: a query stops at the first thing wrong with it', () => {
  assert.equal(depthOf(['kql_unknown_column', 'kql_parse_error']), 0);
  assert.equal(depthOf(['kql_type_mismatch', 'kql_unknown_table']), 1);
  assert.equal(depthOf(['kql_type_mismatch']), 2);
  assert.equal(depthOf([]), 3);
});

test('one night: the data holds the numbers the post quotes', () => {
  const night = JSON.parse(readFileSync(new URL('./night.json', import.meta.url), 'utf8'));
  const verdicts = [0, 0, 0];
  for (const shard of night.mutants) for (const planted of shard) verdicts[planted[1]]++;
  assert.deepEqual(verdicts, [1260, 169, 195]);
  assert.equal(night.jobs.length, 105);
  assert.equal(night.jobs.filter((job: number[]) => job[4]).length, 2);
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CELLS, CHECKS, LIMIT, MISSING, MUTANTS, caseOf, caughtBy, changed, original } from './guardrail.ts';
import { depthOf, generators, shrink } from './kql.ts';
import { LONGEST, before, payload, today } from './lookback.ts';
import { BUGS, ORDERS, PLATFORMS, next, safeFrom, survives, type World } from './deletes.ts';
import { EDGES, edgeAt, offAt } from './edges.ts';
import { MONTHS } from './growth.ts';
import { UNITS, anyCount, edgeOf, keeps, placeOf, run, share } from './proof.ts';
import { random } from './stage.ts';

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

test('proof: today keeps both promises, and the old bug breaks only the exact one', () => {
  const next = random(5);
  let broken = 0;
  for (let i = 0; i < 20_000; i++) {
    const count = anyCount(next);
    const { per } = UNITS[i % 3];
    assert.ok(count >= 0n && count < 2n ** 63n);
    assert.ok(keeps('exact', count, per, run('today', count, per)));
    const bug = run('bug', count, per);
    assert.ok(keeps('calm', count, per, bug));
    if (keeps('exact', count, per, bug)) continue;
    broken++;
    assert.ok(placeOf(count) >= edgeOf(per) - 1e-9);
  }
  assert.ok(broken > 100);
});

test('proof: the share of all inputs is written out', () => {
  assert.equal(share(11), '0.000000000000000040');
  assert.equal(share(1_000_000), '0.0000000000036');
});

test('growth: the months add up to what the post says', () => {
  const sum = (key: 'merged' | 'features' | 'releases') => MONTHS.reduce((total, month) => total + month[key], 0);
  assert.deepEqual([sum('merged'), sum('features'), sum('releases')], [2738, 447, 59]);
});

test('rough edges: the surface follows the documented line except on the five edges', () => {
  for (const [i, edge] of EDGES.entries()) {
    assert.equal(edge.shape[0], 0);
    assert.equal(edge.shape.at(-1), 0);
    assert.equal(edgeAt(edge.at), i);
    assert.ok(edge.answered.includes(edge.odd), edge.name);
    if (i) assert.ok(EDGES[i - 1].at + EDGES[i - 1].half < edge.at - edge.half);
  }
  assert.equal(edgeAt(0.2), null);
  for (let x = 0; x < 1; x += 0.001) if (edgeAt(x) === null) assert.equal(offAt(x), 0);
});

test('wrong deletes: each of the six bugs loses a rule, and with all fixed no order of four runs does', () => {
  const histories = PLATFORMS.flatMap((platform) => [true, false].map((saved) => safeFrom(platform, saved)));
  for (let closed = 0; closed <= BUGS.length; closed++) assert.ok(histories.some((half) => half.includes(closed)));
  for (const platform of PLATFORMS)
    for (const saved of [true, false]) for (let order = 0; order < ORDERS; order += 7) assert.ok(survives(platform, saved, order, BUGS.length));
});

test('wrong deletes: four of the six need a pull request to use a rule whose record was not saved', () => {
  const without = (bug: number, world: Partial<World>, run: Parameters<typeof next>[1]) =>
    next({ platform: 'Sysdig', saved: false, holds: 'production’s', alive: true, ...world }, run, (other) => other !== bug).alive;
  assert.equal(without(4748, { platform: 'Carbon Black Cloud', saved: true, holds: 'nothing' }, 'rename'), false);
  assert.equal(without(4749, { platform: 'Carbon Black Cloud', saved: true, holds: 'nothing' }, 'disable'), false);
  for (const [bug, platform, run] of [[4750, 'Bitdefender', 'close'], [4751, 'Sysdig', 'rename'], [4752, 'CrowdStrike', 'stop bound'], [4763, 'Bitdefender', 'remove']] as const) {
    assert.equal(without(bug, { platform }, run), false);
    assert.equal(without(bug, { platform, saved: true }, run), true);
    assert.equal(without(bug, { platform, holds: 'own' }, run), true);
  }
});

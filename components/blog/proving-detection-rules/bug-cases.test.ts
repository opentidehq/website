import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beaconAlerts, BUGS, CONNECTIONS, keepsAgent } from './bug-cases.ts';
import { QUERIES } from './queries.ts';

test('every bug shows on its log, and its correction does what the rule should do', () => {
  assert.equal(BUGS.length, 6);
  for (const b of BUGS) {
    assert.equal(b.answer(false).right, false, b.name);
    assert.notEqual(b.answer(false).text, b.should, b.name);
    assert.deepEqual(b.answer(true), { text: b.should, right: true }, b.name);
  }
});

test('the marked lines are in the queries, and a corrected query differs on them only', () => {
  const line = (l: readonly (readonly [string, string])[]) => l.map(([, text]) => text).join('');
  for (const b of BUGS) {
    const found = QUERIES[b.found].map(line);
    const fixed = QUERIES[b.fixed.query].map(line);
    const shown = (marks: readonly number[], lines: number) => {
      const [from, to] = b.part ?? [0, lines];
      for (const i of marks) assert.ok(i >= from && i < Math.min(to, lines), b.name);
    };
    shown(b.marked, found.length);
    shown(b.fixed.marked, fixed.length);
    const { marked } = b.fixed;
    fixed.forEach((l, i) => assert.ok(found.includes(l) || marked.includes(i), `${b.name}: ${l}`));
    for (const row of b.rows) assert.equal(row.length, b.columns.length, b.name);
  }
});

test('one request between two beacons is enough, and without it the first query works too', () => {
  assert.equal(beaconAlerts(CONNECTIONS, false), false);
  assert.equal(beaconAlerts(CONNECTIONS, true), true);
  assert.equal(beaconAlerts(CONNECTIONS.filter((c) => c.to === '198.51.100.7'), false), true);
});

test('both versions of the exclusion drop the probe, and only the corrected one keeps a missing user agent', () => {
  for (const corrected of [false, true]) {
    assert.equal(keepsAgent('HealthProbe/2.1', corrected), false);
    assert.equal(keepsAgent('curl/8.5', corrected), true);
    assert.equal(keepsAgent(null, corrected), corrected);
  }
});

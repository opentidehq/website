import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beaconAlerts, BUGS, CONNECTIONS, entropy, entropyAlerts, keepsAgent, sureToAlert } from './bug-cases.ts';
import { QUERIES } from './queries.ts';

test('every bug shows on its log, and its correction does what the rule should do', () => {
  assert.equal(BUGS.length, 8);
  for (const b of BUGS) {
    assert.equal(b.answer(false).right, false, b.name);
    assert.notEqual(b.answer(false).text, b.should, b.name);
    if (!b.fixed) continue;
    assert.deepEqual(b.answer(true), { text: b.should, right: true }, b.name);
  }
  assert.deepEqual(BUGS.filter((b) => !b.fixed).map((b) => b.id), ['reach']);
});

test('the marked lines are in the queries, and a corrected query differs on them only', () => {
  const line = (l: readonly (readonly [string, string])[]) => l.map(([, text]) => text).join('');
  for (const b of BUGS) {
    const found = QUERIES[b.found].map(line);
    for (const i of b.marked) assert.ok(found[i], b.name);
    if (!b.fixed) continue;
    const fixed = QUERIES[b.fixed.query].map(line);
    const { marked } = b.fixed;
    fixed.forEach((l, i) => assert.ok(found.includes(l) || marked.includes(i), `${b.name}: ${l}`));
    for (const row of b.rows) assert.equal(row.length, b.columns.length, b.name);
  }
});

test('no name of eight characters has an entropy above 3, and nine different ones do', () => {
  assert.equal(entropy('abcdefgh'), 3);
  assert.equal(entropy('aaaa'), 0);
  assert.equal(entropy('KxQv'), 2);
  let s = 7;
  for (let i = 0; i < 5000; i++) {
    const name = Array.from({ length: 1 + (i % 8) }, () => String.fromCharCode(97 + ((s = (s * 48271) % 2147483647) % 26))).join('');
    assert.equal(entropyAlerts(name), false, name);
  }
  assert.equal(entropyAlerts('abcdefghi'), true);
});

test('one request between two beacons is enough, and without it the first query works too', () => {
  assert.equal(beaconAlerts(CONNECTIONS, false), false);
  assert.equal(beaconAlerts(CONNECTIONS, true), true);
  assert.equal(beaconAlerts(CONNECTIONS.filter((c) => c.to === '198.51.100.7'), false), true);
});

test('a limit is safe only when every row fits', () => {
  assert.equal(sureToAlert(50, 50), true);
  assert.equal(sureToAlert(51, 50), false);
});

test('both versions of the exclusion drop the probe, and only the corrected one keeps a missing user agent', () => {
  for (const corrected of [false, true]) {
    assert.equal(keepsAgent('HealthProbe/2.1', corrected), false);
    assert.equal(keepsAgent('curl/8.5', corrected), true);
    assert.equal(keepsAgent(null, corrected), corrected);
  }
});

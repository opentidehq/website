import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  burstAlerts,
  burstOwed,
  cases,
  ceiling,
  judge,
  pairAlerts,
  pairOwed,
  prove,
  TESTS,
  type BurstQuery,
  type SignIn,
} from './model.ts';

/** A seeded generator, so a failure repeats. */
function random(seed: number) {
  let s = seed;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

const QUERIES: BurstQuery[] = ['bins', 'overlap', 'sliding'];

test('no count of writes alerts at three deviations until there are eleven slots', () => {
  for (let slots = 5; slots <= 10; slots++) {
    assert.ok(ceiling(slots) < 3);
    for (let now = 21; now < 1e6; now = Math.ceil(now * 1.3)) {
      assert.equal(judge(Array(slots - 1).fill(1), now, false).alerts, false, `${slots} slots, ${now} writes`);
    }
  }
  assert.ok(ceiling(11) >= 3);
  assert.equal(judge(Array(10).fill(1), 1000, false).alerts, true);
  assert.equal(judge(Array(7).fill(1), 21, true).alerts, true);
});

test('the example of RFC 0040, appendix C.3', () => {
  const b = judge([1, 1, 1, 1], 1000, false);
  assert.deepEqual([b.mean, b.deviation, b.threshold].map((v) => Number(v.toFixed(1))), [200.8, 446.8, 1541.1]);
});

test('the hourly join misses pairs and alerts on wrong ones, the time span does neither', () => {
  assert.ok(pairOwed(50, 70) && !pairAlerts('bin', 50, 70));
  assert.ok(!pairOwed(40, 10) && pairAlerts('bin', 40, 10) && !pairAlerts('ordered', 40, 10));
  for (let w = 0; w <= 240; w += 3) {
    for (let s = 0; s <= 240; s += 3) assert.equal(pairAlerts('span', w, s), pairOwed(w, s));
  }
});

test('every version passes the recorded tests, and only the last has no missed case', () => {
  for (const q of QUERIES) for (const t of TESTS) assert.equal(burstAlerts(q, t.trace), t.alert, `${q}: ${t.name}`);
  assert.equal(prove('bins').checked, 1386);
  for (const q of ['bins', 'overlap'] as const) {
    // Both defects of the bins: the burst crosses an edge, and a failure follows the sign-in.
    assert.ok(prove(q).missed.some((c) => c.after === 'none'));
    assert.ok(prove(q).missed.some((c) => c.after === 'same' && c.counts.includes(20)));
  }
  assert.equal(prove('sliding').missed.length, 0);
});

test('a folded case is a real trace: in order, and twenty failures within ten minutes', () => {
  for (const c of cases()) {
    const f = c.trace.filter((e) => !e.ok).map((e) => e.t);
    assert.equal(f.length, c.after === 'none' ? 20 : 21);
    assert.ok(f.every((t, i) => !i || t >= f[i - 1]) && f[19] - f[0] <= 600);
    assert.ok(burstOwed(c.trace));
  }
});

test('random traces agree with the folded cases', () => {
  const r = random(7);
  const missed = { bins: 0, overlap: 0, sliding: 0 };
  for (let n = 0; n < 20000; n++) {
    const from = r() * 1200;
    const width = 60 + r() * 900;
    const trace: SignIn[] = Array.from({ length: 16 + Math.floor(r() * 14) }, () => ({
      t: Math.round(from + r() * width),
      ok: false,
    }));
    for (let k = 0; k < 2; k++) trace.push({ t: Math.round(from + r() * (width + 600)), ok: true });
    const owed = burstOwed(trace);
    for (const q of QUERIES) {
      const alerts = burstAlerts(q, trace);
      if (owed && !alerts) missed[q]++;
      assert.ok(owed || !alerts, `${q} alerts on what the contract does not ask for`);
    }
  }
  assert.ok(missed.bins > 100 && missed.overlap > 0);
  assert.equal(missed.sliding, 0);
});

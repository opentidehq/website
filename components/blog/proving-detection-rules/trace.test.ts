import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACCOUNTS, alertsOn, attack, before, does, edge, ENOUGH, left, mustAlert, RUNS, should, SIDE, trace, wrong, type Event } from './trace.ts';

test('no fold changes what the rule should do, or what either query does', () => {
  for (let account = 0; account < ACCOUNTS.length; account++) {
    for (let run = 0; run < RUNS; run++) {
      const at = { account, run };
      const all = trace(at);
      for (let folds = 0; folds <= 3; folds++) {
        const events = left(all, at, folds);
        assert.ok(should(events) && !does('slots', events) && does('back', events), `${account} ${run} ${folds}`);
      }
      assert.equal(left(all, at, 3).length, ENOUGH);
      const a = before(at);
      assert.ok(mustAlert(a, ENOUGH - a) && !alertsOn('slots', a, ENOUGH - a) && alertsOn('back', a, ENOUGH - a));
      assert.ok(all.every((e) => e.t >= 0 && e.t < RUNS * 60) && edge(at) % 10 === 0);
    }
  }
});

test('each of the 441 cases says what a real trace of that shape does', () => {
  for (let a = 0; a < SIDE; a++) {
    for (let b = 0; b < SIDE; b++) {
      const events = Array.from({ length: a + b }, (_, i): Event => {
        const t = i < a ? 15.2 + ((i + 0.5) / a) * 4.6 : 20.1 + ((i - a + 0.5) / b) * 4.6;
        return { t, account: 0, ok: false, part: 0, n: i };
      });
      assert.equal(should(events), mustAlert(a, b), `${a} ${b}`);
      for (const how of ['slots', 'back'] as const) assert.equal(does(how, events), alertsOn(how, a, b), `${how} ${a} ${b}`);
    }
  }
  assert.equal(SIDE * SIDE, 441);
  assert.deepEqual(wrong('slots'), { missed: 190, false: 0 });
  assert.deepEqual(wrong('back'), { missed: 0, false: 0 });
});

test('a question about two numbers has the same answer as the log made from them', () => {
  for (let start = 0; start <= 50; start++) {
    for (let a = 0; a <= 25; a++) {
      for (let b = 0; b <= 25; b++) {
        const log = attack(start, a, b);
        assert.equal(log.length, a + b);
        assert.equal(should(log), a + b >= ENOUGH);
        assert.equal(does('back', log), a + b >= ENOUGH);
        const slots = start % 10 ? a >= ENOUGH || b >= ENOUGH : a + b >= ENOUGH;
        assert.equal(does('slots', log), slots, `${start} ${a} ${b}`);
      }
    }
  }
});

test('no other number saves the query with fixed slots', () => {
  for (let limit = 1; limit <= ENOUGH; limit++) {
    const n = wrong('slots', limit);
    assert.ok(n.missed + n.false > 0, String(limit));
    // Half of 20 is the most that one of two slots is sure to hold.
    assert.equal(n.missed === 0, limit <= ENOUGH / 2, String(limit));
    assert.equal(n.false === 0, limit === ENOUGH, String(limit));
  }
});

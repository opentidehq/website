import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ceiling, judge } from './model.ts';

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

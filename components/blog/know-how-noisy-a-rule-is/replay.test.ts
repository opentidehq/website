import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { byAddress, DAY, HOUR, MINUTE, replay, unpack, within } from './replay.ts';

const attempts = unpack(JSON.parse(readFileSync(new URL('./attempts.json', import.meta.url), 'utf8')) as number[]);
const times = byAddress(attempts);

/** `opentide backtest --window 14d` (1.4.1) on Graylog 7.2.3: minutes, minutes, attempts, alerts a day. */
const MEASURED: [every: number, window: number, atLeast: number, daily: number[]][] = [
  [5, 60, 3, [1142, 2346, 809, 317, 37, 31, 12, 41, 19, 120, 128, 56, 30, 68]],
  [5, 60, 5, [34, 108, 12, 15, 37, 19, 12, 18, 18, 120, 128, 56, 17, 68]],
  [5, 60, 10, [0, 12, 0, 13, 24, 15, 12, 18, 18, 120, 92, 41, 5, 56]],
  [5, 60, 20, [0, 0, 0, 13, 11, 14, 0, 0, 0, 0, 4, 0, 0, 12]],
  [5, 60, 50, [0, 0, 0, 12, 0, 14, 0, 0, 0, 0, 0, 0, 0, 0]],
  [15, 60, 10, [0, 4, 0, 4, 8, 5, 4, 6, 6, 40, 30, 13, 2, 18]],
  [60, 60, 10, [0, 1, 0, 1, 2, 1, 1, 1, 2, 10, 8, 3, 1, 4]],
  [5, 15, 10, [0, 3, 0, 4, 6, 5, 3, 6, 3, 30, 24, 10, 0, 15]],
  [5, 360, 10, [0, 68, 4, 73, 144, 75, 72, 78, 138, 577, 538, 323, 80, 149]],
  [15, 180, 20, [0, 0, 0, 12, 11, 13, 0, 0, 0, 0, 10, 0, 0, 4]],
];

for (const [every, window, atLeast, daily] of MEASURED) {
  test(`${atLeast} in ${window} minutes, every ${every}: the alerts opentide counted`, () => {
    assert.deepEqual(replay(times, { every: every * MINUTE, window: window * MINUTE, atLeast }).daily, daily);
  });
}

test('what the post says about the log', () => {
  const inside = attempts.filter(({ at }) => at >= 0);
  assert.equal(inside.length, 3519);
  assert.equal(new Set(inside.map(({ from }) => from)).size, 902);

  const wave = byAddress(inside.filter(({ at }) => at < 4 * DAY));
  const tries = [...wave.values()].map((list) => list.length).sort((a, b) => a - b);
  assert.equal(wave.size, 771);
  assert.equal(tries[Math.floor(tries.length / 2)], 3);
  assert.equal(tries.filter((n) => n < 10).length, 757);
  const { caught } = replay(byAddress(attempts.filter(({ at }) => at < 4 * DAY)), { every: 5 * MINUTE, window: HOUR, atLeast: 10 });
  assert.equal([...caught].filter((from) => wave.has(from)).length, 2);

  assert.ok(within(replay(times, { every: HOUR, window: HOUR, atLeast: 10 })));
  assert.ok(!within(replay(times, { every: 5 * MINUTE, window: HOUR, atLeast: 10 })));
});

test('the two weeks in the sliding window figure', () => {
  const { total, daily } = replay(times, { every: 5 * MINUTE, window: HOUR, atLeast: 10 });
  assert.equal(total, 426);
  assert.equal(daily.length * (DAY / (5 * MINUTE)), 4032);
  // 22 December from 20:00: nine addresses, and one that stops at nine attempts.
  const evening = byAddress(attempts.filter(({ at }) => at >= 13 * DAY + 20 * HOUR && at < 14 * DAY));
  assert.deepEqual([...evening.values()].map((list) => list.length).sort((a, b) => a - b), [1, 1, 2, 2, 9, 12, 12, 12, 24]);
});

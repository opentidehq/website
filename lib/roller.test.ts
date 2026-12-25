import assert from 'node:assert/strict';
import { test } from 'node:test';
import { away, rest, settle } from './motion/roller-physics.ts';

test('a name is reached the short way round, however often the drum has turned', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6].map((at) => away(at, 0, 7)),
    [0, 1, 2, 3, -3, -2, -1],
  );
  assert.equal(away(0, 6, 7), 1);
  assert.equal(away(2, 2 + 7 * 40, 7), 0);
  assert.equal(away(2, 2 - 7 * 40, 7), 0);
  assert.equal(away(1, 0.75, 7), 0.25);
});

test('a drum let go rests on a name, and a hard flick has a limit', () => {
  assert.equal(rest(2.4, 0), 2);
  assert.equal(rest(2.4, 5), 4);
  assert.equal(rest(0, 1000), 9);
  assert.equal(rest(0, -1000), -9);
});

test('the drum settles on its name without going past it, at any frame rate', () => {
  for (const fps of [30, 60, 120]) {
    let [position, velocity] = [0, 0];
    for (let frame = 0; frame < fps; frame++) {
      [position, velocity] = settle(position, velocity, 1, 13, 1 / fps);
      assert.ok(position <= 1);
    }
    assert.ok(position > 0.999, `${fps} frames a second: ${position}`);
  }
});

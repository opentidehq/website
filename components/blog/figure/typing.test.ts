import assert from 'node:assert/strict';
import { test } from 'node:test';
import { typed, typingTime } from './typing.ts';

const command = 'opentide backtest --changed';

test('a command is typed from nothing to its end, one way only', () => {
  assert.equal(typed(command, 0), 0);
  assert.equal(typed(command, typingTime(command)), command.length);
  assert.equal(typed(command, typingTime(command) - 1), command.length - 1);
  assert.equal(typed(command, Infinity), command.length);
  let last = 0;
  for (let ms = 0; ms <= typingTime(command); ms += 10) {
    const n = typed(command, ms);
    assert.ok(n >= last && n <= last + 1);
    last = n;
  }
});

test('a short command takes a second or two', () => {
  assert.ok(typingTime(command) > 900 && typingTime(command) < 2200);
});

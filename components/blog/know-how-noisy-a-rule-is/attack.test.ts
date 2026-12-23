import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attack } from './attack.ts';

const caught = (attempts: number, addresses: number, hours: number) => {
  const { first, second } = attack({ attempts, addresses, hours });
  return [first.some(Boolean), second.some(Boolean)];
};

test('the three attacks the figure plays', () => {
  assert.deepEqual(caught(120, 1, 1), [true, false]);
  assert.deepEqual(caught(120, 40, 1), [false, true]);
  assert.deepEqual(caught(120, 40, 24), [false, false]);
});

test('both rules see many addresses that try often', () => {
  assert.deepEqual(caught(400, 20, 1), [true, true]);
});

test('the limits themselves count', () => {
  assert.deepEqual(caught(10, 1, 1), [true, false]);
  assert.deepEqual(caught(9, 1, 1), [false, false]);
  assert.deepEqual(caught(15, 15, 1), [false, true]);
  assert.deepEqual(caught(14, 14, 1), [false, false]);
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { AFTER, BEFORE, given, HEAD, PASSED, PROVED, REFUSED, RETRIES, STEPS, stepCode, wanted } from './example.ts';

const file = (name: string) => readFileSync(new URL(`../../scripts/proofs/example/${name}`, import.meta.url), 'utf8');

test('the code of the example is the code that was compiled and checked', () => {
  for (const [name, body] of [
    ['before.rs', BEFORE],
    ['after.rs', AFTER],
  ] as const) {
    const words = (text: string) => text.replace(/\s+/g, ' ');
    const code = words(file(name));
    for (const part of [HEAD.join('\n'), ...body.map((line) => line.trim())]) assert.ok(code.includes(words(part)), `${name} lacks ${part}`);
  }
});

test('its results are what the tests, the program and Verus said', () => {
  assert.ok(file('tests.out').includes(PASSED));
  assert.ok(file('after.out').includes(PROVED));
  for (const line of REFUSED.split('\n')) assert.ok(file('before.out').includes(line), line);
  const ran = (name: string) => file(name).trim().split('\n').map((line) => Number(line.split(/\s+/).at(-1)));
  assert.deepEqual(ran('before.ran'), Array.from({ length: RETRIES }, (_, retry) => given(retry)));
  assert.deepEqual(ran('after.ran'), Array.from({ length: RETRIES }, (_, retry) => wanted(retry)));
});

test('every step marks lines that are there', () => {
  for (const step of STEPS) assert.equal(stepCode(step).match(/data-on/g)?.length, step.mark.length);
});

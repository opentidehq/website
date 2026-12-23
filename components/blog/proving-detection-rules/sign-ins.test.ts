import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alertsOn, HOW, KINDS, obligations, outcome, owed, WHO, type SignIn, type Try } from './sign-ins.ts';

const broken = (version: Try) => obligations(version).map((o) => o.broken.map((k) => `${k.who.name} ${k.success ? 'in' : 'failed'} ${k.mfa ? 'mfa' : 'no mfa'}`));

test('the first try breaks three promises, the second one, the third none', () => {
  assert.equal(KINDS.length, 20);
  assert.deepEqual(broken(0), [
    [],
    ['The root user failed no mfa', 'maya failed no mfa', 'Company login in no mfa', 'Company login failed no mfa'],
    ['collab-admin in no mfa'],
    ['The root user in no mfa'],
  ]);
  assert.deepEqual(broken(1), [[], ['The root user in mfa'], [], []]);
  assert.deepEqual(broken(2), [[], [], [], []]);
});

test('every kind that breaks a promise is one of them, and no other', () => {
  for (const v of [0, 1, 2] as const) {
    const listed = obligations(v).flatMap((o) => o.broken);
    const wrong = KINDS.filter((k) => !['caught', 'silent'].includes(outcome(v, k)));
    assert.deepEqual(new Set(listed), new Set(wrong));
    assert.equal(listed.length, wrong.length);
  }
});

test('a role with "lab" in its name, which the figure leaves out, breaks nothing', () => {
  const who = { ...WHO[4], arn: 'arn:aws:sts::111122223333:assumed-role/lab-ops/maya' };
  for (const { success, mfa } of HOW) {
    const event: SignIn = { who, success, mfa };
    for (const v of [0, 1, 2] as const) assert.ok(!owed(event) && !alertsOn(v, event));
  }
});

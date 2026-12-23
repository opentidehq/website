import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUERIES } from './queries.ts';
import { alertsOn, HOW, KINDS, names, obligations, outcome, owed, reason, TRIES, WHO, type Query, type SignIn } from './sign-ins.ts';
import { write } from './own-query.ts';

const ALL: Query[] = (['any', 'success'] as const).flatMap((o) =>
  (['all', 'iam', 'loose', 'strict'] as const).flatMap((mfa) =>
    (['nobody', 'lab', 'scanner'] as const).flatMap((leave) => (['name', 'arn'] as const).map((show): Query => ({ outcome: o, mfa, leave, show }))),
  ),
);
const wrong = (q: Query) => KINDS.filter((k) => !['caught', 'silent'].includes(outcome(q, k)));

const broken = (version: 0 | 1 | 2) => obligations(TRIES[version]).map((o) => o.broken.map((k) => `${k.who.name} ${k.success ? 'in' : 'failed'} ${k.mfa ? 'mfa' : 'no mfa'}`));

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
  for (const q of ALL) {
    const listed = obligations(q).flatMap((o) => o.broken);
    assert.deepEqual(new Set(listed), new Set(wrong(q)));
    assert.equal(listed.length, wrong(q).length);
  }
});

test('a role with "lab" in its name, which the figure leaves out, breaks nothing', () => {
  const who = { ...WHO[4], arn: 'arn:aws:sts::111122223333:assumed-role/lab-ops/maya' };
  for (const { success, mfa } of HOW) {
    const event: SignIn = { who, success, mfa };
    for (const q of TRIES) assert.ok(!owed(event) && !alertsOn(q, event));
  }
});

test('of the 48 queries a reader can write, one is right, and the kinds in the table are enough to say so', () => {
  assert.equal(ALL.length, 48);
  assert.deepEqual(ALL.filter((q) => wrong(q).length === 0), [TRIES[2]]);
  const role = { ...WHO[4], arn: 'arn:aws:sts::111122223333:assumed-role/lab-ops/maya' };
  for (const q of ALL) {
    const more = HOW.some(({ success, mfa }) => alertsOn(q, { who: role, success, mfa }));
    if (more) assert.ok(wrong(q).length > 0);
    for (const k of KINDS) assert.ok(reason(q, k).length > 0 && (names(q, k) || q.show === 'name'));
  }
});

test('the choices write the queries of the three tries', () => {
  assert.deepEqual(TRIES.map((q) => write(q).lines), [QUERIES.mfa1, QUERIES.mfa2, QUERIES.mfa3]);
  assert.deepEqual(write(TRIES[1], 'mfa').marked, [4, 5]);
});

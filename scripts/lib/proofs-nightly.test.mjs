import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newestNightly } from './proofs-nightly.mjs';

const artifact = (id, created_at, more = {}) => ({ id, name: 'verusdoc', expired: false, created_at, workflow_run: { head_branch: 'development', head_sha: `sha${id}` }, ...more });

test('the newest nightly of development that is still there', () => {
  const found = newestNightly([
    artifact(1, '2026-12-29T01:00:00Z'),
    artifact(2, '2026-12-30T01:00:00Z'),
    artifact(3, '2026-12-31T01:00:00Z', { expired: true }),
    artifact(4, '2026-12-31T02:00:00Z', { workflow_run: { head_branch: 'feat/x', head_sha: 'x' } }),
    artifact(5, '2026-12-31T03:00:00Z', { name: 'other' }),
  ]);
  assert.deepEqual(found, { artifact: 2, sha: 'sha2', date: '2026-12-30T01:00:00Z' });
  assert.equal(newestNightly([]), undefined);
});

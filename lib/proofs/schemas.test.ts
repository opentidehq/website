import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allSlugs, findPage } from './data.ts';
import { schemaList, schemasSay, sideNav, strata, strataSays } from './html.ts';
import { schemasMarkdown } from './markdown.ts';
import type { Crate, Index, Schema } from './types.ts';

const crate = (id: string, group: number): Crate => ({ id, title: id.toUpperCase(), group, about: `${id}.`, docs: '', uses: [], proved: 2, assumed: 0, bare: 0 });
const schema = (id: string, more: Partial<Schema> = {}): Schema => ({
  id,
  title: `The ${id} schema`,
  languages: ['ES|QL'],
  file: `crates/opentide-${id}/src/lib.rs`,
  crate: -1,
  proved: 0,
  modules: [],
  proofs: [],
  ...more,
});
const index = {
  sha: 'abc',
  date: '2027-01-01',
  groups: ['Domain', 'Field schemas'],
  crates: [crate('rules', 0), crate('ecs', 1)],
  modules: [0, 1].map((crate) => ({ crate, path: 'check', proved: 2, theorems: 0, definitions: 0, assumed: 0, left: 0, about: '' })),
  proofs: [{ crates: [1], about: '', says: 'The search finds every name.', rest: '', modules: [1] }],
  assumptions: [],
  schemaGroup: 1,
  schemas: [schema('ecs', { crate: 1, proved: 2, modules: [1], proofs: [0] }), schema('udm')],
} as unknown as Index;
const without = { ...index, schemas: [], schemaGroup: -1 };

test('a schema without a proof is on the map, and marked', () => {
  const [, row] = strata(index).split('<div class="row">').slice(1);
  assert.match(row, /href="\/proofs\/schemas\/#udm"[^>]*data-none/);
  assert.match(row, /no proof yet/);
  // No higher than its schemas need, at either width.
  assert.doesNotMatch(row, /--[pd]:5/);
  assert.doesNotMatch(row.split('data-crate="schema-udm"')[0], /data-none/);
});

test('every block of the map has something to say', () => {
  const says = strataSays(index) as Record<string, string>;
  for (const [, id] of strata(index).matchAll(/data-crate="([^"]+)"/g)) assert.ok(says[id], id);
  assert.match(says['schema-udm'], /No proof yet/);
});

test('the page has each schema with its proofs, in HTML and Markdown', () => {
  assert.equal(schemasSay(index), '1 of 2 schemas has a proof.');
  assert.match(schemaList(index), /id="ecs"[\s\S]*The search finds every name[\s\S]*No proof yet[\s\S]*id="udm"/);
  assert.match(schemasMarkdown(index), /## The udm schema\n\nUsed by ES\|QL\. No proof yet\./);
  assert.match(sideNav(index, { schemas: true }), /href="\/proofs\/schemas\/" aria-current="page"/);
});

test('data from before the table has no page for it', () => {
  assert.deepEqual(findPage(index, ['schemas']), { schemas: true });
  assert.ok(allSlugs(index).some(([slug]) => slug === 'schemas'));
  assert.equal(findPage(without, ['schemas']), undefined);
  assert.ok(!allSlugs(without).some(([slug]) => slug === 'schemas'));
  assert.doesNotMatch(strata(without) + sideNav(without, {}), /proofs\/schemas/);
});

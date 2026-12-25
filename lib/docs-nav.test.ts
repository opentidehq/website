import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Folder, Node, Root } from 'fumadocs-core/page-tree';
import { docsNav, groupsOf, neighbours, tabOf, trailOf } from './docs-nav.ts';

const page = (name: string, url: string): Node => ({ type: 'page', name, url });
const folder = (name: string, children: Node[]): Folder => ({ type: 'folder', name, children });
const tree = {
  name: 'Docs',
  children: [
    folder('Usage', [
      page('Usage', '/docs/usage'),
      page('Quickstart', '/docs/usage/quickstart'),
      folder('Concepts', [
        page('Object model', '/docs/usage/concepts/object-model'),
        page('Alert budgets', '/docs/usage/concepts/alert-budgets'),
      ]),
      page('Brand new', '/docs/usage/brand-new'),
    ]),
    folder('CLI', [page('CLI', '/docs/cli'), page('opentide validate', '/docs/cli/validate'), page('opentide zap', '/docs/cli/zap')]),
    folder('MCP', [page('Overview', '/docs/mcp'), { type: 'separator', name: 'Tools' }, page('Query', '/docs/mcp/query')]),
  ],
} as Root;
const nav = docsNav(tree);
const names = (id: string) => nav.find((tab) => tab.id === id)?.groups.map(({ title, items }) => [title, ...items.map(({ name }) => name)]);

test('pages are sorted by what a reader came to do', () => {
  assert.deepEqual(names('start'), [
    ['Try it', 'Quickstart'],
  ]);
  assert.deepEqual(names('mcp'), [
    ['MCP server', 'Overview'],
    ['Tools', 'Query'],
  ]);
});

test('a page nobody has sorted yet still shows', () => {
  assert.deepEqual(names('guides'), [
    ['Write', 'Threats, objectives, rules'],
    ['Tune', 'Alert budgets'],
    ['More', 'Brand new'],
  ]);
  assert.deepEqual(names('commands')?.at(-1), ['More', 'opentide zap']);
});

test('a tab without pages is left out', () => {
  assert.equal(
    nav.some(({ id }) => id === 'sdk'),
    false,
  );
});

test("an error code's page is on the commands' tab", () => {
  assert.equal(tabOf(nav, '/docs/cli/diagnostics/object_schema/')?.id, 'commands');
  assert.equal(tabOf(nav, '/docs/usage/quickstart/')?.id, 'start');
  assert.equal(tabOf(nav, '/docs/nowhere/'), undefined);
});

test('the next page is the next one of the menu', () => {
  const mcp = tabOf(nav, '/docs/mcp');
  assert.deepEqual(neighbours(mcp, '/docs/mcp/'), { previous: undefined, next: { name: 'Query', url: '/docs/mcp/query' } });
  assert.deepEqual(neighbours(mcp, '/docs/elsewhere'), {});
});

test('a page says where it is', () => {
  assert.deepEqual(trailOf(tabOf(nav, '/docs/cli/validate/'), '/docs/cli/validate/'), ['Commands', 'Check']);
  assert.deepEqual(trailOf(tabOf(nav, '/docs/mcp'), '/docs/mcp'), ['MCP server']);
  assert.deepEqual(trailOf(undefined, '/docs/nowhere'), []);
});

test('a command shows as it is typed', () => {
  const check = nav.find(({ id }) => id === 'commands')?.groups.find(({ title }) => title === 'Check');
  assert.deepEqual(check?.items, [{ name: 'validate', url: '/docs/cli/validate', code: true }]);
});

test('a group without pages is left out', () => {
  assert.deepEqual(groupsOf([{ type: 'separator', name: 'Empty' }, { type: 'separator', name: 'One' }, page('A', '/a')], 'First'), [
    { title: 'One', items: [{ name: 'A', url: '/a' }] },
  ]);
});

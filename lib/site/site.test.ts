import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agentPage, pageOf, weight } from './agent-page.ts';
import { currentTab, footerColumns, siteTabs } from './links.ts';
import { markdownAddress } from './markdown-address.ts';
import { cli, marked } from './tint.ts';

test('the specifications have their own tab, though they live under the docs', () => {
  assert.equal(currentTab('/docs/cli/validate/'), '/docs/');
  assert.equal(currentTab('/docs'), '/docs/');
  assert.equal(currentTab('/docs/specifications/'), '/docs/specifications/');
  assert.equal(currentTab('/docs/specifications/specs/objects/rule-1.1/'), '/docs/specifications/');
  assert.equal(currentTab('/blog/one/'), '/blog/');
  assert.equal(currentTab('/presentations/horizon/'), '/presentations/');
  assert.equal(currentTab('/proofs/connectors/retry/'), '/proofs/');
  assert.equal(currentTab('/'), undefined);
  assert.equal(currentTab('/docsy/'), undefined);
});

test('no link of the header or the footer leads to an address that moved', () => {
  const links = [...siteTabs, ...footerColumns.flatMap(({ links }) => links)];
  for (const { href } of links) assert.doesNotMatch(href, /^\/(releases|playground)\b/);
});

test('a page and its Markdown have one address each way', () => {
  assert.equal(markdownAddress('/', true), '/agents.md');
  assert.equal(markdownAddress('/docs/cli/validate/', true), '/docs/cli/validate.md');
  assert.equal(markdownAddress('/docs/cli/validate/', false), '/llms.mdx/docs/cli/validate/content.md');
  for (const path of ['/', '/docs/', '/docs/cli/validate/', '/changelog/'])
    assert.equal(pageOf(`https://opentide.org${markdownAddress(path, true)}`), path);
  assert.equal(pageOf('/docs/cli.md#exit-codes'), '/docs/cli/#exit-codes');
  assert.equal(pageOf('https://example.com/a.md'), 'https://example.com/a.md');
});

test('the agent view escapes what a page says, and links only to safe addresses', () => {
  const html = agentPage('# <script>alert(1)</script>\n\n[a](javascript:alert) [b](/docs/cli.md) [c](https://example.com/"x)');
  assert.doesNotMatch(html, /<script|href="javascript|href="https:\/\/example\.com\/"x/);
  assert.match(html, /<a href="\/docs\/cli\/">\/docs\/cli\.md<\/a>/);
  assert.match(html, /^<b># &lt;script&gt;/);
  const code = agentPage('```yaml\nname: <b>x</b>\n```');
  assert.doesNotMatch(code, /<b>x/);
  assert.match(code, /```yaml/);
});

test('a page weighs its bytes, and about a token for every four', () => {
  assert.deepEqual(weight('é'.repeat(200)), { bytes: 400, tokens: 100 });
});

test('coloured text is escaped too', () => {
  assert.equal(marked('\uE000k<a>\uE001 & b'), '<span class="xk">&lt;a&gt;</span> &amp; b');
  assert.doesNotMatch(cli('error[x]: <img src=x>\n✗ <img src=x>'), /<img/);
});

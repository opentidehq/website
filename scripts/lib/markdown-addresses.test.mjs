import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { addMarkdownAddresses } from './markdown-addresses.mjs';

function site(t, files) {
  const out = mkdtempSync(join(tmpdir(), 'markdown-addresses-'));
  writeFileSync(join(out, 'agents.md'), '# opentide');
  t.after(() => rmSync(out, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(out, path)), { recursive: true });
    writeFileSync(join(out, path), text);
  }
  return out;
}

test('a page is served as Markdown at its address with .md, at any depth', (t) => {
  const out = site(t, {
    'index.html': '',
    '404/index.html': '',
    'docs/index.html': '',
    'blog/index.html': '',
    'releases/index.html': '<meta http-equiv="refresh" content="1; url=/changelog/"/>',
    'llms.mdx/docs/content.md': '# docs',
    'llms.mdx/blog/content.md': '# Blog',
    'docs/cli/index.html': '',
    'docs/cli/validate/index.html': '',
    'llms.mdx/docs/cli/content.md': '# CLI',
    'llms.mdx/docs/cli/validate/content.md': '# validate',
  });
  assert.equal(addMarkdownAddresses(out), 4);
  assert.equal(readFileSync(join(out, 'docs.md'), 'utf8'), '# docs');
  assert.equal(readFileSync(join(out, 'blog.md'), 'utf8'), '# Blog');
  assert.equal(readFileSync(join(out, 'docs/cli.md'), 'utf8'), '# CLI');
  assert.equal(readFileSync(join(out, 'docs/cli/validate.md'), 'utf8'), '# validate');
  assert.equal(readFileSync(join(out, 'llms.mdx/docs/cli/content.md'), 'utf8'), '# CLI', 'the old address still works');
});

test('a page name with a dot keeps it', (t) => {
  const out = site(t, { 'docs/specs/rule-1.1/index.html': '', 'llms.mdx/docs/specs/rule-1.1/content.md': '# rule' });
  addMarkdownAddresses(out);
  assert.equal(readFileSync(join(out, 'docs/specs/rule-1.1.md'), 'utf8'), '# rule');
});

test('a page without Markdown fails, and so does Markdown without a page', (t) => {
  assert.throws(() => addMarkdownAddresses(site(t, { 'docs/a/index.html': '', 'docs/b/index.html': '', 'llms.mdx/docs/a/content.md': '' })), /no Markdown for \/docs\/b\//);
  assert.throws(() => addMarkdownAddresses(site(t, { 'llms.mdx/docs/a/content.md': '' })), /\/docs\/a\/ has Markdown but no page/);
  assert.throws(() => addMarkdownAddresses(site(t, { 'index.html': '' })), /run `next build` first/);
});

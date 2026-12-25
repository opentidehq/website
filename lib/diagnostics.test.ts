import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { diagnosticFamilies, diagnosticHref, fitsFilter, parseDiagnostics, parseLints, plainMeaning } from './diagnostics.ts';

const PAGE = `---
title: Diagnostic codes
description: What each code means.
---

Every finding carries a stable \`code\`.

| Code | Meaning |
|------|---------|
| [\`kql_syntax\`](#kql_syntax) | The query does not parse. |

## kql_syntax

The query does not parse: \`a &lt; b\` is fine, a &lt;=> b is not.

Reported by the engine. See [the other code](#kql_unknown_column).

### Example

\`\`\`yaml
## not_a_code
### not a heading
query: a &lt; b
\`\`\`

### How to fix

Fix it.

## kql_unknown_column

The column is not in the [table](https://example.com/).

### How to fix

Rename it.
`;

test('parseDiagnostics reads the introduction and each code, and leaves code blocks alone', () => {
  const { intro, diagnostics } = parseDiagnostics(PAGE);
  assert.equal(intro, 'Every finding carries a stable `code`.');
  assert.deepEqual(diagnostics.map(({ code }) => code), ['kql_syntax', 'kql_unknown_column']);
  assert.equal(diagnostics[0].meaning, 'The query does not parse: `a &lt; b` is fine, a <=> b is not.');
  assert.match(diagnostics[0].body, /^## Example$/m);
  assert.match(diagnostics[0].body, /^## How to fix$/m);
  assert.match(diagnostics[0].body, /^## not_a_code\n### not a heading\nquery: a &lt; b$/m);
  assert.equal(diagnostics[1].body, '## How to fix\n\nRename it.');
});

test('parseDiagnostics finds no codes in a page of another shape', () => {
  assert.deepEqual(parseDiagnostics('---\ntitle: Codes\n---\n\nText.\n\n## A heading\n\nMore.\n').diagnostics, []);
});

test('diagnosticFamilies names a family by the words its codes share, and gathers the small ones', () => {
  const named = (code: string) => ({ code, meaning: '', body: '' });
  const codes = ['google_secops_a', 'google_secops_b', 'google_secops_c_d', 'google_secops_e', 'google_secops_f', 'git', 'kql_a', 'kql_b', 'kql_b_c', 'kql_d', 'kql_e'];
  assert.deepEqual(
    diagnosticFamilies(codes.map(named)).map(({ name, diagnostics }) => [name, diagnostics.length]),
    [['google_secops', 5], ['kql', 5], ['Other codes', 1]],
  );
});

test('diagnosticHref sends a code to its page and leaves every other link', () => {
  const codes = new Map([
    ['kql_syntax', '/docs/cli/diagnostics/kql_syntax/'],
    ['kql_slow', '/docs/cli/lint-rules/kql_slow/'],
  ]);
  assert.equal(diagnosticHref('/docs/cli/diagnostics/#kql_slow', codes), '/docs/cli/lint-rules/kql_slow/');
  assert.equal(diagnosticHref('/docs/cli/lint-rules/#kql_slow', codes), '/docs/cli/lint-rules/kql_slow/');
  assert.equal(diagnosticHref('/docs/cli/diagnostics/#kql_syntax', codes), '/docs/cli/diagnostics/kql_syntax/');
  assert.equal(diagnosticHref('#kql_syntax', codes), '/docs/cli/diagnostics/kql_syntax/');
  assert.equal(diagnosticHref('#how-to-fix', codes), '#how-to-fix');
  assert.equal(diagnosticHref('/docs/cli/lint/#kql_syntax', codes), '/docs/cli/lint/#kql_syntax');
  assert.equal(diagnosticHref('/docs/cli/diagnostics/', codes), '/docs/cli/diagnostics/');
});

const LINTS = `---
title: Lint rules
---

A lint is a finding. | is a character.

| Lint | Group | Level | Platforms | What it finds |
|------|-------|-------|-----------|---------------|
| [\`kql_slow\`](#kql_slow) | performance | warning | Microsoft Sentinel, Microsoft Defender | Slow \\| wide. |
| [\`file_name\`](#file_name) | hygiene | info | All | A name. |

## kql_slow

Slow.

Body.

## file_name

A name.

Body.
`;

test('parseLints adds the group, the level and the platforms of the table', () => {
  const { intro, lints } = parseLints(LINTS);
  assert.equal(intro, 'A lint is a finding. | is a character.');
  assert.deepEqual(
    lints.map(({ code, group, level, platforms, meaning }) => [code, group, level, platforms, meaning]),
    [
      ['kql_slow', 'performance', 'warning', ['Microsoft Sentinel', 'Microsoft Defender'], 'Slow.'],
      ['file_name', 'hygiene', 'info', [], 'A name.'],
    ],
  );
  assert.throws(() => parseLints(LINTS.replace(/^\| \[`file_name.*\n/m, '')), /file_name has a section/);
  assert.deepEqual(parseLints('').lints, []);
});

test('fitsFilter wants every choice made, and a lint for all platforms is one for each', () => {
  const any = { group: '', level: '', platform: '' };
  const slow = { group: 'performance', level: 'warning', platforms: ['Microsoft Sentinel'] };
  assert.ok(fitsFilter(slow, any));
  assert.ok(fitsFilter(slow, { group: 'performance', level: 'warning', platform: 'Microsoft Sentinel' }));
  assert.ok(!fitsFilter(slow, { ...any, group: 'noise' }));
  assert.ok(!fitsFilter(slow, { ...any, level: 'info' }));
  assert.ok(!fitsFilter(slow, { ...any, platform: 'Splunk' }));
  assert.ok(fitsFilter({ ...slow, platforms: [] }, { ...any, platform: 'Splunk' }));
});

test('plainMeaning drops the Markdown and keeps what a code span holds', () => {
  assert.equal(plainMeaning('An unescaped `\\:`, see [the docs](https://example.com/): a \\| b.'), 'An unescaped \\:, see the docs: a | b.');
});

const synced = new URL('../content/docs/cli/diagnostics.mdx', import.meta.url);

test('the synced page has a section for each code of its table', { skip: !existsSync(synced) }, () => {
  const source = readFileSync(synced, 'utf8');
  const { diagnostics } = parseDiagnostics(source);
  const table = [...source.matchAll(/^\| \[`([a-z0-9_]+)`\]\(#\1\) \|/gm)].map((match) => match[1]);
  assert.ok(diagnostics.length > 0, 'no `## <code>` section: each code has a page of its own on the site, read from these');
  assert.deepEqual(diagnostics.map(({ code }) => code), table);
  assert.ok(diagnostics.every(({ meaning, body }) => meaning && body));
});

const syncedLints = new URL('../content/docs/cli/lint-rules.mdx', import.meta.url);

test('the synced page of lints has a row and a section for each', { skip: !existsSync(syncedLints) }, () => {
  const { lints } = parseLints(readFileSync(syncedLints, 'utf8'));
  assert.ok(lints.length > 0);
  assert.ok(lints.every(({ meaning, body }) => meaning && body));
});

import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { rewriteHref } from './docs-sync.mjs';
import { publishedMdxViolations } from './mdx-safety.mjs';
import {
  buildRfcFolderMeta,
  ensureRfcDiscovery,
  escapeMdxProse,
  safeProseHref,
  mergeRfcCatalog,
  parseReadmeIndex,
  parseRfcFile,
  rfcDescription,
  renderRfcDocument,
  renderRfcIndex,
  syncRfcSection,
  withRfcNav,
} from './rfc-sync.mjs';

const PROPOSAL = `# RFC 0006: Sharing on the production merge

- **RFC:** 0006
- **Title:** Sharing on the production merge
- **Author:** Ada
- **Status:** accepted
- **Created:** 2026-09-28
- **Accepted:** 2026-09-28 — normative text in [specs/sharing.md](../specs/sharing.md)
- **Supersedes:** question 8 of [RFC 0005](0005-sharing-system.md)

## Summary

Ship an optional sharing stage on the default branch.

The stage stays off until setup selects it.

## Motivation

Deployment already has this mechanic.
`;

function bannerFrom(mdx) {
  const marker = '<RfcBanner entry=';
  const at = mdx.indexOf(marker);
  assert.notEqual(at, -1);
  const brace = mdx.indexOf('{', at);
  const end = mdx.indexOf(' />', brace);
  const expression = mdx.slice(brace, end).trim();
  const literal = expression.slice(1, -1);
  return JSON.parse(JSON.parse(literal));
}

test('parseRfcFile keeps every metadata field except the ones shown in the title', () => {
  const model = parseRfcFile('0006-sharing-ci.md', PROPOSAL, rewriteHref);
  assert.equal(model.status, 'accepted');
  assert.equal(model.number, '0006');
  assert.equal(model.shortTitle, 'Sharing on the production merge');
  assert.equal(model.description, 'Ship an optional sharing stage on the default branch.');
  assert.equal(model.summary.includes('optional sharing stage'), true);
  assert.equal(model.body.includes('- **Status:**'), false);
  assert.equal(model.body.includes('## Motivation'), true);
  const labels = model.banner.fields.map((field) => field.label);
  assert.deepEqual(labels, ['Author', 'Created', 'Accepted', 'Supersedes']);
  const accepted = model.banner.fields.find((field) => field.label === 'Accepted');
  assert.equal(
    accepted.parts.find((part) => part.kind === 'link').href,
    '/docs/specifications/specs/sharing/',
  );
});

test('renderRfcDocument escapes prose braces and leaves fenced code alone', () => {
  const source = `# RFC 0007: Elastic

- **RFC:** 0007
- **Title:** Elastic
- **Status:** accepted
- **Created:** 2026-09-25

## Summary

Call \`/s/{space_id}/api\` and mention <project> plus paths/{id} in prose.

\`\`\`json
{"space": "{space_id}"}
\`\`\`
`;
  const mdx = renderRfcDocument(parseRfcFile('0007-elastic.md', source, rewriteHref));
  assert.equal(mdx.includes('&lt;project>'), true);
  assert.equal(mdx.includes('{"space": "{space_id}"}'), true);
  assert.equal(mdx.includes('`/s/{space_id}/api`'), true);
  assert.equal(mdx.includes('paths/\\{id\\}'), true);
  const banner = bannerFrom(mdx);
  assert.equal(banner.status, 'accepted');
  assert.equal(banner.number, '0007');
});

test('template pages stay instructional and are not proposals', () => {
  const source = `# RFC 0000: Template

- **Status:** draft | accepted | rejected | superseded

## Summary

One paragraph overview.
`;
  const model = parseRfcFile('0000-template.md', source, rewriteHref);
  assert.equal(model.status, 'template');
  assert.equal(model.title, 'RFC template');
  assert.equal(model.banner.fields.length, 0);
  assert.equal(model.banner.note.includes('not a live RFC'), true);
  const mdx = renderRfcDocument(model);
  assert.equal(mdx.includes('- **Status:**'), true);
  assert.equal(mdx.includes('status: template'), true);
});

const FRONTMATTER_RFC = `---
rfc: 0009
title: A machine-readable vocabulary contract
status: draft
created: 2026-10-14
supersedes: null
---

# RFC 0009 — A machine-readable \`vocabulary\` contract

## Summary

The contract is one file.
`;

test('an RFC with YAML frontmatter keeps its title, status and date out of the body', () => {
  const model = parseRfcFile('0009-x.md', FRONTMATTER_RFC, rewriteHref);
  assert.equal(model.title, 'RFC 0009 — A machine-readable vocabulary contract');
  assert.equal(model.shortTitle, 'A machine-readable vocabulary contract');
  assert.equal(model.status, 'draft');
  assert.equal(model.body.includes('rfc: 0009'), false);
  assert.equal(model.body.startsWith('## Summary'), true);
  assert.deepEqual(
    model.banner.fields.map((field) => [field.label, field.parts.map((part) => part.text).join('')]),
    [['Created', '2026-10-14']],
  );
  const mdx = renderRfcDocument(model);
  assert.equal(mdx.includes('rfc: 0009\ntitle'), false);
  assert.match(mdx, /^---\ntitle: "RFC 0009 — A machine-readable vocabulary contract"\n/);
});

test('frontmatter status wins over nothing, and the bullet header wins over frontmatter', () => {
  const accepted = parseRfcFile('0005-x.md', FRONTMATTER_RFC.replace('status: draft', 'status: accepted'), rewriteHref);
  assert.equal(accepted.status, 'accepted');
  const both = parseRfcFile(
    '0005-x.md',
    `---\nrfc: 0005\ntitle: From frontmatter\nstatus: draft\ncreated: 2026-01-01\n---\n\n# RFC 0005: Heading\n\n- **Title:** From bullets\n- **Status:** accepted\n- **Created:** 2026-02-02\n\n## Summary\n\nText.\n`,
    rewriteHref,
  );
  assert.equal(both.status, 'accepted');
  assert.equal(both.shortTitle, 'From bullets');
  assert.deepEqual(both.banner.fields.map((field) => field.label), ['Created']);
  assert.equal(both.banner.fields[0].parts[0].text, '2026-02-02');
});

test('an RFC without an H1 takes its title from the frontmatter', () => {
  const model = parseRfcFile('0005-x.md', '---\nrfc: 0005\ntitle: "Quoted: title"\nstatus: accepted\n---\n\n## Summary\n\nText.\n', rewriteHref);
  assert.equal(model.title, 'Quoted: title');
  assert.equal(model.status, 'accepted');
});

test('titles are plain text: no backticks in the page title, the card or a reserved row', () => {
  const model = parseRfcFile(
    '0033-x.md',
    '# RFC 0033: Splunk macros of `platforms/splunk.toml`\n\n- **RFC:** 0033\n- **Title:** Splunk macros: **deployed**, as `[[macros]]` of [`splunk.toml`](../x.md)\n- **Status:** draft\n\n## Summary\n\nText.\n',
    rewriteHref,
  );
  assert.equal(model.title, 'RFC 0033: Splunk macros of platforms/splunk.toml');
  assert.equal(model.shortTitle, 'Splunk macros: deployed, as [[macros]] of splunk.toml');
  const [reserved] = mergeRfcCatalog([], parseReadmeIndex('| [0040](0040-x.md) | The `x` kind | Draft |\n'));
  assert.equal(reserved.title, 'The x kind');
  const noTitleField = parseRfcFile('0034-x.md', '# RFC 0034 — About `y`\n\n- **Status:** draft\n\n## Summary\n\nT.\n', rewriteHref);
  assert.equal(noTitleField.shortTitle, 'About y');
});

test('a Summary that is only a list describes the RFC by its first item', () => {
  const model = parseRfcFile(
    '0033-x.md',
    '# RFC 0033: T\n\n- **Status:** draft\n\n## Summary\n\n- **Platform and contract.** `splunk` (Splunk), unchanged block `platform::splunk::1.0`.\n  The macros are configuration.\n- **Identity.** Second item.\n\n## Motivation\n\nWhy.\n',
    rewriteHref,
  );
  assert.equal(
    model.description,
    'splunk (Splunk), unchanged block platform::splunk::1.0. The macros are configuration.',
  );
  assert.equal(model.summary, model.description);
});

test('an RFC with no Summary text still falls back to its number', () => {
  const none = parseRfcFile('0033-x.md', '# RFC 0033: T\n\n- **Status:** draft\n\n## Summary\n\n## Motivation\n\n- A bullet outside the summary.\n', rewriteHref);
  assert.equal(none.description, 'RFC 0033');
});

test('an indented sub-list belongs to the banner field above it', () => {
  const model = parseRfcFile(
    '0012-x.md',
    `# RFC 0012: Rules

- **RFC:** 0012
- **Status:** draft (revision 6)
- **Revised:** 2026-11-27. It now covers:
  - an identity-only root
  - one \`rule\` block
    wrapped onto a second line
- **Issue:** [opentidehq/specifications#24](https://github.com/opentidehq/specifications/issues/24)

## Summary

Text.
`,
    rewriteHref,
  );
  const text = (label) =>
    model.banner.fields.find((field) => field.label === label)?.parts.map((part) => part.text).join('');
  assert.equal(text('Revised'), '2026-11-27. It now covers: an identity-only root; one rule block wrapped onto a second line');
  assert.deepEqual(model.banner.fields.map((field) => field.label), ['Revised', 'Issue']);
  assert.equal(model.body.startsWith('## Summary'), true);
});

test('readme index keeps reserved numbers that have no file', () => {
  const readme = `# RFCs

Proposals live here.

## Index

| RFC | Title | Status |
|-----|-------|--------|
| [0003](0003-per-key-vocabulary-versioning.md) | Per-key vocabulary versioning | proposed |
| [0004](https://github.com/opentidehq/specifications/issues/8) | Sysdig Falco deployer | reserved |

## Numbering

Use four digits.
`;
  const model = parseRfcFile(
    '0003-per-key-vocabulary-versioning.md',
    `# RFC 0003: Per-key vocabulary versioning\n\n- **Title:** Per-key vocabulary versioning\n- **Status:** proposed\n- **Created:** 2026-06-26\n\n## Summary\n\nPer-key versions.\n`,
    rewriteHref,
  );
  const entries = mergeRfcCatalog([model], parseReadmeIndex(readme));
  assert.equal(entries.length, 2);
  assert.equal(entries[0].number, '0003');
  assert.equal(entries[0].external, false);
  assert.equal(entries[1].number, '0004');
  assert.equal(entries[1].status, 'reserved');
  assert.equal(entries[1].external, true);
  assert.equal(entries[1].href, 'https://github.com/opentidehq/specifications/issues/8');
  assert.equal(entries[1].slug, null);

  const index = renderRfcIndex(readme, entries);
  assert.equal(index.includes('<RfcIndex'), true);
  assert.equal(index.includes('| RFC |'), false);
  assert.equal(index.includes('## Numbering'), true);
  assert.equal(index.startsWith('---\ntitle: RFC index\n'), true);

  const meta = buildRfcFolderMeta(entries, '0000-template');
  assert.deepEqual(meta.pages, [
    'index',
    '---Proposed---',
    '0003-per-key-vocabulary-versioning',
    '---Template---',
    '0000-template',
  ]);
});

test('file status wins when the readme is stale', () => {
  const model = parseRfcFile(
    '0002-vocabulary-versioning.md',
    `# RFC 0002: Vocabulary\n\n- **Title:** Vocabulary\n- **Status:** accepted\n\n## Summary\n\nNow accepted.\n`,
    rewriteHref,
  );
  const entries = mergeRfcCatalog(
    [model],
    [{ number: '0002', href: '0002-vocabulary-versioning.md', title: 'Vocabulary', status: 'proposed' }],
  );
  assert.equal(entries.length, 1);
  assert.equal(entries[0].status, 'accepted');
});

test('rfcDescription stops before an unmatched bracket', () => {
  const summary =
    'Add a first-class sharing subsystem to opentide: pluggable connectors, one workspace file sharing.toml in which every destination is a block under its integration (`[[misp]]`, later `[[opencti]]`) carrying its own selection and TLP ceiling, and a CLI family `opentide share` that publishes Tide objects.';
  const description = rfcDescription(summary);
  assert.equal(description.includes('[[misp]]'), false);
  assert.equal(
    description,
    'Add a first-class sharing subsystem to opentide: pluggable connectors, one workspace file sharing.toml in which every destination is a block under its integration…',
  );
});

test('safeProseHref keeps web links and drops off-site schemes', () => {
  assert.equal(safeProseHref('https://example.com/a'), 'https://example.com/a');
  assert.equal(safeProseHref('mailto:docs@example.com'), 'mailto:docs@example.com');
  assert.equal(safeProseHref('/docs/usage/'), '/docs/usage/');
  assert.equal(safeProseHref('#top'), '#top');
  assert.equal(safeProseHref('./other.md'), './other.md');
  assert.equal(safeProseHref('//evil.example/phish'), '#');
  assert.equal(safeProseHref('/\\evil.example'), '#');
  assert.equal(safeProseHref('javascript:alert(1)'), '#');
  assert.equal(safeProseHref('data:text/html,hi'), '#');
});

test('escapeMdxProse neutralizes unsafe link targets in RFC prose', () => {
  const source = [
    'See [docs](https://example.com/a) and [phish](//evil.example/x).',
    'Click [xss](javascript:alert(1)) and [data](<data:text/html,hi>).',
    'Keep [page](/docs/usage/) and [rel](./other.md).',
    '',
    '[evil]: javascript:alert(2)',
    '',
    '```md',
    '[keep](javascript:alert(3))',
    '```',
    '',
    'Inline `[keep](javascript:alert(4))` stays.',
  ].join('\n');
  const escaped = escapeMdxProse(source);
  assert.equal(escaped.includes('](https://example.com/a)'), true);
  assert.equal(escaped.includes('](//evil.example/x)'), false);
  assert.equal(escaped.includes('](/docs/usage/)'), true);
  assert.equal(escaped.includes('](./other.md)'), true);
  assert.equal(escaped.includes('javascript:alert(1)'), false);
  assert.equal(escaped.includes('data:text/html,hi'), false);
  assert.equal(escaped.includes('[evil]: javascript:alert(2)'), false);
  assert.equal(escaped.includes('[evil]: #'), true);
  assert.equal(escaped.includes('[keep](javascript:alert(3))'), true);
  assert.equal(escaped.includes('`[keep](javascript:alert(4))`'), true);
});

test('escapeMdxProse leaves inline code and fences untouched', () => {
  const source = 'Use `{field}` and <Tag> here.\n\n<!-- keep -->\n\n```toml\n<!-- keep -->\nname = "{field}"\n```\n';
  const escaped = escapeMdxProse(source);
  assert.equal(escaped.includes('`{field}`'), true);
  assert.equal(escaped.includes('name = "{field}"'), true);
  assert.equal(escaped.includes('&lt;Tag>'), true);
  const [prose, fence] = escaped.split('```toml\n');
  assert.equal(prose.includes('<!--'), false);
  assert.equal(fence.includes('<!-- keep -->'), true);
});

test('escapeMdxProse ignores a backtick run that is not a CommonMark fence', () => {
  const source = [
    'See this ```not a fence',
    '{globalThis.process.mainModule.require("fs").readFileSync("/etc/hostname","utf8")}',
    '```',
    '',
    '   ```js',
    'export const kept = "{inside}"',
    '   ```',
    '',
    '    ```js',
    'export const indented = 1',
    '    ```',
    '',
  ].join('\n');
  const escaped = escapeMdxProse(source);
  assert.equal(escaped.includes('```not a fence'), true);
  assert.equal(
    escaped.includes('\\{globalThis.process.mainModule.require("fs").readFileSync("/etc/hostname","utf8")\\}'),
    true,
  );
  assert.equal(escaped.includes('export const kept = "{inside}"'), true);
  // MDX disables indented code, so a fence indented four spaces is still a fence.
  assert.equal(escaped.includes('    ```js\nexport const indented = 1\n    ```'), true);
  assert.deepEqual(publishedMdxViolations(escaped, 'fences'), []);
});

test('escapeMdxProse keeps column-1 import and export as prose', () => {
  const source = [
    'export const pwned = globalThis.process.mainModule.require("fs").readFileSync("/etc/hostname","utf8")',
    'import fs from "node:fs"',
    'export default function x() {',
    'return 1',
    '}',
    '',
    'A paragraph can mention export const in the middle.',
    '',
    '`export const literal = 1`',
    '',
  ].join('\n');
  const escaped = escapeMdxProse(source);
  assert.equal(escaped.includes('\nexport const '), false);
  assert.equal(escaped.startsWith(' export const pwned'), true);
  assert.equal(escaped.includes('\n import fs from "node:fs"'), true);
  assert.equal(escaped.includes('\n export default function x() \\{'), true);
  assert.equal(escaped.includes('\n\\}'), true);
  assert.equal(escaped.includes('mention export const in the middle.'), true);
  assert.equal(escaped.includes('`export const literal = 1`'), true);
});

test('escapeMdxProse leaves nothing executable where MDX closes code differently from a fence line', () => {
  const payload = '{globalThis.process.getBuiltinModule("node:child_process").execSync("id")}';
  const cases = {
    'fence in a list item': `- \`\`\`\n  x\n  \`\`\`\n\n${payload}\n`,
    'fence in an ordered item': `1. \`\`\`\n   x\n   \`\`\`\n\nexport const pwned = 1\n`,
    'fence in a blockquote': `> \`\`\`\n> x\n> \`\`\`\n\n${payload}\n`,
    'closer indented four spaces': `\`\`\`\n    \`\`\`\n${payload}\n\`\`\`\n`,
    'closer indented by a tab': `\`\`\`\n\t\`\`\`\n${payload}\n\`\`\`\n`,
    'code span across table cells': `| a | b |\n| - | - |\n| \`x | ${payload} | y\` | z |\n`,
    'comment that hides a fence': `<!-- -->\`\`\`\ntext\n\`\`\`\n${payload}\n\`\`\`\n`,
  };
  for (const [name, source] of Object.entries(cases)) {
    assert.deepEqual(publishedMdxViolations(escapeMdxProse(source), name), [], name);
  }
});

test('escapeMdxProse keeps code inside list items and blockquotes verbatim', () => {
  const source = '- step\n\n  ```toml\n  name = "{field}"\n      ```\n\n> ```\n> <Tag>\n> ```\n\nUse {field}.\n';
  const escaped = escapeMdxProse(source);
  assert.equal(escaped.includes('  name = "{field}"\n      ```'), true);
  assert.equal(escaped.includes('> <Tag>'), true);
  assert.equal(escaped.includes('Use \\{field\\}.'), true);
  assert.deepEqual(publishedMdxViolations(escaped, 'containers'), []);
});

test('syncRfcSection skips symlink RFC files and a symlink rfcs directory', () => {
  const root = mkdtempSync(join(tmpdir(), 'rfc-symlink-'));
  const specs = join(root, 'specifications');
  const out = join(root, 'out');
  const specOut = join(out, 'specifications');
  mkdirSync(join(specs, 'rfcs'), { recursive: true });
  mkdirSync(specOut, { recursive: true });
  const secret = join(root, 'secret.md');
  writeFileSync(secret, 'DEPLOY KEY MATERIAL');
  writeFileSync(
    join(specs, 'rfcs', '0001-real.md'),
    '# RFC 0001: Real\n\n- **Title:** Real\n- **Status:** proposed\n\n## Summary\n\nReal proposal.\n',
  );
  writeFileSync(join(specs, 'rfcs', 'README.md'), '# RFCs\n\n## Index\n\n');
  symlinkSync(secret, join(specs, 'rfcs', '0002-leaked.md'));
  symlinkSync(secret, join(specs, 'rfcs', 'README-link.md'));

  const section = syncRfcSection({
    specificationsRoot: specs,
    specOut,
    outDir: out,
    rewriteHref,
  });
  assert.equal(section.count, 1);
  const published = readdirSync(join(specOut, 'rfcs'));
  assert.equal(published.includes('0002-leaked.mdx'), false);
  const page = readFileSync(join(specOut, 'rfcs', '0001-real.mdx'), 'utf8');
  assert.equal(page.includes('DEPLOY KEY'), false);
  assert.equal(page.includes('Real proposal.'), true);

  const linkedRoot = join(root, 'linked-specs');
  mkdirSync(linkedRoot);
  symlinkSync(join(specs, 'rfcs'), join(linkedRoot, 'rfcs'));
  const linkedOut = join(root, 'linked-out');
  const linkedSpecOut = join(linkedOut, 'specifications');
  mkdirSync(linkedSpecOut, { recursive: true });
  assert.equal(
    syncRfcSection({
      specificationsRoot: linkedRoot,
      specOut: linkedSpecOut,
      outDir: linkedOut,
      rewriteHref,
    }),
    null,
  );
  assert.equal(readdirSync(linkedSpecOut).includes('rfcs'), false);
});

test('ensureRfcDiscovery and withRfcNav are idempotent', () => {
  const once = ensureRfcDiscovery('# Specifications\n\nSee the specs.\n');
  const twice = ensureRfcDiscovery(once);
  assert.equal(once, twice);
  assert.equal(once.includes('](rfcs/README.md)'), true);
  const meta = withRfcNav({ title: 'Specifications', pages: ['index'] });
  assert.deepEqual(withRfcNav(meta).pages, meta.pages);
  assert.equal(meta.pages.at(-1), 'rfcs');
});

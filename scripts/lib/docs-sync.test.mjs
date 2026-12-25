import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import {
  assertNoMarkdownPages,
  buildSpecificationsIndex,
  checkPublishedDocsFreshness,
  extractTitleAndDescription,
  gitHeadForPath,
  gitLinkSha,
  main,
  escapeStrayAngleBrackets,
  postProcessMarkdown,
  promoteCommittedMarkdownToMdx,
  publishedDestName,
  rewriteBrandName,
  rewriteHref,
  rewritePublishedLinks,
  rewriteReleasePageLinks,
  rewriteSiteLinks,
  stripReleasesFromUsageNav,
  unpublishedSpecsUrl,
  SPECS_BLOB,
  stripLeadingH1,
  stripRedundantSummary,
  syncContent,
  transformSpecFrontmatter,
  yamlValue,
} from './docs-sync.mjs';
import { assertNoEscapedMdx, assertTabsRendered, verifyBuiltDocs } from './verify-built-docs.mjs';

const temps = [];

function tempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  temps.push(dir);
  return dir;
}

function gitInit(dir) {
  mkdirSync(dir, { recursive: true });
  execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['-C', dir, 'config', 'user.email', 'docs-sync@test']);
  execFileSync('git', ['-C', dir, 'config', 'user.name', 'docs-sync']);
  execFileSync('git', ['-C', dir, 'config', 'commit.gpgsign', 'false']);
}

function gitCommit(dir, message, paths = ['-A']) {
  execFileSync('git', ['-C', dir, 'add', ...paths]);
  execFileSync('git', ['-C', dir, 'commit', '-m', message], { stdio: 'ignore' });
  return execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
}

function gitCommitAll(dir, message) {
  return gitCommit(dir, message, ['-A']);
}

function writeGitlinks(root, { opentide, specifications }) {
  const indexInfo = [
    `160000 commit ${opentide}\tvendor/opentide`,
    `160000 commit ${specifications}\tvendor/specifications`,
  ].join('\n');
  execFileSync('git', ['-C', root, 'update-index', '--add', '--index-info'], {
    input: `${indexInfo}\n`,
  });
}

after(() => {
  for (const dir of temps) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function writeTree(root, files) {
  for (const [rel, body] of Object.entries(files)) {
    const path = join(root, rel);
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, body);
  }
}

function seedVendorDocs(opentideDocs, specificationsRoot) {
  writeTree(opentideDocs, {
    'usage/meta.json': `${JSON.stringify({ title: 'Usage', pages: ['index', 'installation'] }, null, 2)}\n`,
    'usage/index.md': `---
title: Usage
description: Start here.
---

<Cards>
  <Card title="How opentide works" href="./how-it-works.md" description="Lifecycle." />
</Cards>
`,
    'usage/installation.md': `---
title: Installation
description: Install opentide from PyPI.
---

<Callout type="info">
One install gets the CLI.
</Callout>

<Tabs items={['venv + pip', 'uv']}>

<Tab value="venv + pip">

\`\`\`bash
pip install opentide
\`\`\`

</Tab>

<Tab value="uv">

\`\`\`bash
uv pip install opentide
\`\`\`

</Tab>

</Tabs>

See [configuration](./configuration.md#credentials).
`,
    'usage/quickstart.md': `---
title: Quickstart
description: Five minutes.
---

<Steps>

<Step>

### Install and point at your repo

Do the thing.

</Step>

</Steps>
`,
    'usage/how-it-works.md': `---
title: How it works
description: Lifecycle.
---

Body.
`,
    'cli/meta.json': '{}\n',
    'mcp/meta.json': '{}\n',
    'sdk/meta.json': '{}\n',
  });

  writeTree(specificationsRoot, {
    'site/index.md': `---
title: Specifications
description: Normative specs.
---

# Specifications

See [SPECS](./SPECS.md).
`,
    'SPECS.md': `---
title: Spec index
description: Index of specs.
---

# Spec index
`,
    'GOVERNANCE.md': '# Governance\n\nThe process.\n',
    'conformance.md': '# Conformance\n\nRules.\n',
    'specs/versioning.md': `---
spec: versioning
version: "1.0"
---

# Versioning

## Summary

How versions work.

## Details

See [fixtures](../fixtures/example.json).
`,
    'specs/vocabularies/format.md': `---
title: Vocabulary format
description: Vocabulary files.
---

See [RFC 0003](../../rfcs/0003-per-key-vocabulary-versioning.md) and [pins](../schemas/pins/threat.toml).
`,
    'rfcs/README.md': `# RFCs

Request for Comments (RFCs) document significant specification changes before they land in \`specs/\`.

## Process

1. Open a GitHub [spec-change issue](../.github/ISSUE_TEMPLATE/spec-change.yml)
2. Draft an RFC from [0000-template.md](0000-template.md)

## Index

| RFC | Title | Status |
|-----|-------|--------|
| [0003](0003-per-key-vocabulary-versioning.md) | Per-key vocabulary versioning | proposed |
| [0004](https://github.com/opentidehq/specifications/issues/8) | Sysdig Falco deployer | reserved |

## Numbering

\`0000-template.md\` is the template only.
`,
    'rfcs/0000-template.md': `# RFC 0000: Template

- **Status:** draft | accepted | rejected | superseded

## Summary

One paragraph overview of the proposal.
`,
    'rfcs/0003-per-key-vocabulary-versioning.md': `# RFC 0003: Per-key vocabulary versioning

- **RFC:** 0003
- **Title:** Per-key vocabulary versioning
- **Author:** Ada
- **Status:** proposed
- **Created:** 2026-06-26
- **Supersedes:** file-level version in [RFC 0002](0002-vocabulary-versioning.md)

## Summary

Version each vocabulary key on its own. Pins live under \`schemas/pins/\`.

Use \`{field}::1.0\` and a <project> token outside code.

\`\`\`toml
name = "{field}"
\`\`\`

## Motivation

Enums drifted.
`,
  });
}

test('publishedDestName converts markdown to mdx once', () => {
  assert.equal(publishedDestName('installation.md'), 'installation.mdx');
  assert.equal(publishedDestName('installation.mdx'), 'installation.mdx');
  assert.equal(publishedDestName('meta.json'), 'meta.json');
});

test('yamlValue quotes strings that would break YAML', () => {
  assert.equal(yamlValue('plain'), 'plain');
  assert.equal(yamlValue('say: hello'), '"say: hello"');
  assert.equal(yamlValue('`configurations.splunk` is a saved search'), '"`configurations.splunk` is a saved search"');
});

test('extractTitleAndDescription prefers the summary paragraph', () => {
  const parsed = extractTitleAndDescription('# Title\n\n## Summary\n\nFirst sentence.\n\nMore.\n\n## Next\n');
  assert.equal(parsed.title, 'Title');
  assert.equal(parsed.description, 'First sentence.');
});

test('extractTitleAndDescription writes plain text, never inline markdown', () => {
  const parsed = extractTitleAndDescription(
    '# Splunk search macros (`[[macros]]` of `splunk.toml`)\n\n## Summary\n\nThe **search macros** of [Splunk](https://splunk.com) are `[[macros]]` tables, _not_ saved searches.\n\n## Next\n',
  );
  assert.equal(parsed.title, 'Splunk search macros ([[macros]] of splunk.toml)');
  assert.equal(
    parsed.description,
    'The search macros of Splunk are [[macros]] tables, not saved searches.',
  );
  const lead = extractTitleAndDescription('# `platform::x::1.0`\n\nA **lead** with `code`.\n');
  assert.equal(lead.title, 'platform::x::1.0');
  assert.equal(lead.description, 'A lead with code.');
  const list = extractTitleAndDescription('# T\n\n## Summary\n\n- **Label.** The `first` item.\n- Second.\n');
  assert.equal(list.description, 'Label. The first item.');
});

test('extractTitleAndDescription clips a long description at a word, in plain text', () => {
  const long = `A **${'word '.repeat(100)}**`;
  const { description } = extractTitleAndDescription(`# T\n\n${long}\n`);
  assert.equal(description.length <= 321, true);
  assert.equal(description.includes('*'), false);
  assert.equal(description.endsWith('…'), true);
});

test('transformSpecFrontmatter publishes a plain title that YAML reads as a string', () => {
  const out = transformSpecFrontmatter(
    '# `[[macros]]` of `splunk.toml`\n\n## Summary\n\n**Macros** in `splunk.toml`.\n',
    'specifications/specs/x.mdx',
  );
  assert.match(out, /^---\ntitle: "\[\[macros\]\] of splunk\.toml"\ndescription: Macros in splunk\.toml\.\n---/);
});

test('yamlValue quotes a value that starts with a YAML indicator', () => {
  assert.equal(yamlValue('[[macros]] of x'), '"[[macros]] of x"');
  assert.equal(yamlValue('*emphasis'), '"*emphasis"');
  assert.equal(yamlValue('a [b]'), 'a [b]');
});

test('stripLeadingH1 removes a body heading that duplicates frontmatter', () => {
  const out = stripLeadingH1('---\ntitle: Hello\n---\n\n# Hello\n\nBody.\n');
  assert.equal(out.includes('# Hello'), false);
  assert.equal(out.includes('Body.'), true);
});

test('stripRedundantSummary keeps the Summary section on RFC pages', () => {
  const out = stripRedundantSummary(
    '---\ntitle: RFC 0006\ndescription: Ship the stage.\nrfc: "0006"\n---\n\n## Summary\n\nShip the stage.\n\n## Motivation\n\nWhy.\n',
  );
  assert.equal(out.includes('## Summary'), true);
  assert.equal(out.includes('Ship the stage.'), true);
});

test('stripRedundantSummary drops a duplicated lead paragraph', () => {
  const out = stripRedundantSummary(
    '---\ntitle: Versioning\ndescription: How versions work.\n---\n\n## Summary\n\nHow versions work.\n\nKeep me.\n\n## Details\n\nNope.\n',
  );
  assert.equal(out.includes('## Summary'), false);
  assert.equal(out.includes('Keep me.'), true);
});

test('rewritePublishedLinks sends fixture paths to GitHub', () => {
  const out = rewritePublishedLinks('See [x](../fixtures/example.json).');
  assert.equal(out.includes('https://github.com/opentidehq/specifications/blob/main/fixtures/example.json'), true);
});

test('rewritePublishedLinks leaves RFC links relative and sends schema paths to GitHub', () => {
  const out = rewritePublishedLinks(
    'See [RFC 0003](../../rfcs/0003-per-key-vocabulary-versioning.md) and [pins](../schemas/pins/).',
  );
  assert.equal(out.includes('../../rfcs/0003-per-key-vocabulary-versioning.md'), true);
  assert.equal(out.includes(`${SPECS_BLOB}/rfcs/`), false);
  assert.equal(out.includes(`${SPECS_BLOB}/schemas/pins/`), true);
  assert.equal(out.includes('../schemas/'), false);
});

test('rewritePublishedLinks does not send published specs/vocabularies pages to GitHub', () => {
  const published = rewritePublishedLinks(
    'See [format](vocabularies/format.md) and [catalog](./vocabularies/catalog.md).',
  );
  assert.equal(published.includes(`${SPECS_BLOB}/vocabularies/`), false);
  assert.equal(published.includes('](vocabularies/format.md)'), true);
  assert.equal(published.includes('](./vocabularies/catalog.md)'), true);

  const repoRoot = rewritePublishedLinks(
    'See [tlp](../vocabularies/tlp.vocab.toml) and [also](../../vocabularies/tlp.vocab.toml).',
  );
  assert.equal(repoRoot.includes(`${SPECS_BLOB}/vocabularies/tlp.vocab.toml`), true);
  assert.equal(repoRoot.includes('../vocabularies/'), false);
});

test('rewriteBrandName lowercases the product name but keeps the org suffix and registry identifier', () => {
  const camel = 'Open' + 'Tide';
  const out = rewriteBrandName(`Use ${camel} with ${camel}HQ and \`from opentide import ${camel}\`.`);
  assert.equal(out.includes('Use opentide with'), true);
  assert.equal(out.includes(camel + 'HQ'), true);
  assert.equal(out.includes('from opentide import ' + camel), true);
});

test('rewriteHref turns file-relative markdown into /docs URLs', () => {
  assert.equal(rewriteHref('./how-it-works.md', 'usage'), '/docs/usage/how-it-works/');
  assert.equal(rewriteHref('./configuration.md#credentials', 'usage'), '/docs/usage/configuration/#credentials');
  assert.equal(rewriteHref('../mcp/configuration.md', 'usage'), '/docs/mcp/configuration/');
  assert.equal(rewriteHref('https://example.com/foo.md', 'usage'), 'https://example.com/foo.md');
  assert.equal(rewriteHref('mailto:docs@example.com', 'usage'), 'mailto:docs@example.com');
  assert.equal(rewriteHref('/docs/usage/', 'usage'), '/docs/usage/');
  assert.equal(rewriteHref('//evil.example', 'usage'), '#');
  assert.equal(rewriteHref('/\\evil.example', 'usage'), '#');
  assert.equal(rewriteHref('javascript:alert(1)', 'usage'), '#');
  assert.equal(rewriteHref('data:text/html,hi', 'usage'), '#');
});

test('rewriteHref publishes RFC pages and sends other unpublished trees to GitHub', () => {
  assert.equal(
    rewriteHref('../../rfcs/0003-per-key-vocabulary-versioning.md', 'specifications/specs/vocabularies'),
    '/docs/specifications/rfcs/0003-per-key-vocabulary-versioning/',
  );
  assert.equal(
    rewriteHref('rfcs/README.md', 'specifications'),
    '/docs/specifications/rfcs/',
  );
  assert.equal(
    rewriteHref('../.github/ISSUE_TEMPLATE/spec-change.yml', 'specifications/rfcs'),
    '../.github/ISSUE_TEMPLATE/spec-change.yml',
  );
  assert.equal(
    rewriteHref('../schemas/inflight.shard.1.0.schema.json', 'specifications/specs'),
    `${SPECS_BLOB}/schemas/inflight.shard.1.0.schema.json`,
  );
  assert.equal(
    rewriteHref('./AGENTS.md', 'specifications'),
    `${SPECS_BLOB}/AGENTS.md`,
  );
  assert.equal(
    rewriteHref('./vocabularies/format.md', 'specifications/specs'),
    '/docs/specifications/specs/vocabularies/format/',
  );
});

test('unpublishedSpecsUrl ignores published specification pages', () => {
  assert.equal(unpublishedSpecsUrl('specifications/specs/vocabularies/format.md'), null);
  assert.equal(unpublishedSpecsUrl('specifications/GOVERNANCE.md'), null);
  assert.equal(unpublishedSpecsUrl('specifications/rfcs/0003-per-key-vocabulary-versioning.md'), null);
  assert.equal(
    unpublishedSpecsUrl('specifications/schemas/pins/threat.toml'),
    `${SPECS_BLOB}/schemas/pins/threat.toml`,
  );
});

test('rewriteSiteLinks rewrites Card hrefs and markdown links', () => {
  const src = '<Card href="./how-it-works.md" />\n\n[Install](./installation.md)\n';
  const out = rewriteSiteLinks(src, 'usage/index.mdx');
  assert.equal(out.includes('href="/docs/usage/how-it-works/"'), true);
  assert.equal(out.includes('](/docs/usage/installation/)'), true);
});

test('postProcessMarkdown publishes RFC links on the site and keeps schema links on GitHub', () => {
  const out = postProcessMarkdown(
    'See [RFC 0003](../../rfcs/0003-per-key-vocabulary-versioning.md) and [pins](../schemas/pins/).',
    'specifications/specs/vocabularies/format.mdx',
  );
  assert.equal(out.includes('](/docs/specifications/rfcs/0003-per-key-vocabulary-versioning/)'), true);
  assert.equal(out.includes(`${SPECS_BLOB}/rfcs/0003-per-key-vocabulary-versioning.md`), false);
  assert.equal(out.includes(`${SPECS_BLOB}/schemas/pins/`), true);
});

test('postProcessMarkdown drops HTML comments that MDX cannot parse, outside code fences', () => {
  const out = postProcessMarkdown(
    [
      '---',
      'title: Diagnostic codes',
      '---',
      '',
      '<!-- Generated from src/opentide/data/diagnostics/ by',
      '     scripts/build/render_diagnostics_docs.py. Edit the pages there. -->',
      '',
      'Body text.',
      '<!-- one line -->',
      '',
      '```html',
      '<!-- kept in code -->',
      '```',
    ].join('\n'),
    'cli/diagnostics.mdx',
  );
  assert.equal(out.includes('Generated from'), false);
  assert.equal(out.includes('one line'), false);
  assert.equal(out.includes('<!-- kept in code -->'), true);
  assert.equal(out.includes('Body text.'), true);
});

test('postProcessMarkdown keeps published vocabulary spec links on /docs', () => {
  const out = postProcessMarkdown(
    'See [format](vocabularies/format.md) and [tlp](../vocabularies/tlp.vocab.toml).',
    'specifications/specs/metaschema-keywords.mdx',
  );
  assert.equal(out.includes('](/docs/specifications/specs/vocabularies/format/)'), true);
  assert.equal(out.includes(`${SPECS_BLOB}/vocabularies/format.md`), false);
  assert.equal(out.includes(`${SPECS_BLOB}/vocabularies/tlp.vocab.toml`), true);
});

test('transformSpecFrontmatter injects title from the body h1', () => {
  const out = transformSpecFrontmatter('# Versioning\n\n## Summary\n\nHow versions work.\n', 'specifications/specs/versioning.mdx');
  assert.equal(out.startsWith('---\n'), true);
  assert.equal(out.includes('title: Versioning'), true);
  assert.equal(out.includes('description: How versions work.'), true);
});

test('SKIP_SYNC leaves an existing tree untouched', () => {
  const root = tempDir('docs-sync-skip-');
  const outDir = join(root, 'content', 'docs');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'keep.mdx'), 'stay');
  const result = main({ root, outDir, env: { SKIP_SYNC: '1' } });
  assert.equal(result.skipped, true);
  assert.equal(readFileSync(join(outDir, 'keep.mdx'), 'utf8'), 'stay');
});

test('syncContent does not advertise RFCs when the rfcs directory is a symlink', () => {
  const root = tempDir('docs-sync-rfc-link-');
  const opentideRepo = join(root, 'vendor-src', 'opentide');
  const specificationsRepo = join(root, 'vendor-src', 'specifications');
  gitInit(opentideRepo);
  gitInit(specificationsRepo);
  seedVendorDocs(join(opentideRepo, 'docs'), specificationsRepo);
  gitCommitAll(opentideRepo, 'docs');
  gitCommitAll(specificationsRepo, 'specs');
  rmSync(join(specificationsRepo, 'rfcs'), { recursive: true, force: true });
  const outside = join(root, 'outside-rfcs');
  mkdirSync(outside);
  writeFileSync(
    join(outside, '0001-leaked.md'),
    '# RFC 0001: Leaked\n\n- **Title:** Leaked\n- **Status:** proposed\n\n## Summary\n\nSecret.\n',
  );
  symlinkSync(outside, join(specificationsRepo, 'rfcs'));

  const outDir = join(root, 'content', 'docs');
  syncContent({
    root,
    outDir,
    env: {
      OPENTIDE_DOCS_PATH: join(opentideRepo, 'docs'),
      SPECIFICATIONS_PATH: specificationsRepo,
    },
  });

  const specIndex = readFileSync(join(outDir, 'specifications', 'index.mdx'), 'utf8');
  assert.equal(specIndex.includes('rfcs/'), false);
  assert.equal(specIndex.includes('/docs/specifications/rfcs/'), false);
  assert.equal(existsSync(join(outDir, 'specifications', 'rfcs')), false);
  const specMeta = JSON.parse(readFileSync(join(outDir, 'specifications', 'meta.json'), 'utf8'));
  assert.equal(specMeta.pages.includes('rfcs'), false);
});

test('syncContent emits mdx, stamps SHAs, and rewrites Card hrefs', () => {
  const root = tempDir('docs-sync-run-');
  const opentideRepo = join(root, 'vendor-src', 'opentide');
  const specificationsRepo = join(root, 'vendor-src', 'specifications');
  gitInit(opentideRepo);
  gitInit(specificationsRepo);
  seedVendorDocs(join(opentideRepo, 'docs'), specificationsRepo);
  const opentideSha = gitCommitAll(opentideRepo, 'docs');
  const specificationsSha = gitCommitAll(specificationsRepo, 'specs');

  const outDir = join(root, 'content', 'docs');
  const result = syncContent({
    root,
    outDir,
    env: {
      OPENTIDE_DOCS_PATH: join(opentideRepo, 'docs'),
      SPECIFICATIONS_PATH: specificationsRepo,
    },
  });

  assert.equal(result.skipped, false);
  assert.equal(result.stamp.opentide, opentideSha);
  assert.equal(result.stamp.specifications, specificationsSha);
  assert.equal(result.stamp.format, 'mdx');

  const installation = readFileSync(join(outDir, 'usage', 'installation.mdx'), 'utf8');
  assert.equal(installation.includes('<Tabs items={'), true);
  assert.equal(installation.includes('](/docs/usage/configuration/#credentials)'), true);
  assert.equal(existsSyncMarkdown(outDir), false);

  const usageIndex = readFileSync(join(outDir, 'usage', 'index.mdx'), 'utf8');
  assert.equal(usageIndex.includes('href="/docs/usage/how-it-works/"'), true);

  const specIndex = readFileSync(join(outDir, 'specifications', 'index.mdx'), 'utf8');
  assert.equal(specIndex.includes('](/docs/specifications/SPECS/)'), true);

  const format = readFileSync(join(outDir, 'specifications', 'specs', 'vocabularies', 'format.mdx'), 'utf8');
  assert.equal(format.includes('](/docs/specifications/rfcs/0003-per-key-vocabulary-versioning/)'), true);
  assert.equal(format.includes(`${SPECS_BLOB}/rfcs/0003-per-key-vocabulary-versioning.md`), false);
  assert.equal(format.includes(`${SPECS_BLOB}/schemas/pins/threat.toml`), true);

  const rfcPage = readFileSync(
    join(outDir, 'specifications', 'rfcs', '0003-per-key-vocabulary-versioning.mdx'),
    'utf8',
  );
  assert.equal(rfcPage.includes('status: proposed'), true);
  assert.equal(rfcPage.includes('<RfcBanner'), true);
  assert.equal(rfcPage.includes('- **Status:**'), false);
  assert.equal(rfcPage.includes('name = "{field}"'), true);
  assert.equal(rfcPage.includes('&lt;project>'), true);

  const rfcIndex = readFileSync(join(outDir, 'specifications', 'rfcs', 'index.mdx'), 'utf8');
  assert.equal(rfcIndex.includes('<RfcIndex'), true);
  assert.equal(rfcIndex.includes('| RFC |'), false);
  assert.equal(rfcIndex.includes('https://github.com/opentidehq/specifications/issues/8'), true);
  assert.equal(
    rfcIndex.includes('https://github.com/opentidehq/specifications/blob/main/.github/ISSUE_TEMPLATE/spec-change.yml'),
    true,
  );
  assert.equal(rfcIndex.includes('](/docs/specifications/rfcs/0000-template/)'), true);

  const specMeta = JSON.parse(readFileSync(join(outDir, 'specifications', 'meta.json'), 'utf8'));
  assert.equal(specMeta.pages.includes('rfcs'), true);
  assert.equal(specIndex.includes('](/docs/specifications/rfcs/)'), true);

  assert.equal(gitHeadForPath(join(opentideRepo, 'docs')).sha, opentideSha);
});

function existsSyncMarkdown(outDir) {
  try {
    assertNoMarkdownPages(outDir);
    return false;
  } catch {
    return true;
  }
}

test('syncContent throws when source trees are missing', () => {
  const root = tempDir('docs-sync-missing-');
  assert.throws(
    () => syncContent({ root, outDir: join(root, 'content', 'docs'), env: {} }),
    /Could not resolve OPENTIDE_DOCS_PATH/,
  );
});

test('checkPublishedDocsFreshness fails when the stamp does not match gitlinks', () => {
  const root = tempDir('docs-sync-fresh-');
  const fakeVendor = tempDir('docs-sync-vendor-');
  gitInit(root);
  gitInit(fakeVendor);
  writeFileSync(join(fakeVendor, 'README'), 'x');
  const sha = gitCommitAll(fakeVendor, 'init');
  writeFileSync(join(root, 'README'), 'site');
  execFileSync('git', ['-C', root, 'add', 'README']);
  writeGitlinks(root, { opentide: sha, specifications: sha });
  execFileSync('git', ['-C', root, 'commit', '-m', 'gitlinks'], { stdio: 'ignore' });

  const outDir = join(root, 'content', 'docs');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'usage.mdx'), '---\ntitle: x\n---\n');
  writeFileSync(
    join(outDir, '.sync-stamp.json'),
    `${JSON.stringify({ format: 'mdx', opentide: '0'.repeat(40), specifications: sha }, null, 2)}\n`,
  );

  assert.equal(gitLinkSha(root, 'vendor/opentide'), sha);
  assert.throws(
    () => checkPublishedDocsFreshness({ root, outDir }),
    /vendor\/opentide is/,
  );
});

test('checkPublishedDocsFreshness passes when stamp matches gitlinks', () => {
  const root = tempDir('docs-sync-fresh-ok-');
  const fakeVendor = tempDir('docs-sync-vendor-ok-');
  gitInit(root);
  gitInit(fakeVendor);
  writeFileSync(join(fakeVendor, 'README'), 'x');
  const sha = gitCommitAll(fakeVendor, 'init');
  writeFileSync(join(root, 'README'), 'site');
  execFileSync('git', ['-C', root, 'add', 'README']);
  writeGitlinks(root, { opentide: sha, specifications: sha });
  execFileSync('git', ['-C', root, 'commit', '-m', 'gitlinks'], { stdio: 'ignore' });

  const outDir = join(root, 'content', 'docs');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'usage.mdx'), '---\ntitle: x\n---\n');
  writeFileSync(
    join(outDir, '.sync-stamp.json'),
    `${JSON.stringify({ format: 'mdx', opentide: sha, specifications: sha }, null, 2)}\n`,
  );

  const result = checkPublishedDocsFreshness({ root, outDir });
  assert.equal(result.stamp.opentide, sha);
});

test('checkPublishedDocsFreshness fails when leftover .md pages exist', () => {
  const root = tempDir('docs-sync-md-');
  const fakeVendor = tempDir('docs-sync-vendor-md-');
  gitInit(root);
  gitInit(fakeVendor);
  writeFileSync(join(fakeVendor, 'README'), 'x');
  const sha = gitCommitAll(fakeVendor, 'init');
  writeFileSync(join(root, 'README'), 'site');
  execFileSync('git', ['-C', root, 'add', 'README']);
  writeGitlinks(root, { opentide: sha, specifications: sha });
  execFileSync('git', ['-C', root, 'commit', '-m', 'gitlinks'], { stdio: 'ignore' });

  const outDir = join(root, 'content', 'docs');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'usage.md'), '# leftover');
  writeFileSync(
    join(outDir, '.sync-stamp.json'),
    `${JSON.stringify({ format: 'mdx', opentide: sha, specifications: sha }, null, 2)}\n`,
  );

  assert.throws(
    () => checkPublishedDocsFreshness({ root, outDir }),
    /still include \.md pages/,
  );
});

test('promoteCommittedMarkdownToMdx converts a committed tree in place', () => {
  const root = tempDir('docs-sync-promote-');
  const fakeVendor = tempDir('docs-sync-vendor-promote-');
  gitInit(root);
  gitInit(fakeVendor);
  writeFileSync(join(fakeVendor, 'README'), 'x');
  const sha = gitCommitAll(fakeVendor, 'init');
  writeFileSync(join(root, 'README'), 'site');
  execFileSync('git', ['-C', root, 'add', 'README']);
  writeGitlinks(root, { opentide: sha, specifications: sha });
  execFileSync('git', ['-C', root, 'commit', '-m', 'gitlinks'], { stdio: 'ignore' });

  const outDir = join(root, 'content', 'docs');
  mkdirSync(join(outDir, 'usage'), { recursive: true });
  writeFileSync(
    join(outDir, 'usage', 'index.md'),
    '---\ntitle: Usage\n---\n\n<Card href="./how-it-works.md" />\n',
  );
  const result = promoteCommittedMarkdownToMdx({ root, outDir });
  assert.equal(result.converted, 1);
  assert.equal(result.stamp.opentide, sha);
  const body = readFileSync(join(outDir, 'usage', 'index.mdx'), 'utf8');
  assert.equal(body.includes('href="/docs/usage/how-it-works/"'), true);
  assert.throws(() => readFileSync(join(outDir, 'usage', 'index.md')));
});

test('verifyBuiltDocs rejects escaped Tabs and missing tablist markup', () => {
  const outDir = tempDir('docs-sync-verify-');
  mkdirSync(join(outDir, 'docs/usage/installation'), { recursive: true });
  mkdirSync(join(outDir, 'docs/usage/quickstart'), { recursive: true });
  writeFileSync(
    join(outDir, 'docs/usage/installation/index.html'),
    '<p>&lt;Tabs items={["venv + pip"]}&gt;</p><p>One install gets the CLI</p><p>venv + pip</p><p>uv</p>',
  );
  writeFileSync(join(outDir, 'docs/usage/index.html'), '<p>How opentide works</p>');
  writeFileSync(join(outDir, 'docs/usage/quickstart/index.html'), '<p>Install and point at your repo</p>');
  assert.throws(() => verifyBuiltDocs(outDir), /escaped MDX tags/);
});

test('verifyBuiltDocs accepts rendered tablist markup', () => {
  const outDir = tempDir('docs-sync-verify-ok-');
  mkdirSync(join(outDir, 'docs/usage/installation'), { recursive: true });
  mkdirSync(join(outDir, 'docs/usage/quickstart'), { recursive: true });
  writeFileSync(
    join(outDir, 'docs/usage/installation/index.html'),
    '<aside class="note" data-type="info"><p>One install gets the CLI</p></aside><div role="tablist"><button role="tab">venv + pip</button><button role="tab">uv</button></div>',
  );
  writeFileSync(
    join(outDir, 'docs/usage/index.html'),
    '<a class="card" href="/docs/usage/how-it-works/">How opentide works</a>',
  );
  writeFileSync(
    join(outDir, 'docs/usage/quickstart/index.html'),
    '<div class="steps"><h3>Install and point at your repo</h3></div>',
  );
  const result = verifyBuiltDocs(outDir);
  assert.equal(result.installation.includes('role="tablist"'), true);
  assertNoEscapedMdx(result.installation, 'fixture');
  assertTabsRendered(result.installation, 'fixture', ['venv + pip', 'uv']);
});

test('generated specifications index sends AGENTS.md to GitHub', () => {
  const out = postProcessMarkdown(buildSpecificationsIndex(), 'specifications/index.mdx');
  assert.equal(out.includes('/docs/specifications/AGENTS/'), false);
  assert.equal(out.includes(`${SPECS_BLOB}/AGENTS.md`), true);
});

test('verifyBuiltDocs wants a rendered note on some page of the guides', () => {
  const outDir = tempDir('docs-sync-verify-note-');
  const page = (path, html) => {
    mkdirSync(join(outDir, path), { recursive: true });
    writeFileSync(join(outDir, path, 'index.html'), html);
  };
  page('docs/usage/installation', '<div role="tablist"><button role="tab">uv</button></div>');
  page('docs/usage', '<a class="card">How opentide works</a>');
  page('docs/usage/quickstart', '<div class="steps"></div>');
  assert.throws(() => verifyBuiltDocs(outDir), /no page with a rendered Callout/);
  page('docs/usage/tutorial', '<aside class="note" data-type="info"></aside>');
  assert.doesNotThrow(() => verifyBuiltDocs(outDir));
});

test('verifyBuiltDocs rejects a format spec that links RFCs without a rendered index', () => {
  const outDir = tempDir('docs-sync-verify-rfc-');
  mkdirSync(join(outDir, 'docs/usage/installation'), { recursive: true });
  mkdirSync(join(outDir, 'docs/usage/quickstart'), { recursive: true });
  mkdirSync(join(outDir, 'docs/specifications/specs/vocabularies/format'), { recursive: true });
  writeFileSync(
    join(outDir, 'docs/usage/installation/index.html'),
    '<aside class="note" data-type="info"><p>One install gets the CLI</p></aside><div role="tablist"><button role="tab">venv + pip</button><button role="tab">uv</button></div>',
  );
  writeFileSync(
    join(outDir, 'docs/usage/index.html'),
    '<a class="card" href="/docs/usage/how-it-works/">How opentide works</a>',
  );
  writeFileSync(
    join(outDir, 'docs/usage/quickstart/index.html'),
    '<div class="steps"><h3>Install and point at your repo</h3></div>',
  );
  writeFileSync(
    join(outDir, 'docs/specifications/specs/vocabularies/format/index.html'),
    '<a href="/docs/specifications/rfcs/0003-per-key-vocabulary-versioning/">RFC 0003</a>',
  );
  assert.throws(() => verifyBuiltDocs(outDir), /was not built/);
});

test('postProcessMarkdown is idempotent for site links', () => {
  const once = postProcessMarkdown(
    '---\ntitle: Usage\n---\n\n[Install](./installation.md)\n',
    'usage/index.mdx',
  );
  const twice = postProcessMarkdown(once, 'usage/index.mdx');
  assert.equal(once, twice);
});

test('transformSpecFrontmatter keeps an existing title', () => {
  const src = '---\ntitle: Kept\ndescription: Lead.\n---\n\n# Kept\n\nBody.\n';
  const out = transformSpecFrontmatter(src, 'specifications/SPECS.mdx');
  assert.equal(out.includes('title: Kept'), true);
  assert.equal(out.includes('# Kept'), false);
});

test('checkPublishedDocsFreshness fails when the stamp file is missing', () => {
  const root = tempDir('docs-sync-stamp-missing-');
  gitInit(root);
  writeFileSync(join(root, 'README'), 'site');
  gitCommitAll(root, 'init');
  const outDir = join(root, 'content', 'docs');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'usage.mdx'), '---\ntitle: x\n---\n');
  assert.throws(
    () => checkPublishedDocsFreshness({ root, outDir }),
    /sync-stamp\.json is missing/,
  );
});

test('workspace committed docs match vendor gitlinks and are mdx', () => {
  checkPublishedDocsFreshness();
});

test('verifyBuiltDocs fails when a required page is missing', () => {
  const outDir = tempDir('docs-sync-verify-missing-');
  assert.throws(() => verifyBuiltDocs(outDir), /Missing built page/);
});

test('incomplete OPENTIDE_DOCS_PATH is rejected', () => {
  const root = tempDir('docs-sync-incomplete-');
  const docs = join(root, 'docs');
  mkdirSync(docs, { recursive: true });
  assert.throws(
    () =>
      syncContent({
        root,
        outDir: join(root, 'content', 'docs'),
        env: { OPENTIDE_DOCS_PATH: docs },
      }),
    /incomplete documentation tree/,
  );
});

test('release notes leave the docs tree for the product page', () => {
  assert.equal(
    rewriteReleasePageLinks('See [Releases](/docs/usage/releases/) and [notes](/docs/usage/releases).'),
    'See [Releases](/changelog/) and [notes](/changelog/).',
  );
  const out = postProcessMarkdown('[Releases](/docs/usage/releases/)', 'usage/index.mdx');
  assert.equal(out.includes('](/changelog/)'), true);
  assert.equal(out.includes('/docs/usage/releases'), false);

  const outDir = tempDir('docs-releases-nav-');
  mkdirSync(join(outDir, 'usage'), { recursive: true });
  writeFileSync(
    join(outDir, 'usage', 'meta.json'),
    `${JSON.stringify({ pages: ['installation', 'releases', 'tutorial'] }, null, 2)}\n`,
  );
  stripReleasesFromUsageNav(outDir);
  const meta = JSON.parse(readFileSync(join(outDir, 'usage', 'meta.json'), 'utf8'));
  assert.deepEqual(meta.pages, ['installation', 'tutorial', '!releases']);
});

test('syncContent falls back to a generated specifications index', () => {
  const root = tempDir('docs-sync-stub-index-');
  const opentideRepo = join(root, 'vendor-src', 'opentide');
  const specificationsRepo = join(root, 'vendor-src', 'specifications');
  gitInit(opentideRepo);
  gitInit(specificationsRepo);
  writeTree(join(opentideRepo, 'docs'), {
    'usage/meta.json': '{}\n',
    'usage/index.md': '---\ntitle: Usage\n---\n\nHi.\n',
    'cli/meta.json': '{}\n',
    'mcp/meta.json': '{}\n',
    'sdk/meta.json': '{}\n',
  });
  writeTree(specificationsRepo, {
    'specs/versioning.md': '# Versioning\n\n## Summary\n\nHow versions work.\n',
  });
  gitCommitAll(opentideRepo, 'docs');
  gitCommitAll(specificationsRepo, 'specs');

  const outDir = join(root, 'content', 'docs');
  syncContent({
    root,
    outDir,
    env: {
      OPENTIDE_DOCS_PATH: join(opentideRepo, 'docs'),
      SPECIFICATIONS_PATH: specificationsRepo,
    },
  });
  const index = readFileSync(join(outDir, 'specifications', 'index.mdx'), 'utf8');
  assert.equal(index.includes('Normative specifications define the contract'), true);
  assert.equal(index.includes('](/docs/specifications/SPECS/)'), true);
  assert.equal(index.includes('/docs/specifications/AGENTS/'), false);
  assert.equal(index.includes(`${SPECS_BLOB}/AGENTS.md`), true);
});

test('escapeStrayAngleBrackets escapes prose operators but keeps tags and code', () => {
  const input = [
    'The CQL link operator <=> appears outside correlate(), and a < b.',
    'Keep `<=>` and `a <= b` in code, and <div>tags</div> <!-- c --> <>x</>.',
    '```',
    'x <= y',
    '```',
  ].join('\n');
  assert.equal(
    escapeStrayAngleBrackets(input),
    [
      'The CQL link operator &lt;=> appears outside correlate(), and a &lt; b.',
      'Keep `<=>` and `a <= b` in code, and <div>tags</div> <!-- c --> <>x</>.',
      '```',
      'x <= y',
      '```',
    ].join('\n'),
  );
});

test('postProcessMarkdown publishes a page with a bare <=> operator', () => {
  const out = postProcessMarkdown('# T\n\nThe CQL link operator <=> links fields.\n', 'cli/diagnostics.mdx');
  assert.match(out, /&lt;=>/);
});

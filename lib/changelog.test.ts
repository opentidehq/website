import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readPublishedCrates } from '../scripts/lib/crates-derive.mjs';
import {
  SOURCES,
  changelogMarkdown,
  getChangelog,
  headingPart,
  inOrder,
  parseEntry,
  parseReleases,
  releaseMarkdown,
  type ProjectId,
} from './changelog.ts';
import { GENERATED_OPENTIDE_CRATES } from './generated/opentide-crates.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = (id: ProjectId) => SOURCES.find((project) => project.id === id)!;
const kindsOf = (markdown: string) => parseReleases(source('explorer'), markdown)[0].ch.map(({ k, h }) => [k, h]);

const notes = `---
title: Releases
---

Intro that the page does not repeat.

## 1.2.0 — 2 March 2026

Rules deploy again. Upgrade if a changed rule was skipped.

A second paragraph.

**Install**

\`\`\`bash
pip install opentide==1.2.0
\`\`\`

**Upgrade**

1. Run \`opentide validate\`.
2. Regenerate CI.

**Fixed**

- **Setup no longer prints a traceback** ([#12](https://example.com/12)).

**Breaking changes**

- **\`deploy\` includes rules in \`objects/rules/\`** ([#13](https://example.com/13)). It read &lt;name>.yaml before.

**Links**

- [PyPI](https://pypi.org/project/opentide/1.2.0/)
- [CHANGELOG](https://github.com/opentidehq/opentide/blob/development/CHANGELOG.md)

See the [CHANGELOG](https://github.com/opentidehq/opentide/blob/development/CHANGELOG.md) for every change.
`;

test('public notes become a release: summary, steps, changes with breaking first, links', () => {
  const [release] = parseReleases(source('opentide'), notes);
  assert.equal(release.v, '1.2.0');
  assert.equal(release.d, '2026-03-02');
  assert.equal(release.s, 'Rules deploy again. Upgrade if a changed rule was skipped.');
  assert.deepEqual(
    release.up.map(({ t }) => t),
    ['Run `opentide validate`.', 'Regenerate CI.'],
  );
  assert.deepEqual(release.ch, [
    {
      k: 'breaking',
      h: '`deploy` includes rules in `objects/rules/`',
      b: 'It read <name>.yaml before.',
      r: [['#13', 'https://example.com/13']],
    },
    { k: 'fixed', h: 'Setup no longer prints a traceback', r: [['#12', 'https://example.com/12']] },
  ]);
  assert.deepEqual(release.l, [['PyPI', 'https://pypi.org/project/opentide/1.2.0/']]);
  assert.equal(release.i, 'pip install opentide==1.2.0');
});

test("an entry the public notes give in a line takes its detail from opentide's full record", () => {
  const full = '## [1.2.0] - 2026-03-02\n\n### Fixed\n\n- **Setup no longer prints a traceback.** A missing folder is now a message.\n';
  const [release] = parseReleases(source('opentide'), notes, full);
  assert.equal(release.ch.at(-1)?.b, 'A missing folder is now a message.');
});

test('headings name a kind of change, the upgrade steps, or something else', () => {
  assert.equal(headingPart('Bug fixes'), 'fixed');
  assert.equal(headingPart('Breaking changes for authors'), 'breaking');
  assert.equal(headingPart('Security (CVE-2026-1)'), 'security');
  assert.equal(headingPart('Upgrading from 0.9'), 'upgrade');
  assert.equal(headingPart('What this version is'), null);
});

test('an entry marked breaking counts as breaking, whatever list it is in', () => {
  const file = (entry: string) => `## 1.0.0 - 2026-01-02\n\n### Changed\n\n- ${entry}\n`;
  for (const entry of ['**Breaking:** `--all` is gone.', '**Breaking: `--all` is gone.**', '**Breaking** — `--all` is gone.']) {
    assert.deepEqual(kindsOf(file(entry)), [['breaking', '`--all` is gone']], entry);
  }
  assert.deepEqual(kindsOf(file('`--all` is not breaking anything.')), [['changed', '`--all` is not breaking anything']]);
});

test('a headline ends at its sentence, not inside code or a version', () => {
  assert.deepEqual(parseEntry('Reads `a. B` and 1.2 files. More here.'), {
    breaking: false,
    h: 'Reads `a. B` and 1.2 files',
    b: 'More here.',
    r: [],
  });
  assert.equal(parseEntry('**The server** answers a pull again. It stopped before.').h, '**The server** answers a pull again');
});

test('nested lists, code and groups stay with their entry', () => {
  const [release] = parseReleases(
    source('crates'),
    '## [1.0.0] - 2026-01-02\n\n### Added\n\n#### `opentide-kql`\n\n- **Joins.** Two kinds:\n  - inner,\n    and left\n  - outer\n\n  ```kql\n  A | join B\n  ```\n\n## Not a heading of a version\n'.replace(
      '\n## Not a heading of a version\n',
      '',
    ),
  );
  assert.deepEqual(release.ch, [
    { k: 'added', h: 'Joins', b: 'Two kinds:\n- inner, and left\n- outer\n\n```kql\nA | join B\n```', g: 'opentide-kql' },
  ]);
});

test('a heading in a code block is code', () => {
  assert.equal(parseReleases(source('explorer'), '## 1.0.0 - 2026-01-02\n\nText.\n\n```md\n## 9.9.9 - nonsense\n```\n').length, 1);
});

test('a heading that is not a version and a real day fails the sync, and is left out of a build', () => {
  for (const heading of ['## 1.0.0', '## 1.0.0 - 2026-02-31', '## 1.0.0 - 31 Smarch 2026', '## Notes']) {
    const markdown = `## 1.1.0 - 2026-03-01\n\nFine.\n\n${heading}\n\nOdd.\n`;
    assert.throws(() => parseReleases(source('explorer'), markdown), /not a version and a date/, heading);
    const problems: string[] = [];
    assert.deepEqual(
      parseReleases(source('explorer'), markdown, undefined, (problem) => problems.push(problem)).map(({ v }) => v),
      ['1.1.0'],
    );
    assert.equal(problems.length, 1);
  }
  assert.throws(() => parseReleases(source('explorer'), '## [Unreleased]\n'), /no versions/);
});

test('links written relative to a repository point into it', () => {
  const [release] = parseReleases(
    source('crates'),
    '## 1.0.0 - 2026-01-02\n\nSee [the guide](../docs/a.md), [docs](/docs/) and [#1](https://example.com/1).\n',
  );
  assert.equal(
    release.s,
    'See [the guide](https://github.com/opentidehq/opentide/blob/development/docs/a.md), [docs](/docs/) and [#1](https://example.com/1).',
  );
});

test('the extension installs under the id of the registry that carries the version', () => {
  const [stable, first, mirror] = parseReleases(
    source('vscode'),
    '## 1.4.2 - 2026-12-20\n\nA.\n\n## 0.3.3 - 2026-10-03\n\nB.\n\n## 0.3.2 - 2026-10-02\n\nC.\n',
  );
  assert.equal(stable.i, 'code --install-extension opentide.opentide-vscode@1.4.2');
  assert.equal(first.i, 'code --install-extension opentide.opentide-vscode@0.3.3');
  assert.equal(mirror.i, 'codium --install-extension opentidehq.opentide@0.3.2');
  assert.deepEqual(
    mirror.l.map(([label]) => label),
    ['Open VSX', 'GitHub Release'],
  );
  // Before 1.0 an odd minor was a pre-release; 1.5.0 is as stable as 1.4.2.
  assert.deepEqual([stable.pre, first.pre], [undefined, 1]);
  assert.equal(parseReleases(source('vscode'), '## 1.5.0 - 2026-12-30\n\nA.\n')[0].pre, undefined);
});

test('a version no registry carries has a tag and no install command', () => {
  const [release] = parseReleases(source('crates'), '## 0.9.0 - 2026-09-01\n\nThe language server.\n');
  assert.equal(release.i, undefined);
  assert.equal(release.tagged, 1);
  assert.deepEqual(release.l, [['GitHub Release', 'https://github.com/opentidehq/language-server/releases/tag/v0.9.0']]);
});

test('releases are newest first, and the projects take turns on one day', () => {
  const made = (id: ProjectId, ...versions: string[]) => parseReleases(source(id), versions.map((v) => `## ${v}\n\nText.\n`).join('\n'));
  const order = inOrder([
    ...made('vscode', '1.1.0 - 2026-01-02', '1.0.0 - 2026-01-02'),
    ...made('opentide', '3.0.0 - 2026-01-02', '2.0.0 - 2026-01-01'),
  ]);
  assert.deepEqual(
    order.map(({ v }) => v),
    ['3.0.0', '1.1.0', '1.0.0', '2.0.0'],
  );
});

test("every project's committed changelog parses, whole", async () => {
  for (const project of SOURCES) {
    const markdown = readFileSync(join(root, project.file), 'utf8');
    const releases = parseReleases(project, markdown);
    assert.equal(releases[0].v, /^## \[?(\d+\.\d+\.\d+)/m.exec(markdown)?.[1], project.id);
    assert.ok(
      releases.every(({ s, ch }) => s || ch.length > 0),
      project.id,
    );
  }
  const changelog = await getChangelog(root);
  const ids = changelog.releases.map(({ p, v }) => `${p}-${v}`);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(changelog.releases.every(({ ch }) => ch.every(({ h }) => h && !h.startsWith('**Breaking'))));
});

test('an agent reads the newest release of each project whole, and every release in a line', async () => {
  const changelog = await getChangelog(root);
  const markdown = changelogMarkdown(changelog);
  for (const { id, name } of changelog.projects) {
    const newest = changelog.releases.find(({ p }) => p === id)!;
    assert.ok(markdown.includes(releaseMarkdown(newest, name)), id);
  }
  assert.equal(markdown.match(/^- .+ \d+\.\d+\.\d+, \d{4}-\d\d-\d\d/gm)?.length, changelog.releases.length);
});

test('the crate list is the workspace of the synced checkout', (t) => {
  const crates = join(root, 'vendor/opentide/crates');
  if (!existsSync(crates)) {
    t.skip('no opentide checkout');
    return;
  }
  assert.deepEqual(
    readPublishedCrates(crates).crates.map(({ name }) => name),
    GENERATED_OPENTIDE_CRATES.map(({ name }) => name),
    'lib/generated/opentide-crates.ts is stale: run `pnpm sync:content`',
  );
});

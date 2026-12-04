import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { CRATES_DIR, deriveCrates, readCrateManifest, readPublishedCrates } from './crates-derive.mjs';

const temps = [];
after(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

/** A throwaway opentide tree whose `crates/<dir>/Cargo.toml` hold the given manifests. */
function opentideTree(manifests) {
  const root = mkdtempSync(join(tmpdir(), 'crates-derive-'));
  temps.push(root);
  mkdirSync(join(root, CRATES_DIR), { recursive: true });
  for (const [dir, body] of Object.entries(manifests)) {
    mkdirSync(join(root, CRATES_DIR, dir), { recursive: true });
    if (body !== null) writeFileSync(join(root, CRATES_DIR, dir, 'Cargo.toml'), body);
  }
  return root;
}

const pkg = (name, extra = '') => `[package]\nname = "${name}"\nversion.workspace = true\n${extra}\n[dependencies]\nserde = "1"\n`;

test('a manifest declares its crate with its description', () => {
  assert.deepEqual(readCrateManifest(pkg('opentide-kql', 'description = "KQL engine."')), {
    name: 'opentide-kql',
    description: 'KQL engine.',
  });
});

test('publish = false and an empty registry list declare no published crate', () => {
  assert.equal(readCrateManifest(pkg('opentide-wasm', 'publish = false')), null);
  assert.equal(readCrateManifest(pkg('opentide-wasm', 'publish = []')), null);
  assert.ok(readCrateManifest(pkg('opentide-kql', 'publish = ["crates-io"]')));
});

test('a workspace-only manifest or an inherited description', () => {
  assert.equal(readCrateManifest('[workspace]\nmembers = ["crates/*"]\n'), null);
  assert.equal(readCrateManifest(pkg('opentide-kql', 'description.workspace = true'))?.description, '');
});

test('the published crates are every directory with a publishable manifest, by name', () => {
  const root = opentideTree({
    'opentide-spl': pkg('opentide-spl'),
    'opentide-cassette': pkg('opentide-cassette', 'publish = false'),
    opentide: pkg('opentide'),
    testdata: null,
    'opentide-broken': '[package\nname = ',
  });
  writeFileSync(join(root, CRATES_DIR, 'AGENTS.md'), '# not a crate\n');
  const { crates, warnings } = readPublishedCrates(join(root, CRATES_DIR));
  assert.deepEqual(
    crates.map((crate) => crate.name),
    ['opentide', 'opentide-spl'],
  );
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /opentide-broken/);
});

test('deriving writes a module the page can import', () => {
  const root = opentideTree({ 'opentide-new': pkg('opentide-new', 'description = "it\'s \\"quoted\\""'), opentide: pkg('opentide') });
  const out = join(mkdtempSync(join(tmpdir(), 'crates-derive-out-')), 'opentide-crates.ts');
  temps.push(join(out, '..'));
  const result = deriveCrates({ opentideRoot: root, sha: 'abc123', outPath: out });
  assert.deepEqual(result, { written: true, count: 2, warnings: [] });
  const text = readFileSync(out, 'utf8');
  assert.match(text, /GENERATED FILE/);
  assert.match(text, /export const CRATES_SOURCE = "abc123";/);
  assert.match(text, /\{ name: "opentide", description: "" \},\n {2}\{ name: "opentide-new", description: "it's \\"quoted\\"" \},/);
});

test('a checkout without crates, or with none published, keeps the committed list', () => {
  const out = join(mkdtempSync(join(tmpdir(), 'crates-derive-keep-')), 'opentide-crates.ts');
  temps.push(join(out, '..'));
  writeFileSync(out, 'committed');
  const bare = mkdtempSync(join(tmpdir(), 'crates-derive-bare-'));
  temps.push(bare);
  assert.equal(deriveCrates({ opentideRoot: bare, outPath: out }).written, false);
  const none = opentideTree({ 'opentide-wasm': pkg('opentide-wasm', 'publish = false') });
  assert.equal(deriveCrates({ opentideRoot: none, outPath: out }).written, false);
  assert.equal(readFileSync(out, 'utf8'), 'committed');
});

test('every generated module is committed, not ignored', () => {
  // lib/generated/.gitignore ignores everything it does not name: a generated module it misses is
  // never committed by the sync, and CI, which builds without submodules, cannot import it.
  const dir = join(import.meta.dirname, '..', '..', 'lib', 'generated');
  const ignore = readFileSync(join(dir, '.gitignore'), 'utf8').split('\n');
  for (const name of readdirSync(dir).filter((file) => file.endsWith('.ts'))) {
    assert.ok(ignore.includes(`!${name}`), `lib/generated/.gitignore does not commit ${name}`);
  }
});

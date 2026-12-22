#!/usr/bin/env node
/**
 * Run what the home page shows through the released opentide.
 *
 * The home page shows five files of one repository (lib/home/objects.json) and a working block of
 * every platform (lib/home/platforms.json). This writes them into a repository made by
 * `opentide setup`, one rule for each platform's block, then runs the checks the page describes:
 *
 *   opentide validate --strict
 *   opentide deploy --dry-run --strategy PREVIEW --all     (the five files, with placeholder credentials)
 *
 * Needs `opentide` on PATH: `pip install opentide`, then `pnpm verify:home`.
 */
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(readFileSync(join(root, 'lib/home', name), 'utf8'));
const { files } = read('objects.json');
const platforms = read('platforms.json');
/** The text without the marks that carry its colours: U+E000, a class and U+E001 around each token. */
const plain = (text) => text.replace(/\uE000.|\uE001/g, '');

// opentide reads TF_BUILD, GITHUB_ACTIONS and CI to pick a CI flavour and then diffs against the
// CI's remote branches. The scratch repository has no history, so it runs without those markers.
const CI_MARKERS = new Set(['TF_BUILD', 'GITHUB_ACTIONS', 'CI', 'GITLAB_CI']);
const environment = Object.fromEntries(Object.entries(process.env).filter(([name]) => !CI_MARKERS.has(name)));

let failed = 0;
function opentide(cwd, args, env = {}) {
  const command = `opentide ${args.join(' ')}`;
  try {
    const out = execFileSync('opentide', args, {
      cwd,
      env: { ...environment, COLUMNS: '120', ...env },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    console.log(`  ✓ ${command}  →  ${out.trim().split('\n').at(-1) ?? ''}`);
  } catch (error) {
    failed += 1;
    console.log(`  ✗ ${command}\n${error.stdout ?? ''}${error.stderr ?? ''}`);
  }
}

function repository(directory, used, contents) {
  mkdirSync(directory);
  opentide(directory, ['setup', '--yes', '--path', directory, ...used.flatMap((name) => ['--platform', name]), '--ci', 'none']);
  for (const [path, text] of Object.entries(contents)) {
    mkdirSync(dirname(join(directory, path)), { recursive: true });
    writeFileSync(join(directory, path), `${plain(text).trimEnd()}\n`);
  }
}

/** `$NAME` references in the platforms' configuration, set to placeholders so that it loads. */
function placeholders(directory) {
  const folder = join(directory, '.opentide/configurations/platforms');
  const text = readdirSync(folder)
    .map((name) => readFileSync(join(folder, name), 'utf8'))
    .join('\n');
  return Object.fromEntries([...text.matchAll(/"\$([A-Z][A-Z0-9_]*)"/g)].map(([, name]) => [name, 'placeholder']));
}

const objects = Object.fromEntries(Object.values(files).map(({ path, text }) => [path, text]));
const rule = plain(files.rule.text);

/** The page's rule with one platform's block in place of its own. */
function ruleOn({ k: platform, n: name, ex }) {
  const block = plain(ex)
    .trimEnd()
    .replace(/^(?=.)/gm, '  ');
  const text = rule
    .slice(0, rule.indexOf('\nconfigurations:'))
    .replace(/^name: .*$/m, `name: Example on ${name}`)
    .replace(/^(\s+uuid: ).*$/m, `$1${randomUUID()}`);
  return [`objects/rules/example-on-${platform.replaceAll('_', '-')}.yaml`, `${text}\nconfigurations:\n${block}\n`];
}

const scratch = mkdtempSync(join(tmpdir(), 'opentide-home-'));
try {
  console.log('The five files');
  const five = join(scratch, 'five');
  repository(five, ['sentinel', 'splunk'], objects);
  opentide(five, ['validate', '--strict']);
  opentide(five, ['deploy', '--dry-run', '--strategy', 'PREVIEW', '--all'], placeholders(five));

  console.log("Every platform's block");
  const every = join(scratch, 'every');
  repository(
    every,
    platforms.map(({ k }) => k),
    { ...objects, ...Object.fromEntries(platforms.map(ruleOn)) },
  );
  opentide(every, ['validate', '--strict']);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

if (failed > 0) {
  console.error(`\n${failed} check(s) failed: the home page shows something opentide rejects.`);
  process.exit(1);
}

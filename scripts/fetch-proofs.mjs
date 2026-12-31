#!/usr/bin/env node
/**
 * Puts the data of /proofs/ in `public/proofs-data/` (gitignored). It comes from opentide itself:
 * its nightly builds `verusdoc`, the Rust docs with every contract, and scripts/proofs/ makes the site's
 * data from that and from the repository at the same commit.
 *
 * `lib/generated/proofs.json` (committed) names the nightly the site shows. The hourly sync runs this
 * with `--update`, which takes a newer nightly once its data builds. A build takes the copy opentide.org
 * serves when that is the same nightly read by the same scripts, and makes the data itself otherwise.
 * When it cannot, the copy opentide.org serves stays, so opentide can never stop the site.
 *
 * Making it needs `gh` with a token (GH_TOKEN), `unzip`, `tar` and Python 3.11 or later.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { newestNightly } from './lib/proofs-nightly.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'proofs-data');
const PIN = join(ROOT, 'lib', 'generated', 'proofs.json');
const SCRIPTS = join(ROOT, 'scripts', 'proofs');
const LIVE = 'https://opentide.org/proofs-data';
const REPOSITORY = 'repos/opentidehq/opentide';
const LXML = 'lxml==6.0.2';

function run(command, args, { to, ...options } = {}) {
  const file = to && openSync(to, 'w');
  const { status, stdout, error } = spawnSync(command, args, {
    stdio: ['ignore', file ?? 'pipe', 'inherit'],
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  });
  if (file) closeSync(file);
  if (error || status !== 0) throw new Error(`${command} ${args.slice(0, 2).join(' ')} failed: ${error?.message ?? `exit ${status}`}`);
  return stdout;
}

const scripts = createHash('sha256');
for (const name of ['extract.py', 'resolve.py', 'build.py']) scripts.update(readFileSync(join(SCRIPTS, name)));
const reader = scripts.digest('hex').slice(0, 12);
const stampOf = ({ sha }) => `${sha} ${reader}`;

const temporary = () => mkdtempSync(join(process.env.RUNNER_TEMP ?? tmpdir(), 'proofs-'));

/** The new data takes the old one's place only when it is whole. */
function place(from) {
  mkdirSync(dirname(OUT), { recursive: true });
  rmSync(OUT, { recursive: true, force: true });
  try {
    renameSync(from, OUT);
  } catch {
    run('cp', ['-r', from, OUT]); // another file system
  }
}

async function live(path) {
  const response = await fetch(`${LIVE}/${path}`, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${response.status} for ${LIVE}/${path}`);
  return Buffer.from(await response.arrayBuffer());
}

async function copyLive() {
  const work = temporary();
  try {
    writeFileSync(join(work, 'all.tgz'), await live('all.tgz'));
    mkdirSync(join(work, 'data'));
    run('tar', ['xzf', join(work, 'all.tgz'), '-C', join(work, 'data')]);
    renameSync(join(work, 'all.tgz'), join(work, 'data', 'all.tgz'));
    place(join(work, 'data'));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** A Python with lxml, from this machine or in an environment of its own. */
function python(work) {
  if (spawnSync('python3', ['-c', 'import lxml.html, tomllib']).status === 0) return 'python3';
  run('python3', ['-m', 'venv', join(work, 'venv')]);
  const own = join(work, 'venv', 'bin', 'python');
  run(own, ['-m', 'pip', 'install', '--quiet', '--disable-pip-version-check', LXML]);
  return own;
}

function make({ artifact, sha, date }) {
  const work = temporary();
  const at = (name) => join(work, name);
  try {
    for (const name of ['doc', 'src', 'json']) mkdirSync(at(name));
    console.log(`proofs: reading the nightly of ${date} (${sha.slice(0, 8)})`);
    run('gh', ['api', `${REPOSITORY}/actions/artifacts/${artifact}/zip`], { to: at('doc.zip') });
    run('unzip', ['-q', at('doc.zip'), '-d', at('doc')]);
    rmSync(at('doc.zip'));
    run('gh', ['api', `${REPOSITORY}/tarball/${sha}`], { to: at('src.tgz') });
    run('tar', ['xzf', at('src.tgz'), '-C', at('src'), '--strip-components=1']);
    const py = python(work);
    run(py, ['-I', join(SCRIPTS, 'run.py'), 'extract', at('doc'), at('src'), at('json')]);
    process.stdout.write(run(py, ['-I', join(SCRIPTS, 'run.py'), 'build', at('json'), at('src'), at('doc'), at('data'), sha, date]));
    writeFileSync(join(at('data'), 'stamp.txt'), stampOf({ sha }));
    run('tar', ['czf', at('all.tgz'), '-C', at('data'), '.']);
    renameSync(at('all.tgz'), join(at('data'), 'all.tgz'));
    place(at('data'));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const pin = JSON.parse(readFileSync(PIN, 'utf8'));

if (process.argv.includes('--update')) {
  // Fails when a newer nightly cannot be read: the sync reports it, and the site keeps what it has.
  const newest = newestNightly(JSON.parse(run('gh', ['api', `${REPOSITORY}/actions/artifacts?name=verusdoc&per_page=30`])).artifacts);
  if (newest && newest.date > pin.date) {
    make(newest);
    writeFileSync(PIN, `${JSON.stringify(newest, null, 2)}\n`);
  } else console.log(`proofs: the nightly of ${pin.date} is the newest`);
} else {
  const wanted = stampOf(pin);
  const here = existsSync(join(OUT, 'stamp.txt')) && readFileSync(join(OUT, 'stamp.txt'), 'utf8');
  if (here === wanted) console.log('proofs: already here');
  else {
    const served = await live('stamp.txt').then(String, () => '');
    try {
      if (served === wanted) await copyLive();
      else make(pin);
    } catch (error) {
      console.warn(`proofs: ${error instanceof Error ? error.message : error}`);
      if (process.env.CI) console.log('::warning::The proofs could not be read again. The copy opentide.org serves stays.');
      try {
        await copyLive();
      } catch (reason) {
        console.warn(`proofs: no copy either: ${reason instanceof Error ? reason.message : reason}`);
        if (process.env.CI && !here) process.exitCode = 1;
      }
    }
  }
}

#!/usr/bin/env node
/**
 * Fetch the released builds of opentide that a blog post runs in the reader's browser into
 * `public/blog-builds/opentide-<version>/`. They are pinned for good: the post on quality testing
 * needs 1.0.0 because it holds a bug that 1.4.1 does not. Each release zip is unpacked whole, with
 * its licences beside it, as the module's EUPL-1.2 NOTICE asks of whoever serves it.
 *
 * Nothing is fetched when a build is already there. Outside CI a failed download only warns.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzip } from './fetch-engine.mjs';

const BUILDS = [
  {
    version: '1.0.0',
    zip: 'e4c6d59889a1a218642367f0dd513bbbfe5ccf951b30a9f3542c2afa0724b8e3',
    licences: 'b36b00ba4ac4f13e52d45ed67bbfe4f0fe7099c4a2935df9913bd61bc3ae3c12',
  },
  {
    version: '1.4.1',
    zip: '6da17d77d0401027049841551e525d56b254c9bd802ad2a5bea5c2fc42f2c7ef',
    licences: '4daa3e13e65982219365817fcd49f8d008cdf9e15de26189ac4c215db5909360',
  },
];
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'blog-builds');

async function download(url, sha256) {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000), headers: { 'User-Agent': 'opentide.org (https://github.com/opentidehq/website)' } });
  if (!response.ok) throw new Error(`GitHub responded ${response.status} for ${url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (digest !== sha256) throw new Error(`${url} has SHA-256 ${digest}, not the pinned ${sha256}`);
  return bytes;
}

async function install({ version, zip, licences }) {
  const out = join(OUT, `opentide-${version}`);
  // Written last, so it marks a build that is complete.
  const mark = join(out, 'THIRD-PARTY-LICENSES.html');
  if (existsSync(mark)) return;
  const release = `https://github.com/opentidehq/opentide/releases/download/v${version}`;
  const [archive, notices] = await Promise.all([download(`${release}/opentide-wasm-web-v${version}.zip`, zip), download(`${release}/THIRD-PARTY-LICENSES.html`, licences)]);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const { name, data } of unzip(archive)) {
    const target = join(out, name);
    if (!target.startsWith(out + sep)) throw new Error(`zip entry escapes the output directory: ${name}`);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, data);
  }
  writeFileSync(mark, notices);
  console.log(`opentide ${version} (WASM) → public/blog-builds/opentide-${version}`);
}

for (const result of await Promise.allSettled(BUILDS.map(install))) {
  if (result.status === 'fulfilled') continue;
  console.error(`Could not fetch a build for the blog: ${result.reason instanceof Error ? result.reason.message : result.reason}`);
  if (process.env.CI) process.exitCode = 1;
}

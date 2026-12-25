#!/usr/bin/env node
/**
 * Copies our presentations into the site. They are written in opentidehq/presentations with
 * open-slide, whose Pages workflow publishes a player and the decks as ES modules at
 * /presentations/embed/ (`pnpm build:embed` there). This puts those files in `public/decks/`
 * (gitignored) and their list in `lib/generated/decks.json` (committed, and what the pages are built
 * from), each file checked against the list's SHA-256.
 *
 * DECKS_PATH=../presentations/dist-embed reads a build on disk instead. When GitHub Pages has no
 * usable list, the copy that opentide.org serves now is taken, so a broken deck cannot stop the
 * site. Without either, CI fails and a local run warns.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDecks, sha256 } from './lib/decks.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'decks');
const LIST = join(ROOT, 'lib', 'generated', 'decks.json');
const SOURCES = process.env.DECKS_PATH
  ? [resolve(process.env.DECKS_PATH)]
  : ['https://opentidehq.github.io/presentations/embed', 'https://opentide.org/decks'];

async function read(source, name) {
  if (!source.startsWith('https:')) return readFileSync(join(source, name));
  const response = await fetch(`${source}/${name}`, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${response.status} for ${source}/${name}`);
  return Buffer.from(await response.arrayBuffer());
}

const have = (name, hash) => existsSync(join(OUT, name)) && sha256(readFileSync(join(OUT, name))) === hash;

async function copy(source) {
  const manifest = checkDecks(JSON.parse((await read(source, 'decks.json')).toString('utf8')));
  // Everything is here and checked before anything is written.
  const fresh = await Promise.all(
    Object.entries(manifest.files)
      .filter(([name, hash]) => !have(name, hash))
      .map(async ([name, hash]) => {
        const bytes = await read(source, name);
        if (sha256(bytes) !== hash) throw new Error(`${name} is not the file decks.json lists`);
        return [name, bytes];
      }),
  );
  mkdirSync(OUT, { recursive: true });
  for (const [name, bytes] of fresh) writeFileSync(join(OUT, name), bytes);
  for (const name of readdirSync(OUT)) if (!Object.hasOwn(manifest.files, name)) rmSync(join(OUT, name));
  const list = `${JSON.stringify(manifest, null, 1)}\n`;
  // Served too: it is what the fallback above reads.
  writeFileSync(join(OUT, 'decks.json'), list);
  writeFileSync(LIST, list);
  console.log(`${manifest.decks.length} presentations from ${source} → public/decks (${fresh.length} new files)`);
}

let done = false;
for (const source of SOURCES) {
  try {
    await copy(source);
    done = true;
    break;
  } catch (error) {
    console.warn(`Could not copy the presentations from ${source}: ${error instanceof Error ? error.message : error}`);
  }
}
if (!done && process.env.CI) process.exitCode = 1;

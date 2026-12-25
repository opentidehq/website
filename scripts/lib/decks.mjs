/**
 * What the site takes from opentidehq/presentations: `decks.json`, which `pnpm build:embed` writes
 * there, and the files it lists. scripts/fetch-decks.mjs copies them, lib/decks.ts reads them.
 */
import { createHash } from 'node:crypto';

/** The shape of decks.json this site can show. It moves with the player's functions. */
export const FORMAT = 1;

/** A name that stays inside the folder it is written to, and that a browser is served as it is. */
const FILE = /^[\w][\w.-]*\.(?:js|css|png|jpe?g|webp|svg|woff2)$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const isText = (value) => typeof value === 'string';

/** Throws what is wrong with a decks.json; returns it when nothing is. */
export function checkDecks(manifest) {
  const fail = (what) => {
    throw new Error(`decks.json: ${what}`);
  };
  if (manifest?.format !== FORMAT) fail(`format ${manifest?.format}, and this site reads ${FORMAT}`);
  if (!Array.isArray(manifest.decks) || manifest.decks.length === 0) fail('no decks');
  const slugs = new Set();
  for (const deck of manifest.decks) {
    for (const key of ['id', 'slug', 'title', 'description', 'date']) if (!isText(deck[key]) || !deck[key]) fail(`a deck without its ${key}`);
    if (!SLUG.test(deck.slug) || slugs.has(deck.slug)) fail(`the address ${deck.slug}`);
    if (!/^[\w-]+$/.test(deck.id)) fail(`the id ${deck.id}`);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(deck.date)) fail(`the date of ${deck.slug}`);
    if (!Array.isArray(deck.pages) || deck.pages.length === 0) fail(`${deck.slug} has no pages`);
    if (!deck.pages.every((page) => isText(page?.title) && isText(page?.text))) fail(`a page of ${deck.slug} without words`);
    slugs.add(deck.slug);
  }
  for (const [name, hash] of Object.entries(manifest.files ?? {})) if (!FILE.test(name) || !/^[0-9a-f]{64}$/.test(hash)) fail(`the file ${name}`);
  if (!Object.hasOwn(manifest.files ?? {}, manifest.player)) fail('no player');
  return manifest;
}

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

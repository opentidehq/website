/**
 * Derives the list of crates opentide publishes from opentide's own manifests.
 *
 * Every crate under `crates/` in opentidehq/opentide is published on crates.io at opentide's
 * version unless its `Cargo.toml` says `publish = false`. This module reads that directory and
 * writes `lib/generated/opentide-crates.ts`, which the releases page reads.
 *
 * Same contract as `vocab-derive.mjs`: **an upstream crate added, removed or renamed must never
 * fail the build.** The list used to be written by hand in `lib/release-projects.ts`, with a test
 * asserting it equalled the checkout's crates, so every crate opentide added or retired froze the
 * hourly sync until someone edited the list (opentide-datadog and the retired opentide-tide froze
 * it for a week across 1.2.0).
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseToml } from 'smol-toml';

/** Where opentide keeps its crates, relative to its repo root. */
export const CRATES_DIR = 'crates';

/** Where the derived artifact lands, relative to the website repo root. */
export const GENERATED_CRATES_REL = join('lib', 'generated', 'opentide-crates.ts');

/**
 * The published crate a `Cargo.toml` declares, or `null` when it declares none: no `[package]`,
 * no name, or `publish = false`. A description that is not a plain string (`description.workspace
 * = true`) reads as empty.
 */
export function readCrateManifest(text) {
  const manifest = parseToml(text);
  const pkg = manifest.package;
  if (!pkg || typeof pkg !== 'object' || typeof pkg.name !== 'string' || !pkg.name) return null;
  if (pkg.publish === false) return null;
  if (Array.isArray(pkg.publish) && pkg.publish.length === 0) return null;
  return { name: pkg.name, description: typeof pkg.description === 'string' ? pkg.description.trim() : '' };
}

/** Every published crate under `cratesDir`, sorted by name. A manifest that does not parse is skipped with a warning. */
export function readPublishedCrates(cratesDir) {
  const warnings = [];
  const crates = [];
  for (const entry of readdirSync(cratesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const path = join(cratesDir, entry.name, 'Cargo.toml');
    if (!existsSync(path)) continue;
    try {
      const crate = readCrateManifest(readFileSync(path, 'utf8'));
      if (crate) crates.push(crate);
    } catch (error) {
      warnings.push(`${entry.name}/Cargo.toml: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  crates.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { crates, warnings };
}

export function renderCratesModule({ crates, sha }) {
  const rows = crates.map((crate) => `  { name: ${JSON.stringify(crate.name)}, description: ${JSON.stringify(crate.description)} },`);
  return `/**
 * GENERATED FILE — DO NOT EDIT.
 *
 * Derived from the Cargo.toml of each crate under opentidehq/opentide/crates by \`scripts/lib/crates-derive.mjs\`,
 * which runs as part of \`pnpm sync:content\`. Every crate there without \`publish = false\`.
 */

/** One crate opentide publishes on crates.io, as its manifest describes it. */
export type GeneratedCrate = {
  readonly name: string;
  readonly description: string;
};

/** The opentide commit the list was read from. */
export const CRATES_SOURCE = ${JSON.stringify(sha)};

export const GENERATED_OPENTIDE_CRATES: readonly GeneratedCrate[] = [
${rows.join('\n')}
];
`;
}

/**
 * Regenerate `lib/generated/opentide-crates.ts` from `<opentideRoot>/crates`. When the checkout
 * has no `crates/` (a docs-only sparse checkout) or no published crate is found, the committed
 * file is kept and `written` is false: a partial checkout never empties the list.
 */
export function deriveCrates({ opentideRoot, root, sha = '', outPath } = {}) {
  const cratesDir = join(opentideRoot, CRATES_DIR);
  if (!existsSync(cratesDir)) return { written: false, count: 0, warnings: [`${cratesDir} is not checked out; kept the committed list`] };
  const { crates, warnings } = readPublishedCrates(cratesDir);
  if (crates.length === 0) return { written: false, count: 0, warnings: [...warnings, `no published crate under ${cratesDir}; kept the committed list`] };
  const dest = outPath ?? join(root, GENERATED_CRATES_REL);
  mkdirSync(join(dest, '..'), { recursive: true });
  writeFileSync(dest, renderCratesModule({ crates, sha }));
  return { written: true, count: crates.length, warnings };
}

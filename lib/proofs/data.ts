import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Index, Module, ModulePage } from './types.ts';

const DATA = join(process.cwd(), 'public', 'proofs-data');
const read = <T>(path: string): T => JSON.parse(readFileSync(join(DATA, path), 'utf8')) as T;

let index: Index | null | undefined;
/** Everything but the modules' own items. Null in a checkout where `pnpm fetch:proofs` has not run. */
export function getProofs(): Index | null {
  index ??= existsSync(join(DATA, 'index.json')) ? read<Index>('index.json') : null;
  return index;
}

const folder = ({ path }: Module) => path.replaceAll('::', '/') || 'root';
export const crateUrl = (id: string) => `/proofs/${id}/`;
export const moduleUrl = (index: Index, module: Module) => `${crateUrl(index.crates[module.crate].id)}${folder(module)}/`;
export const moduleName = ({ path }: Module) => path || 'crate root';
/** Where the browser gets a module's items, and its source beside it. */
export const moduleData = (index: Index, module: Module) => `m/${index.crates[module.crate].id}/${folder(module)}`;
export const getModule = (index: Index, module: Module) => read<ModulePage>(`${moduleData(index, module)}.json`);

export type Found = { crate: number; module?: number };
/** What the address /proofs/<crate>/<module…>/ is of. */
export function findPage(index: Index, slug: string[]): Found | undefined {
  const crate = index.crates.findIndex(({ id }) => id === slug[0]);
  if (crate < 0) return undefined;
  if (slug.length === 1) return hasPage(index, crate) ? { crate } : undefined;
  const found = index.modules.findIndex((candidate) => candidate.crate === crate && folder(candidate) === slug.slice(1).join('/'));
  return found < 0 ? undefined : { crate, module: found };
}

export const hasPage = (index: Index, crate: number) =>
  index.modules.some((module) => module.crate === crate) || index.proofs.some(({ crates }) => crates.includes(crate));

export const allSlugs = (index: Index): string[][] => [
  ...index.crates.filter((_, crate) => hasPage(index, crate)).map(({ id }) => [id]),
  ...index.modules.map((module) => [index.crates[module.crate].id, ...folder(module).split('/')]),
];

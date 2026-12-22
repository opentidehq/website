#!/usr/bin/env node
/**
 * `pnpm build:markdown`: give every exported docs page a Markdown address, its own with `.md`.
 * See scripts/lib/markdown-addresses.mjs.
 */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addMarkdownAddresses } from './lib/markdown-addresses.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

try {
  const count = addMarkdownAddresses(resolve(process.argv[2] ?? resolve(root, 'out')));
  console.log(`markdown: ${count} pages at their .md address`);
} catch (error) {
  console.error(`markdown: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

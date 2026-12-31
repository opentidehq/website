#!/usr/bin/env node
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyBuiltDocs, verifyDiagnostics, verifyProofs, verifySearch } from './lib/verify-built-docs.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(process.argv[2] ?? resolve(root, 'out'));

try {
  verifyBuiltDocs(outDir);
  verifyDiagnostics(outDir);
  verifySearch(outDir);
  verifyProofs(outDir);
  console.log('built docs: components rendered, a page for each diagnostic code and each proof, search within its size');
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`built docs: ${message}`);
  process.exit(1);
}

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { SEARCH_BYTES, verifyDiagnostics, verifySearch } from './verify-built-docs.mjs';

function exported(t, files) {
  const out = mkdtempSync(join(tmpdir(), 'built-docs-'));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(out, path)), { recursive: true });
    writeFileSync(join(out, path), text);
  }
  return out;
}

const LIST = 'docs/cli/diagnostics/index.html';
const link = (code) => `<a href="/docs/cli/diagnostics/${code}/">${code}</a>`;

test('verifyDiagnostics wants a page for each code the list links', (t) => {
  const page = 'docs/cli/diagnostics/kql_a/index.html';
  assert.doesNotThrow(() => verifyDiagnostics(exported(t, { [LIST]: link('kql_a'), [page]: '' })));
  assert.throws(() => verifyDiagnostics(exported(t, { [LIST]: link('kql_a') + link('kql_b'), [page]: '' })), /kql_b\/ was not built/);
  assert.throws(() => verifyDiagnostics(exported(t, { [LIST]: 'No codes.' })), /lists no code/);
});

test('verifyDiagnostics wants a page for each lint, and its old address to lead there', (t) => {
  const lint = '<a href="/docs/cli/lint-rules/kql_slow/">kql_slow</a>';
  const files = {
    [LIST]: link('kql_a'),
    'docs/cli/diagnostics/kql_a/index.html': '',
    'docs/cli/lint-rules/index.html': lint,
    'docs/cli/lint-rules/kql_slow/index.html': '',
    'docs/cli/diagnostics/kql_slow/index.html': lint,
  };
  const without = (path) => Object.fromEntries(Object.entries(files).filter(([name]) => name !== path));
  assert.doesNotThrow(() => verifyDiagnostics(exported(t, files)));
  assert.throws(() => verifyDiagnostics(exported(t, without('docs/cli/lint-rules/kql_slow/index.html'))), /lint-rules\/kql_slow\/ was not built/);
  assert.throws(() => verifyDiagnostics(exported(t, without('docs/cli/diagnostics/kql_slow/index.html'))), /Missing built page/);
  assert.throws(() => verifyDiagnostics(exported(t, { ...files, 'docs/cli/diagnostics/kql_slow/index.html': '' })), /does not lead to the lint/);
});

test('verifySearch wants the text of the pages, within its size', (t) => {
  const validate = { url: '/docs/cli/validate', sections: [{ text: 'Check objects.' }, { text: 'Options.' }] };
  assert.doesNotThrow(() => verifySearch(exported(t, { 'api/search': JSON.stringify([validate]) })));
  assert.throws(() => verifySearch(exported(t, { 'api/search': JSON.stringify([{ ...validate, sections: [] }]) })), /missing the text/);
  assert.throws(() => verifySearch(exported(t, { 'api/search': JSON.stringify([validate, 'x'.repeat(SEARCH_BYTES)]) })), /over 12000000/);
});

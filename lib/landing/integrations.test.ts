import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { INTEGRATIONS, type Integration } from './integrations.ts';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const platformSpecs = join(repoRoot, 'content', 'docs', 'specifications', 'specs', 'platforms');

/** The field names a snippet line writes, quoted strings left out (a YARA condition is not a field). */
function fieldsOf(line: string): string[] {
  const unquoted = line.replace(/'[^']*'|"[^"]*"/g, '""');
  return [...unquoted.matchAll(/(?:^|[{,]\s*)\s*([A-Za-z_][A-Za-z0-9_]*):(?=\s|$)/g)].map((m) => m[1]);
}

const specPath = (p: Integration) => join(platformSpecs, `${p.key.replaceAll('_', '-')}-1.0.mdx`);

/** The section of a synced docs page that stands in for a missing spec: its heading to the next. */
function contractSection(p: Integration): string {
  const { page, section } = p.contract!;
  const text = readFileSync(join(repoRoot, 'content', 'docs', page), 'utf8');
  const start = text.indexOf(`### ${section}\n`);
  assert.ok(start >= 0, `${p.key}: no "### ${section}" in content/docs/${page}`);
  const end = text.indexOf('\n### ', start + 4);
  return text.slice(start, end < 0 ? undefined : end);
}

test('every integration is a synced platform spec, with its icon in the repo', () => {
  const keys = INTEGRATIONS.map((p) => p.key);
  assert.equal(new Set(keys).size, keys.length, 'a configurations key is listed twice');
  for (const p of INTEGRATIONS) {
    const schema = new RegExp(`platform::${p.key}::1\\.0`);
    if (p.contract) {
      // Once the spec is synced, it is the contract: drop `contract`.
      assert.ok(!existsSync(specPath(p)), `${p.key}: its spec is synced now; remove \`contract\``);
      assert.match(contractSection(p), schema, `${p.key}: the contract section names another platform`);
    } else {
      assert.ok(existsSync(specPath(p)), `${p.key}: no platform spec at ${specPath(p)}`);
      assert.match(readFileSync(specPath(p), 'utf8'), schema, `${p.key}: spec names another platform`);
    }
    assert.ok(existsSync(join(repoRoot, 'public', p.src)), `${p.key}: no icon at public${p.src}`);
  }
});

test("every field a block shows is a field of that integration's spec", () => {
  for (const p of INTEGRATIONS) {
    assert.equal(p.block.length, 3, `${p.key}: a block is three lines, so the rule file keeps its height`);
    const fields = p.block.flatMap(fieldsOf);
    assert.ok(fields.length > 0, `${p.key}: the block shows no field`);
    if (p.contract) {
      const section = contractSection(p);
      for (const field of fields) {
        assert.match(section, new RegExp(`^\\s*(?:- )?${field}:`, 'm'), `${p.key}: \`${field}\` is not in the example block of ${p.contract.page}`);
      }
      continue;
    }
    const spec = readFileSync(specPath(p), 'utf8');
    for (const field of fields) {
      assert.ok(spec.includes(`| \`${field}\` |`), `${p.key}: \`${field}\` is not a field of platform::${p.key}::1.0`);
    }
  }
});

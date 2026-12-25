import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

type Row = [at: number, text: string, note?: string];
type Query = { id: string; good: { toks: { t: string }[] } };
const load = (name: string) => JSON.parse(readFileSync(new URL(`../home/${name}.json`, import.meta.url), 'utf8'));
const mir: Record<string, Row[]> = load('mir');
const queries: Query[] = load('xray');

/** What the MIR calls a word of the query, where it has a word of its own for it. */
const OWN =
  /^(source|filter|map|group|keep|join|=|,|distinct|hour of|start of|set of|when|matches|now|from|to|or|by|, highest first|logs-okta\.system-\*)$/;

for (const query of queries) {
  test(`every word of the MIR of "${query.id}" comes from the token it names`, () => {
    assert.ok(mir[query.id]?.length);
    for (const [at, text] of mir[query.id]) {
      assert.ok(query.good.toks[at]);
      for (const [, word, token] of text.matchAll(/\{(.+?)~(\d+)\}/g)) {
        const source = query.good.toks[+token];
        assert.ok(source, `${word} names token ${token}`);
        if (!OWN.test(word)) assert.equal(source.t.replace(/`/g, '').trim().toLowerCase(), word.trim().toLowerCase());
      }
    }
  });
}

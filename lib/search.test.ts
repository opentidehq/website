import assert from 'node:assert/strict';
import test from 'node:test';
import { createSearch, excerpt, mark, queryWords, searchText, type SearchPage } from './search.ts';

const page = (url: string, title: string, sections: [id: string, title: string, text: string][], extra: Partial<SearchPage> = {}): SearchPage => ({
  url,
  title,
  trail: [],
  sections: sections.map(([id, heading, text]) => ({ id, title: heading, text })),
  ...extra,
});
const code = (name: string, meaning: string) => page(`/docs/cli/diagnostics/${name}/`, name, [['', '', meaning]], { code: true });

const PAGES = [
  page('/docs/specifications/rfcs/0011', 'RFC 0011: Drift', [['drift', 'Drift', 'How drift is found.']]),
  page('/docs/cli/drift', 'drift', [
    ['', '', 'Compare each tenant with the repository.'],
    ['options', 'Options', '--tenant\nOnly this tenant. Repeatable.\n--platform\nOnly this platform.'],
  ]),
  page('/docs/cli/validate', 'validate', [
    ['', '', 'Check objects and queries.'],
    ['strict', 'Strict mode', '--strict\nTreat warnings as errors.\nSet rule::1.1 for a digit of precision.'],
  ]),
  code('git', 'git is not installed.'),
  code('kql_syntax', 'The query does not parse.'),
  code('kql_unknown_column', 'The column is not in the documented schema of the table.'),
  code('esql_unknown_column', 'The column is not in the index mapping.'),
];
const search = createSearch(PAGES);
const found = (query: string) => search(query).map(({ url }) => url.replace(/\/$/, '').split('/').at(-1));

test('a pasted error, a finding and a link go to the page of their code alone', () => {
  assert.deepEqual(found('error[kql_unknown_column]: `Foo` is not a column of SigninLogs\n  --> objects/rules/drift.yaml:14:9'), ['kql_unknown_column']);
  assert.deepEqual(found('{"code": "kql_syntax", "file": "git/rule.yaml"}'), ['kql_syntax']);
  assert.deepEqual(found('https://opentide.org/docs/cli/diagnostics/#kql_syntax'), ['kql_syntax']);
});

test('a title comes first, and the reference before the RFC behind it', () => {
  assert.deepEqual(found('drift'), ['drift', '0011']);
  assert.equal(found('GIT')[0], 'git');
  assert.equal(found('unknown column')[0], 'kql_unknown_column');
});

test('flags, versions and other endings are found', () => {
  assert.deepEqual(found('--strict'), ['validate']);
  assert.deepEqual(found('rule::1.1'), ['validate']);
  assert.deepEqual(found('parsing'), ['kql_syntax']);
});

test('a short word matches where a word starts, and nothing matches nothing', () => {
  assert.ok(!found('git').includes('validate'));
  assert.deepEqual(found('  '), []);
  assert.deepEqual(found('zebra'), []);
  assert.deepEqual(found(':::'), []);
});

test('a result names its section, with the option beside what it does', () => {
  const [first] = search('--tenant');
  assert.deepEqual(first.sections.map(({ url }) => url), ['/docs/cli/drift#options']);
  assert.deepEqual(first.sections[0].text, [
    ['--tenant', true],
    [' · Only this tenant. Repeatable.', false],
  ]);
});

test('queryWords drops the punctuation around a word and keeps it inside', () => {
  assert.deepEqual(queryWords('error[E1]: "a.b" (T1003.001), --strict. x'), ['error', 'e1', 'a.b', 't1003.001', '--strict']);
});

test('excerpt cuts a long line around the match, at words', () => {
  const text = excerpt(`${'before '.repeat(60)}needle ${'after '.repeat(60)}`, ['needle']);
  assert.ok(text.length < 200 && text.includes('needle'));
  assert.match(text, /^… before/);
  assert.match(text, /after …$/);
});

test('mark splits a text at its matches', () => {
  assert.deepEqual(mark('A rule, a digit', ['rule', 'git']), [['A ', false], ['rule', true], [', a digit', false]]);
  assert.deepEqual(mark('plain', []), [['plain', false]]);
});

test('searchText leaves the words of a Markdown text', () => {
  assert.equal(searchText('&#x2A;*What do we defend?** See [the `--json` page](/docs/), a \\| b &lt;id&gt;.'), 'What do we defend? See the --json page, a | b <id>.');
  assert.equal(searchText('`opentide <code>` *now*'), 'opentide <code> now');
});

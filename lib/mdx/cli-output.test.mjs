import assert from 'node:assert/strict';
import { test } from 'node:test';
import { codeTheme } from './code-theme.ts';
import { colorizeCliOutput, paint, rehypeCliOutput } from './cli-output.mjs';

const ESC = '\u001b';
/** The names of the code theme's colours that the tests meet. */
const CODE = new Map(
  Object.entries({
    key: 'entity.name.tag',
    string: 'string',
    number: 'constant.numeric',
    comment: 'comment',
    keyword: 'keyword',
    table: 'entity.name.type',
    operator: 'keyword.operator',
    pipe: 'keyword.operator.pipe',
  }).map(([name, scope]) => [codeTheme.settings.find((rule) => rule.scope?.includes(scope)).settings.foreground, name]),
);
const hex = (rgb) => `#${rgb.map((part) => Number(part).toString(16).padStart(2, '0')).join('')}`;
/**
 * `⟦bold red:text⟧` for each painted run, so expectations read like the CLI's styles; a run in one
 * of the code theme's colours is named for it (`⟦key:type⟧`).
 */
function styles(text) {
  const names = { 1: 'bold', 2: 'dim', 31: 'red', 32: 'green', 33: 'yellow', 34: 'blue', 35: 'magenta', 36: 'cyan' };
  return text.replace(/\u001b\[([0-9;]+)m([^\u001b]*)\u001b\[0m/g, (_, codes, inner) => {
    const style = codes
      .replace(/38;2;(\d+);(\d+);(\d+)/, (_all, r, g, b) => CODE.get(hex([r, g, b])) ?? hex([r, g, b]))
      .split(';')
      .map((code) => names[code] ?? code)
      .join(' ');
    return `⟦${style}:${inner}⟧`;
  });
}

test('paint wraps text in the SGR codes of a style', () => {
  assert.equal(paint('error:', 'bold red'), `${ESC}[1;31merror:${ESC}[0m`);
  assert.equal(paint('', 'bold'), '');
  assert.equal(paint('x', ''), 'x');
});

test('a code frame is coloured as the CLI prints it', () => {
  const frame = [
    "warning[placeholder]: type holds a placeholder value written by opentide new",
    '   ╭─▶ objects/objectives/lsass-obj.yaml:18:9',
    '   │',
    '18 │   type: Threat  # opentide:placeholder',
    '   │         ━━━━━━',
    '   │',
    "   ╰─ help: replace the value, then delete the '# opentide:placeholder' comment",
  ].join('\n');
  assert.deepEqual(styles(colorizeCliOutput(frame)).split('\n'), [
    '⟦bold yellow:warning[placeholder]⟧⟦bold:: type holds a placeholder value written by opentide new⟧',
    '   ⟦blue:╭─▶⟧ objects/objectives/lsass-obj.yaml:18:9',
    '   ⟦blue:│⟧',
    '⟦blue:18 │⟧   ⟦key:type⟧⟦operator::⟧ ⟦string:Threat⟧  ⟦comment:# opentide:placeholder⟧',
    '   ⟦blue:│⟧         ⟦bold yellow:━━━━━━⟧',
    '   ⟦blue:│⟧',
    "   ⟦blue:╰─⟧ ⟦bold cyan:help:⟧ replace the value, then delete the ⟦string:'# opentide:placeholder'⟧ comment",
  ]);
});

test("labels, outcome lines and next steps take the CLI's styles", () => {
  const out = [
    "error: No such option: --strictt",
    "  help: did you mean '--strict'?",
    '  usage: opentide validate [OPTIONS] COMMAND [ARGS]...',
    '✓ 3 objects valid · 0 queries · 1.3s',
    '! 28 findings in 3 files · 25 warnings, 3 notes',
    '✗ sentinel · 2 deployed, 1 failed, 11 not attempted · 1.2s',
    '→ opentide lint --fix · rename 1 file to match their names',
  ].join('\n');
  assert.deepEqual(styles(colorizeCliOutput(out)).split('\n'), [
    '⟦bold red:error:⟧ No such option: --strictt',
    "  ⟦bold cyan:help:⟧ did you mean ⟦string:'--strict'⟧?",
    '  ⟦bold:usage:⟧ opentide validate [OPTIONS] COMMAND [ARGS]...',
    '⟦bold green:✓⟧ 3 objects valid · 0 queries · 1.3s',
    '⟦bold yellow:!⟧ 28 findings in 3 files · 25 warnings, 3 notes',
    '⟦bold red:✗⟧ sentinel · 2 deployed, 1 failed, 11 not attempted · 1.2s',
    '⟦bold cyan:→⟧ ⟦bold:opentide lint --fix⟧⟦dim: · rename 1 file to match their names⟧',
  ]);
});

test("doctor's check code is dim, and a skipped check's fix", () => {
  const out = [
    '✓ opentide 0.18.0 · opentide_version',
    '○ No MCP configuration: agents in editors cannot call opentide tools · mcp_config',
    '  → opentide setup mcp --vscode',
    '! 1 of 2 variables unset · credentials',
    '  → set AZURE_CLIENT_SECRET',
    '✓ Generated 7 files in 1.2s · docs',
  ].join('\n');
  assert.deepEqual(styles(colorizeCliOutput(out)).split('\n'), [
    '⟦bold green:✓⟧ opentide 0.18.0⟦dim: · opentide_version⟧',
    '⟦bold dim:○⟧ No MCP configuration: agents in editors cannot call opentide tools⟦dim: · mcp_config⟧',
    '  ⟦bold cyan:→⟧ ⟦dim:opentide setup mcp --vscode⟧',
    '⟦bold yellow:!⟧ 1 of 2 variables unset⟦dim: · credentials⟧',
    '  ⟦bold cyan:→⟧ set AZURE_CLIENT_SECRET',
    '⟦bold green:✓⟧ Generated 7 files in 1.2s · docs',
  ]);
});

test('a deploy plan is coloured as the CLI prints it', () => {
  const out = [
    'Deploy plan · strategy PREVIEW · 1 platform, 0 tenants · dry run, nothing is sent',
    '',
    'sentinel · 0 tenants',
    '  + create or update  LSASS Rule  …1dce677221d4  status STAGING',
    '',
    'Plan: 0 to create, 0 to update, 1 to create or update, 0 to disable, 0 to delete',
    'dry run, nothing sent',
  ].join('\n');
  assert.deepEqual(styles(colorizeCliOutput(out)).split('\n'), [
    '⟦bold:Deploy plan⟧⟦bold dim: · strategy ⟧⟦bold:PREVIEW⟧⟦bold dim: · 1 platform, 0 tenants · dry run, nothing is sent⟧',
    '',
    '⟦bold:sentinel⟧⟦dim: · 0 tenants⟧',
    '  ⟦bold green:+ create or update⟧  ⟦bold:LSASS Rule⟧  ⟦dim:…1dce677221d4⟧  ⟦dim:status STAGING⟧',
    '',
    '⟦bold:Plan:⟧ 0 to create, 0 to update, 1 to create or update, 0 to disable, 0 to delete',
    '⟦dim:dry run, nothing sent⟧',
  ]);
});

test("generate's phase table: the phase bold, its columns dim", () => {
  assert.equal(
    styles(colorizeCliOutput('  ✓  schemas       8 files  3.2s  .opentide/')),
    '  ⟦bold green:✓⟧  ⟦bold:schemas⟧       ⟦dim:8 files⟧  ⟦dim:3.2s⟧  ⟦dim:.opentide/⟧',
  );
});

test('a fix diff is coloured, and the findings after it', () => {
  const out = ['--- a/objects/rules/x.yaml', '+++ b/objects/rules/x.yaml', '@@ -5,7 +5,7 @@', '-  tlp: Clear', '+  tlp: clear', '   name: x'].join('\n');
  assert.deepEqual(styles(colorizeCliOutput(out)).split('\n'), [
    '⟦bold:--- a/objects/rules/x.yaml⟧',
    '⟦bold:+++ b/objects/rules/x.yaml⟧',
    '⟦cyan:@@ -5,7 +5,7 @@⟧',
    '⟦bold red:-⟧  ⟦key:tlp⟧⟦operator::⟧ ⟦string:Clear⟧',
    '⟦bold green:+⟧  ⟦key:tlp⟧⟦operator::⟧ ⟦bold number:clear⟧',
    '⟦dim:   name: x⟧',
  ]);
});

test('a query in a frame is coloured by the language of its finding, and its key as YAML', () => {
  const out = [
    "error[kql_unknown_operator]: unknown tabular operator 'wher'",
    '   ╭─▶ objects/rules/a.yaml:31:23',
    '30 │     query: |',
    '31 │       SecurityEvent | where EventID == 4688',
    '   │                       ━━━━━',
  ].join('\n');
  const [title, , key, query] = styles(colorizeCliOutput(out)).split('\n');
  assert.equal(title, "⟦bold red:error[kql_unknown_operator]⟧⟦bold:: unknown tabular operator ⟧⟦bold string:'wher'⟧");
  assert.match(key, /⟦key:query⟧/);
  assert.match(query, /⟦[^⟧]*table:SecurityEvent⟧.*⟦[^⟧]*pipe:\|⟧.*⟦[^⟧]*keyword:where⟧.*⟦number:4688⟧/);
});

test('code between backticks takes the language of the message it is in', () => {
  const painted = styles(colorizeCliOutput('kql_note: use `T | where A == 1`, set `tlp: clear`, see `field`, or run `opentide sync`'));
  assert.match(painted, /⟦bold:kql_note⟧: /);
  assert.match(painted, /⟦[^⟧]*keyword:where⟧/);
  assert.match(painted, /⟦key:field⟧/);
  assert.match(painted, /⟦bold:opentide sync⟧/);
});

test('an apostrophe opens no quoted value', () => {
  assert.equal(colorizeCliOutput("the rule's source doesn't exist"), null);
});

test('samples that are no command output: paths, trees, terms, requests, exceptions', () => {
  const lines = {
    'objects/rules/a b.yaml   # not lowercase': '⟦cyan:objects/rules/a b.yaml⟧   ⟦dim:# not lowercase⟧',
    'dns requested_name=example.org': '⟦bold:dns⟧ ⟦cyan:requested_name⟧=⟦green:example.org⟧',
    'GET /api/rules': '⟦bold:GET⟧⟦cyan: /api/rules⟧',
    'ValueError: must be callable': '⟦bold red:ValueError:⟧ must be callable',
    'The snapshot differs: run opentide sync splunk': 'The snapshot differs: run ⟦bold:opentide sync splunk⟧',
    'validate     Validate objects': '⟦cyan:validate⟧     Validate objects',
  };
  for (const [line, expected] of Object.entries(lines)) assert.equal(styles(colorizeCliOutput(line)), expected);
  assert.equal(
    styles(colorizeCliOutput('.opentide/\n├── global.toml  # settings\n└── systems/')),
    '.opentide/\n⟦dim:├── ⟧global.toml⟦dim:  # settings⟧\n⟦dim:└── ⟧systems/',
  );
});

test('a table has a bold header over a dim rule', () => {
  assert.equal(styles(colorizeCliOutput('rule  status\n----  ------\nA     within')), '⟦bold:rule  status⟧\n⟦dim:----  ------⟧\nA     within');
});

test('colours never change the text, and text that quotes no code stays plain', () => {
  const text = "error: a 'b' `c == 1` \"d\"\n12 │ x: 'y' # z\n  odd ' quote ` here";
  assert.equal(colorizeCliOutput(text).replace(/\u001b\[[0-9;]*m/g, ''), text);
  assert.equal(colorizeCliOutput('opentide validate'), null);
});

test('long runs of spaces and quotes take no time', () => {
  const start = performance.now();
  for (const run of [' '.repeat(5000), `x"a"`.repeat(1000), 'a-'.repeat(2000), 'a/'.repeat(2000), '`'.repeat(3000), "'".repeat(3000)]) {
    colorizeCliOutput(`${run}x\n 1 │ ${run}\n${run}`);
  }
  assert.ok(performance.now() - start < 2000);
});

function fence(lang, value, meta) {
  return {
    type: 'root',
    children: [
      {
        type: 'element',
        tagName: 'pre',
        properties: {},
        children: [
          {
            type: 'element',
            tagName: 'code',
            properties: { className: [`language-${lang}`] },
            data: meta ? { meta } : undefined,
            children: [{ type: 'text', value }],
          },
        ],
      },
    ],
  };
}

test('the rehype plugin turns a text fence of CLI output into an ansi fence', () => {
  const tree = fence('text', '✓ 3 objects valid', 'output-of="opentide validate"');
  rehypeCliOutput()(tree);
  const code = tree.children[0].children[0];
  assert.deepEqual(code.properties.className, ['language-ansi']);
  assert.deepEqual(code.data, { meta: 'output-of="opentide validate"' });
  assert.equal(styles(code.children[0].value), '⟦bold green:✓⟧ 3 objects valid');
});

test('a text fence of commands becomes a bash fence, its text unchanged', () => {
  const value = 'opentide drift [--strategy PREVIEW]…\n               [--output FILE]';
  const tree = fence('text', value);
  rehypeCliOutput()(tree);
  const code = tree.children[0].children[0];
  assert.deepEqual(code.properties.className, ['language-bash']);
  assert.equal(code.children[0].value, value);
});

test('the rehype plugin leaves other fences alone', () => {
  for (const [lang, value] of [
    ['json', '{"ok": true}'],
    ['bash', 'opentide validate'],
    ['text', 'no code here'],
  ]) {
    const tree = fence(lang, value);
    const before = JSON.stringify(tree);
    rehypeCliOutput()(tree);
    assert.equal(JSON.stringify(tree), before, lang);
  }
});

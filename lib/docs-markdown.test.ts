import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanMarkdown, links, markdownHref } from './docs-markdown.ts';

const ORIGIN = 'https://opentide.org';
const clean = (source: string) => cleanMarkdown(source, ORIGIN);

test('a link to a docs page becomes the address of its Markdown', () => {
  assert.equal(markdownHref('/docs/cli/validate/', ORIGIN), 'https://opentide.org/docs/cli/validate.md');
  assert.equal(markdownHref('/docs/cli/validate/#exit-codes', ORIGIN), 'https://opentide.org/docs/cli/validate.md#exit-codes');
  assert.equal(markdownHref('/docs/specifications/specs/objects/rule-1.1/', ORIGIN), 'https://opentide.org/docs/specifications/specs/objects/rule-1.1.md');
  assert.equal(markdownHref('/releases/', ORIGIN), 'https://opentide.org/releases/');
  assert.equal(markdownHref('/docs/', ORIGIN), 'https://opentide.org/docs/');
  assert.equal(markdownHref('https://example.com/docs/a/', ORIGIN), 'https://example.com/docs/a/');
});

test('links in code keep their text', () => {
  assert.equal(links('`[a](/docs/cli/)` and [b](/docs/cli/)', ORIGIN), '`[a](/docs/cli/)` and [b](https://opentide.org/docs/cli.md)');
  assert.equal(clean('```md\n[a](/docs/cli/)\n<Card title="kept" />\n```'), '```md\n[a](/docs/cli/)\n<Card title="kept" />\n```\n');
});

test('a callout is a quote, with its title or its kind', () => {
  assert.equal(clean('<Callout type="warn">\n  Not yet.\n\n  Later.\n</Callout>\n\nAfter.'), '> **Warning**\n>\n> Not yet.\n>\n> Later.\n\nAfter.\n');
  assert.match(clean('<Callout title="Since 1.4">\n  Text.\n</Callout>'), /^> \*\*Since 1\.4\*\*\n>\n> Text\./);
});

test('tabs are named blocks, and their code loses the indent', () => {
  assert.equal(
    clean('<Tabs items="[\'pip\', \'uv\']">\n  <Tab value="pip">\n    ```bash\n    pip install opentide\n    ```\n  </Tab>\n\n  <Tab value="uv">\n    ```bash\n    uv venv\n    ```\n  </Tab>\n</Tabs>'),
    '**pip**\n\n```bash\npip install opentide\n```\n\n**uv**\n\n```bash\nuv venv\n```\n',
  );
});

test('cards are one list of links', () => {
  assert.equal(
    clean('<Cards>\n  <Card title="Object model" href="/docs/usage/concepts/object-model/" description="Threats &#x26; rules." />\n\n  <Card title="Releases" href="/releases/" />\n</Cards>'),
    '- [Object model](https://opentide.org/docs/usage/concepts/object-model.md): Threats & rules.\n- [Releases](https://opentide.org/releases/)\n',
  );
});

test('a diagram is its source', () => {
  assert.equal(clean('<Mermaid\n  chart="flowchart LR\n  A -->|&#x22;x > y&#x22;| B"\n/>\n\nAfter.'), '```mermaid\nflowchart LR\n  A -->|"x > y"| B\n```\n\nAfter.\n');
});

test('tables lose the padding, and headings the anchor', () => {
  assert.equal(clean('## Exit codes [#exit-codes]\n\n| Code   | Means      |\n| ------ | :--------: |\n| `a\\|b` | [x](/docs/cli/) |'), '## Exit codes\n\n| Code | Means |\n| --- | :---: |\n| `a\\|b` | [x](https://opentide.org/docs/cli.md) |\n');
});

test('an RFC says its status and its fields', () => {
  const entry = JSON.stringify(JSON.stringify({ number: '0034', status: 'accepted', fields: [{ label: 'Spec', parts: [{ text: 'Rule', href: '/docs/specifications/specs/objects/rule-1.1/' }] }] })).replaceAll('"', '&#x22;');
  assert.equal(clean(`<RfcBanner entry="${entry}" />`), '- **Status:** accepted\n- **Spec:** [Rule](https://opentide.org/docs/specifications/specs/objects/rule-1.1.md)\n');
});

test('a mark the writer encoded is that mark again, except in a code block', () => {
  assert.equal(clean('The id is &#x2A;*`exabeam`*&#x2A; ([elastic](/docs/cli/&#x29;).'), 'The id is **`exabeam`** ([elastic](https://opentide.org/docs/cli.md)).\n');
  assert.equal(clean('```\n&#x2A;\n```'), '```\n&#x2A;\n```\n');
});

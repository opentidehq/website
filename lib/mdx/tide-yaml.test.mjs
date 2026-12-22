import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rehypeTideYaml } from './tide-yaml.mjs';

const fence = (language, value) => {
  const code = { type: 'element', tagName: 'code', properties: { className: [`language-${language}`] }, children: [{ type: 'text', value }] };
  rehypeTideYaml()({ type: 'root', children: [{ type: 'element', tagName: 'pre', children: [code] }] });
  return code.properties.className[0];
};

test('a yaml fence with an opentide object is coloured as one', () => {
  assert.equal(fence('yaml', 'name: A rule\nconfigurations:\n  sentinel:\n    query: SecurityEvent'), 'language-tide');
});

test('any other yaml, and any other language, keeps its own colours', () => {
  assert.equal(fence('yaml', 'on: push\njobs:\n  rule: 1'), 'language-yaml');
  assert.equal(fence('toml', 'rule: 1\nthreat:'), 'language-toml');
});

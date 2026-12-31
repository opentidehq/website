import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contract, inWords, itemBody, rust, sentence } from './code.ts';
import { plain } from './html.ts';
import { fromHtml } from './markdown.ts';
import type { Item } from './types.ts';

test('code is escaped, whatever its colour', () => {
  assert.doesNotMatch(rust('let a = "<img>"; // <b>\n<i>'), /<(img|b|i)>/);
  assert.equal(plain(rust('a <==> b && "x < y"')), 'a <==> b && "x < y"');
});

test('a called function and a type lead to their pages, a definition of the same name does not', () => {
  const links = { ready: '/proofs/a/#ready', Vec: '/proofs/a/#type.Vec' };
  assert.match(rust('ready(p)', links), /<a href="\/proofs\/a\/#ready">/);
  assert.match(rust('x: Vec', links), /#type\.Vec/);
  assert.doesNotMatch(rust('fn ready(p)', links), /<a /);
  assert.doesNotMatch(rust('ready', links), /<a /);
  assert.doesNotMatch(rust('constructor(p)', links), /<a /);
});

test('a contract reads as Verus code', () => {
  assert.equal(contract({ s: 'fn a() -> r: u8;', c: [['ensures', ['r > 1,']]] }), 'fn a() -> r: u8\n    ensures\n        r > 1,');
  const words = inWords({ s: 'fn a() -> r: u8', c: [['ensures', ['r > 1 ==> old(b),']]] });
  for (const word of ['ensures', 'r', 'a ==&gt; b', 'old(x)']) assert.ok(words.includes(`<dt>${word}</dt>`), word);
});

test('an assumed function says so', () => {
  const item: Item = { i: 'a', n: 'a', k: 'exec', s: 'fn a()', t: 1, l: [1, 2], p: 'a.rs' };
  assert.match(itemBody(item, 'abc', 'core'), /Assumed, not proved/);
  assert.match(itemBody(item, 'abc', 'core'), /blob\/abc\/crates\/opentide-core\/src\/a\.rs#L1-L2/);
});

test('the first sentence never leaves a tag open', () => {
  assert.equal(sentence('<p>One. Two.</p>'), 'One.');
  assert.equal(sentence('<p>See <a href="x">a. b</a> now. Two.</p>'), 'See <a href="x">a. b</a> now. Two.');
});

test('the docs come back as Markdown', () => {
  assert.equal(fromHtml('<p>A <code>b&lt;c&gt;</code> and <a href="https://x.y">z</a>.</p><ul><li>one</li><li>two</li></ul>'), 'A `b<c>` and [z](https://x.y).\n\n- one\n- two');
  assert.equal(fromHtml('<pre><code>a &amp;&amp; b\n</code></pre>'), '```rust\na && b\n```');
});

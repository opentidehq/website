import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkDecks } from './decks.mjs';

const hash = 'a'.repeat(64);
const good = () => ({
  format: 1,
  player: 'player-1.js',
  decks: [{ id: 'one', slug: 'one', title: 'One', description: 'First.', date: '2026-12', pages: [{ title: '', text: 'Words' }] }],
  files: { 'player-1.js': hash },
});

test('the committed list of presentations is one the site can show', () => {
  checkDecks(JSON.parse(readFileSync(new URL('../../lib/generated/decks.json', import.meta.url), 'utf8')));
});

test('a list the site cannot show is refused, and says why', () => {
  assert.equal(checkDecks(good()).decks.length, 1);
  const broken = [
    [(m) => (m.format = 2), /format 2/],
    [(m) => (m.decks = []), /no decks/],
    [(m) => (m.decks[0].slug = '../x'), /address/],
    [(m) => m.decks.push(m.decks[0]), /address one/],
    [(m) => (m.decks[0].date = 'soon'), /date/],
    [(m) => (m.decks[0].pages = []), /no pages/],
    [(m) => (m.player = 'other.js'), /no player/],
  ];
  for (const [breakIt, why] of broken) {
    const manifest = good();
    breakIt(manifest);
    assert.throws(() => checkDecks(manifest), why);
  }
});

test('no file can be written outside the folder', () => {
  for (const name of ['../a.js', 'a/b.js', '/a.js', '.a.js', 'a.html', 'a']) {
    const manifest = good();
    manifest.files[name] = hash;
    assert.throws(() => checkDecks(manifest), /the file/, name);
  }
});

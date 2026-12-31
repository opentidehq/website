import { escapeHtml } from '../site/tint.ts';
import type { Clause, Item, Sample, TypeItem, Word } from './types.ts';

const KEYWORDS = new Set(
  'pub open closed spec proof exec fn match is matches if else forall exists choose let mut Some None Ok Err impl for while loop return struct enum const static self Self in by assert assume reveal broadcast use as where uninterp tracked ghost'.split(
    ' ',
  ),
);
const CLAUSES = /^(requires|ensures|invariant|decreases|recommends|returns)$/;
const TOKENS =
  /\/\/[^\n]*|"(?:[^"\\]|\\.)*"|'(?:[^'\\\n]|\\.)'|\b\d[\w.]*|\b[A-Za-z_]\w*|==>|<==>|&&&|\|\|\||&&|\|\||==|!=|<=|>=|=>|->|[!<>|&@#*+=-]/g;

/** Rust with Verus's words, coloured. `links` leads a called function or a type to its page. */
export function rust(text: string, links: Record<string, string> = {}): string {
  let out = '';
  let at = 0;
  for (const match of text.matchAll(TOKENS)) {
    out += escapeHtml(text.slice(at, match.index));
    const [word] = match;
    at = match.index + word.length;
    const called = text[at] === '(' || text.startsWith('::<', at);
    const colour =
      word.startsWith('//') ? 'm'
      : word[0] === '"' || word[0] === "'" ? 's'
      : /\d/.test(word[0]) ? 'n'
      : CLAUSES.test(word) ? 'h'
      : KEYWORDS.has(word) ? 'k'
      : /[A-Z]/.test(word[0]) ? 't'
      : /[a-z_]/.test(word[0]) ? (called ? 'f' : '')
      : 'o';
    const html = colour ? `<span class="x${colour}">${escapeHtml(word)}</span>` : escapeHtml(word);
    const href = (called || /[A-Z]/.test(word[0])) && Object.hasOwn(links, word) && !text.slice(0, match.index).endsWith('fn ') ? links[word] : '';
    out += href ? `<a href="${escapeHtml(href)}">${html}</a>` : html;
  }
  return out + escapeHtml(text.slice(at));
}

export const codeBlock = (text: string, label: string, links?: Record<string, string>, more = '') =>
  `<figure class="code${more && ' src'}">${more && `<figcaption>${escapeHtml(more)}</figcaption>`}<pre tabindex="0" role="region" aria-label="${label}"><code>${rust(text, links)}</code></pre></figure>`;

/** A signature with its contract, laid out as Verus code is written. */
export function contract({ s, c = [], b }: { s: string; c?: Clause[]; b?: string }): string {
  let text = s.replace(/\s*;?$/, '');
  for (const [keyword, lines] of c)
    text += `\n    ${keyword}\n${lines.map((line) => line.split('\n').map((part) => `        ${part}`).join('\n')).join('\n')}`;
  if (b) text += (c.length ? '\n' : ' ') + b.replace(/\n\s*\n\}$/, '\n}');
  return text;
}

const SIGNS: [sign: RegExp, example: string, meaning: string][] = [
  [/<==>/, 'a <==> b', 'a holds exactly when b does'],
  [/[^<]==>/, 'a ==> b', 'if a holds, so does b'],
  [/\bold\(/, 'old(x)', 'x before the call'],
  [/\bfinal\(/, 'final(x)', 'x after the call'],
  [/\bforall\b/, 'forall |i|', 'for every i'],
  [/\bexists\b/, 'exists |i|', 'for at least one i'],
  [/\w@/, 'x@', 'the contents of x'],
  [/\bis Some\b/, 'x is Some', 'x has a value'],
  [/\bis None\b/, 'x is None', 'x has no value'],
  [/\bmatches\b/, 'x matches p', 'x has the shape p'],
  [/\bis_prefix_of\b/, 'a.is_prefix_of(b)', 'b starts with a'],
  [/&&/, 'a && b', 'both hold'],
  [/\|\|/, 'a || b', 'at least one holds'],
];

/** What a contract's words mean, from their definitions' own docs, and how to read the signs in it. */
export function inWords({ s, c = [], w = [] }: { s: string; c?: Clause[]; w?: Word[] }): string {
  const text = c.map(([, lines]) => lines.join('\n')).join('\n');
  if (!text && !w.length) return '';
  const row = (term: string, meaning: string, href = '') =>
    `<div><dt>${href ? `<a href="${escapeHtml(href)}">${escapeHtml(term)}</a>` : escapeHtml(term)}</dt><dd>${meaning}</dd></div>`;
  const signs: string[] = [];
  if (c.some(([keyword]) => keyword === 'requires')) signs.push(row('requires', 'what must be true before the call'));
  if (c.some(([keyword]) => keyword === 'ensures')) signs.push(row('ensures', 'what is true after it, every time'));
  const result = s.match(/->\s*(\w+)\s*:/)?.[1];
  if (result && new RegExp(`\\b${result}\\b`).test(text)) signs.push(row(result, 'what the function gives back'));
  for (const [sign, example, meaning] of SIGNS) if (sign.test(text)) signs.push(row(example, meaning));
  const list = (title: string, rows: string[]) => (rows.length ? `<h4>${title}</h4><dl>${rows.join('')}</dl>` : '');
  return `<div class="words">${list(
    'What its words mean',
    w.map(([word, meaning, href]) => row(word, meaning, href)),
  )}${list('How to read it', signs)}</div>`;
}

/** The first sentence of docs in HTML, unless a tag stays open in it: then its first paragraph. */
export function sentence(html = ''): string {
  const [, text] = html.match(/<p>([\s\S]*?)<\/p>/) ?? ['', ''];
  const first = text.match(/^[\s\S]*?[.!?](?=\s|$)/)?.[0];
  return first && !/<(\w+)[^>]*>(?![\s\S]*<\/\1>)/.test(first) ? first : text;
}

export const kindOf = ({ k, t, o }: Item) => (t ? 'Assumed' : o ? 'Contract only' : { exec: 'Proved', proof: 'Theorem', spec: 'Definition' }[k]);

export const sourceUrl = (sha: string, crate: string, { p, l }: { p: string; l: [number, number] }) =>
  `https://github.com/opentidehq/opentide/blob/${sha}/crates/opentide-${crate}/src/${p}#L${l[0]}-L${l[1]}`;

/** What an item shows when it is open. */
export function itemBody(item: Item | TypeItem, sha: string, crate: string): string {
  const type = !('p' in item) || !['exec', 'proof', 'spec'].includes(item.k);
  const own = item as Item;
  const note =
    !type && own.t ? '<p><b>Assumed, not proved.</b> The checker takes this contract as given. See <a href="/proofs/assumptions/">the assumptions</a>.</p>'
    : !type && own.o ? '<p>A trait’s method: every implementation must meet this contract, and each is proved where it is written.</p>'
    : '';
  const text = type ? item.s.replace(/\s*;?$/, '') : contract(own);
  return `<div class="in"><div class="d">${item.d ?? ''}${note}</div>${codeBlock(text, type ? 'Type' : 'Contract', type ? {} : own.r)}${
    type ? '' : inWords(own)
  }<div class="acts2">${!type && own.x ? '<button type="button" data-source>Show the code</button>' : ''}<a href="${sourceUrl(sha, crate, item)}" target="_blank" rel="noopener">GitHub</a></div></div>`;
}

/** One contract of the overview, with what it says and what its words mean. `titles` are the crates'. */
export const sampleHtml = (sample: Sample, titles: string[]) =>
  `<div><p class="over">From ${escapeHtml(titles[sample.c])}</p><h3>${sample.d}</h3>${codeBlock(contract({ s: sample.s, c: sample.k }), 'Contract')}</div>${inWords({ s: sample.s, c: sample.k, w: sample.w })}`;

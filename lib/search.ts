/**
 * The docs' search: the pages' text, sent as it is, and a scan of it in the browser.
 *
 * Fumadocs' static search exports Orama's whole index, with a document for each paragraph and
 * table cell: 75 MB for these docs, loaded at the first key. The text alone is a twentieth of
 * that, and a scan of all of it takes a few milliseconds. A scan also finds what a tokenizer
 * splits: `--strict`, `rule::1.1`, `T1003.001`, `kql_unknown_column`.
 */
export type SearchSection = {
  /** The heading's anchor, or empty for the text above the first heading. */
  id: string;
  title: string;
  /** One paragraph, list item or table cell a line. */
  text: string;
};

export type SearchPage = {
  url: string;
  title: string;
  trail: string[];
  /** A diagnostic code, which a pasted error names. */
  code?: true;
  sections: SearchSection[];
};

/** A piece of text, and whether the query matched it. */
export type Piece = [text: string, hit: boolean];
export type SearchHit = { url: string; title: Piece[]; text: Piece[] };
export type SearchResult = SearchHit & { trail: string[]; sections: SearchHit[] };

/** What someone looks up comes before how it was decided. */
const WEIGHTS: [prefix: string, weight: number][] = [
  ['/docs/specifications/rfcs', 0.4],
  ['/docs/specifications', 0.6],
  ['/docs/usage/releases', 0.4],
  ['/docs/cli/diagnostics/', 0.5],
  ['/docs/cli/lint-rules/', 0.5],
];
const PAGES = 12;
const SECTIONS = 4;
const EXCERPT = 180;

/** Markdown as the words a reader sees, on one line. */
export function searchText(markdown: string): string {
  const decode = (text: string) =>
    text
      .replace(/&#x([0-9a-f]{1,4});/gi, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)))
      .replaceAll('&quot;', '"')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&amp;', '&');
  // A code span keeps its marks, and may stand inside a link's text.
  const spans: string[] = [];
  const prose = markdown.replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (_, _ticks: string, code: string) => `\uE000${spans.push(code) - 1}\uE001`);
  return decode(prose.replace(/!?\[([^\]]*)\]\([^)\s]*\)/g, '$1'))
    .replace(/\*{1,3}/g, '')
    .replace(/\\([^\w\s])/g, '$1')
    .replace(/\uE000(\d+)\uE001/g, (_, index: string) => spans[Number(index)])
    .replace(/\s+/g, ' ')
    .trim();
}

type Prepared = { page: SearchPage; title: string; weight: number; sections: { title: string; text: string }[] };

/** How well `text`, in lower case, has a word: 1 where a word starts with it, less inside one, 0 for none. */
function has(text: string, word: string): number {
  let inside = 0;
  for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) {
    if (at === 0 || !/[a-z0-9]/.test(text[at - 1])) return 1;
    // `git` is in `digit`, and nobody means that.
    if (word.length > 3) inside = 0.5;
  }
  return inside;
}

/** The words of a query, without the punctuation an error line puts around them. */
export function queryWords(query: string): string[] {
  const words = query
    .toLowerCase()
    .split(/[\s,;()[\]{}<>"'`|]+/)
    .map((word) => word.replace(/^[.:!?/]+|[.:!?/]+$/g, ''))
    .filter(Boolean);
  const long = words.filter((word) => word.length > 1);
  return [...new Set(long.length > 0 ? long : words)];
}

const withoutEnding = (word: string) => (/^[a-z]{5,}$/.test(word) ? word.replace(/(?<=.{4})(?:ing|ed|es|s)$/, '') : word);

export function createSearch(pages: SearchPage[], limit = PAGES): (query: string) => SearchResult[] {
  const prepared: Prepared[] = pages.map((page) => ({
    page,
    title: page.title.toLowerCase(),
    weight: WEIGHTS.find(([prefix]) => page.url.startsWith(prefix))?.[1] ?? 1,
    sections: page.sections.map(({ title, text }) => ({ title: title.toLowerCase(), text: text.toLowerCase() })),
  }));
  const codes = new Map(pages.filter((page) => page.code).map((page) => [page.title, page]));

  return (query) => {
    let words = queryWords(query);
    if (words.length === 0) return [];

    // An error line names its code. That page is the answer, whatever else the line says.
    const named = words.flatMap((word) => (word.includes('_') ? (codes.get(word) ?? codes.get(word.match(/#([a-z0-9_]+)$/)?.[1] ?? '') ?? []) : []));
    if (named.length > 0) return named.map((page) => result(page, page.sections.map((_, index) => index), words));

    const matches = (word: string) =>
      prepared.map(({ title, sections }) => ({
        title: has(title, word),
        sections: sections.map((section) => 3 * has(section.title, word) || has(section.text, word)),
      }));
    const found = words.map((word) => {
      const pagesWith = matches(word);
      if (word === withoutEnding(word) || pagesWith.some((page) => page.title || page.sections.some(Boolean))) return { word, pagesWith };
      return { word: withoutEnding(word), pagesWith: matches(withoutEnding(word)) };
    });
    words = found.map(({ word }) => word);
    const rarity = found.map(({ pagesWith }) => {
      const count = pagesWith.filter((page) => page.title || page.sections.some(Boolean)).length;
      return count === 0 ? 0 : Math.log(1 + pages.length / count);
    });

    return prepared
      .map(({ page, title, weight }, index) => {
        const inTitle = found.map(({ pagesWith }) => pagesWith[index].title);
        const bySection = page.sections.map((_, section) => found.map(({ pagesWith }) => pagesWith[index].sections[section]));
        const total = (scores: number[]) => scores.reduce((sum, score, word) => sum + score * rarity[word], 0);
        const best = words.map((_, word) => Math.max(6 * inTitle[word], ...bySection.map((scores) => scores[word]), 0));
        const share = best.filter(Boolean).length / words.length;
        // Words that meet in one section are about one thing.
        const together = Math.max(0, ...bySection.map((scores) => scores.filter((score, word) => score || inTitle[word]).length / words.length));
        const exact = title === words.join(' ') ? 3 : 1;
        const sections = bySection
          .map((scores, section) => ({ section, score: total(scores) * scores.filter(Boolean).length }))
          .filter(({ score }) => score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, SECTIONS);
        return { page, sections: sections.map(({ section }) => section), score: total(best) * share ** 2 * (1 + together) * exact * weight };
      })
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(({ page, sections }) => result(page, sections, words));
  };
}

function result(page: SearchPage, sections: number[], words: string[]): SearchResult {
  // The text above the first heading belongs to the page's own line.
  const lead = sections.find((index) => page.sections[index].id === '');
  return {
    url: page.url,
    trail: page.trail,
    title: mark(page.title, words),
    text: lead === undefined ? [] : mark(excerpt(page.sections[lead].text, words), words),
    sections: sections
      .filter((index) => index !== lead)
      .map((index) => page.sections[index])
      .map(({ id, title, text }) => ({ url: `${page.url}#${id}`, title: mark(title, words), text: mark(excerpt(text, words), words) })),
  };
}

/** The line that has the most of the query, with its neighbours when it is a short table cell. */
export function excerpt(text: string, words: string[]): string {
  const lines = text.split('\n');
  const scores = lines.map((line) => words.reduce((sum, word) => sum + has(line.toLowerCase(), word), 0));
  const best = scores.indexOf(Math.max(...scores));
  let shown = lines[best];
  for (let next = best + 1; next < lines.length && shown.length < 40; next += 1) shown += ` · ${lines[next]}`;
  if (shown.length <= EXCERPT) return shown;

  const first = Math.min(...words.map((word) => shown.toLowerCase().indexOf(word)).filter((at) => at >= 0), shown.length);
  const from = first === shown.length || first < EXCERPT / 2 ? 0 : shown.lastIndexOf(' ', first - EXCERPT / 3) + 1;
  const cut = shown.slice(from, from + EXCERPT);
  const end = from + EXCERPT < shown.length ? cut.lastIndexOf(' ') : cut.length;
  return `${from > 0 ? '… ' : ''}${end > 0 ? cut.slice(0, end) : cut}${from + EXCERPT < shown.length ? ' …' : ''}`;
}

export function mark(text: string, words: string[]): Piece[] {
  if (words.length === 0) return [[text, false]];
  const pattern = words
    .toSorted((a, b) => b.length - a.length)
    .map((word) => (word.length > 3 ? '' : '(?<![a-z0-9])') + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  return text
    .split(new RegExp(`(${pattern})`, 'gi'))
    .map((piece, index): Piece => [piece, index % 2 === 1])
    .filter(([piece]) => piece !== '');
}

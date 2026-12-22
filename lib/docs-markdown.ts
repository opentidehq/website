/**
 * A docs page as the Markdown a program reads: the page's own text, without the site's components.
 *
 * Fumadocs' processed Markdown keeps MDX components as tags and pads every table cell. A model
 * pays for each of those characters and has to guess what a tag means, so they become the
 * Markdown they stand for.
 */
const decode = (text: string) =>
  text.replaceAll('&#x22;', '"').replaceAll('&#x27;', "'").replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&#x26;', '&').replaceAll('&amp;', '&');

const attribute = (tag: string, name: string) => {
  const match = tag.match(new RegExp(`\\b${name}="([^"]*)"`));
  return match ? decode(match[1]) : undefined;
};

type Segment = { text: string; href?: string };
type Field = { label: string; parts: Segment[] };
type RfcEntry = { number: string; status: string; title?: string; summary?: string; href?: string; fields?: Field[] };

/** An RFC component's data: JSON, written as a JSON string in an attribute. */
function rfcData<T>(tag: string, name: string): T | undefined {
  const raw = attribute(tag, name) ?? tag.match(new RegExp(`\\b${name}=\\{(".*")\\}`))?.[1];
  if (raw === undefined) return undefined;
  try {
    const once = JSON.parse(raw) as unknown;
    return (typeof once === 'string' ? JSON.parse(once) : once) as T;
  } catch {
    return undefined;
  }
}

function banner(tag: string): string[] {
  const entry = rfcData<RfcEntry>(tag, 'entry');
  if (!entry) return [];
  const value = (field: Field) => field.parts.map((part) => (part.href ? `[${part.text}](${part.href})` : part.text)).join('');
  return [`- **Status:** ${entry.status}`, ...(entry.fields ?? []).map((field) => `- **${field.label}:** ${value(field)}`)];
}

function index(tag: string): string[] {
  const entries = rfcData<RfcEntry[]>(tag, 'entries') ?? [];
  return entries.map((rfc) => `- [RFC ${rfc.number}: ${rfc.title}](${rfc.href}) (${rfc.status})${rfc.summary ? `: ${rfc.summary}` : ''}`);
}

/** `/docs/cli/validate/#exit-codes` as an address a program can fetch: `…/docs/cli/validate.md#exit-codes`. */
export function markdownHref(href: string, origin: string): string {
  const docs = href.match(/^\/docs\/([^#?]*?)\/?(#.*)?$/);
  if (docs?.[1] && !/\.[a-z]+$/.test(docs[1].split('/').at(-1) ?? '')) return `${origin}/docs/${docs[1]}.md${docs[2] ?? ''}`;
  return href.startsWith('/') ? `${origin}${href}` : href;
}

/**
 * The Markdown writer behind Fumadocs' processed text encodes a mark that touches another one:
 * a bold code span comes out as `&#x2A;*`, and a bracket after a link as `&#x29;`. Outside a code
 * block those are the marks themselves.
 */
const marks = (line: string) => line.replace(/&#x([0-9A-F]{2});/g, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)));

/** One table row without the padding that lines its columns up. A pipe inside a cell is escaped. */
function row(line: string): string {
  const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/);
  return `| ${cells.map((cell) => cell.trim().replace(/^(:?)-+(:?)$/, '$1---$2')).join(' | ')} |`;
}

/** The source's lines, with a component's opening tag on one line however many it was written on. */
function joinTags(source: string): string[] {
  const lines: string[] = [];
  let fence: string | null = null;
  let tag: string[] | null = null;
  for (const line of source.split('\n')) {
    if (tag) {
      tag.push(line);
      if (/\/?>\s*$/.test(line) && (tag.join('\n').match(/"/g)?.length ?? 0) % 2 === 0) {
        lines.push(tag.join('\n'));
        tag = null;
      }
      continue;
    }
    const mark = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (mark && !fence) fence = mark;
    else if (mark && fence && mark[0] === fence[0] && mark.length >= fence.length) fence = null;
    else if (!fence && /^\s*<[A-Z][A-Za-z]*\s*$/.test(line)) {
      tag = [line];
      continue;
    }
    lines.push(line);
  }
  return tag ? [...lines, ...tag] : lines;
}

const TITLES: Record<string, string> = { info: 'Note', warn: 'Warning', warning: 'Warning', error: 'Warning', success: 'Note', idea: 'Tip' };

export function cleanMarkdown(source: string, origin: string): string {
  const out: string[] = [];
  /** Open components whose content Fumadocs indents by two spaces: a quote for a callout, nothing for the rest. */
  const open: string[] = [];
  let fence: string | null = null;

  const emit = (text: string) => {
    const quote = open.filter((prefix) => prefix).join('');
    out.push(quote ? `${quote}${text}`.trimEnd() : text);
  };
  const dedent = (line: string) => {
    const depth = open.length * 2;
    return line.slice(0, depth).trim() === '' ? line.slice(depth) : line.trimStart();
  };

  for (const raw of joinTags(source)) {
    const line = dedent(raw);
    const mark = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (fence) {
      if (mark && mark[0] === fence[0] && mark.length >= fence.length) fence = null;
      emit(line);
      continue;
    }
    if (mark) {
      fence = mark;
      emit(line);
      continue;
    }

    const tag = raw.trim();
    const name = tag.match(/^<\/?([A-Z][A-Za-z]*)/)?.[1];
    if (name) {
      if (tag.startsWith('</')) open.pop();
      else if (name === 'RfcBanner') banner(tag).forEach((text) => emit(links(text, origin)));
      else if (name === 'Mermaid') emit(`\`\`\`mermaid\n${attribute(tag, 'chart') ?? ''}\n\`\`\``);
      else if (name === 'RfcIndex') index(tag).forEach((text) => emit(links(text, origin)));
      else if (name === 'Card') {
        const [title, href, description] = ['title', 'href', 'description'].map((key) => attribute(tag, key));
        // The blank line Fumadocs puts between two cards would split the list.
        if (out.at(-1) === '' && out.at(-2)?.startsWith('- ')) out.pop();
        emit(links(`- ${href ? `[${title}](${href})` : title}${description ? `: ${description}` : ''}`, origin));
      } else if (!tag.endsWith('/>') && !tag.endsWith(`</${name}>`)) {
        open.push(name === 'Callout' ? '> ' : '');
        if (name === 'Callout') emit(`**${attribute(tag, 'title') ?? TITLES[attribute(tag, 'type') ?? 'info'] ?? 'Note'}**\n>`);
        if (name === 'Tab') emit(`**${attribute(tag, 'value') ?? attribute(tag, 'title') ?? 'Option'}**\n`);
      }
      continue;
    }

    if (/^\s*\|.*\|\s*$/.test(line)) emit(links(marks(row(line)), origin));
    else emit(links(marks(line).replace(/^(#{1,6} .*?)\s*\[#[^\]]+\]$/, '$1'), origin));
  }

  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** Markdown links to this site, as addresses that work outside it. Code spans keep their text. */
export function links(text: string, origin: string): string {
  return text.replace(/(`+)[^`]*?\1(?!`)|\]\((\/[^)\s]*)\)/g, (match: string, code: string | undefined, href: string | undefined) =>
    code || !href ? match : `](${markdownHref(href, origin)})`,
  );
}

/**
 * Publish specifications/rfcs as browsable docs pages.
 *
 * The specifications repository is the source of truth. Each sync rebuilds
 * /docs/specifications/rfcs from the markdown files and the RFC README index,
 * including reserved numbers that do not have a file yet.
 */
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createProcessor } from '@mdx-js/mdx';
import { remarkGfm } from 'fumadocs-core/mdx-plugins';

export const SPECS_GITHUB = 'https://github.com/opentidehq/specifications/blob/main';
export const RFC_TEMPLATE_FILENAME = '0000-template.md';

/** Browse order: open proposals first, then accepted work, then closed states. */
export const RFC_STATUS_ORDER = [
  'proposed',
  'draft',
  'accepted',
  'reserved',
  'rejected',
  'superseded',
  'template',
];

const HIDDEN_BANNER_LABELS = new Set(['rfc', 'title', 'status']);
/** `RFC 0033: ` or `RFC 0005 — ` in front of an H1's own words. */
const RFC_TITLE_PREFIX = /^RFC\s+\d{4}\s*[:\u2014\u2013-]\s*/i;
const INDEX_PLACEHOLDER = 'RFCINDEXPLACEHOLDER';

export function statusLabel(status) {
  if (!status) return 'Unknown';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function yamlScalar(value) {
  if (value === '') return '""';
  if (/^[A-Za-z0-9][A-Za-z0-9 ._-]*$/.test(value) && !/^(true|false|null|yes|no)$/i.test(value)) {
    return value;
  }
  return JSON.stringify(value);
}

export function mdxJsonProp(value) {
  return `{${JSON.stringify(JSON.stringify(value))}}`;
}

export function plainText(markdown) {
  return markdown
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`|\*+|(?<![A-Za-z0-9])_+|_+(?![A-Za-z0-9])/g, (_, code) => code ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function clipText(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${(space > 40 ? cut.slice(0, space) : cut).trim()}…`;
}

function bracketsBalanced(text) {
  let paren = 0;
  let bracket = 0;
  for (const ch of text) {
    if (ch === '(') paren += 1;
    else if (ch === ')') paren -= 1;
    else if (ch === '[') bracket += 1;
    else if (ch === ']') bracket -= 1;
    if (paren < 0 || bracket < 0) return false;
  }
  return paren === 0 && bracket === 0;
}

export function rfcDescription(paragraph) {
  const text = plainText(paragraph);
  if (!text) return '';
  if (text.length <= 180 && bracketsBalanced(text)) return text;
  const window = text.slice(0, 180);
  const sentence = window.match(/^([\s\S]{40,}?[.!?])(?:\s|$)/);
  if (sentence && sentence[1].length < text.length && bracketsBalanced(sentence[1])) return sentence[1];
  let cut = window.lastIndexOf(' ');
  while (cut >= 60) {
    const slice = window.slice(0, cut).trim();
    if (bracketsBalanced(slice)) return `${slice}…`;
    cut = window.lastIndexOf(' ', cut - 1);
  }
  return clipText(text, 160);
}

/**
 * MDX treats `{`, `<Tag`, column-1 `import`/`export`, and HTML comments in
 * prose as JavaScript / JSX. RFC sources are markdown, so drop comments and
 * escape the rest outside code.
 *
 * Code is located by parsing with the same block rules MDX uses (GFM, no
 * indented code, no HTML, no autolinks) rather than by matching fence lines.
 * MDX accepts fences inside list items and blockquotes, closing fences
 * indented by four or more spaces, and splits GFM table cells before code
 * spans; a line matcher that disagrees on any of these leaves an expression
 * live after what it wrongly thinks is code.
 */
function remarkMdxBlockRules() {
  const data = this.data();
  (data.micromarkExtensions ??= []).push({
    disable: { null: ['autolink', 'codeIndented', 'htmlFlow', 'htmlText'] },
  });
}

let codeParser;

function codeRanges(markdown) {
  codeParser ??= createProcessor({ format: 'md', remarkPlugins: [remarkGfm, remarkMdxBlockRules] });
  const ranges = [];
  const walk = (node) => {
    if (node.type === 'code' || node.type === 'inlineCode') {
      ranges.push([node.position.start.offset, node.position.end.offset]);
      return;
    }
    for (const child of node.children ?? []) walk(child);
  };
  walk(codeParser.parse(markdown));
  return ranges.sort((a, b) => a[0] - b[0]);
}

function mapProse(markdown, transform) {
  let out = '';
  let last = 0;
  for (const [start, end] of codeRanges(markdown)) {
    if (start < last) continue;
    out += transform(markdown.slice(last, start), last === 0 || markdown[last - 1] === '\n');
    out += markdown.slice(start, end);
    last = end;
  }
  return out + transform(markdown.slice(last), last === 0 || markdown[last - 1] === '\n');
}

export function escapeMdxProse(markdown) {
  // Removing a comment can join text into a fence, so find code again afterwards.
  const uncommented = mapProse(markdown, (segment) => segment.replace(/<!--[\s\S]*?-->/g, ''));
  return mapProse(uncommented, escapeProseSegment);
}

/**
 * Markdown link targets in RFC prose are published as MDX anchors. Banner
 * fields go through rewriteHref; the body does not. Keep web, mail, fragment,
 * and same-site paths. Everything else becomes an in-page fragment.
 */
export function safeProseHref(href) {
  const trimmed = String(href ?? '').trim();
  if (!trimmed || /[\s\\]/.test(trimmed)) return '#';
  if (trimmed.startsWith('#')) return trimmed;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      if (url.protocol === 'https:' || url.protocol === 'http:' || url.protocol === 'mailto:') {
        return trimmed;
      }
    } catch {
      return '#';
    }
    return '#';
  }
  if (trimmed.startsWith('//')) return '#';
  return trimmed;
}

function sanitizeProseHrefs(segment) {
  return segment
    .replace(/^(\[[^\]]+\]:\s+)(\S+)/gm, (full, prefix, dest) => {
      const angle = /^<([^>]+)>$/.exec(dest);
      if (angle) return `${prefix}<${safeProseHref(angle[1])}>`;
      return `${prefix}${safeProseHref(dest)}`;
    })
    .replace(/\]\(\s*<([^>\s]+)>/g, (full, dest) => `](<${safeProseHref(dest)}>`)
    .replace(/\]\(\s*([^)\s]+)/g, (full, dest) => `](${safeProseHref(dest)}`);
}

function escapeProseSegment(segment, atLineStart) {
  const escaped = sanitizeProseHrefs(segment)
    .replace(/[{}]/g, (ch) => `\\${ch}`)
    .replace(/<(?!https?:\/\/)(?=[A-Za-z/!?])/g, '&lt;');
  return neutralizeModuleStatements(escaped, atLineStart);
}

/** `import`/`export` are ESM only as the first characters of a line. */
function neutralizeModuleStatements(segment, atLineStart) {
  return segment.replace(/^(import|export) /gm, (statement, keyword, offset) =>
    offset === 0 && !atLineStart ? statement : ` ${keyword} `,
  );
}

export function parseRichText(value) {
  const cleaned = value.replace(/`([^`]+)`/g, '$1');
  const parts = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  for (const match of cleaned.matchAll(re)) {
    const index = match.index ?? 0;
    if (index > last) parts.push({ kind: 'text', text: cleaned.slice(last, index) });
    parts.push({ kind: 'link', text: match[1], href: match[2] });
    last = index + match[0].length;
  }
  if (last < cleaned.length) parts.push({ kind: 'text', text: cleaned.slice(last) });
  return parts.filter((part) => part.text.length > 0);
}

export function rewriteRichText(parts, rewriteHref, fromDir = 'specifications/rfcs') {
  if (!rewriteHref) return parts;
  return parts.map((part) =>
    part.kind === 'link' ? { ...part, href: rewriteHref(part.href, fromDir) } : part,
  );
}

/** The keys of a leading `---` YAML block that stand in for banner fields, in banner order. */
const FRONTMATTER_FIELDS = [
  ['rfc', 'RFC'],
  ['title', 'Title'],
  ['status', 'Status'],
  ['created', 'Created'],
];

/**
 * Split a leading YAML frontmatter block off an RFC and read its flat `key: value` lines.
 * Only scalars are read; `null`, empty values and nested keys are ignored.
 */
function splitFrontmatterBlock(markdown) {
  const match = markdown.match(/^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!match) return { data: {}, rest: markdown };
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = line.match(/^([A-Za-z_][\w-]*):[ \t]*(.*?)[ \t]*$/);
    if (!pair) continue;
    let value = pair[2];
    const quoted = value.match(/^(["'])(.*)\1$/);
    if (quoted) value = quoted[2];
    if (value === '' || value === 'null' || value === '~') continue;
    data[pair[1].toLowerCase()] = value;
  }
  return { data, rest: markdown.slice(match[0].length) };
}

/**
 * Join an indented continuation line (a sub-list item or wrapped text) onto the banner field
 * above it. A value that ends in a colon introduces the list, so the first item follows it
 * with a space; later items are separated by `; `.
 */
function appendContinuation(value, line) {
  const item = /^\s+[-*+]\s+/.test(line);
  const text = line.replace(/^\s+(?:[-*+]\s+)?/, '').trim();
  if (!text) return value;
  if (!value) return text;
  return `${value}${item && !/[:;]$/.test(value) ? '; ' : ' '}${text}`;
}

export function splitRfcDocument(markdown) {
  const { data, rest: afterFrontmatter } = splitFrontmatterBlock(markdown);
  const unfenced = afterFrontmatter.replace(/^(?:[ \t]*\r?\n)+/, '');
  const h1Match = unfenced.match(/^#\s+(.+)\r?\n?/);
  const h1 = h1Match?.[1]?.trim() ?? data.title ?? 'RFC';
  let rest = h1Match ? unfenced.slice(h1Match[0].length) : unfenced;
  rest = rest.replace(/^\r?\n+/, '');
  const lines = rest.split(/\r?\n/);
  const fields = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index] ?? '';
    if (line.trim() === '') {
      if (fields.length === 0) {
        index += 1;
        continue;
      }
      break;
    }
    const match = line.match(/^- \*\*([^*]+):\*\*\s*(.*)$/);
    if (match) {
      fields.push({ label: match[1].trim(), value: match[2].trim() });
    } else if (fields.length > 0 && /^\s+\S/.test(line)) {
      const last = fields[fields.length - 1];
      last.value = appendContinuation(last.value, line);
    } else {
      break;
    }
    index += 1;
  }
  // The bullet header wins; frontmatter fills in only the fields it lacks.
  const present = new Set(fields.map((field) => field.label.toLowerCase()));
  const fallback = FRONTMATTER_FIELDS.filter(([key, label]) => data[key] && !present.has(label.toLowerCase())).map(
    ([key, label]) => ({ label, value: data[key] }),
  );
  const body = lines.slice(index).join('\n').replace(/^\n+/, '');
  return { h1, fields: [...fallback, ...fields], body, rest };
}

function fieldValue(fields, label) {
  return fields.find((field) => field.label.toLowerCase() === label.toLowerCase())?.value ?? null;
}

function summaryParagraph(body) {
  const match = body.match(/^##\s+Summary[^\n]*\n+([\s\S]*)$/m);
  const chunk = match ? (match[1].split(/(?:^|\n)#{1,2} /)[0] ?? '') : body;
  const paragraph = chunk
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .find((part) => part && !part.startsWith('#') && !part.startsWith('|') && !part.startsWith('-') && !part.startsWith('>'));
  return paragraph ?? '';
}

/**
 * The first item of the Summary section's list, for an RFC whose Summary is a list and has no
 * paragraph. The bold label that leads an item (`**Platform and contract.**`) is not prose.
 */
function summaryListItem(body) {
  const match = body.match(/^##\s+Summary[^\n]*\n+([\s\S]*)$/m);
  if (!match) return '';
  const chunk = match[1].split(/(?:^|\n)#{1,2} /)[0] ?? '';
  const item = [];
  for (const line of chunk.split('\n')) {
    if (item.length === 0) {
      const bullet = line.match(/^\s*(?:[-*+]|\d+[.)])\s+(.*)$/);
      if (bullet) item.push(bullet[1] ?? '');
    } else if (line.trim() === '' || /^\s*(?:[-*+]|\d+[.)])\s/.test(line)) {
      break;
    } else {
      item.push(line.trim());
    }
  }
  return item.join(' ').replace(/^\*\*[^*]+\*\*[\s:.\u2014-]*/, '').trim();
}

export function parseRfcFile(filename, markdown, rewriteHref) {
  const isTemplate = filename === RFC_TEMPLATE_FILENAME;
  const number = filename.match(/^(\d{4})-/)?.[1] ?? '0000';
  const slug = filename.replace(/\.mdx?$/i, '');
  const split = splitRfcDocument(markdown);
  const statusRaw = (fieldValue(split.fields, 'status') ?? 'draft').trim().toLowerCase();
  const status = isTemplate ? 'template' : statusRaw.split(/\s+/)[0] ?? 'draft';
  const shortTitle = plainText(fieldValue(split.fields, 'title') ?? '');
  const title = isTemplate ? 'RFC template' : plainText(split.h1) || 'RFC';
  const body = isTemplate ? split.rest.replace(/^\n+/, '') : split.body;
  const description = isTemplate
    ? 'Starting point for a new proposal. Not a live RFC.'
    : rfcDescription(summaryParagraph(body)) || rfcDescription(summaryListItem(body)) || `RFC ${number}`;
  const bannerFields = isTemplate
    ? []
    : split.fields
        .filter((field) => !HIDDEN_BANNER_LABELS.has(field.label.toLowerCase()))
        .map((field) => ({
          label: field.label,
          parts: rewriteRichText(parseRichText(field.value), rewriteHref),
        }));

  return {
    filename,
    slug,
    number,
    isTemplate,
    status,
    title,
    shortTitle: shortTitle || title.replace(RFC_TITLE_PREFIX, '').trim() || title,
    description,
    summary: description,
    body,
    banner: {
      number,
      status,
      note: isTemplate ? 'Copy this file when drafting a proposal. It is not a live RFC.' : null,
      fields: bannerFields,
    },
  };
}

export function renderRfcDocument(model) {
  return [
    '---',
    `title: ${yamlScalar(model.title)}`,
    `description: ${yamlScalar(model.description)}`,
    `status: ${yamlScalar(model.status)}`,
    `rfc: ${JSON.stringify(model.number)}`,
    '---',
    '',
    `<RfcBanner entry=${mdxJsonProp(model.banner)} />`,
    '',
    escapeMdxProse(model.body).replace(/^\n+/, ''),
    '',
  ].join('\n');
}

export function parseReadmeIndex(markdown) {
  const rows = [];
  const rowRe = /^\|\s*\[(\d{4})\]\(([^)]+)\)\s*\|\s*(.*?)\s*\|\s*([A-Za-z]+)\s*\|$/gm;
  for (const match of markdown.matchAll(rowRe)) {
    rows.push({
      number: match[1],
      href: match[2].trim(),
      title: match[3].trim(),
      status: match[4].trim().toLowerCase(),
    });
  }
  return rows;
}

function reservedHref(href) {
  if (/^https?:\/\//i.test(href)) return href;
  const name = href.split('/').pop() || href;
  return `${SPECS_GITHUB}/rfcs/${name}`;
}

export function mergeRfcCatalog(models, readmeRows) {
  const entries = [];
  const seen = new Set();
  for (const model of models) {
    if (model.isTemplate) continue;
    seen.add(model.number);
    entries.push({
      number: model.number,
      slug: model.slug,
      title: model.shortTitle,
      status: model.status,
      summary: model.summary,
      href: `/docs/specifications/rfcs/${model.slug}/`,
      external: false,
    });
  }
  for (const row of readmeRows) {
    if (seen.has(row.number) || row.number === '0000') continue;
    entries.push({
      number: row.number,
      slug: null,
      title: plainText(row.title),
      status: row.status,
      summary: 'Reserved in the RFC index. The proposal file is not in the repository yet.',
      href: reservedHref(row.href),
      external: true,
    });
  }
  const rank = (status) => {
    const index = RFC_STATUS_ORDER.indexOf(status);
    return index === -1 ? RFC_STATUS_ORDER.length : index;
  };
  entries.sort((a, b) => rank(a.status) - rank(b.status) || b.number.localeCompare(a.number));
  return entries;
}

function stripH1(markdown) {
  const match = markdown.match(/^#\s+.+\r?\n+/);
  if (!match) return markdown.replace(/^\n+/, '');
  return markdown.slice(match[0].length);
}

function dropFirstParagraph(body, lede) {
  if (!lede) return body;
  const index = body.indexOf(lede);
  if (index === -1) return body;
  return `${body.slice(0, index)}${body.slice(index + lede.length)}`.replace(/^\n+/, '');
}

const INDEX_TABLE_RE = /\|[^\n]*RFC[^\n]*\|[^\n]*Title[^\n]*\|[^\n]*Status[^\n]*\|\r?\n\|[-| :]+\|\r?\n(?:\|.*\|\r?\n?)*/i;

export function renderRfcIndex(readme, entries) {
  const lede = summaryParagraph(stripH1(readme));
  const description = rfcDescription(lede) || 'Proposals for changes to the opentide specifications.';
  let body = dropFirstParagraph(stripH1(readme), lede);
  if (INDEX_TABLE_RE.test(body)) {
    body = body.replace(INDEX_TABLE_RE, `\n${INDEX_PLACEHOLDER}\n\n`);
  } else if (body.includes('## Index')) {
    body = body.replace('## Index', `## Index\n\n${INDEX_PLACEHOLDER}\n`);
  } else {
    body = `${INDEX_PLACEHOLDER}\n\n${body}`;
  }
  const component = `<RfcIndex entries=${mdxJsonProp(entries)} />`;
  const escaped = escapeMdxProse(body).replaceAll(INDEX_PLACEHOLDER, component);
  return ['---', 'title: RFC index', `description: ${yamlScalar(description)}`, '---', '', escaped.replace(/^\n+/, ''), ''].join(
    '\n',
  );
}

export function buildRfcFolderMeta(entries, templateSlug) {
  const pages = ['index'];
  const grouped = new Map();
  for (const entry of entries) {
    if (!entry.slug) continue;
    const list = grouped.get(entry.status) ?? [];
    list.push(entry.slug);
    grouped.set(entry.status, list);
  }
  const used = new Set(RFC_STATUS_ORDER);
  for (const status of RFC_STATUS_ORDER) {
    const slugs = grouped.get(status);
    if (!slugs?.length) continue;
    pages.push(`---${statusLabel(status)}---`, ...slugs);
  }
  for (const [status, slugs] of grouped) {
    if (used.has(status) || !slugs.length) continue;
    pages.push(`---${statusLabel(status)}---`, ...slugs);
  }
  if (templateSlug) pages.push('---Template---', templateSlug);
  return {
    title: 'RFCs',
    description: 'Proposals for changes to the opentide specifications',
    icon: 'ScrollText',
    defaultOpen: true,
    pages,
  };
}

export function withRfcNav(meta) {
  if (!meta || typeof meta !== 'object' || !Array.isArray(meta.pages)) return meta;
  if (meta.pages.includes('rfcs')) return meta;
  return { ...meta, pages: [...meta.pages, '---RFCs---', 'rfcs'] };
}

export function ensureRfcDiscovery(markdown) {
  if (markdown.includes('rfcs/')) return markdown;
  return `${markdown.trimEnd()}

## Proposals

Non-trivial changes are written up as [RFCs](rfcs/README.md) before they become normative. The index lists each proposal and its status.
`;
}

function isSymlink(path) {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
}

function isRegularFile(path) {
  try {
    return lstatSync(path).isFile();
  } catch {
    return false;
  }
}

export function readRfcSources(rfcDir) {
  if (isSymlink(rfcDir)) return [];
  let entries;
  try {
    entries = readdirSync(rfcDir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'README.md')
    .map((entry) => entry.name)
    .sort();
}

export function syncRfcSection({ specificationsRoot, specOut, outDir, rewriteHref }) {
  const rfcSrc = join(specificationsRoot, 'rfcs');
  if (isSymlink(rfcSrc) || !existsSync(rfcSrc)) return null;

  const rfcOut = join(specOut, 'rfcs');
  mkdirSync(rfcOut, { recursive: true });

  const models = [];
  for (const name of readRfcSources(rfcSrc)) {
    const sourcePath = join(rfcSrc, name);
    if (!isRegularFile(sourcePath)) continue;
    const model = parseRfcFile(name, readFileSync(sourcePath, 'utf8'), rewriteHref);
    models.push(model);
    const dest = join(rfcOut, `${model.slug}.mdx`);
    writeFileSync(dest, renderRfcDocument(model));
  }

  const readmePath = join(rfcSrc, 'README.md');
  const readme = isRegularFile(readmePath)
    ? readFileSync(readmePath, 'utf8')
    : '# RFCs\n\nProposals for specification changes.\n\n## Index\n\n';
  const entries = mergeRfcCatalog(models, parseReadmeIndex(readme));
  const indexPath = join(rfcOut, 'index.mdx');
  writeFileSync(indexPath, renderRfcIndex(readme, entries));
  const template = models.find((model) => model.isTemplate);
  writeFileSync(
    join(rfcOut, 'meta.json'),
    `${JSON.stringify(buildRfcFolderMeta(entries, template?.slug ?? null), null, 2)}\n`,
  );

  return {
    synced: true,
    count: models.length,
    entries,
    indexPath: relative(outDir, indexPath),
  };
}

/**
 * The changelog of every opentide project, read from their own Markdown. Nothing is written by
 * hand here: every version, date, entry and step comes from the synced files. opentide's public
 * notes (`docs/usage/releases.md`) are the text people read; where they give an entry as a
 * headline alone, its detail is taken from the same entry of its CHANGELOG.md.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { GENERATED_OPENTIDE_CRATES } from './generated/opentide-crates.ts';

export const KINDS = ['breaking', 'added', 'changed', 'deprecated', 'removed', 'fixed', 'security'] as const;
export type Kind = (typeof KINDS)[number];
export type ProjectId = 'opentide' | 'crates' | 'vscode' | 'explorer';
export type Link = [label: string, href: string];

/** One change. The names are short because a thousand of them go to the page as JSON. */
export type Change = {
  k: Kind;
  /** The headline, the detail under it, the issues it names and the group it is in. */
  h: string;
  b?: string;
  r?: Link[];
  g?: string;
};
export type Release = {
  p: ProjectId;
  v: string;
  d: string;
  /** The summary, the steps to upgrade, the changes and prose that stands before a kind's list. */
  s: string;
  up: { t: string; g?: string }[];
  ch: Change[];
  x?: Partial<Record<Kind, string>>;
  l: Link[];
  /** The command that installs it; none for a version no registry carries. */
  i?: string;
  tagged?: 1;
  pre?: 1;
};
export type Project = { id: ProjectId; name: string; short: string; what: string; repo: string; log: string };
export type Changelog = {
  projects: Project[];
  /** What one opentide version publishes; `{v}` stands for the version. */
  artifacts: { since: string; list: [name: string, what: string, links: Link[]][]; crates: string[] };
  releases: Release[];
};

type Source = Project & {
  /** Its Markdown, from the root of this repository. */
  file: string;
  /** The first version a registry carries. */
  first: string;
  install: (version: string) => string;
  links?: (version: string) => Link[];
  prerelease?: (version: string) => boolean;
};

const ORG = 'https://github.com/opentidehq/';
const MARKETPLACE = 'https://marketplace.visualstudio.com/items?itemName=opentide.opentide-vscode';

export const compareVersions = (a: string, b: string): number => {
  const [x, y] = [a, b].map((version) => version.split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

export const SOURCES: readonly Source[] = [
  {
    id: 'opentide',
    name: 'opentide',
    short: 'opentide',
    what: 'The package: the command line, the MCP server, the language server and the SDKs.',
    repo: `${ORG}opentide`,
    log: `${ORG}opentide/blob/development/CHANGELOG.md`,
    file: 'content/docs/usage/releases.mdx',
    first: '0.1.0',
    install: (version) => `pip install opentide==${version}`,
  },
  {
    id: 'crates',
    name: 'Engine crates',
    short: 'Crates',
    what: 'The Rust crates inside opentide and the language server. Same version as opentide from 1.0.0.',
    repo: `${ORG}opentide`,
    log: `${ORG}opentide/blob/development/crates/CHANGELOG.md`,
    file: 'content/releases/opentide-crates.md',
    first: '1.0.0',
    install: (version) => `cargo install opentide --features cli --version ${version}`,
    links: (version) => [
      ['crates.io', `https://crates.io/crates/opentide/${version}`],
      ['Language server crate', `https://crates.io/crates/opentide-lsp/${version}`],
    ],
  },
  {
    id: 'vscode',
    name: 'VS Code extension',
    short: 'VS Code',
    what: 'The workbench for VS Code and its forks, with opentide inside.',
    repo: `${ORG}vscode-extension`,
    log: `${ORG}vscode-extension/blob/main/CHANGELOG.md`,
    file: 'content/releases/vscode-extension.md',
    first: '0.1.0',
    // Before 1.0 an odd minor was the pre-release channel. From 1.1.0 every release is stable.
    prerelease: (version) => version.startsWith('0.') && Number(version.split('.')[1]) % 2 === 1,
    // 0.3.3 is the first version on the Marketplace. VS Code installs from there only; VSCodium reads Open VSX.
    install: (version) =>
      compareVersions(version, '0.3.3') >= 0
        ? `code --install-extension opentide.opentide-vscode@${version}`
        : `codium --install-extension opentidehq.opentide@${version}`,
    links: (version) => [
      ...(compareVersions(version, '0.3.3') >= 0 ? [['Visual Studio Marketplace', MARKETPLACE] as Link] : []),
      ['Open VSX', `https://open-vsx.org/extension/opentidehq/opentide/${version}`],
    ],
  },
  {
    id: 'explorer',
    name: 'Explorer',
    short: 'Explorer',
    what: 'A corpus as a graph, a catalogue and an ATT&CK matrix.',
    repo: `${ORG}explorer`,
    log: `${ORG}explorer/blob/main/CHANGELOG.md`,
    file: 'content/releases/explorer.md',
    first: '0.5.0',
    install: (version) => `npx @opentide/explorer@${version} serve --exports-dir .opentide/exports`,
    links: (version) => [['npm', `https://www.npmjs.com/package/@opentide/explorer/v/${version}`]],
  },
];

/** opentide's full record, which holds the detail of entries its public notes give in a line. */
export const FULL_RECORD = 'content/releases/opentide.md';

const ARTIFACTS: Changelog['artifacts']['list'] = [
  ['Python package, CLI and MCP server', '`pip install opentide`', [['PyPI', 'https://pypi.org/project/opentide/{v}/']]],
  ['Rust SDK', 'the `opentide` crate', [['crates.io', 'https://crates.io/crates/opentide/{v}']]],
  ['Node.js SDK', '`@opentide/opentide`', [['npm', 'https://www.npmjs.com/package/@opentide/opentide/v/{v}']]],
  [
    'Language server',
    '`opentide lsp start`, or the `opentide-lsp` crate and binary',
    [
      ['crates.io', 'https://crates.io/crates/opentide-lsp/{v}'],
      ['Binaries', `${ORG}opentide/releases/tag/v{v}`],
    ],
  ],
];

/* ---- headings ---- */
const ALIASES: Record<string, Kind> = {
  'breaking changes': 'breaking',
  adds: 'added',
  new: 'added',
  features: 'added',
  changes: 'changed',
  deprecations: 'deprecated',
  removals: 'removed',
  fixes: 'fixed',
  'bug fixes': 'fixed',
};
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
type Part = Kind | 'upgrade' | 'install' | 'links';

const isKind = (text: string): text is Kind => (KINDS as readonly string[]).includes(text);

/** What a heading names: a kind of change, the upgrade steps, or nothing this page knows. */
export function headingPart(title: string): Part | null {
  const key = title.replace(/:\s*$/, '').trim().toLowerCase();
  if (isKind(key)) return key;
  if (ALIASES[key]) return ALIASES[key];
  if (/^security\b/.test(key)) return 'security';
  if (/^breaking\b/.test(key)) return 'breaking';
  if (/^(upgrade|upgrading|migration)\b/.test(key)) return 'upgrade';
  return key === 'install' || key === 'links' ? key : null;
}

/* ---- a file into versions, a version into sections of lines ---- */
const fail = (problem: string) => {
  throw new Error(problem);
};
const warn = (problem: string) => console.warn(`changelog: ${problem}`);

type Version = { v: string; d: string; lines: string[] };

function isoDate(written: string): string {
  const [, day, month, year] = written.match(/^(\d{1,2}) ([A-Za-z]+) (\d{4})$/) ?? [];
  const date = year ? `${year}-${String(MONTHS.indexOf(month.toLowerCase()) + 1).padStart(2, '0')}-${day.padStart(2, '0')}` : written;
  // `2026-02-31` parses as a day in March, so the date has to survive the round trip.
  const parsed = /^\d{4}-\d\d-\d\d$/.test(date) ? new Date(`${date}T00:00:00Z`) : new Date(NaN);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date) ? date : '';
}

/**
 * `onOdd` decides what a heading that is not a version and a date does: the sync throws, and so
 * keeps the committed copy; a build warns and leaves that version out, so it never blocks a deploy.
 */
function versionsOf(markdown: string, file: string, onOdd: (problem: string) => void): Version[] {
  const versions: Version[] = [];
  let current: Version | undefined;
  let fence = false;
  for (const line of markdown.split('\n')) {
    if (/^\s*```/.test(line)) fence = !fence;
    if (!fence && line.startsWith('## ')) {
      current = undefined;
      if (/^## \[?unreleased/i.test(line)) continue;
      const [, v, written] = line.match(/^## \[?(\d+\.\d+\.\d+)\]?\s+[—–-]\s+(.+?)\s*$/) ?? [];
      const d = written && isoDate(written);
      if (!v || !d) {
        onOdd(`${file}: this heading is not a version and a date: ${line}`);
        continue;
      }
      versions.push((current = { v, d, lines: [] }));
      continue;
    }
    current?.lines.push(line);
  }
  if (versions.length === 0) onOdd(`${file}: no versions`);
  return versions;
}

type Section = { part: Part | 'intro' | null; group: string; lines: string[] };

/** The public notes head their parts with a line in bold, a CHANGELOG.md with `###` and `####`. */
function sectionsOf(lines: string[], bold: boolean): Section[] {
  const sections: Section[] = [{ part: 'intro', group: '', lines: [] }];
  let fence = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) fence = !fence;
    const match = fence ? null : bold ? line.match(/^()\*\*([^*]+)\*\*\s*$/) : line.match(/^(#{3,4}) (.+?)\s*$/);
    const part = match && headingPart(match[2]);
    if (match && (part || !bold)) {
      if (match[1] === '####') sections.push({ part: sections[sections.length - 1].part, group: match[2].replace(/`/g, ''), lines: [] });
      else sections.push({ part, group: '', lines: [] });
      continue;
    }
    if (!fence && /^\[[^\]]+\]:\s/.test(line)) continue;
    sections[sections.length - 1].lines.push(line);
  }
  return sections;
}

const BULLET = /^(?:[-*+]|\d{1,3}[.)])\s+(.*)$/;

/** The paragraphs and the list items. What is nested in an item stays under it, as Markdown. */
function blocksOf(lines: string[]): { paragraphs: string[]; items: string[] } {
  const paragraphs: string[] = [];
  const items: string[][] = [];
  let paragraph: string[] = [];
  let item: string[] | undefined;
  let fence = false;
  const flush = () => {
    if (paragraph.length > 0) paragraphs.push(paragraph.join(' '));
    paragraph = [];
  };
  for (const raw of lines) {
    const bullet = fence ? null : raw.match(BULLET);
    if (/^\s*```/.test(raw)) {
      fence = !fence;
      item?.push(raw);
    } else if (fence) {
      item?.push(raw);
    } else if (bullet) {
      flush();
      items.push((item = [bullet[1]]));
    } else if (!raw.trim()) {
      flush();
      item?.push('');
    } else if (item && (/^\s/.test(raw) || item[item.length - 1] !== '')) {
      item.push(raw);
    } else {
      item = undefined;
      paragraph.push(raw.trim());
    }
  }
  flush();
  return { paragraphs, items: items.map(tidy) };
}

/** An item's own text on one line, then its nested list as `- …` lines and its code as fences. */
function tidy([first, ...rest]: string[]): string {
  const out = [first.trim()];
  const last = () => out[out.length - 1];
  let fence = false;
  let pad = 0;
  for (const raw of rest) {
    const text = raw.trim();
    const indent = raw.length - raw.trimStart().length;
    const nested = text.match(BULLET);
    if (text.startsWith('```')) {
      fence = !fence;
      pad = indent;
      out.push(text);
    } else if (fence) {
      out.push(raw.slice(Math.min(pad, indent)));
    } else if (!text) {
      if (last() !== '') out.push('');
    } else if (nested) {
      out.push(`- ${nested[1]}`);
    } else if (last() === '' || last().startsWith('```')) {
      out.push(text);
    } else {
      out[out.length - 1] += ` ${text}`;
    }
  }
  return out
    .join('\n')
    .replace(/\n+(?=- )/g, '\n')
    .trim();
}

/* ---- an entry: the headline, the issues it names, the detail ---- */
const plain = (text: string) => text.replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1').replace(/[`*]/g, '');
const REFERENCES = /\s*\(((?:\[[\w./-]*#\d+\]\([^)\s]+\)(?:,\s*|\s+and\s+)?)+)\)/;
const referencesIn = (text: string): Link[] => [...text.matchAll(/\[([\w./-]*#\d+)\]\(([^)\s]+)\)/g)].map(([, name, href]) => [name, href]);

/** Where the first sentence ends, outside code, links and brackets. */
function sentenceEnd(text: string): number {
  let code = false;
  let depth = 0;
  for (let at = 0; at < text.length; at++) {
    const character = text[at];
    if (character === '`') code = !code;
    if (code) continue;
    if ('(['.includes(character)) depth++;
    if (')]'.includes(character)) depth = Math.max(0, depth - 1);
    if (character === '\n') return at;
    const ends = character === '.' && (at + 1 === text.length || /^\s+[^a-z]/.test(text.slice(at + 1)));
    if (depth === 0 && ends && !/\b(e\.g|i\.e|vs)$/.test(text.slice(0, at))) return at + 1;
  }
  return text.length;
}

export function parseEntry(written: string): { breaking: boolean; h: string; b: string; r: Link[] } {
  let text = written.trim();
  const mark = text.match(/^\*\*breaking(?:\s*[:—–]\s*\*\*|\*\*\s*[:—–])\s*/i) ?? text.match(/^\*\*breaking\s*[:—–]\s*(?!\*\*)/i);
  if (mark) text = (/\*\*[:—–\s]*$/.test(mark[0]) ? '' : '**') + text.slice(mark[0].length);

  const lead = text.match(/^\*\*((?:`[^`]*`|(?!\*\*)[\s\S])+)\*\*/);
  const end = lead ? lead[0].length : sentenceEnd(text);
  let headline = lead ? lead[1].trim() : text.slice(0, end);
  let rest = text.slice(end);
  const references: Link[] = [];

  const beside = rest.match(REFERENCES);
  if (beside?.index === 0) {
    references.push(...referencesIn(beside[1]));
    rest = rest.slice(beside[0].length);
  }
  // A bold lead may stop in the middle of a sentence: the headline runs to the end of it.
  if (lead && /^\s*[,:;(a-z`]|^\s+[a-z`—–]/.test(rest) && !/[.!?]$/.test(headline)) {
    const stop = sentenceEnd(rest);
    const tail = rest.slice(0, stop);
    if (plain(headline + tail).length < 190 && !/:$/.test(tail.trim())) {
      headline = `**${headline}**${tail}`;
      rest = rest.slice(stop);
    }
  }
  for (let inside = headline.match(REFERENCES); inside; inside = headline.match(REFERENCES)) {
    references.push(...referencesIn(inside[1]));
    headline = headline.replace(REFERENCES, '');
  }
  rest = rest
    .replace(/^\s*\.(?=\s|$)/, '')
    .trim()
    .replace(/^[,:;]\s*/, '')
    .replace(/^[a-z]/, (letter) => letter.toUpperCase());
  const closing = references.length === 0 ? rest.split('\n')[0].match(new RegExp(`${REFERENCES.source}\\.?$`)) : null;
  if (closing) {
    references.push(...referencesIn(closing[1]));
    rest = rest.replace(REFERENCES, '');
  }
  return {
    breaking: mark !== null,
    h: headline
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/([^.])\.(\*\*)?$/, '$1$2'),
    b: rest === '.' ? '' : rest,
    r: references,
  };
}

/** Links that are relative to the file they were written in. The synced docs' own are already absolute. */
function linker({ id, repo }: Source) {
  const root = `${repo}/blob/${id === 'crates' || id === 'opentide' ? 'development' : 'main'}/`;
  return (text: string) =>
    text.replace(/\]\((?!https?:|#|\/|mailto:)([^)\s]+)\)/g, (_, path: string) => `](${root}${path.replace(/^(\.\.?\/)+/, '')})`);
}

const CHANGELOG_POINTER = /^See the \[CHANGELOG\]\(([^)\s]+)\) for every change\.?$/i;
const lookup = (headline: string) =>
  plain(headline)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** The detail of each entry of opentide's full record, by version and headline. */
export function detailsOf(markdown: string, onOdd: (problem: string) => void = fail): Map<string, string> {
  const details = new Map<string, string>();
  for (const { v, lines } of versionsOf(unescapeMdx(markdown), FULL_RECORD, onOdd)) {
    for (const { part, lines: written } of sectionsOf(lines, false)) {
      if (!part || !isKind(part)) continue;
      for (const item of blocksOf(written).items) {
        const { h, b } = parseEntry(item);
        details.set(`${v} ${lookup(h)}`, b);
      }
    }
  }
  return details;
}

const unescapeMdx = (markdown: string) =>
  markdown
    .replaceAll('\r\n', '\n')
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>');

/** One project's releases, in the order its file has them. */
export function parseReleases(source: Source, markdown: string, fullRecord?: string, onOdd: (problem: string) => void = fail): Release[] {
  const details = fullRecord ? detailsOf(fullRecord, onOdd) : new Map<string, string>();
  const link = linker(source);
  return versionsOf(unescapeMdx(markdown), source.file, onOdd).map(({ v, d, lines }) => {
    const release: Release = { p: source.id, v, d, s: '', up: [], ch: [], l: [] };
    const written: Link[] = [];
    for (const section of sectionsOf(lines, source.id === 'opentide')) {
      const { part } = section;
      const { paragraphs, items } = blocksOf(section.lines);
      const g = section.group && !/^across crates$/i.test(section.group) ? link(section.group) : undefined;
      const text = paragraphs.filter((paragraph) => !CHANGELOG_POINTER.test(paragraph)).map(link);
      if (part === 'links') {
        for (const item of items) {
          const [, label, href] = link(item).match(/^\[([^\]]+)\]\(([^)\s]+)\)$/) ?? [];
          if (href && !/^changelog$/i.test(label)) written.push([label, href]);
        }
      } else if (part === 'intro') {
        release.s = text[0] ?? '';
      } else if (part === 'upgrade') {
        release.up.push(...[...text, ...items.map(link)].map((t) => ({ t, ...(g && { g }) })));
      } else if (part && part !== 'install') {
        if (text.length > 0) (release.x ??= {})[part] = text.join('\n\n');
        for (const item of items) {
          const entry = parseEntry(item);
          if (!entry.h) continue;
          const b = link(entry.b || details.get(`${v} ${lookup(entry.h)}`) || '');
          release.ch.push({
            k: entry.breaking ? 'breaking' : part,
            h: link(entry.h),
            ...(b && { b }),
            ...(entry.r.length > 0 && { r: entry.r }),
            ...(g && { g }),
          });
        }
      }
    }
    release.ch.sort((a, b) => KINDS.indexOf(a.k) - KINDS.indexOf(b.k));

    const published = compareVersions(v, source.first) >= 0;
    // The language server had a repository and versions of its own before opentide 1.0.0.
    const home = source.id === 'crates' && !published ? `${ORG}language-server` : source.repo;
    release.l =
      source.id === 'opentide' ? written : [...((published && source.links?.(v)) || []), ['GitHub Release', `${home}/releases/tag/v${v}`]];
    if (published) release.i = source.install(v);
    else release.tagged = 1;
    if (source.prerelease?.(v)) release.pre = 1;
    return release;
  });
}

/** Newest first. On one day: each project's newest, then each project's next. */
export function inOrder(releases: Release[]): Release[] {
  const order = SOURCES.map(({ id }) => id);
  const sameDay = new Map<string, number>();
  const rank = new Map<Release, number>();
  for (const release of releases) {
    const day = release.p + release.d;
    sameDay.set(day, (sameDay.get(day) ?? -1) + 1);
    rank.set(release, sameDay.get(day) ?? 0);
  }
  return [...releases].sort(
    (a, b) => b.d.localeCompare(a.d) || (rank.get(a) ?? 0) - (rank.get(b) ?? 0) || order.indexOf(a.p) - order.indexOf(b.p),
  );
}

let read: Promise<Changelog> | undefined;

/** Every release of every project. Read once per build. */
export function getChangelog(root = process.cwd()): Promise<Changelog> {
  read ??= (async () => {
    const [full, ...files] = await Promise.all(
      [FULL_RECORD, ...SOURCES.map(({ file }) => file)].map((file) => readFile(join(root, file), 'utf8')),
    );
    return {
      projects: SOURCES.map(({ id, name, short, what, repo, log }) => ({ id, name, short, what, repo, log })),
      artifacts: { since: '1.0.0', list: ARTIFACTS, crates: GENERATED_OPENTIDE_CRATES.map(({ name }) => name) },
      releases: inOrder(
        SOURCES.flatMap((source, at) => parseReleases(source, files[at], source.id === 'opentide' ? full : undefined, warn)),
      ),
    };
  })();
  return read;
}

const KIND_NAMES: Record<Kind, string> = {
  breaking: 'Breaking',
  added: 'Added',
  changed: 'Changed',
  deprecated: 'Deprecated',
  removed: 'Removed',
  fixed: 'Fixed',
  security: 'Security',
};

/** A release as Markdown, for the changelog an agent reads. */
export function releaseMarkdown(release: Release, project: string): string {
  const entry = ({ h, b, r }: Change) =>
    `- ${h.includes('**') ? h : `**${h}**`}${r ? ` (${r.map(([name, href]) => `[${name}](${href})`).join(', ')})` : ''}.${b ? ` ${b.replace(/\n/g, '\n  ')}` : ''}`;
  return [
    `## ${project} ${release.v} (${release.d})`,
    release.s,
    release.i && `\`\`\`bash\n${release.i}\n\`\`\``,
    release.up.length > 0 && `### Upgrade\n\n${release.up.map(({ t }, at) => `${at + 1}. ${t}`).join('\n')}`,
    ...KINDS.flatMap((kind) => {
      const changes = release.ch.filter(({ k }) => k === kind);
      return changes.length > 0
        ? [`### ${KIND_NAMES[kind]}\n\n${release.x?.[kind] ? `${release.x[kind]}\n\n` : ''}${changes.map(entry).join('\n')}`]
        : [];
    }),
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** The changelog for an agent: the newest release of each project whole, then every release in a line. */
export function changelogMarkdown({ projects, releases }: Changelog): string {
  const name = (id: ProjectId) => projects.find((project) => project.id === id)?.name ?? id;
  const newest = projects.flatMap(({ id }) => releases.find(({ p }) => p === id) ?? []);
  const line = (release: Release) => {
    const breaking = release.ch.filter(({ k }) => k === 'breaking').length;
    return `- ${name(release.p)} ${release.v}, ${release.d}${breaking ? `, ${breaking} breaking` : ''}${release.s ? `: ${plain(release.s)}` : ''}`;
  };
  return [
    ...newest.map((release) => releaseMarkdown(release, name(release.p))),
    `## Every release\n\nEvery change of each: ${projects.map(({ name: title, log }) => `[${title}](${log})`).join(', ')}.\n\n${releases.map(line).join('\n')}`,
  ].join('\n\n');
}

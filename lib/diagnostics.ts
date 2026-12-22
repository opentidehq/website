/**
 * opentide's diagnostic codes, read from the one page opentide generates for all of them
 * (`docs/cli/diagnostics.md`): an introduction, a table of every code, then a `## <code>` section
 * for each. The site gives each code a page of its own, so the code someone pastes finds its page,
 * and nobody loads seven hundred sections to read one.
 */
export type Diagnostic = {
  code: string;
  /** The section's first paragraph: what the code means, as Markdown. */
  meaning: string;
  /** The rest of the section, as Markdown, with its headings one level up. */
  body: string;
};

export type DiagnosticFamily = { name: string; diagnostics: Diagnostic[] };

/** The codes' page in the synced docs. A code's own page is one level below it. */
export const diagnosticsSlugs = ['cli', 'diagnostics'];
export const diagnosticsRoute = `/docs/${diagnosticsSlugs.join('/')}`;

/** A family smaller than this shares the "Other codes" list. */
const FAMILY_SIZE = 5;
const OTHER = 'Other codes';

/** Apply `change` to a Markdown text outside its code blocks and code spans. */
function outsideCode(text: string, change: (prose: string) => string): string {
  return text
    .split(/(^(?:`{3,}|~{3,})[\s\S]*?^(?:`{3,}|~{3,})\s*?$|(`+)[^`][\s\S]*?\2(?!`))/m)
    .map((part, index) => (index % 3 === 0 ? change(part) : index % 3 === 1 ? part : ''))
    .join('');
}

/** The sync writes a `<` that opens no tag as `&lt;`, for MDX. Markdown takes the character. */
const withoutMdxEscapes = (text: string) => outsideCode(text, (prose) => prose.replaceAll('&lt;', '<'));

/** The page's introduction and its codes. No codes when the page has no `## <code>` section. */
export function parseDiagnostics(source: string): { intro: string; diagnostics: Diagnostic[] } {
  const page = source.replace(/\r\n/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '');
  const lead: string[] = [];
  const sections: { code: string; lines: string[] }[] = [];
  let fence = '';
  for (const line of page.split('\n')) {
    const mark = line.match(/^(`{3,}|~{3,})/)?.[1] ?? '';
    const code = fence ? undefined : line.match(/^## ([a-z0-9_]+)$/)?.[1];
    if (code) sections.push({ code, lines: [] });
    else (sections.at(-1)?.lines ?? lead).push(line);
    if (!fence) fence = mark;
    else if (mark.startsWith(fence)) fence = '';
  }

  return {
    intro: withoutMdxEscapes(lead.join('\n').split(/^\|/m)[0].trim()),
    diagnostics: sections.map(({ code, lines }) => {
      const [meaning, ...rest] = withoutMdxEscapes(lines.join('\n').trim()).split(/\n{2,}/);
      return { code, meaning, body: outsideCode(rest.join('\n\n'), (prose) => prose.replace(/^##(#+ )/gm, '#$1')) };
    }),
  };
}

/**
 * The codes by what their names start with (`kql`, `microsoft_defender`), largest families as
 * upstream orders them, then every code whose family is too small to be one.
 */
export function diagnosticFamilies(diagnostics: Diagnostic[]): DiagnosticFamily[] {
  const byFirst = Map.groupBy(diagnostics, ({ code }) => code.split('_')[0]);
  const families: DiagnosticFamily[] = [];
  const other: Diagnostic[] = [];

  for (const members of byFirst.values()) {
    if (members.length < FAMILY_SIZE) other.push(...members);
    else families.push({ name: sharedName(members.map(({ code }) => code.split('_'))), diagnostics: members });
  }
  return other.length > 0 ? [...families, { name: OTHER, diagnostics: other }] : families;
}

/** The words every code of a family starts with, leaving each code at least one of its own. */
function sharedName(names: string[][]): string {
  const [first] = names;
  let length = 1;
  while (names.every((words) => words.length > length + 1 && words[length] === first[length])) length += 1;
  return first.slice(0, length).join('_');
}

/** The code of `/docs/cli/diagnostics/#<code>`, the address opentide prints. */
export const diagnosticUrl = (code: string) => `${diagnosticsRoute}/${code}/`;

/** `/docs/cli/diagnostics/#kql_syntax` and, on the codes' own page, `#kql_syntax`, as the code's page. */
export function diagnosticHref(href: string, codes: ReadonlySet<string>): string {
  const code = href.match(/^(?:\/docs\/cli\/diagnostics\/?)?#([a-z0-9_]+)$/)?.[1];
  return code && codes.has(code) ? diagnosticUrl(code) : href;
}

/** A meaning as plain text, for a page's description and for search. */
export const plainMeaning = (meaning: string) =>
  outsideCode(meaning, (prose) => prose.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\\([^\w\s])/g, '$1'))
    .replace(/`+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

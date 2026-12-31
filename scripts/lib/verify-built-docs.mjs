/**
 * Assert the static export compiled synced docs as MDX (JSX components, not escaped tags).
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const ESCAPED_MDX_TAGS = [
  '&lt;Tabs',
  '&lt;Tab',
  '&lt;Callout',
  '&lt;Cards',
  '&lt;Card',
  '&lt;Steps',
  '&lt;Step',
];

export function readHtml(outDir, relPath) {
  const p = join(outDir, relPath);
  if (!existsSync(p)) {
    throw new Error(`Missing built page ${relPath}`);
  }
  return readFileSync(p, 'utf8');
}

export function assertNoEscapedMdx(html, label) {
  const hits = ESCAPED_MDX_TAGS.filter((needle) => html.includes(needle));
  if (hits.length) {
    throw new Error(`${label} contains escaped MDX tags (${hits.join(', ')}). Synced docs must be .mdx.`);
  }
}

export function assertTabsRendered(html, label, labels) {
  for (const tab of labels) {
    if (!html.includes(tab)) {
      throw new Error(`${label} is missing tab label ${JSON.stringify(tab)}`);
    }
  }
  const hasTablist =
    html.includes('role="tablist"') ||
    html.includes("role='tablist'") ||
    html.includes('role="tab"') ||
    html.includes("role='tab'") ||
    html.includes('data-orientation') ||
    /class="[^"]*tablist/i.test(html);
  if (!hasTablist) {
    throw new Error(`${label} has tab labels but no tablist markup — Tabs did not render as a component`);
  }
}

export function verifyBuiltDocs(outDir) {
  const installation = readHtml(outDir, 'docs/usage/installation/index.html');
  assertNoEscapedMdx(installation, '/docs/usage/installation');
  assertTabsRendered(installation, '/docs/usage/installation', ['uv']);

  // Notes and cards come and go from a page as its text changes, so any page of the guides will do.
  const guides = readdirSync(join(outDir, 'docs/usage'), { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('index.html'))
    .map((file) => [`/docs/usage/${file}`, readHtml(outDir, `docs/usage/${file}`)]);
  for (const [label, html] of guides) assertNoEscapedMdx(html, label);
  if (!guides.some(([, html]) => /<aside[^>]*class="note/.test(html))) {
    throw new Error('/docs/usage has no page with a rendered Callout');
  }

  if (!guides.some(([, html]) => /class="card"/.test(html))) {
    throw new Error('/docs/usage has no page with a rendered Card');
  }

  const quickstart = readHtml(outDir, 'docs/usage/quickstart/index.html');
  assertNoEscapedMdx(quickstart, '/docs/usage/quickstart');
  if (!/class="steps"/.test(quickstart)) {
    throw new Error('/docs/usage/quickstart did not render the Steps component');
  }

  const formatPath = join(outDir, 'docs/specifications/specs/vocabularies/format/index.html');
  if (existsSync(formatPath)) {
    const format = readHtml(outDir, 'docs/specifications/specs/vocabularies/format/index.html');
    if (format.includes('https://github.com/opentidehq/specifications/blob/main/rfcs/')) {
      throw new Error('/docs/specifications/specs/vocabularies/format still links RFCs to GitHub');
    }
    if (format.includes('/docs/specifications/rfcs/')) {
      const rfcIndexPath = join(outDir, 'docs/specifications/rfcs/index.html');
      if (!existsSync(rfcIndexPath)) {
        throw new Error('format spec links to RFCs but /docs/specifications/rfcs/ was not built');
      }
      const rfcIndex = readHtml(outDir, 'docs/specifications/rfcs/index.html');
      if (!rfcIndex.includes('data-rfc-index')) {
        throw new Error('/docs/specifications/rfcs did not render the RFC index');
      }
      if (!rfcIndex.includes('data-rfc-status')) {
        throw new Error('/docs/specifications/rfcs did not render RFC status');
      }
    }
  }

  return {
    installation,
    quickstart,
  };
}

/** The page of all the codes stays a list, and the links on it lead to a page for each. */
export function verifyDiagnostics(outDir) {
  const list = readHtml(outDir, 'docs/cli/diagnostics/index.html');
  const codes = new Set([...list.matchAll(/href="\/docs\/cli\/diagnostics\/([a-z0-9_]+)\/"/g)].map((match) => match[1]));
  if (codes.size === 0) throw new Error('/docs/cli/diagnostics lists no code');
  for (const code of codes) {
    if (!existsSync(join(outDir, 'docs/cli/diagnostics', code, 'index.html'))) throw new Error(`/docs/cli/diagnostics/${code}/ was not built`);
  }
}

/** What a reader loads at the first key of a search. It was 75 MB as an exported index. */
export const SEARCH_BYTES = 12_000_000;

export function verifySearch(outDir) {
  const text = readHtml(outDir, 'api/search');
  const pages = JSON.parse(text);
  if (!pages.some((page) => page.url === '/docs/cli/validate' && page.sections.length > 1)) throw new Error('/api/search is missing the text of /docs/cli/validate');
  if (text.length > SEARCH_BYTES) throw new Error(`/api/search is ${text.length} bytes, over ${SEARCH_BYTES}`);
}

/** The proofs lead to their contracts. `pnpm check:upstream` builds without their data, and a deploy stops in `pnpm fetch:proofs` without it. */
export function verifyProofs(outDir) {
  if (!existsSync(join(outDir, 'proofs-data/index.json'))) return;
  const pages = new Set([...readHtml(outDir, 'proofs/list/index.html').matchAll(/href="(\/proofs\/[^"#]+\/)[#"]/g)].map((match) => match[1]));
  if (pages.size < 100) throw new Error(`/proofs/list links only ${pages.size} pages`);
  for (const page of pages) if (!existsSync(join(outDir, page, 'index.html'))) throw new Error(`${page} was not built`);
  // The overview links the schemas when the data has them.
  for (const [, page] of readHtml(outDir, 'proofs/index.html').matchAll(/href="(\/proofs\/[^"#]*\/)[#"]/g))
    if (!existsSync(join(outDir, page, 'index.html'))) throw new Error(`${page} was not built`);
  if (!readHtml(outDir, 'proofs/contracts/index.html').includes('class="crate"')) throw new Error('/proofs/contracts lists no part of opentide');
}

/**
 * Assert the static export compiled synced docs as MDX (JSX components, not escaped tags).
 */
import { existsSync, readFileSync } from 'node:fs';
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
  if (!installation.includes('One install gets the CLI')) {
    throw new Error('/docs/usage/installation dropped the Callout body');
  }
  if (!installation.includes('--callout-color') && !installation.toLowerCase().includes('callout')) {
    throw new Error('/docs/usage/installation did not render a Callout component');
  }
  assertTabsRendered(installation, '/docs/usage/installation', ['venv + pip', 'uv']);

  const usageIndex = readHtml(outDir, 'docs/usage/index.html');
  assertNoEscapedMdx(usageIndex, '/docs/usage');
  if (!usageIndex.includes('How opentide works')) {
    throw new Error('/docs/usage dropped the Cards content');
  }
  if (!usageIndex.includes('data-card="true"')) {
    throw new Error('/docs/usage did not render Card components');
  }

  const quickstart = readHtml(outDir, 'docs/usage/quickstart/index.html');
  assertNoEscapedMdx(quickstart, '/docs/usage/quickstart');
  if (!quickstart.includes('Install and point at your repo')) {
    throw new Error('/docs/usage/quickstart dropped the Steps content');
  }
  if (!quickstart.includes('fd-steps')) {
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
    usageIndex,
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

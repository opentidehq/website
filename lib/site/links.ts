import { LIBRARY_EXPLORER_URL } from '../shared.ts';

export type SiteLink = { label: string; href: string };

/** The tabs of the header. The Library follows them, because it opens in a new window. */
export const siteTabs: readonly SiteLink[] = [
  { label: 'Docs', href: '/docs/' },
  { label: 'Specifications', href: '/docs/specifications/' },
  { label: 'Proofs', href: '/proofs/' },
  { label: 'Blog', href: '/blog/' },
  { label: 'Changelog', href: '/changelog/' },
  { label: 'Presentations', href: '/presentations/' },
];

export const library = {
  label: 'Library',
  href: LIBRARY_EXPLORER_URL,
  title: 'Detections to borrow from',
  text: 'Threats, objectives and rules we have open sourced, written in opentide.',
};

/** Where the VS Code extension installs from. The two stores hold the same build under different ids. */
export const extension = {
  marketplace: 'https://marketplace.visualstudio.com/items?itemName=opentide.opentide-vscode',
  openVsx: 'https://open-vsx.org/extension/opentidehq/opentide',
  vsix: 'https://github.com/opentidehq/vscode-extension/releases/latest',
};
export const editorInstall = 'code --install-extension opentide.opentide-vscode';

const under = (pathname: string, href: string) => `${pathname.replace(/\/+$/, '')}/`.startsWith(href);

/** The tab a page belongs to: the longest one, because the specifications live under `/docs/`. */
export function currentTab(pathname: string): string | undefined {
  return siteTabs
    .filter(({ href }) => under(pathname, href))
    .sort((a, b) => b.href.length - a.href.length)
    .at(0)?.href;
}

export const footerColumns: readonly { title: string; links: readonly SiteLink[] }[] = [
  {
    title: 'Start',
    links: [
      { label: 'Quickstart', href: '/docs/usage/quickstart/' },
      { label: 'VS Code extension', href: '/#editors' },
      { label: 'Tutorial', href: '/docs/usage/tutorial/' },
      { label: 'Why opentide', href: '/docs/usage/why-opentide/' },
      { label: 'Presentations', href: '/presentations/' },
    ],
  },
  {
    title: 'Reference',
    links: [
      { label: 'Commands', href: '/docs/cli/' },
      { label: 'Error codes', href: '/docs/cli/diagnostics/' },
      { label: 'MCP tools', href: '/docs/mcp/tools/' },
      { label: 'Proofs', href: '/proofs/' },
    ],
  },
  {
    title: 'Open source',
    links: [
      { label: 'GitHub', href: 'https://github.com/opentidehq/opentide' },
      { label: 'Specifications', href: '/docs/specifications/' },
      { label: 'Changelog', href: '/changelog/' },
      { label: 'Blog', href: '/blog/' },
      { label: 'Library', href: LIBRARY_EXPLORER_URL },
    ],
  },
  {
    title: 'For agents',
    links: [
      { label: 'agents.md', href: '/agents.md' },
      { label: 'llms.txt', href: '/llms.txt' },
      { label: 'MCP server', href: '/docs/mcp/installation/' },
    ],
  },
];

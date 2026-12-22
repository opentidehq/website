/**
 * The address of a page's Markdown: `/docs/cli/validate/` is `/docs/cli/validate.md`, and the home
 * page is `/agents.md`. `scripts/markdown-addresses.mjs` writes those files after the export, so
 * `next dev`, which exports nothing, reads the routes they are copied from.
 */
export function markdownAddress(pathname: string, exported = process.env.NODE_ENV === 'production'): string {
  const path = pathname.replace(/^\/+|\/+$/g, '');
  if (path === '') return '/agents.md';
  return exported ? `/${path}.md` : `/llms.mdx/${path}/content.md`;
}

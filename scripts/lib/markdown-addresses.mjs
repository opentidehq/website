/**
 * `/docs/cli/validate/` as Markdown is `/docs/cli/validate.md`, and so for every page.
 *
 * GitHub Pages serves files and negotiates nothing, so the Markdown needs a file of its own, and
 * Next cannot write it: a route handler may not share a segment with the pages' optional
 * catch-all. The export has each page's text at `/llms.mdx/<page>/content.md`; this copies it to
 * the address people and agents use. The old files stay, for whoever linked them.
 */
import { copyFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

/** The pages under `directory`: where a file called `name` is. */
const pagesWith = (directory, name) =>
  readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name === name)
    .map((entry) => relative(directory, entry.parentPath));

export function addMarkdownAddresses(outDir) {
  const from = join(outDir, 'llms.mdx');
  if (!existsSync(from)) throw new Error('out/llms.mdx is missing: run `next build` first');

  const pages = pagesWith(from, 'content.md');
  for (const page of pages) {
    if (!existsSync(join(outDir, page, 'index.html'))) throw new Error(`/${page}/ has Markdown but no page`);
    copyFileSync(join(from, page, 'content.md'), join(outDir, `${page}.md`));
  }

  // The home page's is /agents.md. A page that only leads to another has none.
  const bare = pagesWith(outDir, 'index.html').filter(
    (page) =>
      page !== '' &&
      !/^(404|_not-found)$/.test(page) &&
      !existsSync(join(outDir, `${page}.md`)) &&
      !readFileSync(join(outDir, page, 'index.html'), 'utf8').includes('http-equiv="refresh"'),
  );
  if (bare.length > 0) throw new Error(`no Markdown for ${bare.map((page) => `/${page}/`).join(', ')}`);
  if (!existsSync(join(outDir, 'agents.md'))) throw new Error('no Markdown for the home page: /agents.md');

  return pages.length;
}

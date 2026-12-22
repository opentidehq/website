/**
 * `/docs/cli/validate/` as Markdown is `/docs/cli/validate.md`.
 *
 * GitHub Pages serves files and negotiates nothing, so the Markdown needs a file of its own, and
 * Next cannot write it: a route handler may not share a segment with the pages' optional
 * catch-all. The export has each page's text at `/llms.mdx/docs/<page>/content.md`; this copies it
 * to the address people and agents use. The old files stay, for whoever linked them.
 */
import { copyFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

export function addMarkdownAddresses(outDir) {
  const from = join(outDir, 'llms.mdx', 'docs');
  if (!existsSync(from)) throw new Error('out/llms.mdx/docs is missing: run `next build` first');

  const pages = readdirSync(from, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name === 'content.md')
    .map((entry) => relative(from, entry.parentPath))
    .filter((page) => page !== '');

  for (const page of pages) {
    const directory = join(outDir, 'docs', page);
    if (!existsSync(join(directory, 'index.html'))) throw new Error(`/docs/${page}/ has Markdown but no page`);
    copyFileSync(join(from, page, 'content.md'), join(dirname(directory), `${directory.split(/[\\/]/).at(-1)}.md`));
  }

  const bare = readdirSync(join(outDir, 'docs'), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name === 'index.html')
    .map((entry) => relative(join(outDir, 'docs'), entry.parentPath))
    .filter((page) => page !== '' && !existsSync(join(outDir, 'docs', `${page}.md`)));
  if (bare.length > 0) throw new Error(`no Markdown for ${bare.map((page) => `/docs/${page}/`).join(', ')}`);

  return pages.length;
}

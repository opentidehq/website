import { docs, blogPosts } from 'collections/server';
import { loader } from 'fumadocs-core/source';
import { lucideIconsPlugin } from 'fumadocs-core/source/plugins/lucide-icons';
import { rfcSidebarPlugin } from '@/lib/rfc-sidebar';
import { toFumadocsSource } from 'fumadocs-mdx/runtime/server';
import { cleanMarkdown } from './docs-markdown';
import { blogImageRoute, docsContentRoute, docsImageRoute, docsRoute, siteUrl } from './shared';

export const source = loader({
  baseUrl: docsRoute,
  source: docs.toFumadocsSource(),
  plugins: [lucideIconsPlugin(), rfcSidebarPlugin()],
  // `!releases` in the usage meta keeps the synced notes file out of the sidebar.
  // Fallback would otherwise surface that orphan page beside the product /releases page.
  pageTree: {
    generateFallback: false,
  },
});

export const blog = loader({
  baseUrl: '/blog',
  source: toFumadocsSource(blogPosts, []),
});

export function getPageImage(page: (typeof source)['$inferPage']) {
  const segments = [...page.slugs, 'image.png'];

  return {
    segments,
    url: `${docsImageRoute}/${segments.join('/')}`,
  };
}

export function getBlogImage(page: (typeof blog)['$inferPage']) {
  const segments = [...page.slugs, 'image.png'];

  return {
    segments,
    url: `${blogImageRoute}/${segments.join('/')}`,
  };
}

/** The route Next writes a page's Markdown to. Readers get `getPageMarkdownAddress`. */
export function getPageMarkdownUrl(page: (typeof source)['$inferPage']) {
  const segments = [...page.slugs, 'content.md'];

  return {
    segments,
    url: `${docsContentRoute}/${segments.join('/')}`,
  };
}

/**
 * A page's Markdown address: its own, with `.md`. `scripts/markdown-addresses.mjs` puts the files
 * there after the export, because a route cannot share a segment with the pages' catch-all. So
 * `next dev`, which exports nothing, links the route itself.
 */
export function getPageMarkdownAddress(page: (typeof source)['$inferPage']) {
  return process.env.NODE_ENV === 'production' ? `${docsRoute}/${page.slugs.join('/')}.md` : getPageMarkdownUrl(page).url;
}

export async function getLLMText(page: (typeof source)['$inferPage']) {
  const processed = await page.data.getText('processed');
  const { title, description } = page.data;

  return [`# ${title}`, description && `> ${description}`, `Page: ${siteUrl}${page.url.replace(/\/?$/, '/')}`, cleanMarkdown(processed, siteUrl)]
    .filter(Boolean)
    .join('\n\n');
}

export function getBlogPosts() {
  return blog.getPages().sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

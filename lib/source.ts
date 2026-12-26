import { docs, blogPosts } from 'collections/server';
import { llms, loader } from 'fumadocs-core/source';
import { toFumadocsSource } from 'fumadocs-mdx/runtime/server';
import { codeUrl, diagnosticHref, parseDiagnostics, parseLints, plainMeaning, referenceNames, referenceRoute, referenceSlugs, type CodeUrls, type Diagnostic, type ReferenceName } from './diagnostics';
import { cleanMarkdown } from './docs-markdown';
import { blogImageRoute, docsContentRoute, docsImageRoute, docsRoute, siteUrl } from './shared';

export const source = loader({
  baseUrl: docsRoute,
  source: docs.toFumadocsSource(),
  // `!releases` in the usage meta keeps the synced notes file out of the sidebar.
  // Fallback would otherwise surface that orphan page beside the changelog.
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

/** The diagnostic codes and the lints, each with the text above them, from the page that holds them all. */
async function readReferences() {
  const text = async (name: ReferenceName) => (await source.getPage(referenceSlugs(name))?.data.getText('raw')) ?? '';
  const lintRules = parseLints(await text('lint-rules'));
  // Until opentide has a page of its lints, they are codes of the diagnostics page.
  return { diagnostics: parseDiagnostics(await text('diagnostics')), 'lint-rules': { intro: lintRules.intro, diagnostics: lintRules.lints } };
}
let references: ReturnType<typeof readReferences> | undefined;
export const getReferences = () => (references ??= readReferences());

/** Every code of both pages, and where its page is. */
export async function getCodeUrls(): Promise<CodeUrls> {
  const all = await getReferences();
  return new Map(referenceNames.flatMap((name) => all[name].diagnostics.map(({ code }) => [code, codeUrl(name, code)] as const)));
}

/** Which page of codes this is, if it is one. */
export const referenceOf = (page: (typeof source)['$inferPage']) => referenceNames.find((name) => page.slugs.join('/') === referenceSlugs(name).join('/'));

/** A code's Markdown, at its page's address with `.md` once exported (see `getPageMarkdownAddress`). */
export const getDiagnosticMarkdownAddress = (name: ReferenceName, code: string) =>
  process.env.NODE_ENV === 'production' ? `${referenceRoute(name)}/${code}.md` : `${docsContentRoute}/${referenceSlugs(name).join('/')}/${code}/content.md`;

const llmText = (title: string, description: string | undefined, url: string, text: string) =>
  [`# ${title}`, description && `> ${description}`, `Page: ${siteUrl}${url.replace(/\/?$/, '/')}`, text].filter(Boolean).join('\n\n');

/** Markdown with each link to a code going to the code's own page. */
async function linkDiagnostics(text: string) {
  const urls = await getCodeUrls();
  return text.replace(/\]\(([^()\s]*#[a-z0-9_]+)\)/g, (_, href: string) => `](${diagnosticHref(href, urls)})`);
}

export async function getDiagnosticText(name: ReferenceName, { code, meaning, body }: Diagnostic) {
  return llmText(code, plainMeaning(meaning), codeUrl(name, code), cleanMarkdown(await linkDiagnostics(body), siteUrl));
}

async function getReferenceList(name: ReferenceName) {
  const { intro, diagnostics } = (await getReferences())[name];
  return `${intro}\n\n${diagnostics.map(({ code, meaning }) => `- [\`${code}\`](${codeUrl(name, code)}): ${meaning}`).join('\n')}`;
}

export async function getLLMText(page: (typeof source)['$inferPage']) {
  const { title, description } = page.data;
  const reference = referenceOf(page);
  const text = reference ? await getReferenceList(reference) : await page.data.getText('processed');

  return llmText(title, description, page.url, cleanMarkdown(await linkDiagnostics(text), siteUrl));
}

/** `/docs/` as Markdown: every page, by its place in the docs. */
export const getDocsIndexText = () => cleanMarkdown(llms(source).index().replace(/^# .*\n+/, ''), siteUrl);

export const getBlogText = async (post: (typeof blog)['$inferPage']) =>
  llmText(post.data.title, post.data.description, post.url, cleanMarkdown(await post.data.getText('processed'), siteUrl));

export const getBlogIndexText = () =>
  llmText('Blog', undefined, '/blog', getBlogPosts().map(({ url, data }) => `- [${data.title}](${siteUrl}${url}.md): ${data.description}`).join('\n'));

export function getBlogPosts() {
  return blog.getPages().sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

/** What a docs page says about itself to a browser, a search engine and a chat. */
export function docMetadata(page: (typeof source)['$inferPage']) {
  const images = getPageImage(page).url;
  return {
    title: page.data.title,
    description: page.data.description,
    alternates: { types: { 'text/markdown': getPageMarkdownAddress(page) } },
    openGraph: { images },
    twitter: { images },
  };
}

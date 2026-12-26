import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DiagnosticIndex } from '@/components/docs/diagnostic-index';
import { DiagnosticMarkdown } from '@/components/docs/diagnostic-markdown';
import { LintIndex } from '@/components/docs/lint-index';
import { DocPage } from '@/components/docs/doc-page';
import { MovedAnchors } from '@/components/docs/moved-anchors';
import { pageComponents } from '@/components/docs/page-components';
import { Moved, movedMetadata } from '@/components/site/moved';
import { diagnosticFamilies, plainMeaning } from '@/lib/diagnostics';
import { getGithubUrl } from '@/lib/docs-github-url';
import { docsNav, neighbours, tabOf, trailOf } from '@/lib/docs-nav';
import { docMetadata, getCodeUrls, getReferences, referenceOf, source } from '@/lib/source';

type Props = { params: Promise<{ slug: string[] }> };

/** The synced release notes are the changelog's. */
const isReleases = (slug: string[]) => slug.join('/') === 'usage/releases';

export const dynamicParams = false;

export default async function Page({ params }: Props) {
  const { slug } = await params;
  if (isReleases(slug)) return <Moved to="/changelog/" name="in the changelog" />;
  const page = source.getPage(slug);
  if (!page) notFound();

  const urls = await getCodeUrls();
  const reference = referenceOf(page);
  const references = await getReferences();
  // Each code has a page of its own, so the codes' page is the way to them and not all their text.
  const families =
    reference === 'diagnostics'
      ? diagnosticFamilies(references.diagnostics.diagnostics).map(({ name, diagnostics: members }) => ({
          name,
          id: `family-${name.replace(/\W+/g, '-').toLowerCase()}`,
          entries: members.map(({ code, meaning }) => ({ code, text: plainMeaning(meaning) })),
        }))
      : [];
  const lints =
    reference === 'lint-rules'
      ? references['lint-rules'].diagnostics.map(({ code, meaning, group, level, platforms }) => ({ code, text: plainMeaning(meaning), group, level, platforms }))
      : [];
  const listed = families.length > 0 || lints.length > 0;
  const Body = page.data.body;
  const tab = tabOf(docsNav(source.getPageTree()), page.url);

  return (
    <DocPage
      title={page.data.title}
      over={trailOf(tab, page.url).join(' / ')}
      description={page.data.description}
      url={page.url}
      edit={getGithubUrl(slug, page.path)}
      toc={listed ? families.map(({ name, id }) => ({ title: name, url: `#${id}`, depth: 2 })) : page.data.toc}
      {...neighbours(tab, page.url)}
    >
      {page.data.moved && <MovedAnchors to={page.data.moved} />}
      {listed && reference ? (
        <>
          <DiagnosticMarkdown urls={urls}>{references[reference].intro}</DiagnosticMarkdown>
          {lints.length > 0 ? <LintIndex lints={lints} /> : <DiagnosticIndex families={families} moved={references['lint-rules'].diagnostics.map(({ code }) => code)} />}
        </>
      ) : (
        <Body components={pageComponents(page, urls)} />
      )}
    </DocPage>
  );
}

export function generateStaticParams() {
  return source
    .getPages()
    .filter(({ slugs }) => slugs.length > 0 && slugs[0] !== 'specifications')
    .map(({ slugs }) => ({ slug: slugs }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (isReleases(slug)) return movedMetadata('/changelog/', 'Changelog');
  const page = source.getPage(slug);
  if (!page) notFound();
  return docMetadata(page);
}

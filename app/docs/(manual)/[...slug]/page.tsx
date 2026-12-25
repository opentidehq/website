import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DiagnosticIndex } from '@/components/docs/diagnostic-index';
import { DiagnosticMarkdown } from '@/components/docs/diagnostic-markdown';
import { DocPage } from '@/components/docs/doc-page';
import { MovedAnchors } from '@/components/docs/moved-anchors';
import { pageComponents } from '@/components/docs/page-components';
import { Moved, movedMetadata } from '@/components/site/moved';
import { diagnosticFamilies, plainMeaning } from '@/lib/diagnostics';
import { getGithubUrl } from '@/lib/docs-github-url';
import { docsNav, neighbours, tabOf, trailOf } from '@/lib/docs-nav';
import { docMetadata, getDiagnostics, isDiagnosticsPage, source } from '@/lib/source';

type Props = { params: Promise<{ slug: string[] }> };

/** The synced release notes are the changelog's. */
const isReleases = (slug: string[]) => slug.join('/') === 'usage/releases';

export const dynamicParams = false;

export default async function Page({ params }: Props) {
  const { slug } = await params;
  if (isReleases(slug)) return <Moved to="/changelog/" name="in the changelog" />;
  const page = source.getPage(slug);
  if (!page) notFound();

  const { intro, diagnostics } = await getDiagnostics();
  const codes = new Set(diagnostics.map(({ code }) => code));
  // Each code has a page of its own, so the codes' page is the way to them and not all their text.
  const families = isDiagnosticsPage(page)
    ? diagnosticFamilies(diagnostics).map(({ name, diagnostics: members }) => ({
        name,
        id: `family-${name.replace(/\W+/g, '-').toLowerCase()}`,
        entries: members.map(({ code, meaning }) => ({ code, text: plainMeaning(meaning) })),
      }))
    : [];
  const Body = page.data.body;
  const tab = tabOf(docsNav(source.getPageTree()), page.url);

  return (
    <DocPage
      title={page.data.title}
      over={trailOf(tab, page.url).join(' / ')}
      description={page.data.description}
      url={page.url}
      edit={getGithubUrl(slug, page.path)}
      toc={families.length > 0 ? families.map(({ name, id }) => ({ title: name, url: `#${id}`, depth: 2 })) : page.data.toc}
      {...neighbours(tab, page.url)}
    >
      {page.data.moved && <MovedAnchors to={page.data.moved} />}
      {families.length > 0 ? (
        <>
          <DiagnosticMarkdown codes={codes}>{intro}</DiagnosticMarkdown>
          <DiagnosticIndex families={families} />
        </>
      ) : (
        <Body components={pageComponents(page, codes)} />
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

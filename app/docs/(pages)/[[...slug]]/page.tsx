import { diagnosticFamilies, plainMeaning } from '@/lib/diagnostics';
import { getDiagnostics, getPageImage, getPageMarkdownAddress, isDiagnosticsPage, source } from '@/lib/source';
import { DiagnosticIndex } from '@/components/docs/diagnostic-index';
import { diagnosticLink, DiagnosticMarkdown } from '@/components/docs/diagnostic-markdown';
import { DocsReleasesRedirect } from '@/components/docs/docs-releases-redirect';
import { DocsUsageRedirect } from '@/components/docs/docs-usage-redirect';
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/docs/page';
import { notFound } from 'next/navigation';
import { getMDXComponents } from '@/components/mdx';
import type { Metadata } from 'next';
import { createRelativeLink } from 'fumadocs-ui/mdx';
import { getGithubUrl } from '@/lib/docs-github-url';

export default async function Page(props: PageProps<'/docs/[[...slug]]'>) {
  const params = await props.params;
  if (!params.slug?.length) {
    return <DocsUsageRedirect />;
  }
  if (params.slug.join('/') === 'usage/releases') {
    return <DocsReleasesRedirect />;
  }
  const page = source.getPage(params.slug);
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
  const MDX = page.data.body;
  const markdownUrl = getPageMarkdownAddress(page);
  const githubUrl = getGithubUrl(params.slug, page.path);

  return (
    <DocsPage
      toc={families.length > 0 ? families.map(({ name, id }) => ({ title: name, url: `#${id}`, depth: 2 })) : page.data.toc}
      full={page.data.full}
    >
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription className="mb-0">{page.data.description}</DocsDescription>
      <div className="flex flex-row gap-2 items-center border-b pb-6">
        <MarkdownCopyButton markdownUrl={markdownUrl} />
        <ViewOptionsPopover markdownUrl={markdownUrl} githubUrl={githubUrl} />
      </div>
      <DocsBody>
        {families.length > 0 ? (
          <>
            <DiagnosticMarkdown codes={codes}>{intro}</DiagnosticMarkdown>
            <DiagnosticIndex families={families} />
          </>
        ) : (
          <MDX
            components={getMDXComponents({
              a: createRelativeLink(source, page, diagnosticLink(codes)),
            })}
          />
        )}
      </DocsBody>
    </DocsPage>
  );
}

export async function generateStaticParams() {
  return [{ slug: [] }, ...source.generateParams()];
}

export async function generateMetadata(
  props: PageProps<'/docs/[[...slug]]'>,
): Promise<Metadata> {
  const params = await props.params;
  if (params.slug?.join('/') === 'usage/releases') {
    return {
      title: 'Releases',
      description: 'What shipped in the opentide engine.',
      alternates: { canonical: '/releases/' },
    };
  }
  const page = source.getPage(params.slug);
  if (!page) notFound();

  return {
    title: page.data.title,
    description: page.data.description,
    alternates: { types: { 'text/markdown': getPageMarkdownAddress(page) } },
    openGraph: {
      images: getPageImage(page).url,
    },
    twitter: {
      images: getPageImage(page).url,
    },
  };
}

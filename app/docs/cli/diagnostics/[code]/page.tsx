import { DiagnosticMarkdown } from '@/components/docs/diagnostic-markdown';
import { diagnosticFamilies, diagnosticsSlugs, diagnosticUrl, plainMeaning } from '@/lib/diagnostics';
import { getGithubUrl } from '@/lib/docs-github-url';
import { getDiagnosticMarkdownAddress, getDiagnostics, getPageImage, source } from '@/lib/source';
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/docs/page';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Fragment } from 'react';

export const dynamicParams = false;

export async function generateStaticParams() {
  const { diagnostics } = await getDiagnostics();
  return diagnostics.map(({ code }) => ({ code }));
}

async function find(code: string) {
  const { diagnostics } = await getDiagnostics();
  const diagnostic = diagnostics.find((candidate) => candidate.code === code);
  const page = source.getPage(diagnosticsSlugs);
  if (!diagnostic || !page) notFound();
  return { diagnostic, diagnostics, page };
}

/** A code too long for a phone breaks after an underscore. */
const breakable = (code: string) =>
  code.split('_').map((word, index) => (
    <Fragment key={index}>
      {index > 0 && <>_<wbr /></>}
      {word}
    </Fragment>
  ));

export default async function Page({ params }: PageProps<'/docs/cli/diagnostics/[code]'>) {
  const { code } = await params;
  const { diagnostic, diagnostics, page } = await find(code);
  const codes = new Set(diagnostics.map((candidate) => candidate.code));
  const family = diagnosticFamilies(diagnostics).find((candidate) => candidate.diagnostics.includes(diagnostic))?.diagnostics ?? [];
  const at = family.indexOf(diagnostic);
  const neighbour = (index: number) => family[index] && { name: family[index].code, url: diagnosticUrl(family[index].code) };
  const markdownUrl = getDiagnosticMarkdownAddress(code);

  return (
    <DocsPage tableOfContent={{ enabled: false }} footer={{ items: { previous: neighbour(at - 1), next: neighbour(at + 1) } }}>
      <DocsTitle className="font-mono tracking-tight [overflow-wrap:anywhere]">{breakable(code)}</DocsTitle>
      <DocsDescription className="mb-0">
        <DiagnosticMarkdown codes={codes} inline>
          {diagnostic.meaning}
        </DiagnosticMarkdown>
      </DocsDescription>
      <div className="flex flex-row gap-2 items-center border-b pb-6">
        <MarkdownCopyButton markdownUrl={markdownUrl} />
        <ViewOptionsPopover markdownUrl={markdownUrl} githubUrl={getGithubUrl(page.slugs, page.path)} />
      </div>
      <DocsBody>
        <DiagnosticMarkdown codes={codes}>
          {`${diagnostic.body}\n\n---\n\nIn a terminal, \`opentide explain ${code}\` prints this page.`}
        </DiagnosticMarkdown>
      </DocsBody>
    </DocsPage>
  );
}

export async function generateMetadata({ params }: PageProps<'/docs/cli/diagnostics/[code]'>): Promise<Metadata> {
  const { code } = await params;
  const { diagnostic, page } = await find(code);
  const images = getPageImage(page).url;

  return {
    title: code,
    description: plainMeaning(diagnostic.meaning),
    alternates: { types: { 'text/markdown': getDiagnosticMarkdownAddress(code) } },
    openGraph: { images },
    twitter: { images },
  };
}

import { DiagnosticMarkdown } from '@/components/docs/diagnostic-markdown';
import { DocPage } from '@/components/docs/doc-page';
import { Moved, movedMetadata } from '@/components/site/moved';
import { codeUrl, diagnosticFamilies, plainMeaning, referenceNames, referenceSlugs, type Diagnostic, type ReferenceName } from '@/lib/diagnostics';
import { getGithubUrl, getLintGithubUrl } from '@/lib/docs-github-url';
import { getCodeUrls, getDiagnosticMarkdownAddress, getPageImage, getReferences, source } from '@/lib/source';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Fragment } from 'react';

type Props = { params: Promise<{ reference: string; code: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  const references = await getReferences();
  return [
    ...referenceNames.flatMap((reference) => references[reference].diagnostics.map(({ code }) => ({ reference, code }))),
    // A lint had its page among the diagnostic codes, and people have linked it.
    ...references['lint-rules'].diagnostics.map(({ code }) => ({ reference: 'diagnostics', code })),
  ];
}

type Found =
  | { code: string; movedTo: string }
  | { name: ReferenceName; code: string; diagnostic: Diagnostic; diagnostics: Diagnostic[]; page: NonNullable<ReturnType<typeof source.getPage>> };

async function find(params: Props['params']): Promise<Found> {
  const { reference, code } = await params;
  const name = referenceNames.find((candidate) => candidate === reference);
  if (!name) notFound();
  const references = await getReferences();
  const { diagnostics } = references[name];
  const diagnostic = diagnostics.find((candidate) => candidate.code === code);
  if (!diagnostic && references['lint-rules'].diagnostics.some((lint) => lint.code === code)) return { code, movedTo: codeUrl('lint-rules', code) };
  const page = source.getPage(referenceSlugs(name));
  if (!diagnostic || !page) notFound();
  return { name, code, diagnostic, diagnostics, page };
}

/** A code too long for a phone breaks after an underscore. */
const breakable = (code: string) =>
  code.split('_').map((word, index) => (
    <Fragment key={index}>
      {index > 0 && (
        <>
          _<wbr />
        </>
      )}
      {word}
    </Fragment>
  ));

export default async function Page({ params }: Props) {
  const found = await find(params);
  if ('movedTo' in found) return <Moved to={found.movedTo} name={`the lint ${found.code}`} />;
  const { name, code, diagnostic, diagnostics, page } = found;
  const urls = await getCodeUrls();
  const family = diagnosticFamilies(diagnostics).find((candidate) => candidate.diagnostics.includes(diagnostic))?.diagnostics ?? [];
  const at = family.indexOf(diagnostic);
  const neighbour = (index: number) => family[index] && { name: family[index].code, url: codeUrl(name, family[index].code) };

  return (
    <DocPage
      title={<code>{breakable(code)}</code>}
      description={
        <DiagnosticMarkdown urls={urls} inline>
          {diagnostic.meaning}
        </DiagnosticMarkdown>
      }
      url={codeUrl(name, code)}
      edit={name === 'lint-rules' ? getLintGithubUrl(code) : getGithubUrl(page.slugs, page.path)}
      previous={neighbour(at - 1)}
      next={neighbour(at + 1)}
    >
      <DiagnosticMarkdown urls={urls}>{`${diagnostic.body}\n\n---\n\nIn a terminal, \`opentide explain ${code}\` prints this page.`}</DiagnosticMarkdown>
    </DocPage>
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await find(params);
  if ('movedTo' in found) return movedMetadata(found.movedTo, found.code);
  const { name, code, diagnostic, page } = found;
  const images = getPageImage(page).url;

  return {
    title: code,
    description: plainMeaning(diagnostic.meaning),
    alternates: { types: { 'text/markdown': getDiagnosticMarkdownAddress(name, code) } },
    openGraph: { images },
    twitter: { images },
  };
}

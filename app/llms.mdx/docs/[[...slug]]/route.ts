import { diagnosticsSlugs } from '@/lib/diagnostics';
import { getDiagnostics, getDiagnosticText, getDocsIndexText, getLLMText, getPageMarkdownUrl, source } from '@/lib/source';
import { notFound } from 'next/navigation';

export const revalidate = false;

export async function GET(_req: Request, { params }: RouteContext<'/llms.mdx/docs/[[...slug]]'>) {
  const { slug } = await params;
  // remove the appended "content.md"
  const slugs = slug?.slice(0, -1);
  const headers = { 'Content-Type': 'text/markdown' };
  if (slugs?.length === 0) return new Response(`# opentide docs\n\n${getDocsIndexText()}\n`, { headers });

  const page = source.getPage(slugs);
  const { diagnostics } = await getDiagnostics();
  const diagnostic = page ? undefined : diagnostics.find(({ code }) => slugs?.join('/') === [...diagnosticsSlugs, code].join('/'));
  if (!page && !diagnostic) notFound();

  return new Response(page ? await getLLMText(page) : diagnostic && (await getDiagnosticText(diagnostic)), { headers });
}

export async function generateStaticParams() {
  const { diagnostics } = await getDiagnostics();
  return [
    { slug: ['content.md'] },
    ...source.getPages().map((page) => ({ slug: getPageMarkdownUrl(page).segments })),
    ...diagnostics.map(({ code }) => ({ slug: [...diagnosticsSlugs, code, 'content.md'] })),
  ];
}

import { referenceNames, referenceSlugs } from '@/lib/diagnostics';
import { getDiagnosticText, getDocsIndexText, getLLMText, getPageMarkdownUrl, getReferences, source } from '@/lib/source';
import { notFound } from 'next/navigation';

export const revalidate = false;

export async function GET(_req: Request, { params }: RouteContext<'/llms.mdx/docs/[[...slug]]'>) {
  const { slug } = await params;
  // remove the appended "content.md"
  const slugs = slug?.slice(0, -1);
  const headers = { 'Content-Type': 'text/markdown' };
  if (slugs?.length === 0) return new Response(`# opentide docs\n\n${getDocsIndexText()}\n`, { headers });

  const page = source.getPage(slugs);
  if (page) return new Response(await getLLMText(page), { headers });

  const references = await getReferences();
  for (const name of referenceNames) {
    const diagnostic = references[name].diagnostics.find(({ code }) => slugs?.join('/') === [...referenceSlugs(name), code].join('/'));
    if (diagnostic) return new Response(await getDiagnosticText(name, diagnostic), { headers });
  }
  notFound();
}

export async function generateStaticParams() {
  const references = await getReferences();
  return [
    { slug: ['content.md'] },
    ...source.getPages().map((page) => ({ slug: getPageMarkdownUrl(page).segments })),
    ...referenceNames.flatMap((name) => references[name].diagnostics.map(({ code }) => ({ slug: [...referenceSlugs(name), code, 'content.md'] }))),
  ];
}

import { notFound } from 'next/navigation';
import { allSlugs, findPage, getModule, getProofs } from '@/lib/proofs/data';
import { assumptionsMarkdown, contractsMarkdown, crateMarkdown, listMarkdown, moduleMarkdown, overviewMarkdown, schemasMarkdown } from '@/lib/proofs/markdown';
import type { Index } from '@/lib/proofs/types';

export const revalidate = false;

const PAGES: Record<string, (index: Index) => string> = { list: listMarkdown, contracts: contractsMarkdown, assumptions: assumptionsMarkdown };

function markdown(slug: string[]): string {
  const index = getProofs();
  if (!index) return '# Proofs\n\nThe proofs are not in this build.\n';
  if (slug.length === 0) return overviewMarkdown(index);
  if (slug.length === 1 && Object.hasOwn(PAGES, slug[0])) return PAGES[slug[0]](index);
  const found = findPage(index, slug) ?? notFound();
  if ('schemas' in found) return schemasMarkdown(index);
  const { crate, module } = found;
  return module === undefined ? crateMarkdown(index, crate) : moduleMarkdown(index, module, getModule(index, index.modules[module]));
}

export async function GET(_req: Request, { params }: RouteContext<'/llms.mdx/proofs/[[...slug]]'>) {
  // The last segment is "content.md".
  return new Response(markdown((await params).slug?.slice(0, -1) ?? []), { headers: { 'Content-Type': 'text/markdown' } });
}

export const generateStaticParams = () => {
  const index = getProofs();
  return [[], ...Object.keys(PAGES).map((page) => [page]), ...(index ? allSlugs(index) : [['none']])].map((slug) => ({ slug: [...slug, 'content.md'] }));
};

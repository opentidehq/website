import { notFound } from 'next/navigation';
import { blog, getBlogIndexText, getBlogText } from '@/lib/source';

export const revalidate = false;

export async function GET(_req: Request, { params }: RouteContext<'/llms.mdx/blog/[[...slug]]'>) {
  // The last segment is "content.md".
  const slugs = (await params).slug?.slice(0, -1) ?? [];
  const post = blog.getPage(slugs);
  if (!post && slugs.length > 0) notFound();
  return new Response(post ? await getBlogText(post) : getBlogIndexText(), { headers: { 'Content-Type': 'text/markdown' } });
}

export const generateStaticParams = () => [
  { slug: ['content.md'] },
  ...blog.getPages().map(({ slugs }) => ({ slug: [...slugs, 'content.md'] })),
];

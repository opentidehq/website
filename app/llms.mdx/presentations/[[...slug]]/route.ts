import { notFound } from 'next/navigation';
import { deckMarkdown, decks, decksMarkdown, getDeck } from '@/lib/decks';

export const revalidate = false;

export async function GET(_req: Request, { params }: RouteContext<'/llms.mdx/presentations/[[...slug]]'>) {
  // The last segment is "content.md".
  const [slug] = (await params).slug?.slice(0, -1) ?? [];
  const deck = slug === undefined ? undefined : getDeck(slug);
  if (slug !== undefined && !deck) notFound();
  return new Response(`${deck ? deckMarkdown(deck) : decksMarkdown()}\n`, { headers: { 'Content-Type': 'text/markdown' } });
}

export const generateStaticParams = () => [{ slug: ['content.md'] }, ...decks.map(({ slug }) => ({ slug: [slug, 'content.md'] }))];

import { notFound } from 'next/navigation';
import { decks, getDeck } from '@/lib/decks';
import { generateOgImage } from '@/lib/og';

export const revalidate = false;

export async function GET(_req: Request, { params }: RouteContext<'/og/presentations/[...slug]'>) {
  const { slug } = await params;
  if (slug.at(-1) !== 'image.png') notFound();
  if (slug.length === 1) {
    return generateOgImage({
      title: 'See opentide, slide by slide.',
      description: 'The talks we give and the workshop we run, to page through in the browser.',
      eyebrow: 'Presentations',
    });
  }
  const deck = getDeck(slug[0]);
  if (!deck) notFound();
  return generateOgImage({ title: deck.title, description: deck.description, eyebrow: 'Presentation' });
}

export const generateStaticParams = () => [{ slug: ['image.png'] }, ...decks.map(({ slug }) => ({ slug: [slug, 'image.png'] }))];

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Viewer } from '@/components/presentations/viewer';
import { deckMonth, deckPdf, decks, getDeck, pageTitles, playerUrl } from '@/lib/decks';

export const dynamicParams = false;
export const generateStaticParams = () => decks.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: PageProps<'/presentations/[slug]'>): Promise<Metadata> {
  const deck = getDeck((await params).slug);
  if (!deck) notFound();
  const images = `/og/presentations/${deck.slug}/image.png`;
  return {
    title: deck.title,
    description: deck.description,
    alternates: { types: { 'text/markdown': `/presentations/${deck.slug}.md` } },
    openGraph: { images },
    twitter: { images },
  };
}

export default async function PresentationPage({ params }: PageProps<'/presentations/[slug]'>) {
  const deck = getDeck((await params).slug);
  if (!deck) notFound();
  const titles = pageTitles(deck);
  return (
    <article className="wrap pr-one">
      <Viewer key={deck.slug} slug={deck.slug} title={deck.title} player={playerUrl} pdf={deckPdf(deck)} pages={titles} />
      <div className="pr-about">
        <header>
          <h1>{deck.title}</h1>
          <p>{deck.description}</p>
          <p className="pr-meta">
            {deck.pages.length} pages<span>{deckMonth(deck)}</span>
          </p>
          <p className="pr-links">
            <a href={deckPdf(deck)}>Download the PDF</a>
            <Link href="/presentations/">All presentations</Link>
          </p>
        </header>
        <nav aria-label="Pages of this presentation">
          <ol>
            {titles.map((title, index) => (
              <li key={index}>
                <a href={`#${index + 1}`}>{title}</a>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </article>
  );
}

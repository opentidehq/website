import type { Metadata } from 'next';
import Link from 'next/link';
import { DeckPicture } from '@/components/presentations/picture';
import { deckMonth, decks, deckUrl, playerUrl } from '@/lib/decks';

const description = 'Our talks, decks and workshop about opentide and agentic detection engineering, to page through in the browser.';
const images = '/og/presentations/image.png';

export const metadata: Metadata = {
  title: 'Presentations',
  description,
  alternates: { types: { 'text/markdown': '/presentations.md' } },
  openGraph: { images },
  twitter: { images },
};

export default function PresentationsPage() {
  return (
    <div className="wrap pr-index">
      <h1>See opentide, slide by slide.</h1>
      <p className="pr-say">The talks we give and the workshop we run, to page through at your own pace.</p>
      <ul>
        {decks.map((deck) => (
          <li key={deck.slug}>
            <Link href={deckUrl(deck)}>
              <DeckPicture player={playerUrl} slug={deck.slug} />
              <h2>{deck.title}</h2>
              <p>{deck.description}</p>
              <p className="pr-meta">
                {deck.pages.length} pages<span>{deckMonth(deck)}</span>
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

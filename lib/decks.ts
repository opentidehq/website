import manifest from './generated/decks.json';
import { siteUrl } from './shared';

export type DeckPage = { title: string; text: string };
export type Deck = { id: string; slug: string; title: string; description: string; date: string; pages: DeckPage[] };

/** Our presentations, in the order opentidehq/presentations lists them (scripts/fetch-decks.mjs). */
export const decks: readonly Deck[] = manifest.decks;
export const getDeck = (slug: string) => decks.find((deck) => deck.slug === slug);

export const deckUrl = ({ slug }: Deck) => `/presentations/${slug}/`;
/** The module that shows a deck. Its name changes with its content. */
export const playerUrl = `/decks/${manifest.player}`;
export const deckPdf = ({ id }: Deck) => `https://github.com/opentidehq/presentations/raw/main/exports/${id}.pdf`;

/** A page without a heading is named by its first line, when that is short enough to be a name. */
export const pageTitles = ({ pages }: Deck) =>
  pages.map(({ title, text }, index) => {
    const first = text.split('\n', 1)[0];
    return title || (first && first.length <= 80 && !first.startsWith('```') ? first : `Page ${index + 1}`);
  });

export const deckMonth = ({ date }: Deck) =>
  new Date(`${date}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** A deck as Markdown: the words of every page, for whoever cannot watch it. */
export function deckMarkdown(deck: Deck) {
  const titles = pageTitles(deck);
  return [
    `# ${deck.title}`,
    `> ${deck.description}`,
    `Page: ${siteUrl}${deckUrl(deck)}\nPDF: ${deckPdf(deck)}`,
    ...deck.pages.map(({ text }, index) => `## ${index + 1}. ${titles[index]}\n\n${text}`.trim()),
  ].join('\n\n');
}

export const decksMarkdown = () =>
  [
    '# Presentations',
    '> Talks, decks and a workshop about opentide.',
    `Page: ${siteUrl}/presentations/`,
    decks.map((deck) => `- [${deck.title}](${siteUrl}/presentations/${deck.slug}.md): ${deck.description}`).join('\n'),
  ].join('\n\n');

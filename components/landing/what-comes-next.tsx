import { ArrowUpRight } from 'lucide-react';
import { source } from '@/lib/source';

/**
 * Where opentide goes next: the RFCs still in draft, newest first, read from the synced
 * specifications. An RFC leaves this list in the sync that brings its acceptance, so the list
 * cannot go on naming work that has shipped.
 */
export function Roadmap() {
  const drafts = source
    .getPages()
    .filter((page) => page.data.rfc && page.data.status === 'draft')
    .map((page) => ({
      number: page.data.rfc as string,
      title: page.data.title.replace(/^RFC \d+: /, ''),
      url: page.url,
    }))
    .sort((a, b) => b.number.localeCompare(a.number));

  return (
    <ul data-reveal-group className="m-0 list-none border-b border-[var(--landing-border)] p-0">
      {[...drafts, { number: 'RFCs', title: 'Every proposal, with its status', url: '/docs/specifications/rfcs' }].map((rfc) => (
        <li key={rfc.number} className="border-t border-[var(--landing-border)]">
          <a
            href={`${rfc.url}/`}
            className="group flex items-baseline gap-4 px-2 py-4 transition hover:bg-[var(--landing-hover)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--landing-accent)] md:gap-8"
          >
            <span className="w-10 shrink-0 font-mono text-xs text-[var(--landing-accent)]">{rfc.number}</span>
            <span className="min-w-0 flex-1 text-base font-semibold text-[var(--landing-ink)]">{rfc.title}</span>
            <ArrowUpRight
              className="size-4 shrink-0 self-center text-[var(--landing-subtle)] transition group-hover:text-[var(--landing-accent)]"
              aria-hidden
            />
          </a>
        </li>
      ))}
    </ul>
  );
}

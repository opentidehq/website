'use client';

import { useRouter } from 'next/navigation';
import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { createSearch, type Piece, type SearchPage } from '@/lib/search';
import { copyText } from '@/lib/site/toast';

type Search = ReturnType<typeof createSearch>;
type Entry = { id: string; href?: string; title: Piece[]; text: Piece[]; code?: boolean };
type Group = { title: string; entries: Entry[] };

let index: Promise<Search> | undefined;

/** The docs' text, loaded at the first search and kept. A failed load is tried again. */
function loadIndex() {
  index ??= fetch('/api/search')
    .then((response) => {
      if (!response.ok) throw new Error(`/api/search answered ${response.status}`);
      return response.json() as Promise<SearchPage[]>;
    })
    .then(createSearch)
    .catch((error: unknown) => {
      index = undefined;
      throw error;
    });
  return index;
}

const words = (text: string): Piece[] => [[text, false]];

const START: Group[] = [
  {
    title: 'Start here',
    entries: [
      {
        id: 'quickstart',
        href: '/docs/usage/quickstart/',
        title: words('Quickstart'),
        text: words('One rule, checked on your machine, in five minutes'),
      },
      {
        id: 'tutorial',
        href: '/docs/usage/tutorial/',
        title: words('Your first detection'),
        text: words('A threat, an objective and a rule, end to end'),
      },
      { id: 'platforms', href: '/docs/usage/concepts/platforms/', title: words('Your platform'), text: words('Connect it, and write rules for it') },
      { id: 'commands', href: '/docs/cli/', title: words('Commands'), text: words('Every opentide command and its options') },
      { id: 'mcp', href: '/docs/mcp/installation/', title: words('Set up your agent'), text: words('The MCP server for a coding agent') },
      {
        id: 'specifications',
        href: '/docs/specifications/',
        title: words('Specifications'),
        text: words('The objects, the platforms and the RFCs behind them'),
      },
    ],
  },
];

function results(search: Search, query: string): Group[] {
  const groups = new Map<string, Entry[]>();
  for (const page of search(query)) {
    const area = page.trail[0] ?? 'Docs';
    const entries = groups.get(area) ?? [];
    groups.set(area, entries);
    entries.push({ id: page.url, href: page.url, title: page.title, text: page.text, code: /\/(?:diagnostics|lint-rules)\/./.test(page.url) });
    for (const section of page.sections.slice(0, 2))
      entries.push({ id: section.url, href: section.url, title: section.title, text: section.text });
  }
  return [...groups].map(([title, entries]) => ({ title, entries }));
}

const Marked = ({ pieces }: { pieces: Piece[] }) => pieces.map(([text, hit], at) => (hit ? <mark key={at}>{text}</mark> : text));

export function SearchPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState<Search | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const asked = useDeferredValue(query.trim());

  useEffect(() => {
    let left = false;
    loadIndex().then(
      (ready) => !left && setSearch(() => ready),
      () => !left && setFailed(true),
    );
    const back = document.activeElement as HTMLElement | null;
    return () => {
      left = true;
      back?.focus({ preventScroll: true });
    };
  }, []);

  const found = asked && search ? results(search, asked) : START;
  const groups: Group[] = asked
    ? [
        ...found,
        {
          title: 'Your agent',
          entries: [{ id: 'ask', title: words('Ask your agent'), text: words('Copy a prompt that points it at the docs') }],
        },
      ]
    : found;
  const entries = groups.flatMap((group) => group.entries);
  const at = Math.min(selected, entries.length - 1);

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [at]);

  function open(entry: Entry | undefined) {
    if (!entry) return;
    onClose();
    if (entry.href) router.push(entry.href);
    else
      void copyText(
        `Read https://opentide.org/llms.txt and answer from the opentide docs, with the page you used: ${asked}`,
        'Prompt copied. Paste it to your coding agent.',
      );
  }

  return (
    <div
      className="pal"
      role="dialog"
      aria-modal="true"
      aria-label="Search"
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="pal-box">
        <input
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="search-results"
          aria-autocomplete="list"
          aria-activedescendant={`search-${at}`}
          aria-label="Search the docs"
          autoComplete="off"
          spellCheck={false}
          autoFocus
          placeholder="Search the docs"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setSelected(0);
          }}
          onKeyDown={(event) => {
            const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
            if (step) setSelected((at + step + entries.length) % entries.length);
            else if (event.key === 'Enter') open(entries[at]);
            else if (event.key === 'Escape') onClose();
            else if (event.key !== 'Tab') return;
            event.preventDefault();
          }}
        />
        <div className="pal-list" id="search-results" role="listbox" aria-label="Results" ref={list}>
          {failed && <p className="pal-none">Search could not load. Check your connection, then open it again.</p>}
          {asked && search && found.length === 0 && <p className="pal-none">Nothing matches. Try another word, or ask your agent.</p>}
          {groups.map((group) => (
            <div key={group.title} role="group" aria-label={group.title}>
              <h5>{group.title}</h5>
              {group.entries.map((entry) => {
                const position = entries.indexOf(entry);
                return (
                  <a
                    key={entry.id}
                    id={`search-${position}`}
                    className={entry.code ? 'm' : undefined}
                    href={entry.href ?? '#'}
                    role="option"
                    aria-selected={position === at}
                    onMouseMove={() => position !== at && setSelected(position)}
                    onClick={(event) => {
                      if (event.metaKey || event.ctrlKey) return;
                      event.preventDefault();
                      open(entry);
                    }}
                  >
                    <b>
                      <Marked pieces={entry.title} />
                    </b>
                    <span>
                      <Marked pieces={entry.text} />
                    </span>
                  </a>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

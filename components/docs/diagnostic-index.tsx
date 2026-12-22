'use client';

import { diagnosticHref, diagnosticUrl } from '@/lib/diagnostics';
import { createSearch } from '@/lib/search';
import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

type Entry = { code: string; text: string };

/** Every diagnostic code by family, with a box that finds one from a pasted error. */
export function DiagnosticIndex({ families }: { families: { name: string; id: string; entries: Entry[] }[] }) {
  const router = useRouter();
  const entries = useMemo(() => families.flatMap((family) => family.entries), [families]);
  const [text, setText] = useState('');
  const query = useDeferredValue(text);
  const searching = query.trim() !== '';
  const search = useMemo(() => {
    const byUrl = new Map(entries.map((entry) => [diagnosticUrl(entry.code), entry]));
    const find = createSearch(
      entries.map(({ code, text: meaning }) => ({ url: diagnosticUrl(code), title: code, trail: [], code: true, sections: [{ id: '', title: '', text: meaning }] })),
      50,
    );
    return (words: string) => find(words).flatMap(({ url }) => byUrl.get(url) ?? []);
  }, [entries]);
  const found = useMemo(() => (searching ? search(query) : []), [searching, query, search]);

  // `/docs/cli/diagnostics/#<code>` is the address opentide prints and people have bookmarked.
  useEffect(() => {
    const codes = new Set(entries.map((entry) => entry.code));
    const follow = () => {
      const { hash } = window.location;
      const page = diagnosticHref(hash, codes);
      if (page !== hash) window.location.replace(page);
      else if (/^#[a-z0-9]+(_[a-z0-9]+)+$/.test(hash)) setText(hash.slice(1));
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [entries]);

  return (
    <div data-diagnostic-index className="not-prose">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          const [first] = search(text);
          if (first) router.push(diagnosticUrl(first.code));
        }}
      >
        <label className="flex min-h-12 items-center gap-3 rounded-lg border border-fd-border bg-fd-card px-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--brand-accent)]">
          <Search aria-hidden className="size-4 shrink-0 text-fd-muted-foreground" />
          <span className="sr-only">Find a code</span>
          <input
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Paste an error, or type a code"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none placeholder:text-fd-muted-foreground"
          />
        </label>
        <p role="status" className="mt-2 min-h-5 text-sm text-fd-muted-foreground">
          {searching && found.length > 0 ? `${found.length === 1 ? '1 code' : `${found.length} codes`}. Enter opens the first.` : null}
          {searching && found.length === 0 ? (
            <>
              No page for this yet. A newer opentide may know it: run <code>opentide explain</code> with the code.
            </>
          ) : null}
        </p>
      </form>
      {searching ? (
        <Codes entries={found} />
      ) : (
        families.map((family) => (
          <section key={family.id} aria-labelledby={family.id} className="mt-8">
            <h2 id={family.id} className="mb-2 scroll-m-28 text-lg font-semibold">
              {family.name} <span className="font-normal text-fd-muted-foreground tabular-nums">{family.entries.length}</span>
            </h2>
            <Codes entries={family.entries} anchors />
          </section>
        ))
      )}
    </div>
  );
}

function Codes({ entries, anchors }: { entries: Entry[]; anchors?: boolean }) {
  if (entries.length === 0) return null;
  return (
    <ul className="divide-y divide-fd-border overflow-hidden rounded-lg border border-fd-border">
      {entries.map(({ code, text }) => (
        // The id keeps an old `#<code>` link on its row when JavaScript does not run.
        <li key={code} id={anchors ? code : undefined} className="scroll-m-28">
          <a
            href={diagnosticUrl(code)}
            className="block px-4 py-3 transition-colors duration-150 hover:bg-fd-accent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--brand-accent)] motion-reduce:transition-none"
          >
            <span className="block font-mono text-sm font-medium [overflow-wrap:anywhere]">{code}</span>
            <span className="mt-1 block text-sm text-fd-muted-foreground">{text}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

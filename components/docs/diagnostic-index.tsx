'use client';

import { codeUrl, diagnosticHref } from '@/lib/diagnostics';
import { SearchIcon } from '@/components/site/icons';
import { createSearch } from '@/lib/search';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

type Entry = { code: string; text: string };

const diagnosticUrl = (code: string) => codeUrl('diagnostics', code);

type Props = {
  families: { name: string; id: string; entries: Entry[] }[];
  /** The codes that are lints: they have pages of their own, and their old addresses lead there. */
  moved: string[];
};

/** Every diagnostic code by family, with a box that finds one from a pasted error. */
export function DiagnosticIndex({ families, moved }: Props) {
  const router = useRouter();
  const entries = useMemo(() => families.flatMap((family) => family.entries), [families]);
  const [text, setText] = useState('');
  const query = useDeferredValue(text);
  const searching = query.trim() !== '';
  const search = useMemo(() => {
    const byUrl = new Map(entries.map((entry) => [diagnosticUrl(entry.code), entry]));
    const find = createSearch(
      entries.map(({ code, text: meaning }) => ({
        url: diagnosticUrl(code),
        title: code,
        trail: [],
        code: true,
        sections: [{ id: '', title: '', text: meaning }],
      })),
      50,
    );
    return (words: string) => find(words).flatMap(({ url }) => byUrl.get(url) ?? []);
  }, [entries]);
  const found = useMemo(() => (searching ? search(query) : []), [searching, query, search]);

  // `/docs/cli/diagnostics/#<code>` is the address opentide prints and people have bookmarked.
  useEffect(() => {
    const urls = new Map([
      ...entries.map(({ code }) => [code, diagnosticUrl(code)] as const),
      ...moved.map((code) => [code, codeUrl('lint-rules', code)] as const),
    ]);
    const follow = () => {
      const { hash } = window.location;
      const page = diagnosticHref(hash, urls);
      if (page !== hash) window.location.replace(page);
      else if (/^#[a-z0-9]+(_[a-z0-9]+)+$/.test(hash)) setText(hash.slice(1));
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [entries, moved]);

  return (
    <div data-diagnostic-index>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          const [first] = search(text);
          if (first) router.push(diagnosticUrl(first.code));
        }}
      >
        <label className="codes-find">
          <SearchIcon />
          <span className="vh">Find a code</span>
          <input
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Find a code"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
        </label>
        <p role="status" className="count">
          {searching && found.length > 0 && `${found.length === 1 ? '1 code' : `${found.length} codes`}. Enter opens the first.`}
          {searching && found.length === 0 && (
            <>
              No page for this yet. A newer opentide may know it: run <code>opentide explain</code> with the code.
            </>
          )}
        </p>
      </form>
      {searching ? (
        <Codes entries={found} />
      ) : (
        families.map((family) => (
          <section key={family.id} aria-labelledby={family.id}>
            <h2 id={family.id}>
              {family.name} <span className="count">{family.entries.length}</span>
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
    <ul className="codes">
      {entries.map(({ code, text }) => (
        // The id keeps an old `#<code>` link on its row when JavaScript does not run.
        <li key={code} id={anchors ? code : undefined}>
          <a href={diagnosticUrl(code)}>
            <code>{code}</code>
            <span>{text}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

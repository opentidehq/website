'use client';

import { codeUrl, diagnosticHref, fitsFilter, type Lint, type LintFilter } from '@/lib/diagnostics';
import { SearchIcon } from '@/components/site/icons';
import { createSearch } from '@/lib/search';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

type Entry = Pick<Lint, 'code' | 'group' | 'level' | 'platforms'> & { text: string };

const lintUrl = (code: string) => codeUrl('lint-rules', code);

const FILTERS = [
  { key: 'group', label: 'Group', any: 'Every group' },
  { key: 'level', label: 'Level', any: 'Every level' },
  { key: 'platform', label: 'Platform', any: 'Every platform' },
] as const;

const NO_FILTER: LintFilter = { group: '', level: '', platform: '' };
/** Most severe first, as a reader scans for them. */
const LEVELS = ['error', 'warning', 'advisory', 'info', 'off'];

/** Every lint, narrowed by what it is about, its level, its platform, and words. */
export function LintIndex({ lints }: { lints: Entry[] }) {
  const [text, setText] = useState('');
  const [filter, setFilter] = useState(NO_FILTER);
  const query = useDeferredValue(text).trim();
  const options = useMemo(
    () => ({
      group: [...new Set(lints.map(({ group }) => group))].sort(),
      level: LEVELS.filter((level) => lints.some((lint) => lint.level === level)),
      platform: [...new Set(lints.flatMap(({ platforms }) => platforms))].sort(),
    }),
    [lints],
  );
  const search = useMemo(() => {
    const byUrl = new Map(lints.map((lint) => [lintUrl(lint.code), lint]));
    const find = createSearch(
      lints.map(({ code, text: meaning }) => ({
        url: lintUrl(code),
        title: code,
        trail: [],
        code: true,
        sections: [{ id: '', title: '', text: meaning }],
      })),
      lints.length,
    );
    return (words: string) => find(words).flatMap(({ url }) => byUrl.get(url) ?? []);
  }, [lints]);
  const shown = useMemo(() => (query ? search(query) : lints).filter((lint) => fitsFilter(lint, filter)), [query, search, lints, filter]);

  // A choice is in the address, so a filtered list can be linked; `#<code>` leads to the lint's page.
  useEffect(() => {
    const chosen = new URLSearchParams(window.location.search);
    const known = (key: keyof LintFilter) => {
      const value = chosen.get(key) ?? '';
      return options[key].includes(value) ? value : '';
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is known only in the browser
    setFilter({ group: known('group'), level: known('level'), platform: known('platform') });

    const urls = new Map(lints.map(({ code }) => [code, lintUrl(code)]));
    const follow = () => {
      const { hash } = window.location;
      const page = diagnosticHref(hash, urls);
      if (page !== hash) window.location.replace(page);
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [lints, options]);

  const choose = (next: LintFilter) => {
    setFilter(next);
    const chosen = new URLSearchParams(Object.entries(next).filter(([, value]) => value)).toString();
    window.history.replaceState(window.history.state, '', chosen ? `?${chosen}` : window.location.pathname);
  };

  return (
    <div data-lint-index>
      <form role="search" onSubmit={(event) => event.preventDefault()}>
        <label className="codes-find">
          <SearchIcon />
          <span className="vh">Find a lint</span>
          <input
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Find a lint"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
        </label>
        <div className="lint-filters">
          {FILTERS.map(({ key, label, any }) => (
            <label key={key}>
              {label}
              <select value={filter[key]} onChange={(event) => choose({ ...filter, [key]: event.target.value })}>
                <option value="">{any}</option>
                {options[key].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <p role="status" className="count">
          {shown.length === 0 ? 'No lint fits these choices.' : shown.length === 1 ? '1 lint' : `${shown.length} lints`}
        </p>
      </form>
      {shown.length > 0 && (
        <ul className="codes">
          {shown.map(({ code, text: meaning, group, level, platforms }) => (
            // The id keeps a `#<code>` link on its row when JavaScript does not run.
            <li key={code} id={code}>
              <a href={lintUrl(code)}>
                <code>{code}</code>
                <span>{meaning}</span>
                <span className="facts">
                  {group} · {level} · {platforms.length > 0 ? platforms.join(', ') : 'every platform'}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

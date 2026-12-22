'use client';

import { useMemo, useState } from 'react';
import { RfcStatus } from '@/components/docs/rfc-status';
import { RFC_STATUS_ORDER, parseIndexEntries, rfcStatusLabel, safeHref, type RfcIndexEntry } from '@/lib/rfc';
import Link from 'fumadocs-core/link';

function groupEntries(entries: RfcIndexEntry[]) {
  const rank = (status: string) => {
    const index = (RFC_STATUS_ORDER as readonly string[]).indexOf(status);
    return index === -1 ? RFC_STATUS_ORDER.length : index;
  };
  const sorted = [...entries].sort((a, b) => rank(a.status) - rank(b.status) || b.number.localeCompare(a.number));
  const groups: { status: string; entries: RfcIndexEntry[] }[] = [];
  for (const entry of sorted) {
    const current = groups[groups.length - 1];
    if (!current || current.status !== entry.status) {
      groups.push({ status: entry.status, entries: [entry] });
    } else {
      current.entries.push(entry);
    }
  }
  return groups;
}

export function RfcIndex({ entries }: { entries: string }) {
  const catalog = useMemo(() => parseIndexEntries(entries) ?? [], [entries]);
  const groups = useMemo(() => groupEntries(catalog), [catalog]);
  const [active, setActive] = useState<string>('all');
  const visible = active === 'all' ? groups : groups.filter((group) => group.status === active);

  if (!catalog.length) return null;

  const filters = [{ status: 'all', count: catalog.length }, ...groups.map(({ status, entries: listed }) => ({ status, count: listed.length }))];

  return (
    <div className="rfcs" data-rfc-index>
      <div className="filters" role="toolbar" aria-label="Filter RFCs by status">
        {filters.map(({ status, count }) => (
          <button key={status} type="button" aria-pressed={active === status} onClick={() => setActive(status)}>
            {status === 'all' ? 'All' : rfcStatusLabel(status)} <span>{count}</span>
          </button>
        ))}
      </div>
      {visible.map((group) => (
        <section key={group.status} aria-labelledby={`rfc-group-${group.status}`}>
          <h3 id={`rfc-group-${group.status}`}>{rfcStatusLabel(group.status)}</h3>
          <ul>
            {group.entries.map((entry) => {
              const href = safeHref(entry.href);
              if (!href) return null;
              return (
                <li key={`${entry.number} ${entry.title}`}>
                  <Link href={href}>
                    <span className="num">{entry.number}</span>
                    <span>
                      <b>{entry.title}</b>
                      {entry.summary && <span>{entry.summary}</span>}
                      {entry.external && <span>Opens the tracking issue on GitHub</span>}
                    </span>
                    <RfcStatus status={entry.status} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

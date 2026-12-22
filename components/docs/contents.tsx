'use client';

import { AnchorProvider, TOCItem, type TOCItemType } from 'fumadocs-core/toc';

/** The headings of a page. The one being read is marked. */
export function Contents({ toc, label = 'On this page', depth = 2 }: { toc: TOCItemType[]; label?: string; depth?: number }) {
  const items = toc.filter((item) => item.depth <= depth);
  if (items.length === 0) return null;
  return (
    <AnchorProvider toc={items} single>
      <nav className="toc" aria-label={label}>
        <b>{label}</b>
        {items.map((item) => (
          <TOCItem key={item.url} href={item.url}>
            {item.title}
          </TOCItem>
        ))}
      </nav>
    </AnchorProvider>
  );
}

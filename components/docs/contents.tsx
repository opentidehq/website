'use client';

import { AnchorProvider, TOCItem, type TOCItemType } from 'fumadocs-core/toc';

type Section = { head: TOCItemType; parts: TOCItemType[] };

function sectionsOf(toc: TOCItemType[]): Section[] {
  const sections: Section[] = [];
  for (const item of toc) {
    if (item.depth <= 2) sections.push({ head: item, parts: [] });
    else if (item.depth === 3) sections.at(-1)?.parts.push(item);
  }
  return sections;
}

/** The headings of a page. The one being read is marked, and its section shows its parts, unless the list is `flat`. */
export function Contents({ toc, label = 'On this page', flat }: { toc: TOCItemType[]; label?: string; flat?: boolean }) {
  const sections = sectionsOf(flat ? toc.filter(({ depth }) => depth <= 2) : toc);
  if (sections.length === 0) return null;
  return (
    <AnchorProvider toc={sections.flatMap(({ head, parts }) => [head, ...parts])} single>
      <nav className="toc" aria-label={label}>
        <b>{label}</b>
        {sections.map(({ head, parts }) => (
          <div key={head.url}>
            <TOCItem href={head.url}>{head.title}</TOCItem>
            {parts.map((part) => (
              <TOCItem key={part.url} href={part.url} className="part">
                {part.title}
              </TOCItem>
            ))}
          </div>
        ))}
      </nav>
    </AnchorProvider>
  );
}

/** The same headings, folded, where the screen has no room for them beside the text. */
export function FoldedContents({ toc }: { toc: TOCItemType[] }) {
  const sections = sectionsOf(toc);
  if (sections.length < 3) return null;
  return (
    <details className="toc-fold">
      <summary>On this page</summary>
      <ul>
        {sections.map(({ head }) => (
          <li key={head.url}>
            <a href={head.url}>{head.title}</a>
          </li>
        ))}
      </ul>
    </details>
  );
}

import Link from 'next/link';
import type { ReactNode } from 'react';
import type { TOCItemType } from 'fumadocs-core/toc';
import type { NavItem } from '@/lib/docs-nav';
import { Contents, FoldedContents } from './contents';
import { PageActions } from './page-actions';

type DocPageProps = {
  title: ReactNode;
  /** What the page is one of, over its title. */
  over?: ReactNode;
  description?: ReactNode;
  url: string;
  edit?: string;
  toc?: TOCItemType[];
  previous?: NavItem;
  next?: NavItem;
  /** What stands between the title and the text, such as an RFC's status. */
  head?: ReactNode;
  /** What follows the text, such as the specs around one. */
  foot?: ReactNode;
  children: ReactNode;
};

/** A page of the docs or the specifications: title, what to do with it, text, and where to go next. */
export function DocPage({ title, over, description, url, edit, toc = [], previous, next, head, foot, children }: DocPageProps) {
  return (
    <>
      <article className="doc">
        {over && <p className="over">{over}</p>}
        <h1>{title}</h1>
        {description && <p className="lead">{description}</p>}
        <PageActions url={url} edit={edit} />
        {head}
        <FoldedContents toc={toc} />
        <div className="body">{children}</div>
        {foot}
        {(previous || next) && (
          <nav className="next" aria-label="Previous and next page">
            {previous ? (
              <Link href={previous.url}>
                <span>Previous</span>
                {previous.name}
              </Link>
            ) : (
              <i />
            )}
            {next && (
              <Link href={next.url}>
                <span>Next</span>
                {next.name}
              </Link>
            )}
          </nav>
        )}
      </article>
      <Contents toc={toc} />
    </>
  );
}

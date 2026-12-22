import type { ReactNode } from 'react';
import s from './post.module.css';

/** A figure with its caption. `wide` lets it out of the text column. */
export function Figure({ caption, wide, children }: { caption: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <figure data-wide={wide || undefined} style={{ margin: '34px 0' }}>
      {children}
      <figcaption className={s.caption}>{caption}</figcaption>
    </figure>
  );
}

'use client';

import { useState, type ReactNode } from 'react';
import { Parts } from './parts';
import styles from './figures.module.css';

/** Code beside what the part under the pointer means. */
export interface Meaning {
  title: string;
  text: string;
  /** What there was before a fold, and what is left after it. */
  from?: string;
  to?: string;
}

export function Explain({ code, meanings, first, label, picture }: { code: string; meanings: Record<string, Meaning>; first: string; label: string; picture?: (id: string) => ReactNode }) {
  const [id, setId] = useState(first);
  const { title, text, from, to } = meanings[id];
  return (
    <div className={styles.explain}>
      <Parts code={code} active={id} onPick={setId} label={label} />
      <div className={styles.meaning}>
        {picture?.(id)}
        {to && (
          <p className={styles.change}>
            <span>{from}</span>
            <b>{to}</b>
          </p>
        )}
        <div aria-live="polite">
          <h4>{title}</h4>
          <p>{text}</p>
        </div>
      </div>
    </div>
  );
}

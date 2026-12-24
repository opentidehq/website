'use client';

import { useRef } from 'react';
import { Controls } from '../figure';
import { usePlay } from './play';
import styles from './post.module.css';

/** The same idea four times, and what each engine does with an event that has no user (RFC 0045, Motivation). */
const QUERIES = [
  { language: 'ES|QL', query: 'where user != "admin"', kept: false },
  { language: 'SPL', query: 'search user!=admin', kept: false },
  { language: 'SPL', query: 'search NOT user=admin', kept: true },
  { language: 'KQL', query: 'where user != "admin"', kept: true },
];
const SAYS = [
  'Four ways to look for a logon by anyone but admin. They seem to say the same.',
  'Then a logon arrives that has no user. Two of them drop it, and nothing in their text says so.',
  'In the MIR, the difference is written down. Every query has the same form, whatever language it came from.',
  'Now one check can read all four, and point at the two that would miss this logon.',
];
const ENDS = [4, 8.5, 13, 17];

/** Queries that look alike, and the layer below them in which they don't. */
export function Meaning() {
  const root = useRef<HTMLDivElement>(null);
  const play = usePlay(root, ENDS);
  const { step } = play;
  return (
    <div className={styles.code} ref={root}>
      <p className={styles.event} data-on={step >= 1 || undefined}>
        <b>One event</b> <code>action: logon, address: 203.0.113.7</code> <span>no user</span>
      </p>
      <ul className={styles.meaning}>
        {QUERIES.map(({ language, query, kept }) => (
          <li key={query + language} data-found={(step === 3 && !kept) || undefined}>
            <p>
              <b>{language}</b>
              <code>{query}</code>
            </p>
            <p data-on={step >= 1 || undefined} data-kept={kept || undefined}>
              {kept ? 'Kept' : 'Dropped'}
            </p>
            <p data-on={step >= 2 || undefined}>
              <small>MIR</small>
              <code>
                user is not &quot;admin&quot;, <em>without a user: {kept ? 'true' : 'false'}</em>
              </code>
            </p>
          </li>
        ))}
      </ul>
      <p className={styles.note}>{SAYS[step]}</p>
      <Controls player={play} />
    </div>
  );
}

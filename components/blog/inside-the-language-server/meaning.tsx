'use client';

import { useRef, useState } from 'react';
import { Controls } from '../figure';
import { usePlay } from './play';
import styles from './post.module.css';

/**
 * One idea in four queries, and what each does with the two things its text does not say, from specs/mir.md of
 * opentidehq/specifications. What `keeps` answers for them is what its reference evaluator returns.
 */
const QUERIES = [
  { language: 'ES|QL', query: 'where user != "admin"', exact: true, absent: false },
  { language: 'SPL', query: 'search user!=admin', exact: false, absent: false },
  { language: 'SPL, with NOT', query: 'search NOT user=admin', exact: false, absent: true },
  { language: 'KQL', query: 'where user != "admin"', exact: true, absent: true },
];
const EVENTS = ['alice', 'admin', 'ADMIN', ''];
const SAYS = [
  'Everyone except admin. Four queries that say it.',
  'Alice logs on. All four keep the event.',
  'So does admin. All four drop it, as they should.',
  'Then ADMIN, in capitals. Splunk ignores the case of the letters, and the other two don’t.',
  'And a logon without a user. Two queries drop it. The same idea now has four different answers.',
];
const ENDS = [3, 5.5, 8, 11, 15];

const keeps = ({ exact, absent }: (typeof QUERIES)[number], user: string) => (user ? (exact ? user : user.toLowerCase()) !== 'admin' : absent);

/** The same events through four queries that look alike. */
export function Meaning() {
  const root = useRef<HTMLDivElement>(null);
  // Only the step changes what is shown.
  const play = usePlay(root, ENDS, () => null);
  const [yours, setYours] = useState('Admin');
  const { step } = play;
  const user = yours.trim();
  return (
    <div className={styles.code} ref={root}>
      <ul className={styles.meaning}>
        {QUERIES.map((query) => (
          <li key={query.language}>
            <p>
              <b>{query.language}</b>
              <code>{query.query}</code>
            </p>
            <ol aria-label={`What ${query.language} does with each event`}>
              {[...EVENTS, user].map((event, i) => {
                const kept = keeps(query, event);
                return (
                  <li key={i} data-on={step > i || i === EVENTS.length || undefined} data-kept={kept || undefined} data-yours={i === EVENTS.length || undefined}>
                    <span>{event || 'no user'}</span>
                    <small>{kept ? 'kept' : 'dropped'}</small>
                  </li>
                );
              })}
            </ol>
          </li>
        ))}
      </ul>
      <p className={styles.note}>{SAYS[step]}</p>
      <label className={styles.yours}>
        <span>The last column is yours. Who logs on?</span>
        <input value={yours} onChange={({ target }) => setYours(target.value)} placeholder="no user" maxLength={24} spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off" />
      </label>
      <Controls player={play} />
    </div>
  );
}

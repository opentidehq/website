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
  'The MIR says why. The test is the same in all four, and what their text leaves out is written down.',
  'So a check has something to read. Written once, it finds both queries that miss a logon without a user.',
];
const ENDS = [3, 5.5, 8, 11, 15, 20, 24];
const WHY = 5;
const CHECK = 6;

const keeps = ({ exact, absent }: (typeof QUERIES)[number], user: string) => (user ? (exact ? user : user.toLowerCase()) !== 'admin' : absent);

/** The same events through four queries that look alike, and the layer in which they don't. */
export function Meaning() {
  const root = useRef<HTMLDivElement>(null);
  const play = usePlay(root, ENDS);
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
            <dl data-on={step >= WHY || undefined}>
              <div>
                <dt>Letter case</dt>
                <dd>{query.exact ? 'matters' : 'ignored'}</dd>
              </div>
              <div data-found={(step >= CHECK && !query.absent) || undefined}>
                <dt>No user</dt>
                <dd>{query.absent ? 'kept' : 'dropped'}</dd>
              </div>
            </dl>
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

'use client';

import { Code } from './code';
import { QUERIES } from './queries';
import { Kinds, Record, Verdict, type At } from './sign-in-parts';
import { TRIES } from './sign-ins';
import { Player, Turns, useStory } from './story';
import styles from './figures.module.css';

/**
 * Every kind of sign-in that a query can tell apart, and what it does with each: an agent's three tries at
 * one rule, checked against all of them. The verdicts come from `sign-ins.ts`.
 */
const VERSIONS = [
  { name: 'First try', does: 'MFA was not used, and the user is not from the lab.', query: 'mfa1', marked: [3, 4, 5] },
  { name: 'Second try', does: 'Only successful sign-ins, and only the scanner left out.', query: 'mfa2', marked: [2, 4, 5, 6, 7] },
  { name: 'Third try', does: 'The same question about MFA for both kinds of user.', query: 'mfa3', marked: [4, 5] },
] as const;

/** One sign-in at a time: the version of the query, the sign-in, and the seconds to read it. */
const BEATS: readonly { version: 0 | 1 | 2; at: At; name: string; seconds: number }[] = [
  { version: 0, at: [1, 2], name: 'First try: a failed sign-in', seconds: 7 },
  { version: 0, at: [4, 0], name: 'First try: a company login', seconds: 6 },
  { version: 0, at: [2, 0], name: 'First try: collab-admin', seconds: 6 },
  { version: 0, at: [0, 0], name: 'First try: the root user', seconds: 6 },
  { version: 1, at: [0, 1], name: 'Second try: the root user with MFA', seconds: 9 },
  { version: 2, at: [0, 1], name: 'Third try: proved', seconds: 8 },
];

export function EverySignIn() {
  const [box, story] = useStory<HTMLDivElement>(BEATS.length, 0);
  const { version, at } = BEATS[story.beat];

  return (
    <div ref={box} className={styles.rounds}>
      <ol className={styles.tries}>
        {VERSIONS.map((t, i) => (
          <li key={t.name}>
            <button type="button" aria-current={i === version ? 'step' : undefined} onClick={() => story.go(BEATS.findIndex((b) => b.version === i))}>
              <b>{t.name}</b>
              <span>{t.does}</span>
              <i />
            </button>
          </li>
        ))}
      </ol>
      <div className={styles.split}>
        <Turns on={version}>
          {VERSIONS.map((t) => (
            <Code key={t.name} lines={QUERIES[t.query]} marked={t.marked} tone={t.name === 'Third try' ? 'right' : undefined} label={`${t.name}: ${t.does}`} />
          ))}
        </Turns>
        <Verdict query={TRIES[version]} />
      </div>
      <div className={`${styles.panel} ${styles.every}`}>
        <Kinds query={TRIES[version]} now={at} />
        <Turns on={story.beat}>
          {BEATS.map((b) => (
            <Record key={b.name} query={TRIES[b.version]} at={b.at} />
          ))}
        </Turns>
        <Player story={story} beats={BEATS.map((b) => [b.name, b.seconds] as const)} />
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { Code } from './code';
import { Kinds, Record, Verdict, type At } from './sign-in-parts';
import { HOW, KINDS, outcome, WHO, type Query } from './sign-ins';
import { write } from './own-query';
import styles from './figures.module.css';

/**
 * The reader writes the rule: four choices make the query, and every change is checked against all the
 * kinds of sign-in at once. The sign-in shown is the first that breaks the rule, or one the reader picks.
 */
const CHOICES: { [K in keyof Query]: { asks: string; options: readonly (readonly [Query[K], string])[] } } = {
  outcome: {
    asks: 'Which sign-ins?',
    options: [
      ['any', 'All of them'],
      ['success', 'Successful ones'],
    ],
  },
  mfa: {
    asks: 'What about MFA?',
    options: [
      ['all', 'Anyone without MFA'],
      ['iam', 'IAM users without MFA'],
      ['loose', 'Root, or IAM users without MFA'],
      ['strict', 'Root or IAM users, without MFA'],
    ],
  },
  leave: {
    asks: 'Whom do you leave out?',
    options: [
      ['nobody', 'Nobody'],
      ['lab', 'Names with “lab”'],
      ['scanner', 'Only lab-scanner'],
    ],
  },
  show: {
    asks: 'Who does the alert name?',
    options: [
      ['name', 'The user name'],
      ['arn', 'The ARN'],
    ],
  },
};
const ORDER = ['outcome', 'mfa', 'leave', 'show'] as const;

/** The first sign-in that breaks the rule: a missed one if there is any. */
function example(query: Query): At | undefined {
  for (const bad of ['missed', 'false', 'nameless'] as const) {
    const n = KINDS.findIndex((k) => outcome(query, k) === bad);
    if (n >= 0) return [Math.floor(n / HOW.length), n % HOW.length];
  }
  return undefined;
}

export function WriteIt() {
  const [query, setQuery] = useState<Query>({ outcome: 'any', mfa: 'all', leave: 'nobody', show: 'name' });
  const [last, setLast] = useState<keyof Query>();
  const [picked, setPicked] = useState<At>();
  const at = picked ?? example(query) ?? [0, 0];
  const { lines, marked } = write(query, last);
  const wrong = KINDS.filter((k) => !['caught', 'silent'].includes(outcome(query, k))).length;

  return (
    <div className={styles.rounds}>
      <div className={styles.write}>
        <div className={styles.choices}>
          {ORDER.map((k) => (
            <fieldset key={k}>
              <legend>{CHOICES[k].asks}</legend>
              <div>
                {CHOICES[k].options.map(([value, name]) => (
                  <label key={value}>
                    <input
                      type="radio"
                      name={`sign-in-${k}`}
                      checked={query[k] === value}
                      onChange={() => {
                        setQuery({ ...query, [k]: value });
                        setLast(k);
                        setPicked(undefined);
                      }}
                    />
                    <span>{name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <Code lines={lines} marked={marked} label="Your query" />
      </div>
      <div className={`${styles.panel} ${styles.every}`}>
        <div className={styles.judged}>
          <Verdict query={query} />
          <p>
            <b>{wrong}</b> of {WHO.length * HOW.length} kinds of sign-in are wrong
          </p>
        </div>
        <Kinds query={query} now={at} pick={setPicked} />
        <Record query={query} at={at} />
      </div>
    </div>
  );
}

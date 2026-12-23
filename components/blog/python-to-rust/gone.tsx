'use client';

import { useState } from 'react';
import { Lines, type Line } from './lines';
import styles from './python-to-rust.module.css';

const ISSUE = 'https://github.com/opentidehq/opentide/issues/';

const CASES: { tab: string; command: string; then: Line[]; now: Line[]; why: string; issue: number }[] = [
  {
    tab: 'The missing package',
    command: 'opentide validate query --platform sentinel',
    then: [[['e', 'ModuleNotFoundError']], ["No module named 'azure'"]],
    now: [[['k', '✓'], ' 1 query valid']],
    why: 'Checking a query loaded Microsoft’s whole Azure library first, and a plain install didn’t have it. Now there is no library to load: opentide talks to each platform itself.',
    issue: 239,
  },
  {
    tab: 'The library that changed',
    command: 'opentide deploy --dry-run',
    then: [
      [['k', '✓'], ' the preview passed'],
      [['d', 'then, in the real deploy:']],
      [['e', 'AttributeError']],
      ["module 'azure…models' has no"],
      ["attribute 'AlertPropertyMapping'"],
    ],
    now: [
      [['p', '"alertDynamicProperties"'], ': [{'],
      ['  ', ['p', '"alertProperty"'], ': ', ['s', '"ProductName"'], ','],
      ['  ', ['p', '"value"'], ': ', ['s', '"Account"']],
      ['}]'],
    ],
    why: 'The Azure library pip installed lacked something we used. In one catalogue, all 189 active rules passed the preview and could not be deployed. Now there is no library in between, and the preview shows you the request itself.',
    issue: 545,
  },
  {
    tab: 'The one-word error',
    command: 'opentide deploy',
    then: [[['e', 'FATAL']], ["'status'"]],
    now: [
      [['e', 'error[schema_validation]']],
      ['missing required field ', ['s', '"status"']],
      ['in configurations.sentinel'],
      [['d', 'objects/rules/r.yaml:23:3']],
    ],
    why: 'A field was missing, validate had said nothing, and Python’s KeyError reached the user as a single word. Now one model says what a rule needs, for the check, the editor and the deploy, so you see it while you write.',
    issue: 486,
  },
];

export function Gone() {
  const [at, setAt] = useState(0);
  const now = CASES[at];
  return (
    <div className={styles.judge}>
      <div className={styles.goneTabs} role="group" aria-label="Bug">
        {CASES.map((c, i) => (
          <button key={c.tab} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>
            {c.tab}
          </button>
        ))}
      </div>
      <div key={at} className={styles.evidence}>
        <div className={styles.source}>
          <pre>
            <span className={styles['tone-d']}>$ </span>
            {now.command}
          </pre>
        </div>
        <div>
          <p className={styles.who}>In Python</p>
          <pre>
            <Lines lines={now.then} />
          </pre>
        </div>
        <div>
          <p className={styles.who}>In Rust, 1.4.1</p>
          <pre>
            <Lines lines={now.now} />
          </pre>
        </div>
      </div>
      <div className={styles.ruling} aria-live="polite">
        <p>
          {now.why}{' '}
          <a className={styles.link} href={`${ISSUE}${now.issue}`}>
            The bug report
          </a>
        </p>
      </div>
    </div>
  );
}

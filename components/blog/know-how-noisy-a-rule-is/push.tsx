'use client';

import { useState } from 'react';
import styles from './post.module.css';

/** Tones: key, string, number, dim, good, bad. */
type Part = string | ['k' | 's' | 'n' | 'd' | 'g' | 'r', string];
type Line = { new?: true; parts: Part[] };

const key = (indent: string, name: string, ...value: Part[]): Part[] => [indent, ['k', name], ':', ...(value.length ? [' ', ...value] : [])];

const PUSHES: { name: string; rule: Line[]; output: Part[][]; exit: string; good: boolean }[] = [
  {
    name: 'First push',
    good: false,
    rule: [
      { parts: key('', 'elastic') },
      { parts: key('  ', 'status', ['s', 'PRODUCTION']) },
      { parts: key('  ', 'type', ['s', 'query']) },
      { parts: key('  ', 'language', ['s', 'kuery']) },
      { parts: key('  ', 'query', ['s', `'event.action: "invalid_user"'`]) },
      { parts: key('  ', 'index', '[', ['s', 'logs-system.auth-*'], ']') },
      { parts: key('  ', 'scheduling', '{', ['k', 'interval'], ': ', ['n', '5m'], ', ', ['k', 'lookback'], ': ', ['n', '1m'], '}') },
    ],
    output: [
      [['d', 'rule                   tenant   status  alerts/day   peak  budget  base  fidelity']],
      [['d', '---------------------  -------  ------  ----------  -----  ------  ----  --------']],
      ['SSH password guessing  elastic  ', ['r', 'over'], '       ', ['r', '≥247.6*'], '  ', ['r', '≥957*'], '  5 / 25   new  native'],
      [''],
      [['r', 'error:'], ' 1 result over budget'],
    ],
    exit: 'Exit code 1. The check fails.',
  },
  {
    name: 'Second push',
    good: true,
    rule: [
      { parts: key('', 'elastic') },
      { parts: key('  ', 'status', ['s', 'PRODUCTION']) },
      { new: true, parts: key('  ', 'type', ['s', 'threshold']) },
      { parts: key('  ', 'language', ['s', 'kuery']) },
      { parts: key('  ', 'query', ['s', `'event.action: "invalid_user"'`]) },
      { parts: key('  ', 'index', '[', ['s', 'logs-system.auth-*'], ']') },
      { new: true, parts: key('  ', 'threshold', '{', ['k', 'field'], ': [', ['s', 'source.ip'], '], ', ['k', 'value'], ': ', ['n', '10'], '}') },
      { new: true, parts: key('  ', 'scheduling', '{', ['k', 'interval'], ': ', ['n', '5m'], ', ', ['k', 'lookback'], ': ', ['n', '55m'], '}') },
    ],
    output: [['Nothing to report: 1 result at level off.'], [['g', '✓'], ' 1 measured, none at error']],
    exit: 'Exit code 0. 42 alerts in 14 days, 10 on the busiest one.',
  },
];

const draw = (parts: Part[]) =>
  parts.map((part, i) =>
    typeof part === 'string' ? (
      part
    ) : (
      <span key={i} className={styles[`tone-${part[0]}`]}>
        {part[1]}
      </span>
    ),
  );

/** The same pull request before and after the rule was grouped by address. */
export function Push() {
  const [pick, setPick] = useState(0);
  const push = PUSHES[pick];
  return (
    <div className={styles.code}>
      <div className={styles.toggle} role="group" aria-label="Push">
        {PUSHES.map(({ name }, i) => (
          <button key={name} type="button" aria-pressed={i === pick} onClick={() => setPick(i)}>
            {name}
          </button>
        ))}
      </div>
      <pre tabIndex={0} className={styles.rule}>
        {push.rule.map((line, i) => (
          <span key={`${pick}-${i}`} data-new={line.new}>
            {draw(line.parts)}
          </span>
        ))}
      </pre>
      <pre tabIndex={0} className={styles.output} key={pick}>
        <span>
          <span className={styles['tone-d']}>$ </span>opentide backtest --changed
        </span>
        {push.output.map((parts, i) => (
          <span key={i}>{draw(parts)}</span>
        ))}
      </pre>
      <p className={styles.exit} data-good={push.good || undefined} aria-live="polite">
        {push.exit}
      </p>
    </div>
  );
}

'use client';

import { useRef } from 'react';
import { draw, key, type Part } from './code';
import { Control, useShow } from './show';
import styles from './post.module.css';

/** `old` is taken out by the second push, `new` comes in with it. */
type Line = { change?: 'old' | 'new'; parts: Part[] };

const RULE: Line[] = [
  { parts: key('', 'elastic') },
  { parts: key('  ', 'status', ['s', 'PRODUCTION']) },
  { change: 'old', parts: key('  ', 'type', ['s', 'query']) },
  { change: 'new', parts: key('  ', 'type', ['s', 'threshold']) },
  { parts: key('  ', 'language', ['s', 'kuery']) },
  { parts: key('  ', 'query', ['s', `'event.action: "invalid_user"'`]) },
  { parts: key('  ', 'index', '[', ['s', 'logs-system.auth-*'], ']') },
  { change: 'new', parts: key('  ', 'threshold', '{', ['k', 'field'], ': [', ['s', 'source.ip'], '], ', ['k', 'value'], ': ', ['n', '10'], '}') },
  { change: 'old', parts: key('  ', 'scheduling', '{', ['k', 'interval'], ': ', ['n', '5m'], ', ', ['k', 'lookback'], ': ', ['n', '1m'], '}') },
  { change: 'new', parts: key('  ', 'scheduling', '{', ['k', 'interval'], ': ', ['n', '5m'], ', ', ['k', 'lookback'], ': ', ['n', '55m'], '}') },
];

const PUSHES: { name: string; output: Part[][]; exit: string; good: boolean }[] = [
  {
    name: 'First push',
    good: false,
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
    output: [['Nothing to report: 1 result at level off.'], [['g', '✓'], ' 1 measured, none at error']],
    exit: 'Exit code 0. 42 alerts in 14 days, 10 on the busiest one.',
  },
];
/** The rule, the first run, the rule changed, the second run. */
const HOLDS = [2200, 5000, 3500];

/** One pull request: the rule is pushed, fails, is changed, and passes. */
export function Push() {
  const root = useRef<HTMLDivElement>(null);
  const show = useShow(root, HOLDS);
  const changed = show.step >= 2;
  return (
    <div ref={root} className={styles.code}>
      <pre tabIndex={0} className={styles.rule}>
        {RULE.map(({ change, parts }, i) => (
          <span key={i} data-change={change === 'new' || changed ? change : undefined} data-hidden={(change === 'new' && !changed) || undefined}>
            <i>{changed && change ? (change === 'new' ? '+ ' : '- ') : '  '}</i>
            {draw(parts)}
          </span>
        ))}
      </pre>
      {PUSHES.map((push, i) => (
        <div key={push.name} className={styles.push} data-hidden={show.step < i * 2 + 1 || undefined}>
          <p>{push.name}</p>
          <pre tabIndex={0}>
            <span>
              <span className={styles['tone-d']}>$ </span>opentide backtest --changed
            </span>
            {push.output.map((line, n) => (
              <span key={n}>{draw(line)}</span>
            ))}
          </pre>
          <p className={styles.exit} data-good={push.good || undefined}>
            {push.exit}
          </p>
        </div>
      ))}
      <Control show={show} />
    </div>
  );
}

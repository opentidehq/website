'use client';

import { useRef } from 'react';
import { Controls, Terminal, terminalTime, typed, typingTime, usePlayer, useStepClock } from '../figure';
import { draw, key, plain, type Part } from './code';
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
const COMMAND = 'opentide backtest --changed';
/** When each new line of the rule begins to be typed, one after the other. */
const STARTS = new Map<Line, number>();
let typing = 500;
for (const line of RULE) {
  if (line.change !== 'new') continue;
  STARTS.set(line, typing);
  typing += typingTime(plain(line.parts)) / 2 + 250;
}
/** The rule, the first run, the rule changed, the second run. */
const HOLDS = [2200, terminalTime(COMMAND) + 4500, typing + 1200];

/** One pull request: the rule is pushed, fails, is changed, and passes. */
export function Push() {
  const root = useRef<HTMLDivElement>(null);
  const player = usePlayer(root, HOLDS);
  const changed = player.step >= 2;
  const ms = useStepClock(player, 2, typing);
  return (
    <div ref={root} className={styles.code}>
      <pre tabIndex={0} className={styles.rule}>
        {RULE.map((line, i) => {
          const { change, parts } = line;
          const since = ms - (STARTS.get(line) ?? 0);
          const waits = change === 'new' && since <= 0;
          return (
            <span key={i} data-change={changed && !waits ? change : undefined} data-hidden={waits || undefined}>
              <i>{changed && change ? (change === 'new' ? '+ ' : '- ') : '  '}</i>
              {/* An editor is quicker than a terminal: it completes the words. */}
              {draw(parts, change === 'new' ? typed(plain(parts), since * 2) : undefined)}
            </span>
          );
        })}
      </pre>
      {PUSHES.map((push, i) => (
        <div key={push.name} className={styles.push} data-hidden={player.step < i * 2 + 1 || undefined}>
          <p>{push.name}</p>
          <Terminal player={player} at={i * 2 + 1} command={COMMAND}>
            {push.output.map((line, n) => (
              <span key={n}>{draw(line)}</span>
            ))}
            <span className={styles.exit} data-good={push.good || undefined}>
              {push.exit}
            </span>
          </Terminal>
        </div>
      ))}
      <Controls player={player} />
    </div>
  );
}

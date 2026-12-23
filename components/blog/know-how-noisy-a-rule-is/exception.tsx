'use client';

import { useRef } from 'react';
import { Controls, Terminal, terminalTime, typed, typingTime, usePlayer, useStepClock } from '../figure';
import { draw, plain, type Part } from './code';
import styles from './post.module.css';

const assign = (name: string, value: Part): Part[] => [['k', name], ' = ', value];

/** The block as opentide prints it, and what its owner writes in it. */
const BLOCK: { parts: Part[]; signed?: Part[] }[] = [
  { parts: ['[[', ['k', 'exceptions'], ']]'] },
  { parts: assign('name', ['s', '"TODO-ticket"']), signed: assign('name', ['s', '"SOC-218"']) },
  { parts: assign('rule', ['s', '"4c1a7b52-9d3e-4f60-8a71-2be5c09d6f02"']) },
  { parts: ['', ['k', 'tenants'], ' = [', ['s', '"graylog"'], ']'] },
  { parts: [...assign('daily_mean', ['n', '37']), ['d', '                # measured 30.4, plus 20% headroom']] },
  { parts: [...assign('daily_peak', ['n', '144']), ['d', '               # measured 120, plus 20% headroom']] },
  { parts: assign('reason', ['s', '"TODO"']), signed: assign('reason', ['s', '"A playbook blocks each address."']) },
  { parts: assign('owner', ['s', '"TODO"']), signed: assign('owner', ['s', '"soc-detection"']) },
  { parts: [...assign('expires', ['n', '2027-03-23']), ['d', '           # today + 90 days']], signed: assign('expires', ['n', '2027-01-31']) },
];

const CHECKS: { name: string; output: Part[][]; exit: string; good: boolean }[] = [
  {
    name: 'With the exception merged',
    output: [
      [['d', 'rule                   tenant   status    alerts/day  peak  budget    base  fidelity']],
      ['SSH password guessing  graylog  ', ['g', 'excepted'], '       30.4*  120*  37 / 144   new  replayed'],
    ],
    exit: 'Exit code 0. The rule can be merged.',
    good: true,
  },
  {
    name: 'The next change to the rule, once the exception has expired',
    output: [
      [['d', 'rule                   tenant   status    alerts/day  peak  budget    base  fidelity']],
      ['SSH password guessing  graylog  ', ['r', 'over'], '           30.4*  120*  5 / 25     new  replayed'],
    ],
    exit: 'Exit code 1. The check fails again.',
    good: false,
  },
];
const COMMAND = 'opentide backtest --uuid 4c1a7b52-9d3e-4f60-8a71-2be5c09d6f02 --tenant graylog';
/** When each line that its owner fills in begins to be typed. */
const STARTS = BLOCK.reduce<number[]>((starts, { signed }, i) => [...starts, starts[i] + (signed ? typingTime(plain(signed)) + 300 : 0)], [400]);
const TYPED = STARTS[BLOCK.length];
/** The block as printed, signed, the check that passes, the check that fails. */
const HOLDS = [3500, TYPED + 1500, terminalTime(COMMAND) + 4000];

/** A rule over budget is accepted: for a reason, by someone, until a date. */
export function Exception() {
  const root = useRef<HTMLDivElement>(null);
  const player = usePlayer(root, HOLDS);
  const ms = useStepClock(player, 1, TYPED);
  return (
    <div ref={root} className={styles.code}>
      <pre tabIndex={0} className={styles.block}>
        {BLOCK.map(({ parts, signed }, i) => {
          const now = signed && ms > STARTS[i] ? signed : undefined;
          return (
            <span key={i} data-change={now ? 'new' : undefined}>
              {now ? draw(now, typed(plain(now), ms - STARTS[i])) : draw(parts)}
            </span>
          );
        })}
      </pre>
      {CHECKS.map((check, i) => (
        <div key={check.name} className={styles.push} data-hidden={player.step < i + 2 || undefined}>
          <p>{check.name}</p>
          <Terminal player={player} at={i + 2} command={COMMAND}>
            {check.output.map((line, n) => (
              <span key={n}>{draw(line)}</span>
            ))}
            <span className={styles.exit} data-good={check.good || undefined}>
              {check.exit}
            </span>
          </Terminal>
        </div>
      ))}
      <Controls player={player} />
    </div>
  );
}

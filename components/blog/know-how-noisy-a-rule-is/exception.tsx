'use client';

import { useRef } from 'react';
import { draw, key, type Part } from './code';
import { Control, useShow } from './show';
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
/** The block as printed, signed, the check that passes, the check that fails. */
const HOLDS = [3500, 3500, 4000];

/** A rule over budget is accepted: for a reason, by someone, until a date. */
export function Exception() {
  const root = useRef<HTMLDivElement>(null);
  const { step, ...show } = useShow(root, HOLDS);
  return (
    <div ref={root} className={styles.code}>
      <pre tabIndex={0} className={styles.block}>
        {BLOCK.map(({ parts, signed }, i) => (
          <span key={i} data-change={signed && step >= 1 ? 'new' : undefined}>
            {draw(signed && step >= 1 ? signed : parts)}
          </span>
        ))}
      </pre>
      {CHECKS.map((check, i) => (
        <div key={check.name} className={styles.push} data-hidden={step < i + 2 || undefined}>
          <p>{check.name}</p>
          <pre tabIndex={0}>
            {check.output.map((line, n) => (
              <span key={n}>{draw(line)}</span>
            ))}
          </pre>
          <p className={styles.exit} data-good={check.good || undefined}>
            {check.exit}
          </p>
        </div>
      ))}
      <Control show={{ step, ...show }} />
    </div>
  );
}

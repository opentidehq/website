'use client';

import { Fragment, useRef } from 'react';
import { Controls } from '../figure';
import { usePlay } from './play';
import styles from './post.module.css';

/** Tones: key, string, function or keyword. */
type Part = string | ['k' | 's' | 'f' | 'x', string];

interface Line {
  parts: Part[];
  /** What opentide 1.4.1 reports on this line, and the second it appears. */
  finding?: { text: string; fix?: string; at: number };
}

const key = (indent: string, name: string, value: Part = ''): Part[] => [indent, ['k', name], ': ', value];

const RULE: Line[] = [
  { parts: key('', 'name', 'Password spray') },
  { parts: key('', 'techniques') },
  { parts: ['  - ', ['x', 'T1110.03']], finding: { text: 'Not an ATT&CK technique', fix: 'T1110.003', at: 6 } },
  {
    parts: key('', 'detection_model', ['x', '…-8002-000000000002']),
    finding: { text: 'No objective in this repository has this id', at: 7.6 },
  },
  { parts: key('', 'configurations') },
  { parts: key('  ', 'sentinel') },
  { parts: key('    ', 'query', '|') },
  { parts: ['      SigninLogs'] },
  { parts: ['      | ', ['f', 'where'], ' ResultType == ', ['s', '"50126"']] },
  {
    parts: ['      | ', ['f', 'summarize'], ' Accounts = ', ['f', 'dcount'], '(', ['x', 'UserPrincipalNme'], ') ', ['f', 'by'], ' IPAddress'],
    finding: { text: 'Not a column of SigninLogs', fix: 'UserPrincipalName', at: 1.6 },
  },
  {
    parts: ['      | ', ['f', 'where'], ' ', ['x', 'Acounts'], ' > 20'],
    finding: { text: 'Not a column after summarize', fix: 'Accounts', at: 3 },
  },
  { parts: key('    ', 'scheduling') },
  { parts: key('      ', 'frequency', 'PT1H') },
  {
    parts: key('      ', 'lookback', ['x', 'PT30M']),
    finding: { text: 'Shorter than the frequency, so events get missed', at: 9.2 },
  },
];

const ENDS = [2.4, 4, 6.8, 8.4, 11];

/** One real rule. First what a tool that reads the query can see, then the rest. */
export function FiveMistakes() {
  const root = useRef<HTMLDivElement>(null);
  const play = usePlay(root, ENDS);
  const found = RULE.filter(({ finding }) => finding && play.at >= finding.at).length;
  const all = play.at >= 5.2;
  return (
    <div className={styles.code} ref={root}>
      <div className={styles.head}>
        <p className={styles.big}>{found}</p>
        <p className={styles.verdict}>{all ? 'mistakes, reading the whole rule and the repository around it.' : 'mistakes, reading only the query.'}</p>
      </div>
      <pre className={styles.rule}>
        {RULE.map(({ parts, finding }, i) => {
          const on = finding && play.at >= finding.at;
          return (
            <Fragment key={i}>
              <span data-bad={on || undefined}>
                {parts.map((part, n) =>
                  typeof part === 'string' ? (
                    part
                  ) : (
                    <i key={n} data-tone={part[0]}>
                      {part[1]}
                    </i>
                  ),
                )}
              </span>
              {finding && (
                <em data-on={on || undefined}>
                  {finding.text}.{finding.fix && <b> Fix: {finding.fix}</b>}
                </em>
              )}
            </Fragment>
          );
        })}
      </pre>
      <Controls player={play} />
    </div>
  );
}

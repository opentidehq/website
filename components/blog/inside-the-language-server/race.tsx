'use client';

import { useRef } from 'react';
import { between, Control, usePlay } from './play';
import styles from './post.module.css';

/** Medians in ms, over 15 public Sentinel rules, 12 ES|QL rules and 50 YARA files. */
const PAIRS = [
  { what: 'KQL in an editor, from a keystroke to its findings', other: 'Microsoft Kusto Explorer', theirs: 12, ours: 0.58 },
  { what: 'KQL in a browser, checked and coloured', other: 'Microsoft’s JavaScript library', theirs: 23.3, ours: 1 },
  { what: 'KQL on a server, checked and coloured', other: 'Microsoft’s .NET library', theirs: 0.65, ours: 0.36 },
  { what: 'ES|QL in a browser. Elastic’s parser only parses, opentide also checks and colours', other: 'Elastic’s parser', theirs: 0.15, ours: 0.076 },
  { what: 'YARA in an editor, from a keystroke to its findings', other: 'VirusTotal’s language server', theirs: 2.25, ours: 1.41 },
];
const RUN = 6;

const time = (ms: number) => `${ms} ms`;

/** Five races on the same rules. Within a pair, both bars run at the same slowed-down speed. */
export function Race() {
  const root = useRef<HTMLDivElement>(null);
  const play = usePlay(root, RUN + 1);
  const run = between(play.at, 0.5, RUN + 0.5);
  return (
    <div className={styles.panel} ref={root}>
      <ul className={styles.race}>
        {PAIRS.map(({ what, other, theirs, ours }) => (
          <li key={what}>
            <p>{what}</p>
            {[
              { name: 'opentide', ms: ours },
              { name: other, ms: theirs },
            ].map(({ name, ms }, i) => (
              <div key={name} data-ours={i === 0 || undefined}>
                <span>{name}</span>
                <i>
                  <u style={{ width: `${Math.min(run, ms / theirs) * 100}%` }} />
                </i>
                <b style={{ opacity: run >= ms / theirs ? 1 : 0 }}>{time(ms)}</b>
              </div>
            ))}
          </li>
        ))}
      </ul>
      <Control play={play} />
    </div>
  );
}

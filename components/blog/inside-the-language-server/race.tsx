'use client';

import { useRef } from 'react';
import { Controls } from '../figure';
import { between, usePlay } from './play';
import styles from './post.module.css';

/** Medians in ms, over 15 public Sentinel rules, 12 ES|QL rules and 50 YARA files. `times` is theirs over ours. */
const PAIRS = [
  { times: 20, by: 'Microsoft', other: 'Microsoft’s Kusto Explorer', what: 'KQL in an editor, one keystroke', theirs: 12, ours: 0.58 },
  { times: 23, by: 'Microsoft', other: 'Microsoft’s JavaScript library', what: 'KQL in a browser, one query', theirs: 23.3, ours: 1 },
  { times: 56, by: 'Microsoft', other: 'Microsoft’s Kusto Explorer', what: 'KQL in an editor, from a cold start', theirs: 620, ours: 11 },
  { times: 2, by: 'Elastic', other: 'Elastic’s own parser', what: 'ES|QL in a browser, one query. Elastic’s only parses, opentide also checks', theirs: 0.15, ours: 0.076 },
  { times: 1.8, by: 'Microsoft', other: 'Microsoft’s .NET library', what: 'KQL on a server, one query', theirs: 0.65, ours: 0.36 },
  { times: 1.6, by: 'VirusTotal', other: 'VirusTotal’s language server', what: 'YARA in an editor, one keystroke', theirs: 2.25, ours: 1.41 },
];
const EACH = 1.9;
const ENDS = PAIRS.map((_, i) => 0.4 + EACH * (i + 1));

/** How much opentide gets done in the time the vendor's tool needs for one. */
export function Race() {
  const root = useRef<HTMLDivElement>(null);
  const play = usePlay(root, ENDS);
  return (
    <div className={styles.panel} ref={root}>
      <ul className={styles.race}>
        {PAIRS.map(({ times, by, other, what, theirs, ours }, i) => {
          const run = between(play.at, 0.4 + i * EACH, 0.4 + (i + 0.85) * EACH);
          const blocks = Array.from({ length: Math.ceil(times) }, (_, n) => n);
          const now = run * times;
          return (
            <li key={what} data-on={run > 0 || undefined}>
              <p>
                <strong style={{ opacity: run ? 1 : 0 }}>{Number.isInteger(times) ? Math.max(1, Math.floor(now)) : Math.max(1, now).toFixed(1)}×</strong>
                <span>
                  <b>as fast as {other}</b>
                  {what}
                </span>
              </p>
              <div data-ours>
                <span>opentide</span>
                <i>
                  {blocks.map((n) => (
                    <u key={n} style={{ left: `${(n / times) * 100}%`, width: `calc(${(Math.min(1, times - n, Math.max(0, now - n)) / times) * 100}% - 2px)` }} />
                  ))}
                </i>
                <b>{ours} ms</b>
              </div>
              <div>
                <span>{by}</span>
                <i>
                  <u style={{ left: 0, width: `calc(${run * 100}% - 2px)` }} />
                </i>
                <b>{theirs} ms</b>
              </div>
            </li>
          );
        })}
      </ul>
      <Controls player={play} />
    </div>
  );
}

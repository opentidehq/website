'use client';

import { useRef } from 'react';
import { Controls } from '../figure';
import { between, usePlay } from './play';
import styles from './post.module.css';

/** Medians in ms, over 15 public Sentinel rules, 12 ES|QL rules and 50 YARA files. `times` is theirs over ours. */
const PAIRS = [
  { times: 13, by: 'Microsoft', other: 'Microsoft’s Kusto Explorer', what: 'KQL in an editor, one keystroke', theirs: 17.2, ours: 1.29 },
  { times: 27, by: 'Microsoft', other: 'Microsoft’s JavaScript library', what: 'KQL in a browser, one query', theirs: 32.8, ours: 1.23 },
  { times: 63, by: 'Microsoft', other: 'Microsoft’s Kusto Explorer', what: 'KQL in an editor, from a cold start', theirs: 971, ours: 15.3 },
  { times: 2.2, by: 'Elastic', other: 'Elastic’s own parser', what: 'ES|QL in a browser, one query. Elastic’s only parses, opentide also checks', theirs: 0.183, ours: 0.082 },
  { times: 1.5, by: 'Microsoft', other: 'Microsoft’s .NET library', what: 'KQL on a server, one query', theirs: 0.92, ours: 0.62 },
  { times: 1.6, by: 'VirusTotal', other: 'VirusTotal’s language server', what: 'YARA in an editor, one keystroke', theirs: 2.84, ours: 1.82 },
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

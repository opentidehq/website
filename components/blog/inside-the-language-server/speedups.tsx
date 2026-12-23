'use client';

import { useRef } from 'react';
import { between, Control, usePlay } from './play';
import styles from './post.module.css';

/** Before and after one change each, in ms, both measured on the same machine. */
const GAINS = [
  { what: 'Hovering, with 1,000 objects open', was: 73, now: 1 },
  { what: 'Checking and colouring an SPL query', was: 9.6, now: 0.14 },
  { what: 'Suggestions, while the whole repository is checked', was: 408, now: 6 },
  { what: 'A one-line KQL query', was: 0.2915, now: 0.0092 },
  { what: 'A short Falco condition', was: 0.2572, now: 0.013 },
  { what: 'A full Sentinel query', was: 0.9265, now: 0.27 },
];
const EACH = 1.3;

const time = (ms: number) => (ms >= 1 || ms === 0.14 ? `${ms} ms` : `${Math.round(ms * 1000)} µs`);
const times = (n: number) => (n < 10 ? n.toFixed(1) : String(Math.floor(n)));

/** How many times as fast each piece of work became. */
export function SpeedUps() {
  const root = useRef<HTMLDivElement>(null);
  const play = usePlay(root, 0.4 + EACH * GAINS.length);
  return (
    <div className={styles.panel} ref={root}>
      <ul className={styles.gains}>
        {GAINS.map(({ what, was, now }, i) => {
          const share = between(play.at, 0.4 + i * EACH, 0.4 + (i + 0.8) * EACH);
          const ms = was + (now - was) * share;
          return (
            <li key={what} style={{ opacity: share ? 1 : 0.3 }}>
              <strong>{share ? times(was / ms) : 1}×</strong>
              <span>{what}</span>
              <i>
                <u style={{ width: `${(ms / was) * 100}%` }} />
              </i>
              <span>
                {time(was)} before, <b style={{ opacity: share === 1 ? 1 : 0 }}>{time(now)} now</b>
              </span>
            </li>
          );
        })}
      </ul>
      <Control play={play} />
    </div>
  );
}

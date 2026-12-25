'use client';

import { useRef } from 'react';
import { Controls } from '../figure';
import { between, usePlay } from './play';
import styles from './post.module.css';

/** Before and after one change each, in ms, both measured on the same machine. */
const GAINS = [
  { what: 'A key in a rule’s name, with 5,000 objects', was: 478, now: 23, unit: 'ms' },
  { what: 'Hovering, with 1,000 objects open', was: 73, now: 1, unit: 'ms' },
  { what: 'Checking and colouring an SPL query', was: 9.6, now: 0.14, unit: 'ms' },
  { what: 'Suggestions, while the whole repository is checked', was: 408, now: 6, unit: 'ms' },
  { what: 'A one-line KQL query', was: 0.2915, now: 0.0092, unit: 'µs' },
  { what: 'A full Sentinel query', was: 0.9265, now: 0.27, unit: 'µs' },
];
const EACH = 1.3;
const ENDS = GAINS.map((_, i) => 0.4 + EACH * (i + 1));

const time = (ms: number, unit: string) => (unit === 'µs' ? `${Math.round(ms * 1000)} µs` : `${ms < 1 ? ms.toFixed(2) : ms < 10 ? Number(ms.toFixed(1)) : Math.round(ms)} ms`);

/** How long six pieces of work took before one change to opentide, and after it. */
export function SpeedUps() {
  const root = useRef<HTMLDivElement>(null);
  const play = usePlay(root, ENDS);
  return (
    <div className={styles.panel} ref={root}>
      <ul className={styles.gains}>
        {GAINS.map(({ what, was, now, unit }, i) => {
          const share = between(play.at, 0.4 + i * EACH, 0.4 + (i + 0.8) * EACH);
          const ms = was + (now - was) * share;
          return (
            <li key={what} style={{ opacity: share ? 1 : 0.3 }}>
              <span>{what}</span>
              <strong>{time(ms, unit)}</strong>
              <i>
                <u style={{ width: `${(ms / was) * 100}%` }} />
              </i>
              <span>opentide before: {time(was, unit)}</span>
            </li>
          );
        })}
      </ul>
      <Controls player={play} />
    </div>
  );
}

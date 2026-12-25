'use client';

import { useRef } from 'react';
import { Controls } from '../figure';
import { between, clamp, usePlay } from './play';
import styles from './post.module.css';

/** One keystroke in the demo rule, from the server's own trace and the client's clock, in ms. */
const STAGES = [
  { name: 'The key reaches the server and your edit is applied', from: 0, to: 1.1 },
  { name: 'Suggestions for the cursor are sent back', from: 1.1, to: 1.56, first: true },
  { name: 'The query is parsed, walked and checked', from: 1.56, to: 2.06 },
  { name: 'The rest of the rule is checked, against the repository too', from: 2.06, to: 3.37 },
  { name: 'Each finding gets its place, and everything is sent', from: 3.37, to: 3.69 },
];
const END = 3.69;
const SPAN = 4;
const LENGTH = 9;
const FRAME = 1000 / 60;
/** Each stage, then the comparison with a frame. */
const ENDS = [...STAGES.map(({ to }) => (to / END) * LENGTH), LENGTH + 2.4];

/** One keystroke, about two thousand times slower than it happens. */
export function Keystroke() {
  const root = useRef<HTMLDivElement>(null);
  const play = usePlay(root, ENDS);
  const ms = clamp(play.at / LENGTH) * END;
  const frame = between(play.at, LENGTH + 0.5, LENGTH + 1.7);
  return (
    <div className={styles.panel} ref={root}>
      <div className={styles.head}>
        <p className={styles.big}>
          {ms.toFixed(2)}
          <small> ms</small>
        </p>
        <p className={styles.verdict}>since you pressed the key</p>
      </div>
      <ol className={styles.stages}>
        {STAGES.map(({ name, from, to, first }) => (
          <li key={name} data-on={ms > from || undefined}>
            <span>{name}</span>
            <b>{ms >= to ? `${(to - from).toFixed(2)} ms` : ''}</b>
            <i>
              <u data-first={first} style={{ left: `${(from / SPAN) * 100}%`, width: `${((clamp(ms, from, to) - from) / SPAN) * 100}%` }} />
            </i>
          </li>
        ))}
      </ol>
      <div className={styles.frame} style={{ opacity: frame ? 1 : 0 }}>
        <p>Your screen draws its next picture every 16.7 ms. The whole answer fits in here:</p>
        <i>
          <u style={{ width: `${(END / FRAME) * 100 * frame}%` }} />
        </i>
      </div>
      <Controls player={play} />
    </div>
  );
}

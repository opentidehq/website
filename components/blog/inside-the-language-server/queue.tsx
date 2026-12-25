'use client';

import { useRef } from 'react';
import { Controls } from '../figure';
import { between, usePlay } from './play';
import styles from './post.module.css';

/** Where the big job, the key press and the suggestions are, in percent of the row. */
const PRESS = 34;
const OLD_END = 84;
const NEW_GAP = 7;
const ENDS = [4.8, 10];

/** The same key press while the whole repository is being checked: at the back of the queue, then at the front. */
export function Queue() {
  const root = useRef<HTMLDivElement>(null);
  const play = usePlay(root, ENDS);
  const old = between(play.at, 0.4, 4.4) * 94;
  const now = between(play.at, 5.2, 9.4) * 94;
  const width = (from: number, to: number, at: number) => `${Math.max(0, Math.min(at, to) - from)}%`;
  return (
    <div className={styles.panel} ref={root}>
      <div className={styles.lane}>
        <p>
          <b>opentide 0.28.1</b> The suggestions wait for the big job to end.
        </p>
        <p className={styles.result} style={{ opacity: old > OLD_END + 4 ? 1 : 0 }}>
          up to 3 s
        </p>
        <div className={styles.rail}>
          <i style={{ left: 0, width: width(0, OLD_END, old) }}>Whole repository</i>
          <u style={{ left: `${OLD_END + 1}%`, width: width(OLD_END + 1, OLD_END + 6, old) }} />
          <s style={{ left: `${PRESS}%`, opacity: old >= PRESS ? 1 : 0 }}>Ctrl+Space</s>
        </div>
      </div>
      <div className={styles.lane}>
        <p>
          <b>opentide 1.5.2</b> The big job steps aside, then carries on.
        </p>
        <p className={styles.result} style={{ opacity: now > PRESS + NEW_GAP ? 1 : 0 }}>
          usually 2 to 5 ms
        </p>
        <div className={styles.rail}>
          <i style={{ left: 0, width: width(0, PRESS, now) }}>Whole</i>
          <u style={{ left: `${PRESS + 1}%`, width: width(PRESS + 1, PRESS + NEW_GAP - 1, now) }} />
          <i style={{ left: `${PRESS + NEW_GAP}%`, width: width(PRESS + NEW_GAP, OLD_END + NEW_GAP, now) }}>repository</i>
          <s style={{ left: `${PRESS}%`, opacity: now >= PRESS ? 1 : 0 }}>Ctrl+Space</s>
        </div>
      </div>
      <Controls player={play} />
    </div>
  );
}

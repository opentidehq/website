'use client';

import { useRef } from 'react';
import { Controls } from '../figure';
import { useDrawingAway } from './away';
import { CAUGHT, drawCurrent, ENDS, STARTS, TOOK, TOTAL, VENDORS, WRONG } from './corpus.current';
import { clamp, usePlay } from './play';
import styles from './post.module.css';

/** Every public query is a stroke in the current. The ones with a real mistake are pulled out of it. */
export function Corpus() {
  const root = useRef<HTMLDivElement>(null);
  const sea = useRef<HTMLDivElement>(null);
  const view = (at: number) => {
    const seconds = clamp(at - 0.8, 0, TOOK);
    const met = (seconds / TOOK) * TOTAL;
    return [Math.round(met), seconds.toFixed(1), CAUGHT.filter((i) => i < met).length, VENDORS.map((_, i) => met > STARTS[i])] as const;
  };
  const play = usePlay(root, ENDS, view);
  const [read, took, caught, reached] = view(play.at);

  useDrawingAway(sea, play, () => new Worker(new URL('./corpus.worker.js', import.meta.url), { type: 'module' }), drawCurrent);

  return (
    <div className={styles.panel} ref={root}>
      <div className={styles.head}>
        <p className={styles.big}>{read.toLocaleString('en')}</p>
        <p className={styles.verdict}>
          public queries checked in {took} seconds. <strong data-sun>{caught} rules with a real mistake.</strong>
        </p>
      </div>
      <div ref={sea} className={styles.sea} role="img" aria-label={`${TOTAL} strokes, one for each query. ${WRONG} of them are caught.`} />
      <ul className={styles.vendors}>
        {VENDORS.map(({ name, count, wrong }, i) => (
          <li key={name} data-on={reached[i] || undefined}>
            <b>{name}</b>
            <span>{count.toLocaleString('en')} queries</span>
            <span>{wrong ? `${wrong} with a mistake` : 'none found'}</span>
          </li>
        ))}
      </ul>
      <Controls player={play} />
    </div>
  );
}

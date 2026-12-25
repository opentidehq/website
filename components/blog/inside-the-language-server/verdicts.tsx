'use client';

import { useRef } from 'react';
import { SKY, SUN } from '../python-to-rust/stage';
import { Controls } from '../figure';
import { between, usePlay, useDrawing } from './play';
import styles from './post.module.css';

/** The night of 21 December 2026: queries judged by both, and how many got two answers. */
const JUDGES = [
  { name: 'KQL', by: 'Microsoft’s Kusto library', count: 346, differ: 5 },
  { name: 'ES|QL', by: 'Elastic’s parser', count: 605, differ: 2 },
  { name: 'EQL', by: 'Elastic’s grammar', count: 1181, differ: 3 },
  { name: 'Kibana KQL', by: 'Kibana’s grammar', count: 988, differ: 0 },
  { name: 'Lucene', by: 'Apache Lucene', count: 407, differ: 3 },
  { name: 'SPL', by: 'a real Splunk server', count: 306, differ: 1 },
  { name: 'Falco', by: 'Falco itself', count: 364, differ: 16 },
  { name: 'Datadog', by: 'Datadog’s VRL parser', count: 2939, differ: 18 },
  { name: 'Sigma', by: 'pySigma', count: 3839, differ: 2 },
];
const TOTAL = JUDGES.reduce((sum, { count }) => sum + count, 0);
const DIFFER = JUDGES.reduce((sum, { differ }) => sum + differ, 0);

/** Every query's place in the matrix, language after language, with the ones that differ spread out in theirs. */
const ODD: number[] = [];
const STARTS: number[] = [];
JUDGES.reduce((start, { count, differ }) => {
  STARTS.push(start);
  for (let i = 0; i < differ; i++) ODD.push(start + Math.floor(((i + 0.5) * count) / differ + ((i * 7) % 5)));
  return start + count;
}, 0);

const LENGTH = 11;
/** A language at a time. */
const ENDS = JUDGES.map(({ count }, i) => (i === JUDGES.length - 1 ? LENGTH : 0.4 + ((STARTS[i] + count) / TOTAL) * (LENGTH - 1.4)));

/** One square for each query that opentide and the vendor's own parser both judged. */
export function Verdicts() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const count = (at: number) => Math.round(between(at, 0.4, LENGTH - 1) * TOTAL);
  const play = usePlay(root, ENDS, count);
  const judged = count(play.at);
  const odd = ODD.filter((i) => i < judged).length;
  const now = play.done ? -1 : STARTS.findLastIndex((start) => start <= judged);

  useDrawing(canvas, play, (g, width, height, at) => {
    const judged = count(at);
    let columns = 1;
    while ((width / columns) * Math.ceil(TOTAL / columns) > height) columns++;
    const cell = width / columns;
    const size = cell - (width < 500 ? 0.8 : 1.6);
    const fill = (colour: string, from: number, to: number) => {
      g.fillStyle = colour;
      g.beginPath();
      for (let i = from; i < to; i++) g.rect((i % columns) * cell, Math.floor(i / columns) * cell, size, size);
      g.fill();
    };
    fill('rgba(255,255,255,.13)', judged, TOTAL);
    // Every other language a little lighter, so that the groups can be told apart.
    JUDGES.forEach(({ count }, i) => fill(i % 2 ? SKY : '#7f96f5', STARTS[i], Math.min(judged, STARTS[i] + count)));
    g.fillStyle = SUN;
    g.beginPath();
    for (const i of ODD) {
      if (i >= judged) break;
      const grow = Math.max(1.5, cell * 0.28);
      g.rect((i % columns) * cell - grow, Math.floor(i / columns) * cell - grow, size + 2 * grow, size + 2 * grow);
    }
    g.fill();
  }, count);

  return (
    <div className={styles.panel} ref={root}>
      <div className={styles.head}>
        <p className={styles.big}>{judged.toLocaleString('en')}</p>
        <p className={styles.verdict}>
          queries judged twice. <strong data-sun>{odd} got two different answers.</strong>
        </p>
      </div>
      <canvas ref={canvas} className={styles.field} role="img" aria-label={`${TOTAL} squares, one for each query. ${DIFFER} are yellow.`} />
      <ul className={styles.judges}>
        {JUDGES.map(({ name, by, count, differ }, i) => (
          <li key={name} data-on={(now < 0 ? play.done : i <= now) || undefined}>
            <b>{name}</b>
            <span>{by}</span>
            <span>
              {differ} of {count.toLocaleString('en')} differ
            </span>
          </li>
        ))}
      </ul>
      <Controls player={play} />
    </div>
  );
}

'use client';

import { useRef } from 'react';
import { SKY, SUN } from '../python-to-rust/stage';
import { Controls } from '../figure';
import { between, clamp, usePlay, useDrawing } from './play';
import { ease, mix, part, RED } from './strokes';
import styles from './post.module.css';

/** The queries of four public repositories on 25 December 2026, and the rules with a mistake that was confirmed by hand. */
const VENDORS = [
  { name: 'Microsoft', count: 5303, wrong: 6 },
  { name: 'Splunk', count: 2261, wrong: 0 },
  { name: 'Elastic', count: 2419, wrong: 24 },
  { name: 'Google', count: 953, wrong: 0 },
];
const TOTAL = VENDORS.reduce((sum, { count }) => sum + count, 0);
const WRONG = VENDORS.reduce((sum, { wrong }) => sum + wrong, 0);
const KINDS = [
  { count: 21, what: 'A wildcard where it is only a character', code: 'args in ("-o*", "--output*")' },
  { count: 4, what: 'A value this field never has', code: 'TargetUserType != "NonInteractive"' },
  { count: 2, what: 'A backslash that turns into a tab or a line end', code: '"C:\\tools\\new"' },
  { count: 2, what: 'A query that Kusto refuses', code: 'two queries in one rule' },
  { count: 1, what: 'A number compared as text', code: 'user.id >= 1000' },
];
/** How long `opentide validate query` took for all of them: the sweep runs in real time. */
const TOOK = 2.6;
const ENDS = [0.8 + TOOK + 0.8, 7.6, 11];

/** Which of the strokes are caught: spread over each vendor's part. */
const CAUGHT: number[] = [];
const STARTS: number[] = [];
VENDORS.reduce((start, { count, wrong }) => {
  STARTS.push(start);
  for (let n = 0; n < wrong; n++) CAUGHT.push(start + Math.floor(((n + 0.2 + part(n, 9) * 0.6) / wrong) * count));
  return start + count;
}, 0);

/** Every public query is a stroke in the current. The ones with a real mistake are pulled out of it. */
export function Corpus() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const play = usePlay(root, ENDS);
  const { at } = play;
  const seconds = clamp(at - 0.8, 0, TOOK);
  const swept = seconds / TOOK;
  const kinds = between(at, ENDS[1] - 0.4, ENDS[2] - 0.6) * KINDS.length;

  useDrawing(canvas, (g, width, height) => {
    // Column by column, so that the four vendors lie side by side along the current.
    const rows = Math.max(12, Math.round(Math.sqrt((TOTAL * height) / width) * 0.86));
    const columns = Math.ceil(TOTAL / rows);
    const [dx, dy] = [width / columns, height / rows];
    const long = Math.max(3, dx * 0.95);
    const drift = at * 0.5;
    const spot = (i: number) => {
      const x = (Math.floor(i / rows) + 0.5 + (part(i, 1) - 0.5) * 0.9) * dx;
      const v = (i % rows) / rows;
      const swell = Math.sin(x * 0.011 + v * 2.6 - drift) * 0.6 + Math.sin(x * 0.023 - v * 4 - drift * 1.4) * 0.4;
      return { x, y: height * 0.08 + ((i % rows) + 0.5) * dy * 0.84 + swell * height * 0.07, lean: (Math.cos(x * 0.011 + v * 2.6 - drift) * 0.6 * 0.011 + Math.cos(x * 0.023 - v * 4 - drift * 1.4) * 0.4 * 0.023) * height * 0.07 };
    };
    g.lineCap = 'round';
    g.lineWidth = Math.max(1, Math.min(1.7, dy * 0.4));
    const edge = swept * columns * dx;
    const strokes = [new Path2D(), new Path2D(), new Path2D()];
    let vendor = 0;
    for (let i = 0; i < TOTAL; i++) {
      if (i >= (STARTS[vendor + 1] ?? TOTAL)) vendor++;
      const { x, y, lean } = spot(i);
      const path = strokes[x > edge ? 0 : 1 + (vendor % 2)];
      path.moveTo(x - long / 2, y - (lean * long) / 2);
      path.lineTo(x + long / 2, y + (lean * long) / 2);
    }
    const out = ease(between(at, ENDS[0], ENDS[0] + 1.2));
    ['rgba(174,188,255,.28)', SKY, '#7f96f5'].forEach((colour, n) => {
      g.globalAlpha = n ? mix(1, 0.6, out) : 1;
      g.strokeStyle = colour;
      g.stroke(strokes[n]);
    });
    g.globalAlpha = 1;
    // A mistake is a stroke that turns: red when it is met, yellow once it is caught.
    CAUGHT.forEach((i, n) => {
      const { x, y } = spot(i);
      if (x > edge) return;
      const k = ease(between(at, ENDS[0] + n * 0.05, ENDS[0] + n * 0.05 + 0.5));
      const r = mix(4, width < 560 ? 5.5 : 8, k);
      g.fillStyle = '#001489';
      g.beginPath();
      g.arc(x, y, r + 3, 0, 7);
      g.fill();
      g.strokeStyle = k ? SUN : RED;
      g.lineWidth = mix(3, 3.5, k);
      g.beginPath();
      g.arc(x, y, r, at * 5 + n, at * 5 + n + mix(3.4, 2 * Math.PI, k));
      g.stroke();
    });
  });

  return (
    <div className={styles.panel} ref={root}>
      <div className={styles.head}>
        <p className={styles.big}>{Math.round(swept * TOTAL).toLocaleString('en')}</p>
        <p className={styles.verdict}>
          public queries checked in {seconds.toFixed(1)} seconds. <strong data-sun>{CAUGHT.filter((i) => i < swept * TOTAL).length} rules with a real mistake.</strong>
        </p>
      </div>
      <canvas ref={canvas} className={styles.sea} role="img" aria-label={`${TOTAL} strokes, one for each query. ${WRONG} of them are caught.`} />
      <ul className={styles.vendors}>
        {VENDORS.map(({ name, count, wrong }, i) => (
          <li key={name} data-on={swept * TOTAL > STARTS[i] || undefined}>
            <b>{name}</b>
            <span>{count.toLocaleString('en')} queries</span>
            <span>{wrong ? `${wrong} with a mistake` : 'none found'}</span>
          </li>
        ))}
      </ul>
      <ul className={styles.kinds}>
        {KINDS.map(({ count, what, code }, i) => (
          <li key={what} data-on={kinds > i || undefined}>
            <strong>{count}</strong>
            <span>{what}</span>
            <code>{code}</code>
          </li>
        ))}
      </ul>
      <Controls player={play} />
    </div>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { mountStrokes } from '@/lib/motion/strokes';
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
/** How long `opentide validate query` took for all of them: the sweep runs in real time. */
const TOOK = 2.6;
const ENDS = [0.8 + TOOK + 0.8, 7.6];

/** Which of the strokes are caught: spread over each vendor's part. */
const CAUGHT: number[] = [];
const STARTS: number[] = [];
VENDORS.reduce((start, { count, wrong }) => {
  STARTS.push(start);
  for (let n = 0; n < wrong; n++) CAUGHT.push(start + Math.floor(((n + 0.2 + part(n, 9) * 0.6) / wrong) * count));
  return start + count;
}, 0);

/** How far each stroke lies from the middle of its column. */
const ASIDE = Float64Array.from({ length: TOTAL }, (_, i) => (part(i, 1) - 0.5) * 0.9);

/** Every public query is a stroke in the current. The ones with a real mistake are pulled out of it. */
export function Corpus() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = (at: number) => {
    const seconds = clamp(at - 0.8, 0, TOOK);
    const met = (seconds / TOOK) * TOTAL;
    return [Math.round(met), seconds.toFixed(1), CAUGHT.filter((i) => i < met).length, VENDORS.map((_, i) => met > STARTS[i])] as const;
  };
  const play = usePlay(root, ENDS, view);
  const [read, took, caught, reached] = view(play.at);
  // Eleven thousand strokes a frame are for the graphics card: it draws them behind the rest.
  const field = useRef<{ card: ReturnType<typeof mountStrokes>; size: string; groups: number[][] } | null>(null);
  const [cards, setCards] = useState(0);
  useEffect(() => {
    const gone = new AbortController();
    const card = mountStrokes(canvas.current!, styles.strokes, gone.signal, () => setCards((n) => n + 1));
    field.current = { card, size: '', groups: [[], [], []] };
    return () => gone.abort();
  }, []);

  const draw = (g: CanvasRenderingContext2D, width: number, height: number, at: number) => {
    const swept = clamp(at - 0.8, 0, TOOK) / TOOK;
    // Column by column, so that the four vendors lie side by side along the current.
    const rows = Math.max(12, Math.round(Math.sqrt((TOTAL * height) / width) * 0.86));
    const columns = Math.ceil(TOTAL / rows);
    const [dx, dy] = [width / columns, height / rows];
    const long = Math.max(3, dx * 0.95);
    const drift = at * 0.5;
    const spot = (i: number) => {
      const x = (Math.floor(i / rows) + 0.5 + ASIDE[i]) * dx;
      const v = (i % rows) / rows;
      const swell = Math.sin(x * 0.011 + v * 2.6 - drift) * 0.6 + Math.sin(x * 0.023 - v * 4 - drift * 1.4) * 0.4;
      return { x, y: height * 0.08 + ((i % rows) + 0.5) * dy * 0.84 + swell * height * 0.07, lean: (Math.cos(x * 0.011 + v * 2.6 - drift) * 0.6 * 0.011 + Math.cos(x * 0.023 - v * 4 - drift * 1.4) * 0.4 * 0.023) * height * 0.07 };
    };
    const edge = swept * columns * dx;
    const { card, groups } = field.current!;
    const ratio = g.getTransform().a;
    if (field.current!.size !== (field.current!.size = `${width} ${height} ${ratio}`)) card.size(width, height, ratio);
    const ends = [0, 0, 0];
    let vendor = 0;
    for (let i = 0; i < TOTAL; i++) {
      if (i >= (STARTS[vendor + 1] ?? TOTAL)) vendor++;
      const { x, y, lean } = spot(i);
      const kind = x > edge ? 0 : 1 + (vendor % 2);
      const points = groups[kind];
      points[ends[kind]++] = x - long / 2;
      points[ends[kind]++] = y - (lean * long) / 2;
      points[ends[kind]++] = x + long / 2;
      points[ends[kind]++] = y + (lean * long) / 2;
    }
    const out = ease(between(at, ENDS[0], ENDS[0] + 1.2));
    card.begin();
    [SKY, SKY, '#7f96f5'].forEach((colour, kind) => {
      groups[kind].length = ends[kind];
      card.group(groups[kind], colour, kind ? mix(1, 0.6, out) : 0.28, Math.max(1, Math.min(1.7, dy * 0.4)));
    });
    // A mistake is a stroke that turns: red when it is met, yellow once it is caught.
    g.lineCap = 'round';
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
  };
  useDrawing(canvas, play, draw, (at) => [at, cards]);

  return (
    <div className={styles.panel} ref={root}>
      <div className={styles.head}>
        <p className={styles.big}>{read.toLocaleString('en')}</p>
        <p className={styles.verdict}>
          public queries checked in {took} seconds. <strong data-sun>{caught} rules with a real mistake.</strong>
        </p>
      </div>
      <div className={styles.sea}>
        <canvas ref={canvas} role="img" aria-label={`${TOTAL} strokes, one for each query. ${WRONG} of them are caught.`} />
      </div>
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

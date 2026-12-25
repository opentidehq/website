'use client';

import { useRef } from 'react';
import { SUN } from '../python-to-rust/stage';
import { Controls } from '../figure';
import { between, clamp, usePlay, useDrawing } from './play';
import { part } from './strokes';
import styles from './post.module.css';

/** Seconds of a whole `opentide validate` of 5,000 objects, with that many cores. */
const RUNS = [
  { cores: 1, took: 1.14 },
  { cores: 2, took: 0.74 },
  { cores: 4, took: 0.51 },
];
const FROM = 0.6;
const ENDS = [FROM + 0.51, FROM + 0.74, FROM + 2.4];
const OBJECTS = 5000;
/** Objects are handed out in small batches. */
const BATCH = 20;
const BATCHES = OBJECTS / BATCH;
const COLOURS = [SUN, '#aebcff', '#6f8bff', '#ffffff'];

interface Job {
  core: number;
  /** Shares of the whole run, from 0 to 1. */
  from: number;
  to: number;
}

/**
 * Who checks which batch, and when, the way work stealing goes: every core starts on a stretch of
 * its own, and one that runs out takes the back half of the longest stretch that is left.
 */
function share(cores: number): Job[] {
  const jobs: Job[] = [];
  const stretches = Array.from({ length: cores }, (_, core) => ({ next: Math.round((core * BATCHES) / cores), end: Math.round(((core + 1) * BATCHES) / cores), clock: 0 }));
  for (let done = 0; done < BATCHES; done++) {
    const core = stretches.reduce((first, { clock }, i) => (clock < stretches[first].clock ? i : first), 0);
    const mine = stretches[core];
    if (mine.next === mine.end) {
      const longest = stretches.reduce((a, b) => (b.end - b.next > a.end - a.next ? b : a));
      const middle = Math.floor((longest.next + longest.end) / 2);
      [mine.next, mine.end] = [middle, longest.end];
      longest.end = middle;
    }
    const batch = mine.next++;
    // Some stretches of the repository hold longer rules than others.
    const cost = 0.5 + part(batch, 3) + (Math.floor(batch / 40) % 3) * 0.5;
    jobs[batch] = { core, from: mine.clock, to: mine.clock + cost };
    mine.clock += cost;
  }
  const last = Math.max(...stretches.map(({ clock }) => clock));
  return jobs.map(({ core, from, to }) => ({ core, from: from / last, to: to / last }));
}
const SHARES = RUNS.map(({ cores }) => share(cores));

function Field({ jobs, done }: { jobs: Job[]; done: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useDrawing(canvas, (g, width, height) => {
    const columns = Math.max(20, Math.round(Math.sqrt((OBJECTS * width) / height / 2.2) / BATCH) * BATCH);
    const rows = Math.ceil(OBJECTS / columns);
    const [dx, dy] = [width / columns, height / rows];
    g.lineWidth = Math.min(2.4, dy * 0.55);
    const path = [...COLOURS, ''].map(() => new Path2D());
    jobs.forEach(({ core, from, to }, batch) => {
      const checked = clamp((done - from) / (to - from)) * BATCH;
      for (let n = 0; n < BATCH; n++) {
        const i = batch * BATCH + n;
        const [x, y] = [(i % columns) * dx, (Math.floor(i / columns) + 0.5) * dy];
        const into = path[n < checked ? core : COLOURS.length];
        into.moveTo(x + dx * 0.12, y);
        into.lineTo(x + dx * 0.88, y);
      }
    });
    path.forEach((strokes, i) => {
      g.strokeStyle = COLOURS[i] ?? 'rgba(174,188,255,.22)';
      g.stroke(strokes);
    });
  });
  return <canvas ref={canvas} aria-hidden="true" />;
}

/** The same 5,000 objects with one, two and four cores, side by side and in real time. */
export function Cores() {
  const root = useRef<HTMLDivElement>(null);
  const play = usePlay(root, ENDS);
  const seconds = Math.max(0, play.at - FROM);
  return (
    <div className={styles.panel} ref={root}>
      <ul className={styles.cores}>
        {RUNS.map(({ cores, took }, i) => (
          <li key={cores} data-done={seconds >= took || undefined}>
            <span>{cores === 1 ? '1 core' : `${cores} cores`}</span>
            <Field jobs={SHARES[i]} done={between(seconds, 0, took)} />
            <strong>
              {Math.min(seconds, took).toFixed(2)}&nbsp;<small>s</small>
            </strong>
          </li>
        ))}
      </ul>
      <Controls player={play} />
    </div>
  );
}

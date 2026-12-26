'use client';

import { useRef } from 'react';
import { SKY, SUN } from '../python-to-rust/stage';
import { Controls } from '../figure';
import { between, clamp, usePlay, useDrawing, type Play } from './play';
import { mix, part } from './strokes';
import styles from './post.module.css';

/** Before and after one change each, in ms, both measured on the same machine. */
const GAINS = [
  { what: 'Hovering, with 1,000 objects open', was: 73, now: 1, unit: 'ms' },
  { what: 'Checking and colouring an SPL query', was: 9.6, now: 0.14, unit: 'ms' },
  { what: 'A one-line KQL query', was: 0.2915, now: 0.0092, unit: 'µs' },
  { what: 'A full Sentinel query', was: 0.9265, now: 0.27, unit: 'µs' },
];
const EACH = 1.7;
const ENDS = GAINS.map((_, i) => 0.6 + EACH * (i + 1) + 0.5);
const COLUMNS = 20;
const ROWS = 15;

const time = (ms: number, unit: string) => (unit === 'µs' ? `${Math.round(ms * 1000)}\u00a0µs` : `${ms < 1 ? ms.toFixed(2) : ms < 10 ? Number(ms.toFixed(1)) : Math.round(ms)}\u00a0ms`);

/** 300 grains are the time it took. The ones that were not needed run out, and what stays is the time it takes. */
function Sand({ stays, from, play }: { stays: number; from: number; play: Play }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useDrawing(canvas, play, (g, width, height, now) => {
    const at = now - from;
    const cell = Math.min(width / COLUMNS, height / (ROWS + 3));
    const size = cell * 0.62;
    const floor = height;
    const kept = Math.max(1, Math.round(stays * COLUMNS * ROWS));
    // One shape for each colour, drawn once: a call for each grain is slow in Safari.
    const lay = new Path2D();
    const falls = new Path2D();
    const lies = new Path2D();
    // Every grain runs out through the floor, from the bottom up. The last ones land on it and stay.
    for (let i = 0; i < COLUMNS * ROWS; i++) {
      const row = Math.floor(i / COLUMNS);
      const column = i % COLUMNS;
      const last = COLUMNS * ROWS - 1 - i;
      const keeps = last < kept;
      // Where it lay stays visible, so the time it took before can still be compared.
      lay.rect(column * cell, floor - (row + 1) * cell, size, size);
      const start = 0.05 + (row / ROWS) * 0.75 + part(i, 1) * 0.12;
      const fallen = Math.max(0, at - start);
      let x = column * cell;
      let y = floor - (row + 1) * cell;
      if (keeps) {
        const k = between(at, start, start + 0.4);
        // The grains that stay settle at the left, row by row.
        x = mix(x, (last % COLUMNS) * cell, k);
        y = mix(y, floor - (Math.floor(last / COLUMNS) + 1) * cell, k * k);
      } else {
        y += 900 * fallen * fallen + 30 * fallen;
        x += (part(i, 2) - 0.5) * 40 * fallen;
        if (y > floor + cell) continue;
      }
      (keeps ? lies : falls).rect(x, y, size, size);
    }
    g.fillStyle = 'rgba(174,188,255,.15)';
    g.fill(lay);
    g.fillStyle = SKY;
    g.fill(falls);
    g.fillStyle = SUN;
    g.fill(lies);
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.fillRect(0, floor - 1, COLUMNS * cell, 1);
  }, (now, width, height) => {
    // Nothing moves before 0.05 s, or once the last grain has started and has then either fallen
    // out of the picture or come to rest (0.4 s).
    const cell = Math.min(width / COLUMNS, height / (ROWS + 3));
    const falling = (Math.sqrt(30 * 30 + 3600 * (ROWS + 1) * cell) - 30) / 1800;
    return clamp(now - from, 0.05, 0.05 + 0.75 + 0.12 + Math.max(0.4, falling));
  });
  return <canvas ref={canvas} aria-hidden="true" />;
}

/** How long four pieces of work took before one change to opentide, and after it. */
export function SpeedUps() {
  const root = useRef<HTMLDivElement>(null);
  const times = (at: number) => GAINS.map(({ was, now, unit }, i) => time(was + (now - was) * between(at, 0.6 + i * EACH + 0.05, 0.6 + i * EACH + 1.2), unit));
  const play = usePlay(root, ENDS, times);
  const shown = times(play.at);
  return (
    <div className={styles.panel} ref={root}>
      <ul className={styles.gains}>
        {GAINS.map(({ what, was, now, unit }, i) => (
          <li key={what}>
            <span>{what}</span>
            <Sand stays={now / was} from={0.6 + i * EACH} play={play} />
            <strong>{shown[i]}</strong>
            <span>was {time(was, unit)}</span>
          </li>
        ))}
      </ul>
      <Controls player={play} />
    </div>
  );
}

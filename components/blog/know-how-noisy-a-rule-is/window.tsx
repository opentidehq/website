'use client';

import { useEffect, useRef } from 'react';
import { Controls, usePlayer } from '../figure';
import { SKY, SUN, useStage, type Stage } from '../python-to-rust/stage';
import { ATTEMPTS, TIMES } from './log';
import { DAY, DAYS, HOUR, MINUTE, replay } from './replay';
import styles from './post.module.css';

const EVERY = 5 * MINUTE;
const READS = HOUR / EVERY;
const LINE = 10;
const RUNS_A_DAY = DAY / EVERY;
/** 22 December, 20:00 to midnight: nine addresses came by, and one of them stopped at nine attempts. */
const FROM = 13 * DAY + 20 * HOUR;
const COLUMNS = (4 * HOUR) / EVERY;

/** For each address of those four hours, its attempts in each five minutes. */
const ROWS = (() => {
  const rows = new Map<number, number[]>();
  for (const { at, from } of ATTEMPTS) {
    if (at < FROM || at >= FROM + COLUMNS * EVERY) continue;
    if (!rows.has(from)) rows.set(from, Array<number>(COLUMNS).fill(0));
    rows.get(from)![Math.floor((at - FROM) / EVERY)]++;
  }
  return [...rows.values()];
})();
/** What a run adds up: the twelve slices before it. */
const reads = (row: number[], run: number) => row.slice(Math.max(0, run - READS), run).reduce((sum, n) => sum + n, 0);

const ALL = replay(TIMES, { every: EVERY, window: HOUR, atLeast: LINE });
/** Every run of the two weeks, and how many alerts it raises. */
const RUNS = Array.from({ length: DAYS * RUNS_A_DAY }, (_, run) => {
  const now = run * EVERY;
  let alerts = 0;
  for (const from of ALL.caught) if (TIMES.get(from)!.filter((at) => at >= now - HOUR && at < now).length >= LINE) alerts++;
  return alerts;
});

const SAYS = [
  ['Ask once', 'The platform returns how many attempts each address made in every five minutes.'],
  ['Slide the window', 'Each run adds up the hour before it. At ten attempts or more, it raises an alert.'],
  ['Do it for every run', '4,032 runs in two weeks, from 19 queries. They raise 426 alerts.'],
] as const;
const HOLDS = [4000, 15000];
const clock = (run: number) => `${20 + Math.floor((run * 5) / 60)}:${String((run * 5) % 60).padStart(2, '0')}`;

/** The mechanism: counts in slices, a window that slides over them, and an alert for each run over the line. */
export function Window() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = usePlayer(root, HOLDS);
  const { step, moves, visit } = player;
  const shared = useRef<{ step: number; moves: boolean; visit: number; stage: Stage | null }>({ step: 0, moves: false, visit: 0, stage: null });
  useEffect(() => {
    Object.assign(shared.current, { step, moves, visit });
    shared.current.stage?.wake();
  }, [step, moves, visit]);

  useStage(canvas, (g, stage) => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const family = getComputedStyle(canvas.current!).fontFamily;
    shared.current.stage = stage;
    let W = 0;
    let H = 0;
    let turn = 0;
    /** How far each part has come: the slices, the run, the two weeks. */
    let filled = calm ? 1 : 0;
    let run = calm ? COLUMNS : 0;
    let weeks = calm ? 1 : 0;
    return {
      resize(width, height) {
        W = width;
        H = height;
      },
      frame(seconds) {
        const now = shared.current;
        // Each step starts where the one before it ends.
        if (turn !== now.visit) {
          turn = now.visit;
          filled = now.step > 0 ? 1 : 0;
          run = now.step > 1 ? COLUMNS : 0;
          weeks = 0;
        }
        if (calm) {
          filled = 1;
          run = now.step > 0 ? COLUMNS : 0;
          weeks = now.step > 1 ? 1 : 0;
        } else if (now.moves) {
          filled = Math.min(1, filled + seconds / 2.2);
          // Slow over the first alert, then faster.
          if (now.step === 1) run = Math.min(COLUMNS, run + seconds * (run < 14 ? 2.2 : 5));
          if (now.step === 2) {
            run = COLUMNS;
            weeks = Math.min(1, weeks + seconds / 3.5);
          }
        }

        const small = W < 560;
        const font = (weight: number, size: number) => `${weight} ${size}px ${family}`;
        const pitch = W / COLUMNS;
        const top = 30;
        const row = small ? 27 : 30;
        const foot = top + ROWS.length * row;
        g.clearRect(0, 0, W, H);

        // The grid of slices.
        g.fillStyle = 'rgba(255,255,255,.09)';
        for (let r = 0; r < ROWS.length; r++) for (let c = 0; c < COLUMNS; c++) g.fillRect(c * pitch, top + r * row + 3, pitch - 1.5, row - 6);
        g.textAlign = 'left';
        g.font = font(500, small ? 12.5 : 14);
        g.fillStyle = 'rgba(255,255,255,.78)';
        for (let hour = 0; hour < 4; hour++) g.fillText(`${20 + hour}:00`, hour * READS * pitch, foot + 20);

        const at = Math.floor(run);
        if (run > 0 && run < COLUMNS) {
          const left = Math.max(0, (at - READS) * pitch);
          g.fillStyle = 'rgba(255,255,255,.17)';
          g.fillRect(left, top - 4, at * pitch - left, foot - top + 8);
          g.fillStyle = '#fff';
          g.fillRect(at * pitch - 1, top - 4, 2, foot - top + 8);
          g.font = font(600, small ? 13 : 14.5);
          const says = `The run at ${clock(at)}`;
          g.fillText(says, Math.max(0, Math.min(at * pitch, W) - g.measureText(says).width), 16);
        }
        ROWS.forEach((slices, r) => {
          const y = top + r * row + 3;
          slices.forEach((n, c) => {
            // An alert stands at the run that raises it.
            if (c > 0 && c <= at && reads(slices, c) >= LINE) {
              g.fillStyle = SUN;
              g.fillRect(c * pitch, y, pitch - 1.5, row - 6);
            }
          });
          slices.forEach((n, c) => {
            if (!n || c / COLUMNS > filled) return;
            g.fillStyle = SKY;
            // Where a run raises an alert in a slice that has attempts of its own, both show.
            g.fillRect(c * pitch, y, pitch - 1.5, c <= at && reads(slices, c) >= LINE ? (row - 6) / 2 : row - 6);
            // The count is written before its slice, where no alert can be.
            if (slices[c - 1]) return;
            g.fillStyle = '#fff';
            g.font = font(620, small ? 13 : 15);
            g.textAlign = 'right';
            g.fillText(String(slices[c + 1] ? n + slices[c + 1] : n), c * pitch - 5, y + row / 2 + 2);
            g.textAlign = 'left';
          });
        });

        // Two weeks: a line for each day, and a mark for each of its runs that raises an alert.
        if (weeks > 0) {
          const head = foot + 44;
          const gutter = small ? 24 : 54;
          const line = (H - head) / DAYS;
          const wide = (W - gutter) / RUNS_A_DAY;
          g.font = font(500, small ? 11.5 : 13);
          for (let day = 0; day < DAYS; day++) {
            const y = head + day * line;
            g.fillStyle = 'rgba(255,255,255,.78)';
            g.fillText(small ? String(9 + day) : `${9 + day} Dec`, 0, y + line - 4);
            g.fillStyle = 'rgba(255,255,255,.09)';
            g.fillRect(gutter, y + 1, W - gutter, line - 2.5);
          }
          const until = weeks * RUNS.length;
          g.fillStyle = SUN;
          RUNS.forEach((alerts, i) => {
            if (!alerts || i > until) return;
            // Taller for more alerts from one run; four or more fill the line.
            const tall = (line - 2.5) * Math.min(1, 0.4 + alerts * 0.15);
            g.fillRect(gutter + (i % RUNS_A_DAY) * wide, head + Math.floor(i / RUNS_A_DAY) * line + line - 1.5 - tall, Math.max(1, wide), tall);
          });
          g.strokeStyle = '#fff';
          g.lineWidth = 1.5;
          g.strokeRect(gutter + 20 * 12 * wide, head + 13 * line, 4 * 12 * wide - 1, line - 1);
        }
        const still = now.step === 0 ? filled >= 1 : now.step === 1 ? run >= COLUMNS : weeks >= 1;
        return still || !now.moves;
      },
      stop() {
        shared.current.stage = null;
      },
    };
  });

  return (
    <div ref={root} className={styles.panel}>
      <ol className={styles.steps}>
        {SAYS.map(([name, text], i) => (
          <li key={name} data-on={i === step || undefined} data-later={i > step || undefined}>
            <strong>{name}</strong>
            <span>{text}</span>
          </li>
        ))}
      </ol>
      <canvas
        ref={canvas}
        className={styles.window}
        role="img"
        aria-label="Attempts from nine addresses in slices of five minutes, on 22 December from 20:00 to midnight. A window of one hour slides over them, and each run that finds ten attempts from one address raises an alert. Below, all 4,032 runs of the two weeks."
      />
      <Controls player={player} />
    </div>
  );
}

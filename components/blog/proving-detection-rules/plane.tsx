'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Code } from './code';
import { pairAlerts, pairOwed, type PairQuery } from './model';
import { QUERIES } from './queries';
import { COLORS, smooth, stage, type Stage } from './stage';
import styles from './figures.module.css';

/**
 * Every pair of times at once. Across is when the registry key was written, up is when the process
 * started, so each point is one possible trace and a test is a dot. The verdict of the contract and of
 * the query is computed for every point of the square.
 */
const SPAN = 240;
const CELLS = 120;
const CHOICES: { id: PairQuery; name: string; lines: typeof QUERIES.pairBin | typeof QUERIES.pairOrdered | typeof QUERIES.pairSpan; marked: number[]; say: string }[] = [
  {
    id: 'bin',
    name: 'Same hour',
    lines: QUERIES.pairBin,
    marked: [1],
    say: 'It joins on the hour. Two events ten minutes apart are missed when the hour turns between them, and the wrong order raises an alert.',
  },
  {
    id: 'ordered',
    name: 'Same hour, in order',
    lines: QUERIES.pairOrdered,
    marked: [2],
    say: 'The false alarms are gone. An attack that crosses the hour is still missed.',
  },
  {
    id: 'span',
    name: 'Within an hour',
    lines: QUERIES.pairSpan,
    marked: [1, 2],
    say: 'The two shapes are the same. Every pair that should raise an alert does, and no other pair does.',
  },
];
type Point = [number, number];
const FIRST: Point[] = [
  [15, 35],
  [130, 170],
  [70, 230],
];
const clock = (m: number) => `${8 + Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`;

export function EveryPair() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ query: 'bin' as PairQuery, was: 'bin' as PairQuery, wipe: 1, dots: FIRST, at: null as Point | null });
  const scene = useRef<Stage>(null);
  const [query, setQuery] = useState<PairQuery>('bin');
  const [dots, setDots] = useState<Point[]>(FIRST);
  const [at, setAt] = useState<Point | null>(null);

  useEffect(() => {
    if (!canvas.current) return;
    const s = live.current;
    scene.current = stage(canvas.current, {
      step(dt) {
        s.wipe = Math.min(1, s.wipe + dt / 0.9);
        return s.wipe < 1;
      },
      draw(g, w, h) {
        const u = w / CELLS;
        const v = h / CELLS;
        const sweep = smooth(s.wipe) * 2.05;
        const step = SPAN / CELLS;
        for (let i = 0; i < CELLS; i++) {
          for (let j = 0; j < CELLS; j++) {
            const write = (i + 0.5) * step;
            const start = (j + 0.5) * step;
            const owed = pairOwed(write, start);
            const alerts = pairAlerts((i + j) / CELLS < sweep ? s.query : s.was, write, start);
            if (!owed && !alerts) continue;
            g.fillStyle = owed && alerts ? '#3d57d8' : owed ? COLORS.foe : '#8e3f7c';
            g.fillRect(i * u, h - (j + 1) * v, u + 0.6, v + 0.6);
          }
        }
        // Fine lines on the hours, and the edge of what the contract asks for.
        g.strokeStyle = 'rgba(255,255,255,.2)';
        g.lineWidth = 1;
        g.beginPath();
        for (let k = 1; k < 4; k++) {
          g.moveTo((k * w) / 4, 0);
          g.lineTo((k * w) / 4, h);
          g.moveTo(0, (k * h) / 4);
          g.lineTo(w, (k * h) / 4);
        }
        g.stroke();
        g.strokeStyle = COLORS.white;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(0, h);
        g.lineTo(w, 0);
        g.moveTo(0, h * 0.75);
        g.lineTo(w * 0.75, 0);
        g.stroke();

        for (const [write, start] of s.dots) {
          const good = pairOwed(write, start) === pairAlerts(s.query, write, start);
          g.beginPath();
          g.arc((write / SPAN) * w, h - (start / SPAN) * h, 6.5, 0, 7);
          g.fillStyle = good ? COLORS.white : COLORS.red;
          g.fill();
          g.lineWidth = 2;
          g.strokeStyle = good ? COLORS.blue : COLORS.white;
          g.stroke();
        }
        if (s.at) {
          const x = (s.at[0] / SPAN) * w;
          const y = h - (s.at[1] / SPAN) * h;
          g.strokeStyle = COLORS.sun;
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(x, h);
          g.lineTo(x, y);
          g.lineTo(0, y);
          g.stroke();
          g.beginPath();
          g.arc(x, y, 6, 0, 7);
          g.fillStyle = COLORS.sun;
          g.fill();
        }
      },
    });
    return () => scene.current?.destroy();
  }, []);

  const point = (value: Point | null) => {
    live.current.at = value;
    setAt(value);
    scene.current?.wake();
  };
  const place = (event: PointerEvent<HTMLCanvasElement>): Point => {
    const r = event.currentTarget.getBoundingClientRect();
    const k = (v: number) => Math.max(0, Math.min(SPAN - 1, v * SPAN));
    return [k((event.clientX - r.left) / r.width), k((r.bottom - event.clientY) / r.height)];
  };
  const add = (value: Point) => {
    live.current.dots = [...live.current.dots.slice(-11), value];
    setDots(live.current.dots);
    point(value);
  };
  const keys = (event: KeyboardEvent) => {
    const move = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[event.key];
    const now = live.current.at ?? [90, 130];
    if (move) {
      const next = now.map((v, i) => Math.max(0, Math.min(SPAN - 1, v + move[i]))) as Point;
      point(next);
    } else if (event.key === 'Enter' || event.key === ' ') add(now);
    else return;
    event.preventDefault();
  };
  const choose = (id: PairQuery) => {
    const s = live.current;
    if (id === s.query) return;
    s.was = s.query;
    s.query = id;
    s.wipe = 0;
    setQuery(id);
    scene.current?.wake();
  };

  const choice = CHOICES.find((c) => c.id === query)!;
  const failing = dots.filter(([w, s]) => pairOwed(w, s) !== pairAlerts(query, w, s)).length;
  const owed = at && pairOwed(at[0], at[1]);
  const alerts = at && pairAlerts(query, at[0], at[1]);

  return (
    <div className={styles.pair}>
      <div className={styles.square}>
        <canvas
          ref={canvas}
          tabIndex={0}
          role="application"
          aria-label="Every pair of times. Move with the arrow keys and press Enter to add a test."
          onPointerMove={(e) => e.pointerType !== 'touch' && point(place(e))}
          onPointerLeave={() => point(null)}
          onClick={(e) => add(place(e as unknown as PointerEvent<HTMLCanvasElement>))}
          onKeyDown={keys}
        />
        <span className={styles.up}>fodhelper.exe starts</span>
        <span className={styles.across}>the registry key is written</span>
      </div>
      <div className={styles.beside}>
        <div className={styles.tabs} role="group" aria-label="The query's join">
          {CHOICES.map((c) => (
            <button key={c.id} type="button" aria-pressed={c.id === query} onClick={() => choose(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
        <Code lines={choice.lines} marked={choice.marked} label="The join, in KQL" />
        <p>{choice.say}</p>
        <ul className={styles.key}>
          <li data-c="ok">Should alert, and does</li>
          <li data-c="miss">Should alert, and does not</li>
          {query === 'bin' && <li data-c="noise">Should not alert, and does</li>}
        </ul>
        <p className={styles.read} aria-live="polite">
          {at ? (
            <>
              Written at {clock(at[0])}, started at {clock(at[1])}.{' '}
              <strong>{owed ? (alerts ? 'It alerts, as it should.' : 'An attack, and no alert.') : alerts ? 'No attack, and an alert.' : 'No attack, no alert.'}</strong>
            </>
          ) : (
            <>
              {dots.length} tests, {failing ? `${failing} failing` : 'all passing'}. <strong>Click the square to add one.</strong>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

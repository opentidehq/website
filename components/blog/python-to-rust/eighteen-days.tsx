'use client';

import { useRef, useState, type PointerEvent } from 'react';
import { DAYS } from './data';
import { SKY, SUN, useStage, type Stage } from './stage';
import styles from './python-to-rust.module.css';

type Pull = [number: number, day: number, kind: 0 | 1 | 2, title: string, opened: number, merged: number];

interface Dot {
  pull: Pull;
  x: number;
  y: number;
  /** Where it comes to rest. */
  rest: number;
  speed: number;
  /** Seconds before it is let go. */
  wait: number;
}

const FIRST = DAYS[0].day;
/** The day the recordings and the ledger were deleted. */
const RETIRED = 17;
const COLOURS = ['#ffffff', SUN, SKY];
const count = (n: number) => n.toLocaleString('en-GB');
const total = (day: number, pulls: Pull[]) => pulls.filter((p) => p[1] === day).length;

export function EighteenDays() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shared = useRef<{ day: number; dots: Dot[]; over: Dot | null; stage: Stage | null; column: number; left: number }>({
    day: 13,
    dots: [],
    over: null,
    stage: null,
    column: 1,
    left: 0,
  });
  const [day, setDay] = useState(13);
  const [pulls, setPulls] = useState<Pull[]>([]);
  const [over, setOver] = useState<Pull | null>(null);

  useStage(canvas, (g, stage) => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const family = getComputedStyle(canvas.current!).fontFamily;
    const state = shared.current;
    state.stage = stage;
    let W = 0;
    let H = 0;
    let floor = 0;
    let radius = 3;
    let all: Pull[] = [];
    let gone = false;

    void import('./pull-requests.json').then((file) => {
      if (gone) return;
      all = file.default as unknown as Pull[];
      setPulls(all);
      place();
      stage.wake();
    });

    function place() {
      if (!W || !all.length) return;
      const settled = state.dots.length > 0;
      state.left = 0;
      state.column = W / DAYS.length;
      const across = Math.max(3, Math.floor((state.column - 3) / 7.6));
      const pitch = Math.min(8.4, (state.column - 2) / across);
      radius = pitch * 0.38;
      const seen = new Map<number, number>();
      state.dots = all.map((pull, i) => {
        const n = seen.get(pull[1]) ?? 0;
        seen.set(pull[1], n + 1);
        const rest = floor - pitch * (Math.floor(n / across) + 0.5);
        const x = state.left + (pull[1] - FIRST) * state.column + 1 + pitch * ((n % across) + 0.5);
        return { pull, x, rest, y: settled || calm ? rest : -10, speed: 0, wait: (i / all.length) * 2.6 };
      });
    }

    function path(values: (d: (typeof DAYS)[number]) => number, base: number, height: number, max: number) {
      g.beginPath();
      DAYS.forEach((d, i) => {
        const x = state.left + (i + 0.5) * state.column;
        const y = base - (values(d) / max) * height;
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      });
    }

    function draw() {
      g.clearRect(0, 0, W, H);
      const at = state.left + (state.day - FIRST) * state.column;
      g.fillStyle = 'rgba(255,255,255,.1)';
      g.fillRect(at, 0, state.column, H);

      COLOURS.forEach((colour, kind) => {
        g.fillStyle = colour;
        g.beginPath();
        for (const dot of state.dots) {
          if (dot.pull[2] !== kind || dot.y < -8) continue;
          const r = dot === state.over ? radius * 2 : radius;
          g.moveTo(dot.x + r, dot.y);
          g.arc(dot.x, dot.y, r, 0, 7);
        }
        g.fill();
      });

      const small = W < 560;
      const strip = (H - floor - (small ? 64 : 58)) / 2;
      const lines = floor + 30 + strip;
      const ledger = H - 4;
      const top = 400000;
      g.lineWidth = 1;
      g.strokeStyle = 'rgba(255,255,255,.34)';
      for (const y of [floor + 0.5, Math.round(lines) + 0.5, Math.round(ledger) + 0.5]) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(W, y);
        g.stroke();
      }
      g.lineJoin = 'round';
      g.lineWidth = 2.5;
      g.strokeStyle = '#ffffff';
      path((d) => d.rust, lines, strip, top);
      g.stroke();
      g.strokeStyle = SKY;
      path((d) => d.python, lines, strip, top);
      g.stroke();
      g.fillStyle = SUN;
      DAYS.forEach((d, i) => {
        const h = (d.ledger / 4624) * (strip - 4);
        g.fillRect(state.left + i * state.column + 2, ledger - h, state.column - 4, h);
      });

      const now = DAYS[state.day - FIRST];
      const cx = at + state.column / 2;
      for (const [value, colour] of [
        [now.rust, '#ffffff'],
        [now.python, SKY],
      ] as const) {
        g.fillStyle = colour;
        g.beginPath();
        g.arc(cx, lines - (value / top) * strip, 5, 0, 7);
        g.fill();
      }

      g.font = `600 ${small ? 13 : 14.5}px ${family}`;
      g.textBaseline = 'alphabetic';
      g.fillStyle = '#ffffff';
      g.fillText('Lines of code', 0, floor + 24);
      g.fillText('Differences written down', 0, lines + 24);
      g.fillStyle = 'rgba(255,255,255,.78)';
      g.fillText(small ? 'Judge retired' : 'The judge is retired', state.left + (RETIRED - FIRST) * state.column + 10, ledger - 12);
      g.fillStyle = '#ffffff';
      g.textAlign = 'right';
      g.fillText('Rust', W - 2, lines - (388705 / top) * strip + 24);
      g.fillStyle = SKY;
      g.fillText('Python', W - 2, lines - 10);
      g.textAlign = 'left';
    }

    return {
      resize(width, height) {
        W = width;
        H = height;
        floor = Math.round(height * 0.5);
        place();
      },
      frame(dt) {
        let still = true;
        if (!calm) {
          for (const dot of state.dots) {
            if (dot.y === dot.rest && !dot.speed) continue;
            still = false;
            dot.wait -= dt;
            if (dot.wait > 0) continue;
            dot.speed += 1500 * dt;
            dot.y += dot.speed * dt;
            if (dot.y < dot.rest) continue;
            dot.y = dot.rest;
            dot.speed = dot.speed > 130 ? -dot.speed * 0.24 : 0;
          }
        }
        draw();
        return still;
      },
      stop() {
        gone = true;
        state.stage = null;
      },
    };
  });

  const show = (next: number, dot: Dot | null = null) => {
    shared.current.day = next;
    shared.current.over = dot;
    shared.current.stage?.wake();
    setDay(next);
    setOver(dot?.pull ?? null);
  };

  const find = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const { left, column, dots } = shared.current;
    let best: Dot | null = null;
    let near = 9;
    for (const dot of dots) {
      const away = Math.hypot(dot.x - x, dot.y - y);
      if (away < near) {
        near = away;
        best = dot;
      }
    }
    const last = DAYS[DAYS.length - 1].day;
    show(Math.max(FIRST, Math.min(last, FIRST + Math.floor((x - left) / column))), best);
  };

  const now = DAYS[day - FIRST];
  const href = over && `https://github.com/opentidehq/opentide/pull/${over[0]}`;
  const merged = total(day, pulls);
  return (
    <div className={styles.panel}>
      <div className={styles.readout}>
        <p className={styles.date}>{day} November</p>
        <p className={styles.note}>{now.note}</p>
        <dl>
          <div>
            <dt>Pull requests</dt>
            <dd>{pulls.length ? count(merged) : '…'}</dd>
          </div>
          <div>
            <dt>Python lines</dt>
            <dd>{count(now.python)}</dd>
          </div>
          <div>
            <dt>Rust lines</dt>
            <dd>{count(now.rust)}</dd>
          </div>
          <div>
            <dt>Differences</dt>
            <dd>{day < RETIRED ? count(now.ledger) : '–'}</dd>
          </div>
        </dl>
      </div>
      <p className={styles.legend}>
        <span data-kind="fix">Fix</span>
        <span data-kind="feature">Feature</span>
        <span data-kind="other">Refactor, test, speed and the rest</span>
      </p>
      <canvas
        ref={canvas}
        className={styles.days}
        data-over={over ? '' : undefined}
        onPointerMove={find}
        onPointerDown={find}
        onPointerLeave={(event) => event.pointerType === 'mouse' && show(shared.current.day)}
        onClick={(event) => {
          // A tap only picks a dot: the line below the chart then links to it.
          const { pointerType } = event.nativeEvent as globalThis.PointerEvent;
          if (href && pointerType === 'mouse') window.open(href, '_blank', 'noopener');
        }}
        role="img"
        aria-label="816 pull requests by day, above the lines of Python and Rust and the number of differences written down"
      />
      <input
        type="range"
        className={styles.scrub}
        min={FIRST}
        max={DAYS[DAYS.length - 1].day}
        value={day}
        onChange={(event) => show(Number(event.target.value))}
        aria-label="Day of November"
        aria-valuetext={`${day} November. ${now.note}`}
      />
      <p className={styles.pull}>
        {over ? (
          <>
            <a className={styles.link} href={href!}>#{over[0]}</a> {over[3]}
          </>
        ) : (
          'Point at a dot to read its title.'
        )}
      </p>
    </div>
  );
}

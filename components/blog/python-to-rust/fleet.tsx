'use client';

import { useMemo, useRef, useState } from 'react';
import { SUN, useStage, type Stage } from './stage';
import styles from './python-to-rust.module.css';

type Pull = [number: number, day: number, kind: 0 | 1 | 2, title: string, opened: number, merged: number];

/** Minutes since 7 November, 00:00 UTC. */
const START = 960;
const END = 26880;
const PEAK = 13165;
const SWEEP = 7;

/** Each pull request takes the first lane that is free when it opens. */
function lanes(pulls: Pull[]) {
  const free: number[] = [];
  return [...pulls]
    .sort((a, b) => a[4] - b[4])
    .map((pull) => {
      let lane = free.findIndex((until) => until <= pull[4]);
      if (lane < 0) lane = free.length;
      free[lane] = pull[5] + 20;
      return { pull, lane };
    });
}

function moment(minutes: number) {
  const two = (n: number) => String(Math.floor(n)).padStart(2, '0');
  return `${7 + Math.floor(minutes / 1440)} November, ${two((minutes % 1440) / 60)}:${two(minutes % 60)}`;
}

export function Fleet() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shared = useRef<{ at: number; held: boolean; stage: Stage | null }>({ at: START, held: false, stage: null });
  const [at, setAt] = useState(PEAK);
  const [pulls, setPulls] = useState<Pull[]>([]);

  useStage(canvas, (g, stage) => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const family = getComputedStyle(canvas.current!).fontFamily;
    const state = shared.current;
    state.stage = stage;
    let W = 0;
    let H = 0;
    let bars: ReturnType<typeof lanes> = [];
    let depth = 1;
    let spent = 0;
    let gone = false;
    // How far the lines have been drawn. It never goes back.
    let drawn = calm ? END : START;
    if (calm) state.at = PEAK;

    void import('./pull-requests.json').then((file) => {
      if (gone) return;
      const all = file.default as unknown as Pull[];
      bars = lanes(all);
      depth = Math.max(...bars.map((b) => b.lane)) + 1;
      setPulls(all);
      stage.wake();
    });

    function draw() {
      const foot = 26;
      const head = 8;
      const x = (minutes: number) => ((minutes - START) / (END - START)) * W;
      const pitch = (H - foot - head) / depth;
      const thick = Math.max(1.5, Math.min(5, pitch * 0.56));
      g.clearRect(0, 0, W, H);

      g.font = `500 ${W < 560 ? 13 : 14}px ${family}`;
      g.textBaseline = 'alphabetic';
      const step = W < 560 ? 4 : 2;
      for (let day = 8; day <= 25; day++) {
        const left = Math.round(x((day - 7) * 1440)) + 0.5;
        g.strokeStyle = 'rgba(255,255,255,.12)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(left, 0);
        g.lineTo(left, H - foot);
        g.stroke();
        if ((day - 8) % step) continue;
        g.fillStyle = 'rgba(255,255,255,.78)';
        const text = day === 8 ? '8 Nov' : String(day);
        g.fillText(text, Math.min(left, W - g.measureText(text).width), H - 6);
      }

      for (const open of [false, true]) {
        g.fillStyle = open ? SUN : 'rgba(255,255,255,.62)';
        for (const { pull, lane } of bars) {
          if (pull[4] > drawn) continue;
          if ((pull[4] <= state.at && pull[5] > state.at) !== open) continue;
          const left = x(pull[4]);
          const right = x(Math.min(pull[5], drawn));
          g.fillRect(left, H - foot - (lane + 1) * pitch, Math.max(1.5, right - left), open ? thick + 1 : thick);
        }
      }

      const now = Math.round(x(state.at)) + 0.5;
      g.strokeStyle = SUN;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(now, 0);
      g.lineTo(now, H - foot);
      g.stroke();
    }

    return {
      resize(width, height) {
        W = width;
        H = height;
      },
      frame(dt) {
        if (!bars.length) return true;
        if (drawn < END) {
          spent += dt;
          const share = Math.min(1, spent / SWEEP);
          drawn = START + (END - START) * share;
          if (!state.held) {
            state.at = share < 1 ? drawn : PEAK;
            setAt(state.at);
          }
        }
        draw();
        return drawn >= END;
      },
      stop() {
        gone = true;
        state.stage = null;
      },
    };
  });

  const show = (next: number) => {
    shared.current.held = true;
    shared.current.at = Math.max(START, Math.min(END, next));
    shared.current.stage?.wake();
    setAt(shared.current.at);
  };

  // Newest first, sorted once: this renders on every frame of the sweep.
  const newest = useMemo(() => [...pulls].sort((a, b) => b[4] - a[4]), [pulls]);
  const open = newest.filter((p) => p[4] <= at && p[5] > at);
  return (
    <div className={styles.panel}>
      <div className={styles.fleetHead}>
        <p className={styles.big}>{pulls.length ? open.length : '…'}</p>
        <p>
          <strong>pull requests open at once</strong>
          <br />
          {moment(at)} UTC
        </p>
      </div>
      <canvas
        ref={canvas}
        className={styles.fleet}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          show(START + ((event.clientX - box.left) / box.width) * (END - START));
        }}
        onPointerDown={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          show(START + ((event.clientX - box.left) / box.width) * (END - START));
        }}
        role="img"
        aria-label="816 pull requests as lines from opening to merging. A few long lines in the first week, and up to 41 side by side on 16 November."
      />
      <input
        type="range"
        className={`${styles.scrub} ${styles.flush}`}
        min={START}
        max={END}
        step={5}
        value={Math.round(at)}
        onChange={(event) => show(Number(event.target.value))}
        aria-label="Time"
        aria-valuetext={`${moment(at)}, ${open.length} open`}
      />
      <ul className={styles.openNow}>
        {open.slice(0, 3).map((p) => (
          <li key={p[0]}>
            <a className={styles.link} href={`https://github.com/opentidehq/opentide/pull/${p[0]}`}>
              #{p[0]}
            </a>{' '}
            {p[3]}
          </li>
        ))}
        {open.length > 3 && <li>and {open.length - 3} more</li>}
      </ul>
    </div>
  );
}

'use client';

import { useRef, useState, type PointerEvent } from 'react';
import { CI, CI_CHANGES } from './data';
import { SUN, useStage, type Stage } from './stage';
import styles from './python-to-rust.module.css';

const FIRST = CI[0][0];
const LAST = CI[CI.length - 1][0];
const TOP = 46;
const BUDGET = 10;

const date = (day: number) => (day > 30 ? `${day - 30} December` : `${day} November`);
/** The closest day that has runs. */
const closest = (day: number) => CI.reduce((best, row) => (Math.abs(row[0] - day) < Math.abs(best[0] - day) ? row : best));

export function CiDays() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shared = useRef<{ day: number; stage: Stage | null }>({ day: 13, stage: null });
  const [day, setDay] = useState(13);

  useStage(canvas, (g, stage) => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const family = getComputedStyle(canvas.current!).fontFamily;
    const state = shared.current;
    state.stage = stage;
    let W = 0;
    let H = 0;
    let share = calm ? 1 : 0;

    function draw() {
      const foot = 26;
      const small = W < 560;
      const base = H - foot;
      const x = (d: number) => 1 + ((d - FIRST) / (LAST - FIRST)) * (W - 8);
      const y = (minutes: number) => base - (minutes / TOP) * base;
      g.clearRect(0, 0, W, H);
      g.font = `500 ${small ? 13 : 14}px ${family}`;
      g.textBaseline = 'alphabetic';

      for (const minutes of [0, 20, 30, 40]) {
        const line = Math.round(y(minutes)) + 0.5;
        g.strokeStyle = minutes ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.4)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(0, line);
        g.lineTo(W, line);
        g.stroke();
        if (!minutes) continue;
        g.fillStyle = 'rgba(255,255,255,.78)';
        g.fillText(`${minutes} min`, 0, line - 5);
      }
      for (const [d, text] of [
        [FIRST, '2 Nov'],
        [16, '16'],
        [31, '1 Dec'],
        [45, '15'],
      ] as const) {
        g.fillStyle = 'rgba(255,255,255,.78)';
        g.fillText(text, x(d), H - 6);
      }

      const until = FIRST + (LAST - FIRST) * share;
      g.save();
      g.beginPath();
      g.rect(0, 0, x(until) + (share < 1 ? 0 : 8), H);
      g.clip();
      g.fillStyle = 'rgba(174,188,255,.42)';
      g.beginPath();
      CI.forEach(([d, , slow], i) => (i ? g.lineTo(x(d), y(slow)) : g.moveTo(x(d), y(slow))));
      for (const [d, median] of [...CI].reverse()) g.lineTo(x(d), y(median));
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2.5;
      g.lineJoin = 'round';
      g.beginPath();
      CI.forEach(([d, median], i) => (i ? g.lineTo(x(d), y(median)) : g.moveTo(x(d), y(median))));
      g.stroke();
      g.restore();

      g.strokeStyle = SUN;
      g.lineWidth = 1.5;
      g.setLineDash([5, 5]);
      g.beginPath();
      g.moveTo(0, y(BUDGET));
      g.lineTo(W, y(BUDGET));
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = SUN;
      g.fillText('10 minutes, today’s budget', 0, y(BUDGET) + (small ? 34 : 18));

      const [d, median, slow] = closest(state.day);
      if (d > until) return;
      g.strokeStyle = 'rgba(255,255,255,.7)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(Math.round(x(d)) + 0.5, 0);
      g.lineTo(Math.round(x(d)) + 0.5, base);
      g.stroke();
      for (const [value, colour] of [
        [median, '#ffffff'],
        [slow, '#aebcff'],
      ] as const) {
        g.fillStyle = '#001489';
        g.beginPath();
        g.arc(x(d), y(value), 7, 0, 7);
        g.fill();
        g.fillStyle = colour;
        g.beginPath();
        g.arc(x(d), y(value), 5, 0, 7);
        g.fill();
      }
    }

    return {
      resize(width, height) {
        W = width;
        H = height;
      },
      frame(dt) {
        share = Math.min(1, share + dt / 2.4);
        draw();
        return share >= 1;
      },
      stop() {
        state.stage = null;
      },
    };
  });

  const show = (next: number) => {
    const [d] = closest(next);
    shared.current.day = d;
    shared.current.stage?.wake();
    setDay(d);
  };
  const find = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    show(FIRST + ((event.clientX - box.left) / box.width) * (LAST - FIRST));
  };

  const [, median, slow] = closest(day);
  const change = CI_CHANGES.findLast((c) => c.day <= day);
  return (
    <div className={styles.panel}>
      <div className={styles.readout}>
        <p className={styles.date}>{date(day)}</p>
        <dl className={styles.two}>
          <div>
            <dt>Half the runs took under</dt>
            <dd>{median} min</dd>
          </div>
          <div>
            <dt>Nine in ten took under</dt>
            <dd>{slow} min</dd>
          </div>
        </dl>
      </div>
      <canvas
        ref={canvas}
        className={styles.ci}
        onPointerMove={find}
        onPointerDown={find}
        role="img"
        aria-label="Minutes per CI run for each day from 2 November to 22 December. The median climbs to 19 on 12 November, falls to 7 on the 14th, climbs to 28 on 10 December and falls to 12 two days later."
      />
      <input
        type="range"
        className={`${styles.scrub} ${styles.flush}`}
        min={FIRST}
        max={LAST}
        value={day}
        onChange={(event) => show(Number(event.target.value))}
        aria-label="Day"
        aria-valuetext={`${date(day)}: median ${median} minutes`}
      />
      <div className={styles.changes} role="group" aria-label="What we changed">
        {CI_CHANGES.map((c) => (
          <button key={c.day} type="button" aria-pressed={c === change} onClick={() => show(c.day)}>
            <span>{date(c.day)}</span>
            {c.name}
          </button>
        ))}
      </div>
      <p className={styles.say}>{change?.text ?? 'Before the migration. Python only, and about 11 minutes a run.'}</p>
    </div>
  );
}

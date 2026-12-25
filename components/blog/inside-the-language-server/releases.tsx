'use client';

import { useRef } from 'react';
import { SKY, SUN } from '../python-to-rust/stage';
import { Controls } from '../figure';
import { between, clamp, usePlay, useDrawing } from './play';
import { ease } from './strokes';
import styles from './post.module.css';

/** Medians of 36 keys in ms, until the findings of the open rule are back, with 5,000 objects. All six in turns on one machine. */
const RELEASES = [
  { name: '1.0', date: '25 Nov', rename: 603, query: 105 },
  { name: '1.1', date: '26 Nov', rename: 557, query: 112 },
  { name: '1.2', date: '3 Dec', rename: 435, query: 16 },
  { name: '1.3', date: '12 Dec', rename: 462, query: 17 },
  { name: '1.4', date: '19 Dec', rename: 472, query: 15 },
  { name: '1.5', date: '25 Dec', rename: 22, query: 15 },
];
const KEYS = [
  { what: 'A key in a rule’s name', of: 'rename' as const },
  { what: 'A key in a query', of: 'query' as const },
];
const EACH = 1.1;
const FROM = 0.3;
const ENDS = RELEASES.map((_, i) => FROM + EACH * (i + 1) + (i === RELEASES.length - 1 ? 0.6 : 0));
const ACROSS = 12;
const MOST = 603;

/** One stroke for each millisecond you wait, release by release. */
function Tide({ of, at }: { of: 'rename' | 'query'; at: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const most = Math.max(...RELEASES.map((release) => release[of]));
  useDrawing(canvas, (g, width, height) => {
    const column = width / RELEASES.length;
    const inner = column * 0.8;
    const dx = inner / ACROSS;
    const rows = Math.ceil(most / ACROSS);
    const dy = height / rows;
    g.lineCap = 'round';
    g.lineWidth = Math.max(1.2, Math.min(2.4, dy * 0.5));
    RELEASES.forEach((release, i) => {
      const start = FROM + i * EACH;
      g.strokeStyle = i === RELEASES.length - 1 ? SUN : SKY;
      g.beginPath();
      for (let n = 0; n < release[of]; n++) {
        const row = Math.floor(n / ACROSS);
        const fall = ease(between(at, start + (n / MOST) * 0.6, start + (n / MOST) * 0.6 + 0.35));
        if (!fall) break;
        const x = i * column + (n % ACROSS) * dx + dx * 0.15;
        const y = height - (row + 0.5) * dy - (1 - fall) * Math.min(90, height - row * dy);
        g.moveTo(x, y);
        g.lineTo(x + dx * 0.6, y);
      }
      g.stroke();
    });
  });
  return <canvas ref={canvas} style={{ height: `calc(var(--tide) * ${most / MOST})` }} aria-hidden="true" />;
}

/** What two kinds of keys cost in six releases, one month from the first to the last. */
export function Releases() {
  const root = useRef<HTMLDivElement>(null);
  const play = usePlay(root, ENDS);
  return (
    <div className={styles.panel} ref={root}>
      {KEYS.map(({ what, of }) => (
        <div key={of} className={styles.tide}>
          <p>{what}</p>
          <Tide of={of} at={play.at} />
          <ol>
            {RELEASES.map((release, i) => {
              const share = between(play.at, FROM + i * EACH, FROM + i * EACH + 0.8);
              return (
                <li key={release.name} data-on={share > 0 || undefined}>
                  <strong>
                    {Math.round(clamp(share) * release[of])}&nbsp;<small>ms</small>
                  </strong>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
      <ol className={styles.when}>
        {RELEASES.map(({ name, date }) => (
          <li key={name}>
            <b>{name}</b>
            <span>{date}</span>
          </li>
        ))}
      </ol>
      <Controls player={play} />
    </div>
  );
}

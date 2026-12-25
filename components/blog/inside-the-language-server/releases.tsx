'use client';

import { useRef } from 'react';
import { SKY, SUN } from '../python-to-rust/stage';
import { Controls } from '../figure';
import { between, clamp, usePlay, useDrawing, type Play } from './play';
import { ease } from './strokes';
import styles from './post.module.css';

/**
 * Medians in ms with 5,000 objects, all in turns on one machine: 120 keys until the findings of the open rule are
 * back, and eight starts until the first findings of the folder are (five for 1.6, a development build).
 */
const RELEASES = [
  { name: '1.0', date: '25 Nov', open: 1737, rename: 589, query: 115 },
  { name: '1.1', date: '26 Nov', open: 1668, rename: 560, query: 114 },
  { name: '1.2', date: '3 Dec', open: 1593, rename: 437, query: 17 },
  { name: '1.3', date: '12 Dec', open: 1630, rename: 458, query: 15 },
  { name: '1.4', date: '19 Dec', open: 1737, rename: 466, query: 16 },
  { name: '1.5', date: '25 Dec', open: 1048, rename: 19, query: 13 },
  { name: '1.6', date: 'next', open: 553, rename: 20, query: 14 },
];
type What = 'open' | 'rename' | 'query';
/** `per` is how many milliseconds a stroke stands for. */
const KEYS: { what: string; of: What; per: number }[] = [
  { what: 'Opening the folder, until the first findings', of: 'open', per: 3 },
  { what: 'A key in a rule’s name', of: 'rename', per: 1 },
  { what: 'A key in a query', of: 'query', per: 1 },
];
const EACH = 1.1;
const FROM = 0.3;
const ENDS = RELEASES.map((_, i) => FROM + EACH * (i + 1) + (i === RELEASES.length - 1 ? 0.6 : 0));
const ACROSS = 12;
const MOST = 589;

/** The time you wait as a heap of strokes, release by release. */
function Tide({ of, per, play }: { of: What; per: number; play: Play }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const most = Math.max(...RELEASES.map((release) => release[of] / per));
  // How far each release's strokes are into their fall: the last one lands 0.6 s times its share after the first.
  const falling = (at: number) => RELEASES.map((release, i) => clamp(at - FROM - i * EACH, 0, ((Math.ceil(release[of] / per) - 1) / MOST) * 0.6 + 0.35));
  useDrawing(canvas, play, (g, width, height, at) => {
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
      for (let n = 0; n < release[of] / per; n++) {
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
  }, falling);
  return <canvas ref={canvas} style={{ height: `calc(var(--tide) * ${most / MOST})` }} aria-hidden="true" />;
}

/** What you wait for in six releases of one month, and in the next one. */
export function Releases() {
  const root = useRef<HTMLDivElement>(null);
  const share = (at: number, i: number) => between(at, FROM + i * EACH, FROM + i * EACH + 0.8);
  const counted = (at: number, of: What) => RELEASES.map((release, i) => [share(at, i) > 0, Math.round(clamp(share(at, i)) * release[of])] as const);
  const play = usePlay(root, ENDS, (at) => KEYS.map(({ of }) => counted(at, of)));
  return (
    <div className={styles.panel} ref={root}>
      {KEYS.map(({ what, of, per }) => (
        <div key={of} className={styles.tide}>
          <p>
            {what} <small>in ms</small>
          </p>
          <Tide of={of} per={per} play={play} />
          <ol>
            {counted(play.at, of).map(([on, ms], i) => (
              <li key={RELEASES[i].name} data-on={on || undefined}>
                <strong>{ms}</strong>
              </li>
            ))}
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

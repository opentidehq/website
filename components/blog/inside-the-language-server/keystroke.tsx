'use client';

import { useRef } from 'react';
import { SKY, SUN } from '../python-to-rust/stage';
import { Controls } from '../figure';
import { between, clamp, usePlay, useDrawing } from './play';
import styles from './post.module.css';

/** One keystroke in the demo rule, from the server's own trace and the client's clock, in ms. */
const STAGES = [
  { name: 'The key reaches the server, and your edit is applied', from: 0, to: 1.1, colour: '#fff' },
  { name: 'Suggestions for the cursor are sent back', from: 1.1, to: 1.56, colour: SUN },
  { name: 'The query is parsed, walked and checked', from: 1.56, to: 2.06, colour: '#fff' },
  { name: 'The rest of the rule is checked, against the repository too', from: 2.06, to: 3.37, colour: SKY },
  { name: 'Each finding gets its place, and everything is sent', from: 3.37, to: 3.69, colour: '#fff' },
];
const END = 3.69;
const LENGTH = 9;
const FRAME = 1000 / 60;
/** One mark for each twentieth of a millisecond, all around. */
const MARKS = Math.round(FRAME * 20);
/** Each stage, then the rest of the frame. */
const ENDS = [...STAGES.map(({ to }) => (to / END) * LENGTH), LENGTH + 2.6];

/** One keystroke on a dial: once around is the time until the screen draws its next picture. */
export function Keystroke() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const clock = (at: number) => clamp(at / LENGTH) * END;
  const after = (at: number) => between(at, LENGTH + 0.3, LENGTH + 2.2);
  const play = usePlay(root, ENDS, (at) => {
    const ms = clock(at);
    return [ms.toFixed(2), STAGES.map(({ from, to }) => [ms > from, (clamp(ms, from, to) - from).toFixed(2)]), after(at) > 0];
  });
  const ms = clock(play.at);
  const rest = after(play.at);

  const drawnFrom = (at: number) => [clock(at), after(at), at >= ENDS[ENDS.length - 1]] as const;
  useDrawing(canvas, play, (g, width, height, at) => {
    const [ms, rest, done] = drawnFrom(at);
    const radius = Math.min(width, height) / 2 - 4;
    const long = radius * 0.2;
    g.translate(width / 2, height / 2);
    g.lineWidth = Math.max(1.4, ((radius * 2 * Math.PI) / MARKS) * 0.42);
    for (let i = 0; i < MARKS; i++) {
      const time = (i + 0.5) / 20;
      const stage = STAGES.find(({ to }) => time < to);
      const lit = time <= ms;
      const free = !stage && (i - END * 20) / (MARKS - END * 20) < rest;
      // The mark that was reached last stands out, and settles.
      const fresh = lit ? clamp(1 - (ms - time) / 0.22) * (done ? 0 : 1) : 0;
      const angle = (i / MARKS) * 2 * Math.PI - Math.PI / 2;
      const inner = radius - long * (lit ? 1 : free ? 0.62 : 0.4) - fresh * long * 0.7;
      g.strokeStyle = lit ? stage!.colour : SKY;
      g.globalAlpha = lit ? 1 : free ? 0.75 : 0.3;
      g.beginPath();
      g.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      g.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      g.stroke();
    }
  }, drawnFrom);

  return (
    <div className={styles.panel} ref={root}>
      <div className={styles.clock}>
        <div className={styles.dial}>
          <canvas ref={canvas} role="img" aria-label="A dial of 16.7 milliseconds. The keystroke fills the first 3.69 of them." />
          <p>
            <strong>{ms.toFixed(2)}</strong>
            <span>ms</span>
          </p>
        </div>
        <div>
          <ol>
            {STAGES.map(({ name, from, to, colour }) => (
              <li key={name} data-on={ms > from || undefined}>
                <i style={{ background: colour }} />
                <span>{name}</span>
                <b>{(clamp(ms, from, to) - from).toFixed(2)} ms</b>
              </li>
            ))}
          </ol>
          <p style={{ opacity: rest ? 1 : 0 }}>Once around is 16.7 ms, when your screen draws its next picture. opentide has been done for 13 of them.</p>
        </div>
      </div>
      <Controls player={play} />
    </div>
  );
}

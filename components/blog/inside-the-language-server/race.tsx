'use client';

import { useRef } from 'react';
import { SKY, SUN } from '../python-to-rust/stage';
import { Controls } from '../figure';
import { between, clamp, usePlay, useDrawing } from './play';
import { ease, mix, part } from './strokes';
import styles from './post.module.css';

/** Medians in ms, over 15 public Sentinel rules, 12 ES|QL rules and 50 YARA files. `times` is theirs over ours. */
const PAIRS = [
  { times: 15, other: 'Microsoft’s Kusto Explorer', what: 'KQL in an editor, one keystroke', theirs: 16.8, ours: 1.13 },
  { times: 25, other: 'Microsoft’s JavaScript library', what: 'KQL in a browser, one query', theirs: 30.4, ours: 1.21 },
  { times: 51, other: 'Microsoft’s Kusto Explorer', what: 'KQL in an editor, from a cold start', theirs: 812, ours: 15.8 },
  { times: 2, other: 'Elastic’s own parser', what: 'One ES|QL query. Elastic’s only parses, opentide also checks', theirs: 0.178, ours: 0.087 },
  { times: 1.6, other: 'Microsoft’s .NET library', what: 'KQL on a server, one query', theirs: 0.75, ours: 0.47 },
  { times: 1.5, other: 'VirusTotal’s language server', what: 'YARA in an editor, one keystroke', theirs: 2.55, ours: 1.73 },
];
const MOST = 51;
const EACH = 2;
const ENDS = PAIRS.map((_, i) => EACH * (i + 1) + (i === PAIRS.length - 1 ? 0.8 : 0));
/** Pixels a second, for both currents: only how much runs side by side differs. */
const SPEED = 120;

/** How many lines run side by side at this height, in rows. It widens and narrows between two rows. */
function lines(row: number) {
  const i = clamp(Math.floor(row), 0, PAIRS.length - 1);
  const into = row - i;
  const here = PAIRS[i].times;
  if (into < 0.18) return mix(PAIRS[i - 1]?.times ?? here, here, ease(0.5 + into / 0.36));
  if (into > 0.82) return mix(here, PAIRS[i + 1]?.times ?? here, ease((into - 0.82) / 0.36));
  return here;
}

/** Two currents, one line for each piece of work done in the same time: one for the vendor's tool, `times` for opentide. */
export function Race() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const play = usePlay(root, ENDS);
  const { at } = play;

  useDrawing(canvas, (g, width, height) => {
    const row = height / PAIRS.length;
    const front = clamp(at / (EACH * PAIRS.length)) * height;
    const gap = Math.min(9, (width - 58) / MOST);
    const middle = width - (MOST * gap) / 2;
    const thick = Math.max(1.6, gap * 0.42);
    const pitch = 26;
    g.lineCap = 'round';
    g.lineWidth = thick;
    const line = (x: number, order: number) => {
      const phase = part(order, 3) * pitch;
      for (let n = -1; n * pitch < front + pitch; n++) {
        const y = n * pitch + ((at * SPEED + phase) % pitch);
        const long = 9 + part(order * 57 + n, 5) * 9;
        if (y + long > front || y < 0) continue;
        const share = clamp(lines((y + long / 2) / row) - order);
        if (order && !share) continue;
        // A part of a line is a line with gaps: 1.5 times is one and a half.
        if (order && share < 1 && part(n - Math.floor((at * SPEED + phase) / pitch), order) > share) continue;
        g.moveTo(x, y);
        g.lineTo(x, y + long);
      }
    };
    g.strokeStyle = SKY;
    g.beginPath();
    line(12, 0);
    g.stroke();
    g.strokeStyle = SUN;
    g.beginPath();
    for (let order = 0; order < MOST; order++) line(middle + (order % 2 ? -1 : 1) * Math.ceil(order / 2) * gap, order);
    g.stroke();
  });

  return (
    <div className={styles.panel} ref={root}>
      <div className={styles.river}>
        <p className={styles.banks} aria-hidden="true">
          <span>Theirs</span>
          <span>opentide</span>
        </p>
        <ul>
          {PAIRS.map(({ times, other, what, theirs, ours }, i) => (
            <li key={what} data-on={at > i * EACH + 0.5 || undefined}>
              <strong>{times}×</strong>
              <div>
                <b>faster than {other}</b>
                <span>{what}</span>
                <span>
                  {ours} ms, not {theirs} ms
                </span>
              </div>
            </li>
          ))}
        </ul>
        <div className={styles.water}>
          <canvas ref={canvas} aria-hidden="true" />
        </div>
      </div>
      <Controls player={play} />
    </div>
  );
}

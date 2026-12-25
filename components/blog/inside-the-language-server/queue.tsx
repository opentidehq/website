'use client';

import { useRef } from 'react';
import { SKY, SUN } from '../python-to-rust/stage';
import { Controls } from '../figure';
import { between, clamp, usePlay, useDrawing } from './play';
import { ease, mix, part } from './strokes';
import styles from './post.module.css';

const ENDS = [6, 9.4];
const LANES = 9;
const RANKS = 44;
/** When the key is pressed, in seconds of each half, and when its answer is there. */
const PRESS = 1;

/** The checks of the whole repository on their way through the server, and one key press among them. */
function Traffic({ at, aside, label }: { at: number; aside: boolean; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useDrawing(canvas, (g, width, height) => {
    const gate = width - 44;
    const ranks = width < 560 ? RANKS * 0.55 : RANKS;
    const pitch = (gate - 40) / ranks;
    const lane = height / LANES;
    const size = Math.min(pitch, lane) * 0.5;
    const middle = height / 2;
    // The stream stands still while the key goes past it.
    const held = aside ? Math.min(Math.max(0, at - PRESS), 0.75) : 0;
    const gone = Math.max(0, at - held) * 0.225 * ranks;
    // Once through the gate, the key rests behind it.
    const rests = width - 17;
    const key = at < PRESS ? -100 : aside ? mix(0, rests, between(at, PRESS + 0.15, PRESS + 0.75)) : clamp(gate - (ranks + 1.6 - gone) * pitch, 14, rests);
    g.fillStyle = SKY;
    // Before, the queue is what was there when the key was pressed. After, it never has to end.
    for (let rank = 0; rank < (aside ? ranks * 2 : ranks); rank++) {
      const x = gate - (rank - gone) * pitch;
      if (x > gate + 2 || x < 0) continue;
      for (let n = 0; n < LANES; n++) {
        const y0 = (n + 0.5) * lane;
        const i = rank * LANES + n;
        let y = y0 + (part(i, 1) - 0.5) * lane * 0.3;
        if (aside && at >= PRESS) {
          // They make way as it comes, and close the gap behind it.
          const open = ease(between(at, PRESS, PRESS + 0.2)) * (1 - ease(between(at, PRESS + 0.8, PRESS + 1.3)));
          const off = y0 - middle || 0.01 * (rank % 2 ? 1 : -1);
          const from = Math.abs(off) / middle;
          y = middle + Math.sign(off) * mix(Math.abs(off), middle * (0.42 + 0.56 * from), open) + (y - y0) * (1 - open * 0.6);
        }
        g.fillRect(x - size / 2 + (part(i, 2) - 0.5) * pitch * 0.4, y - size / 2, size * 1.5, size);
      }
    }
    g.fillStyle = '#fff';
    g.fillRect(gate + 9, 0, 3, height);
    if (key > -50) {
      g.fillStyle = SUN;
      const r = Math.min(12, Math.max(9, lane * 0.95));
      g.fillRect(key - r, middle - r, r * 2, r * 2);
    }
  });
  return <canvas ref={canvas} role="img" aria-label={label} />;
}

/** The same key press while the whole repository is being checked: at the back of the queue, then past it. */
export function Queue() {
  const root = useRef<HTMLDivElement>(null);
  const play = usePlay(root, ENDS);
  const { at } = play;
  return (
    <div className={styles.panel} ref={root}>
      <div className={styles.lane}>
        <p>
          <b>opentide 0.28.1</b> The suggestions wait behind every check of the repository.
        </p>
        <p className={styles.result} style={{ opacity: at > 4.8 ? 1 : 0 }}>
          up to 3&nbsp;s
        </p>
        <Traffic at={Math.min(at, 5.8)} aside={false} label="A yellow key press behind hundreds of checks" />
      </div>
      <div className={styles.lane}>
        <p>
          <b>opentide 1.5.2</b> The checks make way, then carry on.
        </p>
        <p className={styles.result} style={{ opacity: at > ENDS[0] + PRESS + 0.7 ? 1 : 0 }}>
          usually 2 to 5&nbsp;ms
        </p>
        <Traffic at={Math.max(0, Math.min(at - ENDS[0], ENDS[1] - ENDS[0]))} aside label="The checks part, and the yellow key press goes past them" />
      </div>
      <p className={styles.key}>
        <i /> The key you pressed
      </p>
      <Controls player={play} />
    </div>
  );
}

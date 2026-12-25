'use client';

import { useRef } from 'react';
import { SKY, SUN, useStage } from '../python-to-rust/stage';
import styles from './post.module.css';

const RED = '#ff6b5e';
const PASS = 16;

const part = (n: number, seed: number) => {
  const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Rules being typed: each stroke is a word, and a mistake is caught right behind the cursor. */
export function Cover() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useStage(canvas, (g) => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let words: { x: number; y: number; wide: number; at: number; bad: boolean; row: number }[] = [];
    let H = 0;
    let step = 26;
    let time = calm ? PASS * 0.8 : PASS * 0.35;
    // Late in each pass every word is typed and checked, and nothing moves until they fade.
    let written = 0;
    let held = false;

    return {
      resize(width, height) {
        H = height;
        step = Math.max(17, Math.min(28, height / 14));
        words = [];
        const rows = Math.ceil(height / step);
        for (let row = 0; row < rows; row++) {
          // Four files side by side, each with its own cursor.
          const files = Math.max(1, Math.round(width / 330));
          for (let file = 0; file < files; file++) {
            const seed = row * 31 + file * 977;
            const from = (file * width) / files + step;
            const end = from + (width / files - step * 2) * (0.35 + part(seed, 1) * 0.65);
            let x = from + Math.floor(part(seed, 2) * 3) * step;
            for (let n = 0; x < end; n++) {
              const wide = Math.min(end - x, step * (0.7 + part(seed + n * 13, 3) * 3));
              if (wide > step * 0.4) {
                const share = (x - from) / (width / files);
                words.push({ x, y: (row + 0.5) * step, wide, row, bad: part(seed + n * 13, 4) > 0.93, at: ((row + share) / rows + part(file, 5) * 0.35) / 1.35 });
              }
              x += wide + step * 0.45;
            }
          }
        }
        written = Math.max(0, ...words.map(({ at }) => at)) * PASS + 0.85;
        held = false;
      },
      frame(seconds) {
        if (!calm) time = (time + seconds) % (PASS * 1.25);
        const still = time > written && time < PASS * 1.25 - 1.2;
        if (still && held) return;
        held = still;
        const now = time / PASS;
        const thick = step * 0.34;
        const fade = Math.max(0, Math.min(1, (PASS * 1.25 - time) / 1.2));
        g.clearRect(0, 0, 5000, H);
        for (const { x, y, wide, at, bad } of words) {
          const age = (now - at) * PASS;
          const typed = Math.max(0, Math.min(1, age / 0.18));
          g.globalAlpha = 1;
          g.fillStyle = 'rgba(174,188,255,.17)';
          g.fillRect(x, y - thick / 2, wide, thick);
          if (!typed) continue;
          const caught = Math.max(0, Math.min(1, (age - 0.5) / 0.35));
          g.globalAlpha = fade;
          g.fillStyle = !bad ? SKY : caught ? SUN : RED;
          g.fillRect(x, y - thick / 2, wide * typed, thick);
          if (bad && caught) g.fillRect(x, y + thick * 0.85, wide * caught, Math.max(2, thick * 0.25));
          if (age < 0.22) {
            g.fillStyle = '#fff';
            g.fillRect(x + wide * typed + 2, y - thick * 1.2, 3, thick * 2.4);
          }
        }
        g.globalAlpha = 1;
        return calm;
      },
    };
  });

  return <canvas ref={canvas} className={styles.cover} aria-hidden="true" />;
}

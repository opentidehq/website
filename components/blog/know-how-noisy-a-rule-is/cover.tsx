'use client';

import { useRef } from 'react';
import { SKY, SUN, useStage } from '../python-to-rust/stage';
import { ATTEMPTS, TIMES } from './log';
import { DAY, DAYS, HOUR } from './replay';
import styles from './post.module.css';

/** The addresses that try ten names within an hour, at some point. */
const LOUD = new Set(
  [...TIMES].filter(([, list]) => list.some((at, i) => i >= 9 && at - list[i - 9] < HOUR)).map(([from]) => from),
);

const part = (n: number, seed: number) => {
  const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Every attempt of the log: where it is in the two weeks, how high in the current, and if it is caught. */
const DROPS = ATTEMPTS.filter(({ at }) => at >= 0).map(({ at, from }, i) => {
  const lane = part(from, 1);
  const loud = LOUD.has(from);
  const reach = loud ? 0.34 : 0.05;
  return {
    x: at / (DAYS * DAY),
    y: 0.5 + (lane - 0.5) * (loud ? 0.45 : 0.96) + (part(i, 2) - 0.5 + part(i, 3) - 0.5) * reach,
    dx: (part(i, 4) - 0.5) * (loud ? 0.012 : 0.004),
    size: 1.1 + part(i, 5) * 1.3,
    loud,
  };
});

/**
 * Two weeks of login attempts on one server, as a current. The replay passes over them again and
 * again, and what the rule would have caught stays yellow. The pointer takes the replay's place.
 */
export function Cover() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useStage(canvas, (g) => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const host = canvas.current!;
    let W = 0;
    let H = 0;
    let time = 0;
    let at = calm ? 0.72 : 0;
    let own: number | null = null;
    const lit = new Float32Array(DROPS.length);

    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const box = host.getBoundingClientRect();
      own = (event.clientX - box.left) / box.width;
    };
    const leave = () => {
      own = null;
    };
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', leave);

    function draw(seconds: number) {
      g.clearRect(0, 0, W, H);
      const band = Math.max(46, W * 0.07);
      const hand = at * (W + band);
      const scale = Math.max(0.85, Math.min(1.35, H / 320));

      g.fillStyle = 'rgba(255,255,255,.1)';
      g.fillRect(hand - band, 0, band, H);

      const caught: number[] = [];
      g.fillStyle = SKY;
      g.beginPath();
      for (let i = 0; i < DROPS.length; i++) {
        const drop = DROPS[i];
        const x = (drop.x + drop.dx) * W + Math.sin(time * 0.5 + drop.y * 9) * 5;
        const y = drop.y * H + Math.sin(x * 0.0065 + time * 0.55) * H * 0.045 + Math.sin(x * 0.0027 - time * 0.32) * H * 0.06;
        const inside = x > hand - band && x < hand;
        if (drop.loud) {
          if (calm ? x < hand : inside) lit[i] = 1;
          else if (!calm) lit[i] = Math.max(0, lit[i] - seconds / 9);
          if (lit[i] > 0) {
            caught.push(x, y, drop.size * scale * (1 + 0.55 * Math.min(1, lit[i] * 1.6)));
            continue;
          }
        }
        const r = drop.size * scale * (inside ? 1.25 : 1);
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, 7);
      }
      g.fill();
      g.fillStyle = SUN;
      g.beginPath();
      for (let i = 0; i < caught.length; i += 3) {
        g.moveTo(caught[i] + caught[i + 2], caught[i + 1]);
        g.arc(caught[i], caught[i + 1], caught[i + 2], 0, 7);
      }
      g.fill();

      g.fillStyle = '#fff';
      g.fillRect(hand - 1, 0, 2, H);
    }

    return {
      resize(width, height) {
        W = width;
        H = height;
      },
      frame(seconds) {
        if (!calm) {
          time += seconds;
          if (own === null) {
            at += seconds / 15;
            if (at > 1.04) at = 0;
          } else at += (own - at) * (1 - Math.exp(-seconds * 9));
        }
        draw(seconds);
        return calm;
      },
      stop() {
        host.removeEventListener('pointermove', move);
        host.removeEventListener('pointerleave', leave);
      },
    };
  });

  return <canvas ref={canvas} className={styles.cover} aria-hidden="true" />;
}

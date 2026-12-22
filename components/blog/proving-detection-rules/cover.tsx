'use client';

import { useEffect, useRef } from 'react';
import { chance, clamp, COLORS, stage } from './stage';

/**
 * The cover: a sheet of traces that folds onto one small case. One stroke in it is red, the trace on
 * which the rule is wrong, and it is still there after every fold. The pointer folds and unfolds the sheet.
 */
const FOLDS = 5;
const COLUMNS = 64;
const ROWS = 32;

interface Fold {
  axis: 'x' | 'y';
  crease: number;
  /** Which side moves: -1 the side before the crease, 1 the side after it. */
  side: -1 | 1;
}

/** Each fold halves the sheet; the last square lies a little right of the middle. */
const SHEET: Fold[] = [
  { axis: 'x', crease: 0.5, side: -1 },
  { axis: 'y', crease: 0.5, side: 1 },
  { axis: 'x', crease: 0.75, side: 1 },
  { axis: 'y', crease: 0.25, side: -1 },
  { axis: 'x', crease: 0.625, side: -1 },
];

export function Cover({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let at = 0;
    let aim = 0;
    let time = 0;
    let own = false;

    const scene = stage(canvas, {
      step(dt) {
        time += dt;
        // On its own the sheet folds, rests, opens and rests again.
        if (scene.calm) aim = 2.6;
        else if (!own) aim = clamp(FOLDS * (0.5 - 0.72 * Math.cos(time * 0.32)), 0, FOLDS);
        at += (aim - at) * (1 - Math.exp(-dt * (own ? 5 : 3)));
        return !scene.calm || Math.abs(aim - at) > 0.002;
      },
      draw(g, width, height) {
        const pad = Math.min(width, height) * 0.09;
        const w = width - pad * 2;
        const h = height - pad * 2;
        const length = Math.min((w / COLUMNS) * 0.66, 15);
        const bad = 11 * COLUMNS + 9;
        g.lineCap = 'round';

        const stroke = (n: number) => {
          let x = ((n % COLUMNS) + 0.5) / COLUMNS;
          let y = (Math.floor(n / COLUMNS) + 0.5) / ROWS;
          let angle = (chance(n) - 0.5) * 2.4 + Math.sin(x * 7 + time * 0.5) * 0.35 + Math.sin(y * 5 - time * 0.4) * 0.25;
          let lift = 0;
          SHEET.forEach((fold, i) => {
            const turn = clamp(at - i) * Math.PI;
            if (!turn) return;
            const v = fold.axis === 'x' ? x : y;
            if ((v - fold.crease) * fold.side <= 0) return;
            const moved = fold.crease + (v - fold.crease) * Math.cos(turn);
            lift += Math.sin(turn) * Math.abs(v - fold.crease);
            if (fold.axis === 'x') x = moved;
            else y = moved;
            angle = fold.axis === 'x' ? Math.atan2(Math.sin(angle), Math.cos(angle) * Math.cos(turn)) : Math.atan2(Math.sin(angle) * Math.cos(turn), Math.cos(angle));
          });
          const size = length * (1 + lift * 0.9);
          const px = pad + x * w;
          const py = pad + y * h - lift * h * 0.16;
          const dx = (Math.cos(angle) * size) / 2;
          const dy = (Math.sin(angle) * size) / 2;
          return [px - dx, py - dy, px + dx, py + dy, lift] as const;
        };

        const rest = new Path2D();
        const high = new Path2D();
        for (let n = 0; n < COLUMNS * ROWS; n++) {
          if (n === bad) continue;
          const [x0, y0, x1, y1, lift] = stroke(n);
          const path = lift > 0.02 ? high : rest;
          path.moveTo(x0, y0);
          path.lineTo(x1, y1);
        }
        g.lineWidth = 1.3;
        g.strokeStyle = '#7f92e6';
        g.stroke(rest);
        g.strokeStyle = COLORS.white;
        g.stroke(high);

        // The failing trace. Once the sheet is folded there is nowhere left to hide.
        const [x0, y0, x1, y1] = stroke(bad);
        const found = clamp((at - FOLDS + 0.35) / 0.3);
        const cx = (x0 + x1) / 2;
        const cy = (y0 + y1) / 2;
        const grow = 1.7 + found * 0.9;
        g.lineWidth = 3.4;
        g.strokeStyle = COLORS.foe;
        g.beginPath();
        g.moveTo(cx + (x0 - cx) * grow, cy + (y0 - cy) * grow);
        g.lineTo(cx + (x1 - cx) * grow, cy + (y1 - cy) * grow);
        g.stroke();
        if (found > 0) {
          g.strokeStyle = COLORS.sun;
          g.lineWidth = 2.4;
          g.beginPath();
          g.arc(cx, cy, 20 + (1 - found) * 34, -Math.PI / 2, -Math.PI / 2 + found * Math.PI * 2);
          g.stroke();
        }
      },
    });

    const box = canvas.parentElement ?? canvas;
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const rect = canvas.getBoundingClientRect();
      own = true;
      aim = clamp(((event.clientX - rect.left) / rect.width) * 1.16 - 0.08) * FOLDS;
      scene.wake();
    };
    const leave = () => {
      own = false;
      // Go on from where the pointer left the sheet.
      time = Math.acos(clamp((0.5 - at / FOLDS) / 0.72, -1, 1)) / 0.32;
    };
    box.addEventListener('pointermove', move);
    box.addEventListener('pointerleave', leave);
    return () => {
      scene.destroy();
      box.removeEventListener('pointermove', move);
      box.removeEventListener('pointerleave', leave);
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

export default Cover;

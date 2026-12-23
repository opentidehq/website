'use client';

import { useEffect, useRef } from 'react';
import { chance, COLORS, stage } from './stage';
import styles from './figures.module.css';

/**
 * Csmith's result (Yang, Chen, Eide and Regehr, PLDI 2011) as it reads: random programs stream through
 * two halves. In one they stop at 325 bugs. In the other, the proved middle end of CompCert, at none.
 */
const BUGS = 325;

export function Compilers() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const count = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let width = 0;
    let height = 0;
    let time = 0;
    let pointer: [number, number] | null = null;
    const bugs = Array.from({ length: BUGS }, (_, i) => ({ x: 0, y: 0, dx: 0, dy: 0, vx: 0, vy: 0, a: (chance(i) - 0.5) * 2.6, t: 0.25 + 3.6 * Math.sqrt(i / BUGS) }));
    const programs = Array.from({ length: 90 }, (_, i) => ({ lane: chance(i), speed: 120 + 160 * chance(i + 200), from: chance(i + 400) }));

    const scene = stage(el, {
      resize(w, h) {
        width = w;
        height = h;
        const half = w / 2;
        const columns = Math.ceil(Math.sqrt((BUGS * half) / h));
        const rows = Math.ceil(BUGS / columns);
        const order = bugs.map((_, i) => i).sort((a, b) => chance(a + 900) - chance(b + 900));
        bugs.forEach((bug, i) => {
          const n = order[i];
          bug.x = (((n % columns) + 0.5 + (chance(i + 50) - 0.5) * 0.7) / columns) * (half - 22) + 6;
          bug.y = ((Math.floor(n / columns) + 0.5 + (chance(i + 70) - 0.5) * 0.7) / rows) * (h - 16) + 8;
        });
      },
      step(dt) {
        time += dt;
        for (const bug of bugs) {
          let fx = -bug.dx * 60 - bug.vx * 9;
          let fy = -bug.dy * 60 - bug.vy * 9;
          if (pointer) {
            const x = bug.x + bug.dx - pointer[0];
            const y = bug.y + bug.dy - pointer[1];
            const d = Math.hypot(x, y) || 1;
            if (d < 58) {
              fx += (x / d) * (58 - d) * 46;
              fy += (y / d) * (58 - d) * 46;
            }
          }
          bug.vx += fx * dt;
          bug.vy += fy * dt;
          bug.dx += bug.vx * dt;
          bug.dy += bug.vy * dt;
        }
        return !scene.calm || time < 5;
      },
      draw(g) {
        g.lineCap = 'round';
        g.strokeStyle = COLORS.dim;
        g.lineWidth = 1.4;
        g.beginPath();
        if (!scene.calm) {
          for (const p of programs) {
            for (const side of [0, 1]) {
              const half = width / 2;
              const x = ((p.from * half + time * p.speed) % (half + 40)) - 20;
              if (x < 0 || x > half - 20) continue;
              const y = 8 + p.lane * (height - 16);
              g.moveTo(side * (half + 10) + x, y);
              g.lineTo(side * (half + 10) + x + 9, y);
            }
          }
        }
        g.stroke();
        let found = 0;
        g.strokeStyle = COLORS.foe;
        g.lineWidth = 2.6;
        g.beginPath();
        for (const bug of bugs) {
          if (bug.t > time) continue;
          found++;
          const size = 4.6 * Math.min(1, (time - bug.t) * 7);
          const x = bug.x + bug.dx;
          const y = bug.y + bug.dy;
          g.moveTo(x - Math.cos(bug.a) * size, y - Math.sin(bug.a) * size);
          g.lineTo(x + Math.cos(bug.a) * size, y + Math.sin(bug.a) * size);
        }
        g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.55)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(width / 2, 0);
        g.lineTo(width / 2, height);
        g.stroke();
        if (count.current) count.current.textContent = String(found);
      },
    });
    const move = (e: globalThis.PointerEvent) => {
      const r = el.getBoundingClientRect();
      pointer = [e.clientX - r.left, e.clientY - r.top];
    };
    const leave = () => (pointer = null);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      scene.destroy();
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, []);

  return (
    <div className={`${styles.panel} ${styles.compilers}`}>
      <div className={styles.halves}>
        <p>
          <b className={styles.foe} ref={count}>
            {BUGS}
          </b>
          bugs reported across the compilers tested
        </p>
        <p>
          <b>0</b>
          found in the part of CompCert that is proved
        </p>
      </div>
      <canvas
        ref={canvas}
        role="img"
        aria-label="Random programs stream through two halves. On the left they leave 325 red marks, one for each bug. On the right they all pass."
      />
    </div>
  );
}

'use client';

import { useEffect, useRef } from 'react';
import { BUG, MIST, SKY, SUN, random, startStage, type Frame } from './stage';

/**
 * Three nets hang in a current, each with a finer mesh than the one before. A bug is stopped by
 * the first net whose mesh is smaller than it is. The nets are cloths of points and threads, so a
 * catch dents them and the pointer pushes them.
 */
const ROWS = 13;
const COLS = 19;
/** Every how many threads a net shows one, and the smallest bug it holds. */
const NETS = [
  { at: 0.25, every: 3, holds: 6.4 },
  { at: 0.53, every: 2, holds: 3.6 },
  { at: 0.81, every: 1, holds: 2 },
];
const SIZES = [7.6, 7.2, 4.8, 4.4, 4.2, 2.7, 2.5, 2.4, 2.3];

interface Net {
  every: number;
  holds: number;
  p: Float32Array;
  q: Float32Array;
}
interface Bug {
  x: number;
  y: number;
  z: number;
  r: number;
  v: number;
  /** The next net it meets; once held, the net and the point that hold it. */
  next: number;
  held: number;
  since: number;
}

export function Cover({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const rnd = random(40);
    let nets: Net[] = [];
    let bugs: Bug[] = [];
    let dust: { x: number; y: number; d: number }[] = [];
    let W = 0;
    let H = 0;
    let deep = 0;
    let tall = 0;
    let k = 1;
    const pointer = { x: -999, y: -999, vx: 0, vy: 0 };

    const flow = (y: number, z: number, t: number) =>
      1 + 0.55 * Math.sin(y * 0.017 + t * 0.9) + 0.5 * Math.sin(z * 0.02 - t * 0.7 + y * 0.008) + 0.3 * Math.sin(t * 0.37);

    const spawn = (bug: Bug, x: number) => {
      const slips = rnd() < 0.05;
      bug.r = (slips ? 1.5 : SIZES[Math.floor(rnd() * SIZES.length)]) * k;
      bug.x = x;
      bug.y = H / 2 + (rnd() - 0.5) * tall * 0.84;
      bug.z = (rnd() - 0.5) * deep * 0.84;
      bug.v = (38 + rnd() * 46) * k;
      bug.held = -1;
      bug.since = 0;
      bug.next = NETS.findIndex((net) => x < net.at * W);
      if (bug.next < 0) bug.next = NETS.length;
    };

    const build = (w: number, h: number) => {
      W = w;
      H = h;
      k = Math.max(0.62, Math.min(1.25, h / 300));
      tall = h * 0.74;
      deep = Math.min(h * 0.95, w * 0.2);
      nets = NETS.map(({ at, every, holds }) => {
        const p = new Float32Array(ROWS * COLS * 3);
        for (let j = 0; j < ROWS; j++)
          for (let i = 0; i < COLS; i++) {
            const n = (j * COLS + i) * 3;
            const u = i / (COLS - 1);
            const v = j / (ROWS - 1);
            p[n] = at * w + Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 18 * k;
            p[n + 1] = h / 2 + (v - 0.5) * tall;
            p[n + 2] = (u - 0.5) * deep;
          }
        return { every, holds: holds * k, p, q: p.slice() };
      });
      const count = Math.round(Math.max(16, Math.min(46, w / 30)));
      bugs = Array.from({ length: count }, () => {
        const bug: Bug = { x: 0, y: 0, z: 0, r: 0, v: 0, next: 0, held: -1, since: 0 };
        spawn(bug, rnd() * w * 0.8);
        return bug;
      });
      dust = Array.from({ length: Math.round(Math.max(40, w / 8)) }, () => ({ x: rnd() * w, y: rnd() * h, d: 0.3 + rnd() * 0.7 }));
      for (let i = 0; i < 240; i++) step(1 / 60, i / 60);
    };

    const sx = (x: number, z: number) => x + z * 0.5;
    const sy = (y: number, z: number) => y - z * 0.16;

    const step = (dt: number, t: number) => {
      const rest = [(deep / (COLS - 1)) * 1.035, (tall / (ROWS - 1)) * 1.035];
      const a = dt * dt;
      for (const net of nets) {
        const { p, q } = net;
        const fixed = (j: number, i: number) => (j === 0 || j === ROWS - 1) && (i % 6 === 0);
        for (let j = 0; j < ROWS; j++)
          for (let i = 0; i < COLS; i++) {
            if (fixed(j, i)) continue;
            const n = (j * COLS + i) * 3;
            const X = p[n];
            const Y = p[n + 1];
            const Z = p[n + 2];
            const dx = sx(X, Z) - pointer.x;
            const dy = sy(Y, Z) - pointer.y;
            const near = Math.exp(-(dx * dx + dy * dy) / (2 * 60 * 60));
            const wind = 150 * flow(Y, Z, t) * k + near * (pointer.vx * 9 + Math.sign(dx || 1) * 420);
            p[n] += (X - q[n]) * 0.975 + wind * a;
            p[n + 1] += (Y - q[n + 1]) * 0.975 + (12 + near * pointer.vy * 6) * a;
            p[n + 2] += (Z - q[n + 2]) * 0.975;
            q[n] = X;
            q[n + 1] = Y;
            q[n + 2] = Z;
          }
        const pull = (m: number, n: number, length: number, mf: boolean, nf: boolean) => {
          const dx = p[n] - p[m];
          const dy = p[n + 1] - p[m + 1];
          const dz = p[n + 2] - p[m + 2];
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
          const s = (d - length) / d;
          const wm = mf ? 0 : nf ? 1 : 0.5;
          const wn = nf ? 0 : mf ? 1 : 0.5;
          p[m] += dx * s * wm;
          p[m + 1] += dy * s * wm;
          p[m + 2] += dz * s * wm;
          p[n] -= dx * s * wn;
          p[n + 1] -= dy * s * wn;
          p[n + 2] -= dz * s * wn;
        };
        for (let pass = 0; pass < 5; pass++)
          for (let j = 0; j < ROWS; j++)
            for (let i = 0; i < COLS; i++) {
              const n = (j * COLS + i) * 3;
              if (i + 1 < COLS) pull(n, n + 3, rest[0], fixed(j, i), fixed(j, i + 1));
              if (j + 1 < ROWS) pull(n, n + COLS * 3, rest[1], fixed(j, i), fixed(j + 1, i));
            }
      }
      for (const bug of bugs) {
        if (bug.held >= 0) {
          bug.since += dt;
          if (bug.since > 7 + (bug.v % 5)) spawn(bug, -20 - rnd() * 80);
          continue;
        }
        const f = flow(bug.y, bug.z, t);
        bug.x += bug.v * (0.55 + 0.45 * f) * dt;
        bug.y += Math.sin(t * 1.3 + bug.v) * 7 * dt;
        const dx = sx(bug.x, bug.z) - pointer.x;
        const dy = sy(bug.y, bug.z) - pointer.y;
        const near = Math.exp(-(dx * dx + dy * dy) / (2 * 50 * 50));
        bug.x += near * pointer.vx * dt * 0.8;
        bug.y += near * pointer.vy * dt * 0.8;
        if (bug.next < nets.length) {
          const net = nets[bug.next];
          const i = Math.max(1, Math.min(COLS - 2, Math.round((bug.z / deep + 0.5) * (COLS - 1))));
          const j = Math.max(1, Math.min(ROWS - 2, Math.round(((bug.y - H / 2) / tall + 0.5) * (ROWS - 1))));
          const n = (j * COLS + i) * 3;
          if (bug.x >= net.p[n]) {
            if (bug.r >= net.holds) {
              bug.held = n;
              net.q[n] -= bug.v * bug.r * 0.012;
              net.q[n - 3] -= bug.v * bug.r * 0.006;
              net.q[n + 3] -= bug.v * bug.r * 0.006;
            } else bug.next++;
          }
        }
        if (bug.x > W + 60) spawn(bug, -20 - rnd() * 60);
      }
      pointer.vx *= 0.86;
      pointer.vy *= 0.86;
    };

    const draw = ({ g, w, t, dt, calm }: Frame) => {
      if (dt && !calm) step(1 / 60, t + 4);
      g.lineCap = 'round';
      g.strokeStyle = MIST;
      g.lineWidth = 1.2;
      g.beginPath();
      for (const s of dust) {
        const f = flow(s.y, s.x * 0.3, t);
        s.x += s.d * f * 46 * dt;
        if (s.x > w + 20) s.x = -20;
        const lean = Math.sin(s.x * 0.012 + t * 0.5 + s.y * 0.02) * 0.28;
        const l = 4 + 7 * s.d * f;
        g.moveTo(s.x, s.y);
        g.lineTo(s.x + Math.cos(lean) * l, s.y + Math.sin(lean) * l);
      }
      g.stroke();
      nets.forEach((net, index) => {
        const { p, every } = net;
        g.strokeStyle = SKY;
        g.lineWidth = 0.95;
        g.beginPath();
        for (let j = 0; j < ROWS; j += every)
          for (let i = 0; i < COLS; i++) {
            const n = (j * COLS + i) * 3;
            if (i) g.lineTo(sx(p[n], p[n + 2]), sy(p[n + 1], p[n + 2]));
            else g.moveTo(sx(p[n], p[n + 2]), sy(p[n + 1], p[n + 2]));
          }
        for (let i = 0; i < COLS; i += every)
          for (let j = 0; j < ROWS; j++) {
            const n = (j * COLS + i) * 3;
            if (j) g.lineTo(sx(p[n], p[n + 2]), sy(p[n + 1], p[n + 2]));
            else g.moveTo(sx(p[n], p[n + 2]), sy(p[n + 1], p[n + 2]));
          }
        g.stroke();
        g.fillStyle = SUN;
        g.beginPath();
        for (const bug of bugs) {
          if (bug.held < 0 || bug.next !== index) continue;
          bug.x = p[bug.held];
          const left = 7 + (bug.v % 5) - bug.since;
          const r = bug.r * Math.min(1, Math.max(0, left * 1.6));
          const x = sx(p[bug.held], p[bug.held + 2]);
          const y = sy(p[bug.held + 1], p[bug.held + 2]);
          g.moveTo(x + r, y);
          g.arc(x, y, r, 0, 7);
        }
        g.fill();
      });
      g.fillStyle = BUG;
      g.beginPath();
      for (const bug of bugs) {
        if (bug.held >= 0) continue;
        const x = sx(bug.x, bug.z);
        const y = sy(bug.y, bug.z);
        g.moveTo(x + bug.r, y);
        g.arc(x, y, bug.r, 0, 7);
      }
      g.fill();
    };

    const stage = startStage(canvas, draw, build);
    const area = canvas.parentElement ?? canvas;
    const move = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      if (pointer.x > -900) {
        pointer.vx = Math.max(-260, Math.min(260, pointer.vx + (x - pointer.x) * 5));
        pointer.vy = Math.max(-260, Math.min(260, pointer.vy + (y - pointer.y) * 5));
      }
      pointer.x = x;
      pointer.y = y;
    };
    const leave = () => {
      pointer.x = pointer.y = -999;
    };
    area.addEventListener('pointermove', move);
    area.addEventListener('pointerleave', leave);
    return () => {
      stage.dispose();
      area.removeEventListener('pointermove', move);
      area.removeEventListener('pointerleave', leave);
    };
  }, []);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

export default Cover;

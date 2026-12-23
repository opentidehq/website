'use client';

import { useRef } from 'react';
import { SKY, SUN, useStage } from './stage';
import styles from './python-to-rust.module.css';

/**
 * Two engines read the same thing. Each is a set of fine lines, laid one over the other, and a
 * yellow point marks every place where they cross: a difference. Around the pointer the two sets
 * fall into register, and the differences are gone.
 */
export function Cover() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useStage(canvas, (g) => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const host = canvas.current!;
    let W = 0;
    let H = 0;
    let time = 4;
    let own = false;
    let x = 0.66;
    let y = 0.5;
    let toX = x;
    let toY = y;

    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const box = host.getBoundingClientRect();
      own = true;
      toX = (event.clientX - box.left) / box.width;
      toY = (event.clientY - box.top) / box.height;
    };
    const leave = () => {
      own = false;
    };
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', leave);

    const swell = (px: number, line: number) =>
      Math.sin(px * 0.0072 + line * 0.16 + time * 0.42) * 7 +
      Math.sin(px * 0.0031 - line * 0.09 - time * 0.27) * 11;

    function draw() {
      g.clearRect(0, 0, W, H);
      const gap = Math.max(9, Math.min(13, H / 28));
      const step = 7;
      const reach = Math.max(150, Math.min(W * 0.25, 330));
      const cx = x * W;
      const cy = y * H;
      const lines = Math.ceil(H / gap) + 8;

      // How far the second engine is from the first at a point, in line gaps.
      const apart = (px: number, py: number) => {
        const near = Math.hypot(px - cx, (py - cy) * 1.25) / reach;
        const t = Math.max(0, Math.min(1, (near - 0.55) / 0.75));
        const off = t * t * (3 - 2 * t);
        return (
          off *
          (3.1 * Math.sin((px / W) * 5.2 + py * 0.004 + time * 0.16) +
            1.5 * Math.sin(px * 0.004 - py * 0.011 - time * 0.21))
        );
      };

      g.lineWidth = 1.15;
      g.strokeStyle = SKY;
      g.globalAlpha = 0.72;
      g.beginPath();
      for (let line = -4; line < lines; line++) {
        for (let px = -step; px <= W + step; px += step) {
          const py = line * gap + swell(px, line);
          if (px < 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
      }
      g.stroke();

      g.globalAlpha = 1;
      g.strokeStyle = '#ffffff';
      const points: number[] = [];
      g.beginPath();
      for (let line = -4; line < lines; line++) {
        let before = 0;
        for (let px = -step; px <= W + step; px += step) {
          const base = line * gap + swell(px, line);
          const off = apart(px, base);
          const py = base + off * gap;
          if (px < 0) g.moveTo(px, py);
          else {
            g.lineTo(px, py);
            const from = Math.floor(before);
            const to = Math.floor(off);
            if (from !== to && Math.max(Math.abs(before), Math.abs(off)) > 0.6) points.push(px - step / 2, py);
          }
          before = off;
        }
      }
      g.stroke();

      g.fillStyle = SUN;
      g.beginPath();
      for (let i = 0; i < points.length; i += 2) {
        g.moveTo(points[i] + 2.6, points[i + 1]);
        g.arc(points[i], points[i + 1], 2.6, 0, 7);
      }
      g.fill();
    }

    return {
      resize(width, height) {
        W = width;
        H = height;
      },
      frame(seconds) {
        if (!calm) {
          time += seconds;
          if (!own) {
            toX = 0.56 + 0.27 * Math.sin(time * 0.31);
            toY = 0.5 + 0.2 * Math.sin(time * 0.47);
          }
          const ease = 1 - Math.exp(-seconds * (own ? 6 : 1.6));
          x += (toX - x) * ease;
          y += (toY - y) * ease;
        }
        draw();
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

export default Cover;

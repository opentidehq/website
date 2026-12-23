'use client';

import { useEffect, useRef, useState } from 'react';
import { MONTHS } from './growth.ts';
import { usePlayer } from '../figure';
import { Bar, turnOf, useClock } from './parts.tsx';
import { random, startStage, type Frame, type Stage } from './stage.ts';
import s from './post.module.css';

const n = (value: number) => value.toLocaleString('en');
const short = (lines: number) => (lines >= 1e6 ? `${(lines / 1e6).toFixed(1)}M` : `${Math.round(lines / 1000)}k`);
const TOTAL = { name: 'June to 22 December', merged: 0, features: 0, releases: 0, lines: MONTHS[MONTHS.length - 1].lines as number };
for (const month of MONTHS) {
  TOTAL.merged += month.merged;
  TOTAL.features += month.features;
  TOTAL.releases += month.releases;
}

/** Seconds a month takes to come down, and a single dot. */
const MONTH = 1.1;
const FALL = 0.75;
/** A step a month, and then the whole. */
const HOLDS = MONTHS.map(({ merged }) => (merged > 500 ? 2600 : 1500));

interface Grain {
  month: number;
  x: number;
  y: number;
  at: number;
  feature: boolean;
  /** How far the pointer has pushed it, and how fast it moves back. */
  dx: number;
  dy: number;
  vx: number;
  vy: number;
}

/** Every merged pull request is one dot, piled up by month. */
export function Growth() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = usePlayer(root, HOLDS);
  const clock = useClock(player);
  const stage = useRef<Stage | null>(null);
  const [month, setMonth] = useState<number | null>(null);
  const hovered = useRef<number | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!canvas.current) return;
    let grains: Grain[] = [];
    let size = 4;
    const place = (w: number, h: number) => {
      const rnd = random(22);
      const small = w < 560;
      const column = w / MONTHS.length;
      const inner = column * (small ? 0.84 : 0.78);
      const floor = h - (small ? 44 : 48);
      // As large as lets the tallest month fit under the top.
      const most = Math.max(...MONTHS.map(({ merged }) => merged));
      size = Math.floor(Math.sqrt((inner * (floor - 14)) / most) * 10) / 10;
      const across = Math.floor(inner / size);
      grains = MONTHS.flatMap(({ merged, features }, m) => {
        // The features are spread through the month, each in a place of its own.
        const isFeature = new Set<number>();
        for (let i = 0; i < features; i++) isFeature.add(Math.floor(((i + rnd()) / features) * merged));
        return Array.from({ length: merged }, (_, i): Grain => ({
          month: m,
          x: column * m + (column - across * size) / 2 + ((i % across) + 0.5) * size,
          y: floor - (Math.floor(i / across) + 0.5) * size,
          at: ((i + rnd()) / (merged + 1)) * MONTH + rnd() * 0.3,
          feature: isFeature.has(i),
          dx: 0,
          dy: 0,
          vx: 0,
          vy: 0,
        }));
      });
    };
    const draw = ({ g, w, h, dt, calm }: Frame) => {
      const now = clock.current;
      if (now.live) now.since += dt;
      const small = w < 560;
      const column = w / MONTHS.length;
      const floor = h - (small ? 44 : 48);
      const p = pointer.current;
      for (const feature of [false, true]) {
        for (const lit of [false, true]) {
          g.fillStyle = feature ? '#001489' : '#aebcff';
          g.globalAlpha = hovered.current === null || lit ? 1 : 0.35;
          g.beginPath();
          for (const d of grains) {
            if (d.feature !== feature || (d.month === hovered.current) !== lit) continue;
            const age = d.month < now.step ? 9 : d.month > now.step ? -1 : calm ? 9 : now.since - d.at;
            if (age < 0) continue;
            const u = Math.min(1, age / FALL);
            // Free fall, and a small bounce at the end of it.
            const fall = u < 0.72 ? 1 - (u / 0.72) ** 2 : 0.05 * Math.sin(((u - 0.72) / 0.28) * Math.PI);
            if (dt && u === 1) {
              if (p) {
                const ax = d.x + d.dx - p.x;
                const ay = d.y + d.dy - p.y;
                const q = Math.exp(-(ax * ax + ay * ay) / 700);
                const away = Math.hypot(ax, ay) || 1;
                d.vx += (ax / away) * q * 1500 * dt;
                d.vy += (ay / away) * q * 1500 * dt;
              }
              d.vx += (-d.dx * 90 - d.vx * 11) * dt;
              d.vy += (-d.dy * 90 - d.vy * 11) * dt;
              d.dx += d.vx * dt;
              d.dy += d.vy * dt;
            }
            const x = d.x + d.dx;
            const y = Math.min(floor - size / 2, d.y + d.dy) - fall * (d.y + 10);
            g.moveTo(x + size * 0.38, y);
            g.arc(x, y, size * 0.38, 0, 7);
          }
          g.fill();
        }
      }
      g.globalAlpha = 1;
      g.fillStyle = '#001489';
      g.fillRect(0, floor + 1, w, 1);
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      MONTHS.forEach(({ name, lines }, m) => {
        const x = column * (m + 0.5);
        g.fillStyle = '#001489';
        g.font = `${m === hovered.current ? 650 : 560} ${small ? 12 : 15}px "Geist Variable", Geist, system-ui, sans-serif`;
        g.fillText(small ? name.slice(0, 3) : name, x, floor + 20);
        g.fillStyle = '#4051a3';
        g.font = `450 ${small ? 11 : 14}px "Geist Variable", Geist, system-ui, sans-serif`;
        g.fillText(small ? short(lines) : `${short(lines)} lines`, x, floor + 38);
      });
    };
    const running = startStage(canvas.current, draw, place);
    stage.current = running;
    return () => running.dispose();
  }, [clock]);
  const turn = turnOf(player);
  useEffect(() => stage.current?.poke(), [turn]);

  const at = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left;
    const next = Math.max(0, Math.min(MONTHS.length - 1, Math.floor((x / box.width) * MONTHS.length)));
    pointer.current = event.pointerType === 'touch' ? null : { x, y: event.clientY - box.top };
    hovered.current = next;
    setMonth(next);
  };
  const leave = () => {
    pointer.current = null;
    hovered.current = null;
    setMonth(null);
  };
  const shown = month !== null ? MONTHS[month] : player.done ? TOTAL : MONTHS[player.step];
  return (
    <div className={`${s.fig} ${s.growth}`} ref={root}>
      <p>{shown.name}</p>
      <dl>
        <div>
          <dt>
            <i style={{ background: '#aebcff' }} />
            pull requests merged
          </dt>
          <dd>{n(shown.merged)}</dd>
        </div>
        <div>
          <dt>
            <i style={{ background: '#001489' }} />
            of them new features
          </dt>
          <dd>{n(shown.features)}</dd>
        </div>
        <div>
          <dt>releases</dt>
          <dd>{n(shown.releases)}</dd>
        </div>
        <div>
          <dt>lines of code</dt>
          <dd>{n(shown.lines)}</dd>
        </div>
      </dl>
      <canvas
        ref={canvas}
        role="img"
        aria-label={MONTHS.map((m) => `${m.name}: ${m.merged} pull requests merged, ${m.features} of them features, ${m.releases} releases, ${n(m.lines)} lines of code`).join('. ')}
        onPointerMove={at}
        onPointerDown={at}
        onPointerLeave={(event) => event.pointerType !== 'touch' && leave()}
      />
      <Bar player={player} name="opentide’s growth">{player.done ? 'All of it' : MONTHS[player.step].name}</Bar>
    </div>
  );
}

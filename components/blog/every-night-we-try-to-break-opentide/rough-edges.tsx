'use client';

import { useEffect, useRef, useState } from 'react';
import { EDGES, edgeAt, offAt } from './edges.ts';
import { BUG, MIST, SKY, SUN, startStage, type Frame, type Stage } from './stage.ts';
import s from './post.module.css';

/** Seconds the first pass takes, and from finding an edge to holding it. */
const PASS = 9;
const HOLD = 1.3;

interface Probe {
  /** 0 to 1 along the line, and the edge it lands on. */
  u: number;
  edge: number | null;
  /** 0 is up, 1 is touching. */
  down: number;
  speed: number;
  touched: boolean;
}

/** Probes pressed onto what a platform really does, over what its documentation says. */
export function RoughEdges() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const [chosen, setChosen] = useState(0);
  const world = useRef({ chosen: 0, touched: false, pointer: null as number | null });

  const choose = (edge: number, byReader: boolean) => {
    const w = world.current;
    if (byReader) w.touched = true;
    w.chosen = edge;
    setChosen(edge);
    stage.current?.poke();
  };

  useEffect(() => {
    if (!canvas.current) return;
    let probes: Probe[] = [];
    const found: (number | null)[] = EDGES.map(() => null);
    const place = (w: number) => {
      const count = Math.round(w / (w < 620 ? 5.4 : 8));
      const old = probes;
      probes = Array.from({ length: count }, (_, i): Probe => {
        const u = (i + 0.5) / count;
        const before = old[Math.floor(u * old.length)];
        return { u, edge: edgeAt(u), down: 0, speed: 0, touched: before?.touched ?? false };
      });
    };
    const draw = ({ g, w, h, t, dt, calm }: Frame) => {
      const state = world.current;
      const small = w < 620;
      const deep = small ? 30 : 46;
      const rest = small ? 58 : 66;
      const doc = (u: number) => h * 0.6 + Math.sin(u * 7.2 + 0.6) * (small ? 9 : 15) + Math.sin(u * 15 + 2) * (small ? 3 : 5);
      const real = (u: number) => doc(u) + offAt(u) * deep;
      const head = calm ? 2 : (t - 0.4) / PASS;

      for (const p of probes) {
        const near = (at: number | null, reach: number) => at !== null && Math.abs(p.u - at) * w < reach;
        const pressed = calm || near(head, small ? 26 : 44) || near(state.pointer, small ? 30 : 52) || (p.edge !== null && p.edge === state.chosen && head > EDGES[p.edge].at);
        if (calm) {
          p.down = 1;
          p.touched = true;
        } else if (dt) {
          p.speed += (pressed ? 26 - p.speed * 1.5 : -p.down * 30 - p.speed * 7) * dt;
          p.down += p.speed * dt;
          if (p.down >= 1) {
            p.down = 1;
            p.speed = p.speed > 2 ? -p.speed * 0.22 : 0;
            p.touched = true;
          } else if (p.down < 0) {
            p.down = 0;
            p.speed = 0;
          }
        }
      }
      EDGES.forEach(({ at }, i) => {
        if (found[i] !== null || !probes.every((p) => p.edge !== i || p.touched)) return;
        found[i] = calm ? t - 9 : t;
        if (!state.touched && !calm && head < at + 0.2) choose(i, false);
      });
      const held = (i: number) => (found[i] === null ? 0 : Math.max(0, Math.min(1, (t - found[i] - HOLD) / 0.5)));

      // The documented line.
      g.lineWidth = small ? 1.2 : 1.5;
      g.strokeStyle = MIST;
      g.beginPath();
      for (let x = 0; x <= w; x += 3) g.lineTo(x, doc(x / w));
      g.stroke();

      // The probes.
      const tip = (p: Probe) => {
        const end = real(p.u);
        return rest + (end - rest) * p.down;
      };
      g.lineWidth = 1;
      for (const lit of [false, true]) {
        g.strokeStyle = lit ? SKY : 'rgba(174,188,255,.34)';
        g.beginPath();
        for (const p of probes) {
          if (p.down > 0.02 !== lit) continue;
          g.moveTo(p.u * w, small ? 34 : 40);
          g.lineTo(p.u * w, tip(p));
        }
        g.stroke();
      }

      // What they touched stays: the tenant's real shape, probe by probe.
      g.lineWidth = small ? 1.8 : 2.4;
      g.lineJoin = 'round';
      for (let i = 1; i < probes.length; i++) {
        const [a, b] = [probes[i - 1], probes[i]];
        if (!a.touched || !b.touched) continue;
        const edge = a.edge ?? b.edge;
        g.strokeStyle = edge === null ? '#fff' : held(edge) > 0 ? SUN : BUG;
        g.beginPath();
        g.moveTo(a.u * w, real(a.u));
        g.lineTo(b.u * w, real(b.u));
        g.stroke();
      }
      const r = small ? 1.9 : 2.7;
      for (const p of probes) {
        const wrong = p.edge !== null;
        const keep = wrong ? held(p.edge as number) : 0;
        g.fillStyle = !p.touched ? SKY : !wrong ? '#fff' : keep > 0 ? SUN : BUG;
        const y = p.touched ? real(p.u) : tip(p);
        const beat = wrong && keep > 0 && keep < 1 ? 1 + Math.sin(keep * Math.PI) : 1;
        g.beginPath();
        g.arc(p.u * w, y, r * beat * (wrong && p.touched ? 1.25 : 1), 0, 7);
        g.fill();
      }

      // The chosen edge, named under the line.
      const label = (text: string, x: number, y: number, align: CanvasTextAlign, colour: string) => {
        g.font = `540 ${small ? 12.5 : 14.5}px "Geist Variable", Geist, system-ui, sans-serif`;
        g.textAlign = align;
        g.textBaseline = 'alphabetic';
        g.fillStyle = colour;
        g.fillText(text, x, y);
      };
      const edge = EDGES[state.chosen];
      if (found[state.chosen] !== null) {
        const x = edge.at * w;
        const y = h - (small ? 32 : 36);
        g.strokeStyle = '#fff';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(x - edge.half * w, y);
        g.lineTo(x + edge.half * w, y);
        g.stroke();
        const room = g.measureText(edge.name).width / 2 + 40;
        label(edge.name, Math.max(room, Math.min(w - room, x)), y + 20, 'center', '#fff');
      }
      let left = small ? 14 : 24;
      for (const [colour, text] of [['#fff', 'as expected'], [BUG, 'a surprise'], [SUN, 'held by a test']]) {
        const y = small ? 22 : 26;
        g.fillStyle = colour;
        g.beginPath();
        g.arc(left + 4, y - 4.5, small ? 3.4 : 4, 0, 7);
        g.fill();
        label(text, left + (small ? 12 : 14), y, 'left', SKY);
        left += g.measureText(text).width + (small ? 28 : 38);
      }
    };
    stage.current = startStage(canvas.current, draw, place);
    return () => stage.current?.dispose();
  }, []);

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const u = (event.clientX - box.left) / box.width;
    world.current.pointer = u;
    const edge = edgeAt(u, 0.02);
    if (edge !== null && edge !== world.current.chosen) choose(edge, true);
  };

  return (
    <div className={`${s.fig} ${s.edges}`}>
      <canvas
        ref={canvas}
        role="img"
        aria-label="A row of probes pressed onto a line. Almost everywhere they land where the documentation says. In five places they do not, and those places turn from red to yellow once a test holds them."
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={() => {
          world.current.pointer = null;
        }}
      />
      <div className={s.edgeTabs} role="group" aria-label="What the tenant did">
        {EDGES.map(({ issue, name }, i) => (
          <button type="button" key={issue} aria-pressed={i === chosen} onClick={() => choose(i, true)}>
            {name}
          </button>
        ))}
      </div>
      {/* All five are laid out on top of each other, so changing one moves nothing. */}
      <div className={s.stack}>
        {EDGES.map((edge, i) => {
          const cut = edge.answered.indexOf(edge.odd);
          return (
            <div className={s.edge} key={edge.issue} data-now={i === chosen || undefined} aria-hidden={i !== chosen} inert={i !== chosen}>
              <pre tabIndex={0} aria-label="What we sent, and the answer">
                <span className={s.m}>{'// we send\n'}</span>
                {edge.sent}
                <span className={s.m}>{'\n\n// the tenant answers\n'}</span>
                {edge.answered.slice(0, cut)}
                <span className={s.bad}>{edge.odd}</span>
                {edge.answered.slice(cut + edge.odd.length)}
              </pre>
              <dl>
                <dt>We assumed</dt>
                <dd>{edge.assumed}</dd>
                <dt>The tenant</dt>
                <dd>{edge.did}</dd>
                <dt>Since then</dt>
                <dd>
                  {edge.now} <a href={`https://github.com/opentidehq/opentide/issues/${edge.issue}`}>#{edge.issue}</a>
                </dd>
              </dl>
            </div>
          );
        })}
      </div>
    </div>
  );
}

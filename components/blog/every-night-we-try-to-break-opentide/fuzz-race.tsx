'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BUG, SKY, SUN, startStage, type Frame, type Stage } from './stage.ts';
import type { LaneEvent, LaneRequest } from './fuzz.worker.ts';
import { spawnLane, buildUrl } from './builds.ts';
import { generators } from './kql.ts';
import { tintKql } from './tint.tsx';
import { YourQuery } from './your-query.tsx';
import s from './post.module.css';

const OLD = '1.0.0';
const NEW = '1.4.1';
/** Shaped queries a second against 1.0.0: slow enough to watch. */
const PACE = 45;
/** Without a crash, a lane stops by itself after this long. */
const REST_MS = 60_000;

type Phase = 'idle' | 'loading' | 'racing' | 'shrinking' | 'shrunk' | 'loading-new' | 'today' | 'rested' | 'failed';
type Tally = { ran: number; depths: number[]; crashes: number; text: string };
const EMPTY: Tally = { ran: 0, depths: [0, 0, 0, 0], crashes: 0, text: '' };
/** What each lane makes up, to look at before anything runs. */
const SAMPLE = generators(2);
const BEFORE: [Tally, Tally] = [
  { ...EMPTY, text: SAMPLE.noise() },
  { ...EMPTY, text: SAMPLE.shaped() },
];
const n = (value: number) => value.toLocaleString('en');

const GATES = ['Is it KQL?', 'Do the names exist?', 'Is the rest right?'];
const SHORT_GATES = ['Is it KQL?', 'Real names?', 'All right?'];
const GATE_Y = [0.26, 0.54, 0.82];
const POINTS = 40;

interface Drop {
  lane: 0 | 1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  depth: number;
  gate: number;
  /** Seconds since it was turned away, or -1. */
  out: number;
  crash: boolean;
}

/** The picture: queries fall through three skins, and a skin that turns one away takes the hit. */
class Fall {
  drops: Drop[] = [];
  skins = Array.from({ length: 6 }, () => ({ y: new Float32Array(POINTS), v: new Float32Array(POINTS) }));
  tallies: Tally[] = [EMPTY, EMPTY];
  crash: Drop | null = null;
  settled = false;
  pointer: { x: number; y: number } | null = null;

  add(lane: 0 | 1, depth: number, crash = false) {
    if (this.drops.length > 260 && !crash) return;
    // A crash comes to rest where no label is.
    const x = crash ? 0.56 + Math.random() * 0.16 : 0.03 + Math.random() * 0.94;
    const drop: Drop = { lane, x, y: -6 - Math.random() * 20, vx: 0, vy: 60, depth, gate: 0, out: -1, crash };
    if (crash) this.crash = drop;
    this.drops.push(drop);
  }

  hit(skin: number, x: number, force: number) {
    const { v } = this.skins[skin];
    const at = x * (POINTS - 1);
    for (let i = 1; i < POINTS - 1; i++) v[i] += force * Math.exp(-((i - at) ** 2) / 5);
  }

  draw = ({ g, w, h, dt, t, calm }: Frame) => {
    const half = w / 2;
    const pad = Math.min(24, half * 0.09);
    const span = half - pad * 2;
    const X = (lane: number, x: number) => lane * half + pad + x * span;
    const small = w < 620;
    if (dt) {
      for (let pass = 0; pass < 2; pass++)
        for (const { y, v } of this.skins)
          for (let i = 1; i < POINTS - 1; i++) {
            v[i] += ((y[i - 1] + y[i + 1] - 2 * y[i]) * 900 - y[i] * 90) * (dt / 2);
            v[i] *= 1 - 2.2 * dt;
          }
      for (const { y, v } of this.skins) for (let i = 1; i < POINTS - 1; i++) y[i] = Math.max(-26, Math.min(26, y[i] + v[i] * dt));
    }
    g.font = `500 ${small ? 12 : 14}px "Geist Variable", Geist, system-ui, sans-serif`;
    g.lineWidth = 1.4;
    for (let lane = 0; lane < 2; lane++)
      GATE_Y.forEach((gate, k) => {
        const { y } = this.skins[lane * 3 + k];
        g.strokeStyle = SKY;
        g.beginPath();
        for (let i = 0; i < POINTS; i++) {
          const px = X(lane, i / (POINTS - 1));
          if (i) g.lineTo(px, gate * h + y[i]);
          else g.moveTo(px, gate * h);
        }
        g.stroke();
        g.fillStyle = SKY;
        g.textBaseline = 'top';
        g.textAlign = 'left';
        g.fillText((small ? SHORT_GATES : GATES)[k], X(lane, 0), gate * h + (small ? 9 : 13));
        const stopped = this.tallies[lane].depths[k];
        if (stopped) {
          g.fillStyle = '#fff';
          g.textAlign = 'right';
          g.fillText(small ? n(stopped) : `${n(stopped)} stopped`, X(lane, 1), gate * h + (small ? 9 : 13));
        }
      });

    const p = this.pointer;
    for (const d of this.drops) {
      if (this.settled && d === this.crash) continue;
      d.vy += 620 * dt;
      if (p) {
        const dx = X(d.lane, d.x) - p.x;
        const dy = d.y - p.y;
        const near = Math.exp(-(dx * dx + dy * dy) / 2200);
        d.vx += (Math.sign(dx || 1) * near * 5 * dt * 300) / span;
        d.vy -= near * 500 * dt;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.out >= 0) d.out += dt;
      else if (d.gate < 3 && d.y > GATE_Y[d.gate] * h - 3) {
        const stops = !d.crash && d.depth === d.gate;
        this.hit(d.lane * 3 + d.gate, d.x, stops ? d.vy * 0.17 : d.vy * 0.04);
        if (stops) {
          d.out = 0;
          d.vy *= -0.32;
          d.vx = (Math.random() - 0.5) * 0.4;
          d.y = GATE_Y[d.gate] * h - 3;
        } else d.gate++;
      }
      if (d.crash && d.y > h * 0.92) {
        d.y = h * 0.92;
        this.settled = true;
        for (let k = 0; k < 3; k++) this.hit(3 + k, d.x, 260 - k * 60);
      }
    }
    this.drops = this.drops.filter((d) => d === this.crash || (d.y < h + 10 && d.out < 0.7));
    for (const d of this.drops) {
      if (d.crash) continue;
      const fade = d.out < 0 ? 1 : 1 - d.out / 0.7;
      g.fillStyle = d.out < 0 ? '#fff' : SKY;
      g.beginPath();
      g.arc(X(d.lane, d.x), d.y, 2.4 * fade + 0.3, 0, 7);
      g.fill();
    }
    if (this.crash) {
      const { lane, x } = this.crash;
      const y = calm ? h * 0.92 : this.crash.y;
      const found = this.tallies[1].text !== '' && this.found;
      g.fillStyle = found ? SUN : BUG;
      g.beginPath();
      g.arc(X(lane, x), y, 7, 0, 7);
      g.fill();
      if (this.settled || calm) {
        g.strokeStyle = found ? SUN : BUG;
        g.lineWidth = 1.6;
        g.beginPath();
        g.arc(X(lane, x), y, calm ? 13 : 12 + 2 * Math.sin(t * 5), 0, 7);
        g.stroke();
      }
    }
  };
  found = false;
}

/** Two fuzzers, one real build of opentide each, in the reader's browser. */
export function FuzzRace() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [received, setReceived] = useState(0);
  const [tallies, setTallies] = useState(BEFORE);
  const [crashed, setCrashed] = useState<{ text: string; smallest: string; ran: number } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const fall = useRef<Fall | null>(null);
  const workers = useRef<Worker[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const stop = useCallback(() => {
    for (const worker of workers.current) worker.terminate();
    for (const timer of timers.current) clearTimeout(timer);
    workers.current = [];
    timers.current = [];
  }, []);

  useEffect(() => {
    if (!canvas.current) return;
    fall.current = new Fall();
    const running = startStage(canvas.current, fall.current.draw);
    stage.current = running;
    return () => {
      running.dispose();
      stop();
    };
  }, [stop]);

  const update = (lane: 0 | 1, change: (tally: Tally) => Tally) =>
    setTallies((before) => {
      const after: [Tally, Tally] = [before[0], before[1]];
      after[lane] = change(before[lane]);
      if (fall.current) fall.current.tallies = after;
      return after;
    });

  /** Start one lane; `listen` hears what it does not handle itself. */
  const launch = (lane: 0 | 1, request: Omit<LaneRequest, 'type' | 'seed'>, listen: (event: LaneEvent) => void) => {
    const worker = spawnLane();
    workers.current.push(worker);
    worker.onerror = () => setPhase('failed');
    worker.onmessage = ({ data }: MessageEvent<LaneEvent>) => {
      if (data.type === 'tick') {
        update(lane, (tally) => ({
          ...tally,
          ran: data.ran,
          depths: tally.depths.map((count, i) => count + data.depths[i]),
          text: data.samples.at(-1)?.text ?? tally.text,
        }));
        for (const sample of data.samples) fall.current?.add(lane, sample.depth);
        stage.current?.poke();
      } else if (data.type === 'failed') setPhase('failed');
      listen(data);
    };
    const seed = crypto.getRandomValues(new Int32Array(1))[0];
    worker.postMessage({ type: 'run', seed, ...request } satisfies LaneRequest);
    return worker;
  };

  const race = () => {
    stop();
    if (fall.current) Object.assign(fall.current, { drops: [], crash: null, settled: false, found: false });
    setTallies([EMPTY, EMPTY]);
    setCrashed(null);
    setReceived(0);
    setPhase('loading');
    const base = buildUrl(OLD);
    const texts: string[] = [];
    launch(1, { base, lane: 'shaped', pace: PACE }, (event) => {
      if (event.type === 'progress') setReceived(event.received);
      else if (event.type === 'ready') {
        setPhase('racing');
        const noise = launch(0, { base, module: event.module, lane: 'noise', pace: 0 }, () => {});
        timers.current.push(setTimeout(() => noise.terminate(), REST_MS));
      } else if (event.type === 'crash') {
        fall.current?.add(1, 3, true);
        update(1, (tally) => ({ ...tally, ran: event.ran, crashes: 1, text: event.text }));
        setCrashed({ text: event.text, smallest: event.text, ran: event.ran });
        setPhase('shrinking');
        texts.push(event.text);
      } else if (event.type === 'smaller') texts.push(event.text);
      else if (event.type === 'shrunk') {
        // The shrinking is over in milliseconds: show it at reading speed.
        const slow = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420;
        texts.forEach((text, i) =>
          timers.current.push(
            setTimeout(() => {
              setCrashed((before) => before && { ...before, smallest: text });
              if (i < texts.length - 1) return;
              if (fall.current) fall.current.found = true;
              stage.current?.poke();
              setPhase('shrunk');
            }, 1500 * Math.sign(slow) + i * slow),
          ),
        );
      }
    });
  };

  /** The reader has seen enough: the numbers stay. */
  const halt = () => {
    stop();
    setPhase(phase === 'today' ? 'rested' : 'idle');
  };

  const tryToday = () => {
    if (!crashed) return;
    stop();
    if (fall.current) Object.assign(fall.current, { drops: [], crash: null, settled: false, found: false });
    setTallies([tallies[0], EMPTY]);
    setReceived(0);
    setPhase('loading-new');
    const worker = launch(1, { base: buildUrl(NEW), lane: 'shaped', pace: 0, first: [crashed.smallest, crashed.text] }, (event) => {
      if (event.type === 'progress') setReceived(event.received);
      else if (event.type === 'ready') {
        setPhase('today');
        timers.current.push(
          setTimeout(() => {
            worker.terminate();
            setPhase('rested');
          }, REST_MS),
        );
      } else if (event.type === 'crash') {
        update(1, (tally) => ({ ...tally, crashes: 1, text: event.text }));
        fall.current?.add(1, 3, true);
        setPhase('rested');
      }
    });
  };

  const [noise, shaped] = tallies;
  const isNew = phase === 'loading-new' || phase === 'today' || phase === 'rested';
  const megabytes = (received / 1e6).toFixed(0);
  const loading = phase === 'loading' || phase === 'loading-new';
  const showSmallest = (phase === 'shrinking' || phase === 'shrunk') && crashed;

  return (
    <div className={`${s.fig} ${s.fuzz}`}>
      <div className={s.lanes}>
        {([['Any characters at all', noise, OLD], ['Shaped like a query', shaped, isNew ? NEW : OLD]] as const).map(([title, tally, version]) => (
          <div className={s.lane} key={title}>
            <h4>{title}</h4>
            <dl>
              <div>
                <dt>tries on {version}</dt>
                <dd>{n(tally.ran)}</dd>
              </div>
              <div>
                <dt>crashes</dt>
                <dd data-bad={tally.crashes > 0 || undefined}>{tally.crashes}</dd>
              </div>
            </dl>
          </div>
        ))}
      </div>
      <canvas
        ref={canvas}
        aria-hidden="true"
        onPointerMove={(event) => {
          if (event.pointerType === 'touch' || !fall.current) return;
          const box = event.currentTarget.getBoundingClientRect();
          fall.current.pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
        }}
        onPointerLeave={() => {
          if (fall.current) fall.current.pointer = null;
        }}
      />
      <div className={s.tape}>
        <pre>{tintKql(noise.text)}</pre>
        <pre className={showSmallest && phase === 'shrunk' ? s.found : undefined}>{tintKql(showSmallest ? showSmallest.smallest : shaped.text)}</pre>
      </div>
      <div className={s.after} aria-live="polite">
        {phase === 'idle' && (
          <>
            <p>This runs opentide 1.0.0 itself, as we released it on 25 November, with a real bug inside.</p>
            <button type="button" className={s.btn} onClick={race}>
              Fuzz it in your browser
            </button>
          </>
        )}
        {loading && (
          <p>
            Downloading opentide {isNew ? NEW : OLD}: {megabytes} of {isNew ? 16 : 14} MB
          </p>
        )}
        {phase === 'racing' && (
          <>
            <p>The left lane runs as fast as your computer can. The right one is slowed to {PACE} queries a second, so you can watch.</p>
            <button type="button" className={`${s.btn} ${s.quiet}`} onClick={halt}>
              Stop
            </button>
          </>
        )}
        {phase === 'shrinking' && crashed && <p>Crashed on try {n(crashed.ran)}. Now cutting the query down for as long as it still crashes.</p>}
        {phase === 'shrunk' && crashed && (
          <>
            <p>
              <b>
                It took {n(crashed.ran)} {crashed.ran === 1 ? 'try' : 'tries'}, and {crashed.smallest.length} characters are enough.
              </b>{' '}
              This is the bug we fixed on 30 November.
            </p>
            <button type="button" className={s.btn} onClick={tryToday}>
              Fuzz version {NEW} the same way
            </button>
            <button type="button" className={`${s.btn} ${s.quiet}`} onClick={race}>
              Again
            </button>
          </>
        )}
        {phase === 'today' && (
          <>
            <p>Both queries that crashed 1.0.0 went first. Now it makes up new ones at full speed.</p>
            <button type="button" className={`${s.btn} ${s.quiet}`} onClick={halt}>
              Stop
            </button>
          </>
        )}
        {phase === 'rested' &&
          (shaped.crashes ? (
            <p>
              <b>You found one we do not know about.</b> Please{' '}
              <a href={`https://github.com/opentidehq/opentide/issues/new?title=${encodeURIComponent(`KQL: ${NEW} crashes in the browser`)}&body=${encodeURIComponent(`\`\`\`kql\n${shaped.text}\n\`\`\``)}`}>send it to us</a>.
            </p>
          ) : (
            <p>
              {n(shaped.ran)} shaped queries on version {NEW}, no crash.
            </p>
          ))}
        {phase === 'failed' && (
          <>
            <p>opentide could not start in this browser.</p>
            <button type="button" className={s.btn} onClick={race}>
              Try again
            </button>
          </>
        )}
      </div>
      <YourQuery versions={[OLD, NEW]} crash={crashed?.smallest} />
    </div>
  );
}

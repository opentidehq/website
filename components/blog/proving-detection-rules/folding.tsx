'use client';

import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { BURST, burstAlerts, burstOwed, type SignIn } from './model';
import { chance, clamp, COLORS, mix, smooth, stage, type Stage } from './stage';
import styles from './figures.module.css';

/**
 * Trace folding, on six hours of sign-ins. The reader hides a password-guessing burst anywhere in the
 * trace; each fold removes a kind of size and keeps the burst. What the contract asks for and what the
 * query does are computed from the events left at each step.
 */
type Query = 'bins' | 'sliding';

interface Event {
  /** Minutes. */
  t: number;
  account: number;
  ok: boolean;
  /** Which part of the hidden burst it is: before the edge, after it, the sign-in. 0 for the rest. */
  part: 0 | 1 | 2 | 3;
  n: number;
}

interface Hidden {
  account: number;
  edge: number;
}

const HOURS = 6;
const LENGTH = HOURS * 60;
const ACCOUNTS = ['alice', 'amir', 'bob', 'carol', 'chen', 'dana', 'elif', 'farid', 'grace', 'hugo', 'ines', 'jonas', 'svc-backup', 'svc-mail'];
const LAST = 5;

const OTHERS: Event[] = Array.from({ length: 1500 }, (_, n) => ({
  t: chance(n) * LENGTH,
  account: Math.floor(chance(n + 5000) * ACCOUNTS.length),
  ok: chance(n + 9000) > 0.62,
  part: 0,
  n,
}));

const split = (h: Hidden) => 9 + ((h.account * 5 + h.edge / 10) % 6);

function traceOf(h: Hidden): Event[] {
  const before = split(h);
  const burst = Array.from({ length: BURST }, (_, i): Event => {
    const early = i < before;
    const k = early ? (i + 0.5) / before : (i - before + 0.5) / (BURST - before);
    return { t: early ? h.edge - 4.4 + 4.2 * k : h.edge + 0.2 + 4 * k, account: h.account, ok: false, part: early ? 1 : 2, n: 2000 + i };
  });
  return [...OTHERS, ...burst, { t: h.edge + 6, account: h.account, ok: true, part: 3, n: 2100 }];
}

/** The hourly run that reads the whole burst: it looks back 100 minutes. */
function runOf(h: Hidden): [number, number] {
  const at = Math.ceil((h.edge + 6) / 60) * 60;
  return [at - 100, at];
}

const kept = (e: Event, step: number, h: Hidden) => {
  const [from, to] = runOf(h);
  return (step < 1 || (e.t >= from && e.t <= to)) && (step < 2 || e.account === h.account) && (step < 3 || e.part > 0);
};

function evaluate(query: Query, events: Event[]) {
  let owed = false;
  let alerts = false;
  ACCOUNTS.forEach((_, account) => {
    const own: SignIn[] = events.filter((e) => e.account === account).map((e) => ({ t: e.t * 60, ok: e.ok }));
    owed ||= burstOwed(own);
    alerts ||= burstAlerts(query, own);
  });
  return { owed, alerts };
}

const STEPS = ['The trace', 'Runs', 'Keys', 'Events', 'Counts', 'The case'];

function words(step: number, h: Hidden, query: Query): [string, string] {
  const name = ACCOUNTS[h.account];
  const a = split(h);
  return (
    [
      ['Any trace at all', `Six hours, ${ACCOUNTS.length} accounts, six scheduled runs. Somewhere in here an attacker guesses ${name}’s password. Click anywhere to hide the attack somewhere else.`],
      ['Fold the runs', 'The rule runs every hour. An attack that is missed is missed by the run that reads it, whatever the other runs do. Keep that one.'],
      ['Fold the keys', `The query groups by account, so nobody else’s sign-ins can change what happens to ${name}. Fold the other accounts away.`],
      ['Fold the events', 'Keep what the contract talks about: the 20 failures and the sign-in after them. If the rule is wrong with everything else in the trace, it is still wrong without it.'],
      query === 'bins'
        ? ['Fold the counts', 'Nothing in the query tells two failures in one bin apart. So they stop being events and become two numbers: a, before the edge, and b, after it. A threshold of 5,000 would be no harder.']
        : ['Fold the counts', 'This query looks back ten minutes from each failure, so there is no edge to fall on either side of. All that is left is one number, n.'],
      query === 'bins'
        ? ['One case, and it is possible', `The rule is wrong if a + b ≥ 20 while a < 20 and b < 20. ${a} and ${BURST - a} will do. Unfold that and you have a real trace that shows the bug: the rule is refuted.`]
        : ['One case, and it is impossible', 'For the rule to miss a burst, n would have to be at least 20 and less than 20. There is no such number, so there is no such trace, of any length. No attack is missed, and that is proved.'],
    ] as [string, string][]
  )[step];
}

export function Folding() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Stage>(null);
  const [step, setStep] = useState(0);
  const [query, setQuery] = useState<Query>('bins');
  const [hidden, setHidden] = useState<Hidden>({ account: 4, edge: 130 });
  const [playing, setPlaying] = useState(false);
  const live = useRef({ aim: 0, at: 0, caught: 0, query: 'bins' as Query, hidden, events: [] as Event[], pointer: null as [number, number] | null });

  const events = useMemo(() => traceOf(hidden), [hidden]);
  const left = useMemo(() => events.filter((e) => kept(e, Math.min(step, 3), hidden)), [events, step, hidden]);
  const verdict = useMemo(() => evaluate(query, left), [query, left]);

  useEffect(() => {
    const s = live.current;
    s.aim = step;
    s.query = query;
    s.hidden = hidden;
    s.events = events;
    scene.current?.wake();
  }, [step, query, hidden, events]);

  // It plays through once on its own, and stops as soon as the reader takes over.
  useEffect(() => {
    if (!playing) return;
    const next = setTimeout(() => (step < LAST ? setStep(step + 1) : setPlaying(false)), step ? 4200 : 2600);
    return () => clearTimeout(next);
  }, [playing, step]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const s = live.current;
    const family = getComputedStyle(el).fontFamily;
    const push = new Map<number, { x: number; y: number; vx: number; vy: number }>();
    let width = 0;
    const places = new Map<number, [number, number]>();

    const current = stage(
      el,
      {
        resize(w) {
          width = w;
        },
        step(dt) {
          const gap = s.aim - s.at;
          s.at += Math.sign(gap) * Math.min(Math.abs(gap), dt * Math.max(0.62, Math.abs(gap) * 1.6));
          const caught = s.query === 'sliding' ? 1 : 0;
          s.caught += (caught - s.caught) * (1 - Math.exp(-dt * 7));
          if (s.pointer && s.at < 0.2) {
            for (const [n, [x, y]] of places) {
              const d = Math.hypot(x - s.pointer[0], y - s.pointer[1]);
              if (d < 40 && d > 0.1) {
                const p = push.get(n) ?? { x: 0, y: 0, vx: 0, vy: 0 };
                p.vx += (((x - s.pointer[0]) / d) * (40 - d) * 40) * dt;
                p.vy += (((y - s.pointer[1]) / d) * (40 - d) * 40) * dt;
                push.set(n, p);
              }
            }
          }
          for (const [n, p] of push) {
            p.vx += (-p.x * 70 - p.vx * 10) * dt;
            p.vy += (-p.y * 70 - p.vy * 10) * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (Math.abs(p.x) + Math.abs(p.y) + Math.abs(p.vx) + Math.abs(p.vy) < 0.2) push.delete(n);
          }
          return s.aim !== s.at || Math.abs(caught - s.caught) > 0.005 || push.size > 0;
        },
        draw(g, w, h) {
          const p = s.at;
          const small = w < 620;
          const names = small ? 0 : 88;
          const top = 26;
          const foot = 26;
          const tall = h - top - foot;
          const [from, to] = runOf(s.hidden);
          const runs = clamp(p);
          const keys = clamp(p - 1);
          const drop = clamp(p - 2);
          const pile = smooth(clamp(p - 3));
          const zoom1 = smooth((runs - 0.45) / 0.55);
          const zoom2 = smooth((drop - 0.35) / 0.65);
          const v0 = mix(mix(0, from, zoom1), s.hidden.edge - 14, zoom2);
          const v1 = mix(mix(LENGTH, to, zoom1), s.hidden.edge + 14, zoom2);
          const X = (t: number) => names + ((t - v0) / (v1 - v0)) * (w - names - 8);
          const lane = 1 / ACCOUNTS.length;
          const own = (s.hidden.account + 0.5) * lane;
          const shift = (0.5 - own) * smooth((keys - 0.4) / 0.6);
          const fade = smooth((keys - 0.4) / 0.6);
          const Y = (u: number) => top + (u + shift) * tall;
          const hot = s.caught > 0.5 ? COLORS.sun : COLORS.foe;

          // The bins' edges, which the first query counts by, and the hours.
          for (let t = 0; t <= LENGTH; t += 10) {
            const x = X(t);
            if (x < names - 1 || x > w) continue;
            const hour = t % 60 === 0;
            g.globalAlpha = (hour ? 0.34 : 0.13 + 0.2 * zoom1) * (hour ? 1 : 1 - s.caught * 0.85);
            g.strokeStyle = COLORS.white;
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(x, top - 6);
            g.lineTo(x, h - foot + 4);
            g.stroke();
          }
          g.globalAlpha = 1;
          g.font = `500 13px ${family}`;
          g.textBaseline = 'middle';
          g.textAlign = 'center';
          g.fillStyle = COLORS.sky;
          const every = zoom2 > 0.5 ? 10 : zoom1 > 0.5 ? 20 : small ? 120 : 60;
          for (let t = every; t < LENGTH; t += every) {
            const x = X(t);
            if (x > names + 20 && x < w - 20) g.fillText(`${8 + Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, x, h - 9);
          }

          // The one run that is kept.
          const band = Math.min(1, p * 3) * (1 - smooth(zoom1 * 1.4));
          if (band > 0.01) {
            g.globalAlpha = band;
            g.strokeStyle = COLORS.white;
            g.lineWidth = 2;
            g.strokeRect(X(Math.max(from, 0)), top - 8, X(to) - X(Math.max(from, 0)), tall + 14);
            g.globalAlpha = 1;
          }

          if (names) {
            g.textAlign = 'left';
            ACCOUNTS.forEach((name, i) => {
              const mine = i === s.hidden.account;
              g.globalAlpha = mine ? 1 : 0.85 * (1 - fade);
              g.fillStyle = mine ? COLORS.white : COLORS.sky;
              g.font = `${mine ? 650 : 450} 13px ${family}`;
              if (g.globalAlpha > 0.02) g.fillText(name, 0, Y((i + 0.5) * lane));
            });
            g.globalAlpha = 1;
          }

          const groups = new Map<string, Path2D>();
          const add = (color: string, line: number, alpha: number) => {
            const id = `${color}|${line}|${Math.round(alpha * 8) / 8}`;
            let path = groups.get(id);
            if (!path) groups.set(id, (path = new Path2D()));
            return path;
          };
          const base = h - foot - 14;
          const gapY = Math.min(10.5, (tall - 60) / (BURST + 1));
          places.clear();
          const before = split(s.hidden);
          let inA = 0;
          let inB = 0;
          for (const e of s.events) {
            let t = e.t;
            let alpha = 1;
            let lift = 0;
            // Runs: what lies outside the run folds over its edge, onto it.
            if (runs > 0 && (t < from || t > to)) {
              const turn = clamp(runs / 0.62) * Math.PI;
              const crease = t < from ? from : to;
              t = crease + (t - crease) * Math.cos(turn);
              lift = Math.sin(turn);
              alpha *= 1 - smooth((runs - 0.3) / 0.32);
            }
            let y = (e.account + 0.5) * lane + (chance(e.n + 300) - 0.5) * lane * 0.5;
            // Keys: the other accounts fold over the edge of the one that is kept.
            if (keys > 0 && e.account !== s.hidden.account) {
              const turn = clamp(keys / 0.7) * Math.PI;
              const crease = (s.hidden.account + (e.account < s.hidden.account ? 0 : 1)) * lane;
              y = crease + (y - crease) * Math.cos(turn);
              lift = Math.max(lift, Math.sin(turn));
              alpha *= 1 - smooth((keys - 0.35) / 0.35);
            }
            let px = X(t);
            let py = Y(y);
            if (e.part === 0 && drop > 0) {
              const k = clamp(drop * 1.7 - chance(e.n + 77) * 0.6);
              py += k * k * 70;
              alpha *= 1 - k;
            }
            if (alpha < 0.03 || px < names - 6 || px > w + 6) continue;
            let size = (small ? 3.2 : 4.2) * (1 + lift * 0.5);
            if (e.part) size = mix(small ? 4.2 : 5.4, 8, smooth(p - 2));
            if (pile > 0 && (e.part === 1 || e.part === 2)) {
              // Counts: alike events stack into a number.
              const i = e.part === 1 ? inA++ : before + inB++;
              const twoX = X(s.hidden.edge + (e.part === 1 ? -5 : 5));
              const twoY = base - (e.part === 1 ? i : i - before) * gapY;
              const oneX = X(s.hidden.edge);
              px = mix(px, mix(twoX, oneX, s.caught), pile);
              py = mix(py, mix(twoY, base - i * gapY, s.caught), pile);
            }
            if (e.part === 3 && pile > 0) py = mix(py, base, pile);
            if (s.at < 0.2) places.set(e.n, [px, py]);
            const off = push.get(e.n);
            if (off) {
              px += off.x;
              py += off.y;
            }
            const color = e.part && !e.ok ? hot : e.part ? COLORS.white : e.ok ? COLORS.dim : '#8d9ef0';
            const path = add(color, e.part ? 2.6 : 1.5, alpha);
            if (e.ok) {
              const r = e.part ? size * 0.75 : size * 0.6;
              path.moveTo(px + r, py);
              path.arc(px, py, r, 0, 7);
            } else {
              // A failure stands up, and lies down once it is counted.
              const flat = e.part ? pile : 0;
              const dx = Math.sin((flat * Math.PI) / 2) * size * (1 + flat * 1.6);
              const dy = Math.cos((flat * Math.PI) / 2) * size;
              path.moveTo(px - dx, py - dy);
              path.lineTo(px + dx, py + dy);
            }
          }
          g.lineCap = 'round';
          for (const [id, path] of groups) {
            const [color, line, alpha] = id.split('|');
            g.globalAlpha = Number(alpha);
            g.strokeStyle = color;
            g.lineWidth = Number(line);
            g.stroke(path);
          }
          g.globalAlpha = 1;

          if (pile > 0.02) {
            const line = base - (BURST - 1) * gapY - gapY * 0.5;
            g.globalAlpha = pile;
            g.strokeStyle = COLORS.white;
            g.lineWidth = 1.5;
            g.setLineDash([5, 5]);
            const reach = Math.min(190, (w - names) * 0.36);
            const middle = X(s.hidden.edge);
            g.beginPath();
            g.moveTo(middle - reach, line);
            g.lineTo(middle + reach, line);
            g.stroke();
            g.setLineDash([]);
            g.fillStyle = COLORS.white;
            g.textAlign = 'left';
            g.font = `500 14px ${family}`;
            g.fillText('20 to alert', middle - reach, line - 13);
            g.font = `650 24px ${family}`;
            g.textAlign = 'left';
            if (s.caught < 0.5) {
              g.fillStyle = COLORS.foe;
              g.fillText(`a = ${before}`, X(s.hidden.edge - 5) + 32, base - (before - 1) * gapY);
              g.fillText(`b = ${BURST - before}`, X(s.hidden.edge + 5) + 32, base - (BURST - before - 1) * gapY);
            } else {
              g.fillStyle = COLORS.sun;
              g.fillText(`n = ${BURST}`, middle + 32, line + 22);
            }
            g.globalAlpha = 1;
          }
          void width;
        },
      },
      () => {
        if (!current.calm) setPlaying(true);
      },
    );
    scene.current = current;
    return () => current.destroy();
  }, []);

  const go = (to: number) => {
    setPlaying(false);
    setStep(Math.max(0, Math.min(LAST, to)));
  };
  const hide = (event: PointerEvent<HTMLCanvasElement>) => {
    if (step !== 0) return;
    const r = event.currentTarget.getBoundingClientRect();
    const names = r.width < 620 ? 0 : 88;
    const t = ((event.clientX - r.left - names) / (r.width - names - 8)) * LENGTH;
    const edge = Math.max(20, Math.min(LENGTH - 20, Math.round(t / 10) * 10));
    const account = Math.max(0, Math.min(ACCOUNTS.length - 1, Math.floor(((event.clientY - r.top - 26) / (r.height - 52)) * ACCOUNTS.length)));
    setPlaying(false);
    setHidden({ account, edge });
  };
  const [title, text] = words(step, hidden, query);
  const numbers = query === 'bins' ? '2 numbers' : '1 number';

  return (
    <div className={`${styles.panel} ${styles.folding}`}>
      <div className={styles.head}>
        <div className={styles.tabs} role="group" aria-label="How the query counts">
          <button type="button" aria-pressed={query === 'bins'} onClick={() => setQuery('bins')}>
            Ten-minute bins
          </button>
          <button type="button" aria-pressed={query === 'sliding'} onClick={() => setQuery('sliding')}>
            Ten minutes back from each failure
          </button>
        </div>
        <p className={styles.left}>
          <b>{step < 4 ? `${left.length.toLocaleString('en')} events` : step === 4 ? numbers : '1 case'}</b>
        </p>
      </div>
      <canvas
        ref={canvas}
        data-hide={step === 0 || undefined}
        onPointerUp={hide}
        onPointerMove={(e) => {
          if (e.pointerType === 'touch') return;
          const r = e.currentTarget.getBoundingClientRect();
          live.current.pointer = [e.clientX - r.left, e.clientY - r.top];
          scene.current?.wake();
        }}
        onPointerLeave={() => {
          live.current.pointer = null;
        }}
        role="img"
        aria-label={`${title}. ${text}`}
      />
      <ol className={styles.steps}>
        {STEPS.map((name, i) => (
          <li key={name}>
            <button type="button" aria-current={i === step ? 'step' : undefined} data-done={i < step || undefined} onClick={() => go(i)}>
              {name}
            </button>
          </li>
        ))}
      </ol>
      <div className={styles.told}>
        <div>
          <h4>{title}</h4>
          <p>{text}</p>
        </div>
        <dl>
          <div>
            <dt>The contract</dt>
            <dd>{verdict.owed ? 'asks for an alert' : 'asks for nothing'}</dd>
          </div>
          <div data-c={verdict.alerts ? 'sun' : 'foe'}>
            <dt>The query</dt>
            <dd>{verdict.alerts ? 'alerts' : 'stays silent'}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

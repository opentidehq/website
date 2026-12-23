'use client';

import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { chance, clamp, COLORS, mix, smooth, stage, type Stage } from './stage';
import { ACCOUNTS, alertsOn, before, does, edge, ENOUGH, left, mustAlert, RUNS, should, SIDE, trace, wrong, type Attack, type Counting } from './trace';
import styles from './figures.module.css';

/**
 * Trace folding, as a sheet of paper. Four runs across, five accounts down. The reader places an attack
 * and folds the sheet: the other runs, then the other accounts, go behind it; the other events fall
 * off; the failures become two numbers; and the two numbers are one square among every case there is.
 */
const COLUMNS = RUNS;
const ROWS = ACCOUNTS.length;
const LAST = 5;
const NEXT = ['Fold the other runs', 'Fold the other accounts', 'Fold the other events', 'Count what is left', 'Check every case', 'Start again'];
const EARLY = '#7f92e6';
const clock = (minutes: number) => `${8 + Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
const named = (n: number) => (n >= ENOUGH ? '20 or more' : String(n));

function words(step: number, at: Attack, how: Counting): [string, string] {
  const name = ACCOUNTS[at.account];
  const line = clock(edge(at));
  return (
    [
      [
        `Take any log with an attack on ${name}`,
        `Each stroke is a failed sign-in and each circle a successful one. opentide never sees this log. It only has to show that whatever the log holds, the rest can go. Click another square to move the attack.`,
      ],
      [
        'The other runs are folded away',
        'The rule runs every hour and reads the last 70 minutes, so one run always sees the whole attack. If that run misses it, no other run can make up for it.',
      ],
      [
        'The other accounts are folded away',
        `The query counts each account on its own, so nobody else’s sign-ins can change the count for ${name}.`,
      ],
      [
        'The other events are folded away',
        `Only the 20 failures of the attack stay. Taking away the rest can only lower the counts, so a query that was silent before is still silent.`,
      ],
      [
        'The failures become two numbers',
        how === 'slots'
          ? `The query cannot tell two failures in the same slot apart. All it sees is how many came before ${line} and how many after it.`
          : `The query cannot tell the failures apart either. What it sees is how many there are, before ${line} and after it, in the ten minutes it looks back on.`,
      ],
      how === 'slots'
        ? [
            'Refuted: 190 of the 441 cases are wrong',
            'Every log there can be folds onto one of these squares. The red ones are all the a and b that make the three lines true: 20 failures, and no slot that holds 20.',
          ]
        : [
            'Proved: none of the 441 cases is wrong',
            'Every log there can be folds onto one of these squares. The rule alerts on every square where it should, so there is no attack of this kind that it misses.',
          ],
    ] as [string, string][]
  )[step];
}

/** The square of cases: where it is on the stage, and how large one case is. */
function board(width: number, height: number) {
  const size = Math.floor(Math.min(height - 62, width - 52) / SIDE);
  return { size, x: width < 620 ? Math.max(44, (width - size * SIDE + 30) / 2) : 58, y: 14 };
}

export function Folding() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Stage>(null);
  const [step, setStep] = useState(0);
  const [how, setHow] = useState<Counting>('slots');
  const [at, setAt] = useState<Attack>({ account: 2, run: 2 });
  const [cell, setCell] = useState<[number, number] | null>(null);
  const live = useRef({ aim: 0, now: 0, back: 0, how, at, events: trace(at), over: null as [number, number] | null, cell: null as [number, number] | null });

  const events = useMemo(() => trace(at), [at]);
  const rest = useMemo(() => left(events, at, Math.min(step, 3)), [events, at, step]);
  const own: [number, number] = [before(at), ENOUGH - before(at)];
  const [a, b] = (step === LAST && cell) || own;
  const alert = step === LAST ? alertsOn(how, a, b) : does(how, rest);
  const must = step === LAST ? mustAlert(a, b) : should(rest);

  useEffect(() => {
    Object.assign(live.current, { aim: step, how, at, events, cell: step === LAST ? cell : null });
    if (step) live.current.over = null;
    scene.current?.wake();
  }, [step, how, at, events, cell]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const s = live.current;
    const family = getComputedStyle(el).fontFamily;

    const current = stage(el, {
      step(dt) {
        const gap = s.aim - s.now;
        s.now += Math.sign(gap) * Math.min(Math.abs(gap), dt * Math.max(0.55, Math.abs(gap) * 0.9));
        const back = s.how === 'back' ? 1 : 0;
        s.back += Math.sign(back - s.back) * Math.min(Math.abs(back - s.back), dt * 1.8);
        return s.aim !== s.now || back !== s.back;
      },
      draw(g, w, h) {
        const small = w < 620;
        const { account, run } = s.at;
        const p = s.now;
        const part = (k: number, from: number, to: number) => smooth((clamp(p - k) - from) / (to - from));
        const names = small ? 0 : 62;
        // The sheet, on the stage.
        const box = { x: names, y: 4, w: w - names - 2, h: h - 40 };
        const cw = box.w / COLUMNS;
        const rh = box.h / ROWS;

        // Once folded, what is left grows to fill the stage: first the run, then the account, then the attack.
        const run1 = part(0, 0.68, 1);
        const row1 = part(1, 0.68, 1);
        const near = part(2, 0.45, 1);
        const line = edge(s.at);
        const from = mix(mix(0, run * 60, run1), line - 9, near);
        const to = mix(mix(RUNS * 60, (run + 1) * 60, run1), line + 9, near);
        const top = mix(0, account, row1);
        const tall = mix(ROWS, 1, row1);
        const X = (t: number) => box.x + ((t - from) / (to - from)) * box.w;
        const Y = (row: number) => box.y + ((row - top) / tall) * box.h;

        // A crease turns what lies beyond it by half a turn, away from the reader. The outer ones go first.
        const across = Math.max(run, COLUMNS - 1 - run);
        const down = Math.max(account, ROWS - 1 - account);
        const turn = (k: number, i: number, of: number) => {
          const v = clamp((clamp(p - k) / 0.66) * (of * 0.75 + 0.25) - i * 0.75);
          return smooth(v) * Math.PI;
        };
        const deep = 1100;
        const middle = [box.x + box.w / 2, box.y + box.h / 2];
        const place = (t: number, row: number, home: { run: number; row: number }): [number, number, number] => {
          let x = X(t);
          let y = Y(row);
          let z = 0;
          const bend = (value: number, crease: number, angle: number, side: number): number => {
            const d = value - crease;
            const next = d * Math.cos(angle) - side * z * Math.sin(angle);
            z = side * d * Math.sin(angle) + z * Math.cos(angle);
            return crease + next;
          };
          if (home.run < run) for (let c = home.run + 1; c <= run; c++) x = bend(x, X(c * 60), turn(0, c - 1, across), -1);
          if (home.run > run) for (let c = home.run; c > run; c--) x = bend(x, X(c * 60), turn(0, COLUMNS - 1 - c, across), 1);
          if (home.row < account) for (let r = home.row + 1; r <= account; r++) y = bend(y, Y(r), turn(1, r - 1, down), -1);
          if (home.row > account) for (let r = home.row; r > account; r--) y = bend(y, Y(r), turn(1, ROWS - 1 - r, down), 1);
          const scale = deep / (deep + Math.max(0, z));
          return [middle[0] + (x - middle[0]) * scale, middle[1] + (y - middle[1]) * scale, z];
        };

        const paper = 1 - part(4, 0, 0.4);
        const folded = p >= 0.67;
        const flat = p >= 1.67;
        const panels: { run: number; row: number; quad: [number, number, number][]; far: number }[] = [];
        for (let c = 0; c < COLUMNS; c++) {
          for (let r = 0; r < ROWS; r++) {
            if ((folded && c !== run) || (flat && r !== account)) continue;
            const home = { run: c, row: r };
            const quad = [place(c * 60, r, home), place((c + 1) * 60, r, home), place((c + 1) * 60, r + 1, home), place(c * 60, r + 1, home)];
            panels.push({ run: c, row: r, quad, far: quad.reduce((n, q) => n + q[2], 0) + Math.abs(c - run) * 0.01 + Math.abs(r - account) * 0.01 });
          }
        }
        panels.sort((m, n) => n.far - m.far);
        const bins = new Map<string, typeof s.events>();
        if (paper > 0) {
          for (const e of s.events) {
            const id = `${Math.floor(e.t / 60)} ${e.account}`;
            const list = bins.get(id);
            if (list) list.push(e);
            else bins.set(id, [e]);
          }
        }

        const drop = part(2, 0, 0.5);
        const count = part(3, 0.05, 0.75);
        const hot = COLORS.red;
        g.lineCap = 'round';
        for (const panel of panels) {
          const [q0, q1, q2, q3] = panel.quad;
          const seen = (q1[0] - q0[0]) * (q3[1] - q0[1]) - (q1[1] - q0[1]) * (q3[0] - q0[0]);
          if (Math.abs(seen) < 4 || paper <= 0) continue;
          g.globalAlpha = paper;
          g.beginPath();
          g.moveTo(q0[0], q0[1]);
          g.lineTo(q1[0], q1[1]);
          g.lineTo(q2[0], q2[1]);
          g.lineTo(q3[0], q3[1]);
          g.closePath();
          g.fillStyle = seen > 0 ? COLORS.white : COLORS.sky;
          g.fill();
          g.strokeStyle = seen > 0 ? COLORS.sky : COLORS.white;
          g.lineWidth = 1;
          g.stroke();
          if (seen < 0) continue;
          const home = { run: panel.run, row: panel.row };
          const mine = panel.run === run && panel.row === account;

          // The edges of the ten-minute slots show once there is room for them.
          if (mine && row1 > 0) {
            g.globalAlpha = paper * row1 * (1 - s.back * 0.7);
            g.strokeStyle = COLORS.blue;
            g.lineWidth = 1.2;
            g.setLineDash([3, 5]);
            g.beginPath();
            for (let t = run * 60 + 10; t < (run + 1) * 60; t += 10) {
              if (t <= from || t >= to) continue;
              g.moveTo(X(t), box.y + 8);
              g.lineTo(X(t), box.y + box.h - 8);
            }
            g.stroke();
            g.setLineDash([]);
          }
          if (step0(p) && s.over && s.over[0] === panel.row && s.over[1] === panel.run) {
            g.fillStyle = '#ffcc0055';
            g.fill();
          }

          let early = 0;
          let late = 0;
          for (const e of bins.get(`${panel.run} ${panel.row}`) ?? []) {
            const mid = e.part ? 0.5 + (chance(e.n + 60) - 0.5) * 0.24 * (1 - near) : 0.24 + chance(e.n + 300) * 0.52;
            let [x, y] = place(e.t, panel.row + mid, home);
            let size = (small ? 5 : 7) * (1 + row1 * 1.1);
            let alpha = paper;
            if (!e.part) {
              const k = clamp(drop * 1.6 - chance(e.n + 77) * 0.6);
              y += k * k * 90;
              alpha *= 1 - k;
            }
            if (alpha < 0.02) continue;
            let lie = 0;
            if (e.part && count > 0) {
              // Counted: the strokes lie down in two piles, one on each side of the edge.
              const i = e.part === 1 ? early++ : late++;
              const pile = X(line + (e.part === 1 ? -5 : 4));
              x = mix(x, pile, count);
              y = mix(y, box.y + box.h - 24 - i * Math.min(13, (box.h - 90) / 15), count);
              lie = (count * Math.PI) / 2;
              size = mix(size, 20, count);
            }
            g.globalAlpha = alpha;
            g.lineWidth = e.part ? (small ? 2 : 2.6) + row1 * 0.8 : 1.6;
            g.strokeStyle = e.part ? hot : e.ok ? EARLY : COLORS.blue;
            g.beginPath();
            if (e.ok) {
              g.arc(x, y, size * 0.55, 0, 7);
            } else {
              g.moveTo(x - Math.sin(lie) * size, y - Math.cos(lie) * size);
              g.lineTo(x + Math.sin(lie) * size, y + Math.cos(lie) * size);
            }
            g.stroke();
          }
          if (mine && count > 0.4) {
            g.globalAlpha = paper * smooth((count - 0.4) / 0.6);
            g.fillStyle = hot;
            g.font = `640 ${small ? 34 : 54}px ${family}`;
            g.textBaseline = 'middle';
            g.textAlign = 'left';
            const n = before(s.at);
            g.fillText(String(n), X(line - 5) + 34, box.y + box.h - 40);
            g.fillText(String(ENOUGH - n), X(line + 4) + 34, box.y + box.h - 40);
          }
        }

        // Names, hours and times, outside the sheet.
        g.textBaseline = 'middle';
        g.fillStyle = COLORS.white;
        const label = (text: string, x: number, y: number, alpha: number, align: CanvasTextAlign = 'center', weight = 500) => {
          if (alpha < 0.02) return;
          g.globalAlpha = alpha;
          g.textAlign = align;
          g.font = `${weight} 14px ${family}`;
          g.fillText(text, x, y);
        };
        const gone = clamp(p - 1) * 3;
        ACCOUNTS.forEach((name, r) => {
          const mine = r === account;
          const alpha = (mine ? 1 : 1 - clamp(gone)) * paper;
          if (small) {
            if (!mine || p < 1) return;
            return;
          }
          label(name, 0, Y(r + 0.5), alpha, 'left', mine ? 680 : 450);
        });
        const hours = 1 - part(0, 0, 0.3);
        for (let c = 0; c < COLUMNS; c++) label(`${8 + c}:00 run`.replace(' run', small ? '' : ' to ' + (9 + c) + ':00'), X((c + 0.5) * 60), h - 14, hours);
        for (let t = run * 60; t <= (run + 1) * 60; t += 10) {
          if (t > from + 0.5 && t < to - 0.5 && (!small || near > 0.5 || t % 20 === 0)) label(clock(t), X(t), h - 14, run1 * paper);
        }

        // Every case there is.
        const show = clamp(p - 4);
        if (show > 0.3) {
          const { size, x, y } = board(w, h);
          const n = before(s.at);
          const spread = ((show - 0.3) / 0.7) * 34;
          for (let i = 0; i < SIDE; i++) {
            for (let j = 0; j < SIDE; j++) {
              const grown = clamp((spread - Math.hypot(i - n, j - (ENOUGH - n))) / 4);
              if (!grown) continue;
              const must = mustAlert(i, j);
              const old = alertsOn('slots', i, j);
              const wave = clamp(s.back * 3.2 - Math.hypot(i - n, j - (ENOUGH - n)) / 12);
              g.globalAlpha = 1;
              g.fillStyle = !must ? '#2c45b8' : old || wave > 0.5 ? COLORS.sun : COLORS.foe;
              const inner = (size - 2) * grown;
              g.fillRect(x + i * size + (size - inner) / 2, y + (SIDE - 1 - j) * size + (size - inner) / 2, inner, inner);
            }
          }
          const ink = clamp((show - 0.6) * 3);
          const mark = ([i, j]: [number, number], color: string) => {
            g.globalAlpha = ink;
            g.strokeStyle = color;
            g.lineWidth = 3;
            g.strokeRect(x + i * size - 1, y + (SIDE - 1 - j) * size - 1, size, size);
          };
          mark([n, ENOUGH - n], COLORS.white);
          if (s.cell) mark(s.cell, COLORS.white);
          g.fillStyle = COLORS.white;
          const end = y + SIDE * size;
          label('0', x + size / 2, end + 14, ink);
          label('20+', x + size * (SIDE - 0.5), end + 14, ink);
          label(small ? `failures before ${clock(line)}` : `failures before ${clock(line)}`, x + (size * SIDE) / 2, end + 14, ink, 'center', 560);
          label('0', x - 8, end - size / 2, ink, 'right');
          label('20+', x - 8, y + size / 2, ink, 'right');
          g.save();
          g.translate(x - 20, y + (size * SIDE) / 2);
          g.rotate(-Math.PI / 2);
          label(`failures after ${clock(line)}`, 0, 0, ink, 'center', 560);
          g.restore();
        }
        g.globalAlpha = 1;
      },
    });
    scene.current = current;
    return () => current.destroy();
  }, []);

  const spot = (event: PointerEvent<HTMLCanvasElement>): [number, number] | null => {
    const r = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - r.left;
    const y = event.clientY - r.top;
    if (step === 0) {
      const names = r.width < 620 ? 0 : 62;
      const c = Math.floor(((x - names) / (r.width - names - 2)) * COLUMNS);
      const row = Math.floor(((y - 4) / (r.height - 40)) * ROWS);
      return c >= 0 && c < COLUMNS && row >= 0 && row < ROWS ? [row, c] : null;
    }
    if (step === LAST) {
      const k = board(r.width, r.height);
      const i = Math.floor((x - k.x) / k.size);
      const j = SIDE - 1 - Math.floor((y - k.y) / k.size);
      return i >= 0 && i < SIDE && j >= 0 && j < SIDE ? [i, j] : null;
    }
    return null;
  };
  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const found = spot(event);
    if (step === 0) {
      if (String(found) === String(live.current.over)) return;
      live.current.over = found;
      scene.current?.wake();
    } else if (step === LAST && String(found) !== String(cell)) setCell(found);
  };
  const go = (to: number) => {
    setCell(null);
    setStep(to > LAST ? 0 : Math.max(0, to));
  };

  const [title, text] = words(step, at, how);
  const total = events.length;
  const state: [string, string, boolean][] = [
    ['Runs', step >= 1 ? '1' : String(RUNS), step >= 1],
    ['Accounts', step >= 2 ? '1' : String(ACCOUNTS.length), step >= 2],
    ['Events', step >= 4 ? '2 counts' : String(step ? rest.length : total), step >= 3],
    ['Cases that are wrong', step === LAST ? `${wrong(how)} of ${SIDE * SIDE}` : '?', step === LAST],
  ];

  return (
    <div className={`${styles.panel} ${styles.folding}`}>
      <div className={styles.tabs} role="group" aria-label="How the query counts">
        <button type="button" aria-pressed={how === 'slots'} onClick={() => setHow('slots')}>
          Counts in fixed ten-minute slots
        </button>
        <button type="button" aria-pressed={how === 'back'} onClick={() => setHow('back')}>
          Counts back from each failure
        </button>
      </div>
      <dl className={styles.state}>
        {state.map(([name, value, done]) => (
          <div key={name} data-done={done || undefined}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className={styles.sheet}>
        <canvas
          ref={canvas}
          data-hand={step === 0 || step === LAST || undefined}
          onPointerMove={point}
          onPointerDown={(e) => {
            const found = spot(e);
            if (step === 0 && found) setAt({ account: found[0], run: found[1] });
            else if (step === LAST) setCell(found);
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'touch') return;
            live.current.over = null;
            if (step === LAST) setCell(null);
            else scene.current?.wake();
          }}
          role="img"
          aria-label={`${title}. ${text}`}
        />
        {step === LAST && (
          <div className={styles.readout} data-c={must ? (alert ? 'sun' : 'foe') : undefined}>
            <p>
              <b>{named(a)}</b> before {clock(edge(at))}
            </p>
            <p>
              <b>{named(b)}</b> after it
            </p>
            <p>
              {!must
                ? 'Fewer than 20 failures, so there is nothing to detect.'
                : alert
                  ? how === 'back' && a < ENOUGH && b < ENOUGH
                    ? 'At least 20 failures in ten minutes. The query counts back over all of them and alerts.'
                    : 'One slot holds 20 failures on its own, so the query alerts.'
                  : `${a + b} failures in ten minutes. Neither slot holds 20, so the query is silent.`}
            </p>
          </div>
        )}
      </div>
      <div className={styles.told}>
        <div aria-live="polite">
          <h4>{title}</h4>
          <p>{text}</p>
        </div>
        <dl>
          <div>
            <dt>Should it alert?</dt>
            <dd>{must ? 'Yes' : 'No'}</dd>
          </div>
          <div data-c={must === alert ? (alert ? 'sun' : undefined) : 'foe'}>
            <dt>Does it alert?</dt>
            <dd>{alert ? 'Yes' : 'No'}</dd>
          </div>
        </dl>
      </div>
      <div className={styles.go}>
        <button type="button" className={styles.next} onClick={() => go(step + 1)}>
          {NEXT[step]}
        </button>
        {step > 0 && step < LAST && (
          <button type="button" className={styles.back} onClick={() => go(step - 1)}>
            Unfold
          </button>
        )}
        <span>
          {step} of {LAST} steps
        </span>
      </div>
    </div>
  );
}

/** The sheet is still flat and can be written on. */
const step0 = (p: number) => p < 0.01;

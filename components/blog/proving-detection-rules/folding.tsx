'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { chance, clamp, COLORS, mix, smooth, stage, type Stage } from './stage';
import { ACCOUNTS, alertsOn, before, does, edge, ENOUGH, left, mustAlert, RUNS, should, SIDE, trace, wrong, type Attack, type Counting } from './trace';
import { Player, Turns, useMoments, useStory } from './story';
import styles from './figures.module.css';

/**
 * Trace folding, as a sheet of paper that folds itself. Four runs across, five accounts down. The other
 * runs, then the other accounts, go behind the attack; the other events fall off; the failures become two
 * numbers, which are one square of a matrix. Then every other log there can be lands on its square, and
 * the query is checked on all of them: first the one with slots, then the corrected one. At the end the
 * reader can try to save the first query with another number, and look into any square.
 */
const COLUMNS = RUNS;
const ROWS = ACCOUNTS.length;
const AT: Attack = { account: 2, run: 2 };
const EVENTS = trace(AT);
const OWN: [number, number] = [before(AT), ENOUGH - before(AT)];
/** The first beat with the matrix, the one that checks it, the one that checks the corrected query, and the reader's own. */
const FILL = 5;
const CHECK = 6;
const RIGHT = 7;
const TRY = 8;
/** The numbers a reader can ask of one slot. */
const LOWEST = 5;
const EARLY = '#7f92e6';
const BLANK = '#2c45b8';
const clock = (minutes: number) => `${8 + Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
const LINE = clock(edge(AT));
const NAME = ACCOUNTS[AT.account];

const BEATS: readonly { title: string; text: string; seconds: number }[] = [
  {
    title: `Take any log with an attack on ${NAME}`,
    text: 'Each stroke is a failed sign-in and each circle a successful one. opentide never sees this log. It only has to show that whatever the log holds, everything but the attack can go.',
    seconds: 8,
  },
  {
    title: 'The other runs are folded away',
    text: 'The rule runs every hour and reads the last 70 minutes, so one run always sees the whole attack. If that run misses it, no other run can make up for it.',
    seconds: 8,
  },
  {
    title: 'The other accounts are folded away',
    text: `The query counts each account on its own, so nobody else’s sign-ins can change the count for ${NAME}.`,
    seconds: 7,
  },
  {
    title: 'The other events are folded away',
    text: 'Only the 20 failures of the attack stay. Taking away the rest can only lower the counts, so a query that was silent before is still silent.',
    seconds: 7,
  },
  {
    title: 'The failures become two numbers',
    text: `The query cannot tell two failures in the same slot apart. All it sees is how many came before ${LINE} and how many after it.`,
    seconds: 7,
  },
  {
    title: 'Every other log lands on a square too',
    text: 'The two numbers are one square. Fold a log with other accounts, more runs or a million more events, and it lands on one of these squares. There are 441 of them, because 20 failures or more count as one case.',
    seconds: 10,
  },
  {
    title: 'Refuted: 190 of the 441 squares are wrong',
    text: 'opentide checks each square once. Blue has nothing to detect, and yellow raises an alert. Red is an attack that the query misses, because neither slot holds 20.',
    seconds: 12,
  },
  {
    title: 'Proved: the corrected query is right on every square',
    text: 'It counts back from each failure, so it has no slots for an attack to hide between. All 441 squares are right, and every log folds onto one of them. So the query misses none of these attacks, in any log.',
    seconds: 12,
  },
  {
    title: 'Your turn: save the first query',
    text: 'It asks for 20 failures in one slot. Lower that number, and tap any square to look into it. No number is right on all 441.',
    seconds: 14,
  },
];
/** The squares that are looked at while the matrix is checked. */
const LOOKS: Record<number, readonly (readonly [number, readonly [number, number]])[]> = {
  [CHECK]: [
    [0, [6, 5]],
    [3.4, [20, 7]],
    [6.4, OWN],
  ],
  [RIGHT]: [
    [0, OWN],
    [4, [15, 12]],
    [7, [3, 18]],
  ],
};

/** The numbers that the last beat tries by itself, until the reader takes over. */
const TRIALS: readonly (readonly [number, number])[] = [
  [0, 20],
  [2.5, 18],
  [4, 16],
  [5.5, 14],
  [7, 12],
  [8.5, 10],
  [11.5, 13],
];

/** The square of cases: where it is on the stage, and how large one case is. */
function board(width: number, height: number) {
  const size = Math.floor(Math.min(height - 46, width - 52) / SIDE);
  return { size, x: width < 620 ? Math.max(44, (width - size * SIDE + 30) / 2) : 58, y: 4 };
}

export function Folding() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Stage>(null);
  const [box, story] = useStory<HTMLDivElement>(BEATS.length, CHECK);
  const { beat, turn, running } = story;
  const look = useMoments(story, LOOKS[beat]) ?? OWN;
  const trial = useMoments(story, beat === TRY ? TRIALS : undefined) ?? ENOUGH;
  /** What the reader chose in the last beat, which is forgotten when the figure plays again. */
  const [mine, setMine] = useState<{ turn: number; limit?: number; cell?: readonly [number, number] }>({ turn: -1 });
  const own = beat === TRY && mine.turn === turn ? mine : undefined;
  const limit = beat === TRY ? (own?.limit ?? trial) : ENOUGH;
  const cell = own?.cell ?? (beat === TRY ? example(limit) : look);
  const live = useRef({ aim: 0, now: 0, born: 0, going: false, cell: OWN as readonly [number, number], limit: ENOUGH });

  const how: Counting = beat === RIGHT ? 'back' : 'slots';
  const rest = left(EVENTS, AT, Math.min(beat, 3));
  const [a, b] = cell;
  const checked = beat >= CHECK;
  const alert = checked ? alertsOn(how, a, b, limit) : does(how, rest);
  const must = checked ? mustAlert(a, b) : should(rest);

  useEffect(() => {
    const s = live.current;
    // Starting again, or going back, needs no film of everything in reverse.
    if (beat < s.aim) s.now = Math.max(0, beat - 1);
    if (beat === 0) Object.assign(s, { now: 0, born: 0 });
    Object.assign(s, { aim: beat, cell, limit });
    scene.current?.wake();
  }, [beat, turn, cell, limit]);
  useEffect(() => {
    live.current.going = running;
    if (running) scene.current?.wake();
  }, [running]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const s = live.current;
    const family = getComputedStyle(el).fontFamily;

    const current = stage(el, {
      step(dt) {
        const gap = s.aim - s.now;
        // The matrix takes its time to fill. When a beat is skipped, everything goes faster.
        const speed = gap > 1 ? 2.6 : s.now >= FILL ? 0.4 : s.now >= FILL - 1 ? 0.17 : 0.5;
        s.now += Math.sign(gap) * Math.min(Math.abs(gap), dt * speed);
        if (s.aim > 0) s.born = 1;
        else if (s.going || current.calm) s.born = Math.min(1, s.born + dt / 2.6);
        return s.aim !== s.now || (s.born < 1 && s.going);
      },
      draw(g, w, h) {
        const small = w < 620;
        const { account, run } = AT;
        const p = s.now;
        const part = (k: number, from: number, to: number) => smooth((clamp(p - k) - from) / (to - from));
        const names = small ? 0 : 62;
        // The sheet, on the stage.
        const box = { x: names, y: 4, w: w - names - 18, h: h - 52 };

        // Once folded, what is left grows to fill the stage: first the run, then the account, then the attack.
        const run1 = part(0, 0.68, 1);
        const row1 = part(1, 0.68, 1);
        const near = part(2, 0.45, 1);
        const line = edge(AT);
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
        const bins = new Map<string, typeof EVENTS>();
        if (paper > 0) {
          for (const e of EVENTS) {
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
        // What was folded away is still there, as the layers under the sheet: three runs, then four accounts.
        const layers = [...Array(COLUMNS - 1).fill(run1), ...Array(ROWS - 1).fill(row1)] as number[];
        for (let i = layers.length - 1; i >= 0; i--) {
          if (!layers[i] || paper <= 0) continue;
          const off = (i + 1) * 2.2 * layers[i];
          g.globalAlpha = paper;
          g.fillStyle = i % 2 ? COLORS.sky : '#d9e0ff';
          g.fillRect(X(Math.max(from, run * 60)) + off, Y(flat ? account : top) + off, X(Math.min(to, (run + 1) * 60)) - X(Math.max(from, run * 60)), flat ? Y(account + 1) - Y(account) : box.h);
        }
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
            g.globalAlpha = paper * row1;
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
            // At the start the log fills up from its first hour to its last.
            alpha *= clamp((s.born * 1.15 - e.t / (RUNS * 60)) * 14);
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
            const n = before(AT);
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
          if (small) return;
          label(name, 0, Y(r + 0.5), alpha, 'left', mine ? 680 : 450);
        });
        const hours = 1 - part(0, 0, 0.3);
        for (let c = 0; c < COLUMNS; c++) label(`${8 + c}:00 run`.replace(' run', small ? '' : ' to ' + (9 + c) + ':00'), X((c + 0.5) * 60), h - 14, hours);
        for (let t = run * 60; t <= (run + 1) * 60; t += 10) {
          if (t > from + 0.5 && t < to - 0.5 && (!small || near > 0.5 || t % 20 === 0)) label(clock(t), X(t), h - 14, run1 * paper);
        }

        if (p > FILL - 1) matrix(g, w, h, p, s.cell, s.limit, family);
        g.globalAlpha = 1;
      },
    });
    scene.current = current;
    return () => current.destroy();
  }, []);

  const choose = (to: { limit?: number; cell?: readonly [number, number] }) => {
    story.hold(true);
    setMine({ turn, limit, cell: own?.cell, ...to });
  };
  const tap = (e: PointerEvent<HTMLCanvasElement>) => {
    if (beat !== TRY) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const { size, x, y } = board(rect.width, rect.height);
    const i = Math.floor((e.clientX - rect.left - x) / size);
    const j = SIDE - 1 - Math.floor((e.clientY - rect.top - y) / size);
    if (i >= 0 && j >= 0 && i < SIDE && j < SIDE) choose({ cell: [i, j] });
  };
  const bad = wrong(how, limit);

  const state: [string, string, boolean][] = [
    ['Runs', beat >= 1 ? '1' : String(RUNS), beat >= 1],
    ['Accounts', beat >= 2 ? '1' : String(ACCOUNTS.length), beat >= 2],
    ['Events', beat >= 4 ? '2 numbers' : String(rest.length), beat >= 3],
    ['Squares that are wrong', checked ? `${bad.missed + bad.false} of ${SIDE * SIDE}` : '?', checked],
  ];
  const c = must !== alert ? 'foe' : alert ? 'sun' : undefined;

  return (
    <div ref={box} className={`${styles.panel} ${styles.folding}`}>
      <Turns on={Math.max(0, beat - CHECK)} className={styles.which}>
        {[
          <p key="slots">
            <b>The query counts in fixed ten-minute slots.</b>
          </p>,
          <p key="back">
            <b>Corrected: the query counts back from each failure.</b>
          </p>,
          <p key="try">
            <b>The query counts in fixed ten-minute slots, and you set the number.</b>
          </p>,
        ]}
      </Turns>
      <dl className={styles.state}>
        {state.map(([name, value, done]) => (
          <div key={name} data-done={done || undefined}>
            <dt>{name}</dt>
            <dd key={value}>{value}</dd>
          </div>
        ))}
      </dl>
      <div className={styles.sheet}>
        <canvas ref={canvas} data-open={beat === TRY || undefined} onPointerDown={tap} role="img" aria-label={`${BEATS[beat].title}. ${BEATS[beat].text}`} />
        <div className={styles.readout} data-c={checked ? c : undefined} data-on={beat >= FILL || undefined}>
          <p>
            <b>{named(a)}</b> before {LINE}
          </p>
          <p>
            <b>{named(b)}</b> after it
          </p>
          <p>{checked ? remark(how, a, b, limit) : 'The attack on chen is this square.'}</p>
        </div>
      </div>
      <div className={styles.told}>
        <Turns on={beat}>
          {BEATS.map(({ title, text }, i) => (
            <div key={title}>
              <h4>{title}</h4>
              <p>{text}</p>
              {i === TRY && (
                <label className={styles.number}>
                  <span>
                    Alert at <b>{limit}</b> failures in one slot
                  </span>
                  <input type="range" min={LOWEST} max={ENOUGH} value={limit} onChange={(e) => choose({ limit: Number(e.target.value), cell: undefined })} />
                  <span>
                    <b data-c="foe">{bad.missed}</b> missed, <b data-c="foe">{bad.false}</b> false alerts
                  </span>
                </label>
              )}
            </div>
          ))}
        </Turns>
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
      <Player story={story} beats={BEATS.map((x) => [x.title, x.seconds] as const)} />
    </div>
  );
}

const named = (n: number) => (n >= ENOUGH ? '20 or more' : String(n));

function remark(how: Counting, a: number, b: number, limit: number): string {
  const alert = alertsOn(how, a, b, limit);
  if (!mustAlert(a, b)) return alert ? `Only ${a + b} failures, but one slot holds ${limit} or more. That is a false alert.` : 'Fewer than 20 failures, so there is nothing to detect.';
  if (how === 'back') return 'At least 20 failures in ten minutes. The query counts all of them and alerts.';
  return alert ? `One slot holds ${limit} failures or more, so the query alerts.` : `${a + b} failures in ten minutes, and neither slot holds ${limit}. The query is silent.`;
}

/** A square on which the query with slots is wrong: a missed attack if there is one. */
function example(limit: number): readonly [number, number] {
  return limit > ENOUGH / 2 ? OWN_HALF : [limit + 1, 2];
}
const OWN_HALF = [ENOUGH / 2, ENOUGH / 2] as const;

/** Where a log comes from, and when it lands: the square of the example first, the others in no order. */
const LOGS = Array.from({ length: SIDE * SIDE }, (_, n) => {
  const i = n % SIDE;
  const j = Math.floor(n / SIDE);
  const own = i === OWN[0] && j === OWN[1];
  return { i, j, own, start: own ? 0 : 0.1 + 0.58 * Math.sqrt(chance(n + 3000)), from: chance(n + 4000), side: chance(n + 5000) };
});
const FLIGHT = 0.26;

/**
 * Every case there is. While it fills, each log arrives as a small sheet that folds up on its way to its
 * square. Then a wave from the corner checks the squares, a second one checks the corrected query, and a
 * third one the number that the reader sets.
 */
function matrix(g: CanvasRenderingContext2D, w: number, h: number, p: number, cell: readonly [number, number], limit: number, family: string) {
  const { size, x, y } = board(w, h);
  const fill = clamp(p - (FILL - 1));
  const check = clamp(p - (CHECK - 1));
  const right = clamp(p - (RIGHT - 1));
  const own = clamp(p - (TRY - 1));
  const ground = smooth(fill * 7);
  const X = (i: number) => x + (i + 0.5) * size - 1;
  const Y = (j: number) => y + (SIDE - 1 - j + 0.5) * size - 1;
  const wave = (k: number, i: number, j: number) => clamp((k * (SIDE + 6) - (i + j) / 2) / 3);

  // The empty squares, so that it is clear where everything is going.
  g.globalAlpha = ground * 0.5;
  g.strokeStyle = BLANK;
  g.lineWidth = 1;
  for (const { i, j } of LOGS) g.strokeRect(X(i) - size / 2 + 1.5, Y(j) - size / 2 + 1.5, size - 3, size - 3);

  for (const { i, j, start } of LOGS) {
    const landed = clamp((fill - start - FLIGHT) * 24);
    if (!landed) continue;
    const seen = wave(check, i, j);
    const again = wave(right, i, j);
    const third = wave(own, i, j);
    const must = mustAlert(i, j);
    const alert = third > 0.4 ? alertsOn('slots', i, j, limit) : alertsOn(again > 0.4 ? 'back' : 'slots', i, j);
    const color = !seen || !must ? BLANK : alert ? COLORS.sun : COLORS.foe;
    // A square jumps a little as the wave goes over it.
    const jump = Math.sin(seen * Math.PI) + Math.sin(again * Math.PI) + Math.sin(third * Math.PI);
    const inner = (size - 2) * landed + jump * size * 0.3;
    g.globalAlpha = 1;
    g.fillStyle = color;
    g.fillRect(X(i) - inner / 2, Y(j) - inner / 2, inner, inner);
    // A false alert is a hollow square, as in the figure on sign-ins.
    if (seen > 0.4 && alert && !must) {
      g.strokeStyle = COLORS.foe;
      g.lineWidth = 2;
      g.strokeRect(X(i) - inner / 2 + 1, Y(j) - inner / 2 + 1, inner - 2, inner - 2);
    }
  }

  if (fill < 1) {
    for (const { i, j, own, start, from, side } of LOGS) {
      const k = (fill - start) / FLIGHT;
      if (k <= 0 || k >= 1) continue;
      const go = smooth(k);
      // Most logs come from the open side of the stage, the example from where its two piles were.
      const x0 = own ? w * 0.4 : side < 0.8 ? w + 20 : x + from * size * SIDE;
      const y0 = own ? h * 0.7 : side < 0.8 ? from * h : -20;
      const bow = own ? 0 : (from - 0.5) * 120 * Math.sin(go * Math.PI);
      const cx = mix(x0, X(i), go);
      const cy = mix(y0, Y(j), go) + bow;
      // The sheet folds in half twice, and ends as large as a square.
      const wide = mix(own ? 90 : 30, size - 2, go) * (0.35 + 0.65 * Math.abs(Math.cos(clamp(k * 1.6) * Math.PI)));
      const tall = mix(own ? 60 : 21, size - 2, go) * (0.35 + 0.65 * Math.abs(Math.cos(clamp(k * 1.6 - 0.5) * Math.PI)));
      g.globalAlpha = clamp(k * 6);
      g.fillStyle = Math.cos(clamp(k * 1.6) * Math.PI) > 0 ? COLORS.white : COLORS.sky;
      g.fillRect(cx - wide / 2, cy - tall / 2, wide, tall);
      if (k < 0.5) {
        g.strokeStyle = COLORS.red;
        g.lineWidth = 1.3;
        g.beginPath();
        for (let n = 0; n < 4; n++) {
          const at = cx + (chance(i * 31 + j * 7 + n) - 0.5) * wide * 0.7;
          g.moveTo(at, cy - tall * 0.2);
          g.lineTo(at, cy + tall * 0.2);
        }
        g.stroke();
      }
    }
  }

  // The square that is looked at, with lines to its two numbers, and its log beside the matrix.
  const ink = clamp((fill - FLIGHT) * 12);
  const [a, b] = cell;
  const end = y + SIDE * size;
  g.globalAlpha = ink * 0.85;
  g.strokeStyle = COLORS.white;
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(X(a), Y(b) + size / 2);
  g.lineTo(X(a), end);
  g.moveTo(X(a) - (a ? size / 2 : 0), Y(b));
  g.lineTo(x - 3, Y(b));
  g.stroke();
  g.globalAlpha = ink;
  g.lineWidth = 3;
  g.strokeRect(X(a) - size / 2 - 1, Y(b) - size / 2 - 1, size + 2, size + 2);

  const label = (text: string, at: number, up: number, align: CanvasTextAlign, weight = 500) => {
    g.globalAlpha = ground;
    g.fillStyle = COLORS.white;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.font = `${weight} 14px ${family}`;
    g.fillText(text, at, up);
  };
  label('0', X(0), end + 14, 'center');
  label('20+', X(SIDE - 1), end + 14, 'center');
  label(`failures before ${LINE}`, x + (size * SIDE) / 2, end + 14, 'center', 560);
  label('0', x - 8, Y(0), 'right');
  label('20+', x - 8, Y(SIDE - 1), 'right');
  g.save();
  g.translate(x - 20, y + (size * SIDE) / 2);
  g.rotate(-Math.PI / 2);
  label(`failures after ${LINE}`, 0, 0, 'center', 560);
  g.restore();

  const room = { x: x + size * SIDE + 48, w: 0 };
  room.w = w - room.x - 4;
  const back = right > 0.4 && own < 0.4;
  const rings = alertsOn(back ? 'back' : 'slots', a, b, own < 0.4 ? ENOUGH : limit);
  const tone = !check ? COLORS.white : rings === mustAlert(a, b) ? (rings ? COLORS.sun : COLORS.sky) : COLORS.foe;
  if (room.w > 220) sample(g, room.x, h - 128, room.w, cell, back, tone, clamp((fill - 0.86) * 9), family);
}

/** The twenty minutes around the edge, for one square: its failures, and what the query counts. */
function sample(g: CanvasRenderingContext2D, x: number, y: number, w: number, [a, b]: readonly [number, number], back: boolean, tone: string, ink: number, family: string) {
  const half = w / 2;
  g.globalAlpha = ink * 0.1;
  g.fillStyle = COLORS.white;
  g.fillRect(x, y, w, 58);
  g.globalAlpha = ink;
  g.strokeStyle = tone;
  g.lineCap = 'round';
  g.lineWidth = 2.4;
  g.beginPath();
  const strokes = (n: number, from: number, to: number) => {
    for (let k = 0; k < n; k++) {
      const at = from + ((k + 0.5) / n) * (to - from);
      g.moveTo(at, y + 17);
      g.lineTo(at, y + 41);
    }
  };
  // The ten minutes lie half on each side of the edge.
  strokes(a, x + half * 0.5, x + half - 4);
  strokes(b, x + half + 4, x + half * 1.5);
  g.stroke();
  g.lineWidth = 1.5;
  g.strokeStyle = COLORS.white;
  g.setLineDash([3, 4]);
  g.globalAlpha = ink * (back ? 0.3 : 0.9);
  g.beginPath();
  for (const at of [x + 1, x + half, x + w - 1]) {
    g.moveTo(at, y);
    g.lineTo(at, y + 58);
  }
  g.stroke();
  g.setLineDash([]);
  g.globalAlpha = ink;
  g.fillStyle = COLORS.white;
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.font = `450 13.5px ${family}`;
  g.fillText(LINE, x + half, y + 72);
  g.fillStyle = tone;
  g.font = `640 16px ${family}`;
  const count = (n: number) => (n >= ENOUGH ? '20+' : String(n));
  if (back) {
    g.strokeStyle = tone;
    g.beginPath();
    g.moveTo(x + half * 0.5, y + 84);
    g.lineTo(x + half * 0.5, y + 90);
    g.lineTo(x + half * 1.5, y + 90);
    g.lineTo(x + half * 1.5, y + 84);
    g.stroke();
    g.fillText(`${count(a + b)} in ten minutes`, x + half, y + 106);
  } else {
    g.fillText(`${count(a)} in this slot`, x + half * 0.5, y + 94);
    g.fillText(`${count(b)} in this slot`, x + half * 1.5, y + 94);
  }
}

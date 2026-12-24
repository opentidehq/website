'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { typingTime, useStepClock, usePlayer, type Player } from '../figure';
import { BUGS, ORDERS, PLATFORMS, runsOf, RUNS, safeFrom } from './deletes.ts';
import { Bar, turnOf, useClock, useTyping } from './parts.tsx';
import { BUG, MIST, SKY, SUN, startStage, type Frame, type Stage } from './stage.ts';
import s from './post.module.css';

/** One way to production's rule: what happens, the delete at its end, and what opentide does now. */
interface Way {
  name: string;
  on: string;
  runs: readonly string[];
  sent: string;
  now: string;
}
const WAYS: readonly Way[] = [
  {
    name: 'A new name',
    on: 'Carbon Black Cloud',
    runs: ['production creates the report “Old name”', 'pull request renames the rule', 'opentide creates “New name”, and tidies up'],
    sent: 'DELETE “Old name”',
    now: 'A pull request touches no report under another name. The production run does the rename, after the merge.',
  },
  {
    name: 'Switched off',
    on: 'Carbon Black Cloud',
    runs: ['production creates the report', 'pull request disables the rule', 'the platform cannot disable a report'],
    sent: 'DELETE the report',
    now: 'opentide goes by what it is about to send. This is a delete, whatever the rule calls it, so a pull request does not send it.',
  },
  {
    name: 'A closed pull request',
    on: 'platforms that give a rule its id',
    runs: ['production creates rule 42', 'production fails to save its record of 42', 'pull request finds 42, and updates it', 'pull request closes, and the cleanup runs'],
    sent: 'DELETE rule 42',
    now: 'With no record, the cleanup asks the main branch whose rule it is. If that is production, or it cannot tell, the rule stays.',
  },
  {
    name: 'A second push',
    on: 'Sysdig',
    runs: ['production creates rule 42', 'production fails to save its record of 42', 'pull request finds 42, and updates it', 'pull request renames the rule'],
    sent: 'DELETE rule 42',
    now: 'The renamed rule is created next to rule 42, which stays until the merge.',
  },
  {
    name: 'No more end date',
    on: 'CrowdStrike',
    runs: ['production creates rule 42', 'production fails to save its record of 42', 'pull request finds 42, and updates it', 'pull request takes out the end date'],
    sent: 'DELETE rule 42, and create it again',
    now: 'The end date stays for now. The production run takes it out, after the merge.',
  },
  {
    name: 'A removed rule',
    on: 'platforms that give a rule its id',
    runs: ['production creates rule 42', 'production fails to save its record of 42', 'pull request finds 42, and updates it', 'pull request removes the rule'],
    sent: 'DELETE rule 42',
    now: 'The same question goes to the main branch first. The production run deletes the rule, after the merge.',
  },
];
const LAST = WAYS.length + 1;
const HOLDS = [4500, ...WAYS.map(() => 9500)];
/** Milliseconds between two lines of a way, and until its delete is held back. */
const LINE = 700;
const SENT = LINE * 5;
const HELD = SENT + 1500;
const COMMAND = 'verus deletes.rs';

/** Every history, and the step whose fix makes it safe: 0 for those that always were. */
const HALVES = [true, false].map((saved) => PLATFORMS.map((platform) => safeFrom(platform, saved)));
const lost = Array.from({ length: BUGS.length + 1 }, (_, closed) => HALVES.flat().reduce((sum, half) => sum + half.reduce((n, from) => n + Number(from > closed), 0), 0));
const TOTAL = ORDERS * PLATFORMS.length * 2;
const n = (value: number) => value.toLocaleString('en');

/** A history's place in its square of 36: its first and third run across, its second and fourth down. */
const SIDE = RUNS.length ** 2;
const PLACES = Array.from({ length: ORDERS }, (_, order) => {
  const [a, b, c, d] = runsOf(order).map((run) => RUNS.indexOf(run));
  return { x: a * RUNS.length + c, y: b * RUNS.length + d };
});

/** Every order of four runs, and the six fixes that keep production's rule in all of them. */
export function WrongDeletes() {
  const root = useRef<HTMLDivElement>(null);
  const player = usePlayer(root, HOLDS);
  const clock = useClock(player);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const { step } = player;
  const held = useStepClock(player, step, HELD) >= HELD;

  useEffect(() => {
    if (!canvas.current) return;
    const draw = ({ g, w, h, t, dt, calm }: Frame) => {
      const now = clock.current;
      if (now.live) now.since += dt;
      const small = w < 620;
      const across = small ? 2 : 4;
      const pad = small ? 14 : 24;
      const gap = small ? 16 : 20;
      const label = small ? 20 : 26;
      const rows = small ? 4 : 2;
      const pitch = Math.min((w - pad * 2 - gap * (across - 1)) / across, (h - 12 - rows * (label + 8)) / rows) / SIDE;
      const square = pitch * SIDE;
      const closing = calm ? 9 : (now.since * 1000 - HELD) / 1000;
      const dots: Record<string, number[]> = { [MIST]: [], [SUN]: [], [BUG]: [] };

      g.font = `500 ${small ? 12 : 14}px "Geist Variable", Geist, system-ui, sans-serif`;
      g.textBaseline = 'alphabetic';
      g.textAlign = 'left';
      g.fillStyle = SKY;
      HALVES.forEach((platforms, half) =>
        platforms.forEach((froms, p) => {
          const column = small ? half : p;
          const row = small ? p : half;
          const left = pad + column * (square + (w - pad * 2 - across * square) / (across - 1));
          const top = 8 + label + row * (square + label + 8);
          if (small) g.fillText(PLATFORMS[p].replace(' Cloud', '') + (half ? ', no record' : ''), left, top - 8);
          else if (!half) g.fillText(PLATFORMS[p], left, top - 8);
          else if (!p) g.fillText('The same four, when production could not save its record of the rule', left, top - 8);
          for (let order = 0; order < ORDERS; order++) {
            const { x, y } = PLACES[order];
            const from = froms[order];
            // A fix, and the proof, reach the dots as a front from the corner.
            const front = Math.max(0, Math.min(1, (closing - (x + y) / (SIDE * 2.2)) / 0.35));
            const proved = now.step === LAST ? (calm ? 1 : Math.max(0, Math.min(1, (now.since - 1.6 - (x + y) / (SIDE * 1.1)) / 0.35))) : 0;
            const done = from < now.step ? 1 : from === now.step ? front : 0;
            const colour = (from > 0 && done > 0.5) || proved > 0.5 ? SUN : from > 0 ? BUG : MIST;
            const moves = from > 0 && from === now.step ? Math.sin(done * Math.PI) : Math.sin(proved * Math.PI);
            const beat = colour === BUG && !calm ? 0.05 * Math.sin(t * 3 + x * 0.7 + y * 0.4) : 0;
            const active = from > 0 && from === now.step && done < 0.5 ? 0.09 : 0;
            dots[colour].push(left + (x + 0.5) * pitch, top + (y + 0.5) * pitch, pitch * ((colour === MIST ? 0.2 : 0.33) + beat + active + moves * 0.25));
          }
        }),
      );
      for (const [colour, all] of Object.entries(dots)) {
        g.fillStyle = colour;
        g.beginPath();
        for (let i = 0; i < all.length; i += 3) {
          g.moveTo(all[i] + all[i + 2], all[i + 1]);
          g.arc(all[i], all[i + 1], all[i + 2], 0, 7);
        }
        g.fill();
      }
    };
    const running = startStage(canvas.current, draw);
    stage.current = running;
    return () => running.dispose();
  }, [clock]);
  const turn = turnOf(player);
  useEffect(() => stage.current?.poke(), [turn]);

  const closed = Math.min(BUGS.length, step === 0 ? 0 : held ? step : step - 1);
  return (
    <div className={`${s.fig} ${s.deletes}`} ref={root}>
      <dl className={s.tally}>
        <div>
          <dt>histories of four runs</dt>
          <dd>{n(TOTAL)}</dd>
        </div>
        <div>
          <dt>
            <i style={{ background: BUG }} />
            production loses its rule
          </dt>
          <dd>{n(lost[closed])}</dd>
        </div>
        <div>
          <dt>
            <i style={{ background: SUN }} />
            ways closed
          </dt>
          <dd>
            {closed} of {BUGS.length}
          </dd>
        </div>
      </dl>
      <canvas ref={canvas} role="img" aria-label={`${n(TOTAL)} dots, one for each order of four runs on four platforms. In ${n(lost[0])} of them production lost its rule. Each of the six fixes turns some of them from red to yellow, until none is red.`} />
      {/* All of them are laid out on top of each other, so changing one moves nothing. */}
      <div className={s.stack}>
        <Panel now={step === 0} console={<Start />}>
          <b>Every order there is</b>
          <p>A pull request updates a rule, renames it, disables it, takes out its end date, removes it, or closes. Four of those in a row, on four platforms, with and without a saved record.</p>
        </Panel>
        {WAYS.map((way, i) => (
          <WayPanel key={BUGS[i]} player={player} at={i + 1} way={way} bug={BUGS[i]} />
        ))}
        <Proof player={player} />
      </div>
      <div className={s.onBlue}>
        <Bar player={player} name="Six ways to a wrong delete">
          {step === 0 ? 'Before the fixes' : step === LAST ? 'The proof' : WAYS[step - 1].name}
        </Bar>
      </div>
    </div>
  );
}

function Panel({ now, console, children }: { now: boolean; console: ReactNode; children: ReactNode }) {
  return (
    <div className={s.edge} data-now={now || undefined} aria-hidden={!now} inert={!now}>
      <pre tabIndex={0} aria-label="What happens">
        {console}
      </pre>
      <div className={s.way}>{children}</div>
    </div>
  );
}

const Start = () => (
  <>
    <span className={s.m}>{'// the promise\n'}</span>
    {'A pull request may change the rule\nthat production runs.\n\nIt never deletes it.'}
  </>
);

function WayPanel({ player, at, way, bug }: { player: Player; at: number; way: Way; bug: number }) {
  const ms = useStepClock(player, at, HELD);
  const first = SENT - LINE * way.runs.length;
  return (
    <Panel
      now={player.step === at}
      console={
        <>
          {way.runs.map((run, i) => (
            <span key={run} className={ms >= first + LINE * i ? s.line : `${s.line} ${s.wait}`}>
              {run}
            </span>
          ))}
          <span className={ms >= SENT ? s.line : `${s.line} ${s.wait}`}>
            <span className={ms >= HELD ? s.stopped : s.bad}>{way.sent}</span>
          </span>
          <span className={ms >= HELD ? `${s.line} ${s.kept}` : `${s.line} ${s.wait}`}>kept: it may be production’s</span>
        </>
      }
    >
      <small>{way.on}</small>
      <b>{way.name}</b>
      <p>
        {way.now} <a href={`https://github.com/opentidehq/opentide/issues/${bug}`}>#{bug}</a>
      </p>
    </Panel>
  );
}

function Proof({ player }: { player: Player }) {
  const [command, typed] = useTyping(player, LAST, COMMAND);
  const answered = useStepClock(player, LAST, typingTime(COMMAND) + 2600) >= typingTime(COMMAND) + 2600;
  return (
    <Panel
      now={player.step === LAST}
      console={
        <>
          <span className={s.m}>$ </span>
          {command}
          <span className={typed && answered ? s.kept : s.wait}>{'\nverification results:: 3 verified, 0 errors'}</span>
          <span className={typed && answered ? s.m : s.wait}>{'\n\n// with any one of the six bugs put back\n'}</span>
          <span className={typed && answered ? s.no : s.wait}>{'error: postcondition not satisfied'}</span>
        </>
      }
    >
      <b>Proved, for any number of runs</b>
      <p>Not four in a row, but four hundred, from as many pull requests as you like. Production’s rule is still there.</p>
    </Panel>
  );
}

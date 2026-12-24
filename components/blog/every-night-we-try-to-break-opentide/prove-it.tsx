'use client';

import { useEffect, useRef, useState } from 'react';
import { usePlayer } from '../figure';
import { Bar, turnOf, useClock, useTyping } from './parts.tsx';
import { INPUTS, TESTED, UNITS, anyCount, edgeOf, keeps, placeOf, run, share, type Code, type Promised } from './proof.ts';
import { BUG, MIST, SKY, SUN, random, startStage, type Frame, type Stage } from './stage.ts';
import { SAYS } from './verus.ts';
import s from './post.module.css';

/** What the figure goes through. The first tries inputs, and the others prove. */
const STEPS: { prove: boolean; code: Code; promised: Promised; says: string }[] = [
  { prove: false, code: 'today', promised: 'exact', says: 'Try inputs, one by one' },
  { prove: true, code: 'today', promised: 'exact', says: 'Prove today’s code' },
  { prove: true, code: 'bug', promised: 'exact', says: 'Put the old bug back' },
  { prove: true, code: 'bug', promised: 'calm', says: 'Ask only that it never crashes' },
];
const HOLDS = [5200, 9000, 9500];
const COMMAND = 'cargo xtask verify -p opentide-schema';
const EDGES = UNITS.map(({ per }) => edgeOf(per));
/** Seconds each part of the proof takes to play: any number, those that fit, those that do not. */
const PARTS = [0.9, 1.9, 1.5];
const PLAY = PARTS[0] + PARTS[1] + PARTS[2];
const KEPT = 2600;

interface Tried {
  x: number;
  row: number;
  lane: number;
  wrong: boolean;
  own: boolean;
}
interface Shown {
  tried: number;
  wrong: string | null;
}
const NONE: Shown = { tried: 0, wrong: null };

/** Trying inputs one by one, against proving all of them at once, on one real function. */
export function ProveIt() {
  const root = useRef<HTMLDivElement>(null);
  const player = usePlayer(root, HOLDS);
  const clock = useClock(player);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  // What the drawing tells the text, and the turn it belongs to.
  const [told, setTold] = useState({ turn: '', part: 0, ...NONE });
  const [command, sent] = useTyping(player, player.step, COMMAND);

  useEffect(() => {
    if (!canvas.current) return;
    const next = random(27);
    let turn = '';
    let said = 0;
    const now = { part: 0, tried: 0, wrong: null as string | null, dots: [] as Tried[] };

    const attempt = (count: bigint, row: number, own: boolean) => {
      const { code, promised } = STEPS[clock.current.step];
      const { per, letter } = UNITS[row];
      const answer = run(code, count, per);
      const wrong = !keeps(promised, count, per, answer);
      now.tried++;
      if (wrong && !now.wrong) now.wrong = `${count}${letter} gave ${answer} minutes`;
      return { x: placeOf(count), row, lane: next(), wrong, own };
    };

    const draw = ({ g, w, h, t, dt, calm }: Frame) => {
      const time = clock.current;
      const { prove, code, promised } = STEPS[time.step];
      if (turn !== time.turn) {
        turn = time.turn;
        said = 0;
        Object.assign(now, { part: 0, tried: 0, wrong: null, dots: [] });
      }
      const small = w < 620;
      const left = small ? 14 : 96;
      const right = w - (small ? 14 : 24);
      const top = small ? 24 : 18;
      const band = (h - top - 34) / 3;
      const X = (place: number) => left + place * (right - left);

      if (time.live) time.since += dt;
      if (!prove && (time.live || calm) && now.tried < (calm ? 1 : Infinity)) {
        // opentide's own test goes first, then as many as fit in 3 ms of this frame.
        const own = now.tried < TESTED.length;
        const until = performance.now() + 3;
        let kept = 0;
        do {
          const dot = own ? attempt(BigInt(TESTED[now.tried][0]), TESTED[now.tried][1], true) : attempt(anyCount(next), now.tried % 3, false);
          if (own || kept++ < 14) now.dots.push(dot);
        } while (calm ? now.tried < 100_000 : !own && performance.now() < until);
        if (now.dots.length > KEPT) now.dots.splice(TESTED.length, now.dots.length - KEPT);
        if (time.since - said > 0.12 || calm) {
          said = time.since;
          setTold({ turn, part: 0, tried: now.tried, wrong: now.wrong });
        }
      }

      const played = prove ? (calm ? PLAY : time.since) : 0;
      const fits = Math.max(0, Math.min(1, (played - PARTS[0]) / PARTS[1]));
      const past = Math.max(0, Math.min(1, (played - PARTS[0] - PARTS[1]) / PARTS[2]));
      const at = !prove ? 0 : played >= PLAY ? 4 : past > 0 ? 3 : fits > 0 ? 2 : 1;
      if (at !== now.part) {
        now.part = at;
        setTold({ turn, part: at, ...NONE });
      }
      const breaks = code === 'bug' && promised === 'exact';

      const step = small ? 11.5 : 14.5;
      const rows = Math.max(3, Math.floor((band - 14) / step));
      const strokes: Record<string, number[]> = { [MIST]: [], [SUN]: [], [BUG]: [] };
      UNITS.forEach(({ name }, row) => {
        const y0 = top + band * row;
        const edge = EDGES[row];
        for (let j = 0; j < rows; j++)
          for (let x = left + step / 2; x < right; x += step) {
            const place = (x - left) / (right - left);
            const y = y0 + (j + 0.5) * step;
            const inside = place < edge;
            // The front is a little ragged, so that it reads as a wave and not as a wiper.
            const ragged = 0.035 * Math.sin(j * 2.1 + row + t * 2);
            const front = inside ? fits * (edge + 0.08) - place : past * (1 - edge + 0.08) - (place - edge);
            const done = (inside ? fits : past) > 0 ? Math.max(0, Math.min(1, (front + ragged * (fits < 1 || past < 1 ? 1 : 0)) / 0.035)) : 0;
            const wrong = breaks && !inside;
            const wave = Math.sin(x * 0.013 + t * 0.6) + Math.sin(y * 0.03 - t * 0.5 + x * 0.006) + Math.sin((x + y) * 0.011 + t * 0.35);
            let lean = wave * 0.95;
            if (pointer.current) {
              const px = x - pointer.current.x;
              const py = y - pointer.current.y;
              const near = Math.exp(-(px * px + py * py) / 3600);
              lean += near * (Math.atan2(py, px) + Math.PI / 2 - lean);
            }
            const settled = wrong ? Math.PI / 2 + Math.sin(x * 3.1 + j * 5 + t * 9) * 0.5 : 0;
            const angle = lean + (settled - lean) * done;
            const swell = 1 + 0.7 * Math.sin(done * Math.PI);
            const length = step * (0.34 + 0.06 * wave * (1 - done)) * swell;
            const colour = done > 0.5 ? (wrong ? BUG : SUN) : MIST;
            strokes[colour].push(x - Math.cos(angle) * length, y - Math.sin(angle) * length, x + Math.cos(angle) * length, y + Math.sin(angle) * length);
          }
        g.font = `500 ${small ? 12.5 : 14.5}px "Geist Variable", Geist, system-ui, sans-serif`;
        g.textBaseline = small ? 'alphabetic' : 'middle';
        g.textAlign = 'left';
        g.fillStyle = SKY;
        g.fillText(name, small ? 14 : 24, small ? y0 - 4 : y0 + (rows * step) / 2);
      });
      g.lineCap = 'round';
      g.globalAlpha = prove ? 1 : 0.55;
      for (const [colour, lines] of Object.entries(strokes)) {
        g.strokeStyle = colour;
        g.lineWidth = (small ? 1.2 : 1.45) * (colour === MIST ? 1 : 1.5);
        g.beginPath();
        for (let i = 0; i < lines.length; i += 4) {
          g.moveTo(lines[i], lines[i + 1]);
          g.lineTo(lines[i + 2], lines[i + 3]);
        }
        g.stroke();
      }
      g.globalAlpha = 1;

      // Where the minutes stop fitting.
      g.strokeStyle = '#fff';
      g.lineWidth = 1.2;
      UNITS.forEach((_, row) => {
        if (EDGES[row] > 0.999) return;
        const x = X(EDGES[row]);
        const y0 = top + band * row;
        g.beginPath();
        g.moveTo(x, y0 - 2);
        g.lineTo(x, y0 + rows * step + 2);
        g.stroke();
      });

      if (!prove)
        for (const wrong of [false, true]) {
          g.fillStyle = wrong ? BUG : '#fff';
          g.beginPath();
          for (const d of now.dots) {
            if (d.wrong !== wrong) continue;
            const x = X(d.x);
            const y = top + band * d.row + d.lane * rows * step;
            const r = d.own ? 4 : wrong ? 2.4 : 1.3;
            g.moveTo(x + r, y);
            g.arc(x, y, r, 0, 7);
          }
          g.fill();
        }

      g.fillStyle = SKY;
      g.textBaseline = 'alphabetic';
      g.textAlign = 'left';
      g.fillText('a small number', left, h - 11);
      g.textAlign = 'right';
      g.fillText(small ? 'the largest' : 'the largest a 64-bit number can be', right, h - 11);
    };
    const running = startStage(canvas.current, draw);
    stage.current = running;
    return () => running.dispose();
  }, [clock]);
  const turn = turnOf(player);
  useEffect(() => stage.current?.poke(), [turn]);

  const { prove, code, promised, says } = STEPS[player.step];
  const { part, tried, wrong } = told.turn === turn ? told : { part: 0, ...NONE };
  const breaks = code === 'bug' && promised === 'exact';
  const missed = code === 'bug' && promised === 'calm';

  return (
    <div className={`${s.fig} ${s.prove}`} ref={root}>
      <div className={s.proveTop}>
        <div className={s.source}>
          <div className={s.choose}>
            <span>The promise</span>
            <b>{promised === 'exact' ? 'the right answer' : 'never crash'}</b>
          </div>
          <pre tabIndex={0} aria-label="The promise">
            {promised === 'exact' ? (
              <>
                <span className={s.k}>if</span> c * per &lt;= <span className={s.t}>i64</span>::<span className={s.n}>MAX</span> {'{'}{'\n'}
                {'\t'}<span className={s.f}>Ok</span>(c * per){'\n'}
                {'}'} <span className={s.k}>else</span> {'{'}{'\n'}
                {'\t'}<span className={s.f}>Err</span>(<span className={s.t}>TooLong</span>){'\n'}
                {'}'}
              </>
            ) : (
              <>
                <span className={s.n}>true</span>
                {'\n\n\n\n'}
              </>
            )}
          </pre>
          <div className={s.choose}>
            <span>The code</span>
            <b>{code === 'today' ? 'today' : 'with the old bug'}</b>
          </div>
          <pre tabIndex={0} aria-label="The code">
            {code === 'today' ? (
              <>
                <span className={s.k}>match</span> count.<span className={s.f}>checked_mul</span>(per) {'{'}{'\n'}
                {'\t'}<span className={s.f}>Some</span>(minutes) =&gt; <span className={s.f}>Ok</span>(minutes),{'\n'}
                {'\t'}<span className={s.t}>None</span> =&gt; <span className={s.f}>Err</span>(<span className={s.t}>TooLong</span>),{'\n'}
                {'}'}
              </>
            ) : (
              <>
                <span className={s.f}>Ok</span>(<span className={`${s.spot} ${s.hit}`}>count.wrapping_mul(per)</span>){'\n\n\n'}
              </>
            )}
          </pre>
        </div>
        <div className={s.table}>
          {!prove ? (
            <div className={s.steps}>
              <p className={s.big}>{tried.toLocaleString('en')}</p>
              <p>
                tried on your computer, starting with 11 from opentide&rsquo;s own test. {wrong ? <b className={s.no}>{wrong}.</b> : 'No wrong answer so far.'}
              </p>
              <p>That is {share(tried)}% of the inputs there are.</p>
            </div>
          ) : (
            <ol className={s.steps}>
              <li data-now={part >= 1 || undefined}>Let the count be any number. Nobody picks one.</li>
              <li data-now={part >= 2 || undefined}>
                <b>If the minutes fit</b>, the code returns count × unit. {promised === 'exact' ? 'So does the promise.' : 'It did not crash.'}
              </li>
              <li data-now={part >= 3 || undefined} data-no={(breaks && part >= 3) || undefined}>
                <b>If they do not fit</b>, the code returns {code === 'bug' ? 'a number that wrapped around' : 'an error'}.{' '}
                {promised === 'calm' ? 'It did not crash.' : code === 'bug' ? 'The promise says error.' : 'So does the promise.'}
              </li>
              <li className={s.end} data-now={part >= 4 || undefined} data-no={breaks || undefined}>
                <b>{breaks ? 'Refused.' : missed ? 'Proved. And the bug is still there.' : 'Proved, for every input.'}</b>{' '}
                {breaks
                  ? 'This code cannot be merged.'
                  : missed
                    ? 'The promise never asked for the right answer.'
                    : `All ${INPUTS.toLocaleString('en')} of them.`}
              </li>
            </ol>
          )}
        </div>
      </div>
      <canvas
        ref={canvas}
        aria-hidden="true"
        onPointerMove={(event) => {
          if (event.pointerType === 'touch') return;
          const box = event.currentTarget.getBoundingClientRect();
          pointer.current = { x: event.clientX - box.left, y: event.clientY - box.top };
        }}
        onPointerLeave={() => {
          pointer.current = null;
        }}
      />
      <pre className={s.wire}>
        <span className={s.m}>$ </span>
        {prove && command}
        {'\n'}
        {prove && part >= 4 && sent ? <span className={breaks ? s.no : s.good}>{SAYS[breaks ? 'refused' : promised]}</span> : ' '}
      </pre>
      <div className={s.onBlue}>
        <Bar player={player} name="The proof">
          {says}
        </Bar>
      </div>
    </div>
  );
}

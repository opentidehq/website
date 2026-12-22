'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { INPUTS, TESTED, UNITS, anyCount, edgeOf, keeps, placeOf, run, share, type Code, type Promised } from './proof.ts';
import { BUG, MIST, SKY, SUN, random, startStage, type Frame, type Stage } from './stage.ts';
import { SAYS } from './verus.ts';
import s from './post.module.css';

type Mode = 'idle' | 'try' | 'prove';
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
  const [code, setCode] = useState<Code>('today');
  const [promised, setPromised] = useState<Promised>('exact');
  const [mode, setMode] = useState<Mode>('idle');
  const [part, setPart] = useState(0);
  const [shown, setShown] = useState<Shown>(NONE);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const touched = useRef(false);
  const world = useRef({ code: 'today' as Code, promised: 'exact' as Promised, mode: 'idle' as Mode, since: 0, part: 0, tried: 0, wrong: null as string | null, dots: [] as Tried[], pointer: null as { x: number; y: number } | null });

  const start = useCallback((next: Mode, change?: { code?: Code; promised?: Promised }) => {
    const w = world.current;
    Object.assign(w, change, { mode: next, since: 0, part: 0 });
    if (next === 'try' || change) Object.assign(w, { tried: 0, wrong: null, dots: [] });
    setCode(w.code);
    setPromised(w.promised);
    setMode(next);
    setPart(0);
    setShown({ tried: w.tried, wrong: w.wrong });
    stage.current?.poke();
  }, []);

  useEffect(() => {
    if (!canvas.current) return;
    const next = random(27);
    let told = 0;

    const attempt = (count: bigint, row: number, own: boolean) => {
      const w = world.current;
      const { per, letter } = UNITS[row];
      const answer = run(w.code, count, per);
      const wrong = !keeps(w.promised, count, per, answer);
      w.tried++;
      if (wrong && !w.wrong) w.wrong = `${count}${letter} gave ${answer} minutes`;
      return { x: placeOf(count), row, lane: next(), wrong, own };
    };

    const draw = ({ g, w, h, t, dt, calm }: Frame) => {
      const now = world.current;
      const small = w < 620;
      const left = small ? 14 : 96;
      const right = w - (small ? 14 : 24);
      const top = small ? 24 : 18;
      const band = (h - top - 34) / 3;
      const X = (place: number) => left + place * (right - left);

      if (now.mode !== 'idle') now.since += dt;
      if (now.mode === 'try') {
        // opentide's own test goes first, then as many as fit in 3 ms of this frame.
        const own = now.tried < TESTED.length;
        const until = performance.now() + 3;
        let kept = 0;
        do {
          const dot = own ? attempt(BigInt(TESTED[now.tried][0]), TESTED[now.tried][1], true) : attempt(anyCount(next), now.tried % 3, false);
          if (own || kept++ < 14) now.dots.push(dot);
        } while (calm ? now.tried < 100_000 : !own && performance.now() < until);
        if (now.dots.length > KEPT) now.dots.splice(TESTED.length, now.dots.length - KEPT);
        if (now.since - told > 0.12 || told > now.since || calm) {
          told = now.since;
          setShown({ tried: now.tried, wrong: now.wrong });
        }
      }

      const played = now.mode === 'prove' ? (calm ? PLAY : now.since) : 0;
      const fits = Math.max(0, Math.min(1, (played - PARTS[0]) / PARTS[1]));
      const past = Math.max(0, Math.min(1, (played - PARTS[0] - PARTS[1]) / PARTS[2]));
      const at = now.mode !== 'prove' ? 0 : played >= PLAY ? 4 : past > 0 ? 3 : fits > 0 ? 2 : 1;
      if (at !== now.part) {
        now.part = at;
        setPart(at);
      }
      const breaks = now.code === 'bug' && now.promised === 'exact';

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
            if (now.pointer) {
              const px = x - now.pointer.x;
              const py = y - now.pointer.y;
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
      g.globalAlpha = now.mode === 'try' ? 0.55 : 1;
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

      if (now.mode === 'try')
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
  }, []);

  // Once in view: try some inputs, then prove them all, unless the reader got there first.
  useEffect(() => {
    if (!root.current) return;
    let timer: ReturnType<typeof setTimeout>;
    const sight = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        sight.disconnect();
        if (touched.current) return;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        start(still ? 'prove' : 'try');
        if (!still) timer = setTimeout(() => !touched.current && start('prove'), 5200);
      },
      { threshold: 0.5 },
    );
    sight.observe(root.current);
    return () => {
      sight.disconnect();
      clearTimeout(timer);
    };
  }, [start]);

  const go = (next: Mode, change?: { code?: Code; promised?: Promised }) => {
    touched.current = true;
    start(next, change);
  };
  const again = mode === 'idle' ? 'prove' : mode;
  const breaks = code === 'bug' && promised === 'exact';
  const missed = code === 'bug' && promised === 'calm';

  return (
    <div className={`${s.fig} ${s.prove}`} ref={root}>
      <div className={s.proveTop}>
        <div className={s.source}>
          <div className={s.choose}>
            <span>The promise</span>
            <div className={s.pair} role="group" aria-label="The promise">
              <button type="button" aria-pressed={promised === 'exact'} onClick={() => go(again, { promised: 'exact' })}>
                the right answer
              </button>
              <button type="button" aria-pressed={promised === 'calm'} onClick={() => go(again, { promised: 'calm' })}>
                never crash
              </button>
            </div>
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
            <div className={s.pair} role="group" aria-label="The code">
              <button type="button" aria-pressed={code === 'today'} onClick={() => go(again, { code: 'today' })}>
                today
              </button>
              <button type="button" aria-pressed={code === 'bug'} onClick={() => go(again, { code: 'bug' })}>
                with the old bug
              </button>
            </div>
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
          <div className={s.go}>
            <button type="button" className={`${s.btn} ${mode === 'try' ? '' : s.quiet}`} aria-pressed={mode === 'try'} onClick={() => go('try')}>
              Try inputs
            </button>
            <button type="button" className={`${s.btn} ${mode === 'try' ? s.quiet : ''}`} aria-pressed={mode === 'prove'} onClick={() => go('prove')}>
              Prove it
            </button>
          </div>
          {mode === 'try' ? (
            <div className={s.steps}>
              <p className={s.big}>{shown.tried.toLocaleString('en')}</p>
              <p>
                tried on your computer, starting with 11 from opentide&rsquo;s own test. {shown.wrong ? <b className={s.no}>{shown.wrong}.</b> : 'No wrong answer so far.'}
              </p>
              <p>That is {share(shown.tried)}% of the inputs there are.</p>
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
          world.current.pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
        }}
        onPointerLeave={() => {
          world.current.pointer = null;
        }}
      />
      <pre className={s.wire}>
        <span className={s.m}>$ cargo xtask verify -p opentide-schema</span>
        {'\n'}
        {mode === 'prove' && part >= 4 ? <span className={breaks ? s.no : s.good}>{SAYS[breaks ? 'refused' : promised]}</span> : ' '}
      </pre>
    </div>
  );
}

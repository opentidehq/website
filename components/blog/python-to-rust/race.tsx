'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { RACES } from './data';
import { useCalm, useClock, useFirstSight } from './stage';
import styles from './python-to-rust.module.css';

const format = (value: number) => `${value.toFixed(2)} s`;

/** Both versions run the same command, in real time. Rust starts over each time it finishes. */
export function Race() {
  const root = useRef<HTMLDivElement>(null);
  const calm = useCalm();
  const [pick, setPick] = useState(0);
  const [run, setRun] = useState(0);
  // The seconds as of the last render, and to the frame. It renders only when a lap or a clock ends.
  const [time, setTime] = useState(0);
  const now = useRef(0);
  const python = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLElement>(null);
  const rust = useRef<HTMLSpanElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const race = RACES[pick];
  const done = (seconds: number) => calm || seconds >= race.python;
  const count = (seconds: number) => Math.floor((done(seconds) ? race.python : seconds) / race.rust + 1e-9);
  const over = done(time);
  const clock = over ? race.python : time;
  const laps = count(time);
  const share = (race.rust / race.python) * 100;
  const lapWidth = (i: number, seconds: number) => `calc(${(i < laps ? 1 : seconds / race.rust - laps) * share}% - 2px)`;

  /** What moves on every frame is written straight to the page. */
  const write = (seconds: number) => {
    const clock = over ? race.python : seconds;
    const put = (element: HTMLElement | null, text: string) => {
      const node = element?.firstChild;
      if (node && node.nodeValue !== text) node.nodeValue = text;
    };
    put(python.current, format(clock));
    put(rust.current, format(laps ? race.rust : clock));
    if (bar.current) bar.current.style.transform = `scaleX(${clock / race.python})`;
    const last = over ? null : (track.current?.lastElementChild as HTMLElement | null);
    if (last) last.style.width = lapWidth(laps, clock);
  };
  useLayoutEffect(() => write(now.current));

  useFirstSight(root, () => setRun((n) => n || 1), 0.5);

  useClock(root, calm ? 0 : run, race.python, [race.rust], (seconds) => {
    now.current = seconds;
    if (count(seconds) !== laps || done(seconds) !== over) setTime(seconds);
    else write(seconds);
  });

  const move = (seconds: number) => {
    now.current = seconds;
    setTime(seconds);
  };
  const again = (next: number) => {
    setPick(next);
    move(0);
    setRun((n) => n + 1);
  };

  return (
    <div ref={root} className={styles.panel}>
      <div className={styles.picks} role="group" aria-label="Command">
        {RACES.map((r, i) => (
          <button key={r.command} type="button" aria-pressed={i === pick} onClick={() => again(i)}>
            {r.name}
          </button>
        ))}
      </div>
      <p className={styles.command}>
        <span aria-hidden="true">$ </span>
        {race.command}
      </p>

      <div className={styles.lane}>
        <p>
          <b>Python</b>
          <span ref={python} className={styles.clock}>
            {format(clock)}
          </span>
        </p>
        <div className={styles.track}>
          <i ref={bar} className={styles.slow} style={{ transform: `scaleX(${clock / race.python})` }} />
        </div>
      </div>
      <div className={styles.lane}>
        <p>
          <b>Rust</b>
          <span ref={rust} className={styles.clock}>
            {format(laps ? race.rust : clock)}
          </span>
        </p>
        <div ref={track} className={styles.track}>
          {Array.from({ length: laps + (over ? 0 : 1) }, (_, i) => (
            <i
              key={i}
              className={styles.lap}
              data-first={i === 0 || undefined}
              style={{
                left: `${i * share}%`,
                width: lapWidth(i, clock),
              }}
            />
          ))}
        </div>
      </div>

      <div className={styles.foot}>
        <p aria-live="polite">
          {over
            ? `Python is done. Rust could have run it ${laps} times.`
            : laps
              ? 'Rust is done, and keeps going until Python is too.'
              : ' '}
        </p>
        {!calm && (
          <button type="button" className={styles.next} onClick={() => (over ? again(pick) : (setRun(0), move(race.python)))}>
            {over ? 'Run it again' : 'Skip to the end'}
          </button>
        )}
      </div>
    </div>
  );
}

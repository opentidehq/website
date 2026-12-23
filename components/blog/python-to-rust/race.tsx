'use client';

import { useEffect, useRef, useState } from 'react';
import { RACES } from './data';
import { useCalm, useFirstSight } from './stage';
import styles from './python-to-rust.module.css';

const seconds = (value: number, places = 2) => `${value.toFixed(places)} s`;

/** Both versions run the same command, in real time. Rust starts over each time it finishes. */
export function Race() {
  const root = useRef<HTMLDivElement>(null);
  const calm = useCalm();
  const [pick, setPick] = useState(0);
  const [run, setRun] = useState(0);
  const [time, setTime] = useState(0);
  const race = RACES[pick];
  const over = calm || time >= race.python;
  const clock = over ? race.python : time;
  const laps = Math.floor(clock / race.rust + 1e-9);
  const share = (race.rust / race.python) * 100;

  useFirstSight(root, () => setRun((n) => n || 1), 0.5);

  useEffect(() => {
    if (!run || calm) return;
    let frame = 0;
    let start = 0;
    const tick = (now: number) => {
      start ||= now;
      const spent = (now - start) / 1000;
      setTime(spent);
      if (spent < race.python) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [run, race, calm]);

  const again = (next: number) => {
    setPick(next);
    setTime(0);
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
          <span className={styles.clock}>{seconds(clock)}</span>
        </p>
        <div className={styles.track}>
          <i className={styles.slow} style={{ transform: `scaleX(${clock / race.python})` }} />
        </div>
      </div>
      <div className={styles.lane}>
        <p>
          <b>Rust</b>
          <span className={styles.clock}>{seconds(laps ? race.rust : clock)}</span>
        </p>
        <div className={styles.track}>
          {Array.from({ length: laps + (over ? 0 : 1) }, (_, i) => (
            <i
              key={i}
              className={styles.lap}
              data-first={i === 0 || undefined}
              style={{
                left: `${i * share}%`,
                width: `calc(${(i < laps ? 1 : clock / race.rust - laps) * share}% - 2px)`,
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
          <button type="button" className={styles.next} onClick={() => (over ? again(pick) : (setRun(0), setTime(race.python)))}>
            {over ? 'Run it again' : 'Skip to the end'}
          </button>
        )}
      </div>
    </div>
  );
}

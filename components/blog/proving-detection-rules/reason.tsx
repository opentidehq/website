'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Tint } from './parts';
import { attack, does, ENOUGH, MINUTES, should, type Counting } from './trace';
import { useSeen } from './use-seen';
import styles from './figures.module.css';

/**
 * How a query is proved without a log: both sides become conditions, the attack's start stays open, and
 * what is left is a question about one or two numbers. A log appears only at the end, made from them.
 */
const HOUR = 60;
const LATEST = HOUR - MINUTES;
const clock = (minutes: number) => `${10 + Math.floor(minutes / HOUR)}:${String(minutes % HOUR).padStart(2, '0')}`;
const at = (minutes: number) => `${(minutes / HOUR) * 100}%`;
const EDGES = [0, 10, 20, 30, 40, 50, 60];

export function Reason() {
  const [box, seen] = useSeen<HTMLDivElement>();
  const axis = useRef<HTMLDivElement>(null);
  const [how, setHow] = useState<Counting>('slots');
  const [start, setStart] = useState(25);
  const [a, setA] = useState(10);
  const [b, setB] = useState(10);
  const [own, setOwn] = useState(false);
  // The ten minutes cross the hour once, to show that they can be anywhere. The rest of the figure waits.
  const [sweep, setSweep] = useState<number | null>(null);

  useEffect(() => {
    if (seen !== 'moving' || own) return;
    let t = 2;
    const timer = setInterval(() => {
      t += 1;
      const done = t > LATEST + (LATEST - 25);
      setSweep(done ? null : t <= LATEST ? t : 2 * LATEST - t);
      if (done) clearInterval(timer);
    }, 90);
    return () => clearInterval(timer);
  }, [seen, own]);

  const shown = own ? start : (sweep ?? start);
  const move = (to: number) => {
    setOwn(true);
    setStart(Math.max(0, Math.min(LATEST, Math.round(to))));
  };
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    const r = axis.current!.getBoundingClientRect();
    move(((e.clientX - r.left) / r.width) * HOUR - MINUTES / 2);
  };
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
    if (!by) return;
    e.preventDefault();
    move(start + by);
  };

  // One count is enough when the query sees all ten minutes at once.
  const whole = (s: number) => how === 'back' || s % MINUTES === 0;
  const one = whole(start);
  const edge = Math.ceil(start / MINUTES) * MINUTES;
  const n = a + b;
  const events = attack(start, a, b);
  const must = should(events);
  const alert = does(how, events);
  const missed = must && !alert;
  const conditions: [string, string, boolean][] = one
    ? [
        [`n ≥ ${ENOUGH}`, 'it is an attack', n >= ENOUGH],
        [`n ≤ ${ENOUGH - 1}`, 'the query stays silent', n < ENOUGH],
      ]
    : [
        [`a + b ≥ ${ENOUGH}`, 'it is an attack', n >= ENOUGH],
        [`a ≤ ${ENOUGH - 1}`, `the slot before ${clock(edge)} stays silent`, a < ENOUGH],
        [`b ≤ ${ENOUGH - 1}`, `the slot after ${clock(edge)} stays silent`, b < ENOUGH],
      ];
  const slider = (name: string, value: number, set: (n: number) => void, max = 25) => (
    <label>
      <span>
        {name} = <b>{value}</b>
      </span>
      <input
        type="range"
        min={0}
        max={max}
        value={value}
        onChange={(e) => {
          setOwn(true);
          set(Number(e.target.value));
        }}
      />
    </label>
  );
  const cross = Math.ceil(shown / MINUTES) * MINUTES;
  const single = whole(shown);

  return (
    <div ref={box} className={`${styles.panel} ${styles.reason}`}>
      <div className={styles.tabs} role="group" aria-label="How the query counts">
        <button type="button" aria-pressed={how === 'slots'} onClick={() => setHow('slots')}>
          Counts in fixed ten-minute slots
        </button>
        <button type="button" aria-pressed={how === 'back'} onClick={() => setHow('back')}>
          Counts back from each failure
        </button>
      </div>
      <ol>
        <li>
          <div>
            <h4>Read both sides as conditions</h4>
            <p>opentide has the text of the query and the contract. It needs no log, and nothing is run.</p>
          </div>
          <dl className={styles.sides}>
            <div>
              <dt>The rule must alert when</dt>
              <dd>any ten minutes hold 20 failures</dd>
              <dd className={styles.line}>
                <Tint>{'within(10m)\ncount() >= 20'}</Tint>
              </dd>
            </div>
            <div>
              <dt>The query alerts when</dt>
              <dd>{how === 'slots' ? 'one slot holds 20 failures' : 'a failure comes ten minutes or less after the one 19 before it'}</dd>
              <dd className={styles.line}>
                <Tint>{how === 'slots' ? 'bin(Time, 10m)\ncount() >= 20' : 'Time - prev(Time, 19)\n  <= 10m'}</Tint>
              </dd>
            </div>
          </dl>
        </li>
        <li>
          <div>
            <h4>Leave the time open</h4>
            <p>
              {how === 'slots'
                ? 'An attack can start at any moment. Drag it: it never touches more than two slots. So the query sees two numbers, a failures before an edge and b after it.'
                : 'An attack can start at any moment. Drag it: the query has no slots, and looks back over the same ten minutes. So it sees one number, n failures.'}
            </p>
          </div>
          <div>
            <div
              ref={axis}
              className={styles.hour}
              data-back={how === 'back' || undefined}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                drag(e);
              }}
              onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && drag(e)}
            >
              {EDGES.map((t) => (
                <i key={t} style={{ left: at(t) }} />
              ))}
              <div
                className={styles.span}
                role="slider"
                tabIndex={0}
                aria-label="When the attack starts"
                aria-valuemin={0}
                aria-valuemax={LATEST}
                aria-valuenow={start}
                aria-valuetext={`${clock(start)} to ${clock(start + MINUTES)}`}
                onKeyDown={keys}
                style={{ left: at(shown), width: at(MINUTES) }}
              >
                {single ? (
                  <b>n</b>
                ) : (
                  <>
                    <b data-a style={{ width: `${((cross - shown) / MINUTES) * 100}%` }}>a</b>
                    <b>b</b>
                  </>
                )}
              </div>
            </div>
            <Clock />
            <p className={styles.where}>
              From {clock(shown)} to {clock(shown + MINUTES)}.{' '}
              {how === 'back' ? 'All of it is counted.' : single ? 'It fits one slot, so here the query is right.' : 'It crosses an edge.'}
            </p>
          </div>
        </li>
        <li>
          <div>
            <h4>Ask for numbers that break the rule</h4>
            <p>
              {one
                ? 'A missed attack would make both lines true. No number is at least 20 and at most 19. Try it.'
                : 'A missed attack makes all three lines true. That is a small sum, and opentide solves it. Change the numbers to find others.'}
            </p>
          </div>
          <div className={styles.solve}>
            <div className={styles.numbers}>
              {one
                ? slider('n', n, (v) => {
                    setA(Math.ceil(v / 2));
                    setB(Math.floor(v / 2));
                  }, 40)
                : [<div key="a">{slider('a', a, setA)}</div>, <div key="b">{slider('b', b, setB)}</div>]}
            </div>
            <ul>
              {conditions.map(([text, means, holds]) => (
                <li key={text} data-holds={holds || undefined}>
                  <b>{text}</b>
                  <span>{means}</span>
                  <em>{holds ? 'true' : 'false'}</em>
                </li>
              ))}
            </ul>
          </div>
        </li>
        <li data-c={how === 'back' ? 'sun' : missed ? 'foe' : undefined}>
          <div aria-live="polite">
            <h4>{how === 'back' ? 'Proved' : missed ? 'Refuted, with a log that shows it' : 'Not a counterexample'}</h4>
            <p>
              {how === 'back'
                ? 'The two lines contradict each other, wherever the attack is and however many failures it has. No log can break this query.'
                : missed
                  ? `Now opentide puts times back: ${a} failures before ${clock(edge)} and ${b} after it. This is the first log in the whole process, and you can replay it.`
                  : !must
                    ? `${n} failures are not an attack, so silence is right.`
                    : one
                      ? 'At this time the query is right. A test placed here passes. Move the attack in step 2 so that it crosses an edge.'
                      : 'One slot holds 20 on its own, so the query alerts.'}
            </p>
          </div>
          <div>
            <div className={styles.hour} data-log data-back={how === 'back' || undefined} role="img" aria-label={`${n} failures from ${clock(start)}. ${alert ? 'The query alerts.' : 'The query stays silent.'}`}>
              {EDGES.map((t) => (
                <i key={t} style={{ left: at(t) }} />
              ))}
              {events.map((e) => (
                <u key={e.n} style={{ left: at(e.t) }} />
              ))}
              {how === 'slots' &&
                EDGES.slice(0, -1).map((t) => {
                  const held = events.filter((e) => e.t >= t && e.t < t + MINUTES).length;
                  return (
                    <span key={t} data-full={held >= ENOUGH || undefined} style={{ left: at(t), width: at(MINUTES) }}>
                      {held}
                    </span>
                  );
                })}
            </div>
            <Clock />
            <dl className={styles.ends}>
              <div>
                <dt>Should it alert?</dt>
                <dd>{must ? 'Yes' : 'No'}</dd>
              </div>
              <div data-c={missed ? 'foe' : alert ? 'sun' : undefined}>
                <dt>Does it alert?</dt>
                <dd>{alert ? 'Yes' : 'No'}</dd>
              </div>
            </dl>
          </div>
        </li>
      </ol>
    </div>
  );
}

function Clock() {
  return (
    <div className={styles.clock} aria-hidden="true">
      {EDGES.map((t) => (
        <span key={t} style={{ left: at(t) }}>
          {clock(t)}
        </span>
      ))}
    </div>
  );
}

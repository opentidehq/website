'use client';

import { useEffect, useState } from 'react';
import { Tint } from './parts';
import { Player, Turns, useMoments, useStory } from './story';
import { attack, does, ENOUGH, MINUTES, should, type Counting } from './trace';
import styles from './figures.module.css';

/**
 * How a query is proved without a log: both sides become conditions, the attack's start stays open, and
 * what is left is a question about one or two numbers. A log appears only at the end, made from them.
 * The figure plays this for a query that is wrong, and then for the corrected one.
 */
const HOUR = 60;
const LATEST = HOUR - MINUTES;
const START = 25;
const EDGE = 30;
const EDGES = [0, 10, 20, 30, 40, 50, 60];
const clock = (minutes: number) => `${10 + Math.floor(minutes / HOUR)}:${String(minutes % HOUR).padStart(2, '0')}`;
const at = (minutes: number) => `${(minutes / HOUR) * 100}%`;

const STEPS = ['Read both sides as conditions', 'Leave the time open', 'Look for numbers that break the rule', 'The verdict'];
const BEATS: readonly { how: Counting; step: number; seconds: number }[] = [
  { how: 'slots', step: 0, seconds: 7 },
  { how: 'slots', step: 1, seconds: 10 },
  { how: 'slots', step: 2, seconds: 12 },
  { how: 'slots', step: 3, seconds: 7 },
  { how: 'back', step: 0, seconds: 7 },
  { how: 'back', step: 1, seconds: 9 },
  { how: 'back', step: 2, seconds: 10 },
  { how: 'back', step: 3, seconds: 8 },
];
/** The numbers that are tried in turn. The last ones break the first query, and nothing breaks the second. */
const TRIED: Record<Counting, readonly (readonly [number, readonly [number, number]])[]> = {
  slots: [
    [0, [6, 5]],
    [3, [20, 3]],
    [6, [10, 10]],
  ],
  back: [
    [0, [6, 5]],
    [2, [10, 9]],
    [4, [10, 10]],
    [6, [14, 12]],
  ],
};
const FOUND: [number, number] = [10, 10];

export function Reason() {
  const [box, story] = useStory<HTMLDivElement>(BEATS.length, 2);
  const { how, step } = BEATS[story.beat];
  const start = useSweep(story, step === 1);
  const tried = useMoments(story, step === 2 ? TRIED[how] : undefined) ?? FOUND;

  return (
    <div ref={box} className={`${styles.panel} ${styles.reason}`}>
      <Turns on={how === 'slots' ? 0 : 1} className={styles.which}>
        {[
          <p key="slots">
            <b>The query counts in fixed ten-minute slots.</b>
          </p>,
          <p key="back">
            <b>Corrected: the query counts back from each failure.</b>
          </p>,
        ]}
      </Turns>
      <ol className={styles.steps}>
        {STEPS.map((name, i) => (
          <li key={name} data-past={i < step || undefined} aria-current={i === step ? 'step' : undefined}>
            {name}
          </li>
        ))}
      </ol>
      <Turns on={story.beat}>
        {BEATS.map((b) => (
          <div key={b.how + b.step} className={styles.reasoned}>
            {b.step === 0 ? <Sides how={b.how} /> : b.step === 1 ? <Open how={b.how} start={start} /> : b.step === 2 ? <Numbers how={b.how} pair={b.how === how && step === 2 ? tried : FOUND} /> : <Verdict how={b.how} />}
          </div>
        ))}
      </Turns>
      <Player story={story} beats={BEATS.map((b) => [`${b.how === 'slots' ? 'Fixed slots' : 'Counting back'}: ${STEPS[b.step]}`, b.seconds] as const)} />
    </div>
  );
}

/** The ten minutes cross the hour and come back to where they cross an edge. */
function useSweep({ running, turn }: { running: boolean; turn: number }, on: boolean) {
  const [state, setState] = useState({ turn: -1, t: 0 });
  useEffect(() => {
    if (!on || !running) return;
    const timer = setInterval(() => setState((s) => ({ turn, t: s.turn === turn ? s.t + 1 : 1 })), 85);
    return () => clearInterval(timer);
  }, [on, running, turn]);
  const t = state.turn === turn ? state.t : on ? 0 : 2 * LATEST - START;
  return t <= LATEST ? t : Math.max(START, 2 * LATEST - t);
}

function Sides({ how }: { how: Counting }) {
  return (
    <>
      <p>opentide has the text of the query and the contract. It needs no log, and nothing is run.</p>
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
    </>
  );
}

function Open({ how, start }: { how: Counting; start: number }) {
  const edge = Math.ceil(start / MINUTES) * MINUTES;
  const whole = how === 'back' || start % MINUTES === 0;
  return (
    <>
      <p>
        {how === 'slots'
          ? 'An attack can start at any moment, but it never touches more than two slots. So the query sees two numbers: a failures before an edge, and b after it.'
          : 'An attack can start at any moment. This query has no slots, and looks back over the same ten minutes. So it sees one number: n failures.'}
      </p>
      <div>
        <div className={styles.hour} data-back={how === 'back' || undefined}>
          {EDGES.map((t) => (
            <i key={t} style={{ left: at(t) }} />
          ))}
          <div className={styles.span} style={{ left: at(start), width: at(MINUTES) }}>
            {whole ? (
              <b>n</b>
            ) : (
              <>
                <b data-a style={{ width: `${((edge - start) / MINUTES) * 100}%` }}>
                  a
                </b>
                <b>b</b>
              </>
            )}
          </div>
        </div>
        <Clock />
        <p className={styles.where}>
          From {clock(start)} to {clock(start + MINUTES)}. {how === 'back' ? 'All of it is counted.' : whole ? 'It fits one slot.' : 'It crosses an edge.'}
        </p>
      </div>
    </>
  );
}

function Numbers({ how, pair: [a, b] }: { how: Counting; pair: readonly [number, number] }) {
  const n = a + b;
  const conditions: [string, string, boolean][] =
    how === 'back'
      ? [
          [`n ≥ ${ENOUGH}`, 'it is an attack', n >= ENOUGH],
          [`n ≤ ${ENOUGH - 1}`, 'the query stays silent', n < ENOUGH],
        ]
      : [
          [`a + b ≥ ${ENOUGH}`, 'it is an attack', n >= ENOUGH],
          [`a ≤ ${ENOUGH - 1}`, `the slot before ${clock(EDGE)} stays silent`, a < ENOUGH],
          [`b ≤ ${ENOUGH - 1}`, `the slot after ${clock(EDGE)} stays silent`, b < ENOUGH],
        ];
  const all = conditions.every(([, , holds]) => holds);
  const shown = how === 'back' ? [['n', n] as const] : [['a', a] as const, ['b', b] as const];
  return (
    <>
      <p>
        {how === 'back'
          ? 'A missed attack would make both lines true. No number is at least 20 and at most 19, so there is nothing to find.'
          : 'A missed attack makes all three lines true. That is a small sum, and opentide solves it. The first two tries fail, and the third one fits.'}
      </p>
      <div className={styles.solve} data-found={all || undefined}>
        <p className={styles.numbers}>
          {shown.map(([name, value]) => (
            <span key={name}>
              {name} = <b key={value}>{value}</b>
            </span>
          ))}
        </p>
        <ul>
          {conditions.map(([formula, text, holds]) => (
            <li key={formula} data-holds={holds || undefined}>
              <b>{formula}</b>
              <span>{text}</span>
              <em>{holds ? 'true' : 'false'}</em>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function Verdict({ how }: { how: Counting }) {
  const events = attack(START, ...FOUND);
  const must = should(events);
  const alert = does(how, events);
  const slots = EDGES.slice(0, -1).map((t) => events.filter((e) => e.t >= t && e.t < t + MINUTES).length);
  return (
    <>
      <div data-c={must && !alert ? 'foe' : 'sun'}>
        <h4>{must && !alert ? 'Refuted, with a log that shows it' : 'Proved'}</h4>
        <p>
          {how === 'slots'
            ? `Now opentide puts times back: ${FOUND[0]} failures before ${clock(EDGE)} and ${FOUND[1]} after it. This is the first log in the whole process, and you can replay it.`
            : 'No numbers break the rule, so no log can. The log that broke the first query raises an alert now, and so does every other attack of this kind.'}
        </p>
      </div>
      <div>
        <div className={styles.hour} data-log data-back={how === 'back' || undefined}>
          {EDGES.map((t) => (
            <i key={t} style={{ left: at(t) }} />
          ))}
          {events.map((e, i) => (
            <u key={i} data-c={alert ? 'sun' : undefined} style={{ left: at(e.t), animationDelay: `${i * 45}ms` }} />
          ))}
          {how === 'slots' &&
            slots.map((count, i) => (
              <span key={i} style={{ left: at(i * MINUTES + MINUTES / 2) }}>
                {count}
              </span>
            ))}
        </div>
        <Clock />
        <dl className={styles.ends}>
          <div>
            <dt>Should it alert?</dt>
            <dd>{must ? 'Yes' : 'No'}</dd>
          </div>
          <div data-c={must === alert ? 'sun' : 'foe'}>
            <dt>Does it alert?</dt>
            <dd>{alert ? 'Yes' : 'No'}</dd>
          </div>
        </dl>
      </div>
    </>
  );
}

function Clock() {
  return (
    <p className={styles.clock} aria-hidden="true">
      {EDGES.map((t) => (
        <span key={t} style={{ left: at(t) }}>
          {clock(t)}
        </span>
      ))}
    </p>
  );
}

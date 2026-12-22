'use client';

import { useEffect, useMemo, useState } from 'react';
import { Code } from './code';
import { BURST, burstAlerts, counted, prove, TESTS, unfold, type BurstQuery, type SignIn } from './model';
import { QUERIES } from './queries';
import { useSeen } from './use-seen';
import styles from './figures.module.css';

/**
 * An agent working against the proof. Three versions of one query, each run on the same three tests
 * and on every folded case, all computed in the page by the small model in `model.ts`.
 */
const ROUNDS: { id: BurstQuery; name: string; does: string; marked: number[] }[] = [
  { id: 'bins', name: 'First try', does: 'Count failures in ten-minute slots.', marked: [2, 3] },
  { id: 'overlap', name: 'Second try', does: 'Add a second row of slots, five minutes off the first.', marked: [2, 4, 5] },
  { id: 'sliding', name: 'Third try', does: 'Compare each failure with the one 19 before it.', marked: [2, 3, 4, 5, 6] },
];
const TRACES: Record<BurstQuery, { name: string; trace: SignIn[] }[]> = {
  bins: [
    { name: 'The burst crosses the edge of a slot', trace: unfold([1, 9, 10], 240, 'none') },
    { name: 'One more failure after the sign-in', trace: unfold([0, 20, 0], 540, 'same') },
  ],
  overlap: [
    { name: 'The burst crosses an edge in both rows', trace: unfold([1, 10, 9], 240, 'none') },
    { name: 'One more failure after the sign-in', trace: unfold([0, 20, 0], 540, 'same') },
  ],
  sliding: [
    { name: 'The burst that crossed both edges', trace: unfold([1, 10, 9], 240, 'none') },
    { name: 'One more failure after the sign-in', trace: unfold([0, 20, 0], 540, 'same') },
  ],
};
/** The strip shows these minutes. */
const FROM = -1;
const TO = 21;
const count = (n: number) => n.toLocaleString('en');
const place = (seconds: number) => ((seconds / 60 - FROM) / (TO - FROM)) * 100;

export function Rounds() {
  const [box, seen] = useSeen<HTMLDivElement>();
  const [round, setRound] = useState(0);
  const [which, setWhich] = useState(0);
  const [own, setOwn] = useState(false);
  const playing = seen === 'moving' && !own && round < ROUNDS.length - 1;

  useEffect(() => {
    if (!playing) return;
    const next = setTimeout(() => {
      setRound(round + 1);
      setWhich(0);
    }, 6500);
    return () => clearTimeout(next);
  }, [playing, round]);

  const { id, does, marked } = ROUNDS[round];
  const verdict = useMemo(() => prove(id), [id]);
  const { trace } = TRACES[id][which];
  const rows = counted(id, trace);
  const alerts = burstAlerts(id, trace);
  const signIn = trace.find((e) => e.ok)!.t;
  const fails = verdict.missed.length > 0;

  return (
    <div ref={box} className={styles.rounds}>
      <ol className={styles.tries}>
        {ROUNDS.map((r, i) => (
          <li key={r.id}>
            <button
              type="button"
              aria-current={i === round ? 'step' : undefined}
              onClick={() => {
                setOwn(true);
                setRound(i);
                setWhich(0);
              }}
            >
              <b>{r.name}</b>
              <span>{r.does}</span>
              <i data-running={(playing && i === round) || undefined} />
            </button>
          </li>
        ))}
      </ol>
      <div className={styles.split}>
        <Code lines={QUERIES[id]} marked={marked} label={`${ROUNDS[round].name}: ${does}`} />
        <div className={styles.answers}>
          <section>
            <h4>The tests</h4>
            <ul>
              {TESTS.map((t) => (
                <li key={t.name} data-ok={burstAlerts(id, t.trace) === t.alert || undefined}>
                  <Tick ok={burstAlerts(id, t.trace) === t.alert} />
                  {t.name}: {t.alert ? 'alert' : 'no alert'}
                </li>
              ))}
            </ul>
          </section>
          <section data-c={fails ? 'foe' : 'sun'}>
            <h4>The proof</h4>
            <p className={styles.big} aria-live="polite">
              {fails ? 'Refuted' : 'Proved'}
            </p>
            <p>
              {fails
                ? `The query is silent on ${count(verdict.missed.length)} of the ${count(verdict.checked)} folded cases. Here are two of them.`
                : `None of the ${count(verdict.checked)} folded cases is missed, so no attack is. These are the two that broke the last try.`}
            </p>
          </section>
        </div>
      </div>
      <div className={styles.strip} data-alerts={alerts || undefined}>
        <div className={styles.tabs} role="group" aria-label="The trace shown">
          {TRACES[id].map((t, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={i === which}
              onClick={() => {
                setOwn(true);
                setWhich(i);
              }}
            >
              {t.name}
            </button>
          ))}
        </div>
        <div className={styles.line2} role="img" aria-label={`${BURST} failures and a sign-in. ${alerts ? 'The query alerts.' : 'The query stays silent.'}`}>
          <div className={styles.events}>
            {trace
              .filter((e) => !e.ok)
              .map((e, i) => (
                <i key={i} style={{ left: `${place(e.t)}%` }} />
              ))}
            <b style={{ left: `${place(signIn)}%` }}>
              <span>sign-in</span>
            </b>
          </div>
          {rows.map((bins, r) => (
            <div key={`${id}-${r}`} className={styles.bins}>
              {bins.map((bin) => {
                const enough = bin.failures >= BURST;
                const late = enough && bin.last > signIn;
                const from = Math.max(0, place(bin.from));
                return (
                  <span
                    key={bin.from}
                    data-c={enough && !late ? 'sun' : late ? 'foe' : undefined}
                    style={{ left: `${from}%`, width: `${Math.min(100, place(bin.to)) - from}%` }}
                  >
                    <b>{bin.failures}</b>
                    {late && <em>its last failure comes after the sign-in</em>}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
        <p>
          <strong>{alerts ? 'It alerts.' : 'No alert.'}</strong>{' '}
          {alerts
            ? 'The 20 failures are counted from the last one back, wherever they fall, and the sign-in follows.'
            : which === 0
              ? `Twenty failures in ten minutes, and no slot holds more than ${Math.max(...rows.flat().map((b) => b.failures))}.`
              : 'The query looks for a sign-in after the slot’s last failure. The attacker’s script tried once more after it got in.'}
        </p>
      </div>
    </div>
  );
}

function Tick({ ok }: { ok: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={ok ? 'Passes' : 'Fails'}>
      <path d={ok ? 'M3 8.5 6.5 12 13 4.5' : 'M4 4l8 8M12 4l-8 8'} />
    </svg>
  );
}

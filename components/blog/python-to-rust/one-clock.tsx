'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { MERGED_AFTER } from './data';
import { useCalm, useClock, useFirstSight } from './stage';
import styles from './python-to-rust.module.css';

/** 19 h 33 min, from the opening of #853 to its merge. */
const LENGTH = 1173;
const SECONDS = 14;

const PAIR = [
  {
    number: 853,
    when: '8 November',
    what: 'An empty crate and a design note',
    steps: [
      [0, 'Opened.'],
      [764, 'Two reviewers’ findings are fixed. One of them: the new CI job stopped halfway, and had checked almost nothing.'],
      [829, 'Three more reviewers and a sceptic have been through it. The note was wrong about how Python reads dates. Fixed.'],
      [1094, 'They check the fix, and the fix was wrong too. Fixed again.'],
      [1173, 'Merged.'],
    ],
    /** Every merge of the migration in those hours, itself included. */
    merged: [790, 790, 810, 1051, 1094, 1110, 1173],
  },
  {
    number: 1416,
    when: '16 November',
    what: 'The first stage of a new parser, for Exabeam queries',
    steps: [
      [0, 'Opened.'],
      [17, 'One reviewer found that a quote left open slows the editor to a crawl: 13.5 seconds for 160 KB. Fixed.'],
      [63, 'Checks are green. Merged.'],
    ],
    merged: MERGED_AFTER,
  },
] as const;

const clock = (minutes: number) => `${Math.floor(minutes / 60)} h ${String(Math.floor(minutes % 60)).padStart(2, '0')} min`;

/** The minutes at which something is marked, opened or said. */
const MARKS = [...new Set(PAIR.flatMap((pr) => [...pr.steps.map(([minute]) => minute), ...pr.merged, LENGTH]))].sort((a, b) => a - b);
const TURNS = MARKS.map((minute) => (minute / LENGTH) * SECONDS);
const passed = (minutes: number) => MARKS.findLastIndex((mark) => mark <= minutes);
const width = (minutes: number, end: number) => `${(Math.min(minutes, end) / LENGTH) * 100}%`;

export function OneClock() {
  const root = useRef<HTMLDivElement>(null);
  const calm = useCalm();
  const [run, setRun] = useState(0);
  // The minutes as of the last render, and to the frame. It renders only when a mark is passed.
  const [time, setTime] = useState(0);
  const at = useRef(0);
  const [held, setHeld] = useState(false);
  const now = calm && !held ? LENGTH : time;
  const big = useRef<HTMLParagraphElement>(null);
  const scrub = useRef<HTMLInputElement>(null);
  const bars = useRef<(HTMLElement | null)[]>([]);

  /** What moves on every frame is written straight to the page. */
  const write = (minutes: number) => {
    const shown = calm && !held ? LENGTH : minutes;
    const node = big.current?.firstChild;
    if (node && node.nodeValue !== clock(shown)) node.nodeValue = clock(shown);
    const input = scrub.current;
    if (input) {
      input.value = String(Math.round(shown));
      input.setAttribute('aria-valuetext', clock(shown));
    }
    PAIR.forEach((pr, i) => {
      const bar = bars.current[i];
      if (bar) bar.style.width = width(shown, pr.steps[pr.steps.length - 1][0]);
    });
  };
  useLayoutEffect(() => write(at.current));
  const move = (minutes: number) => {
    at.current = minutes;
    setTime(minutes);
  };

  useFirstSight(root, () => setRun((n) => n || 1), 0.4);

  useClock(root, held || calm ? 0 : run, SECONDS, TURNS, (seconds) => {
    const minutes = (seconds / SECONDS) * LENGTH;
    at.current = minutes;
    if (passed(minutes) !== passed(time)) setTime(minutes);
    else write(minutes);
  });

  return (
    <div ref={root} className={styles.panel}>
      <div className={styles.clockHead}>
        <p ref={big} className={styles.big}>
          {clock(now)}
        </p>
        {!calm && now >= LENGTH && (
          <button
            type="button"
            className={styles.next}
            onClick={() => {
              setHeld(false);
              move(0);
              setRun((n) => n + 1);
            }}
          >
            Play it again
          </button>
        )}
      </div>
      <input
        ref={scrub}
        type="range"
        className={styles.scrub}
        min={0}
        max={LENGTH}
        value={Math.round(now)}
        onChange={(event) => {
          setHeld(true);
          move(Number(event.target.value));
        }}
        aria-label="Time since each was opened"
        aria-valuetext={clock(now)}
      />
      <div className={styles.pair}>
        {PAIR.map((pr, n) => {
          const end = pr.steps[pr.steps.length - 1][0];
          const merged = pr.merged.filter((m) => m <= now).length;
          return (
            <section key={pr.number} className={styles.one}>
              <p className={styles.oneName}>
                <a className={styles.link} href={`https://github.com/opentidehq/opentide/pull/${pr.number}`}>
                  #{pr.number}
                </a>
                , {pr.when}
                <br />
                <strong>{pr.what}</strong>
              </p>
              <div className={styles.ruler} aria-hidden="true">
                <i
                  ref={(element) => {
                    bars.current[n] = element;
                  }}
                  style={{ width: width(now, end) }}
                />
                {pr.merged.map((m, i) => (
                  <b key={i} data-on={m <= now || undefined} style={{ left: `${(m / LENGTH) * 100}%` }} />
                ))}
              </div>
              <p className={styles.meanwhile}>
                <b>{merged}</b> merged in the same hours, across the project
              </p>
              <ol className={styles.log}>
                {pr.steps.map(([minute, text]) => (
                  <li key={minute} data-on={minute <= now || undefined}>
                    <span>{clock(minute)}</span>
                    {text}
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
    </div>
  );
}

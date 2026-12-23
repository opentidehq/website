'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Controls, type Player as Typist } from '../figure';
import styles from './figures.module.css';

/**
 * A figure that tells its story by itself, one beat after the other, while it is on the screen. The bar of
 * the player is also the clock: a beat ends when its bar is full. A reader who asked for less motion gets
 * the last beat, or the one the figure names, and nothing plays before they ask for it.
 */
export function useStory<T extends Element>(count: number, still = count - 1) {
  const [box, setBox] = useState<T | null>(null);
  /** `last` is the beat to stop at, if any, and `full` says that its bar is full. */
  const [now, setNow] = useState<{ beat: number; turn: number; last?: number; full?: boolean }>({ beat: 0, turn: 0 });
  const [visible, setVisible] = useState(false);
  const [calm, setCalm] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [held, setHeld] = useState(false);
  /** With less motion: the reader pressed play. */
  const [asked, setAsked] = useState(false);
  const { beat, turn, full } = now;

  useEffect(() => {
    if (!box) return;
    let first = true;
    const views = new IntersectionObserver(
      (entries) => {
        // Several changes can come at once, oldest first: the last one is how things are.
        const entry = entries[entries.length - 1];
        const room = entry.rootBounds?.height ?? innerHeight;
        const on = entry.intersectionRect.height > Math.min(entry.boundingClientRect.height * 0.6, room * 0.5);
        if (first && on) {
          first = false;
          if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setCalm(true);
            setNow({ beat: still, turn: 1 });
          }
        }
        setVisible(on);
      },
      { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] },
    );
    views.observe(box);
    return () => views.disconnect();
  }, [box, still]);

  /** Go to a beat, and play on from there. With `last`, stop at the end of that one. */
  const go = (to: number, last?: number) => {
    setNow({ beat: to, turn: turn + 1, last });
    setStopped(false);
    setHeld(false);
  };
  const next = () => setNow(beat === now.last || beat === count - 1 ? { ...now, full: true } : { beat: beat + 1, turn: turn + 1, last: now.last });
  const waiting = stopped || held || !!full || (calm && !asked);
  /** Playing on by itself, and not only to the end of a step that the reader went to. */
  const playing = !waiting && now.last !== beat;
  /** With less motion a beat stands at its end from the start. */
  const done = beat === count - 1 && (!!full || (calm && !playing));
  const toggle = () => {
    setAsked(true);
    if (playing) setStopped(true);
    else if (full || calm) go(done ? 0 : full ? beat + 1 : beat);
    else {
      setNow({ ...now, last: undefined });
      setHeld(false);
      setStopped(false);
    }
  };
  /** Goes to a step, plays it, and waits there. */
  const step = (to: number) => {
    if (to >= count) setNow({ ...now, full: true });
    else go(Math.max(0, to), Math.max(0, to));
  };
  const running = visible && !waiting && !calm;
  /** With less motion the bars stand still, so the player counts the seconds itself. */
  const ticking = visible && playing && calm;
  return [setBox, { beat, turn, count, calm, done, full, running, ticking, playing, held, go, step, next, toggle, hold: setHeld }] as const;
}
export type Told = ReturnType<typeof useStory>[1];

/** What the typed terminal needs to know of a story. */
export const typist = (story: Told): Typist => ({
  step: story.beat,
  steps: story.count,
  playing: story.playing,
  done: story.done,
  moves: story.running,
  calm: story.calm,
  visit: story.turn,
  toggle: story.toggle,
  next: () => story.step(story.beat + 1),
  previous: () => story.step(story.beat - 1),
  go: story.step,
  hold: () => story.hold(true),
});

/** The bars of the beats, and the controls that the figures of all posts share. `beats` has the name and the seconds of each. */
export function Player({ story, beats }: { story: Told; beats: readonly (readonly [string, number])[] }) {
  const { beat, turn, calm, full, running, ticking, next } = story;
  const wait = beats[beat][1];
  useEffect(() => {
    if (!ticking) return;
    const timer = setTimeout(next, wait * 1000);
    return () => clearTimeout(timer);
    // `next` is new on every render, and a beat has one `turn`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticking, turn, wait]);
  return (
    <div className={styles.player}>
      <ol>
        {beats.map(([name, seconds], i) => (
          <li key={i}>
            <button type="button" aria-label={name} aria-current={i === beat ? 'step' : undefined} onClick={() => story.step(i)}>
              <i data-past={i < beat || (i === beat && (full || calm)) || undefined}>
                {i === beat && !full && !calm && (
                  <b key={turn} style={{ animationDuration: `${seconds}s`, animationPlayState: running ? 'running' : 'paused' }} onAnimationEnd={next} />
                )}
              </i>
            </button>
          </li>
        ))}
      </ol>
      <Controls player={typist(story)} />
    </div>
  );
}

/** Things that take turns in one place, which is as large as the largest, so that the page below stays put. */
export function Turns({ on, children, className }: { on: number; children: ReactNode[]; className?: string }) {
  return (
    <div className={`${styles.turns} ${className ?? ''}`}>
      {children.map((child, i) => (
        <div key={i} data-on={i === on || undefined}>
          {child}
        </div>
      ))}
    </div>
  );
}

/** Runs through a few values inside one beat: `[seconds, value]`, and the last one stays. */
export function useMoments<V>(story: Told, moments: readonly (readonly [number, V])[] | undefined): V | undefined {
  const [at, setAt] = useState({ turn: -1, i: 0 });
  const i = at.turn === story.turn ? at.i : 0;
  const wait = moments?.[i + 1] && moments[i + 1][0] - moments[i][0];
  const { running, turn, calm } = story;
  useEffect(() => {
    if (!wait || !running) return;
    const timer = setTimeout(() => setAt({ turn, i: i + 1 }), wait * 1000);
    return () => clearTimeout(timer);
  }, [wait, running, turn, i]);
  if (!moments) return undefined;
  return moments[calm ? moments.length - 1 : i][1];
}

'use client';

import { useEffect, useState, type ReactNode } from 'react';
import styles from './figures.module.css';

/**
 * A figure that tells its story by itself, one beat after the other, while it is on the screen. The bar of
 * the player is also the clock: a beat ends when its bar is full. A reader who asked for less motion gets
 * the last beat, or the one the figure names, and can step through the others.
 */
export function useStory<T extends Element>(count: number, still = count - 1) {
  const [box, setBox] = useState<T | null>(null);
  /** `last` is the beat to stop at, if any, and `full` says that its bar is full. */
  const [now, setNow] = useState<{ beat: number; turn: number; last?: number; full?: boolean }>({ beat: 0, turn: 0 });
  const [visible, setVisible] = useState(false);
  const [calm, setCalm] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [held, setHeld] = useState(false);
  const { beat, turn, full } = now;
  const done = full && beat === count - 1;

  useEffect(() => {
    if (!box) return;
    let first = true;
    const views = new IntersectionObserver(
      ([entry]) => {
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
  const toggle = () => {
    if (full) go(done ? 0 : beat + 1);
    else {
      setHeld(false);
      setStopped(!stopped && !held);
    }
  };
  const running = visible && !calm && !stopped && !held && !full;
  return [setBox, { beat, turn, calm, done, full, running, waiting: stopped || held || full, go, next, toggle, hold: setHeld }] as const;
}
export type Told = ReturnType<typeof useStory>[1];

/** The bars of the beats, and the one button. `beats` has the name and the seconds of each. */
export function Player({ story, beats }: { story: Told; beats: readonly (readonly [string, number])[] }) {
  const { beat, turn, calm, done, full, running, waiting } = story;
  return (
    <div className={styles.player}>
      {!calm && (
        <button type="button" onClick={story.toggle}>
          {done ? 'Play again' : waiting ? 'Play' : 'Pause'}
        </button>
      )}
      <ol>
        {beats.map(([name, seconds], i) => (
          <li key={i}>
            <button type="button" aria-label={name} aria-current={i === beat ? 'step' : undefined} onClick={() => story.go(i)}>
              <i data-past={i < beat || (i === beat && (full || calm)) || undefined}>
                {i === beat && !full && !calm && (
                  <b key={turn} style={{ animationDuration: `${seconds}s`, animationPlayState: running ? 'running' : 'paused' }} onAnimationEnd={story.next} />
                )}
              </i>
            </button>
          </li>
        ))}
      </ol>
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

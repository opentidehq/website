'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { useCalm } from '../python-to-rust/stage';

/** A figure that plays by itself, from step to step, and that the reader can pause and step through. */
export interface Player {
  step: number;
  /** How many steps there are. */
  steps: number;
  /** Moving on by itself, whenever it is on screen: the button says Pause. */
  playing: boolean;
  /** The last step has been reached. */
  done: boolean;
  /** What moves within the step may move: false while the reader has paused it, or it is off screen. */
  moves: boolean;
  /** The reader asked for less motion: show each step as it ends. */
  calm: boolean;
  /** Changes each time the reader goes to a step or starts again: begin the step from its start. */
  visit: number;
  /** Play, pause, or play again from the start. */
  toggle(): void;
  next(): void;
  previous(): void;
  /** Goes to a step and stays there. What moves within it still moves. */
  go(step: number): void;
  /** Stays on this step, for a figure whose reader takes over. */
  hold(): void;
}

/**
 * Plays a figure once, while a good part of `root` is on screen.
 * `holds` is how long each step stays in milliseconds, but for the last, which stays for good:
 * a figure of five steps has four holds. Keep it outside the component.
 */
export function usePlayer(root: RefObject<Element | null>, holds: readonly number[], share = 0.4): Player {
  const calm = useCalm();
  const [at, setAt] = useState(0);
  const [visit, setVisit] = useState(0);
  const [mode, setMode] = useState<'play' | 'pause' | 'hold'>('play');
  const [seen, setSeen] = useState(false);
  const spent = useRef({ of: '', ms: 0 });
  const end = holds.length;
  // With less motion asked for, the figure stands at its end until the reader touches it.
  const step = calm && visit === 0 ? end : at;
  const done = step === end;
  const playing = mode === 'play' && !done;
  const of = `${visit}/${step}`;

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const watch = new IntersectionObserver(
      // Several changes can come at once, oldest first: the last one is how things are.
      (entries) => setSeen(entries[entries.length - 1].isIntersecting),
      { threshold: share },
    );
    watch.observe(element);
    return () => watch.disconnect();
  }, [root, share]);

  useEffect(() => {
    if (!playing || !seen) return;
    if (spent.current.of !== of) spent.current = { of, ms: 0 };
    const from = performance.now();
    const timer = setTimeout(() => setAt(step + 1), Math.max(0, holds[step] - spent.current.ms));
    return () => {
      clearTimeout(timer);
      // A pause keeps the time that the step has had.
      spent.current.ms += performance.now() - from;
    };
  }, [playing, seen, step, holds, of]);

  const go = (to: number) => {
    setAt(Math.max(0, Math.min(end, to)));
    setVisit(visit + 1);
    setMode('hold');
  };
  return {
    step,
    steps: end + 1,
    playing,
    done,
    moves: seen && mode !== 'pause',
    calm,
    visit,
    toggle() {
      if (done) {
        setAt(0);
        setVisit(visit + 1);
        setMode('play');
      } else setMode(mode === 'play' ? 'pause' : 'play');
    },
    next: () => go(step + 1),
    previous: () => go(step - 1),
    go,
    hold: () => setMode('hold'),
  };
}

const TICK = 40;

/**
 * Milliseconds since step `at` began, for what moves within it: 0 before the step, and Infinity
 * after it or with less motion asked for. It stops while the player is paused, and at `until`.
 */
export function useStepClock({ step, visit, moves, calm }: Player, at: number, until: number): number {
  const [clock, setClock] = useState({ visit, ms: 0 });
  // Once it has reached `until` there is nothing left to count.
  const running = moves && !calm && step === at && !(clock.visit === visit && clock.ms >= until);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(
      () =>
        setClock((now) => {
          if (now.visit !== visit) return { visit, ms: TICK };
          return now.ms < until ? { visit, ms: now.ms + TICK } : now;
        }),
      TICK,
    );
    return () => clearInterval(timer);
  }, [running, visit, until]);
  if (step < at) return 0;
  if (step > at || calm) return Infinity;
  return clock.visit === visit ? clock.ms : 0;
}

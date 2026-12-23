'use client';

import { useEffect, useState, type RefObject } from 'react';
import { useCalm } from '../python-to-rust/stage';
import styles from './post.module.css';

export interface Show {
  step: number;
  playing: boolean;
  /** The last step has been reached. */
  done: boolean;
  /** How many times the reader has started it again. */
  round: number;
  toggle(): void;
}

/**
 * Plays a figure from step to step by itself, once, while a good part of `root` is on screen.
 * `holds` is how long each step stays, but for the last.
 */
export function useShow(root: RefObject<HTMLDivElement | null>, holds: readonly number[]): Show {
  const calm = useCalm();
  const [at, setAt] = useState(0);
  const [round, setRound] = useState(0);
  const [paused, setPaused] = useState(false);
  const [seen, setSeen] = useState(false);
  const end = holds.length;
  // With less motion asked for, the figure stands at its end until the reader plays it.
  const step = calm && round === 0 ? end : at;
  const done = step === end;
  const playing = seen && !paused && !done;

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const watch = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.4 });
    watch.observe(element);
    return () => watch.disconnect();
  }, [root]);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setAt(step + 1), holds[step]);
    return () => clearTimeout(timer);
  }, [playing, step, holds]);

  const toggle = () => {
    if (done) {
      setAt(0);
      setRound(round + 1);
      setPaused(false);
    } else setPaused(!paused);
  };
  return { step, playing, done, round, toggle };
}

/** The one control of a figure. */
export function Control({ show }: { show: Show }) {
  return (
    <button type="button" className={styles.button} onClick={show.toggle}>
      {show.done ? 'Play again' : show.playing ? 'Pause' : 'Play'}
    </button>
  );
}

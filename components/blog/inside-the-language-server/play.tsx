'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { useCalm } from '../python-to-rust/stage';
import styles from './post.module.css';

export interface Play {
  /** Seconds into the figure, up to its length. */
  at: number;
  done: boolean;
  playing: boolean;
  toggle(): void;
}

/**
 * Plays a figure of `length` seconds by itself, once, while a good part of `root` is on screen.
 * The figure draws itself from `at` alone. With less motion asked for, it stands at its end.
 */
export function usePlay(root: RefObject<HTMLElement | null>, length: number): Play {
  const calm = useCalm();
  const [time, setTime] = useState(0);
  const [again, setAgain] = useState(false);
  const [paused, setPaused] = useState(false);
  const [seen, setSeen] = useState(false);
  const at = calm && !again ? length : time;
  const done = at >= length;
  const playing = seen && !paused && !done;

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const watch = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.35 });
    watch.observe(element);
    return () => watch.disconnect();
  }, [root]);

  useEffect(() => {
    if (!playing) return;
    let last = 0;
    let frame = requestAnimationFrame(function tick(now) {
      const step = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      setTime((t) => Math.min(length, t + step));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, length]);

  const toggle = () => {
    if (done) {
      setTime(0);
      setAgain(true);
      setPaused(false);
    } else setPaused(!paused);
  };
  return { at, done, playing, toggle };
}

/** The one control of a figure. */
export function Control({ play }: { play: Play }) {
  return (
    <button type="button" className={styles.button} onClick={play.toggle}>
      {play.done ? 'Play again' : play.playing ? 'Pause' : 'Play'}
    </button>
  );
}

export const clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n));

/** How far `at` is between two moments, from 0 to 1. */
export const between = (at: number, from: number, to: number) => clamp((at - from) / (to - from));

/** Draws on a canvas each time `draw` changes or the canvas gets a new size. */
export function useDrawing(canvas: RefObject<HTMLCanvasElement | null>, draw: (g: CanvasRenderingContext2D, width: number, height: number) => void) {
  const latest = useRef(draw);
  const paint = useRef(() => {});
  useEffect(() => {
    latest.current = draw;
    paint.current();
  });
  useEffect(() => {
    const element = canvas.current;
    const g = element?.getContext('2d');
    if (!element || !g) return;
    let width = 0;
    let height = 0;
    paint.current = () => {
      if (!width) return;
      g.clearRect(0, 0, width, height);
      latest.current(g, width, height);
    };
    const sizes = new ResizeObserver(() => {
      ({ width, height } = element.getBoundingClientRect());
      const ratio = Math.min(devicePixelRatio || 1, 2);
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      paint.current();
    });
    sizes.observe(element);
    return () => sizes.disconnect();
  }, [canvas]);
}

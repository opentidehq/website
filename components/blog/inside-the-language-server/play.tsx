'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Playable } from '../figure';
import { useCalm } from '../python-to-rust/stage';

export interface Play extends Playable {
  /** Seconds into the figure, up to its length. */
  at: number;
}

const NEAR = 0.02;

/**
 * Plays a figure by itself, once, while a good part of `root` is on screen. `ends` are the seconds
 * at which each of its steps has been shown, the last one being the length of the figure.
 * The figure draws itself from `at` alone. With less motion asked for, it stands at its end.
 */
export function usePlay(root: RefObject<HTMLElement | null>, ends: number[]): Play {
  const length = ends[ends.length - 1];
  const calm = useCalm();
  const [time, setTime] = useState(0);
  const [moved, setMoved] = useState(false);
  const [paused, setPaused] = useState(false);
  const [stop, setStop] = useState(length);
  const [seen, setSeen] = useState<'no' | 'partly' | 'well'>('no');
  const at = calm && !moved ? length : time;
  const done = at >= length;
  // Once the reader has used the controls, any part of the figure on screen will do.
  const playing = (moved ? seen !== 'no' : seen === 'well') && !paused && at < stop;

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const watch = new IntersectionObserver(
      (entries) => {
        const { isIntersecting, intersectionRatio, intersectionRect } = entries[entries.length - 1];
        // A figure taller than the screen never shows much of itself, but it can fill half the screen.
        const well = intersectionRatio >= 0.35 || intersectionRect.height >= innerHeight / 2;
        setSeen(!isIntersecting ? 'no' : well ? 'well' : 'partly');
      },
      { threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
    );
    watch.observe(element);
    return () => watch.disconnect();
  }, [root]);

  useEffect(() => {
    if (!playing) return;
    let last = 0;
    let frame = requestAnimationFrame(function tick(now) {
      const step = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      setTime((t) => Math.min(stop, t + step));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, stop]);

  const jump = (to: number) => {
    setTime(to);
    setMoved(true);
    setPaused(true);
  };
  return {
    at,
    done,
    playing,
    step: Math.max(0, ends.findIndex((end) => at <= end + NEAR)),
    steps: ends.length,
    toggle() {
      if (playing) return setPaused(true);
      if (done) setTime(0);
      setMoved(true);
      setStop(length);
      setPaused(false);
    },
    previous: () => jump(ends.findLast((end) => end < at - NEAR) ?? 0),
    /** Finishes the step that is playing, or plays the next one and stops there. */
    next() {
      const end = ends.find((e) => e > at + NEAR);
      if (end === undefined) return;
      if (playing || calm) return jump(end);
      setTime(at);
      setMoved(true);
      setStop(end);
      setPaused(false);
    },
  };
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
    let ratio = 0;
    // Every picture starts from an empty canvas at the screen's own scale, whatever the last one left behind.
    paint.current = () => {
      if (!width) return;
      const now = Math.min(devicePixelRatio || 1, 2);
      if (now !== ratio || element.width !== Math.round(width * ratio) || element.height !== Math.round(height * ratio)) {
        ratio = now;
        element.width = Math.round(width * ratio);
        element.height = Math.round(height * ratio);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, element.width, element.height);
      g.save();
      g.scale(ratio, ratio);
      latest.current(g, width, height);
      g.restore();
    };
    const sizes = new ResizeObserver(() => {
      ({ width, height } = element.getBoundingClientRect());
      paint.current();
    });
    sizes.observe(element);
    return () => sizes.disconnect();
  }, [canvas]);
}

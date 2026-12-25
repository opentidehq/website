'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { Playable } from '../figure';
import { useCalm } from '../python-to-rust/stage';

export interface Play extends Playable {
  /** Seconds into the figure, up to its length, as of the last render. */
  at: number;
  /** The same to the frame: what a canvas is drawn from. */
  now(): number;
  /** Calls `tick` after each frame in which the time moves. Returns what ends that. */
  listen(tick: () => void): () => void;
}

const NEAR = 0.02;

/**
 * Plays a figure by itself, once, while a good part of `root` is on screen. `ends` are the seconds
 * at which each of its steps has been shown, the last one being the length of the figure.
 * The figure draws itself from `at` alone. With less motion asked for, it stands at its end.
 * `shows` returns everything the figure renders from `at`: it renders again only when that changes,
 * not on every frame. A canvas follows the time itself (`useDrawing`).
 */
export function usePlay(root: RefObject<HTMLElement | null>, ends: number[], shows: (at: number) => unknown): Play {
  const length = ends[ends.length - 1];
  const calm = useCalm();
  const [time, setTime] = useState(0);
  const clock = useRef(0);
  const ticks = useRef(new Set<() => void>());
  const post = useRef(() => {});
  const [moved, setMoved] = useState(false);
  const [paused, setPaused] = useState(false);
  const [stop, setStop] = useState(length);
  const [seen, setSeen] = useState<'no' | 'partly' | 'well'>('no');
  const still = calm && !moved;
  const at = still ? length : time;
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

  const stepAt = (t: number) => Math.max(0, ends.findIndex((end) => t <= end + NEAR));
  const view = (t: number) => String([shows(t), stepAt(t), t >= stop, t >= length]);
  const latest = useRef({ view, shown: '' });
  useEffect(() => {
    latest.current = { view, shown: view(time) };
  });

  // Canvases are drawn from a task of their own, not inside the frame callback, where the browser
  // makes a large picture far more expensive.
  useEffect(() => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => ticks.current.forEach((call) => call());
    post.current = () => port2.postMessage(null);
    return () => port1.close();
  }, []);

  useEffect(() => {
    if (!playing) return;
    let last = 0;
    let frame = requestAnimationFrame(function tick(now) {
      const step = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      clock.current = Math.min(stop, clock.current + step);
      post.current();
      if (latest.current.view(clock.current) !== latest.current.shown) setTime(clock.current);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, stop]);

  const listen = useCallback((tick: () => void) => {
    const all = ticks.current;
    all.add(tick);
    return () => void all.delete(tick);
  }, []);

  const move = (to: number) => {
    clock.current = to;
    setTime(to);
    post.current();
  };
  const jump = (to: number) => {
    move(to);
    setMoved(true);
    setPaused(true);
  };
  /** Where the figure stands now, which the last render may be a few frames behind. */
  const here = () => (still ? length : clock.current);
  return {
    at,
    now: here,
    listen,
    done,
    playing,
    step: stepAt(at),
    steps: ends.length,
    toggle() {
      if (playing) return setPaused(true);
      if (done) move(0);
      setMoved(true);
      setStop(length);
      setPaused(false);
    },
    previous: () => {
      const from = here();
      jump(ends.findLast((end) => end < from - NEAR) ?? 0);
    },
    /** Finishes the step that is playing, or plays the next one and stops there. */
    next() {
      const from = here();
      const end = ends.find((e) => e > from + NEAR);
      if (end === undefined) return;
      if (playing || calm) return jump(end);
      move(from);
      setMoved(true);
      setStop(end);
      setPaused(false);
    },
  };
}

export { between, clamp } from './strokes';

/**
 * Draws a figure's canvas. `from` returns what the picture is drawn from at a moment: the canvas is
 * drawn again when that changes, or when it gets a new size, and not otherwise.
 * A picture that takes long can be made `away`, in a worker, so that the page scrolls freely meanwhile.
 * The worker gets `{ width, height, ratio, at }`, calls the same `draw` and answers with a bitmap. It has
 * one picture in hand at a time: the moments that pass meanwhile are skipped. A figure that stands still is
 * drawn here, so that it never shows an older moment, and so is every figure where there is no worker.
 */
export function useDrawing(
  canvas: RefObject<HTMLCanvasElement | null>,
  play: Play,
  draw: (g: CanvasRenderingContext2D, width: number, height: number, at: number) => void,
  from: (at: number, width: number, height: number) => unknown = (at) => at,
  away?: () => Worker,
) {
  const latest = useRef({ draw, from, away, now: play.now, playing: play.playing });
  const paint = useRef(() => {});
  useEffect(() => {
    latest.current = { draw, from, away, now: play.now, playing: play.playing };
    paint.current();
  });
  const { listen } = play;
  useEffect(() => listen(() => paint.current()), [listen]);
  useEffect(() => {
    const element = canvas.current;
    const g = element?.getContext('2d');
    if (!element || !g) return;
    let width = 0;
    let height = 0;
    let drawn = '';
    let worker: Worker | undefined;
    let busy = false;
    // whether the picture the worker has in hand is still wanted
    let wanted = false;
    // Every picture starts from an empty canvas at the screen's own scale, whatever the last one left behind.
    const clean = (across: number, down: number) => {
      if (element.width !== across || element.height !== down) [element.width, element.height] = [across, down];
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, across, down);
    };
    paint.current = () => {
      const { playing } = latest.current;
      if (!width || (busy && playing)) return;
      const ratio = Math.min(devicePixelRatio || 1, 2);
      const at = latest.current.now();
      const next = String([latest.current.from(at, width, height), ratio]);
      if (next === drawn && !wanted) return;
      drawn = next;
      wanted = !!worker && playing;
      if (wanted) {
        busy = true;
        worker!.postMessage({ width, height, ratio, at });
        return;
      }
      clean(Math.round(width * ratio), Math.round(height * ratio));
      g.save();
      g.scale(ratio, ratio);
      latest.current.draw(g, width, height, at);
      g.restore();
    };
    const free = () => {
      busy = wanted = false;
      paint.current();
    };
    if (latest.current.away && typeof OffscreenCanvas === 'function' && new OffscreenCanvas(1, 1).getContext('2d')) {
      worker = latest.current.away();
      worker.onmessage = ({ data }: MessageEvent<ImageBitmap>) => {
        if (wanted) {
          clean(data.width, data.height);
          g.drawImage(data, 0, 0);
        }
        data.close();
        free();
      };
      worker.onerror = () => {
        worker?.terminate();
        worker = undefined;
        drawn = '';
        free();
      };
    }
    const sizes = new ResizeObserver(() => {
      ({ width, height } = element.getBoundingClientRect());
      drawn = '';
      paint.current();
    });
    sizes.observe(element);
    return () => {
      sizes.disconnect();
      worker?.terminate();
      paint.current = () => {};
    };
  }, [canvas]);
}

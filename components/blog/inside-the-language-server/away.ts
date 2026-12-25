'use client';

import { useEffect, useRef, type RefObject } from 'react';
import type { Play } from './play';

/** One picture: the size of the canvas, the screen's scale and the moment. */
export interface Order {
  width: number;
  height: number;
  ratio: number;
  at: number;
}

/**
 * Draws a figure's heavy canvas in a worker, inside `sea`, so that the page scrolls freely while the
 * picture is made. The worker gets its canvas first and an `Order` for each picture, and answers each
 * one. It has one picture in hand at a time: moments that pass meanwhile are skipped, never queued.
 * Without a worker that can draw, `draw` makes the same picture here.
 */
export function useDrawingAway(
  sea: RefObject<HTMLElement | null>,
  play: Play,
  start: () => Worker,
  draw: (g: CanvasRenderingContext2D, width: number, height: number, at: number) => void,
) {
  const latest = useRef({ start, draw, now: play.now });
  const paint = useRef(() => {});
  useEffect(() => {
    latest.current = { start, draw, now: play.now };
    paint.current();
  });
  const { listen } = play;
  useEffect(() => listen(() => paint.current()), [listen]);
  useEffect(() => {
    const element = sea.current;
    if (!element) return;
    let canvas = element.appendChild(document.createElement('canvas'));
    let worker: Worker | null = null;
    let busy = false;
    let width = 0;
    let height = 0;
    let drawn = '';

    const here = ({ ratio, at }: Order) => {
      const g = canvas.getContext('2d');
      if (!g) return;
      const [across, down] = [Math.round(width * ratio), Math.round(height * ratio)];
      if (canvas.width !== across || canvas.height !== down) [canvas.width, canvas.height] = [across, down];
      g.clearRect(0, 0, across, down);
      g.save();
      g.scale(ratio, ratio);
      latest.current.draw(g, width, height, at);
      g.restore();
    };
    paint.current = () => {
      if (!width || busy) return;
      const order = { width, height, ratio: Math.min(devicePixelRatio || 1, 2), at: latest.current.now() };
      const next = Object.values(order).join();
      if (next === drawn) return;
      drawn = next;
      if (!worker) return here(order);
      busy = true;
      worker.postMessage(order);
    };
    /** A canvas that was given away can't be drawn on here: a new one takes its place. */
    const back = () => {
      worker?.terminate();
      worker = null;
      busy = false;
      drawn = '';
      const fresh = document.createElement('canvas');
      canvas.replaceWith(fresh);
      canvas = fresh;
      paint.current();
    };
    try {
      if (new OffscreenCanvas(1, 1).getContext('2d')) {
        worker = latest.current.start();
        worker.onerror = back;
        worker.onmessage = () => {
          busy = false;
          paint.current();
        };
        const away = canvas.transferControlToOffscreen();
        worker.postMessage(away, [away]);
      }
    } catch {
      back();
    }

    const sizes = new ResizeObserver(() => {
      ({ width, height } = element.getBoundingClientRect());
      paint.current();
    });
    sizes.observe(element);
    return () => {
      sizes.disconnect();
      paint.current = () => {};
      worker?.terminate();
      canvas.remove();
    };
  }, [sea]);
}

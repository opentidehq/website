'use client';

import { useEffect, useRef, useSyncExternalStore, type RefObject } from 'react';

export const BLUE = '#001489';
export const SUN = '#ffcc00';
export const SKY = '#aebcff';

const CALM = '(prefers-reduced-motion: reduce)';

function onCalm(change: () => void) {
  const query = matchMedia(CALM);
  query.addEventListener('change', change);
  return () => query.removeEventListener('change', change);
}

/** Whether the reader asked for less motion. */
export function useCalm() {
  return useSyncExternalStore(
    onCalm,
    () => matchMedia(CALM).matches,
    () => false,
  );
}

/** Calls `enter` once, the first time a good part of the element is on screen. */
export function useFirstSight(ref: RefObject<Element | null>, enter: () => void, share = 0.35) {
  const call = useRef(enter);
  useEffect(() => {
    call.current = enter;
  });
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        watch.disconnect();
        call.current();
      },
      { threshold: share },
    );
    watch.observe(element);
    return () => watch.disconnect();
  }, [ref, share]);
}

/**
 * A clock of `length` seconds that starts when `run` is set or changes, and stops at 0. While the
 * element is near the screen, `show` is called on every frame with the seconds gone. Away from it
 * nothing is drawn, but the clock goes on: it wakes only at `turns`, the seconds at which words
 * change, so that they are right for whoever reads them.
 */
export function useClock(ref: RefObject<Element | null>, run: number, length: number, turns: readonly number[], show: (seconds: number) => void) {
  const latest = useRef({ turns, show });
  useEffect(() => {
    latest.current = { turns, show };
  });
  useEffect(() => {
    const element = ref.current;
    if (!run || !element) return;
    let frame = 0;
    let timer = 0;
    let start = 0;
    let over = false;
    const tell = (now: number) => {
      start ||= now;
      const spent = Math.min(length, (now - start) / 1000);
      over = spent >= length;
      latest.current.show(spent);
      return spent;
    };
    const tick = (now: number) => {
      tell(now);
      if (!over) frame = requestAnimationFrame(tick);
    };
    const sleep = () => {
      if (over) return;
      start ||= performance.now();
      const spent = (performance.now() - start) / 1000;
      const turn = latest.current.turns.find((t) => t > spent) ?? length;
      // Turns that come close together are told together.
      timer = window.setTimeout(
        () => {
          tell(performance.now());
          sleep();
        },
        Math.max(250, (turn - spent) * 1000),
      );
    };
    const halt = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
    frame = requestAnimationFrame(tick);
    // A margin, so that the figure is up to date before it can be seen.
    const watch = new IntersectionObserver(
      (entries) => {
        halt();
        if (!entries[entries.length - 1].isIntersecting) sleep();
        else if (!over) frame = requestAnimationFrame(tick);
      },
      { rootMargin: '200px 0px' },
    );
    watch.observe(element);
    return () => {
      halt();
      watch.disconnect();
    };
  }, [ref, run, length]);
}

export interface Scene {
  /** The canvas has a new size, in CSS pixels. */
  resize?(width: number, height: number): void;
  /** Draws one frame. Returns true once nothing moves, so the loop can stop until `wake`. */
  frame(seconds: number, now: number): boolean | void;
}

export interface Stage {
  wake(): void;
}

/**
 * Runs a scene on a canvas: sharp on every screen, and only while it is visible.
 * `start` gives the scene and what cleans up after it.
 */
export function useStage(
  canvas: RefObject<HTMLCanvasElement | null>,
  start: (context: CanvasRenderingContext2D, stage: Stage) => Scene & { stop?(): void },
) {
  const make = useRef(start);
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context) return;
    let width = 0;
    let visible = false;
    let running = 0;
    let last = 0;

    const tick = (now: number) => {
      running = 0;
      if (!visible || document.hidden || !width) {
        last = 0;
        return;
      }
      const seconds = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      if (scene.frame(seconds, now / 1000)) last = 0;
      else running = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!running) running = requestAnimationFrame(tick);
    };
    const scene = make.current(context, { wake });

    const sizes = new ResizeObserver(() => {
      const box = element.getBoundingClientRect();
      const ratio = Math.min(devicePixelRatio || 1, 2);
      if (!box.width) return;
      width = box.width;
      element.width = Math.round(box.width * ratio);
      element.height = Math.round(box.height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      scene.resize?.(box.width, box.height);
      wake();
    });
    const sight = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) wake();
    });
    sizes.observe(element);
    sight.observe(element);
    document.addEventListener('visibilitychange', wake);
    return () => {
      cancelAnimationFrame(running);
      sizes.disconnect();
      sight.disconnect();
      document.removeEventListener('visibilitychange', wake);
      scene.stop?.();
    };
  }, [canvas]);
}

/**
 * One canvas that draws only while it is on screen. It follows its element's size and the
 * display's pixel ratio, and with reduced motion it draws single frames, when asked to.
 */
export interface Frame {
  g: CanvasRenderingContext2D;
  /** Size in CSS pixels. */
  w: number;
  h: number;
  /** Seconds since the stage started, and since the last frame (at most 1/20 s). */
  t: number;
  dt: number;
  /** The reader asked for less motion: draw the settled picture. */
  calm: boolean;
}

export interface Stage {
  /** Draw one frame now, if the stage is not already running. */
  poke(): void;
  dispose(): void;
}

export function startStage(canvas: HTMLCanvasElement, draw: (frame: Frame) => void, onResize?: (w: number, h: number) => void): Stage {
  const context = canvas.getContext('2d');
  if (!context) return { poke() {}, dispose() {} };
  const g: CanvasRenderingContext2D = context;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let w = 0;
  let h = 0;
  let t = 0;
  let last = 0;
  let seen = false;
  let request = 0;

  const paint = (dt: number) => {
    if (!w) return;
    g.clearRect(0, 0, w, h);
    draw({ g, w, h, t, dt, calm: reduced.matches });
  };
  const tick = (now: number) => {
    request = 0;
    if (!seen || document.hidden || reduced.matches) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    t += dt;
    paint(dt);
    request = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (reduced.matches) paint(0);
    else if (seen && !document.hidden && !request) {
      last = 0;
      request = requestAnimationFrame(tick);
    }
  };
  const resize = new ResizeObserver(() => {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    w = box.width;
    h = box.height;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    onResize?.(w, h);
    paint(0);
  });
  const sight = new IntersectionObserver((entries) => {
    seen = entries[entries.length - 1].isIntersecting;
    wake();
  });
  resize.observe(canvas);
  sight.observe(canvas);
  document.addEventListener('visibilitychange', wake);
  reduced.addEventListener('change', wake);

  return {
    poke: () => {
      if (!request) paint(0);
    },
    dispose() {
      resize.disconnect();
      sight.disconnect();
      document.removeEventListener('visibilitychange', wake);
      reduced.removeEventListener('change', wake);
      if (request) cancelAnimationFrame(request);
    },
  };
}

/** A repeatable random source (mulberry32): the same seed gives the same sequence. */
export function random(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const BLUE = '#001489';
export const SUN = '#ffcc00';
export const SKY = '#aebcff';
export const MIST = '#6f83de';
/** Red that reads on blue. */
export const BUG = '#ff6b5e';

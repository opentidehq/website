/**
 * What every canvas of this post needs: a size that follows its box, a loop that runs only while the
 * canvas is on the screen and something moves, and one still frame when the reader asked for less motion.
 */
export interface Scene {
  /** The box changed. The drawing context is already scaled to it. */
  resize?(width: number, height: number): void;
  /** Move on by `dt` seconds. True while something still moves. */
  step(dt: number): boolean;
  draw(g: CanvasRenderingContext2D, width: number, height: number): void;
}

export interface Stage {
  /** Something changed: draw, and keep going while it moves. */
  wake(): void;
  readonly calm: boolean;
  destroy(): void;
}

export function stage(canvas: HTMLCanvasElement, scene: Scene, onSeen?: () => void): Stage {
  const g = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height = 0;
  let seen = false;
  let handle = 0;
  let last = 0;

  const draw = () => {
    if (!g || !width) return;
    g.clearRect(0, 0, width, height);
    scene.draw(g, width, height);
  };
  const frame = (now: number) => {
    handle = 0;
    if (!seen || document.hidden) {
      last = 0;
      return;
    }
    const dt = last ? Math.min(0.04, (now - last) / 1000) : 1 / 60;
    last = now;
    const moving = scene.step(dt);
    draw();
    if (moving) handle = requestAnimationFrame(frame);
    else last = 0;
  };
  const wake = () => {
    if (calm.matches) {
      // Settle at once: many small steps, one drawing.
      for (let i = 0; i < 400 && scene.step(0.04); i++);
      draw();
    } else if (!handle && seen) {
      handle = requestAnimationFrame(frame);
    }
  };

  const sizes = new ResizeObserver(() => {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !g) return;
    const scale = Math.min(devicePixelRatio || 1, 2);
    width = box.width;
    height = box.height;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    scene.resize?.(width, height);
    draw();
    wake();
  });
  const views = new IntersectionObserver(
    (entries) => {
      // Several changes can come at once, oldest first: the last one is how things are.
      const entry = entries[entries.length - 1];
      const first = !seen && entry.isIntersecting;
      seen = entry.isIntersecting;
      if (first) onSeen?.();
      if (seen) wake();
    },
    { threshold: 0.3 },
  );
  sizes.observe(canvas);
  views.observe(canvas);
  document.addEventListener('visibilitychange', wake);
  calm.addEventListener('change', wake);

  return {
    wake,
    get calm() {
      return calm.matches;
    },
    destroy() {
      cancelAnimationFrame(handle);
      sizes.disconnect();
      views.disconnect();
      document.removeEventListener('visibilitychange', wake);
      calm.removeEventListener('change', wake);
    },
  };
}

export const COLORS = {
  blue: '#001489',
  sun: '#ffcc00',
  white: '#ffffff',
  /** Red as it reads on Reflex Blue. */
  foe: '#ff6b5e',
  red: '#e5352b',
  sky: '#aebcff',
  dim: '#5b70d6',
} as const;

export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const smooth = (v: number) => {
  const x = clamp(v);
  return x * x * (3 - 2 * x);
};
/** The same number for the same input, between 0 and 1. */
export const chance = (n: number) => {
  const v = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return v - Math.floor(v);
};
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

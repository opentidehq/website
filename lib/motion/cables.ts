/** A line from one point to another. `bow` pushes one that starts and ends in the same column out of it. */
export type Cable = { x0: number; y0: number; x1: number; y1: number; bow: number };

const SKY = 'rgba(174,188,255,.55)';
const SUN = '#ffcc00';

/**
 * Hairlines that draw themselves, then carry small particles along. `cables` is read again whenever
 * the canvas changes size. Returns the function that stops it.
 */
export function drawCables(canvas: HTMLCanvasElement, cables: () => Cable[]): () => void {
  const context = canvas.getContext('2d');
  if (!context) return () => {};
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lines: Cable[] = [];
  let frame = 0;
  let visible = true;
  const start = performance.now();

  const at = ({ x0, y0, x1, y1, bow }: Cable, t: number) => {
    const u = 1 - t;
    const [cx0, cx1] = bow ? [x0 + bow, x1 + bow] : [(x0 + x1) / 2, (x0 + x1) / 2];
    return [
      u * u * u * x0 + 3 * u * u * t * cx0 + 3 * u * t * t * cx1 + t * t * t * x1,
      u * u * u * y0 + 3 * u * u * t * y0 + 3 * u * t * t * y1 + t * t * t * y1,
    ] as const;
  };

  function draw(now: number) {
    if (!context) return;
    const seconds = still ? 9 : (now - start) / 1000;
    context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    context.lineWidth = 1;
    lines.forEach((line, index) => {
      const grown = Math.min(1, Math.max(0, (seconds - index * 0.03) / 0.5));
      const reach = 1 - (1 - grown) ** 3;
      if (reach === 0) return;
      context.strokeStyle = SKY;
      context.beginPath();
      context.moveTo(line.x0, line.y0);
      for (let step = 1; step <= 28; step++) context.lineTo(...at(line, (reach * step) / 28));
      context.stroke();
      context.fillStyle = SUN;
      const length = Math.hypot(line.x1 - line.x0, line.y1 - line.y0);
      const dots = Math.max(3, Math.round(length / 70));
      for (let dot = 0; dot < dots; dot++) {
        const t = (dot / dots + (still ? 0 : (seconds * 60) / Math.max(160, length)) + index * 0.37) % 1;
        if (t > reach) continue;
        const [x, y] = at(line, t);
        context.fillRect(x - 1.25, y - 1.25, 2.5, 2.5);
      }
    });
    if (!still && visible && lines.length > 0) frame = requestAnimationFrame(draw);
  }

  function fit() {
    const ratio = Math.min(2, devicePixelRatio);
    canvas.width = canvas.clientWidth * ratio;
    canvas.height = canvas.clientHeight * ratio;
    context?.setTransform(ratio, 0, 0, ratio, 0, 0);
    lines = cables();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  }

  const size = new ResizeObserver(fit);
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    cancelAnimationFrame(frame);
    if (visible) frame = requestAnimationFrame(draw);
  });
  size.observe(canvas);
  seen.observe(canvas);
  return () => {
    size.disconnect();
    seen.disconnect();
    cancelAnimationFrame(frame);
  };
}

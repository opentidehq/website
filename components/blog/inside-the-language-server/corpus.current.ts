import { SKY, SUN } from '../python-to-rust/colours';
import { between, clamp, ease, mix, part, RED } from './strokes';

/** The queries of four public repositories on 25 December 2026, and the rules with a mistake that was confirmed by hand. */
export const VENDORS = [
  { name: 'Microsoft', count: 5303, wrong: 6 },
  { name: 'Splunk', count: 2261, wrong: 0 },
  { name: 'Elastic', count: 2419, wrong: 24 },
  { name: 'Google', count: 953, wrong: 0 },
];
export const TOTAL = VENDORS.reduce((sum, { count }) => sum + count, 0);
export const WRONG = VENDORS.reduce((sum, { wrong }) => sum + wrong, 0);
/** How long `opentide validate query` took for all of them: the sweep runs in real time. */
export const TOOK = 2.6;
export const ENDS = [0.8 + TOOK + 0.8, 7.6];

/** Which of the strokes are caught: spread over each vendor's part. */
export const CAUGHT: number[] = [];
export const STARTS: number[] = [];
VENDORS.reduce((start, { count, wrong }) => {
  STARTS.push(start);
  for (let n = 0; n < wrong; n++) CAUGHT.push(start + Math.floor(((n + 0.2 + part(n, 9) * 0.6) / wrong) * count));
  return start + count;
}, 0);

/** The whole picture at a moment. A worker draws it, and the page itself where a worker can't. */
export function drawCurrent(g: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, width: number, height: number, at: number) {
  const swept = clamp(at - 0.8, 0, TOOK) / TOOK;
  // Column by column, so that the four vendors lie side by side along the current.
  const rows = Math.max(12, Math.round(Math.sqrt((TOTAL * height) / width) * 0.86));
  const columns = Math.ceil(TOTAL / rows);
  const [dx, dy] = [width / columns, height / rows];
  const long = Math.max(3, dx * 0.95);
  const drift = at * 0.5;
  const spot = (i: number) => {
    const x = (Math.floor(i / rows) + 0.5 + (part(i, 1) - 0.5) * 0.9) * dx;
    const v = (i % rows) / rows;
    const swell = Math.sin(x * 0.011 + v * 2.6 - drift) * 0.6 + Math.sin(x * 0.023 - v * 4 - drift * 1.4) * 0.4;
    return { x, y: height * 0.08 + ((i % rows) + 0.5) * dy * 0.84 + swell * height * 0.07, lean: (Math.cos(x * 0.011 + v * 2.6 - drift) * 0.6 * 0.011 + Math.cos(x * 0.023 - v * 4 - drift * 1.4) * 0.4 * 0.023) * height * 0.07 };
  };
  g.lineCap = 'round';
  g.lineWidth = Math.max(1, Math.min(1.7, dy * 0.4));
  const edge = swept * columns * dx;
  const strokes = [new Path2D(), new Path2D(), new Path2D()];
  let vendor = 0;
  for (let i = 0; i < TOTAL; i++) {
    if (i >= (STARTS[vendor + 1] ?? TOTAL)) vendor++;
    const { x, y, lean } = spot(i);
    const path = strokes[x > edge ? 0 : 1 + (vendor % 2)];
    path.moveTo(x - long / 2, y - (lean * long) / 2);
    path.lineTo(x + long / 2, y + (lean * long) / 2);
  }
  const out = ease(between(at, ENDS[0], ENDS[0] + 1.2));
  ['rgba(174,188,255,.28)', SKY, '#7f96f5'].forEach((colour, n) => {
    g.globalAlpha = n ? mix(1, 0.6, out) : 1;
    g.strokeStyle = colour;
    g.stroke(strokes[n]);
  });
  g.globalAlpha = 1;
  // A mistake is a stroke that turns: red when it is met, yellow once it is caught.
  CAUGHT.forEach((i, n) => {
    const { x, y } = spot(i);
    if (x > edge) return;
    const k = ease(between(at, ENDS[0] + n * 0.05, ENDS[0] + n * 0.05 + 0.5));
    const r = mix(4, width < 560 ? 5.5 : 8, k);
    g.fillStyle = '#001489';
    g.beginPath();
    g.arc(x, y, r + 3, 0, 7);
    g.fill();
    g.strokeStyle = k ? SUN : RED;
    g.lineWidth = mix(3, 3.5, k);
    g.beginPath();
    g.arc(x, y, r, at * 5 + n, at * 5 + n + mix(3.4, 2 * Math.PI, k));
    g.stroke();
  });
}

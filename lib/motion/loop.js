import { scope } from './scope';

/* Where people stand. The loop is a current that runs round through six steps, and every stroke in it is a
   change on its way to a running rule. A person in the loop stands in the water: they let a handful
   through, then are away for a while, and the current backs up behind them. The three ways to work are the
   same water with a person between every two steps, with one at the merge, and with none, where the person
   has gone up above the loop and only the exceptions come to them. What gets round is added up in the
   middle. It is a picture of an idea, so it has no scale and no numbers. */
const BLUE = '#001489';
const TRACK = '#0a24ac';
const SKY = '#aebcff';
const WHITE = '#ffffff';
const SUN = '#ffcc00';
const STEPS = ['Read', 'Write', 'Check', 'Merge', 'Deploy', 'Watch'];
/** Who does each step, in each way of working. */
const WHO = [
  ['', '', '', '', '', ''],
  ['agent', 'agent', 'CI', 'you', 'pipeline', 'nightly'],
  ['agent', 'agent', 'CI', 'your limits', 'pipeline', 'nightly'],
];
const MERGE = 2;
const DEPLOY = 4;
/** Seconds each way plays before the next one starts by itself. */
const PLAY = [9, 9];
/** How fast the water runs in each way, in loops a second. */
const PACE = [0.09, 0.12, 0.24];
/** How many changes get round for one more mark in the middle. */
const MARK = { wide: 19, small: 14 };
const TAU = Math.PI * 2;
const mix = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
const clamp = (k) => Math.max(0, Math.min(1, k));
/** The same scatter on every visit. */
const chance = (n) => {
  const v = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return v - Math.floor(v);
};

export function mountLoop(root) {
  const { signal, watch, onFrame, stop } = scope();
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const can = root.querySelector('canvas');
  const g = can.getContext('2d');
  const tabs = [...root.querySelectorAll('[data-loop-m]')];
  const names = tabs.map((tab) => tab.querySelector('b').textContent);
  const font = getComputedStyle(can).fontFamily;

  let W = 0;
  let H = 0;
  let small = false;
  /** The middle of the current: a rectangle with round corners. */
  let ring = { x: 0, y: 0, w: 1, h: 1, r: 1 };
  let round = 1;
  let band = 0;
  let disc = 0;
  let gap = 0;
  /** The room between two changes when nobody is in their way. */
  let ideal = 0;
  let speed = 0;
  let stops = [];
  let lanes = [];
  let born = 0;
  let mode = 0;
  let clock = 0;
  let time = 0;
  let auto = true;
  let seen = false;
  let live = false;
  let last = 0;
  let passed = 0;
  /** The person: 0 in the loop at the merge, 1 above it. */
  let above = 0;
  /** How wide the words beside them are. */
  let said = 0;
  const gates = STEPS.slice(1).map((_, i) => ({ i, at: 0, here: 1, aside: 0, open: false, left: 0.5 + i * 0.45, owed: 0 }));

  const has = (i) => mode === 0 || (mode === 1 && i === MERGE);

  /** The point `s` along the loop, clockwise from the start of its top side, and the way out of the loop there. */
  function point(s) {
    const { x, y, w, h, r } = ring;
    const long = w - 2 * r;
    const side = h - 2 * r;
    const arc = (Math.PI / 2) * r;
    let d = ((s % round) + round) % round;
    if (d < long) return [x + r + d, y, 0, -1];
    d -= long;
    if (d < arc) return corner(x + w - r, y + r, r, d / r - Math.PI / 2);
    d -= arc;
    if (d < side) return [x + w, y + r + d, 1, 0];
    d -= side;
    if (d < arc) return corner(x + w - r, y + h - r, r, d / r);
    d -= arc;
    if (d < long) return [x + w - r - d, y + h, 0, 1];
    d -= long;
    if (d < arc) return corner(x + r, y + h - r, r, d / r + Math.PI / 2);
    d -= arc;
    if (d < side) return [x, y + h - r - d, -1, 0];
    return corner(x + r, y + r, r, (d - side) / r + Math.PI);
  }
  const corner = (x, y, r, a) => [x + Math.cos(a) * r, y + Math.sin(a) * r, Math.cos(a), Math.sin(a)];

  function size() {
    const box = can.getBoundingClientRect();
    if (!box.width || (box.width === W && box.height === H)) return;
    const k = Math.min(devicePixelRatio || 1, 2);
    const from = round;
    W = box.width;
    H = box.height;
    can.width = Math.round(W * k);
    can.height = Math.round(H * k);
    g.setTransform(k, 0, 0, k, 0, 0);
    small = W < 600;
    band = small ? 38 : 62;
    disc = small ? 19 : 27;
    gap = small ? 6 : 9;
    const top = small ? 74 : 100;
    const half = band / 2 + 4;
    ring = { x: half, y: top + half, w: W - 2 * half, h: H - top - (small ? 23 : 34) - 2 * half, r: 0 };
    ring.r = small ? 92 : ring.h / 2;
    const { w, h, r } = ring;
    const long = w - 2 * r;
    const side = h - 2 * r;
    const arc = (Math.PI / 2) * r;
    round = 2 * (long + side) + 4 * arc;
    const under = long + 2 * arc + side;
    // three steps over and three under where the loop is wide, and one on each side where it is tall
    stops = small
      ? [arc * -0.1, long + arc * 0.1, long + arc + side * 0.14, under - arc * 0.1, under + long + arc * 0.1, under + long + arc + side * 0.86]
      : [long * 0.1, long * 0.5, long * 0.9, under + long * 0.1, under + long * 0.5, under + long * 0.9];
    gates.forEach((gate) => (gate.at = (stops[gate.i] + stops[gate.i + 1]) / 2));
    if (small) gates[1].at = long + arc * 0.62;
    const count = small ? 7 : 11;
    if (lanes.length !== count) {
      const each = small ? 44 : 70;
      ideal = 1 / each;
      lanes = Array.from({ length: count }, (_, at) =>
        Array.from({ length: each }, (_v, n) => ({
          s: ((each - n - chance(at * 41 + n) * 0.8) / each) * round,
          v: 0,
          odd: chance(at * 17 + n * 3.1) < (small ? 0.02 : 0.009),
          up: null,
        })),
      );
      speed = PACE[mode] * round;
      settle(12);
    } else for (const lane of lanes) for (const p of lane) p.s *= round / from;
  }

  /** A change's step by what is ahead of it: the next one in its lane, and a person who has not let it through. */
  function flow(dt) {
    speed += (PACE[mode] * round - speed) * (1 - Math.exp(-dt * 2.5));
    for (const gate of gates) {
      gate.here += ((has(gate.i) ? 1 : 0) - gate.here) * (1 - Math.exp(-dt * 5));
      gate.aside += ((gate.open ? 1 : 0) - gate.aside) * (1 - Math.exp(-dt * 11));
      gate.left -= dt;
      if (gate.left > 0) continue;
      gate.open = !gate.open;
      const luck = chance(++born);
      // with one place to be instead of five, the person is there far more often
      const away = mode === 1 ? 0.75 : 1.7;
      gate.left = gate.open ? (mode === 1 ? 0.9 : 0.55) : away * (0.8 + luck * 0.6);
      gate.owed = gate.open ? Math.round(lanes.length * (mode === 1 ? 4.5 : 2.2) * (0.8 + luck * 0.4)) : 0;
    }
    lanes.forEach((lane, at) => {
      const pace = speed * (0.94 + chance(at * 3.3) * 0.12);
      lane.forEach((p, n) => {
        let limit = n ? lane[n - 1].s - gap : lane.at(-1).s + round - gap;
        // more room ahead, a little faster: a crowd spreads out again once nobody holds it up
        let to = p.s + pace * (0.62 + 0.38 * Math.min(2.4, (limit - p.s) / (ideal * round))) * dt;
        for (const gate of gates) {
          if (!has(gate.i)) continue;
          const edge = gate.at - disc * 0.5;
          const next = edge + Math.ceil((p.s - edge) / round) * round;
          if (to < next) continue;
          if (gate.open && gate.owed > 0 && limit > next) gate.owed--;
          else limit = Math.min(limit, next);
        }
        const was = p.s;
        to = Math.max(was, Math.min(to, limit));
        p.v += ((to - was) / dt - p.v) * Math.min(1, dt * 12);
        p.s = to;
        const crossed = (s) => Math.floor((to - s) / round) > Math.floor((was - s) / round);
        if (crossed(stops[DEPLOY])) passed++;
        const leave = small ? gates[1].at : stops[2];
        if (mode === 2 && above > 0.9 && p.odd && !p.up && crossed(leave)) p.up = { from: leave, k: 0, back: false, turn: Math.PI / 2 + (++born % 6) * 0.42 };
        if (!p.up) return;
        if (mode !== 2 || (p.up.k === 1 && crossed(stops[0]))) p.up.back = true;
        p.up.k = clamp(p.up.k + (p.up.back ? -dt : dt) / UP);
        if (p.up.back && !p.up.k) p.up = null;
      });
    });
    above += ((mode === 2 ? 1 : 0) - above) * (1 - Math.exp(-dt * 3.4));
  }

  /** Seconds an exception takes to go up to the person. It joins the current again when its place in it is back at the start. */
  const UP = 0.8;

  /** Where the person is above the loop. */
  const seat = () => [Math.max(disc + 12, W / 2 - said / 2 - 7), disc + 12];

  function person(x, y, k) {
    if (k < 0.01) return;
    g.globalAlpha = clamp(k * 1.4);
    g.fillStyle = WHITE;
    g.beginPath();
    g.arc(x, y, disc * (0.6 + 0.4 * k), 0, TAU);
    g.fill();
    g.fillStyle = BLUE;
    g.font = `660 ${small ? 14 : 18}px ${font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('You', x, y + 1);
    g.globalAlpha = 1;
  }

  function track() {
    const { x, y, w, h, r } = ring;
    g.lineWidth = band + 8;
    g.strokeStyle = TRACK;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.stroke();
  }

  function current() {
    const thick = small ? 2.3 : 3;
    const wide = (band - 6) / (lanes.length - 1);
    const moving = new Path2D();
    const waiting = new Path2D();
    const odd = [];
    lanes.forEach((lane, at) => {
      const off = (at - (lanes.length - 1) / 2) * wide;
      for (const p of lane) {
        const sway = (s) => off + Math.sin((s / round) * TAU * 7 - time * 1.3 + at * 0.2) * wide * 0.3;
        const place = (s) => {
          const [x, y, nx, ny] = point(s);
          const o = sway(s);
          return [x + nx * o, y + ny * o];
        };
        if (p.up) {
          odd.push([p.up, place(p.up.back ? p.s : p.up.from)]);
          continue;
        }
        const long = Math.min(small ? 13 : 24, 0.1 + p.v * (small ? 0.05 : 0.055));
        const path = p.v < 24 ? waiting : moving;
        path.moveTo(...place(p.s - long));
        if (long > 9) path.lineTo(...place(p.s - long / 2));
        path.lineTo(...place(p.s));
      }
    });
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = thick;
    g.strokeStyle = SKY;
    g.globalAlpha = 0.86;
    g.stroke(moving);
    g.globalAlpha = 1;
    g.lineWidth = thick * 1.25;
    g.strokeStyle = WHITE;
    g.stroke(waiting);
    return odd;
  }

  /** The names of the steps, inside the loop, with who does each. */
  function steps() {
    const size = small ? 15 : 19;
    STEPS.forEach((name, i) => {
      const [x, y, nx, ny] = point(stops[i]);
      const far = band / 2 + (small ? 9 : 14);
      const side = Math.abs(nx) > 0.75;
      const who = WHO[mode][i];
      const lines = who ? 2 : 1;
      const line = size * 1.22;
      g.textAlign = side ? (nx > 0 ? 'right' : 'left') : 'center';
      g.textBaseline = 'top';
      let tx = x - nx * far;
      const ty = side ? y - (line * lines) / 2 : ny < 0 ? y + far : y - far - line * lines;
      if (small && !side) tx = x + (x < W / 2 ? 14 : -14);
      g.fillStyle = WHITE;
      g.font = `620 ${size}px ${font}`;
      g.fillText(name, tx, ty);
      if (!who) return;
      g.fillStyle = who.startsWith('you') ? WHITE : SKY;
      g.font = `460 ${small ? 14 : 16}px ${font}`;
      g.fillText(who, tx, ty + line);
    });
  }

  /** What the loop comes to: the way of working, and a mark for the rules that got round. */
  function middle() {
    const { x, y, w, h } = ring;
    const cx = x + w / 2;
    const cy = y + h / 2 + (small ? 26 : -7);
    const size = small ? 25 : Math.min(44, w * 0.04);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = WHITE;
    g.font = `640 ${size}px ${font}`;
    g.fillText(names[mode], cx, cy - (small ? 14 : 6));
    const pitch = small ? 6 : 8;
    const most = small ? 28 : Math.min(56, Math.floor((w - 2 * band - 120) / pitch));
    const count = Math.min(most, Math.floor(passed / (small ? MARK.small : MARK.wide)));
    const left = cx - ((most - 1) * pitch) / 2;
    const tall = small ? 13 : 17;
    const from = cy + (small ? 2 : 14);
    for (const [upto, colour, alpha] of [[most, SKY, 0.28], [count, WHITE, 1]]) {
      g.globalAlpha = alpha;
      g.fillStyle = colour;
      for (let n = 0; n < upto; n++) g.fillRect(left + n * pitch - 1.5, from, 3, tall);
    }
    g.globalAlpha = 1;
    g.fillStyle = SKY;
    g.font = `500 ${small ? 14 : 16}px ${font}`;
    g.fillText('Rules running', cx, from + tall + (small ? 21 : 26));
  }

  function draw() {
    if (!lanes.length) return;
    g.clearRect(0, 0, W, H);
    track();
    const odd = current();
    steps();
    middle();
    for (const gate of gates) {
      const [x, y, nx, ny] = point(gate.at);
      // the person at the merge does not leave: that one goes up above the loop
      const mine = gate.i === MERGE;
      const out = gate.aside * gate.here * (band / 2 + disc * 0.35) * (Math.abs(nx) > 0.8 ? -1 : 1);
      if (!mine) person(x + nx * out, y + ny * out, gate.here);
      else {
        const [sx, sy] = seat();
        const k = ease(clamp(above));
        const bow = Math.sin(k * Math.PI) * (small ? 0 : 40);
        person(mix(x + nx * out, sx, k), mix(y + ny * out, sy, k) - bow, 1);
      }
    }
    if (above > 0.5) {
      g.globalAlpha = clamp((above - 0.7) / 0.3);
      const [sx, sy] = seat();
      g.fillStyle = WHITE;
      const line = small ? 19 : 24;
      const second = 'and see only the exceptions';
      g.font = `620 ${small ? 16 : 20}px ${font}`;
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      said = g.measureText(second).width;
      g.fillText('set the limits', sx + disc + 14, sy - line / 2 + 1);
      g.fillStyle = SUN;
      g.fillText(second, sx + disc + 14, sy + line / 2 + 1);
      g.globalAlpha = 1;
    }
    g.fillStyle = SUN;
    odd.forEach(([{ k: far, turn }, [x, y]]) => {
      const k = ease(far);
      const [sx, sy] = seat();
      const px = mix(x, sx + Math.cos(turn) * (disc + 8), k);
      const py = mix(y, sy + Math.sin(turn) * (disc + 8), k);
      g.beginPath();
      g.arc(px, py, small ? 3.4 : 5, 0, TAU);
      g.fill();
    });
    tabs.forEach((tab, i) => {
      const done = i < mode ? 1 : i > mode ? 0 : auto && i < PLAY.length ? clamp(clock / PLAY[i]) : 1;
      tab.style.setProperty('--p', done.toFixed(3));
    });
  }

  function step(dt) {
    time += dt;
    clock += dt;
    flow(dt);
    if (auto && mode < PLAY.length && clock > PLAY[mode]) show(mode + 1);
  }
  function show(next) {
    mode = next;
    clock = 0;
    passed = 0;
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === next)));
  }
  /** Lets the water run for a while unseen, so that it is first seen with people already in its way. */
  function settle(seconds) {
    passed = 0;
    for (let i = 0; i < seconds * 30; i++) {
      time += 1 / 30;
      flow(1 / 30);
    }
    if (!calm.matches) passed = 0;
  }
  /** Without motion: the water as it stands after a while in this way of working. */
  function still() {
    settle(PLAY[0]);
    draw();
  }
  function frame(now) {
    if (!seen || document.hidden || calm.matches) {
      live = false;
      last = 0;
      return;
    }
    step(last ? Math.min(0.032, (now - last) / 1000) : 0.016);
    last = now;
    draw();
    onFrame(frame);
  }
  function wake() {
    if (live || !seen || calm.matches) return;
    live = true;
    onFrame(frame);
  }

  tabs.forEach((tab, i) =>
    tab.addEventListener(
      'click',
      () => {
        auto = false;
        show(i);
        if (calm.matches) still();
        else wake();
      },
      { signal },
    ),
  );
  if (calm.matches) {
    auto = false;
    show(1);
  }
  watch(ResizeObserver, () => {
    size();
    if (calm.matches) still();
    else draw();
  }).observe(can);
  watch(
    IntersectionObserver,
    (entries) => {
      seen = entries.at(-1).isIntersecting;
      wake();
    },
    { threshold: 0.3 },
  ).observe(can);
  document.addEventListener('visibilitychange', wake, { signal });

  return stop;
}

import { mountWater } from './grain';
import { scope } from './scope';

/* Where people stand. The loop is a current that runs round through six steps, and every grain in it is a
   change on its way to a running rule. A person in the loop stands in the water: they let a handful
   through, then are away for a while, and the current backs up behind them. The three ways to work are the
   same water with a person between every two steps, with one before the merge, and with none: that person
   has stepped up out of the water, and the current runs between two banks, the limits they set. Now and
   then a change goes over the limits. A few yellow grains rise over the bank in a small wave of their own to the
   person, who answers them, and they settle back while the whole current runs on underneath. What gets round is added up in the
   middle. It is a picture of an idea, so it has no scale and no numbers. */
const BLUE = '#001489';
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
/** The grains of one exception, a single thread of them. */
const FEW = { wide: 25, small: 21 };
/** How fast the water runs in each way, in loops a second. A grain must not move half the way to the next
    one between two frames, or the water seems to run backwards. */
const PACE = [0.075, 0.085, 0.115];
/** How many changes there are in a lane: with nobody in the way it is not longer strokes but more grains. */
const EACH = { wide: [70, 76, 190], small: [44, 46, 112] };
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
  const water = mountWater(can, signal, () => draw());
  /** The bed the water runs in, behind it. */
  const bed = document.createElement('i');
  bed.className = 'bed';
  can.parentElement.prepend(bed);
  signal.addEventListener('abort', () => bed.remove());

  let W = 0;
  let H = 0;
  let small = false;
  /** The middle of the current: a rectangle with round corners. */
  let ring = { x: 0, y: 0, w: 1, h: 1, r: 1 };
  let round = 1;
  let band = 0;
  let disc = 0;
  let gap = 0;
  let speed = 0;
  let across = 0;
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
  /** Seconds into the visit of an exception, 0 for none, how far the water is up with it, and where it swells. */
  let asked = 0;
  let swell = 0;
  let crest = { at: 0, wide: 1, high: 0 };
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
    water.size(W, H, k);
    small = W < 600;
    across = small ? 2.8 : 3.6;
    band = small ? 38 : 62;
    disc = small ? 19 : 27;
    gap = small ? 6 : 9;
    const top = small ? 98 : 132;
    const half = band / 2 + 4;
    ring = { x: half, y: top + half, w: W - 2 * half, h: H - top - (small ? 23 : 34) - 2 * half, r: 0 };
    ring.r = small ? 72 : ring.h / 2;
    const { w, h, r } = ring;
    const long = w - 2 * r;
    const side = h - 2 * r;
    const arc = (Math.PI / 2) * r;
    round = 2 * (long + side) + 4 * arc;
    Object.assign(bed.style, {
      left: `${can.offsetLeft + ring.x - half}px`,
      top: `${can.offsetTop + ring.y - half}px`,
      width: `${w + 2 * half}px`,
      height: `${h + 2 * half}px`,
      borderWidth: `${2 * half}px`,
      borderRadius: `${r + half}px`,
    });
    const under = long + 2 * arc + side;
    // read on the left, write and check on top, merge on the right, deploy and watch underneath
    const down = small ? 0.24 : 0.5;
    stops = [-arc - side * (1 - down), long * (small ? 0.02 : 0.1), long * (small ? 0.48 : 0.45), long + arc + side * down, under + long * (small ? 0 : 0.2), under + long * (small ? 1 : 0.9)];
    if (small) stops[0] = -arc - side * down;
    gates.forEach((gate) => (gate.at = (stops[gate.i] + stops[gate.i + 1]) / 2));
    gates[0].at = -arc * 0.5;
    gates[MERGE].at = long * (small ? 0.88 : 0.8);
    gates[3].at = small ? long + arc + side * 0.75 : long + arc + side + arc * 0.5;
    crest = { at: gates[MERGE].at, wide: small ? 27 : 52, high: top - 2 * disc - (small ? 7 : 9) };
    const count = small ? 7 : 11;
    if (lanes.length !== count) {
      const each = EACH[small ? 'small' : 'wide'][mode];
      lanes = Array.from({ length: count }, (_, at) =>
        Array.from({ length: each }, (_v, n) => ({
          s: ((each - n - chance(at * 41 + n) * 0.8) / each) * round,
          v: 0,
          size: 1,
          out: false,
        })),
      );
      speed = PACE[mode] * round;
      settle(12);
    } else for (const lane of lanes) for (const p of lane) p.s *= round / from;
  }

  /** Adds changes where a lane has the most room, or takes some out, until there are as many as this way has. */
  function crowd(dt) {
    const want = EACH[small ? 'small' : 'wide'][mode];
    lanes.forEach((lane, at) => {
      for (const p of lane) p.size = clamp(p.size + (p.out ? -dt : dt) / 0.4);
      const kept = lane.filter((p) => p.size > 0 || !p.out);
      const count = kept.filter((p) => !p.out).length;
      const turns = Math.abs(want - count) * dt * 1.6 + chance(at + time) * 0.9;
      for (let turn = 1; turn <= turns && count !== want; turn++) {
        if (count > want) {
          kept[Math.floor(chance(at * 7 + turn + time) * kept.length)].out = true;
          continue;
        }
        let best = 0;
        let most = 0;
        for (let n = 1; n < kept.length; n++) {
          const free = kept[n - 1].s - kept[n].s;
          if (free > most) [best, most] = [n, free];
        }
        if (most < gap * 2.1) break;
        const s = kept[best].s + most * (0.4 + 0.2 * chance(at + turn + time));
        kept.splice(best, 0, { s, v: kept[best].v, size: 0, out: false });
      }
      lanes[at] = kept;
    });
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
    crowd(dt);
    lanes.forEach((lane, at) => {
      const ideal = round / lane.length;
      const pace = speed * (0.94 + chance(at * 3.3) * 0.12);
      lane.forEach((p, n) => {
        let limit = n ? lane[n - 1].s - gap : lane.at(-1).s + round - gap;
        // more room ahead, a little faster: a crowd spreads out again once nobody holds it up
        let to = p.s + pace * (0.62 + 0.38 * Math.min(2.4, (limit - p.s) / ideal)) * dt;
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
      });
    });
    // one exception at a time, and a while with none
    if (mode === 2 && above > 0.97) asked = (asked + dt) % (COME + HOLD + GO + REST);
    else if (asked && asked < COME + HOLD) asked = COME + HOLD;
    else if (asked && (asked += dt) > COME + HOLD + GO) asked = 0;
    swell = ease(visit().k);
    above += ((mode === 2 ? 1 : 0) - above) * (1 - Math.exp(-dt * 3.4));
  }

  /** Seconds an exception takes to come up, is with the person, goes down again, and until the next one. */
  const COME = 1.5;
  const HOLD = 0.8;
  const GO = 1.4;
  const REST = 1.3;
  /** Where the exception is in that: `k` is how far the water is up, `t` 1 to 3 its part, 0 for none. */
  function visit() {
    if (!asked || asked > COME + HOLD + GO) return { t: 0, k: 0 };
    if (asked < COME) return { t: 1, k: asked / COME };
    if (asked < COME + HOLD) return { t: 2, k: 1 };
    return { t: 3, k: 1 - (asked - COME - HOLD) / GO };
  }

  /** How far the exception's wave is over the bank at `s`. */
  function rise(s) {
    let d = (((s - crest.at) % round) + round) % round;
    if (d > round / 2) d -= round;
    return swell * crest.high * Math.exp(-((d / crest.wide) ** 2));
  }

  /** Where the person is above the loop. */
  const seat = () => [point(crest.at)[0], disc + 5];

  /** The limits: the two banks the current runs between. Only the swell gets over them. */
  function banks() {
    const k = clamp((above - 0.6) / 0.4);
    if (k <= 0) return;
    const { x, y, w, h, r } = ring;
    g.globalAlpha = k;
    g.strokeStyle = SKY;
    g.lineWidth = small ? 1.25 : 1.75;
    for (const side of [1, -1]) {
      const o = (side * (band + 8)) / 2;
      g.beginPath();
      g.roundRect(x - o, y - o, w + 2 * o, h + 2 * o, r + o);
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  /** The change that went over the limits: one thread of grains, and nothing else leaves the current. */
  function exception() {
    const { t, k } = visit();
    if (!t) return;
    // they leave their lanes after the check, slow down on the crest, and speed up again on the way to the merge
    const from = mix(stops[2], crest.at, 0.1);
    const far = small ? 150 : 330;
    const s = t === 1 ? mix(from, crest.at, 1 - (1 - k) ** 2.2) : t === 2 ? crest.at + (asked - COME) * 3 : crest.at + (1 - k) ** 2 * far + HOLD * 3;
    const answered = t === 3 ? 1 : t === 2 ? clamp(((asked - COME) / HOLD - 0.55) * 5) : 0;
    const fade = t === 1 ? clamp(k * 6) : t === 3 ? clamp(k * 5) : 1;
    const apart = small ? 7 : 10.5;
    const many = small ? FEW.small : FEW.wide;
    const put = (at) => {
      const [x, y, nx, ny] = point(at);
      const o = band / 2 - 3 + rise(at);
      g.beginPath();
      g.arc(x + nx * o, y + ny * o, across * 0.75 * fade, 0, TAU);
      for (const [colour, alpha] of [[SUN, answered < 1 ? 1 : 0], [WHITE, answered]]) {
        g.globalAlpha = alpha;
        g.fillStyle = colour;
        g.fill();
      }
      g.globalAlpha = 1;
    };
    put(s);
    // the same room between them along the thread, however steep the wave is there
    for (const way of [-1, 1])
      for (let n = 1, at = s; n <= (many - 1) / 2; n++) {
        for (let bit = 0; bit < 4; bit++) at += (way * apart) / 4 / Math.hypot(1, rise(at + 1) - rise(at));
        put(at);
      }
  }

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

  function current() {
    const wide = (band - 6) / (lanes.length - 1);
    water.begin();
    for (const waiting of [false, true]) {
      const ink = waiting ? WHITE : SKY;
      lanes.forEach((lane, at) => {
        const off = (at - (lanes.length - 1) / 2) * wide;
        for (const p of lane) {
          if (p.v < 24 !== waiting) continue;
          const [x, y, nx, ny] = point(p.s);
          const sway = Math.sin((p.s / round) * TAU * 7 - time * 1.3 + at * 0.2) * wide * 0.3;
          const o = off + sway;
          water.grain(x + nx * o, y + ny * o, across * p.size, ink);
        }
      });
    }
    water.end();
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
      const tx = x - nx * far;
      const ty = side ? y - (line * lines) / 2 : ny < 0 ? y + far : y - far - line * lines;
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
    const most = small ? 28 : Math.min(56, Math.floor((w - 2 * band - 220) / pitch));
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
    current();
    banks();
    exception();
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
        person(mix(x + nx * out, sx, k), mix(y + ny * out, sy, k), 1);
      }
    }
    if (above > 0.5) {
      g.globalAlpha = clamp((above - 0.7) / 0.3);
      const [, sy] = seat();
      g.fillStyle = WHITE;
      const line = small ? 19 : 24;
      g.font = `620 ${small ? 16 : 20}px ${font}`;
      g.textBaseline = 'middle';
      g.textAlign = 'right';
      const side = seat()[0] - disc - (small ? 11 : 18);
      const whole = 'Only what goes over them comes up to you';
      const second = g.measureText(whole).width < side ? whole : 'Only exceptions reach you';
      g.fillText('You set the limits', side, sy - line / 2 + 1);
      g.fillStyle = SUN;
      g.fillText(second, side, sy + line / 2 + 1);
      g.globalAlpha = 1;
    }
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
    asked = mode === 2 ? COME + HOLD * 0.3 : 0;
    swell = asked ? 1 : 0;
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

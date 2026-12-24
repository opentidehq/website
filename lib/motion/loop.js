import { scope } from './scope';

/* Where people stand. Changes are points in a current that runs through six steps. A gate is a person:
   it lets a handful through, then is away for a while, and the current backs up behind it. The three ways
   to work are the same water with five gates, with one, and with none, where the person is a line
   above it and only the exceptions go up. It is a picture of an idea, so it has no scale and no numbers. */
const SKY = '#aebcff';
const WHITE = '#ffffff';
const SUN = '#ffcc00';
const STEPS = 6;
const MERGE = 2;
/** Seconds each way plays before the next one starts by itself. */
const PLAY = [8, 8];
const mix = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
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
  const font = getComputedStyle(can).fontFamily;

  let W = 0;
  let H = 0;
  let small = false;
  let top = 0;
  let lanes = [];
  let pitch = 0;
  let gap = 0;
  let speed = 0;
  let born = 0;
  let mode = 0;
  let clock = 0;
  let time = 0;
  let auto = true;
  let seen = false;
  let live = false;
  let last = 0;
  /** The person above: 0 away, 1 a line over the whole current. */
  let above = 0;
  const gates = Array.from({ length: STEPS - 1 }, (_, i) => ({ i, shut: 1, open: false, left: 0.6 + i * 0.5, owed: 0 }));

  const gateX = (i) => ((i + 1) / STEPS) * W;
  const has = (i) => mode === 0 || (mode === 1 && i === MERGE);
  const swell = (x, lane) => Math.sin(x * 0.009 - time * 1.1 + lane * 0.16) * pitch * 0.42;
  const laneY = (lane) => top + (lane + 0.5) * pitch;

  function size() {
    const box = can.getBoundingClientRect();
    if (!box.width || (box.width === W && box.height === H)) return;
    const k = Math.min(devicePixelRatio || 1, 2);
    const from = W;
    W = box.width;
    H = box.height;
    can.width = Math.round(W * k);
    can.height = Math.round(H * k);
    g.setTransform(k, 0, 0, k, 0, 0);
    small = W < 600;
    top = small ? 74 : 104;
    const count = small ? 17 : 27;
    pitch = (H - top - 8) / count;
    gap = small ? 6 : 9;
    speed = small ? 80 : 190;
    if (lanes.length !== count) {
      lanes = Array.from({ length: count }, () => []);
      if (!calm.matches) settle(14);
    }
    else for (const lane of lanes) for (const p of lane) p.x *= W / from;
  }

  /** A point's step by what is ahead of it: the next one in its lane, and a gate that is shut. */
  function flow(dt) {
    for (const gate of gates) {
      const on = has(gate.i);
      gate.shut += ((on ? 1 : 0) - gate.shut) * (1 - Math.exp(-dt * 5));
      gate.left -= dt;
      if (gate.left <= 0) {
        gate.open = !gate.open;
        const luck = chance(++born);
        gate.left = gate.open ? 0.5 + luck * 0.4 : 1.5 + luck * 1.3;
        gate.owed = gate.open ? Math.round(lanes.length * (1.1 + luck * 0.7)) : 0;
      }
    }
    lanes.forEach((lane, at) => {
      for (let i = 0; i < lane.length; i++) {
        const p = lane[i];
        if (p.up) {
          rise(p, dt);
          continue;
        }
        let limit = Infinity;
        for (let j = i - 1; j >= 0; j--)
          if (!lane[j].up) {
            limit = lane[j].x - gap;
            break;
          }
        let to = p.x + speed * p.pace * dt;
        for (const gate of gates) {
          const x = gateX(gate.i) - 7;
          if (!has(gate.i) || p.x > x || to < x) continue;
          if (gate.open && gate.owed > 0 && limit > x) gate.owed--;
          else limit = Math.min(limit, x);
        }
        const was = p.x;
        to = Math.max(was, Math.min(to, limit));
        p.v += ((to - was) / dt - p.v) * Math.min(1, dt * 12);
        p.x = to;
        const check = gateX(MERGE) - W / STEPS / 2;
        if (mode === 2 && p.odd && was < check && p.x >= check) p.up = { t: 0, x: p.x };
      }
      lanes[at] = lane.filter((p) => p.x < W + 30);
      const tail = lanes[at].reduce((x, p) => (p.up ? x : Math.min(x, p.x)), Infinity);
      lane.wait = (lane.wait ?? chance(at) * 0.5) - dt;
      lanes[at].wait = lane.wait;
      if (lane.wait <= 0 && tail > gap - 12) {
        const luck = chance(++born);
        lanes[at].push({ x: -12, v: speed, pace: 0.86 + chance(born + 0.4) * 0.28, odd: chance(born * 1.7) < 0.05, up: null });
        lanes[at].wait = 0.1 + luck * 0.34;
      }
      lanes[at].sort((a, b) => b.x - a.x);
    });
    above += ((mode === 2 ? 1 : 0) - above) * (1 - Math.exp(-dt * 4));
  }

  /** An exception: up to the person, a moment there, and back into the current one step further on. */
  const UP = 0.9;
  const STAY = 1.1;
  function rise(p, dt) {
    p.up.t += dt;
    const { t, x } = p.up;
    const step = W / STEPS;
    if (t < UP) p.x = x + step * 0.42 * ease(t / UP);
    else if (t < UP + STAY) p.x = x + step * 0.42;
    else if (t < UP * 2 + STAY) p.x = x + step * (0.42 + 0.58 * ease((t - UP - STAY) / UP));
    else {
      p.up = null;
      p.odd = false;
    }
  }
  function lift(p) {
    if (!p.up) return 0;
    const { t } = p.up;
    if (t < UP) return ease(t / UP);
    if (t < UP + STAY) return 1;
    return 1 - ease(Math.min(1, (t - UP - STAY) / UP));
  }

  const lineY = () => (small ? 40 : 52);
  function draw() {
    g.clearRect(0, 0, W, H);
    g.lineCap = 'round';
    const thick = small ? 2.6 : 3.4;
    lanes.forEach((lane, at) => {
      for (const p of lane) {
        const up = lift(p);
        const y = mix(laneY(at) + swell(p.x, at), lineY(), up);
        const pace = Math.max(0, Math.min(1, p.v / speed));
        const long = p.up ? 0.1 : 0.1 + (small ? 7 : 13) * pace;
        g.strokeStyle = p.up ? SUN : pace < 0.35 ? WHITE : SKY;
        g.lineWidth = p.up ? thick * 2 : thick;
        g.globalAlpha = p.up ? 1 : mix(0.95, 0.8, pace);
        g.beginPath();
        g.moveTo(p.x - long, p.up ? y : laneY(at) + swell(p.x - long, at));
        g.lineTo(p.x, y);
        g.stroke();
      }
    });
    g.globalAlpha = 1;
    g.font = `640 ${small ? 14 : 17}px ${font}`;
    g.lineCap = 'butt';
    for (const gate of gates) {
      const k = Math.max(0, gate.shut);
      if (k < 0.01) continue;
      const x = gateX(gate.i);
      g.globalAlpha = k;
      g.fillStyle = WHITE;
      const tall = (H - top + 14) * k;
      g.fillRect(x - 1.5, top - 14, 3, tall);
      g.textAlign = 'center';
      g.fillText('You', x, top - 24);
    }
    if (above > 0.01) {
      const y = lineY();
      g.globalAlpha = Math.min(1, above);
      g.fillStyle = WHITE;
      const wide = W * above;
      g.fillRect((W - wide) / 2, y - 1.5, wide, 3);
      g.textAlign = 'left';
      g.fillText(small ? 'You' : 'You set the limits', 0, y - 14);
    }
    g.globalAlpha = 1;
    tabs.forEach((tab, i) => {
      const done = i < mode ? 1 : i > mode ? 0 : auto && i < PLAY.length ? Math.min(1, clock / PLAY[i]) : 1;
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
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === next)));
  }
  /** Lets the water run for a while unseen, so that it is first seen with people already in its way. */
  function settle(seconds) {
    for (let i = 0; i < seconds * 30; i++) {
      time += 1 / 30;
      flow(1 / 30);
    }
  }
  /** Without motion: the water as it stands after a while in this way of working. */
  function still() {
    settle(9);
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
  if (calm.matches) {
    auto = false;
    show(1);
  }

  return stop;
}

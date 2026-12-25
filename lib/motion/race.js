import { mountWater } from './grain';
import { scope } from './scope';

/* Why now. One river of two currents, attacks above and detection engineering below. At human speed a
   current is a thin thread of a few grains. As it accelerates, more and more grains come into it: every one
   keeps its size, and the thread opens into a torrent. The attacks accelerate first, then detection
   engineering does. Neither stops the other and nothing says which is faster. It is a picture of an idea,
   so it has no scale and no numbers. */
const FOE = '#e5352b';
const FOE_BODY = '#fde3e0';
const FOE_TEXT = '#c9281f';
const SUN = '#ffcc00';
const INK = '#001489';
const INK_BODY = '#e3e9fd';
const MUT = '#4051a3';
/** Seconds a current runs at human speed before it accelerates, and seconds that takes. */
const CALM = [1.4, 0.5];
const RISE = 5.2;
/** Seconds the first part stays on its end before the second one starts by itself. */
const STAY = 0.8;
const clamp = (k) => Math.max(0, Math.min(1, k));
const mix = (a, b, k) => a + (b - a) * k;
/** The same scatter on every visit. */
let drawn = 1;
const chance = () => (drawn = (drawn * 48271) % 2147483647) / 2147483647;
/** The width of the slices in which grains are counted. */
const SLICE = 16;
/** Seconds a grain takes to grow in. */
const GROW = 0.35;

export function mountRace(root) {
  const { signal, watch, onFrame, stop } = scope();
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const can = root.querySelector('canvas');
  const g = can.getContext('2d');
  const tabs = [...root.querySelectorAll('[data-rush-m]')];
  const font = getComputedStyle(can).fontFamily;
  const water = mountWater(can, signal, () => {
    written = '';
    draw();
  });
  /** What the words say now: they are written again only when that changes. */
  let written = '';

  let W = 0;
  let H = 0;
  let small = false;
  /** Where the page's text starts: the river itself runs from one side of the screen to the other. */
  let edge = 0;
  let wave = 0;
  let mode = 0;
  let clock = 0;
  let time = 0;
  let auto = true;
  let seen = false;
  let live = false;
  let last = 0;
  /* `from` is how far along the picture a current begins to accelerate, and `k` how far it has got with that. */
  const foe = { up: -1, seed: 0, from: 0.06, k: 0, grains: [], ink: FOE, body: FOE_BODY };
  const ours = { up: 1, seed: 500, from: 0.2, k: 0, grains: [], ink: INK, body: INK_BODY };
  let across = 0;
  const LANES = 13;

  function size() {
    const box = can.getBoundingClientRect();
    if (!box.width || (box.width === W && box.height === H)) return;
    const k = Math.min(devicePixelRatio || 1, 2);
    W = box.width;
    H = box.height;
    can.width = Math.round(W * k);
    can.height = Math.round(H * k);
    g.setTransform(k, 0, 0, k, 0, 0);
    water.size(W, H, k);
    written = '';
    small = W < 600;
    wave = small ? 0.026 : 0.0105;
    across = small ? 2.7 : 3.6;
    foe.grains = [];
    ours.grains = [];
    for (const stream of [foe, ours]) {
      survey(stream);
      fill(stream);
    }
    edge = can.parentElement.getBoundingClientRect().left - box.left;
  }

  /** How fast a current is at this point across, from 0, human speed, to 1. */
  const pace = (stream, x) => stream.k * clamp((x / W - stream.from) / (1 - stream.from)) ** 1.8;
  const near = () => (small ? 1.8 : 2.2);
  const far = () => (H * (small ? 0.4 : 0.42)) / LANES;
  const gap = (stream, x) => mix(near(), far(), pace(stream, x));
  /** The line the two currents share. */
  const middle = (x) => H / 2 + Math.sin(x * (small ? 0.011 : 0.0046) - time * 0.9) * mix(2, small ? 6 : 11, Math.max(pace(foe, x), pace(ours, x)));
  /** What the water does across the picture, worked out once a frame for every eighth pixel, not for every grain. */
  const COLUMN = 8;
  function survey(stream) {
    const count = Math.ceil(W / COLUMN) + 8;
    if (stream.at?.length !== count) stream.at = Array.from({ length: count }, () => ({}));
    // waves that run with the water, higher towards its outer side
    const ran = time * (2.1 + 0.25 * stream.up) + stream.seed;
    const rim = small ? 3.5 : 5;
    stream.at.forEach((c, i) => {
      const x = (i - 4) * COLUMN;
      const p = pace(stream, x);
      const wide = (LANES + 0.5) * gap(stream, x);
      const high = p * LANES * (small ? 0.75 : 1.35);
      c.p = p;
      c.speed = speed(stream, x);
      c.inner = middle(x) + stream.up * rim;
      c.wide = stream.up * (wide - 2 * rim);
      c.rim = stream.up * rim;
      c.sin = stream.up * high * Math.sin(x * wave - ran);
      c.cos = stream.up * high * Math.cos(x * wave - ran);
      c.sin2 = stream.up * high * 0.45 * Math.sin(x * wave * 2.1 - ran * 1.5);
      c.cos2 = stream.up * high * 0.45 * Math.cos(x * wave * 2.1 - ran * 1.5);
    });
  }
  /** How much of each wave a grain takes, by its place `f` between the shared line, 0, and the bank, 1. */
  const sway = (f) => [f * Math.cos(f * LANES * 0.16), f * Math.sin(f * LANES * 0.16), f * Math.cos(f * LANES * 0.1), f * Math.sin(f * LANES * 0.1)];
  const BANK = sway(1);
  const heightAt = (c, f, w) => c.inner + f * c.wide + c.sin * w[0] + c.cos * w[1] + c.sin2 * w[2] + c.cos2 * w[3];
  /** The height of the place `f` at this point across. */
  function height(stream, f, w, x) {
    const at = x / COLUMN + 4;
    const i = Math.max(0, Math.min(stream.at.length - 2, Math.floor(at)));
    const a = heightAt(stream.at[i], f, w);
    return a + (heightAt(stream.at[i + 1], f, w) - a) * (at - i);
  }
  const column = (stream, x) => stream.at[Math.max(0, Math.min(stream.at.length - 1, Math.round(x / COLUMN) + 4))];

  /** Pixels a second at this point across. */
  const speed = (stream, x) => mix(small ? 14 : 20, small ? 115 : 185, pace(stream, x));
  /** How many grains belong in the slice that starts here: the faster the water, the more. */
  const room = (stream, x) => {
    const p = pace(stream, x);
    return (SLICE * LANES * gap(stream, x)) / mix(small ? 52 : 80, small ? 21 : 34, Math.sqrt(p));
  };

  /** The threads a current runs in here: between two of them a new one comes wherever there is room for it. */
  const threads = (stream, x) => 2 ** Math.max(2, Math.ceil(Math.log2((LANES * gap(stream, x)) / (small ? 6.4 : 8.4))));
  /** Brings every slice of a current up to the grains that belong there, each new one where it is emptiest. */
  function fill(stream, grown = 1) {
    const slices = Array.from({ length: Math.ceil(W / SLICE) + 3 }, () => []);
    const slice = (x) => slices[Math.floor(x / SLICE) + 2];
    for (const p of stream.grains) if (!p.out) slice(p.x)?.push(p);
    slices.forEach((here, i) => {
      const x = (i - 2) * SLICE;
      const want = room(stream, x);
      for (let extra = here.length - want - 2; extra > 0; extra--) here[Math.floor(chance() * here.length)].out = true;
      const wide = LANES * gap(stream, x);
      const near = [slices[i - 1], here, slices[i + 1]];
      const many = threads(stream, x);
      for (let more = Math.floor(want - here.length + chance() * 0.999); more > 0; more--) {
        let best = null;
        let most = -1;
        let kin = 0;
        for (let go = 0; go < 6; go++) {
          const px = x + chance() * SLICE;
          const f = Math.round(chance() * many) / many;
          let beside = 0;
          let close = 1e9;
          let clear = 1e9;
          for (const list of near) {
            if (!list || clear < most) continue;
            for (const p of list) {
              const away = (p.x - px) ** 2 + ((p.f - f) * wide) ** 2;
              if (away < clear) clear = away;
              if (clear < most) break;
              if (p.f === f && away < close) [close, beside] = [away, p.luck];
            }
          }
          if (clear > most) {
            most = clear;
            best = { x: px, f };
            kin = beside;
          }
        }
        const p = { ...best, sway: sway(best.f), luck: kin && chance() < 0.88 ? kin : chance(), own: 0.96 + 0.08 * Math.abs(Math.sin(best.f * 40)), size: grown, out: false };
        here.push(p);
        stream.grains.push(p);
      }
    });
  }

  function flow(stream, dt) {
    for (const p of stream.grains) {
      p.x += column(stream, p.x).speed * p.own * dt;
      p.size = clamp(p.size + (p.out ? -dt : dt) / GROW);
    }
    stream.grains = stream.grains.filter((p) => p.x < W + SLICE && (p.size > 0 || !p.out));
    fill(stream, 0);
  }

  function step(dt) {
    time += dt;
    clock += dt;
    const rise = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
    // speeds up along its curve, and settles quickly when the story starts again
    const toward = (k, to) => Math.max(to, k - dt * 1.6);
    foe.k = toward(foe.k, mode ? 1 : rise((clock - CALM[0]) / RISE));
    ours.k = toward(ours.k, mode ? rise((clock - CALM[1]) / RISE) : 0);
    for (const stream of [foe, ours]) {
      survey(stream);
      flow(stream, dt);
    }
    if (auto && !mode && clock > CALM[0] + RISE + STAY) pick(1);
  }

  function current(stream) {
    const shared = [];
    const bank = [];
    for (let x = 0; x <= W + COLUMN; x += COLUMN) {
      shared.push(middle(x));
      bank.push(height(stream, 1, BANK, x) + stream.at[0].rim);
    }
    // detection engineering lies over the attacks along the line they share, and that line is smooth once
    if (stream === foe) water.band(bank, shared.map((y) => y + 1), COLUMN, stream.body, { upper: true });
    else water.band(shared, bank, COLUMN, stream.body, { upper: true, lower: true });
  }

  function grains(stream) {
    const put = (p, ink) => water.grain(p.x, height(stream, p.f, p.sway, p.x), across * p.size, ink);
    const known = (p) => stream === foe && p.luck < column(ours, p.x).p * 0.42;
    for (const p of stream.grains) if (!known(p)) put(p, stream.ink);
    if (stream === foe) for (const p of stream.grains) if (known(p)) put(p, SUN);
  }

  /** How far a current's words have gone over from human speed, 0, to machine speed, 1. */
  const quick = (stream) => clamp((stream.k - 0.42) * 6);
  function words(stream, name, y, colour) {
    const big = small ? 23 : Math.min(40, W * 0.027);
    const line = small ? 18 : 24;
    const fast = quick(stream);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = colour;
    g.font = `640 ${big}px ${font}`;
    g.letterSpacing = `${-big * 0.04}px`;
    g.fillText(name, edge, y);
    g.letterSpacing = '0px';
    g.font = `500 ${small ? 15.5 : 19}px ${font}`;
    g.fillStyle = MUT;
    // the old word is gone before the new one comes
    g.globalAlpha = clamp(1 - 2 * fast);
    if (fast < 0.5) g.fillText('at human speed', edge, y + line);
    g.globalAlpha = clamp(2 * fast - 1);
    g.fillStyle = colour;
    if (fast > 0.5) g.fillText('at machine speed', edge, y + line);
    g.globalAlpha = 1;
  }

  function draw() {
    if (!W) return;
    const say = `${quick(foe).toFixed(2)} ${quick(ours).toFixed(2)}`;
    const write = !water.apart || say !== written;
    if (write) g.clearRect(0, 0, W, H);
    water.begin();
    for (const stream of [foe, ours]) current(stream);
    for (const stream of [foe, ours]) grains(stream);
    water.end();
    if (write) {
      words(foe, 'Attacks', small ? 26 : 44, FOE_TEXT);
      words(ours, 'Detection engineering', H - (small ? 28 : 42), INK);
      written = say;
    }
    const parts = mode ? [1, clamp(clock / (CALM[1] + RISE))] : [clamp(clock / (CALM[0] + RISE)), 0];
    tabs.forEach((tab, i) => tab.style.setProperty('--p', parts[i].toFixed(3)));
  }

  function pick(next) {
    mode = next;
    clock = 0;
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === next)));
  }
  /** Without motion: the part as it stands at its end. */
  function still() {
    clock = 99;
    foe.k = 1;
    ours.k = mode;
    foe.grains = [];
    ours.grains = [];
    for (const stream of [foe, ours]) {
      survey(stream);
      fill(stream);
    }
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
        auto = i === 0 && !calm.matches;
        pick(i);
        if (calm.matches) still();
        else wake();
      },
      { signal },
    ),
  );
  if (calm.matches) {
    auto = false;
    pick(1);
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
    { threshold: 0.35 },
  ).observe(can);
  document.addEventListener('visibilitychange', wake, { signal });

  return stop;
}

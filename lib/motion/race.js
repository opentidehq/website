import { scope } from './scope';

/* Why now. The attackers are a tide: it comes in faster and faster, and rises with it. The detections are a
   wall in its way, and every block in it is a rule. What runs into a rule is caught and turns yellow, and
   what is higher than the wall pours over it. First the rules are written by hand and the tide outgrows the
   wall, then agents write them and the wall keeps up. It is a picture of an idea, so it has no scale and no
   numbers. */
const FOE = '#e5352b';
/** The body of the tide, flat behind its strokes. */
const TIDE = '#fde3e0';
const FOE_TEXT = '#c9281f';
const SUN = '#ffcc00';
const INK = '#001489';
/** Seconds each part plays. */
const PLAY = [10, 6];
/** Seconds the first part stays on its end before the second one starts by itself. */
const STAY = 1.2;
const clamp = (k) => Math.max(0, Math.min(1, k));
const mix = (a, b, k) => a + (b - a) * k;
/** The same scatter on every visit. */
const chance = (n) => {
  const v = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return v - Math.floor(v);
};

export function mountRace(root) {
  const { signal, watch, onFrame, stop } = scope();
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const can = root.querySelector('canvas');
  const g = can.getContext('2d');
  const tabs = [...root.querySelectorAll('[data-rush-m]')];
  const font = getComputedStyle(can).fontFamily;

  let W = 0;
  let H = 0;
  let small = false;
  /** The ground everything stands on, and how high the picture can get above it. */
  let floor = 0;
  let room = 0;
  let wall = { x: 0, w: 0 };
  let block = 0;
  let pitch = 0;
  /** The events in the tide, and the ones that got over the wall. */
  let tide = [];
  let over = [];
  /** The blocks of the wall, each by how far it has come from the side it protects. */
  let blocks = [];
  let mode = 0;
  let clock = 0;
  let time = 0;
  let run = 0;
  let auto = true;
  let seen = false;
  let live = false;
  let last = 0;
  let born = 0;
  let spill = 0;
  /** How far down it falls in a second, and where the words above the wall stand. */
  let heavy = 900;
  let said = 0;
  /** How far down the sheet over the wall has come. */
  let pour = 0;

  /** How far the tide is in, from 0 to 1: slow at first, then faster and faster, and still rising in the second part. */
  const surge = () => (mode ? 1 : (Math.exp(2.6 * clamp(clock / PLAY[0])) - 1) / (Math.exp(2.6) - 1));
  const level = () => room * (mode ? mix(0.7, 0.85, clamp(clock / PLAY[1]) ** 0.8) : mix(0.2, 0.7, surge()));
  const speed = () => (small ? 0.55 : 1) * mix(70, 330, surge());
  /** How many blocks the wall has: by hand a few, one after the other, and by agents as many as it takes. */
  const wanted = () => {
    if (!mode) return Math.round((room * mix(0.32, 0.46, clamp(clock / PLAY[0]))) / block);
    return Math.min(Math.ceil((room * 0.93) / block), Math.round((room * 0.46) / block + clock * 15));
  };
  const height = () => blocks.reduce((sum, b) => sum + (b.k > 0.6 ? block : 0), 0);

  /** The surface above a point, with waves that come in with the tide. */
  const wave = (x) => {
    const long = small ? 0.021 : 0.0105;
    return (Math.sin(x * long - run * long) * 0.62 + Math.sin(x * long * 2.3 - run * long * 1.7 + 1.4) * 0.38) * pitch * mix(0.7, 1.9, surge());
  };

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
    floor = H - (small ? 32 : 38);
    room = floor - (small ? 24 : 30);
    heavy = small ? 620 : 900;
    pitch = small ? 7 : 9;
    block = small ? 9 : 12;
    wall = { x: W * (small ? 0.62 : 0.66), w: small ? 40 : 72 };
    const lanes = Math.ceil(room / pitch);
    const each = Math.round((wall.x + 40) / (small ? 18 : 25));
    if (from) for (const p of over) p.x *= W / from;
    tide = Array.from({ length: lanes * each }, (_, i) => ({
      lane: Math.floor(i / each),
      x: ((i % each) + chance(i) * 0.9) * ((wall.x + 40) / each) - 40,
      pace: 0.82 + chance(i * 1.3) * 0.36,
      long: 0.7 + chance(i * 2.1) * 0.6,
    }));
  }

  const depth = (p) => (p.lane + 0.6) * pitch;
  /** Where an event of the tide is: its lane hangs below the surface, and bends with the waves less the deeper it is. */
  const swim = (p, x) => floor - level() + depth(p) + wave(x) * Math.exp(-depth(p) / (small ? 60 : 90));

  function step(dt) {
    time += dt;
    clock += dt;
    const fast = speed();
    run += fast * dt * 0.8;
    const crest = floor - height();
    pour = floor - level() + wave(wall.x) < crest ? Math.min(1, pour + dt * 1.5) : 0;
    for (const p of tide) {
      p.x += fast * p.pace * dt;
      if (p.x < wall.x) continue;
      const y = swim(p, wall.x);
      if (y < crest - 1 && y < floor) {
        over.push({ x: p.x, y, vx: fast * p.pace * (0.42 + chance(++born) * 0.26), vy: -8, at: floor - 3 - chance(born + 0.3) * pitch * (0.6 + spill * 4.5) });
      }
      p.x -= wall.x + 40;
    }
    for (const p of over) {
      if (p.y >= p.at) continue;
      // along the top of the wall first, then down the other side
      if (p.x > wall.x + wall.w) p.vy += heavy * dt;
      p.x += p.vx * dt;
      p.y = p.x > wall.x + wall.w ? Math.min(p.at, p.y + p.vy * dt) : Math.min(p.y, crest - 2);
    }
    for (const p of over) if (p.y >= p.at) p.x += Math.max(p.vx * 0.6, small ? 45 : 90) * dt;
    over = over.filter((p) => p.x < W + 30);
    const wet = clamp(over.length / (small ? 70 : 190));
    spill += (wet - spill) * (1 - Math.exp(-dt * 1.5));

    const want = wanted();
    const above = Math.max(small ? 14 : 18, Math.min(floor - want * block, floor - level() - pitch * 1.6 * surge()) - (small ? 12 : 16));
    said = said ? said + (above - said) * (1 - Math.exp(-dt * 9)) : above;
    while (blocks.length < want) blocks.push({ k: 0 });
    for (const b of blocks) b.k = Math.min(1, b.k + dt / (mode ? 0.28 : 0.5));
    if (auto && !mode && clock > PLAY[0] + STAY) pick(1);
  }

  function draw() {
    if (!tide.length) return;
    g.clearRect(0, 0, W, H);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const fast = speed();
    const crest = floor - height();
    const reach = small ? 26 : 52;
    const thick = small ? 2 : 2.7;

    // the tide, and what has come over the wall, each a flat body with a surface that moves
    g.fillStyle = TIDE;
    g.beginPath();
    g.moveTo(0, floor);
    for (let x = 0; x <= wall.x + 4; x += 6) g.lineTo(x, floor - level() + wave(x));
    g.lineTo(wall.x + 4, floor);
    const edge = wall.x + wall.w;
    const surface = floor - level() + wave(wall.x);
    if (surface < crest) {
      // over the top, and down in a sheet
      const fall = (y, v) => {
        const long = Math.sqrt((2 * (floor - y)) / heavy) * v;
        return Array.from({ length: 13 }, (_, i) => [edge + (long * i * pour) / 12, y + (floor - y) * ((i * pour) / 12) ** 2]);
      };
      g.moveTo(wall.x, crest);
      g.lineTo(wall.x, surface);
      for (const at of fall(mix(surface, crest, 0.18), fast * 0.62)) g.lineTo(...at);
      for (const at of fall(crest, fast * 0.4).reverse()) g.lineTo(...at);
    }
    if (spill > 0.02) {
      const behind = wall.x + wall.w - 4;
      g.moveTo(behind, floor);
      for (let x = behind; x < W + 6; x += 6) g.lineTo(x, floor - spill * pitch * 5.2 + wave(x) * 0.35 * spill);
      g.lineTo(W + 6, floor);
    }
    g.fill();

    const red = new Path2D();
    const caught = new Path2D();
    for (const p of tide) {
      const y = swim(p, p.x);
      if (y > floor - 2) continue;
      const long = Math.min(small ? 17 : 30, 3 + fast * (small ? 0.075 : 0.085)) * p.long;
      const stopped = p.x > wall.x - reach * (0.35 + 0.65 * chance(p.lane * 7.7 + p.pace * 90)) && swim(p, wall.x) >= crest - 1;
      const end = Math.min(p.x, wall.x - 3);
      const start = Math.max(0, p.x - long);
      if (end <= start) continue;
      const path = stopped ? caught : red;
      path.moveTo(start, swim(p, start));
      if (long > 12) path.lineTo((start + end) / 2, swim(p, (start + end) / 2));
      path.lineTo(end, swim(p, end));
    }
    for (const p of over) {
      const down = p.y < p.at;
      const v = Math.hypot(p.vx, down ? p.vy : 0) || 1;
      const long = Math.min(small ? 13 : 24, v * 0.07);
      red.moveTo(p.x - (p.vx / v) * long, p.y - (down && p.x > wall.x + wall.w ? (p.vy / v) * long : 0));
      red.lineTo(p.x, p.y);
    }
    g.lineWidth = thick;
    g.strokeStyle = FOE;
    g.stroke(red);
    g.lineWidth = thick * 1.7;
    g.strokeStyle = SUN;
    g.stroke(caught);

    // the wall, a block for every rule, one on the other
    blocks.forEach((b, i) => {
      const k = 1 - (1 - b.k) ** 3;
      const y = floor - (i + 1) * block;
      const x = wall.x + (1 - k) * (small ? 40 : 90);
      g.globalAlpha = clamp(b.k * 2);
      g.fillStyle = SUN;
      g.beginPath();
      g.roundRect(x, y + 2, wall.w, block - 2, 2);
      g.fill();
    });
    g.globalAlpha = 1;
    g.fillStyle = INK;
    g.fillRect(0, floor, W, 2);

    g.textBaseline = 'alphabetic';
    const under = H - (small ? 9 : 10);
    g.font = `640 ${small ? 14.5 : 18}px ${font}`;
    g.textAlign = 'left';
    g.fillStyle = FOE_TEXT;
    g.fillText('Attackers', 0, under);
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.fillText('Detections', wall.x + wall.w / 2, under);
    g.textAlign = 'right';
    g.fillText(small ? 'You' : 'What you protect', W, under);
    // who builds the wall, above whatever is highest there
    const words = mode ? (small ? 'Rules written by agents' : 'Rules written by agents, checked by opentide') : 'Rules written by hand';
    g.font = `620 ${small ? 14.5 : 18}px ${font}`;
    const wide = g.measureText(words).width;
    g.textAlign = 'left';
    if (said) g.fillText(words, Math.min(wall.x, W - wide), said);

    const parts = mode ? [1, clamp(clock / PLAY[1])] : [clamp(clock / PLAY[0]), 0];
    tabs.forEach((tab, i) => tab.style.setProperty('--p', parts[i].toFixed(3)));
  }

  function pick(next) {
    mode = next;
    clock = 0;
    if (!next) {
      over = [];
      spill = said = pour = 0;
      const had = wanted();
      blocks = Array.from({ length: had }, () => ({ k: 1 }));
    }
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === next)));
  }
  /** Without motion: the part as it stands at its end. */
  function still() {
    pick(mode);
    for (let i = 0; i < PLAY[mode] * 30 + 60; i++) step(1 / 30);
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
  watch(ResizeObserver, () => {
    const first = !W;
    size();
    if (first && W) pick(calm.matches ? 1 : 0);
    if (calm.matches) {
      auto = false;
      still();
    } else draw();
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

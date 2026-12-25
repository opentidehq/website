import { scope } from './scope';

/* Why now. One river of two currents, attacks above and detection engineering below. At human speed a
   current is a thin thread of points. As it accelerates it is pulled apart, the way water is when it speeds
   up: the points become strokes, the strokes become streaks, and the thread opens into a torrent. The
   attacks accelerate first, then detection engineering does. Neither stops the other and nothing says which
   is faster. It is a picture of an idea, so it has no scale and no numbers. */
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
  /* `from` is how far along the picture a current begins to accelerate, `k` how far it has got with that,
     and `run` how many points have come in. */
  const foe = { up: -1, seed: 0, from: 0.06, k: 0, run: 0, ink: FOE, body: FOE_BODY };
  const ours = { up: 1, seed: 500, from: 0.2, k: 0, run: 0, ink: INK, body: INK_BODY };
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
    small = W < 600;
    wave = small ? 0.026 : 0.0105;
    edge = can.parentElement.getBoundingClientRect().left - box.left;
  }

  /** How fast a current is at this point across, from 0, human speed, to 1. */
  const pace = (stream, x) => stream.k * clamp((x / W - stream.from) / (1 - stream.from)) ** 1.8;
  const near = () => (small ? 3.6 : 5);
  const far = () => (H * (small ? 0.4 : 0.42)) / LANES;
  const gap = (stream, x) => mix(near(), far(), pace(stream, x));
  /** The line the two currents share. */
  const middle = (x) => H / 2 + Math.sin(x * (small ? 0.011 : 0.0046) - time * 0.9) * mix(2, small ? 6 : 11, Math.max(pace(foe, x), pace(ours, x)));
  const laneY = (stream, lane, x) => {
    const p = pace(stream, x);
    // waves that run with the water, higher towards its outer side
    const ran = time * (2.1 + 0.25 * stream.up) + stream.seed;
    const swell = (Math.sin(x * wave - ran + lane * 0.16) + 0.45 * Math.sin(x * wave * 2.1 - ran * 1.5 + lane * 0.1)) * p * lane * (small ? 0.75 : 1.35);
    return middle(x) + stream.up * ((lane + 0.75) * gap(stream, x) + swell);
  };

  function step(dt) {
    time += dt;
    clock += dt;
    const rise = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
    foe.k = mode ? 1 : rise((clock - CALM[0]) / RISE);
    ours.k = mode ? rise((clock - CALM[1]) / RISE) : 0;
    foe.run += dt * mix(1.7, 4.6, foe.k) * (1 + 0.18 * Math.sin(time * 0.7) * foe.k);
    ours.run += dt * mix(1.7, 4.6, ours.k) * (1 + 0.18 * Math.sin(time * 0.6 + 2) * ours.k);
    if (auto && !mode && clock > CALM[0] + RISE + STAY) pick(1);
  }

  function current(stream) {
    // how many points come in up to here: they are further apart where the water is faster
    const short = small ? 9 : 13;
    const long = small ? 70 : 160;
    const stride = 4;
    const table = [0];
    for (let x = 0; x < W + long; x += stride) table.push(table.at(-1) + stride / mix(short, long, pace(stream, x)));

    g.fillStyle = stream.body;
    g.beginPath();
    for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, middle(x));
    for (let x = W + 8; x >= 0; x -= 8) g.lineTo(x, laneY(stream, LANES - 0.25, x));
    g.fill();

    const steps = 6;
    const paths = Array.from({ length: steps }, () => new Path2D());
    const seenByRule = new Path2D();
    for (let lane = 0; lane < LANES; lane++) {
      let at = 0;
      const shift = stream.run + chance(lane + stream.seed) * 7;
      for (let n = Math.ceil(-shift) - 1; ; n++) {
        const seed = n * 7.3 + lane * 131 + stream.seed;
        const want = n + chance(seed) * 0.62 + shift;
        if (want < 0) continue;
        while (at < table.length - 1 && table[at + 1] < want) at++;
        if (at >= table.length - 1) break;
        const x = (at + (want - table[at]) / (table[at + 1] - table[at])) * stride;
        const p = pace(stream, Math.min(x, W));
        const reach = mix(0.1, long * 0.72, p) * (0.6 + 0.7 * chance(seed + 0.7));
        const known = stream === foe && chance(seed + 3.1) < pace(ours, Math.min(x, W)) * 0.42;
        const path = known ? seenByRule : paths[Math.min(steps - 1, Math.floor(p * steps))];
        path.moveTo(x - reach, laneY(stream, lane, x - reach));
        for (let d = reach - 28; d > 10; d -= 28) path.lineTo(x - d, laneY(stream, lane, x - d));
        path.lineTo(x, laneY(stream, lane, x));
      }
    }
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = stream.ink;
    paths.forEach((path, i) => {
      g.lineWidth = mix(small ? 1.9 : 2.5, small ? 3 : 4.4, i / (steps - 1));
      g.stroke(path);
    });
    g.strokeStyle = SUN;
    g.lineWidth = small ? 3.6 : 5.4;
    g.stroke(seenByRule);
  }

  function words(stream, name, y, colour) {
    const big = small ? 23 : Math.min(40, W * 0.027);
    const line = small ? 18 : 24;
    const fast = clamp((stream.k - 0.42) * 6);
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
    g.clearRect(0, 0, W, H);
    current(foe);
    current(ours);
    words(foe, 'Attacks', small ? 26 : 44, FOE_TEXT);
    words(ours, 'Detection engineering', H - (small ? 28 : 42), INK);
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
    step(0);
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

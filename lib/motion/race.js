import { scope } from './scope';

/* Why now. Every row is the same attack in four steps, and time runs to the right, so an attack that is
   faster is over further to the left. A step is a whirl, as in the hero: events that go round in a circle.
   The bar in each row is the moment a rule is there. What it reaches in time turns yellow, and the steps
   after it never happen. First a rule is written by hand and takes as long every time, then agents write
   it at the attacker's pace. It is a picture of an idea, so it has no scale and no numbers. */
const FOE = '#e5352b';
const FOE_TEXT = '#c9281f';
const SUN = '#ffcc00';
const INK = '#001489';
const MUT = '#4051a3';
const CALM = '#bcc8f3';
const STEPS = ['Gets in', 'Steals a login', 'Spreads', 'Takes the data'];
const STEPS_SMALL = ['Gets in', 'Gets a login', 'Spreads', 'Takes data'];
/** Seconds from one side of the picture to the other. */
const CROSS = 2.5;
/** Seconds the first part stays, once it is told, before the second one starts by itself. */
const STAY = 2;
/** Seconds between two rows when the rules move up. */
const STAGGER = 0.16;
const HAND = 0.715;
const TAU = Math.PI * 2;
const clamp = (k) => Math.max(0, Math.min(1, k));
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
  /** The part of the width that is time. The rest, on the right, says how each attack ended. */
  let field = 0;
  let top = 0;
  let tall = 0;
  let radius = 0;
  let rows = [];
  let mode = 0;
  /** Seconds since the first attack began, seconds since this part began, and seconds in all. */
  let told = 0;
  let clock = 0;
  let time = 0;
  let auto = true;
  let seen = false;
  let live = false;
  let last = 0;
  let pointer = null;

  const rowY = (i) => top + (i + 0.5) * tall;
  const begins = (i) => rows.slice(0, i).reduce((sum, row) => sum + (row.at[3] / field) * CROSS * 0.86, 0.35);
  const over = () => begins(rows.length - 1) + HAND * CROSS;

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
    const count = small ? 6 : 7;
    field = W - (small ? 66 : 112);
    top = small ? 62 : 78;
    tall = (H - top - (small ? 30 : 38)) / count;
    radius = Math.min(small ? 12.5 : 21, tall * 0.36);
    const from = radius + 3;
    const least = small ? 0.38 : 0.3;
    const was = rows;
    rows = Array.from({ length: count }, (_, i) => {
      const end = field * 0.95 * (least / 0.95) ** (i / (count - 1));
      const at = STEPS.map((_step, j) => from + ((end - from) * j) / 3);
      const fast = (at[1] + at[2]) / 2;
      return { at, fast, rule: mode ? fast : field * HAND, push: 0, whirls: was[i]?.whirls ?? STEPS.map(() => ({ up: 0, ghost: 0, sun: 0 })) };
    });
  }

  const to = (from, goal, dt, pace) => from + (goal - from) * (1 - Math.exp(-dt * pace));
  /** How many of a row's steps happen: those the rule is not there in time for. */
  const reach = (row) => row.at.filter((x) => x <= row.rule).length;

  function step(dt) {
    time += dt;
    clock += dt;
    told += dt;
    rows.forEach((row, i) => {
      const goal = mode && clock > 0.25 + i * STAGGER ? row.fast : mode ? row.rule : field * HAND;
      // a spring without a bounce: quick to leave, soft to arrive
      row.push += ((goal - row.rule) * 26 - row.push * 10.2) * dt;
      row.rule += row.push * dt;
      const head = headOf(i);
      const happen = reach(row);
      row.whirls.forEach((whirl, j) => {
        const come = head >= row.at[j];
        whirl.up = to(whirl.up, come && j < happen ? 1 : 0, dt, 5);
        whirl.ghost = to(whirl.ghost, come && j >= happen ? 1 : 0, dt, 4);
        whirl.sun = to(whirl.sun, happen < 4 && j === happen - 1 && head >= row.rule ? 1 : 0, dt, 7);
      });
    });
    if (auto && !mode && told > over() + STAY) pick(1);
  }
  const headOf = (i) => ((told - begins(i)) / CROSS) * field;

  /** The water gives way to the pointer. */
  function stir(x, y) {
    if (!pointer) return [x, y];
    const dx = x - pointer.x;
    const dy = y - pointer.y;
    const far = Math.hypot(dx, dy) || 1;
    const push = 16 * clamp(1 - far / 74) ** 2 * pointer.k;
    return [x + (dx / far) * push, y + (dy / far) * push];
  }

  /** The row's water: strokes that run to the right and go round what turns in their way. Red as far as the attack got. */
  function water(row, i) {
    const lanes = small ? 3 : 5;
    const apart = small ? 5 : 5.4;
    const each = small ? 34 : 46;
    const speed = field / CROSS;
    const happen = reach(row);
    const head = headOf(i);
    const until = Math.min(head, row.at[Math.max(0, happen - 1)]);
    const red = new Path2D();
    const pale = new Path2D();
    for (let lane = 0; lane < lanes; lane++) {
      const off = (lane - (lanes - 1) / 2) * apart;
      const many = Math.ceil(field / each) + 1;
      for (let n = 0; n < many; n++) {
        const seed = i * 97 + lane * 13 + n;
        const x = ((((n + chance(seed) * 0.8) * each + time * speed * 0.34 * (0.9 + 0.2 * chance(lane + i * 7))) % (many * each)) + many * each) % (many * each);
        const long = (small ? 7 : 11) * (0.7 + 0.6 * chance(seed + 0.5));
        if (x > field || x - long < 0) continue;
        const mine = x < until && x > row.at[0];
        const path = mine ? red : pale;
        const y = (at) => rowY(i) + round(row, at, off);
        path.moveTo(...stir(x - long, y(x - long)));
        path.lineTo(...stir(x, y(x)));
      }
    }
    g.lineWidth = small ? 1.5 : 1.8;
    g.strokeStyle = CALM;
    g.stroke(pale);
    g.strokeStyle = FOE;
    g.stroke(red);
  }
  function round(row, x, off) {
    for (let j = 0; j < 4; j++) {
      const { up, ghost } = row.whirls[j];
      const big = (radius + (small ? 2.5 : 4)) * Math.max(up, ghost * 0.9);
      const dx = x - row.at[j];
      const wide = big * 1.6;
      if (Math.abs(dx) >= wide) continue;
      const bank = big * Math.cos((dx / wide) * (Math.PI / 2)) ** 0.8;
      const side = off < 0 ? -1 : off > 0 ? 1 : j % 2 ? 1 : -1;
      return side * Math.max(Math.abs(off), bank + Math.abs(off) * 0.22);
    }
    return off;
  }

  /** One step: events that turn. They come in from further out, and turn yellow when they are caught. */
  function whirl(x, y, { up, ghost, sun }, seed) {
    if (sun > 0.01) {
      g.fillStyle = SUN;
      g.beginPath();
      g.arc(...stir(x, y), (radius + (small ? 1.5 : 2.5)) * sun, 0, TAU);
      g.fill();
    }
    if (up > 0.01) {
      const rings = small ? 3 : 4;
      const wide = 1 + (1 - up) * 0.9;
      g.globalAlpha = up;
      g.lineWidth = small ? 1.9 : 2.5;
      g.strokeStyle = sun > 0.5 ? INK : FOE;
      g.beginPath();
      for (let ring = 0; ring < rings; ring++) {
        const r = radius * wide * ((ring + 0.72) / (rings - 0.12)) * (sun > 0.5 ? 0.9 : 1);
        const many = 2 + ring * (small ? 2 : 2);
        for (let n = 0; n < many; n++) {
          const from = (n / many) * TAU + chance(seed + ring * 5 + n) * 0.5 + time * (2.5 - ring * 0.38) + ring;
          const span = (TAU / many) * (0.46 + 0.2 * chance(seed + n + ring * 3));
          const [cx, cy] = stir(x, y);
          g.moveTo(cx + Math.cos(from) * r, cy + Math.sin(from) * r);
          g.arc(cx, cy, r, from, from + span);
        }
      }
      g.stroke();
    }
    if (ghost > 0.01) {
      g.globalAlpha = ghost;
      g.lineWidth = small ? 1.3 : 1.6;
      g.strokeStyle = MUT;
      g.beginPath();
      const many = small ? 9 : 12;
      const [cx, cy] = stir(x, y);
      for (let n = 0; n < many; n++) {
        const from = (n / many) * TAU + time * 0.15;
        g.moveTo(cx + Math.cos(from) * radius * 0.86, cy + Math.sin(from) * radius * 0.86);
        g.arc(cx, cy, radius * 0.86, from, from + (TAU / many) * 0.42);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  function draw() {
    if (!rows.length) return;
    g.clearRect(0, 0, W, H);
    g.lineCap = 'round';
    rows.forEach((row, i) => {
      water(row, i);
      row.whirls.forEach((w, j) => whirl(row.at[j], rowY(i), w, i * 11 + j * 31));
    });

    // the rule in every row, and one line through them, so that its shape can be compared with the attacks'
    const first = rows[0];
    const labelY = small ? 13 : 17;
    g.lineCap = 'butt';
    g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.lineWidth = small ? 2.5 : 3;
    g.beginPath();
    g.moveTo(first.rule, labelY + 9);
    rows.forEach((row, i) => {
      g.lineTo(row.rule, top + i * tall);
      g.lineTo(row.rule, top + (i + 1) * tall);
    });
    g.stroke();

    const text = (size, weight = 600) => (g.font = `${weight} ${size}px ${font}`);
    g.textBaseline = 'alphabetic';
    text(small ? 14 : 18, 640);
    g.fillStyle = INK;
    const agents = mode === 1;
    const name = agents ? (small ? 'Rule written by agents' : 'A rule written by agents, checked by opentide') : small ? 'Rule written by hand' : 'A rule written by hand';
    const wide = g.measureText(name).width;
    g.textAlign = 'left';
    g.fillText(name, Math.max(0, Math.min(W - wide, first.rule - 1.5)), labelY);

    // the four steps, named once over the first attack
    text(small ? 13.5 : 16);
    const names = small ? STEPS_SMALL : STEPS;
    names.forEach((step, j) => {
      const { up, ghost, sun } = first.whirls[j];
      g.globalAlpha = Math.max(up, ghost);
      g.fillStyle = ghost > up ? MUT : sun > 0.5 ? INK : FOE_TEXT;
      const half = g.measureText(step).width / 2;
      g.textAlign = 'center';
      // beside the rule's line, never across it
      const x = first.at[j] < first.rule ? Math.min(first.at[j], first.rule - 7 - half) : Math.max(first.at[j], first.rule + 7 + half);
      g.fillText(step, Math.max(half, x), top - (small ? 7 : 8) + 2);
    });

    // how each attack ended
    text(small ? 14 : 17, 640);
    g.textAlign = 'right';
    rows.forEach((row, i) => {
      const late = reach(row) === 4;
      g.globalAlpha = clamp((headOf(i) - (late ? field * HAND : row.rule)) / 40);
      g.fillStyle = late ? FOE_TEXT : INK;
      g.fillText(late ? 'Too late' : 'Stopped', W, rowY(i) + (small ? 5 : 6));
    });
    g.globalAlpha = 1;

    // time
    const base = H - (small ? 8 : 10);
    text(small ? 14 : 16);
    g.fillStyle = MUT;
    g.textAlign = 'left';
    g.fillText('Time', 0, base);
    g.strokeStyle = MUT;
    g.lineWidth = 1.5;
    const from = g.measureText('Time').width + 12;
    g.beginPath();
    g.moveTo(from, base - 5);
    g.lineTo(field, base - 5);
    g.moveTo(field - 6, base - 10);
    g.lineTo(field, base - 5);
    g.lineTo(field - 6, base);
    g.stroke();

    const parts = [clamp(told / over()), mode ? clamp(clock / (0.9 + rows.length * STAGGER)) : 0];
    tabs.forEach((tab, i) => tab.style.setProperty('--p', parts[i].toFixed(3)));
  }

  function pick(next) {
    if (next) told = Math.max(told, over() + STAY);
    else {
      told = 0;
      for (const row of rows) for (const whirl of row.whirls) whirl.up = whirl.ghost = whirl.sun = 0;
    }
    mode = next;
    clock = 0;
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === next)));
  }
  /** Without motion: the part as it stands at its end. */
  function still() {
    told = 99;
    for (let i = 0; i < 150; i++) step(1 / 30);
    draw();
  }
  function frame(now) {
    if (!seen || document.hidden || calm.matches) {
      live = false;
      last = 0;
      return;
    }
    const dt = last ? Math.min(0.032, (now - last) / 1000) : 0.016;
    last = now;
    if (pointer) {
      pointer.k = to(pointer.k, pointer.here ? 1 : 0, dt, 8);
      if (!pointer.here && pointer.k < 0.01) pointer = null;
    }
    step(dt);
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
        auto = i === 0;
        pick(i);
        if (calm.matches) {
          auto = false;
          still();
        } else wake();
      },
      { signal },
    ),
  );
  can.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch') return;
      const box = can.getBoundingClientRect();
      pointer = { x: event.clientX - box.left, y: event.clientY - box.top, k: pointer?.k ?? 0, here: true };
    },
    { signal },
  );
  can.addEventListener('pointerleave', () => pointer && (pointer.here = false), { signal });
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

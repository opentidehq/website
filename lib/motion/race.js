import { scope } from './scope';

/* Why now. Every column is an attack, and they come closer together and climb, faster and faster. Then
   yellow, the detections, rises through them and catches up. It is a picture of an idea, so it has no
   scale and no numbers. The columns stand like reeds: cross them and they bend. */
export function mountRace(root) {
  const { signal, watch, onFrame, stop } = scope();

  var $ = function (s, r) {
      return (r || root).querySelector(s);
    },
    $$ = function (s, r) {
      return Array.from((r || root).querySelectorAll(s));
    },
    calm = matchMedia('(prefers-reduced-motion:reduce)');

  var FOE = '#e5352b',
    SUN = '#ffcc00',
    can = $('canvas', root),
    g = can.getContext('2d'),
    tabs = $$('[data-rush-m]', root),
    lf = $('[data-l-foe]', root),
    ls = $('[data-l-sun]', root);
  var W = 0,
    H = 0,
    B = [],
    bar = 0,
    pitch = 0,
    mode = 0,
    T = 0,
    wave = -1,
    seen = false,
    live = false,
    last = 0,
    auto = true,
    SWEEP = 4.4;
  function chance(i) {
    var v = Math.sin(i * 127.1 + 3.7) * 43758.5453;
    return v - Math.floor(v);
  }

  function size() {
    var r = can.getBoundingClientRect(),
      k = Math.min(devicePixelRatio || 1, 2);
    if (!r.width) return;
    var was = B,
      tiny = r.width < 600;
    W = r.width;
    H = r.height;
    can.width = Math.round(W * k);
    can.height = Math.round(H * k);
    g.setTransform(k, 0, 0, k, 0, 0);
    B = [];
    bar = tiny ? 6 : 11;
    var top = tiny ? 24 : 34,
      low = bar + (tiny ? 2.5 : 4),
      x = bar / 2 + 1,
      gap = tiny ? 34 : 92,
      i = 0;
    pitch = H / (top + 0.6);
    while (x < W - bar / 2) {
      var u = x / W,
        n = Math.max(
          1,
          Math.round((1 + ((top - 1) * (Math.exp(3.3 * u) - 1)) / (Math.exp(3.3) - 1)) * (1 - 0.16 * chance(i) * (u < 0.97 ? 1 : 0))),
        ),
        o = was[i] || { a: 0, v: 0, y: 0, vy: 0, c: 0, vc: 0 };
      B.push({
        x: x,
        n: n,
        hand: Math.min(n, Math.round(1 + top * 0.115 * u)),
        agent: n - (n < 4 ? 0 : Math.round(n * 0.05 + chance(i + 90) * 1.1)),
        a: o.a,
        v: o.v,
        y: o.y,
        vy: o.vy,
        c: o.c,
        vc: o.vc,
      });
      x += low + (gap - low) * Math.pow(1 - u, 1.7);
      i++;
    }
    draw();
  }
  function goal(b) {
    if (T < (b.x / W) * SWEEP + 0.3) return 0;
    var now = mode ? b.agent : b.hand,
      old = mode ? b.hand : b.agent;
    return wave < 0 || b.x < wave * W ? now : old;
  }
  function spring(b, p, v, to, k, d, dt) {
    b[v] += ((to - b[p]) * k - b[v] * d) * dt;
    b[p] += b[v] * dt;
  }
  function step(dt) {
    T += dt;
    if (wave >= 0) {
      wave += dt / 2.2;
      if (wave >= 1.02) wave = -1;
    }
    B.forEach(function (b) {
      spring(b, 'y', 'vy', T > (b.x / W) * SWEEP ? 1 : 0, 130, 19, dt);
      spring(b, 'c', 'vc', goal(b), 90, 17, dt);
      spring(b, 'a', 'v', 0, 260, 4.6, dt);
    });
    if (auto && !mode && T > SWEEP + 2.2) pick(1, true);
  }
  function draw() {
    g.clearRect(0, 0, W, H);
    var tall = pitch * 0.74;
    B.forEach(function (b) {
      var up = Math.max(0, b.y) * b.n,
        c = Math.min(up, Math.max(0, b.c));
      for (var k = 0; k < b.n && k < up; k++) {
        var full = Math.min(1, up - k),
          y1 = H - k * pitch,
          y0 = y1 - tall * full,
          w0 = b.a * Math.pow((H - y0) / H, 1.7),
          w1 = b.a * Math.pow((H - y1) / H, 1.7),
          x = b.x - bar / 2,
          on = Math.max(0, Math.min(1, c - k)),
          ym = y1 - (y1 - y0) * on,
          wm = w1 + (w0 - w1) * on;
        if (on < 1) slab(x, ym, y0, wm, w0, FOE);
        if (on > 0) slab(x, y1, ym, w1, wm, SUN);
      }
    });
    var e = B[B.length - 1];
    if (!e) return;
    var o = Math.max(0, Math.min(1, e.y * 2 - 1)).toFixed(2),
      yt = H - e.n * Math.max(0, Math.min(1.05, e.y)) * pitch,
      yc = H - Math.max(0, e.c) * pitch;
    if (W < 600) {
      mark(lf, 0, o);
      mark(ls, 0, o);
      ls.style.right = '92px';
    } else {
      ls.style.right = '';
      mark(lf, yt, o);
      mark(ls, Math.max(yt + 28, yc), o);
    }
    tabs.forEach(function (b, i) {
      b.style.setProperty('--p', (i ? (!mode ? 0 : wave < 0 ? 1 : Math.min(1, wave)) : Math.min(1, T / SWEEP)).toFixed(3));
    });
  }
  function slab(x, y1, y0, w1, w0, col) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x + w1, y1);
    g.lineTo(x + w0, y0);
    g.lineTo(x + bar + w0, y0);
    g.lineTo(x + bar + w1, y1);
    g.fill();
  }
  function mark(e, y, o) {
    e.style.transform = 'translateY(' + y.toFixed(1) + 'px)';
    e.style.opacity = o;
  }
  function frame(t) {
    if (!seen || document.hidden) {
      live = false;
      last = 0;
      return;
    }
    var dt = last ? Math.min(0.032, (t - last) / 1000) : 0.016;
    last = t;
    step(dt);
    draw();
    if (
      T < SWEEP + 4 ||
      wave >= 0 ||
      B.some(function (b) {
        return Math.abs(b.a) + Math.abs(b.v) * 0.02 + Math.abs(b.vc) > 0.06;
      })
    )
      onFrame(frame);
    else {
      live = false;
      last = 0;
    }
  }
  function wake() {
    if (!live && seen && !calm.matches) {
      live = true;
      onFrame(frame);
    }
  }
  function pick(m, own) {
    if (!own) auto = false;
    if (!m) {
      T = 0;
      B.forEach(function (b) {
        b.y = b.vy = b.c = b.vc = 0;
      });
    } else if (T < SWEEP) T = 99;
    mode = m;
    tabs.forEach(function (b, i) {
      b.setAttribute('aria-pressed', String(i === m));
    });
    if (calm.matches) {
      rest();
      return;
    }
    wave = m ? 0 : -1;
    auto = auto || !m;
    wake();
  }
  function rest() {
    T = 99;
    wave = -1;
    B.forEach(function (b) {
      b.y = 1;
      b.c = goal(b);
      b.a = b.v = b.vy = b.vc = 0;
    });
    draw();
  }

  tabs.forEach(function (b, i) {
    b.addEventListener(
      'click',
      function () {
        pick(i);
      },
      { signal },
    );
  });
  var px = null;
  can.addEventListener(
    'pointermove',
    function (e) {
      if (calm.matches) return;
      var x = e.clientX - can.getBoundingClientRect().left;
      if (px !== null) {
        var lo = Math.min(px, x),
          hi = Math.max(px, x),
          d = x - px;
        B.forEach(function (b) {
          if (b.x >= lo - 6 && b.x <= hi + 6) b.v += Math.max(-560, Math.min(560, d * 34));
        });
        wake();
      }
      px = x;
    },
    { signal },
  );
  can.addEventListener(
    'pointerleave',
    function () {
      px = null;
    },
    { signal },
  );
  watch(ResizeObserver, function () {
    size();
    if (calm.matches) rest();
    else wake();
  }).observe(can);
  watch(
    IntersectionObserver,
    function (e) {
      seen = e.at(-1).isIntersecting;
      wake();
    },
    { threshold: 0.35 },
  ).observe(can);
  document.addEventListener('visibilitychange', wake, { signal });
  if (calm.matches) {
    mode = 1;
    tabs.forEach(function (b, i) {
      b.setAttribute('aria-pressed', String(i === 1));
    });
  }

  return stop;
}

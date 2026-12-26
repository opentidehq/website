import { scope } from './scope';
import { Stream } from './stream';

/* The hero: a sea of security events, with threats in it. A threat is a handful of events going round
   in a circle. It comes up,
   links to the step it leads to, and goes under again, so a chain builds and sinks while you look. The
   pointer stirs the same water. Keep it on a threat and the events turn yellow one by one; when the last
   one has turned, the threat is caught, and that cuts its chain. */
export function mountHero(root) {
  const { signal, watch, onFrame, after, stop } = scope();

  var $ = function (s, r) {
    return (r || root).querySelector(s);
  };
  var hero = root,
    canvas = $('canvas.water', hero),
    labs = $('.labs', hero),
    calm = matchMedia('(prefers-reduced-motion:reduce)');
  var NAMES = [
    ['Fake CAPTCHA', 'T1204.004'],
    ['Session hijacked', 'T1539'],
    ['Data theft', 'T1041'],
    ['Poisoned npm package', 'T1195.001'],
    ['Cloud key stolen', 'T1552.001'],
    ['Backups deleted', 'T1490'],
  ];
  // where each one comes up, as a share of the hero: open water, away from the words
  var WIDE = [
      [0.13, 0.83],
      [0.45, 0.86],
      [0.77, 0.8],
      [0.68, 0.15],
      [0.92, 0.3],
      [0.71, 0.5],
    ],
    TALL = [
      [0.2, 0.74],
      [0.72, 0.69],
      [0.42, 0.9],
    ];
  var CHAINS = [
      [0, 1, 2],
      [3, 4, 5],
    ],
    BEND = [0.1, -0.12, 0, 0.16, 0.18, 0],
    RISE = 1.05,
    STAY = 3.4,
    CYCLE = 8.6,
    HOLD = 1.15;
  var stream = null,
    W = 0,
    H = 0,
    T = 0,
    K = 1,
    foes = [],
    walls = [],
    small = false,
    px = null,
    hit = -1,
    seen = true,
    on = false,
    ready = false,
    last = 0,
    slow = 0,
    frames = 0;

  function rects() {
    var r = hero.getBoundingClientRect();
    return Array.from(hero.querySelectorAll('[data-bank]'))
      .map(function (e) {
        var b = e.getBoundingClientRect(),
          p = +e.getAttribute('data-bank');
        return [b.left - r.left - p, b.top - r.top - p, b.width + 2 * p, b.height + 2 * p];
      })
      .filter(function (b) {
        return b[2] > 30;
      });
  }
  function size() {
    // other fonts or another width make the labels another size
    Array.from(labs.children).forEach(function (l) {
      l.wide = undefined;
    });
    if (!stream.size()) return;
    var w = W,
      h = H;
    W = stream.w;
    H = stream.h;
    small = W < 700;
    K = small ? 0.74 : Math.min(1.2, Math.max(0.95, W / 1440));
    walls = rects();
    var P = small ? TALL : WIDE;
    if (foes.length !== P.length)
      foes = P.map(function (p, i) {
        return {
          x: p[0] * W,
          y: p[1] * H,
          home: p,
          vx: 40,
          vy: 0,
          a: i * 2.1,
          n: i * 7.3,
          turn: i % 2 ? -1 : 1,
          beat: 0,
          on: 0,
          up: false,
          hot: 0,
          caught: 0,
          link: 0,
          tail: 0,
        };
      });
    else
      foes.forEach(function (f) {
        f.x *= W / w;
        f.y *= H / h;
      });
    labs.innerHTML = foes
      .map(function (_, i) {
        return '<div class="lab"><b>' + NAMES[i][0] + '</b><span>' + NAMES[i][1] + '</span></div>';
      })
      .join('');
  }
  /* the tide of a chain: each step comes up after the one it follows, they stay a while, and go under in order */
  function tide(dt) {
    CHAINS.forEach(function (c, n) {
      if (c[0] >= foes.length) return;
      var t = (T + 2.6 + n * CYCLE * 0.5) % CYCLE;
      c.forEach(function (i, k) {
        var f = foes[i],
          from = k * RISE,
          to = STAY + RISE * 2 + k * 0.55,
          up = t > from && t < to;
        if (t < dt * 1.5) f.caught = 0;
        if (i === hit) up = true;
        if (f.caught) {
          f.caught += dt;
          up = f.caught < 2.4;
        }
        if (up && !f.up && f.on < 0.05) {
          f.x = f.home[0] * W + (Math.random() - 0.5) * 90 * K;
          f.y = f.home[1] * H + (Math.random() - 0.5) * 40 * K;
          f.vx = 40;
          f.vy = 0;
          stream.twist(f.x, f.y, 420 * f.turn, 60 * K);
        }
        f.up = up;
        f.on += ((up ? 1 : 0) - f.on) * (1 - Math.exp(-dt * (up ? 4.6 : 5)));
        if (!up && f.on < 0.01) f.on = 0;
        /* the time it takes to be sure */ if (f.caught) f.hot = 1;
        else if (i === hit && f.on > 0.5) {
          f.hot += dt / HOLD;
          if (f.hot >= 1) grab(f);
        } else f.hot = Math.max(0, f.hot - dt / 0.8);
        var next = foes[c[k + 1]];
        if (!next) return;
        var whole = f.on > 0.55 && !f.caught && !next.caught && t > from + RISE * 0.45 && t < to;
        if (whole) {
          f.tail = 0;
          f.link = Math.min(1, f.link + dt / 0.75);
        } else if (f.link > 0) {
          f.tail = Math.min(1, f.tail + dt * 2.2);
          if (f.tail >= f.link) f.link = f.tail = 0;
        }
      });
    });
  }
  /* a threat swims: it wanders, keeps clear of the words, the edges and the others, and drifts with the water */
  function swim(f, i, dt) {
    f.beat = Math.max(0, f.beat - dt * 1.3);
    f.a += (Math.sin(T * 0.37 + f.n) + Math.sin(T * 0.83 + f.n * 2.3)) * dt * 0.9;
    var go = (small ? 26 : 46) * (i === hit ? 0.15 : 1),
      ax = Math.cos(f.a) * go,
      ay = Math.sin(f.a) * go * 0.7,
      w = stream.at(f.x, f.y),
      m = 90 * K;
    function away(d, reach, nx, ny) {
      if (d < reach) {
        var q = 1 - d / reach;
        ax += nx * q * 190;
        ay += ny * q * 190;
      }
    }
    ax += (f.home[0] * W - f.x) * 0.3;
    ay += (f.home[1] * H - f.y) * 0.3; // each keeps to its own part of the sea
    away(f.x, m, 1, 0);
    away(W - f.x, m, -1, 0);
    away(f.y, m, 0, 1);
    away(H - f.y - 66, m, 0, -1);
    walls.forEach(function (b) {
      var cx = Math.max(b[0], Math.min(b[0] + b[2], f.x)),
        cy = Math.max(b[1], Math.min(b[1] + b[3], f.y)),
        dx = f.x - cx,
        dy = f.y - cy,
        d = Math.hypot(dx, dy);
      if (d < 1) {
        dx = 0;
        dy = 1;
        d = 1;
        away(0, 1, 0, 1);
      }
      away(d, 165 * K, dx / d, dy / d);
    });
    foes.forEach(function (o) {
      if (o === f || o.on < 0.1) return;
      var dx = f.x - o.x,
        dy = f.y - o.y,
        d = Math.hypot(dx, dy) || 1;
      away(d, 230 * K, dx / d, dy / d);
    });
    var pull = 1 - Math.exp(-dt * 2.2);
    f.vx += (ax + (w[0] - 84) * 0.85 - f.vx) * pull;
    f.vy += (ay + w[1] * 0.85 - f.vy) * pull;
    var v = Math.hypot(f.vx, f.vy);
    if (v > 700) {
      f.vx *= 700 / v;
      f.vy *= 700 / v;
    }
    f.x = Math.max(16, Math.min(W - 16, f.x + f.vx * dt));
    f.y = Math.max(10, Math.min(H - 46 * K - 38, f.y + f.vy * dt));
    if (v > 8) {
      var to = Math.atan2(f.vy, f.vx),
        z = Math.atan2(Math.sin(to - f.a), Math.cos(to - f.a));
      f.a += z * dt * 1.1;
    }
  }
  function step(dt) {
    T += dt;
    tide(dt);
    foes.forEach(function (f, i) {
      swim(f, i, dt);
      if (f.on > 0.3) stream.push(f.x, f.y, f.vx * 1.6 + 30, f.vy * 1.6, 24 * K, 0.16);
    });
    var links = [];
    CHAINS.forEach(function (c) {
      c.forEach(function (i, k) {
        var f = foes[i];
        if (f && c[k + 1] !== undefined && f.link > 0)
          links.push({ a: i, b: c[k + 1], head: f.link, tail: f.tail, bend: small ? BEND[i] * 1.6 : BEND[i] });
      });
    });
    stream.set({
      src: foes.map(function (f) {
        return [f.x, f.y, (30 + 16 * f.beat) * K * f.on];
      }),
      links: links,
      whirls: foes.map(function (f, i) {
        return {
          x: f.x,
          y: f.y,
          r: (i === hit ? 50 : 46) * K,
          on: f.on * (1 + 0.25 * f.beat),
          vx: f.vx,
          vy: f.vy,
          turn: f.turn,
          hot: f.hot,
        };
      }),
      fields: foes.map(function (f, i) {
        return { x: f.x, y: f.y, r: 70 * K, spin: f.turn * f.on * (520 + 160 * Math.sin(T * 1.6 + f.n)) * (i === hit ? 1.3 : 1) };
      }),
    });
    stream.step(dt);
  }
  function draw() {
    stream.draw();
    Array.from(labs.children).forEach(function (l, i) {
      var f = foes[i],
        // measured again only when its words change: asking every frame lays the page out six times
        w = (l.wide ??= l.offsetWidth) / 2 + 8,
        x = Math.max(w, Math.min(W - w, f.x));
      l.style.opacity = Math.max(0, f.on * 1.6 - 0.6).toFixed(2);
      l.toggleAttribute('data-on', i === hit);
      l.toggleAttribute('data-caught', !!f.caught);
      l.style.setProperty('--c', f.caught ? 1 : f.hot.toFixed(3));
      var s = l.lastChild,
        say = f.caught ? 'Caught' : f.hot > 0.04 ? 'Catching' : NAMES[i][1];
      if (s.textContent !== say) {
        s.textContent = say;
        l.wide = undefined;
      }
      l.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (f.y + 46 * K).toFixed(1) + 'px) translate(-50%,0)';
    });
  }
  /* frames are asked for only while the sea is on screen, and never with reduced motion */
  function wake() {
    if (on || !ready || !seen || !W || calm.matches) return;
    on = true;
    onFrame(frame);
  }
  function frame(ts) {
    if (!seen || document.hidden || !W || calm.matches) {
      on = false;
      last = 0;
      return;
    }
    onFrame(frame);
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016,
      raw = last ? ts - last : 16;
    last = ts;
    frames++;
    if (raw > 26) slow++;
    if (frames === 90) {
      if (slow > 45) stream.thin();
      frames = slow = 0;
    }
    step(dt);
    draw();
  }
  function settle(n) {
    if (!W) return;
    for (var i = 0; i < n; i++) step(0.03);
    draw();
  }
  /* the same before it is first seen, a few steps at a time, so that the page can answer in between */
  function begin(n) {
    for (var i = 0; W && i < Math.min(n, 6); i++) step(0.03);
    if (n > 6) return after(() => begin(n - 6), 0);
    ready = true;
    hero.setAttribute('data-ready', '');
    draw();
    wake();
  }

  function spot(e) {
    var r = hero.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  function near(a, reach) {
    var best = -1,
      d = reach;
    foes.forEach(function (f, i) {
      var m = f.on > 0.4 && !f.caught ? Math.hypot(a[0] - f.x, a[1] - f.y) : 1e9;
      if (m < d) {
        d = m;
        best = i;
      }
    });
    return best;
  }
  function aim(h) {
    hit = h;
    hero.toggleAttribute('data-hit', h >= 0);
  }
  hero.addEventListener(
    'pointermove',
    function (e) {
      if (!stream || calm.matches) return;
      var a = spot(e),
        t = e.timeStamp;
      if (px && t > px[2]) {
        var dt = Math.max(8, t - px[2]) / 1000,
          vx = (a[0] - px[0]) / dt,
          vy = (a[1] - px[1]) / dt,
          m = Math.hypot(vx, vy),
          cap = Math.min(1, 620 / (m || 1));
        if (m > 12 && hit < 0) {
          stream.push(a[0], a[1], vx * cap * 1.25, vy * cap * 1.25, 66 * K, 0.85);
          if (m > 160 && T > (px[4] || 0)) {
            var s = -(px[3] || 1);
            stream.twist(a[0] - (vy / m) * 28 * s, a[1] + (vx / m) * 28 * s, Math.min(360, m * 0.45) * s, 42);
            px[3] = s;
            px[4] = T + 0.1;
          }
        }
      }
      px = [a[0], a[1], t, px && px[3], px && px[4]];
      if (e.pointerType !== 'touch') aim(e.target.closest('a,button,.shell') ? -1 : near(a, (hit < 0 ? 54 : 74) * K));
    },
    { signal },
  );
  /* caught: it holds together for a moment, all yellow, then the water takes it */
  function grab(f) {
    f.caught = 0.001;
    f.beat = 1;
    aim(-1);
    stream.twist(f.x, f.y, 620 * f.turn, 80 * K);
  }
  /* a finger cannot hover: a tap starts the same count, and the threat is held until it is done */
  hero.addEventListener(
    'pointerdown',
    function (e) {
      if (!stream || calm.matches || e.button || e.target.closest('a,button,.shell')) return;
      var a = spot(e);
      if (e.pointerType === 'touch') {
        aim(near(a, 60));
        px = null;
      }
      if (hit < 0 && !e.target.closest('[data-bank]')) stream.twist(a[0], a[1], Math.random() < 0.5 ? 560 : -560, 92 * K);
    },
    { signal },
  );
  hero.addEventListener(
    'pointerleave',
    function (e) {
      if (e.pointerType !== 'touch') aim(-1);
      px = null;
    },
    { signal },
  );

  try {
    var tiny = innerWidth < 700;
    stream = Stream(canvas, {
      count: tiny ? 42000 : Math.round(Math.max(90000, Math.min(200000, (innerWidth * innerHeight) / 8.4))),
      ink: '#aebcff',
      mark: '#ff6b5e',
      deep: '#ffa398',
      hot: '#ff6b5e',
      caught: '#ffcc00',
      whirl: tiny ? 380 : 560,
      run: tiny ? 220 : 420,
      speed: 84,
      alpha: 0.5,
      still: 0.5,
      give: 0.1,
      cell: tiny ? 7 : 9,
      restored: function () {
        if (calm.matches) settle(240);
      },
    });
  } catch (e) {
    console.warn('hero:', e);
  }
  if (!stream) hero.classList.add('flat');
  else {
    watch(ResizeObserver, function () {
      size();
      if (!ready) return;
      draw();
      wake();
    }).observe(hero);
    size();
    document.fonts.ready.then(size);
    begin(calm.matches ? 240 : 60);
  }
  watch(
    IntersectionObserver,
    function (es) {
      seen = es.at(-1).isIntersecting;
      wake();
    },
    { threshold: 0 },
  ).observe(hero);

  document.addEventListener('visibilitychange', wake, { signal });
  calm.addEventListener('change', wake, { signal });

  signal.addEventListener('abort', function () {
    canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  });
  return stop;
}

import { Stream } from './stream';

/* The data model as a channel of water. A threat is a small whirl that bleeds ink. The surface is a field
   of needles, one per system: each leans with the current, and turns red when the ink can reach it. The
   objective is a pair of smooth banks that bring the water to one place, and the rule is a net across it. */

var TAU = Math.PI * 2;
function ease(a, b, k) {
  return a + (b - a) * k;
}
function smooth(x) {
  x = x < 0 ? 0 : x > 1 ? 1 : x;
  return x * x * (3 - 2 * x);
}
export function Flume(o) {
  var stream = Stream(o.canvas, Object.assign({ banks: solids }, o.stream));
  if (!stream) return null;
  var c = o.over,
    g = c.getContext('2d'),
    L = null,
    W = 0,
    H = 0,
    T = 0,
    px = null,
    grab = null,
    full = 0,
    turn = 0,
    blank = false; // the lines' canvas was cleared and nothing has been drawn on it since
  var now = { ink: 0, link: 0, wall: 0, log: 0, veil: 0, wedge: 0, sieve: 0, alert: 0, back: 0 },
    to = Object.assign({}, now),
    stones = [],
    pins = [];
  function size() {
    if (!stream.size()) return;
    W = stream.w;
    H = stream.h;
    var k = Math.min(devicePixelRatio || 1, 2);
    c.width = Math.round(W * k);
    c.height = Math.round(H * k);
    blank = false;
    g.setTransform(k, 0, 0, k, 0, 0);
    L = o.layout(W, H);
    stones = L.stones.map(function (p, i) {
      return { x: p[0], y: p[1], hx: p[0], hy: p[1], vx: 0, vy: 0, r: L.r, n: i * 2.4, turn: i % 2 ? -1 : 1 };
    });
    plant();
    stream.banks();
    send();
  }
  /* the systems: two kinds, so two patterns, with open water between them */
  function plant() {
    pins = [];
    L.zones.forEach(function (z, n) {
      var d = L.pin * (n ? 1 : 1.18),
        cols = Math.floor(z[2] / d),
        rows = Math.floor(z[3] / d),
        x0 = z[0] + (z[2] - (cols - 1) * d) / 2,
        y0 = z[1] + (z[3] - (rows - 1) * d) / 2,
        i,
        j;
      for (i = 0; i < cols; i++)
        for (j = 0; j < rows; j++) {
          var x = x0 + i * d,
            y = y0 + (j + (n && i % 2 ? 0.5 : 0)) * d;
          if (y < z[1] + z[3]) pins.push({ x: x, y: y, a: 0, w: 0, hot: 0, aim: 0, at: (x - L.zones[0][0]) / (L.net.x - L.zones[0][0]) });
        }
    });
  }
  /* how far a bank reaches into the water at x */
  function depth(x) {
    var b = L.bank;
    return b.y0 * smooth((x - b.x0) / (b.x1 - b.x0)) * (1 - smooth((x - b.x2) / (b.x3 - b.x2)));
  }
  function bank(q, up, s, close) {
    var b = L.bank,
      x,
      Y = function (y) {
        return up ? y : H - y;
      };
    q.beginPath();
    q.moveTo(b.x0, Y(-3));
    for (x = b.x0; x <= b.x3; x += 6) q.lineTo(x, Y(depth(x) * s - 3 * (1 - s)));
    if (close) {
      q.lineTo(b.x3, Y(-9));
      q.lineTo(b.x0, Y(-9));
      q.closePath();
    }
  }
  function solids(q) {
    if (!L || now.wedge < 0.02) return;
    q.fillStyle = '#000';
    bank(q, true, now.wedge, true);
    q.fill();
    bank(q, false, now.wedge, true);
    q.fill();
  }
  function belly() {
    return now.sieve * (7 + 24 * full + Math.sin(T * 1.7) * 2.5) * L.k;
  }
  function net(y) {
    var n = L.net,
      m = ((y - n.y0) / (n.y1 - n.y0)) * 2 - 1;
    return n.x + belly() * Math.max(0, 1 - m * m);
  }
  function send() {
    var n = L.net,
      up = now.sieve > 0.8 && !to.back;
    stream.set({
      src: to.back
        ? [[n.x - 6, (n.y0 + n.y1) / 2, 30 * L.k]]
        : stones.map(function (s) {
            return [s.x, s.y, now.ink > 0.4 ? s.r * 0.95 : 0];
          }),
      whirls: stones.map(function (s) {
        return { x: s.x, y: s.y, r: s.r, on: now.ink, vx: s.vx, vy: s.vy, turn: s.turn };
      }),
      links: now.link > 0.02 ? [{ a: 0, b: 1, head: now.link, tail: 0, bend: L.bend }] : [],
      fields: stones
        .map(function (s, i) {
          return { x: s.x, y: s.y, r: s.r * 1.5, spin: s.turn * now.ink * (520 + 160 * Math.sin(T * 1.7 + s.n)) };
        })
        .concat(now.sieve > 0.1 ? [{ x: n.x, y: n.y0, y1: n.y1, r: 9 * L.k, slow: 2.4 * now.sieve }] : []),
      gate: [n.x, n.y0, n.y1, up ? 1 : 0],
      sag: belly(),
      pile: up ? 5 + 26 * L.k * full : 0,
      veil: to.veil,
      vis: L.zones.map(function (z) {
        return [z[0] + z[2] / 2, z[1] + z[3] / 2, z[2] / 2, z[3] / 2];
      }),
      dir: to.back ? -1 : 1,
    });
  }
  /* can the ink reach this spot? Follow the water back from it, and see whether it comes from a threat */
  function reached(p) {
    var x = p.x,
      y = p.y,
      i,
      j;
    for (i = 0; i < 16; i++) {
      for (j = 0; j < stones.length; j++) if (Math.hypot(x - stones[j].x, y - stones[j].y) < stones[j].r * 1.15) return 1 - i / 22;
      var v = stream.at(x, y);
      x -= v[0] * 0.13;
      y -= v[1] * 0.13;
      if (x < 0) return 0;
    }
    return 0;
  }
  function step(dt) {
    if (!L) return;
    T += dt;
    var moved = false;
    Object.keys(now).forEach(function (k) {
      var was = now[k];
      now[k] = ease(was, to[k], 1 - Math.exp(-dt * 3.4));
      if (Math.abs(now[k] - to[k]) < 0.004) now[k] = to[k];
      if (now[k] !== was && k === 'wedge') moved = true;
    });
    /* the threats are moored: the water rocks them, and a pull brings them back */
    stones.forEach(function (s) {
      if (grab === s) {
        s.vx = s.vy = 0;
        return;
      }
      var w = stream.at(s.x - s.r - 10, s.y),
        a = (s.hx - s.x) * 9 - s.vx * 2.6 + (w[0] - 50) * 0.5,
        b = (s.hy - s.y) * 9 - s.vy * 2.6 + w[1] * 1.2 + Math.sin(T * 1.3 + s.n) * 26;
      s.vx += a * dt;
      s.vy += b * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    });
    if (now.wall > 0.02) {
      turn = (turn + 1) % 6;
      var k = 1 - Math.exp(-dt * 5);
      pins.forEach(function (p, i) {
        if (i % 6 === turn) p.aim = now.ink > 0.5 && !to.back ? reached(p) : 0;
        p.hot += (p.aim - p.hot) * k;
        var v = stream.at(p.x, p.y),
          a = Math.atan2(v[1], v[0]),
          d = Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a));
        p.w += (d * 60 - p.w * 9) * dt;
        p.a += p.w * dt;
      });
    }
    if (moved) stream.banks();
    full = now.sieve > 0.8 && !to.back ? Math.min(1, full + dt / 7) : Math.max(0, full - dt * 2);
    send();
    stream.step(dt);
  }
  function needles() {
    if (now.wall < 0.02) return;
    var len = L.pin * 0.46,
      soft = 1 - 0.5 * Math.max(now.wedge, now.log * 0.6);
    [0, 1].forEach(function (red) {
      g.strokeStyle = g.fillStyle = red ? o.foe : o.line;
      g.lineWidth = red ? 2 : 1.5;
      g.globalAlpha = red ? 1 : soft;
      g.beginPath();
      pins.forEach(function (p) {
        var s = smooth(now.wall * 2.2 - p.at * 1.2);
        if (
          p.hot > 0.3 !== !!red ||
          s < 0.05 ||
          (now.wedge > 0.1 && (p.y < depth(p.x) * now.wedge + 7 || H - p.y < depth(p.x) * now.wedge + 7))
        )
          return;
        var l = len * s;
        g.moveTo(p.x, p.y);
        g.lineTo(p.x + Math.cos(p.a) * l, p.y + Math.sin(p.a) * l);
        g.moveTo(p.x + 2.2 * s, p.y);
        g.arc(p.x, p.y, 2.2 * s, 0, TAU);
      });
      g.stroke();
      g.globalAlpha = 1;
    });
  }
  function mesh() {
    var t = now.sieve,
      n = L.net,
      N = L.knots,
      d = (n.y1 - n.y0) / N,
      gap = 11 * L.k,
      lit = now.alert,
      i;
    if (t < 0.02) return;
    function at(i, b) {
      var y = n.y0 + d * (i + (b ? 0.5 : 0));
      return [net(y) + (b ? gap : 0), y];
    }
    g.globalAlpha = t;
    g.strokeStyle = o.line;
    g.lineWidth = 1.2;
    g.beginPath();
    for (i = 0; i < N; i++) {
      var a = at(i),
        b = at(i, 1),
        e = at(i + 1);
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.lineTo(e[0], e[1]);
      g.moveTo(a[0], a[1]);
      g.lineTo(e[0], e[1]);
      if (i < N - 1) {
        var f = at(i + 1, 1);
        g.moveTo(b[0], b[1]);
        g.lineTo(f[0], f[1]);
      }
    }
    g.stroke();
    for (i = 0; i <= N; i++) {
      var p = at(i),
        r = (2.6 + 2.2 * lit * (0.8 + 0.2 * Math.sin(T * 5 + i))) * Math.max(0.8, L.k);
      g.beginPath();
      g.arc(p[0], p[1], r, 0, TAU);
      g.fillStyle = lit > 0.5 ? o.lit : '#fff';
      g.fill();
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  function draw() {
    if (!L) return;
    // needles, banks, corners and net: while the water has none of them, the canvas over it is left alone
    var lines = now.wall >= 0.02 || now.wedge > 0.02 || now.log > 0.02 || now.sieve >= 0.02;
    if (lines || !blank) g.clearRect(0, 0, W, H);
    blank = !lines;
    needles();
    stream.draw();
    g.strokeStyle = o.line;
    /* the banks, as the lines of a chart: the water's edge first, then fainter steps inland */
    if (now.wedge > 0.02)
      [1, 0.83, 0.67, 0.52, 0.38, 0.25].forEach(function (s, i) {
        g.lineWidth = i ? 1.1 : 2;
        g.globalAlpha = now.wedge * (i ? 0.62 - i * 0.08 : 1);
        [true, false].forEach(function (up) {
          bank(g, up, s * now.wedge);
          g.stroke();
        });
      });
    g.globalAlpha = 1;
    if (now.log > 0.02) {
      g.globalAlpha = now.log;
      g.lineWidth = 1.5;
      L.zones.forEach(function (z) {
        var a = 16;
        [
          [0, 0, 1, 1],
          [1, 0, -1, 1],
          [0, 1, 1, -1],
          [1, 1, -1, -1],
        ].forEach(function (q) {
          var x = z[0] + q[0] * z[2],
            y = z[1] + q[1] * z[3];
          g.beginPath();
          g.moveTo(x + q[2] * a, y);
          g.lineTo(x, y);
          g.lineTo(x, y + q[3] * a);
          g.stroke();
        });
      });
      g.globalAlpha = 1;
    }
    mesh();
  }
  function near(x, y) {
    return now.ink > 0.5
      ? stones.find(function (s) {
          return Math.hypot(x - s.x, y - s.y) < s.r + 8;
        })
      : null;
  }
  return {
    size: size,
    step: step,
    draw: draw,
    near: near,
    stream: stream,
    get L() {
      return L;
    },
    get now() {
      return now;
    },
    get stones() {
      return stones;
    },
    get full() {
      return full;
    },
    get held() {
      return grab;
    },
    get reach() {
      return pins.filter(function (p) {
        return p.hot > 0.3;
      }).length;
    },
    set: function (s, jump) {
      Object.keys(to).forEach(function (k) {
        to[k] = s[k] || 0;
      });
      if (jump) {
        Object.assign(now, to);
        if (L) stream.banks();
      }
    },
    move: function (x, y, t) {
      if (grab) {
        grab.x = Math.max(grab.r, Math.min(W - grab.r, x));
        grab.y = Math.max(grab.r, Math.min(H - grab.r, y));
      }
      if (px && t > px[2]) {
        var dt = Math.max(8, t - px[2]) / 1000,
          vx = (x - px[0]) / dt,
          vy = (y - px[1]) / dt,
          m = Math.hypot(vx, vy),
          cap = Math.min(1, 460 / (m || 1));
        if (m > 12) stream.push(x, y, vx * cap, vy * cap, 52, 0.75);
      }
      px = [x, y, t];
    },
    take: function (s) {
      grab = s;
    },
    drop: function () {
      grab = null;
    },
    leave: function () {
      px = null;
    },
  };
}

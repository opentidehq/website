import { escapeHtml } from '@/lib/site/tint';
import { questions } from './questions';
import { scope } from './scope';

/* The questions a repository of linked detections can answer. Counts are a labelled sample. */
export function mountOutcomes(root) {
  const { signal, watch, onFrame, after, stop } = scope();

  var $ = function (s, r) {
      return (r || root).querySelector(s);
    },
    $$ = function (s, r) {
      return Array.from((r || root).querySelectorAll(s));
    },
    esc = escapeHtml,
    calm = matchMedia('(prefers-reduced-motion:reduce)');
  function rnd(s) {
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  /* a canvas that covers its box and draws while it is on screen. A `draw` that returns false says nothing moves
     any more: no frames are asked for until something calls `wake` */
  function sheet(box, draw, o) {
    var c = document.createElement('canvas'),
      g = c.getContext('2d'),
      st = { w: 0, h: 0, seen: false },
      last = 0,
      beat = 0, // the length of the frame it came to rest in, for the first frame after it
      again = false;
    c.className = 'ink';
    c.setAttribute('aria-hidden', 'true');
    box.appendChild(c);
    function size() {
      var d = Math.min(2, devicePixelRatio || 1),
        r = c.getBoundingClientRect();
      if (!r.width) return;
      st.w = r.width;
      st.h = r.height;
      c.width = Math.round(r.width * d);
      c.height = Math.round(r.height * d);
      g.setTransform(d, 0, 0, d, 0, 0);
      if (o && o.size) o.size(st);
      draw(g, st, 0);
      st.stir();
    }
    function loop(t) {
      if (!st.seen || document.hidden) {
        last = beat = 0;
        st.on = false;
        return;
      }
      var dt = last ? Math.min(0.04, (t - last) / 1000) : beat || 0.016;
      last = t;
      again = false;
      if (draw(g, st, dt) === false && !again) {
        st.on = false;
        last = 0;
        beat = dt;
      } else onFrame(loop);
    }
    st.wake = function () {
      again = true;
      if (st.seen && !st.on && !calm.matches) {
        st.on = true;
        onFrame(loop);
      } else if (calm.matches) draw(g, st, 0);
    };
    /* for what only a moving picture shows: with reduced motion it waits for the next still one */
    st.stir = function () {
      if (!calm.matches) st.wake();
    };
    st.run = function (sec) {
      for (var i = 0; i < sec * 60; i++) draw(g, st, 1 / 60);
    };
    watch(ResizeObserver, size).observe(box);
    watch(
      IntersectionObserver,
      function (e) {
        st.seen = e.at(-1).isIntersecting;
        if (st.seen && o && o.enter) o.enter();
        if (!st.seen) beat = 0;
        st.wake();
      },
      { threshold: 0.15 },
    ).observe(box);
    document.addEventListener(
      'visibilitychange',
      function () {
        if (document.hidden) beat = 0;
        st.wake();
      },
      { signal },
    );
    // a browser short of memory may wipe a canvas, and one at rest has to draw it again
    c.addEventListener('contextrestored', size, { signal });
    size();
    return st;
  }
  var INK = '#001489',
    SUN = '#ffcc00',
    RED = '#ff6b5e';

  /* which techniques have a rule: the matrix and the attacker's card show the same repository */
  var cover = { st: {}, add: function () {}, on: [] };
  function changed() {
    cover.on.forEach(function (f) {
      f();
    });
  }
  /* every ATT&CK technique, one column per tactic. Attacker steps fall beside the techniques, red. When a step
     comes to its technique and a rule runs there, the rule reaches out, the step lands on it, turns yellow and
     is taken in. With no rule nothing reaches out: the step falls on, still red, to the pile on the floor. A
     step never goes through a rule: while one is out, only steps that a rule higher up takes may follow. */
  import('@/lib/home/attack.json')
    .then(function (m) {
      return m.default;
    })
    .then(function (A) {
      var m = $('[data-matrix]'),
        out = $('[data-matrix-read]'),
        tally = $('[data-tally]'),
        r = rnd(21),
        st = {},
        W = {
          'Initial Access': 0.4,
          Execution: 0.42,
          Persistence: 0.3,
          'Privilege Escalation': 0.34,
          'Credential Access': 0.55,
          'Lateral Movement': 0.4,
          Impact: 0.2,
          'Command and Control': 0.24,
          Stealth: 0.26,
        };
      A.forEach(function (t) {
        t[1].forEach(function (x) {
          if (st[x[0]]) return;
          var v = r(),
            w = W[t[0]] || 0.08;
          st[x[0]] = v < w ? 'on' : v < w + 0.11 ? 'gap' : 'no';
        });
      });
      ['T1003', 'T1190'].forEach(function (k) {
        st[k] = 'on';
      });
      var grid = document.createElement('div');
      grid.className = 'cells';
      grid.innerHTML = A.map(function (t) {
        return (
          '<div>' +
          t[1]
            .map(function (x) {
              return (
                '<i class="' + st[x[0]] + '" data-k="' + x[0] + '" data-x="' + esc(x[0] + ' ' + x[1]) + '" data-t="' + esc(t[0]) + '"></i>'
              );
            })
            .join('') +
          '</div>'
        );
      }).join('');
      m.appendChild(grid);
      function count(k) {
        return Object.keys(st).filter(function (x) {
          return st[x] === k;
        }).length;
      }
      function rest() {
        var on = count('on'),
          gap = count('gap');
        m.setAttribute(
          'aria-label',
          'ATT&CK techniques by tactic, ' + on + ' with a rule and ' + gap + ' with a threat but no rule, in a sample repository',
        );
        var open = A.map(function (t) {
          return {
            name: t[0],
            share:
              t[1].filter(function (x) {
                return st[x[0]] === 'on';
              }).length / t[1].length,
          };
        }).sort(function (a, b) {
          return a.share - b.share;
        });
        return (
          'Blindest here: <b>' +
          esc(open[0].name) +
          '</b> and <b>' +
          esc(open[1].name) +
          '</b>. In this sample, ' +
          on +
          ' techniques have a rule and ' +
          gap +
          ' have a threat that nothing catches yet. Click a technique to add a rule.'
        );
      }
      m.setAttribute('role', 'img');
      out.innerHTML = rest();
      function say(i, add) {
        out.innerHTML =
          '<b>' +
          esc(i.getAttribute('data-x')) +
          '</b>, ' +
          esc(i.getAttribute('data-t')) +
          '. ' +
          (add
            ? 'Now a rule runs for it, and catches the next step.'
            : {
                on: 'A rule runs for it.',
                gap: 'The threat is written down. No rule catches it. Click to add one.',
                no: 'Nothing written yet. Click to add a rule.',
              }[i.className]);
      }
      grid.addEventListener(
        'pointerover',
        function (e) {
          var i = e.target.closest('i');
          if (i) say(i);
        },
        { signal },
      );
      grid.addEventListener(
        'pointerleave',
        function () {
          out.innerHTML = rest();
        },
        { signal },
      );
      grid.addEventListener(
        'click',
        function (e) {
          var i = e.target.closest('i');
          if (!i || i.className === 'on') return;
          add(i.getAttribute('data-k'));
          say(i, true);
        },
        { signal },
      );
      function add(k) {
        st[k] = 'on';
        $$('[data-k="' + k + '"]', grid).forEach(function (x) {
          x.className = 'on';
        });
        layout();
        cols.forEach(function (c) {
          c.cells.forEach(function (q, i) {
            if (q.k !== k) return;
            c.want = i;
            drop(c);
          });
        });
        changed();
      }
      cover.st = st;
      cover.add = add;
      changed();

      var cols = [],
        P = [],
        rings = [],
        fading = [],
        caught = 0,
        past = 0,
        next = 0,
        now = 0,
        R = rnd(8),
        D = 5,
        ROW = 5.7,
        EVERY = 0.04,
        REACH = 0.13, // seconds a rule takes to reach out
        HOLD = 0.85, // seconds it holds a step before it draws back
        ROWS = 7,
        per = 2;
      function layout() {
        var b = m.getBoundingClientRect(),
          old = cols;
        cols = Array.from(grid.children).map(function (d, n) {
          var q = d.getBoundingClientRect(),
            was = old[n],
            arm = parseFloat(getComputedStyle(d.firstElementChild, '::after').width);
          return {
            x: q.left - b.left,
            w: q.width,
            arm: arm,
            lane: q.left - b.left + (arm + q.width) / 2 + 0.5,
            last: was ? was.last : -1,
            busy: was ? was.busy : [],
            want: was ? was.want : -1,
            pile: was ? was.pile : [],
            cells: Array.from(d.children).map(function (i, k) {
              var c = i.getBoundingClientRect();
              return {
                k: i.getAttribute('data-k'),
                y: c.top - b.top,
                h: c.height,
                on: i.className === 'on',
                out: was ? was.cells[k].out : 0,
                until: was ? was.cells[k].until : 0,
                hit: was ? was.cells[k].hit : 0,
              };
            }),
          };
        });
        D = cols[0].w > 32 ? 7 : 5;
        ROW = D + 0.7;
        per = Math.max(2, Math.floor((cols[0].w + 1) / (D + 1)));
      }
      function spot(c, i) {
        return c.x + D / 2 + ((i % per) * (c.w - D)) / (per - 1);
      }
      function drop(c) {
        c.busy = c.busy.filter(function (b) {
          return b.end > now;
        });
        // every step of a tactic falls at the same speed, so who meets a rule that is out is known at the start.
        // One that would waits for its turn, so that techniques come up equally often
        if (c.want < 0) c.want = Math.floor(R() * c.cells.length);
        var k = c.want,
          held = c.cells[k].on,
          clear = c.busy.every(function (b) {
            return held && k < b.k - 1;
          });
        // the step ahead must be past the rule before it starts to reach out
        if (now < c.last + (held ? 0.34 : 0.16) || !clear) return;
        c.want = -1;
        c.last = now;
        if (held) c.busy.push({ k: k, end: now + REACH * 2 + HOLD + 0.1 });
        P.push({ c: cols.indexOf(c), k: k, y: -D, v: 90, held: held, at: 0 });
      }
      function step(S, dt) {
        var floor = S.h - 1,
          stay = per * ROWS * EVERY * cols.length * 1.15;
        now += dt;
        next -= dt;
        while (next <= 0) {
          next += EVERY * (0.5 + R());
          drop(cols[Math.floor(R() * cols.length)]);
        }
        P = P.filter(function (p) {
          var c = cols[p.c],
            q = c.cells[p.k],
            rest = q.y + 1 - D / 2;
          if (p.at) {
            // on the rule: a small bounce, a rest, then the rule takes it in
            if (now > q.until - 0.12) p.y += (q.y + q.h / 2 - p.y) * Math.min(1, dt * 26);
            else {
              p.v += 700 * dt;
              p.y += p.v * dt;
              if (p.y > rest) {
                p.y = rest;
                p.v = p.v > 60 ? p.v * -0.3 : 0;
              }
            }
            return now < q.until;
          }
          p.v += (380 - p.v * 1.9) * dt;
          p.y += p.v * dt;
          if (p.held && !q.until && p.y > rest - p.v * REACH * 1.25) q.until = Infinity;
          if (p.held && p.y >= rest) {
            p.at = now;
            p.y = rest;
            p.v *= -0.3;
            q.until = now + HOLD;
            q.hit = 1;
            rings.push({ x: c.lane, y: rest, t: 0 });
            caught++;
            return true;
          }
          if (!p.held && !p.met && p.y >= q.y + q.h / 2) {
            p.met = true;
            q.hit = 1;
          }
          if (p.y < floor - D / 2 - Math.floor(c.pile.length / per) * ROW) return true;
          past++;
          c.pile.push({ x: c.lane, y: p.y, v: p.v, since: now });
          return false;
        });
        cols.forEach(function (c) {
          c.cells.forEach(function (q) {
            if (q.until && now >= q.until) q.until = 0;
            q.out = Math.max(0, Math.min(1, q.out + ((q.until ? 1 : -1) * dt) / REACH));
            q.hit = q.hit > 0.02 ? q.hit * Math.exp(-dt * (q.on ? 9 : 1.7)) : 0;
          });
          if (c.pile.length >= per && (now - c.pile[0].since > stay || c.pile.length > per * ROWS))
            c.pile.splice(0, per).forEach(function (p) {
              fading.push({ x: p.x, y: p.y, a: 1 });
            });
          c.pile.forEach(function (p, i) {
            var to = floor - D / 2 - 1 - Math.floor(i / per) * ROW;
            p.x += (spot(c, i) - p.x) * Math.min(1, dt * 14);
            p.v += 640 * dt;
            p.y += p.v * dt;
            if (p.y > to) {
              p.y = to;
              p.v = p.v > 100 ? p.v * -0.22 : 0;
            }
          });
        });
        rings = rings.filter(function (p) {
          return (p.t += dt / 0.4) < 1;
        });
        fading = fading.filter(function (p) {
          return (p.a -= dt * 2.5) > 0;
        });
      }
      /* all the dots of one colour, as one path */
      function dots(g, color, draw) {
        g.fillStyle = color;
        g.beginPath();
        draw(function (x, y) {
          g.moveTo(x + D / 2, y);
          g.arc(x, y, D / 2, 0, 7);
        });
        g.fill();
      }
      function paint(g, S) {
        g.clearRect(0, 0, S.w, S.h);
        cols.forEach(function (c) {
          g.fillStyle = 'rgba(174,188,255,.7)';
          g.fillRect(c.x, S.h - 1, c.w, 1);
          c.cells.forEach(function (q) {
            if (q.on || !q.hit) return;
            g.globalAlpha = q.hit;
            g.fillStyle = RED;
            g.fillRect(c.x, q.y + 1, c.arm, q.h - 2);
            g.globalAlpha = 1;
          });
        });
        fading.forEach(function (p) {
          g.globalAlpha = p.a;
          dots(g, RED, function (dot) {
            dot(p.x, p.y);
          });
        });
        g.globalAlpha = 1;
        dots(g, RED, function (dot) {
          cols.forEach(function (c) {
            c.pile.forEach(function (p) {
              dot(p.x, p.y);
            });
          });
          P.forEach(function (p) {
            if (!p.at) dot(cols[p.c].lane, p.y);
          });
        });
        g.fillStyle = SUN;
        cols.forEach(function (c) {
          c.cells.forEach(function (q) {
            if (!q.out) return;
            var o = 1 - Math.pow(1 - q.out, 3);
            g.fillRect(c.x + c.arm - 1, q.y + 1, (c.w - c.arm + 1) * o, q.h - 2);
            if (!q.hit) return;
            g.globalAlpha = q.hit;
            g.fillStyle = '#fff';
            g.fillRect(c.x, q.y + 1, c.w, q.h - 2);
            g.globalAlpha = 1;
            g.fillStyle = SUN;
          });
        });
        dots(g, SUN, function (dot) {
          P.forEach(function (p) {
            if (p.at) dot(cols[p.c].lane, p.y);
          });
        });
        g.strokeStyle = SUN;
        g.lineWidth = 1.5;
        rings.forEach(function (p) {
          g.globalAlpha = 1 - p.t;
          g.beginPath();
          g.arc(p.x, p.y, D / 2 + D * 1.7 * (1 - Math.pow(1 - p.t, 3)), 0, 7);
          g.stroke();
        });
        g.globalAlpha = 1;
        if (tally.n !== caught + past) {
          tally.n = caught + past;
          tally.children[0].firstChild.textContent = caught;
          tally.children[1].firstChild.textContent = past;
        }
      }
      sheet(
        m,
        function (g, S, dt) {
          if (!cols.length || !S.w) return;
          // with reduced motion the picture is the same rain, held still after a while
          if (calm.matches) while (now < 20) step(S, 1 / 60);
          else if (dt) step(S, dt);
          paint(g, S);
        },
        { size: layout },
      );
    });

  /* the alert budget: thirty days, one point for each alert. They fall into place; drag the line. */
  (function () {
    var b = $('[data-bars]'),
      out = $('[data-bars-read]'),
      big = $('[data-days]'),
      r = rnd(5),
      D = [],
      E = [],
      i,
      cap = 5,
      ver = 0,
      MAX = 42,
      days = [],
      away = [],
      started = false;
    for (i = 0; i < 30; i++) {
      var base = Math.floor(r() * 3),
        night = i % 7 === 2 || i % 7 === 5 ? 18 + Math.floor(r() * 20) : 0;
      D.push(base + night);
      E.push(base + (night && r() > 0.6 ? 1 : 0));
      days.push([]);
    }
    b.innerHTML =
      '<div class="cap"><button type="button" role="slider" aria-label="Alert budget a day" aria-valuemin="1" aria-valuemax="40"></button></div>';
    var knob = $('button', b),
      R = rnd(17);
    function text() {
      var S = ver ? E : D,
        sum = S.reduce(function (a, c) {
          return a + c;
        }, 0),
        peak = Math.max.apply(null, S),
        over = S.filter(function (x) {
          return x > cap;
        }).length;
      b.style.setProperty('--cap', cap);
      knob.textContent = 'Budget: ' + cap + ' a day';
      knob.setAttribute('aria-valuenow', cap);
      knob.setAttribute('aria-valuetext', cap + ' alerts a day, ' + (over ? 'exceeded on ' + over + ' days' : 'never exceeded'));
      $$('[data-ver]').forEach(function (x) {
        x.setAttribute('aria-pressed', String(+x.getAttribute('data-ver') === ver));
      });
      big.textContent = over;
      var t = (sum / 30).toFixed(1) + ' alerts a day, ' + peak + ' at worst';
      out.innerHTML = over
        ? '<b>Over budget on ' + over + ' of 30 days.</b> ' + t + '.'
        : '<b>Within budget.</b> ' + t + '.' + (ver ? ' The nightly inventory scan was the noise.' : '');
    }
    function fill() {
      // send each day towards its count: new points drop in, spare ones are thrown out
      if (!started) return;
      var S = ver ? E : D;
      days.forEach(function (d, n) {
        while (d.length > S[n]) {
          var p = d.pop();
          away.push({ n: n, x: 0, y: p.y, v: 60 + R() * 170, u: (R() - 0.5) * 220, a: 1 });
        }
        for (var k = d.length; d.length < S[n]; )
          d.push({ y: 1.05 + 0.04 * (d.length - k), v: 0, wait: n * 0.022 + (d.length - k) * 0.012, unit: 1 });
      });
      view.wake();
    }
    var view = sheet(
      b,
      function (g, S, dt) {
        g.clearRect(0, 0, S.w, S.h);
        var u = S.h / MAX,
          w = S.w / 30,
          rad = Math.min(u, w) * 0.43,
          moving = false;
        g.lineWidth = 1;
        days.forEach(function (d, n) {
          var x = (n + 0.5) * w;
          d.forEach(function (p, k) {
            if (p.unit) {
              p.y *= S.h;
              p.unit = 0;
            }
            if (calm.matches) {
              p.y = k * u;
              p.wait = 0;
            }
            if (p.wait > 0) {
              p.wait -= dt;
              moving = true;
              return;
            }
            var was = p.y;
            p.v -= 1500 * dt;
            p.y += p.v * dt;
            var floor = Math.max(k * u, k ? Math.min(d[k - 1].y + u, 1e4) : 0);
            if (p.y < floor) {
              p.y = floor;
              p.v = p.v < -60 ? -p.v * 0.26 : 0;
            }
            if (p.v || p.y !== was) moving = true;
            var hot = k + 1 > cap;
            g.beginPath();
            g.arc(x, S.h - p.y - u / 2, rad - (hot ? 0.5 : 0), 0, 7);
            g.fillStyle = hot ? SUN : INK;
            g.fill();
            if (hot) {
              g.strokeStyle = INK;
              g.stroke();
            }
          });
          g.fillStyle = 'rgba(0,20,137,.35)';
          g.fillRect(x - 0.5, S.h - 4, 1, 4);
        });
        away = away.filter(function (p) {
          p.v -= 900 * dt;
          p.y += p.v * dt;
          p.x += p.u * dt;
          p.a -= dt * 0.9;
          if (p.a <= 0 || p.y < -40) return false;
          g.globalAlpha = Math.min(1, p.a * 2);
          g.fillStyle = SUN;
          g.strokeStyle = INK;
          g.beginPath();
          g.arc((p.n + 0.5) * w + p.x, S.h - p.y, rad - 0.5, 0, 7);
          g.fill();
          g.stroke();
          g.globalAlpha = 1;
          return true;
        });
        return moving || away.length > 0;
      },
      {
        enter: function () {
          if (!started) {
            started = true;
            fill();
          }
        },
      },
    );
    if (calm.matches) {
      started = true;
      fill();
    }
    function to(v) {
      v = Math.max(1, Math.min(40, Math.round(v)));
      if (v !== cap) {
        cap = v;
        text();
        view.wake();
      }
    }
    function drag(e) {
      var q = b.getBoundingClientRect();
      to(((q.bottom - e.clientY) / q.height) * MAX);
    }
    b.addEventListener(
      'pointerdown',
      function (e) {
        if (e.button) return;
        b.setPointerCapture(e.pointerId);
        b.dragging = true;
        drag(e);
      },
      { signal },
    );
    b.addEventListener(
      'pointermove',
      function (e) {
        if (b.dragging) drag(e);
      },
      { signal },
    );
    ['pointerup', 'pointercancel'].forEach(function (n) {
      b.addEventListener(
        n,
        function () {
          b.dragging = false;
        },
        { signal },
      );
    });
    knob.addEventListener(
      'keydown',
      function (e) {
        var d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[e.key];
        if (d) {
          e.preventDefault();
          to(cap + d);
        }
      },
      { signal },
    );
    $$('[data-ver]').forEach(function (x) {
      x.addEventListener(
        'click',
        function () {
          ver = +x.getAttribute('data-ver');
          text();
          fill();
        },
        { signal },
      );
    });
    text();
  })();

  /* drift: every field of a rule is tied to the same field on the tenant. Change one and its string lets go. */
  (function () {
    var box = $('[data-drift]'),
      out = $('[data-drift-read]'),
      rows = $$('.twin-r', box),
      live = false,
      last = 0,
      seen = false,
      auto = 0;
    var S = rows.map(function (r) {
      var g = $('svg', r);
      g.innerHTML = "<path/><path/><circle r='4'/><circle r='4'/>";
      return {
        row: r,
        name: $('.k', r).textContent,
        want: $('b', r).textContent,
        other: r.getAttribute('data-other'),
        btn: $('button', r),
        p: $$('path', g),
        c: $$('circle', g),
        g: g,
        off: 0,
        gap: 0,
        vg: 0,
        a: 0,
        va: 0,
      };
    });
    function put(s) {
      var w = s.w,
        y = 25,
        l = 5,
        r = w - 5,
        m = (l + r) / 2,
        half = (m - l - 9) * Math.max(0, Math.min(1, s.gap)),
        a = s.a,
        f = function (v) {
          return v.toFixed(1);
        };
      s.p[0].setAttribute('d', 'M' + l + ' ' + y + 'Q' + f((l + m - half) / 2) + ' ' + f(y + a * 1.2) + ' ' + f(m - half) + ' ' + f(y + a));
      s.p[1].setAttribute(
        'd',
        'M' + f(r) + ' ' + y + 'Q' + f((r + m + half) / 2) + ' ' + f(y + a * 1.2) + ' ' + f(m + half) + ' ' + f(y + a),
      );
      s.c[0].setAttribute('cx', l);
      s.c[1].setAttribute('cx', r);
      s.c[0].setAttribute('cy', y);
      s.c[1].setAttribute('cy', y);
    }
    function step(s, dt) {
      s.vg += ((s.off - s.gap) * 150 - s.vg * 17) * dt;
      s.gap += s.vg * dt;
      s.va += (-s.a * 1500 - s.va * 9) * dt;
      s.a += s.va * dt;
      return Math.abs(s.off - s.gap) + Math.abs(s.vg) * 0.05 + Math.abs(s.a) + Math.abs(s.va) * 0.01 > 0.02;
    }
    function loop(t) {
      var dt = last ? Math.min(0.032, (t - last) / 1000) : 0.016,
        more = false;
      last = t;
      S.forEach(function (s) {
        var moves = false;
        for (var i = 0; i < 4; i++) if (step(s, dt / 4)) moves = true;
        // a string at rest is drawn once more, in its place, and then left alone
        if (moves || s.moved) put(s);
        s.moved = moves;
        if (moves) more = true;
      });
      if (more) onFrame(loop);
      else {
        live = false;
        last = 0;
      }
    }
    function tell() {
      var d = S.filter(function (s) {
        return s.off;
      });
      out.innerHTML = !d.length
        ? '<b>No drift.</b> The tenant runs what the repository says.'
        : '<b>' +
          (d.length === 1 ? 'One field moved.' : d.length + ' fields moved.') +
          '</b> ' +
          d
            .slice(0, 2)
            .map(function (s) {
              return '<code>' + s.name + '</code> is ' + s.other + ', and the repository says ' + s.want + '.';
            })
            .join(' ') +
          (d.length > 2 ? ' And ' + (d.length - 2) + ' more.' : '');
    }
    function flip(s) {
      s.off = s.off ? 0 : 1;
      s.row.toggleAttribute('data-off', !!s.off);
      s.btn.textContent = s.off ? s.other : s.want;
      s.btn.setAttribute('aria-pressed', String(!!s.off));
      tell();
      if (calm.matches) {
        s.gap = s.off;
        put(s);
        return;
      }
      s.va = 620;
      if (!live) {
        live = true;
        onFrame(loop);
      }
    }
    S.forEach(function (s) {
      s.btn.addEventListener(
        'click',
        function () {
          seen = true;
          clearTimeout(auto);
          flip(s);
        },
        { signal },
      );
      s.row.addEventListener(
        'pointerenter',
        function () {
          if (calm.matches || s.off) return;
          s.va += 260;
          if (!live) {
            live = true;
            onFrame(loop);
          }
        },
        { signal },
      );
    });
    watch(ResizeObserver, function () {
      S.forEach(function (s) {
        s.w = s.g.clientWidth;
      });
      S.forEach(put);
    }).observe(box);
    tell();
    watch(
      IntersectionObserver,
      function (e) {
        clearTimeout(auto);
        if (e.at(-1).isIntersecting && !seen)
          auto = after(function () {
            seen = true;
            flip(S[1]);
          }, 1100);
      },
      { threshold: 0.6 },
    ).observe(box);
  })();

  /* what an agent may touch: its calls leave the corner, and each boundary lets through what it should */
  (function () {
    var box = $('[data-rings]'),
      C = [SUN, '#aebcff', '#fff'],
      T = [
        ['Changes a tenant', 'deploy_rule', 'Previews by default. A person runs the real one.'],
        ['Asks a tenant', 'validate_query, run_query, backtest_rule', 'Only when the call says live: true.'],
        ['Reads your repository', 'search, coverage, get_chaining, explain', 'And four more. No tenant is contacted.'],
      ];
    box.innerHTML =
      '<svg role="img" aria-label="Eight MCP tools read the repository, three ask a tenant only with live: true, and one, deploy_rule, changes a tenant and previews by default"></svg><ol>' +
      T.map(function (t) {
        return '<li><b>' + t[0] + '</b><code>' + t[1] + '</code><span>' + t[2] + '</span></li>';
      }).join('') +
      '</ol>';
    var svg = $('svg', box),
      li = $$('li', box),
      lit = -1,
      spots = [],
      R = [1, 1, 1],
      calls = [],
      next = 0,
      pick = rnd(3);
    function draw() {
      var W = svg.clientWidth,
        H = svg.clientHeight;
      if (!W) return;
      var wide = getComputedStyle($('ol', box)).position === 'absolute',
        R0 = wide ? Math.min(H - 16, W * 0.54) : H - 16,
        f = function (n) {
          return n.toFixed(1);
        },
        s = '';
      R = [R0 * 0.46, R0 * 0.74, R0];
      spots = [];
      [2, 1, 0].forEach(function (i) {
        var k = 2 - i,
          on = lit === k;
        s +=
          '<circle data-r="' +
          k +
          '" cx="0" cy="' +
          H +
          '" r="' +
          f(R[i]) +
          '" fill="' +
          (on ? '#0a24ac' : '#001489') +
          '" stroke="' +
          C[k] +
          '" stroke-width="' +
          (on ? 2.5 : 1.25) +
          '"/>';
      });
      if (wide)
        li.forEach(function (e) {
          e.style.setProperty('--dy', '0px');
        });
      if (wide) {
        var top = $('ol', box).offsetTop,
          under = -1e4,
          ys = li.map(function (e, i) {
            var y = Math.max(H - R[2 - i] + 14, under + 25);
            under = y - 13 + e.offsetHeight;
            return y;
          }),
          up = Math.max(0, under - H + 18);
        /* leader lines: level from the ring, then an elbow to the words where they had to move */
        li.forEach(function (e, i) {
          var r = R[2 - i],
            y = Math.max(13, ys[i] - up),
            at = Math.max(H - r + 14, Math.min(H - 12, y)),
            x = Math.sqrt(Math.max(0, r * r - (H - at) * (H - at))),
            lx = e.offsetLeft + $('ol', box).offsetLeft - 14,
            k = Math.min(Math.abs(at - y), lx - x - 6);
          s +=
            '<path fill="none" d="M' +
            f(x) +
            ' ' +
            f(at) +
            'H' +
            f(lx - 10 - k) +
            'L' +
            f(lx - 10) +
            ' ' +
            f(y) +
            'H' +
            f(lx) +
            '" stroke="' +
            C[i] +
            '" stroke-width="' +
            (lit === i ? 2.5 : 1.25) +
            '"/>';
          e.style.setProperty('--dy', f(y - (e.offsetTop + top) - 13) + 'px');
        });
      }
      [
        [0, 8, 9],
        [1, 3, 11],
        [2, 1, 15],
      ].forEach(function (d) {
        for (var i = 0; i < d[1]; i++) {
          var a = ((d[1] === 1 ? 52 : 14 + (62 * i) / (d[1] - 1)) * Math.PI) / 180,
            r = R[d[0]],
            z = d[2] + (lit === 2 - d[0] ? 4 : 0);
          spots.push({ a: a, i: d[0] });
          s +=
            '<rect x="' +
            f(Math.cos(a) * r - z / 2) +
            '" y="' +
            f(H - Math.sin(a) * r - z / 2) +
            '" width="' +
            z +
            '" height="' +
            z +
            '" fill="' +
            C[2 - d[0]] +
            '" pointer-events="none"/>';
        }
      });
      svg.innerHTML = s;
      box.toggleAttribute('data-lit', lit >= 0);
      li.forEach(function (e, i) {
        e.toggleAttribute('data-on', i === lit);
      });
    }
    function set(i) {
      if (i !== lit) {
        lit = i;
        draw();
      }
    }
    svg.addEventListener(
      'pointermove',
      function (e) {
        var q = svg.getBoundingClientRect(),
          d = Math.hypot(e.clientX - q.left, q.bottom - e.clientY);
        set(d < R[0] ? 2 : d < R[1] ? 1 : d < R[2] ? 0 : -1);
      },
      { signal },
    );
    li.forEach(function (e, i) {
      e.addEventListener(
        'pointerenter',
        function () {
          set(i);
        },
        { signal },
      );
    });
    box.addEventListener(
      'pointerleave',
      function () {
        set(-1);
      },
      { signal },
    );
    watch(ResizeObserver, draw).observe(box);
    draw();
    /* a read lands and comes home; a question reaches the tenant now and then; a deploy bounces off the last line */
    var host = document.createElement('div');
    host.className = 'ring-ink';
    box.insertBefore(host, svg.nextSibling);
    if (!calm.matches)
      sheet(host, function (g, S, dt) {
        g.clearRect(0, 0, S.w, S.h);
        next -= dt;
        if (dt && next <= 0 && spots.length) {
          next = 0.2 + pick() * 0.26;
          var v = pick(),
            pool = spots.filter(function (q) {
              return q.i === (v < 0.66 ? 0 : v < 0.87 ? 1 : 2);
            }),
            q = pool[Math.floor(pick() * pool.length)];
          calls.push({ q: q, r: 0, v: 300 + pick() * 60, back: 0 });
        }
        calls = calls.filter(function (c) {
          c.r += c.v * dt;
          var wall = R[c.q.i] - 9;
          if (!c.back && c.r >= wall) {
            c.r = wall;
            c.back = 1;
            c.v *= c.q.i === 2 ? -0.72 : -0.9;
            c.hit = 1;
          }
          if (c.r < 0) return false;
          var x = Math.cos(c.q.a) * c.r,
            y = S.h - Math.sin(c.q.a) * c.r,
            l = 16 * Math.sign(c.v);
          g.strokeStyle = C[2 - c.q.i];
          g.globalAlpha = 0.5;
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(Math.cos(c.q.a) * Math.max(0, c.r - l), S.h - Math.sin(c.q.a) * Math.max(0, c.r - l));
          g.stroke();
          g.globalAlpha = 1;
          g.fillStyle = C[2 - c.q.i];
          g.beginPath();
          g.arc(x, y, 2.6, 0, 7);
          g.fill();
          if (c.hit > 0.03) {
            c.hit *= Math.exp(-dt * 5);
            g.globalAlpha = c.hit;
            g.beginPath();
            g.arc(Math.cos(c.q.a) * R[c.q.i], S.h - Math.sin(c.q.a) * R[c.q.i], 9 + (1 - c.hit) * 16, 0, 7);
            g.stroke();
            g.globalAlpha = 1;
          }
          return true;
        });
      });
  })();

  questions({ root, sheet, cover, signal, watch, after });
  return stop;
}

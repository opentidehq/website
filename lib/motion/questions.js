/* Four more questions: where an attack goes next, what a log source holds up, what nobody has read
   lately, and how ready you are for one attacker. The numbers are a labelled sample. */
export function questions({ root, sheet, cover, signal, watch, after }) {
  var $ = function (s, r) {
      return (r || root).querySelector(s);
    },
    $$ = function (s, r) {
      return Array.from((r || root).querySelectorAll(s));
    },
    calm = matchMedia('(prefers-reduced-motion:reduce)');
  var INK = '#001489',
    SUN = '#ffcc00',
    FOE = '#e5352b';
  function rnd(s) {
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  /* a step of `k` towards `to`, and there once the rest of the way is too small to see */
  function toward(from, to, k) {
    var v = from + (to - from) * k;
    return Math.abs(to - v) < 1e-4 ? to : v;
  }

  /* the chain, drawn as a transit map: the attack is a red line that runs from stop to stop. A rule closes
     a stop. The line drains out behind it, and whatever could only be reached that way goes quiet. */
  (function () {
    var box = $('[data-chain]'),
      out = $('[data-chain-read]'),
      big = $('[data-chain-n]');
    if (!box) return;
    var N = [
        ['T1204.004', 'Fake CAPTCHA', 0, 0],
        ['T1195.001', 'Poisoned package', 0, 1],
        ['T1555.003', 'Browser passwords', 1, 0],
        ['T1552.001', 'Leaked cloud key', 1, 1],
        ['T1550.004', 'Hijacked session', 2, 0],
        ['T1078.004', 'Cloud login', 2, 1],
        ['T1098.003', 'New admin', 3, 0.5],
        ['T1537', 'Data theft', 4, 0],
        ['T1490', 'Backups deleted', 4, 1],
      ],
      E = [
        [0, 2],
        [1, 3],
        [2, 4],
        [3, 4],
        [3, 5],
        [4, 6],
        [5, 6],
        [6, 7],
        [6, 8],
      ],
      ENDS = [7, 8],
      PALE = '#c4cff2';
    var on = N.map(function () {
        return false;
      }),
      shut = N.map(function () {
        return 0;
      }),
      warm = N.map(function () {
        return 0;
      }),
      run = E.map(function () {
        return { h: 0, t: 0 };
      }),
      at = [],
      ways = [],
      hover = -1,
      tall = false,
      T = 0,
      R = 11,
      auto = calm.matches ? -1 : 0,
      wait = 0;
    box.innerHTML = N.map(function (n, i) {
      return '<button type="button" aria-pressed="false" data-n="' + i + '"><b>' + n[1] + '</b><span>' + n[0] + '</span></button>';
    }).join('');
    var B = $$('button', box);
    function kids(i) {
      return E.filter(function (e) {
        return e[0] === i;
      }).map(function (e) {
        return e[1];
      });
    }
    function reach() {
      var seen = {},
        q = [0, 1].filter(function (i) {
          return !on[i];
        });
      while (q.length) {
        var i = q.pop();
        if (seen[i]) continue;
        seen[i] = 1;
        kids(i).forEach(function (k) {
          if (!on[k]) q.push(k);
        });
      }
      return seen;
    }
    function below(i) {
      var seen = {},
        q = kids(i);
      while (q.length) {
        var k = q.pop();
        if (!seen[k]) {
          seen[k] = 1;
          q = q.concat(kids(k));
        }
      }
      return Object.keys(seen).length;
    }
    function say() {
      var r = reach(),
        end = ENDS.filter(function (i) {
          return r[i];
        }),
        n = on.filter(Boolean).length;
      big.textContent = Object.keys(r).length;
      B.forEach(function (b, i) {
        b.setAttribute('aria-pressed', String(on[i]));
        b.toggleAttribute('data-dark', !r[i] && !on[i]);
      });
      if (hover >= 0 && !on[hover]) {
        var k = below(hover);
        out.innerHTML =
          '<b>' +
          N[hover][1] +
          '</b> leads to ' +
          (k ? k + ' more step' + (k > 1 ? 's' : '') : 'nothing further, it is the damage itself') +
          '. Click to put a rule on it.';
        return;
      }
      out.innerHTML = end.length
        ? n
          ? '<b>' +
            end
              .map(function (i) {
                return N[i][1];
              })
              .join(' and ') +
            ' can still happen.</b> Try another step.'
          : 'Nothing stops this attack yet. <b>Click a step to put a rule on it.</b>'
        : n > 1
          ? '<b>Every path is cut</b> with ' + n + ' rules. One is enough. Can you find it?'
          : '<b>One rule cuts every path.</b> That is the step to cover first.';
    }
    /* straight, then at 45 degrees, then straight: the way a transit map turns */
    function way(a, b) {
      var p = tall ? [a[1], a[0], b[1], b[0]] : [a[0], a[1], b[0], b[1]],
        dx = p[2] - p[0],
        dy = p[3] - p[1],
        s = Math.min(Math.abs(dy), dx * 0.34),
        x = p[0] + (dx - s) / 2,
        P = dy
          ? [
              [p[0], p[1]],
              [x, p[1]],
              [x + s, p[3]],
              [p[2], p[3]],
            ]
          : [
              [p[0], p[1]],
              [p[2], p[3]],
            ],
        L = [0];
      if (tall)
        P = P.map(function (q) {
          return [q[1], q[0]];
        });
      for (var i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      return { p: P, len: L[L.length - 1] };
    }
    function trace(g, w) {
      g.beginPath();
      g.moveTo(w.p[0][0], w.p[0][1]);
      for (var i = 1; i < w.p.length - 1; i++) g.arcTo(w.p[i][0], w.p[i][1], w.p[i + 1][0], w.p[i + 1][1], 16);
      var z = w.p[w.p.length - 1];
      g.lineTo(z[0], z[1]);
    }
    function press(i) {
      on[i] = !on[i];
      say();
      view.wake();
    }
    /* until someone touches it, it shows the point by itself */
    function demo(dt) {
      if (auto < 0 || !dt) return;
      wait += dt;
      if (wait < [2.6, 3.4, 4.2, 1.6][auto % 4]) return;
      wait = 0;
      var k = auto++ % 4;
      if (k === 0) press(4);
      else if (k === 1) press(6);
      else if (k === 2) {
        on[4] = false;
        press(6);
      }
    }
    var view = sheet(
      box,
      function (g, S, dt) {
        if (!at.length) return;
        T += dt;
        demo(dt);
        g.clearRect(0, 0, S.w, S.h);
        g.lineJoin = 'round';
        g.lineCap = 'butt';
        var snap = !dt || calm.matches,
          k = snap ? 1 : 1 - Math.exp(-dt * 9),
          n = snap ? 8 : 1,
          lit = [],
          // until someone takes over, and while there is red on the line, it moves
          moving = auto >= 0;
        while (n--) {
          lit = N.map(function (_, i) {
            return (
              i < 2 ||
              E.some(function (e, j) {
                return e[1] === i && run[j].h > 0.999 && run[j].t < 0.999;
              })
            );
          });
          E.forEach(function (e, j) {
            var q = run[j],
              h = q.h,
              t = q.t,
              go = snap ? 1 : (dt * 430) / ways[j].len;
            if (lit[e[0]] && !on[e[0]]) {
              q.t = Math.max(0, q.t - go);
              q.h = Math.min(1, q.h + go);
            } else if (q.h > q.t) {
              q.t = Math.min(1, q.t + go);
              if (q.t >= q.h) q.t = q.h = 0;
            } else q.t = q.h = 0;
            if (q.h > q.t || q.h !== h || q.t !== t) moving = true;
          });
        }
        g.strokeStyle = PALE;
        g.lineWidth = 8;
        ways.forEach(function (w) {
          trace(g, w);
          g.stroke();
        });
        ways.forEach(function (w, j) {
          var q = run[j];
          if (q.h <= q.t) return;
          var a = q.t * w.len,
            b = q.h * w.len;
          g.strokeStyle = FOE;
          g.lineWidth = 8;
          g.setLineDash([b - a, w.len * 2]);
          g.lineDashOffset = -a;
          trace(g, w);
          g.stroke();
        });
        /* what travels on the line */
        ways.forEach(function (w, j) {
          var q = run[j];
          if (q.h <= q.t) return;
          var c = (T * 62 + E[j][0] * 31) % 62,
            x;
          g.strokeStyle = '#fff';
          g.lineWidth = 2;
          for (x = c; x < w.len; x += 62) {
            if (x < q.t * w.len || x + 13 > q.h * w.len) continue;
            g.setLineDash([13, w.len * 2]);
            g.lineDashOffset = -x;
            trace(g, w);
            g.stroke();
          }
        });
        g.setLineDash([]);
        N.forEach(function (_, i) {
          var p = at[i],
            live = lit[i];
          shut[i] = toward(shut[i], on[i] ? 1 : 0, k);
          warm[i] = toward(warm[i], live ? 1 : 0, k);
          if (shut[i] !== (on[i] ? 1 : 0) || warm[i] !== (live ? 1 : 0)) moving = true;
          var r = R * (hover === i ? 1.25 : 1);
          g.beginPath();
          g.arc(p[0], p[1], r, 0, 7);
          g.fillStyle = '#fff';
          g.fill();
          g.lineWidth = 3.5;
          g.strokeStyle = PALE;
          g.stroke();
          if (warm[i] > 0.02) {
            g.globalAlpha = warm[i];
            g.strokeStyle = INK;
            g.stroke();
            if (ENDS.indexOf(i) >= 0) {
              g.fillStyle = FOE;
              g.beginPath();
              g.arc(p[0], p[1], r * 0.5 * warm[i], 0, 7);
              g.fill();
            }
            g.globalAlpha = 1;
          }
          /* a rule: the stop is closed */
          if (shut[i] > 0.02) {
            var s = shut[i],
              w = tall ? 34 : 13,
              h = tall ? 13 : 38;
            g.fillStyle = SUN;
            g.strokeStyle = INK;
            g.lineWidth = 2;
            g.beginPath();
            g.roundRect(p[0] - (w / 2) * (tall ? s : 1), p[1] - (h / 2) * (tall ? 1 : s), w * (tall ? s : 1), h * (tall ? 1 : s), 3);
            g.fill();
            g.stroke();
          }
        });
        return moving;
      },
      {
        size: function (S) {
          tall = S.w < 560;
          at = N.map(function (n) {
            return tall
              ? [20 + (S.w * 0.6 - 20) * n[3], 22 + ((S.h - 44) * n[2]) / 4]
              : [S.w * (0.075 + (0.85 * n[2]) / 4), 66 + (S.h - 138) * n[3]];
          });
          ways = E.map(function (e) {
            return way(at[e[0]], at[e[1]]);
          });
          B.forEach(function (b, i) {
            b.style.left = at[i][0] + 'px';
            b.style.top = at[i][1] + 'px';
            b.className = tall ? 'r' : N[i][3] ? '' : 'up';
          });
        },
      },
    );
    function mine() {
      if (auto >= 0) {
        auto = -1;
        on = on.map(function () {
          return false;
        });
      }
    }
    box.addEventListener(
      'click',
      function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        var i = +b.getAttribute('data-n'),
          was = on[i];
        mine();
        on[i] = was;
        hover = -1;
        press(i);
      },
      { signal },
    );
    box.addEventListener(
      'pointerover',
      function (e) {
        var b = e.target.closest('button'),
          i = b ? +b.getAttribute('data-n') : -1;
        if (i >= 0) auto = -1;
        if (i !== hover && e.pointerType !== 'touch') {
          hover = i;
          say();
          view.wake();
        }
      },
      { signal },
    );
    box.addEventListener(
      'pointerleave',
      function () {
        hover = -1;
        say();
        view.stir();
      },
      { signal },
    );
    box.addEventListener(
      'focusin',
      function () {
        auto = -1;
      },
      { signal },
    );
    say();
  })();

  /* log sources: each holds its rules up on strings. Switch one off, and they drop. The last one holds
     nothing: its events fall past and pile up unread. */
  (function () {
    var box = $('[data-logs]'),
      out = $('[data-logs-read]');
    if (!box) return;
    var L = [
        ['DeviceEvents', 7],
        ['SigninLogs', 6],
        ['SecurityEvent', 8],
        ['CommonSecurityLog', 4],
        ['OfficeActivity', 3],
        ['DnsEvents', 0],
      ],
      up = L.map(function () {
        return true;
      }),
      G = [],
      W = 0,
      H = 0,
      R = rnd(12),
      twins = { 3: 2, 9: 0, 16: 0, 22: 2 };
    box.innerHTML =
      '<div class="sw">' +
      L.map(function (l, i) {
        return (
          '<button type="button" role="switch" aria-checked="true" data-l="' +
          i +
          '"><i></i><code>' +
          '<span>' +
          l[0].replace(/([a-z])([A-Z])/g, '$1<wbr>$2') +
          '</span>' +
          '</code></button>'
        );
      }).join('') +
      '</div>';
    L.forEach(function (l, i) {
      for (var k = 0; k < l[1]; k++) G.push({ l: i, k: k, y: 0, v: 0, x: 0, sw: 0, vs: 0, len: 0, also: twins[G.length] });
    });
    var B = $$('[role=switch]', box);
    function held(r) {
      return up[r.l] || (r.also !== undefined && up[r.also]);
    }
    function say() {
      var dark = G.filter(function (r) {
          return !held(r);
        }).length,
        off = L.filter(function (l, i) {
          return !up[i];
        }).map(function (l) {
          return l[0];
        });
      out.innerHTML = !off.length
        ? 'Switch a log source off and see what it was holding up. <b>No rule reads DnsEvents.</b>'
        : off.length === 1 && !up[5]
          ? '<b>Nothing goes dark.</b> You paid to store DnsEvents and no rule reads it. Write one, or stop collecting it.'
          : dark
            ? '<b>' + dark + ' of ' + G.length + ' rules go dark</b> without ' + off.join(', ').replace(/, ([^,]*)$/, ' and $1') + '.'
            : '<b>No rule goes dark.</b> Each one still has another source.';
    }
    var F = [],
      heap = [],
      due = 0;
    /* the unread log: grains fall from its switch and settle in a loose heap */
    function spill(g, S, dt, top, floor) {
      var c = W / L.length,
        x0 = c * 5.5,
        w = c * 0.84,
        bins = 12,
        i;
      if (!heap.length) {
        for (i = 0; i < bins; i++) heap.push(0);
        if (calm.matches) for (i = 0; i < 90; i++) F.push(grain(true));
      }
      function grain(rest) {
        var b = Math.max(0, Math.min(bins - 1, Math.floor(((R() + R() + R()) / 3) * bins))),
          y = heap[b]++;
        return { x: x0 + ((b + 0.5) / bins - 0.5) * w + (R() - 0.5) * 3, y: rest ? 0 : top - 10, v: 0, to: y * 4.1, done: !!rest, a: 1 };
      }
      due -= dt;
      if (up[5] && dt && due <= 0 && F.length < 150) {
        due = 0.11;
        F.push(grain());
      }
      if (!up[5] && dt)
        F.forEach(function (p) {
          p.a -= dt * 0.9;
        });
      F = F.filter(function (p) {
        return p.a > 0;
      });
      if (!F.length && !up[5])
        heap = heap.map(function () {
          return 0;
        });
      g.strokeStyle = INK;
      g.lineWidth = 1.1;
      F.forEach(function (p) {
        var goal = floor + 5 - p.to;
        if (p.done) p.y = goal;
        else {
          p.v += 620 * dt;
          p.y += p.v * dt;
          if (p.y >= goal) {
            p.y = goal;
            p.done = true;
          }
        }
        g.globalAlpha = Math.max(0, p.a) * 0.85;
        g.beginPath();
        g.arc(p.x, p.y, 1.9, 0, 7);
        g.stroke();
      });
      g.globalAlpha = 1;
      if (F.length >= 150 && dt) {
        F.splice(0, 1);
        heap = heap.map(function (h) {
          return Math.max(0, h - 0.08);
        });
      }
    }
    var view = sheet(
      box,
      function (g, S, dt) {
        g.clearRect(0, 0, S.w, S.h);
        var top = 80,
          floor = S.h - 9;
        spill(g, S, dt, top, floor);
        g.lineWidth = 1;
        G.forEach(function (r) {
          var on = held(r),
            rest = on ? top + r.len : floor;
          if (calm.matches || !dt) {
            if (calm.matches || !r.y) {
              r.y = rest;
              r.v = 0;
            }
          } else {
            var n = 2;
            while (n--) {
              if (on) {
                r.v += (((rest - r.y) * 130 - r.v * 7) * dt) / 2;
              } else {
                r.v += (1500 * dt) / 2;
              }
              r.y += (r.v * dt) / 2;
              if (r.y > floor) {
                r.y = floor;
                r.v *= -0.34;
                if (Math.abs(r.v) < 30) r.v = 0;
              }
              r.vs += ((-r.sw * 38 - r.vs * 1.7) * dt) / 2;
              r.sw += (r.vs * dt) / 2;
            }
            if (on && R() < dt * 0.5) r.vs += (R() - 0.5) * 26;
          }
          var x = r.x + (on ? r.sw : r.dx || 0);
          if (on) {
            g.strokeStyle = 'rgba(0,20,137,.55)';
            g.beginPath();
            g.moveTo(r.ax, top - 12);
            g.quadraticCurveTo(r.ax, (top + r.y) / 2, x, r.y);
            g.stroke();
          }
          g.beginPath();
          g.arc(x, r.y, 7, 0, 7);
          g.fillStyle = on ? INK : SUN;
          g.fill();
          g.strokeStyle = INK;
          g.lineWidth = 1.5;
          if (!on) g.stroke();
          g.lineWidth = 1;
        });
      },
      {
        size: function (S) {
          W = S.w;
          H = S.h;
          var r = box.getBoundingClientRect();
          B.forEach(function (b, i) {
            var q = $('i', b).getBoundingClientRect();
            G.filter(function (x) {
              return x.l === i;
            }).forEach(function (x, k, a) {
              x.ax = q.left - r.left + q.width / 2;
              var c = W / L.length;
              x.x = c * (i + 0.5) + ((k % 3) - 1) * Math.min(24, c * 0.29);
              x.len = 26 + (k * (H - 136)) / 8.4;
              x.dx = (W * (i + 0.5)) / L.length - x.x + (k - (a.length - 1) / 2) * Math.min(16, c / a.length);
            });
          });
        },
      },
    );
    box.addEventListener(
      'click',
      function (e) {
        var b = e.target.closest('[role=switch]');
        if (!b) return;
        var i = +b.getAttribute('data-l');
        up[i] = !up[i];
        b.setAttribute('aria-checked', String(up[i]));
        G.forEach(function (r) {
          if (r.l === i && !held(r)) r.v = -40 * R();
        });
        say();
        view.wake();
      },
      { signal },
    );
    say();
  })();

  /* reviews: every rule by the days since someone read it. Drag the line. */
  (function () {
    var box = $('[data-age]'),
      out = $('[data-age-read]'),
      big = $('[data-age-n]'),
      cmd = $('[data-age-cmd]');
    if (!box) return;
    var R = rnd(31),
      MAX = 365,
      cut = 90,
      A = [],
      W = 0,
      H = 0,
      i;
    for (i = 0; i < 74; i++) A.push({ d: Math.round(Math.pow(R(), 1.7) * 345 + 4), y: 0, v: 0, f: 0 });
    var NAME = [
        'LSASS memory access',
        'Impossible travel',
        'New OAuth grant',
        'Shadow copies deleted',
        'Mailbox forwarding rule',
        'Scheduled task from temp',
        'Encoded PowerShell',
        'Kerberoasting burst',
      ],
      hover = -1;
    box.innerHTML =
      '<div class="cap v"><button type="button" role="slider" aria-label="Review window in days" aria-valuemin="7" aria-valuemax="350"></button></div><p class="ends"><span>Read today</span><span>A year ago</span></p>';
    var knob = $('button', box);
    function X(d) {
      return 10 + ((W - 20) * d) / MAX;
    }
    function say() {
      var n = A.filter(function (a) {
        return a.d > cut;
      }).length;
      box.style.setProperty('--x', cut / MAX);
      knob.textContent = cut + ' days';
      knob.setAttribute('aria-valuenow', cut);
      knob.setAttribute('aria-valuetext', cut + ' days, ' + n + ' rules older');
      big.textContent = n;
      cmd.textContent = 'opentide rules unreviewed --older-than ' + cut + 'd';
      out.innerHTML =
        hover >= 0
          ? '<b>' + NAME[hover % NAME.length] + '</b>, last read ' + A[hover].d + ' days ago.'
          : n
            ? '<b>' + n + ' of ' + A.length + ' rules</b> have gone longer than that without a second look.'
            : '<b>All read.</b> Every rule was opened within the window.';
    }
    function pack() {
      var P = [];
      A.slice()
        .sort(function (a, b) {
          return a.d - b.d;
        })
        .forEach(function (a) {
          var x = X(a.d),
            k = 0,
            y;
          for (; ; k++) {
            y = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 6.5;
            if (
              !P.some(function (p) {
                return Math.hypot(p[0] - x, p[1] - y) < 13;
              })
            )
              break;
          }
          P.push([x, y]);
          a.x = x;
          a.to = y;
        });
    }
    var view = sheet(
      box,
      function (g, S, dt) {
        g.clearRect(0, 0, S.w, S.h);
        var mid = S.h * 0.5,
          moving = false;
        A.forEach(function (a, i) {
          var old = a.d > cut;
          a.f += ((old ? 1 : 0) - a.f) * Math.min(1, dt * 9 || 1);
          if (a.was !== undefined && a.was !== old && dt) a.v += old ? 150 : -150;
          a.was = old;
          a.v += ((a.to - a.y) * 150 - a.v * 9) * dt;
          a.y += a.v * dt;
          if (!dt || calm.matches) {
            a.y = a.to;
            a.f = +old;
          } else if (Math.abs(a.to - a.y) < 0.002 && Math.abs(a.v) < 0.05 && Math.abs(a.f - old) < 0.001) {
            a.y = a.to;
            a.v = 0;
            a.f = +old;
          } else moving = true;
          g.beginPath();
          g.arc(a.x, mid + 6 + a.y, i === hover ? 8 : 5.6, 0, 7);
          g.fillStyle = a.f > 0.5 ? SUN : 'rgba(174,188,255,.85)';
          g.fill();
        });
        return moving;
      },
      {
        size: function (S) {
          W = S.w;
          H = S.h;
          pack();
        },
      },
    );
    function to(d) {
      d = Math.max(7, Math.min(350, Math.round(d)));
      if (d !== cut) {
        cut = d;
        hover = -1;
        say();
        view.wake();
      }
    }
    function drag(e) {
      var r = box.getBoundingClientRect();
      to(((e.clientX - r.left - 10) / (r.width - 20)) * MAX);
    }
    box.addEventListener(
      'pointerdown',
      function (e) {
        if (e.button) return;
        box.dragging = true;
        box.setPointerCapture(e.pointerId);
        drag(e);
      },
      { signal },
    );
    ['pointerup', 'pointercancel'].forEach(function (n) {
      box.addEventListener(
        n,
        function () {
          box.dragging = false;
        },
        { signal },
      );
    });
    box.addEventListener(
      'pointermove',
      function (e) {
        if (box.dragging) return drag(e);
        if (e.pointerType === 'touch') return;
        var r = box.getBoundingClientRect(),
          x = e.clientX - r.left,
          y = e.clientY - r.top - H * 0.5 - 6,
          h = A.findIndex(function (a) {
            return Math.hypot(a.x - x, a.y - y) < 9;
          });
        if (h !== hover) {
          hover = h;
          say();
          view.wake();
        }
      },
      { signal },
    );
    box.addEventListener(
      'pointerleave',
      function () {
        if (hover >= 0) {
          hover = -1;
          say();
          view.stir();
        }
      },
      { signal },
    );
    knob.addEventListener(
      'keydown',
      function (e) {
        var d = { ArrowUp: 7, ArrowRight: 7, ArrowDown: -7, ArrowLeft: -7, PageUp: 30, PageDown: -30 }[e.key];
        if (d) {
          e.preventDefault();
          to(cut + d);
        }
      },
      { signal },
    );
    say();
  })();

  /* one attacker, as a set of arcs. Each ring is a tactic, from the way in on the outside to the damage at
     the centre, and each arc is a technique the group uses. A thick yellow arc has a rule on it. A thin red
     one is open. Attempts fall inwards: they stop at the first yellow arc they meet, or reach the centre. */
  (function () {
    var box = $('[data-foe]'),
      out = $('[data-foe-read]'),
      pickers = $('[data-foe-pick]'),
      tally = $('[data-foe-n]'),
      big = $('[data-foe-of]'),
      deep = $('[data-foe-in]');
    if (!box) return;
    var G = null,
      cur = 0,
      D = [],
      rings = 0,
      W = 0,
      H = 0,
      cx = 0,
      cy = 0,
      R0 = 0,
      RW = 0,
      hover = -1,
      grow = 0,
      tries = [],
      due = 0,
      hit = 0,
      got = 0,
      rand = rnd(77),
      RED = '#ff6b5e';
    function has(id) {
      return cover.st[id] === 'on';
    }
    function lay() {
      if (!G || !W) return;
      var by = [],
        ix = {},
        old = D;
      G[cur].t.forEach(function (x) {
        if (!(x[2] in ix)) {
          ix[x[2]] = by.length;
          by.push([]);
        }
        by[ix[x[2]]].push(x);
      });
      rings = by.length;
      cx = W / 2;
      cy = H - 6;
      var R = Math.min(W / 2 - 3, cy - 4);
      R0 = R * 0.15;
      RW = (R - R0) / rings;
      D = [];
      by.forEach(function (l, r) {
        var w = l.map(function (_, i) {
            return 1 + 0.55 * Math.sin(i * 2.4 + r * 1.7);
          }),
          sum = w.reduce(function (a, b) {
            return a + b;
          }, 0),
          a = Math.PI;
        l.forEach(function (x, i) {
          var o = old[D.length] || {},
            b = a + (Math.PI * w[i]) / sum;
          D.push({
            id: x[0],
            n: x[1],
            c: x[2],
            ring: r,
            a: a,
            b: b,
            r: R - RW * (r + 0.5),
            on: o.id === x[0] ? o.on : +has(x[0]),
            up: 0,
            pop: 0,
          });
          a = b;
        });
      });
    }
    function say() {
      if (!G) return;
      var n = D.filter(function (d) {
          return has(d.id);
        }).length,
        d = D[hover];
      tally.textContent = n;
      big.textContent = 'of ' + D.length + ' techniques answered';
      out.innerHTML = d
        ? '<b>' + d.id + ' ' + d.n + '</b>, ' + d.c + '. ' + (has(d.id) ? 'A rule answers it.' : 'Nothing answers it. Click to add a rule.')
        : '<b>' + G[cur].n + '</b> has ' + (D.length - n) + ' ways past you. Point at an arc to see what it is, click it to add a rule.';
    }
    function choose(i) {
      cur = i;
      hover = -1;
      grow = calm.matches ? 1 : 0;
      D = [];
      tries = [];
      got = 0;
      deep.textContent = '0';
      $$('button', pickers).forEach(function (b, j) {
        b.setAttribute('aria-pressed', String(j === i));
      });
      lay();
      say();
      view.wake();
    }
    function under(x, y) {
      var r = Math.hypot(x - cx, y - cy),
        a = Math.atan2(y - cy, x - cx);
      if (a < 0) a += Math.PI * 2;
      if (y > cy + 2) return -1;
      return D.findIndex(function (d) {
        return Math.abs(d.r - r) <= RW / 2 && a >= d.a && a <= d.b;
      });
    }
    var view = sheet(
      box,
      function (g, S, dt) {
        g.clearRect(0, 0, S.w, S.h);
        if (!D.length) return;
        grow = Math.min(1, grow + dt * 0.8);
        var still = calm.matches || !dt,
          k = still ? 1 : 1 - Math.exp(-dt * 10);
        g.lineCap = 'butt';
        D.forEach(function (d, i) {
          var to = +has(d.id),
            lift = +(hover === i),
            q = still && calm.matches ? 1 : Math.max(0, Math.min(1, grow * 1.9 - (d.ring / rings) * 0.9));
          q = 1 - Math.pow(1 - q, 4);
          if (to && d.on < 0.4 && dt && grow > 0.9) d.pop = 1;
          d.on += (to - d.on) * k;
          d.up += (lift - d.up) * k;
          d.pop *= Math.exp(-dt * 5);
          /* each ring sweeps in from its own side */
          var flip = d.ring % 2,
            a = flip ? 2 * Math.PI - (2 * Math.PI - d.a) * q : Math.PI + (d.a - Math.PI) * q,
            b = flip ? 2 * Math.PI - (2 * Math.PI - d.b) * q : Math.PI + (d.b - Math.PI) * q,
            gap = Math.min(1.6 / d.r, (b - a) * 0.2),
            thin = Math.max(2, RW * 0.13),
            w = thin + (RW - 3 - thin) * Math.max(d.on, d.up * 0.55);
          if (b - a < 0.002) return;
          g.strokeStyle = d.on > 0.5 ? SUN : RED;
          g.lineWidth = w;
          g.beginPath();
          g.arc(cx, cy, d.r, a + gap, b - gap);
          g.stroke();
          if (d.pop > 0.03 || (lift && d.on > 0.5)) {
            g.globalAlpha = Math.max(d.pop, lift && d.on > 0.5 ? 0.55 : 0);
            g.strokeStyle = '#fff';
            g.stroke();
            g.globalAlpha = 1;
          }
        });
        /* attempts */
        if (dt && !calm.matches && grow >= 1) {
          due -= dt;
          if (due <= 0) {
            due = 0.34 + rand() * 0.3;
            var a = Math.PI * (1.04 + 0.92 * rand());
            tries.push({
              a: a,
              r: R0 + RW * rings + 4,
              stop: Math.max.apply(
                0,
                [0].concat(
                  D.filter(function (d) {
                    return has(d.id) && a >= d.a && a <= d.b;
                  }).map(function (d) {
                    return d.r;
                  }),
                ),
              ),
            });
          }
        }
        tries = tries.filter(function (p) {
          p.r -= dt * (RW * rings) * 0.62;
          var goal = p.stop ? p.stop + RW / 2 : R0 * 0.5;
          if (p.r <= goal) {
            if (p.stop) {
              var x = D.find(function (d) {
                return Math.abs(d.r - p.stop) < 1 && p.a >= d.a && p.a <= d.b;
              });
              if (x) x.pop = 0.8;
            } else {
              hit = 1;
              got++;
            }
            deep.textContent = got;
            return false;
          }
          var c = Math.cos(p.a),
            s = Math.sin(p.a),
            l = Math.min(RW * 1.3, 24);
          g.strokeStyle = '#fff';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(cx + c * p.r, cy + s * p.r);
          g.lineTo(cx + c * (p.r + l), cy + s * (p.r + l));
          g.stroke();
          return true;
        });
        hit *= Math.exp(-dt * 4);
        g.fillStyle = '#fff';
        g.beginPath();
        g.arc(cx, cy, R0 * 0.5, Math.PI, 0);
        g.fill();
        if (hit > 0.03) {
          g.globalAlpha = hit;
          g.fillStyle = RED;
          g.fill();
          g.strokeStyle = RED;
          g.lineWidth = 2;
          g.beginPath();
          g.arc(cx, cy, R0 * (0.5 + (1 - hit) * 0.45), Math.PI, 0);
          g.stroke();
          g.globalAlpha = 1;
        }
      },
      {
        size: function (S) {
          W = S.w;
          H = S.h;
          lay();
        },
      },
    );
    function near(e) {
      var r = box.getBoundingClientRect();
      return under(e.clientX - r.left, e.clientY - r.top);
    }
    box.addEventListener(
      'pointermove',
      function (e) {
        if (e.pointerType === 'touch') return;
        var i = near(e);
        if (i !== hover) {
          hover = i;
          box.style.cursor = i >= 0 ? 'pointer' : '';
          say();
          view.wake();
        }
      },
      { signal },
    );
    box.addEventListener(
      'pointerleave',
      function () {
        hover = -1;
        say();
      },
      { signal },
    );
    box.addEventListener(
      'click',
      function (e) {
        var i = near(e);
        if (i < 0) return;
        var d = D[i];
        hover = i;
        if (!has(d.id)) cover.add(d.id);
        say();
        view.wake();
      },
      { signal },
    );
    cover.on.push(function () {
      say();
      view.wake();
    });
    import('@/lib/home/groups.json')
      .then(function (m) {
        return m.default;
      })
      .then(function (d) {
        G = d;
        pickers.innerHTML = d
          .map(function (x, i) {
            return '<button type="button" data-g="' + i + '">' + x.n + '</button>';
          })
          .join('');
        pickers.addEventListener(
          'click',
          function (e) {
            var b = e.target.closest('button');
            if (b) choose(+b.getAttribute('data-g'));
          },
          { signal },
        );
        choose(0);
      });
  })();
}

import { marked } from '@/lib/site/tint';
import { Flume } from './flume';
import { scope } from './scope';

/* The data model, told as the attack. Six stops build one scene, from the threat to the alert, and light
   the lines of the real files that say so. The lines between files join values that have to match. */
export function mountModel(root) {
  const { signal, watch, onFrame, after, stop } = scope();

  var $ = function (s, r) {
      return (r || root).querySelector(s);
    },
    $$ = function (s, r) {
      return Array.from((r || root).querySelectorAll(s));
    },
    calm = matchMedia('(prefers-reduced-motion:reduce)');
  var river = $('[data-river]'),
    trail = $('[data-trail]'),
    say = $('[data-m-text]'),
    stops = $('[data-stops]'),
    tags = $('.tags7', river);
  var N = [
    {
      t: 'Threat',
      q: 'Ink in the water',
      p: 'Every log you keep flows past, and an attack is ink in it. Each step of the attack is a file, and steps link up: the poisoned package comes before the stolen cloud key.',
      s: { ink: 1, link: 1 },
    },
    {
      t: 'Surface',
      q: 'The systems it can reach',
      p: 'Every needle is a system you run, leaning with the current. The ones the ink can reach turn red. A threat names the kind of system it needs, and your visibility file names the ones you have.',
      s: { wall: 1 },
    },
    {
      t: 'Visibility',
      q: 'The water you can see',
      p: 'You only see water that is logged. List your log sources once, and every query is checked against them.',
      s: { log: 1, veil: 1 },
    },
    {
      t: 'Objective',
      q: 'Where it has to pass',
      p: 'You cannot watch the whole river, so you pick the place the ink cannot avoid: which threats, what signal they leave, and in which log. No query yet.',
      s: { wedge: 1, veil: 0, log: 0 },
    },
    {
      t: 'Rule',
      q: 'The net',
      p: 'The query is a net across that gap. Everyday events pass through it. The attacker\u2019s events do not. One rule holds a query for each platform you run.',
      s: { sieve: 1 },
    },
    {
      t: 'Alert',
      q: 'What the net holds',
      p: 'What gathers in the net is an alert. It names its rule, and the ids lead back to the threat and the report that started it.',
      s: { alert: 1 },
    },
  ];
  /* the files of each column, whole, and the lines each stop lights: a pattern, how many lines, the stops */
  var F = [
    [
      [
        'package',
        [
          [/^name:/, 1, '0 5'],
          [/^ {2}uuid:/, 1, '0 5'],
          [/^ {2}description:/, 6, '0'],
          [/^ {2}surface:/, 3, '1'],
          [/^ {2}mitre_attack:/, 3, '0'],
          [/^ {2}chaining:/, 6, '0'],
          [/^references:/, 4, '5'],
        ],
      ],
      [
        'key',
        [
          [/^name:/, 1, '0 3 5'],
          [/^ {2}uuid:/, 1, '0 3 5'],
          [/^ {2}description:/, 5, '0'],
          [/^ {2}surface:/, 3, '1'],
          [/^ {2}mitre_attack:/, 3, '0'],
        ],
      ],
    ],
    [
      [
        'visibility',
        [
          [/^name = "Build/, 7, '1'],
          [/^name = "AWS prod/, 7, '1'],
          [/^name = "AWSCloudTrail/, 4, '2 3 4'],
          [/^name = "aws:cloudtrail/, 4, '2 4'],
          [/^name = "GitHub audit/, 4, '2'],
        ],
      ],
    ],
    [
      [
        'objective',
        [
          [/^name:/, 1, '3 5'],
          [/^ {2}uuid:/, 1, '3 4 5'],
          [/^ {2}threats:/, 3, '3 5'],
          [/^ {2}signals:/, 16, '3'],
          [/^ {8}logsources:/, 2, '2 3'],
        ],
      ],
    ],
    [
      [
        'rule',
        [
          [/^name:/, 1, '4 5'],
          [/^ {2}uuid:/, 1, '4 5'],
          [/^detection_model:/, 1, '4 5'],
          [/^ {2}sentinel:/, 1, '4'],
          [/^ {4}query: \|/, 10, '4'],
          [/^ {6}AWSCloudTrail/, 1, '2 4'],
          [/^response:/, 9, '5'],
        ],
      ],
    ],
  ];
  /* from, to, the stops that light it, and whether it has to pass over a column */
  var WIRES = [
    ['package.key', 'key.self', '0 5', 'in'],
    ['key.surface', 'visibility.surface', '1'],
    ['visibility.log', 'objective.log', '2 3'],
    ['key.self', 'objective.key', '3 5', 'over'],
    ['objective.log', 'rule.log', '2 4'],
    ['objective.self', 'rule.objective', '4 5'],
  ];
  var O = null,
    cur = -1,
    scene = null,
    seen = false,
    last = 0,
    clock = 0,
    auto = !calm.matches,
    HOLD = 5.2,
    timer = 0,
    from = [0, 0];
  stops.innerHTML = N.map(function (n, i) {
    return '<button type="button" data-n="' + i + '"><b>' + n.t + '</b><span>' + n.q + '</span></button>';
  }).join('');
  function chip(k, t, full) {
    return '<span class="uid" data-p="' + k + '"' + (full ? ' title="' + full + '"' : '') + '>' + t + '</span>';
  }
  function toml(l) {
    return l.replace(/^(\[\[)(\w+)(\]\])$/, '$1<span class="xh">$2</span>$3').replace(/^(\w+)( = )(.*)$/, function (_, k, e, v) {
      return '<span class="xy">' + k + '</span>' + e + v.replace(/"[^"]*"/g, '<span class="xs">$&</span>');
    });
  }
  function line(k, raw, h) {
    var html = k === 'visibility' ? toml(raw) : marked(h),
      back = {};
    Object.keys(O.uuid).forEach(function (n) {
      back[O.uuid[n]] = n;
    });
    html = html.replace(/<span class="x.">([0-9a-f]{8}-[0-9a-f-]{27})<\/span>|([0-9a-f]{8}-[0-9a-f-]{27})/g, function (m, a, b) {
      var u = a || b,
        n = back[u];
      return n ? chip(k + '.' + (n === k ? 'self' : n), u.slice(0, 8) + '\u2026', u) : m;
    });
    var sm = /^( +- )(Cloud::AWS::Security::Secrets Manager)$/.exec(raw);
    if (sm) return sm[1] + chip(k + '.surface', sm[2]);
    if (/Security::Secrets Manager/.test(raw))
      html = html.replace('Cloud::AWS::Security::Secrets Manager', function (m) {
        return chip(k + '.surface', m);
      });
    if (/^name = "AWSCloudTrail|- AWSCloudTrail|^ {6}AWSCloudTrail/.test(raw))
      html = html.replace('AWSCloudTrail', function (m) {
        return chip(k + '.log', m);
      });
    return html;
  }
  function part(f) {
    var k = f[0],
      file = O.files[k],
      raw = file.text.replace(/\n$/, '').split('\n'),
      h = file.h.split('\n'),
      on = raw.map(function () {
        return [];
      });
    f[1].forEach(function (r) {
      var i = raw.findIndex(function (l) {
        return r[0].test(l);
      });
      for (var j = i; i >= 0 && j < i + r[1]; j++) if (on[j]) on[j] = on[j].concat(r[2].split(' '));
    });
    return (
      '<section class="file" data-f="' +
      k +
      '"><div class="leaf-h">' +
      file.path
        .replace('objects/', '')
        .replace(/^\.opentide\/configurations\//, '.opentide/\u2026/')
        .replace(/([^/]+\.(yaml|toml))$/, '<b title="$1">$1</b>') +
      '</div><div class="win"><pre>' +
      raw
        .map(function (l, i) {
          return (
            '<span class="ln"' +
            (on[i].length ? ' data-s="' + on[i].join(' ') + '"' : '') +
            '><i>' +
            (i + 1) +
            '</i>' +
            (line(k, l, h[i]) || ' ') +
            '</span>'
          );
        })
        .join('') +
      '</pre></div></section>'
    );
  }
  function fill() {
    trail.innerHTML =
      F.map(function (c, i) {
        return '<div class="leaf" data-c="' + i + '">' + c.map(part).join('') + '</div>';
      }).join('') + '<svg aria-hidden="true"></svg>';
    light();
  }
  /* a window on a whole file, moved so that the lines of this stop are in it. It never catches the wheel. */
  function aim() {
    $$('.file', trail).forEach(function (f) {
      var win = $('.win', f),
        pre = $('pre', f),
        lit = $$('.ln[data-lit]', f),
        h = win.clientHeight,
        max = Math.max(0, pre.offsetHeight - h),
        y = f.y || 0;
      if (trail.hasAttribute('data-open')) y = 0;
      else if (lit.length) {
        var must = $$('.uid', pre)
            .filter(function (u) {
              return u.closest('.ln[data-lit]') && wired(u.getAttribute('data-p'));
            })
            .map(function (u) {
              return u.closest('.ln');
            }),
          top = lit[0].offsetTop,
          end = lit[lit.length - 1].offsetTop + 23;
        if (end - top > h - 40) {
          if (must.length) {
            top = must[0].offsetTop;
            if (end - top > h - 24) end = must[must.length - 1].offsetTop + 23;
            if (end - top > h - 24) top = end - h + 40;
          } else end = top + h - 60;
        }
        y = (top + end - h) / 2;
      }
      f.y = Math.max(0, Math.min(max, y));
      pre.style.transform = 'translateY(' + (-f.y).toFixed(1) + 'px)';
      win.toggleAttribute('data-up', f.y > 4);
      win.toggleAttribute('data-down', f.y < max - 4);
    });
    var svg = $('svg', trail);
    if (svg) svg.innerHTML = '';
    wires.was = '';
    clearTimeout(aim.t);
    aim.t = after(wires, calm.matches ? 0 : 560);
  }
  function wired(p) {
    var k = String(cur);
    return WIRES.some(function (w) {
      return (w[0] === p || w[1] === p) && w[2].split(' ').indexOf(k) >= 0;
    });
  }
  /* where a value will be once its window has come to rest */
  function spotOf(el, r) {
    var f = el.closest('.file'),
      pre = $('pre', f),
      w = $('.win', f).getBoundingClientRect(),
      e = el.getBoundingClientRect(),
      p = pre.getBoundingClientRect(),
      y = w.top - f.y + (e.top - p.top) + e.height / 2;
    return { l: e.left - r.left, r: e.right - r.left, y: y - r.top, on: y > w.top + 4 && y < w.bottom - 4 };
  }
  function wires() {
    var svg = $('svg', trail);
    if (!svg || getComputedStyle(svg).display === 'none') return;
    var r = trail.getBoundingClientRect(),
      s = '',
      now = $$('.leaf', trail)
        .map(function (l) {
          return Math.round(l.getBoundingClientRect().width);
        })
        .join();
    if (now !== wires.was) {
      wires.was = now;
      clearTimeout(aim.t);
      aim.t = after(wires, 90);
      return;
    }
    svg.setAttribute('viewBox', '0 0 ' + r.width + ' ' + r.height);
    WIRES.forEach(function (w) {
      if (w[2].split(' ').indexOf(String(cur)) < 0) return;
      var A = $$('[data-p="' + w[0] + '"]', trail).pop(),
        B = $('[data-p="' + w[1] + '"]', trail);
      if (!A || !B) return;
      var a = spotOf(A, r),
        b = spotOf(B, r);
      if (!a.on || !b.on) return;
      var al = A.closest('.leaf').getBoundingClientRect(),
        leaf = B.closest('.leaf').getBoundingClientRect(),
        x0 = Math.min(a.r + 4, al.right - r.left - 8),
        y0 = a.y,
        y1 = b.y,
        d;
      var bend = function (pts) {
        var s = 'M' + pts[0];
        for (var i = 1; i < pts.length - 1; i++) {
          var p = pts[i - 1],
            q = pts[i],
            n = pts[i + 1],
            c = Math.min(10, Math.hypot(q[0] - p[0], q[1] - p[1]) / 2, Math.hypot(n[0] - q[0], n[1] - q[1]) / 2),
            u = function (m) {
              var l = Math.hypot(m[0] - q[0], m[1] - q[1]) || 1;
              return q[0] + ((m[0] - q[0]) / l) * c + ' ' + (q[1] + ((m[1] - q[1]) / l) * c);
            };
          s += 'L' + u(p) + 'Q' + q[0] + ' ' + q[1] + ' ' + u(n);
        }
        return s + 'L' + pts[pts.length - 1];
      };
      var end = leaf.left - r.left + 11,
        edge = leaf.left - r.left;
      if (w[3] === 'in') {
        var x = a.r + 20,
          xe = b.r + 4,
          lane = Math.min(leaf.right - r.left - 9, Math.max(x, xe + 16));
        d = bend([
          [x0, y0],
          [lane, y0],
          [lane, y1],
          [xe, y1],
        ]);
        end = xe;
      } else if (w[3] === 'over') {
        d = bend([
          [x0, y0],
          [edge - 8, y0],
          [edge - 8, y1],
          [end, y1],
        ]);
      } else
        d = bend([
          [x0, y0],
          [edge, y0],
          [edge, y1],
          [end, y1],
        ]);
      s += '<path data-lit pathLength="1" d="' + d + '"/><circle data-lit cx="' + end + '" cy="' + y1 + '" r="3.25"/>';
    });
    svg.innerHTML = s;
  }
  function light() {
    var k = String(cur);
    if (!O) return;
    $$('[data-s]', trail).forEach(function (e) {
      e.toggleAttribute('data-lit', e.getAttribute('data-s').split(' ').indexOf(k) >= 0);
    });
    $$('.leaf', trail).forEach(function (l) {
      l.toggleAttribute('data-on', !!$('.ln[data-lit]', l));
    });
    $$('.file', trail).forEach(function (l) {
      l.toggleAttribute('data-on', !!$('.ln[data-lit]', l));
    });
    trail.style.setProperty(
      '--cols',
      $$('.leaf', trail)
        .map(function (l) {
          return l.hasAttribute('data-on') ? 'minmax(0,1fr)' : 'minmax(0,.36fr)';
        })
        .join(' '),
    );
    aim();
  }
  function sum(i) {
    var s = {};
    for (var j = 0; j <= i; j++) Object.assign(s, N[j].s);
    return s;
  }
  function show(i) {
    if (i === cur) return;
    cur = i;
    $$('button', stops).forEach(function (b, j) {
      b.setAttribute('aria-pressed', String(i === j));
      b.toggleAttribute('data-past', j < i);
    });
    trail.setAttribute('data-at', i);
    light();
    say.innerHTML = '<b>' + N[i].t + '.</b> ' + N[i].p;
    river.setAttribute('data-at', i);
    picture(i);
    trace(false);
    flow(sum(i));
    var b = stops.children[i];
    if (stops.scrollWidth > stops.clientWidth) stops.scrollTo({ left: b.offsetLeft - stops.firstChild.offsetLeft, behavior: calm.matches ? 'auto' : 'smooth' });
  }
  /* the still picture of a stop, asked for only while the river is not live */
  function picture(i) {
    if (river.hasAttribute('data-live')) return;
    var at = function (path) {
      return path.replace(/-\d\.webp/, '-' + i + '.webp');
    };
    var phone = $('.still source', river),
      wide = $('.still img', river);
    phone.srcset = at(phone.srcset);
    wide.src = at(wide.getAttribute('src'));
  }
  function hold() {
    auto = false;
    bar();
  }
  function bar() {
    $$('button', stops).forEach(function (b, j) {
      b.style.setProperty('--p', j < cur ? 1 : j > cur ? 0 : auto ? Math.min(1, clock / HOLD).toFixed(3) : 1);
    });
  }
  /* back up the river: from the alert to the report, one file at a time */
  function trace(on) {
    clearTimeout(timer);
    trail.toggleAttribute('data-trace', on);
    $$('.leaf', trail).forEach(function (l) {
      l.removeAttribute('data-now');
    });
    flow(Object.assign(sum(cur), on ? { back: 1 } : {}));
  }
  /* bring the scene to a state. With reduced motion no frames run, so draw it there at once */
  function flow(s) {
    if (!scene) return;
    scene.set(s, calm.matches);
    if (calm.matches) settle(60);
  }
  function back() {
    hold();
    show(5);
    trace(true);
    var way = [
        [3, 'The alert names its rule, and the rule says what to do first.'],
        [2, 'The rule names its objective, <code>Stolen CI key in use</code>.'],
        [0, 'The objective names both threats.'],
        [
          0,
          'The first threat links the public record of the worm, MAL-2026-11969. An agent makes the same walk with <code>get_chaining</code>.',
        ],
      ],
      i = 0;
    (function next() {
      $$('.leaf', trail).forEach(function (l, j) {
        l.toggleAttribute('data-now', j === way[i][0]);
      });
      say.innerHTML = way[i][1];
      if (++i < way.length) timer = after(next, 1700);
      else
        timer = after(function () {
          flow(sum(5));
        }, 2600);
    })();
  }
  $('[data-trace-go]').addEventListener('click', back, { signal });
  stops.addEventListener(
    'click',
    function (e) {
      var b = e.target.closest('button');
      if (b) {
        show(+b.getAttribute('data-n'));
        hold();
      }
    },
    { signal },
  );

  var phone = innerWidth < 720,
    TAG = [
      ['Poisoned npm package', 'T1195.001'],
      ['Stolen cloud key', 'T1555.006'],
      [phone ? 'Build' : 'Build pipeline', ''],
      [phone ? 'AWS' : 'AWS production', ''],
      [phone ? 'Logged' : 'Logged: GitHub audit log', ''],
      [phone ? 'Logged: CloudTrail' : 'Logged: AWSCloudTrail', ''],
      ['Objective', 'Stolen CI key in use'],
      ['Rule', 'CI key outside CI'],
      ['1 alert', 'CI key outside CI'],
    ];
  tags.innerHTML = TAG.map(function (t, i) {
    return '<div' + (i === 8 ? ' class="hit"' : '') + '><b>' + t[0] + '</b>' + (t[1] ? '<span>' + t[1] + '</span>' : '') + '</div>';
  }).join('');
  function layout(W, H) {
    var small = W < 720,
      k = small ? 0.62 : Math.min(1.35, Math.max(0.9, H / 430)),
      g = small ? 0 : Math.max(24, (W - 1360) / 2),
      w = W - 2 * g,
      X = function (n) {
        return g + w * n;
      },
      y0 = H * 0.31,
      y1 = H * 0.69,
      wx = X(small ? 0.3 : 0.29),
      nx = X(small ? 0.69 : 0.69),
      pad = small ? 10 : 20,
      gap = small ? 12 : 30;
    var z = [
      [X(0) + (small ? 6 : 0), pad, wx - X(0) - (small ? 6 : 0), H - 2 * pad],
      [wx + gap, pad, nx - wx - gap - (small ? 6 : 14), H - 2 * pad],
    ];
    return {
      k: k,
      r: small ? 25 : 41 * k,
      pin: small ? 21 : 31 * k,
      bend: small ? 0.1 : 0.08,
      knots: small ? 7 : 9,
      stones: [
        [X(small ? 0.14 : 0.135), H * 0.46],
        [X(small ? 0.47 : 0.45), H * 0.54],
      ],
      bank: { x0: X(small ? 0.46 : 0.47), x1: X(small ? 0.67 : 0.665), x2: X(small ? 0.71 : 0.715), x3: X(small ? 0.94 : 0.9), y0: y0 },
      net: { x: nx, y0: y0, y1: y1 },
      zones: z,
      tags: [
        [0, 0, '-50%,0'],
        [0, 0, '-50%,0'],
        [z[0][0] + 14, pad + 10, '0,0'],
        [z[1][0] + 14, pad + 10, '0,0'],
        [z[0][0] + 14, H - pad - 10, '0,-100%'],
        [z[1][0] + 14, H - pad - 10, '0,-100%'],
        small ? [nx, H - 10, '-50%,-100%'] : [nx, 16, '-50%,0'],
        [nx + 54 * k, H * 0.5, '0,-50%'],
        [nx + 54 * k, H * 0.5, '0,-50%'],
      ],
    };
  }
  /* the threats' names, measured once a size, so that a narrow screen does not cut the first one off */
  var names = [0, 0];
  function measure() {
    names = [0, 1].map(function (i) {
      return tags.children[i].offsetWidth;
    });
  }
  function place() {
    var L = scene.L,
      n = scene.now,
      a = n.alert;
    if (!L) return;
    scene.stones.forEach(function (s, i) {
      L.tags[i][0] = Math.max(s.x, names[i] / 2 + 4);
      L.tags[i][1] = s.y + s.r + 5;
    });
    var on = [n.ink, n.ink, n.wall, n.wall, n.log, n.log, n.wedge, a > 0.5 ? 0 : n.sieve, a];
    Array.from(tags.children).forEach(function (t, i) {
      t.style.opacity = Math.max(0, on[i] * 2 - 1).toFixed(2);
      t.style.transform = 'translate(' + L.tags[i][0].toFixed(1) + 'px,' + L.tags[i][1].toFixed(1) + 'px) translate(' + L.tags[i][2] + ')';
    });
  }
  function frame(t) {
    if (!seen || document.hidden) {
      last = 0;
      return;
    }
    frame.id = onFrame(frame);
    frame.ran = true;
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
    last = t;
    if (auto && !scene.held) {
      clock += dt;
      if (clock > HOLD) {
        clock = 0;
        if (cur < 5) show(cur + 1);
        if (cur === 5) auto = false;
      }
      bar();
    }
    scene.step(dt);
    scene.draw();
    place();
    if (drawn < 12 && ++drawn === 12) live();
  }
  /* ask again on every sign of life: a browser may drop the frame it owed, and a loop that waits for
     it would never start again */
  function wake() {
    clearTimeout(wake.t);
    if (!seen || document.hidden) return;
    boot();
    if (scene && calm.matches) return;
    if (scene) {
      cancelAnimationFrame(frame.id);
      frame.ran = false;
      frame.id = onFrame(frame);
    } else if (++wake.tries > 5) return;
    wake.t = after(function () {
      if (!scene || !frame.ran) wake();
    }, 1500);
  }
  wake.tries = 0;
  /* The still picture stands in the river until the water has really been drawn: read some of it back,
     for a graphics card can take every call and still paint nothing. */
  var drawn = 0;
  function live() {
    var c = document.createElement('canvas'),
      n = 0;
    c.width = 48;
    c.height = 24;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage($('.water', river), 0, 0, 48, 24);
    var d = g.getImageData(0, 0, 48, 24).data;
    for (var i = 3; i < d.length; i += 4) if (d[i] > 8) n++;
    river.toggleAttribute('data-live', n > 100);
    if (n <= 100) {
      drawn = 0;
      picture(cur);
    }
  }
  function boot() {
    if (scene) return;
    try {
      scene = Flume({
        canvas: $('.water', river),
        over: $('.lines', river),
        layout: layout,
        line: '#001489',
        foe: '#e5352b',
        lit: '#ffcc00',
        stream: {
          /* as dense on every screen: a tablet's river is a third of a desktop's */
          count: Math.round(Math.max(30000, Math.min(130000, (river.clientWidth * river.clientHeight) / 5.4))),
          whirl: innerWidth < 700 ? 420 : 720,
          run: innerWidth < 700 ? 180 : 420,
          ink: '#001489',
          mark: '#e5352b',
          deep: '#a81710',
          seen: '#f0b400',
          hot: '#e5352b',
          speed: 62,
          cell: 6,
          alpha: 0.46,
          still: 0.4,
          give: 0.5,
          restored: function () {
            drawn = 0;
            if (calm.matches) settle(150);
            else wake();
          },
        },
      });
      if (scene) {
        scene.set(sum(cur), true);
        scene.size();
      }
    } catch (e) {
      scene = null;
      console.warn('river:', e);
    }
    /* no graphics card, or none to spare now: the still picture stays, and the next wake tries again */
    if (!scene) return;
    $('.water', river).addEventListener('webglcontextlost', function () {
      river.removeAttribute('data-live');
      picture(cur);
    });
    watch(ResizeObserver, function () {
      scene.size();
      measure();
      scene.draw();
      place();
    }).observe(river);
    measure();
    document.fonts.ready.then(measure);
    if (calm.matches) settle(150);
  }
  function settle(n) {
    boot();
    if (!scene) return;
    for (var i = 0; i < n; i++) scene.step(0.03);
    scene.draw();
    place();
    live();
  }
  function spot(e) {
    var r = river.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  river.addEventListener(
    'pointermove',
    function (e) {
      if (!scene || calm.matches || (e.pointerType === 'touch' && !scene.held)) return;
      var a = spot(e);
      river.toggleAttribute('data-near', !!(scene.held || scene.near(a[0], a[1])));
      scene.move(a[0], a[1], e.timeStamp);
    },
    { signal },
  );
  river.addEventListener(
    'pointerdown',
    function (e) {
      if (!scene || calm.matches || e.button) return;
      var a = spot(e),
        s = scene.near(a[0], a[1]);
      if (!s) return;
      scene.take(s);
      from = a;
      if (e.pointerType !== 'touch') e.preventDefault();
      try {
        river.setPointerCapture(e.pointerId);
      } catch (x) {}
    },
    { signal },
  );
  ['pointerup', 'pointercancel'].forEach(function (n) {
    river.addEventListener(
      n,
      function (e) {
        if (!scene || !scene.held) return;
        /* a thumb that lands on a threat to scroll the page ends in pointercancel: the story goes on */
        var a = spot(e);
        if (n === 'pointerup' && Math.hypot(a[0] - from[0], a[1] - from[1]) > 6) hold();
        scene.drop();
      },
      { signal },
    );
  });
  river.addEventListener(
    'pointerleave',
    function () {
      if (scene && !scene.held) {
        scene.leave();
        river.removeAttribute('data-near');
      }
    },
    { signal },
  );
  watch(
    IntersectionObserver,
    function (e) {
      seen = e.at(-1).isIntersecting;
      wake();
    },
    { threshold: 0.3 },
  ).observe(river);
  document.addEventListener('visibilitychange', wake, { signal });
  addEventListener('pageshow', wake, { signal });
  addEventListener('resize', wake, { signal });
  trail.addEventListener(
    'transitionend',
    function (e) {
      if (e.target === trail) wires();
    },
    { signal },
  );
  var open = $('[data-open-files]');
  open.addEventListener(
    'click',
    function () {
      var o = trail.toggleAttribute('data-open');
      open.textContent = o ? 'Fold the files' : 'Open the whole files';
      open.setAttribute('aria-expanded', String(o));
      aim();
      hold();
    },
    { signal },
  );
  var wide = 0;
  watch(ResizeObserver, function () {
    if (trail.clientWidth !== wide) {
      wide = trail.clientWidth;
      if (O) aim();
    }
  }).observe(trail);
  show(calm.matches ? 5 : 0);
  bar();
  import('@/lib/home/objects.json')
    .then(function (m) {
      return m.default;
    })
    .then(function (d) {
      O = d;
      fill();
      document.fonts.ready.then(aim);
    });

  signal.addEventListener('abort', function () {
    $('.water', river).getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  });
  return stop;
}

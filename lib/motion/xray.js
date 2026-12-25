import { escapeHtml } from '@/lib/site/tint';
import { engine } from './engine';
import { fallen, lay, LOWERED, noted } from './mir';
import { patch } from './patch';
import { scope } from './scope';

/* What happens to a query: a query taken apart into layers you can look through, in several languages. The tokens, the
   tree, the names and the columns are opentide 1.4.1's own output for it (lib/home/xray.json); the time in
   the answer is measured by the language server in this page.
   Under them lies a layer opentide does not have yet: the MIR, lowered word by word from the tree (mir.js). */
export function mountXray(section) {
  const root = section.querySelector('[data-xray]');
  const { signal, watch, onFrame, after, stop } = scope();

  var $ = function (s, r) {
      return (r || root).querySelector(s);
    },
    $$ = function (s, r) {
      return Array.from((r || root).querySelectorAll(s));
    },
    esc = escapeHtml;

  var stage = $('.xr-stage', root),
    cam = $('.xr-cam', root),
    card = $('.xr-card', root),
    list = $('.xr-steps', root),
    flip = $('[data-xr-flip]', root),
    dots = $('.xr-dots', root),
    play = $('[data-xr-play]', root),
    calm = matchMedia('(prefers-reduced-motion:reduce)');
  var SPRING = 5.4,
    LH = 48,
    CH = 9.02,
    GAP = 170,
    LAST = 5,
    END = 6,
    mended = false,
    LOW = null,
    FELL = [],
    NOTES = [],
    go = 0,
    TINT = {},
    ALL = null,
    MEANS = null,
    AT = 0,
    TC = 8.1,
    SEAT = [],
    X = null,
    V = 'bad',
    P = [],
    W = 0,
    H = 0,
    step = 0,
    f = 0,
    pace = 0,
    cur = null,
    mx = 0,
    my = 0,
    tx = 0,
    ty = 0,
    seen = false,
    last = 0,
    ms = null,
    sheet = document.createElement('canvas'),
    g2 = sheet.getContext('2d'),
    tint = [],
    fade = 0,
    auto = !calm.matches,
    over = false,
    clock = 0,
    was = 0,
    HOLD = [2.6, 3.8, 4.4, 4.4, 5, 5.5, 1];
  var WORD = {
    k: 'keyword',
    p: 'pipe',
    f: 'function',
    t: 'table',
    c: 'column',
    v: 'name',
    b: 'constant',
    a: 'macro',
    s: 'string',
    n: 'number',
    o: 'operator',
    '': 'punctuation',
  };

  sheet.className = 'xr-over';
  stage.appendChild(sheet);

  function code(s) {
    return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
  }
  /* what each layer says, for the example that is open */
  var SAY = {
    type: {
      names:
        "<code>DeviceEvents</code> and its columns come from Microsoft's published schema. <code>count()</code> makes a new one, <code>Opens</code>, and it is a number.",
      bad: '<code>Opens</code> is a number and <code>"3"</code> is text. Kusto would refuse it, and you know before you save.',
    },
    spl: {
      names: "Every command and function is looked up in Splunk's reference, and the fields in its data model.",
      bad: 'The bracket opens on line 5 and never closes. The mark sits where it opened, and the two commands after it are still read.',
    },
    esql: {
      names: 'The fields and their types come from the Elastic Common Schema. An address is an <code>ip</code>, not text.',
      bad: 'Elastic has no <code>DATE_TRUNK</code>. The nearest name it does have is <code>DATE_TRUNC</code>.',
    },
    cql: {
      names: "Functions, their parameters and the sensor's own fields come from CrowdStrike's documentation.",
      bad: '<code>groupBy()</code> takes a <code>limit</code>. Left like this, the query would be refused.',
    },
    big: {
      names: 'Two tables this time, and each side of the join keeps its own columns and types.',
      bad: '<code>iner</code> is not a kind of join. The answer lists the ones that are.',
    },
  };
  function steps() {
    var d = X[V],
      bad = V === 'bad',
      S = SAY[X.id],
      out = [
        ['Text', 'It arrives as ' + d.lines.length + ' lines inside a YAML file. To most tools it stays a string.'],
        [d.toks.length + ' tokens', 'Each query language has its own lexer. The same one colours the code on this site.'],
        [
          'A tree of ' + d.count + ' nodes',
          'Each stage is a branch, and every word hangs from the one it belongs to. ' +
            (X.id === 'spl'
              ? 'One bracket is missing, and the rest of the tree still stands.'
              : 'The parser carries on after a mistake, so one typo does not hide the next.'),
        ],
        ['Names', S.names],
      ];
    if (X.stages)
      out.push([
        'Columns',
        X.stages[0].cols.length +
          ' go in and ' +
          X.stages[X.stages.length - 1].cols.length +
          ' come out. The type of each one follows it down the pipe.',
      ]);
    out.push(['The answer', bad ? S.bad : 'Nothing to report. The same check runs again in CI before anything deploys.']);
    out.push([
      'MIR',
      'The syntax tree is lowered into the mid-level intermediate representation: one common form for what a query means, in any log query language. ' +
        'So advanced validation and linting can be built just once.',
      'Coming soon',
      '<a href="/docs/specifications/rfcs/0045-detection-mir/">Read the RFC</a>',
    ]);
    return out;
  }
  function words() {
    var html = steps().map(function (s, i) {
        return (
          '<li><button type="button" data-step="' +
          i +
          '"' +
          (i === step ? ' aria-current="step"' : '') +
          '><i>' +
          (i + 1) +
          '</i><b>' +
          s[0] +
          (s[2] ? ' <em>' + s[2] + '</em>' : '') +
          '</b><p>' +
          s[1] +
          '</p></button>' +
          (s[3] || '') +
          '</li>'
        );
    });
    patch(list, html.join(''));
    patch(
      dots,
      steps()
        .map(function (s, i) {
          return '<button type="button" data-step="' + i + '" aria-label="' + s[0] + (s[2] ? ', ' + s[2].toLowerCase() : '') + '"></button>';
        })
        .join(''),
    );
    bar();
    flip.textContent = V === 'bad' ? 'Show it fixed' : 'Break it again';
  }
  function tk(t, i, z, by) {
    return (
      '<span class="tk x' +
      t.k +
      '" data-i="' +
      i +
      '" style="left:' +
      (t.c * CH + (by || 0)).toFixed(1) +
      'px;top:' +
      t.l * LH +
      'px' +
      (z ? ';transform:translateZ(' + z + 'px)' : '') +
      '">' +
      esc(t.t) +
      '</span>'
    );
  }
  /* tokens that touch in the text, like a name and its bracket, stand a little apart once they are tokens */
  var AIR = 9,
    PUSH = [];
  function part() {
    var by = 0,
      was = null;
    PUSH = X[V].toks.map(function (t) {
      if (!was || was.l !== t.l) by = 0;
      else if (was.c + was.t.length >= t.c) by += AIR;
      was = t;
      return by;
    });
  }
  function centre(t) {
    return [(t.c + t.t.length / 2) * CH, t.l * LH + 15];
  }
  /* the tree, laid on its side: the query on the left, one branch for each stage, and the words as leaves.
     The build step has given every node its place (tools: xray11.mjs). */
  function seats() {
    var d = X[V],
      T = d.tree;
    TC = T.TC;
    SEAT = [];
    T.nodes.forEach(function (n, k) {
      var c0 = d.toks[n.i[0]].c;
      n.i.forEach(function (i) {
        SEAT[i] = [n.x + (d.toks[i].c - c0) * TC, n.y - 13, k];
      });
      if (n.pipe !== undefined) SEAT[n.pipe] = [n.x - 15, n.y - 13, k];
    });
    d.toks.forEach(function (t, i) {
      if (!SEAT[i])
        for (var j = i; j >= 0; j--)
          if (SEAT[j]) {
            SEAT[i] = SEAT[j].concat(1);
            break;
          }
    });
  }
  function seat(i) {
    return SEAT[i] || [0, 0, 0, 1];
  }
  function sapling(d) {
    var s = '',
      h = '',
      n = function (v) {
        return v.toFixed(1);
      },
      T = d.tree,
      inner = {},
      y0 = H / 2;
    T.nodes.forEach(function (o) {
      if (o.p !== null) inner[o.p] = 1;
    });
    d.toks.forEach(function (t, i) {
      var a = seat(i);
      if (a[3]) return;
      h +=
        '<span class="tk x' +
        t.k +
        (inner[a[2]] && t.k !== 'p' ? ' op' : '') +
        (d.diag && d.diag.i === i ? ' lost' : '') +
        '" data-i="' +
        i +
        '" style="left:' +
        n(a[0]) +
        'px;top:' +
        n(a[1]) +
        'px">' +
        esc(t.t) +
        '</span>';
    });
    T.nodes.forEach(function (o, k) {
      var b = o.p === null ? null : T.nodes[o.p],
        r = b
          ? null
          : T.trunk.find(function (t) {
              return t.f.indexOf(k) >= 0;
            }),
        z = b && b.i[b.i.length - 1],
        x0 = b ? b.x + (d.toks[z].c + d.toks[z].t.length - d.toks[b.i[0]].c) * TC + 6 : r.x + 5,
        y = b ? b.y : y0,
        x1 = o.x - (o.pipe !== undefined ? 19 : 6),
        m = (x0 + x1) / 2;
      s +=
        '<path data-c="' +
        k +
        '" d="M' +
        n(x0) +
        ' ' +
        n(y) +
        'C' +
        n(m) +
        ' ' +
        n(y) +
        ' ' +
        n(m) +
        ' ' +
        n(o.y) +
        ' ' +
        n(x1) +
        ' ' +
        n(o.y) +
        '"/>';
    });
    if (T.trunk[1])
      s +=
        '<path data-c="t" d="M' +
        T.trunk[0].x +
        ' ' +
        (y0 - 5) +
        'V-2Q' +
        T.trunk[0].x +
        ' -10 ' +
        (T.trunk[0].x + 8) +
        ' -10H' +
        (T.trunk[1].x - 8) +
        'Q' +
        T.trunk[1].x +
        ' -10 ' +
        T.trunk[1].x +
        ' -2V' +
        (y0 - 5) +
        '"/>';
    return (
      '<svg width="' +
      W +
      '" height="' +
      H +
      '" fill="none">' +
      s +
      T.trunk
        .map(function (t) {
          return '<circle cx="' + t.x + '" cy="' + y0 + '" r="5"/>';
        })
        .join('') +
      '</svg>' +
      h
    );
  }
  /* the branches between a word and the root */
  function way(i) {
    var w = {},
      T = X[V].tree,
      k = i === null || i < 0 ? null : seat(i)[2];
    while (k !== null && k !== undefined) {
      w[k] = 1;
      if (T.nodes[k].p === null && T.trunk[1] && T.trunk[1].f.indexOf(k) >= 0) w.t = 1;
      k = T.nodes[k].p;
    }
    return w;
  }
  /* where a token's middle is in a layer: the tree moves it, every other layer keeps its place in the text */
  function spot(j, i) {
    if (j === LAST) {
      var low = LOW.words.find(function (w) {
        return w.i === i;
      });
      return low ? [low.x + low.width / 2, low.y + 13] : null;
    }
    var t = X[V].toks[i];
    if (j !== 2) {
      var o = centre(t);
      if (j === 1) o[0] += PUSH[i];
      return o;
    }
    var a = seat(i);
    return [a[0] + (t.t.length * TC) / 2, a[1] + 13];
  }
  function build() {
    var d = X[V];
    W = X.W;
    H = X.H;
    LH = X.LH;
    seats();
    part();
    LOW = lay(MEANS[X.id], { tree: d.tree, W: W, H: H, seat: seat });
    /* the broken query can be a word short of the one the MIR is made of */
    LOW.words.forEach(function (w) {
      if (w.i !== null && !d.toks[w.i]) w.i = null;
    });
    cam.classList.toggle('xl', !!d.tree.big);
    var flat = d.toks
        .map(function (t, i) {
          return tk(t, i);
        })
        .join(''),
      q = d.diag,
      sq = q
        ? '<i class="sq" style="left:' +
          q.r.start.character * CH +
          'px;top:' +
          q.r.start.line * LH +
          'px;width:' +
          Math.max(1, q.r.end.character - q.r.start.character) * CH +
          'px"></i>'
        : '';
    var tree = sapling(d);
    var gone = lost(),
      names = d.toks
        .map(function (t, i) {
          var h = tk(t, i);
          var no = i === gone;
          if (!t.n && !no) return h;
          return h
            .replace('class="tk', 'class="nm' + (no ? ' lost' : '') + ' tk')
            .replace('</span>', '<em>' + (no ? X.tag : t.n) + '</em></span>');
        })
        .join('');
    P = [
      ['text', 'Text', flat + sq],
      [
        'toks',
        'Tokens',
        d.toks
          .map(function (t, i) {
            return tk(t, i, 0, PUSH[i]);
          })
          .join(''),
      ],
      ['tree', 'Syntax tree', tree],
      ['names', 'Names', names],
    ]
      .concat(X.stages ? [['cols', 'Columns', wires()]] : [])
      .concat([['mir', 'MIR <i>Coming soon</i>', LOW.html]]);
    /* the same query, mended or broken again: its layers stay, and only the words that differ are written anew */
    var same = cam.getAttribute('data-id') === X.id;
    var inside = function (p) {
      return p[2] + '<u>' + p[1] + '</u>';
    };
    if (same)
      $$('.pl', cam).forEach(function (e, j) {
        patch(e, inside(P[j]));
      });
    else
      cam.innerHTML = P.map(function (p) {
        return (
          '<div class="pl ' +
          p[0] +
          '" style="width:' +
          W +
          'px;height:' +
          H +
          'px;margin:' +
          -H / 2 +
          'px 0 0 ' +
          -W / 2 +
          'px">' +
          inside(p) +
          '</div>'
        );
      }).join('');
    cam.setAttribute('data-id', X.id);
    P = $$('.pl', cam);
    tint = d.toks.map(function (t) {
      return shade(t.k);
    });
    FELL = $$('.pl.mir > .tk', cam);
    NOTES = $$('.pl.mir > em', cam);
    FELL.forEach(function (e, n) {
      var i = LOW.words[n].i;
      e.style.color = i === null ? '' : tint[i];
    });
    pick(null);
    pose();
  }
  /* the colour of a kind of word in the code theme */
  function shade(k) {
    if (!TINT[k]) {
      var e = document.createElement('i');
      e.className = 'x' + k;
      e.style.position = 'absolute';
      stage.appendChild(e);
      TINT[k] = k ? getComputedStyle(e).color : '#c3c9d6';
      e.remove();
    }
    return TINT[k];
  }
  /* the token the language server objects to */
  function star() {
    return X.bad.diag.i;
  }
  function lost() {
    return X[V].diag ? star() : -1;
  }
  /* every column is a line that runs down through the stages, and ends where the query lets go of it */
  function wires() {
    var d = X[V],
      S = X.stages,
      base = X.cols,
      y = function (r) {
        return r * LH + 15;
      },
      s = '',
      v = function (n) {
        return n.toFixed(1);
      },
      text = X.good.lines.join(' '),
      end = H + 6,
      rows = [];
    var places = S.map(function (st) {
      var few = st.cols.length <= 14,
        m = {};
      st.cols.forEach(function (c, i) {
        m[c] = few
          ? W * (0.08 + (0.84 * (i + 0.5)) / st.cols.length)
          : base.indexOf(c) >= 0
            ? (W * (base.indexOf(c) + 0.5)) / base.length
            : null;
      });
      return m;
    });
    var names = [];
    S.forEach(function (st) {
      st.cols.forEach(function (c) {
        if (names.indexOf(c) < 0) names.push(c);
      });
    });
    names.forEach(function (c) {
      var made = base.indexOf(c) < 0,
        used = new RegExp('\\b' + c + '\\b').test(text),
        first = S.findIndex(function (st) {
          return st.cols.indexOf(c) >= 0;
        }),
        lastS = first;
      while (lastS + 1 < S.length && S[lastS + 1].cols.indexOf(c) >= 0) lastS++;
      var tok = made
          ? d.toks.find(function (t) {
              return t.t === c && t.l >= S[first].from;
            }) ||
            d.toks.find(function (t) {
              return t.t === c;
            })
          : null,
        x = made && tok ? centre(tok)[0] : places[first][c],
        cy = made && tok ? y(tok.l) : -16,
        p = 'M' + v(x) + ' ' + v(cy);
      for (var i = first; i <= lastS; i++) {
        var to = places[i][c];
        if (to === null || to === undefined) to = x;
        var a = Math.max(cy, y(S[i].from) - LH * 0.35),
          b = i === lastS && lastS < S.length - 1 ? y(S[i + 1].from) - LH * 0.25 : i === S.length - 1 ? end : y(S[i].to) + LH * 0.3;
        if (Math.abs(to - x) > 0.5) {
          var m = Math.min(b, a + Math.max(LH * 0.8, (b - a) * 0.8));
          p += 'V' + v(a) + 'C' + v(x) + ' ' + v((a + m) / 2) + ' ' + v(to) + ' ' + v((a + m) / 2) + ' ' + v(to) + ' ' + v(m);
          x = to;
          cy = m;
        }
        if (b > cy) {
          p += 'V' + v(b);
          cy = b;
        }
      }
      s +=
        '<path d="' +
        p +
        '" stroke="' +
        (made ? '#ffcc00' : used ? '#4fe3c1' : '#5d6472') +
        '" stroke-width="' +
        (made ? 2.1 : used ? 1.5 : 0.8) +
        '" opacity="' +
        (used ? 1 : 0.62) +
        '"/>';
      if (made && tok) s += '<circle cx="' + v(centre(tok)[0]) + '" cy="' + v(y(tok.l)) + '" r="4.5" fill="#ffcc00" stroke="none"/>';
    });
    if (d.diag) {
      var q = centre(d.toks[d.diag.i]);
      s += '<circle cx="' + v(q[0]) + '" cy="' + v(q[1]) + '" r="9" stroke="#ff6262" stroke-width="1.75"/>';
    }
    S.forEach(function (st, i) {
      if (!i || st.cols.length !== S[i - 1].cols.length) rows.push([st.from, st.cols.length]);
    });
    return (
      '<svg width="' +
      W +
      '" height="' +
      H +
      '" fill="none" stroke-linecap="round">' +
      s +
      '</svg>' +
      rows
        .map(function (r, i) {
          return (
            '<b style="left:' +
            (W + 44) +
            'px;top:' +
            r[0] * LH +
            'px">' +
            r[1] +
            (i && i < rows.length - 1 ? '' : '<small>columns</small>') +
            '</b>'
          );
        })
        .join('')
    );
  }
  function pick(i) {
    cur = i;
    $$('.hot', cam).forEach(function (e) {
      e.classList.remove('hot');
    });
    if (i !== null && i >= 0)
      $$('[data-i="' + i + '"]', cam).forEach(function (e) {
        e.classList.add('hot');
      });
    var w = way(i);
    $$('.pl.tree path', cam).forEach(function (e) {
      e.classList.toggle('hot', !!w[e.getAttribute('data-c')]);
    });
    tell();
    wake();
  }
  function shown() {
    return cur !== null ? cur : step >= 3 ? star() : null;
  }
  function tell() {
    var d = X[V],
      i = shown(),
      t = i === null ? null : d.toks[i],
      h = '';
    if (cur === null && step === LAST)
      h =
        (d.diag
          ? '<code class="e">' + esc(d.diag.code) + '</code><p>' + code(d.diag.m) + '</p>'
          : '<code>\u2713 No errors</code><p>The platform would accept this query.</p>') +
        (ms ? '<s>Checked in this page in ' + ms + ' ms</s>' : '');
    else if (t && (cur !== null || (step >= 3 && step < END))) {
      h =
        '<code>' +
        esc(t.t) +
        '</code><p>' +
        (i === lost()
          ? {
              type: 'This is where a number meets text.',
              spl: 'It opens here, and nothing closes it.',
              esql: 'Elastic has no function of this name.',
              cql: '<code>groupBy()</code> has no such parameter.',
              big: 'No join has this kind.',
            }[X.id]
          : t.cols
            ? 'A table with ' + t.cols + ' columns.'
            : t.h
              ? code(t.h)
              : 'A' + (/^[aeiou]/.test(WORD[t.k]) ? 'n ' : ' ') + WORD[t.k] + '.') +
        '</p><s>' +
        (i === lost() ? 'Line ' : (t.n ? esc(t.n) : WORD[t.k]) + ', line ') +
        (t.l + 1) +
        '</s>';
    } else if (step > 0 && step < END)
      h = '<code>' + (matchMedia('(hover:hover)').matches ? 'Point at' : 'Tap') + ' a word</code><p>It stays marked in every layer.</p>';
    card.innerHTML = h;
    card.toggleAttribute('data-off', !h);
  }
  /* the layer above stands higher while the tree is read, so the words do not cover it */
  function lift() {
    return (1.55 + 0.55 * clamp(f - 1, 0, 1)) * (X.bad.tree.big ? 1.3 : 1);
  }
  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }
  function mix(a, b, k) {
    return a + (b - a) * k;
  }
  /* the layers start as one tight sheaf. Each step lifts the read ones away and leaves the next on top;
     the last step spreads all five. Dragging turns the whole thing. */
  var ox = 0,
    oy = 0,
    vx = 0,
    vy = 0,
    drag = null,
    /* the size of the stage, asked for again only when it changes */
    room = null;
  function pose() {
    if (!X) return;
    var r = (room ??= stage.getBoundingClientRect()),
      narrow = r.width < 980,
      k1 = mix(0.72, 1, clamp(f, 0, 1)),
      deep = clamp(f - LAST, 0, 1),
      all = clamp(f - (LAST - 1), 0, 1),
      rx = mix(mix(41, 63, all), 55, deep) * k1 - my * 3 + oy,
      rz = -mix(mix(18, 27, all), 21, deep) * k1 + mx * 4 + ox;
    var free = narrow ? r.width : r.width - Math.max(360, r.width * 0.3),
      sc = Math.min(1.42, free / (W * mix(1.2, 1.28, all)), (r.height * (narrow ? 1.25 : 1.02)) / (H * 1.2 + W * 0.2 + 210));
    if (all > 0) sc = mix(sc, Math.min(sc * 0.84, (r.height / (narrow ? 1280 : 1010)) * (X.id === 'big' ? 0.8 : 1)), all);
    /* at the end three layers are left: the text, the tree, and the MIR as far below the tree as the tree is below the text */
    var apart = (H * 0.56 + 66) / 0.82,
      down = apart * (X.bad.tree.big ? 0.8 : 1),
      wide = (W + 60) * 0.934 + (H + 44) * 0.358,
      tall = ((W + 60) * 0.358 + (H + 44) * 0.934) * 0.574 + 2 * down * 0.82 + 30;
    sc = mix(sc, Math.min(1.25, (free * 0.92) / wide, (r.height * 0.86) / tall), deep);
    var g = GAP * mix(1, 1.1, all),
      focus = Math.min(f, LAST - 1),
      mid = (LAST - 1) / 2;
    cam.style.transform =
      'translate3d(' +
      (narrow ? 0 : (r.width - free) / 2 - r.width * 0.01).toFixed(1) +
      'px,' +
      (r.height * mix(narrow ? 0.04 : 0.05, narrow ? 0.02 : -0.02 * deep, all)).toFixed(1) +
      'px,0) scale(' +
      sc.toFixed(4) +
      ') rotateX(' +
      rx.toFixed(2) +
      'deg) rotateZ(' +
      rz.toFixed(2) +
      'deg)';
    var high = P.map(function (p, j) {
      var d = j - focus,
        z = mix(d < 0 ? -d * g * lift() : -d * 15, -(j - mid) * g, all);
      return mix(j === LAST ? -(1 - mid) * g : z, j === 0 ? down : j === LAST ? -down : (2 - j) * 20, deep);
    });
    P.forEach(function (p, j) {
      var d = j - focus,
        o = d < 0 ? Math.max(0.1, 1 + d * 0.72) : 1,
        stays = j === 0 || j === 2;
      if (d < -1) o = Math.max(0.05, 0.28 + (d + 1) * 0.13);
      o = mix(o, 1, all) * (stays ? 1 : 1 - clamp(deep * 2.5, 0, 1));
      if (j === LAST) o = clamp((deep - 0.2) / 0.4, 0, 1);
      p.style.transform = 'translateZ(' + high[j].toFixed(1) + 'px)';
      p.style.opacity = o.toFixed(3);
      p.style.visibility = o ? '' : 'hidden';
      p.classList.toggle('on', deep > 0.5 ? j === LAST : all > 0.5 ? j === 0 : j < LAST && Math.abs(d) < 0.5);
      p.classList.toggle('off', deep > 0.5 ? !stays && j < LAST : j === LAST || (all <= 0.5 && Math.abs(d) >= 0.5));
      p.classList.toggle('under', all < 0.02 && d > 0.5 && j < LAST);
    });
    fall(high);
    root.classList.toggle('done', all > 0.5);
    root.classList.toggle('low', deep > 0.15);
    threads(
      r,
      all,
      deep,
      focus,
      high,
      [
        narrow ? 0 : (r.width - free) / 2 - r.width * 0.01,
        r.height * mix(narrow ? 0.04 : 0.05, narrow ? 0.02 : -0.02 * deep, all),
        sc,
        (rx * Math.PI) / 180,
        (rz * Math.PI) / 180,
      ],
    );
  }
  /* the words of the tree come down into the MIR: each starts on its leaf and lands in its step */
  function fall(high) {
    LOW.words.forEach(function (w, n) {
      var k = fallen(w, LOW.rows, go),
        e = FELL[n],
        a = w.i === null ? null : spot(2, w.i),
        up = 1 - k;
      w.k = k;
      w.at = a ? [mix(a[0], w.x + w.width / 2, k), mix(a[1], w.y + 13, k), mix(high[2], high[LAST], k)] : null;
      if (w.done === e && w.was === k && (k === 0 || k === 1)) return;
      w.done = e;
      w.was = k;
      e.style.opacity = Math.min(1, a ? k * 12 : k * k).toFixed(3);
      e.style.transform = a
        ? 'translate3d(' +
          (w.at[0] - w.x - w.width / 2).toFixed(1) +
          'px,' +
          (w.at[1] - w.y - 13).toFixed(1) +
          'px,' +
          ((high[2] - high[LAST]) * up + 1).toFixed(1) +
          'px)'
        : 'translateZ(1px)';
    });
    NOTES.forEach(function (e, n) {
      e.style.opacity = noted(n, LOW.rows, go).toFixed(2);
    });
  }
  /* threads between the layers, drawn over them with the same projection the browser gives the layers */
  function threads(r, all, deep, focus, high, m) {
    var k = Math.min(devicePixelRatio || 1, 2),
      w = Math.round(r.width * k),
      h = Math.round(r.height * k);
    if (sheet.width !== w || sheet.height !== h) {
      sheet.width = w;
      sheet.height = h;
    }
    g2.setTransform(k, 0, 0, k, 0, 0);
    g2.clearRect(0, 0, r.width, r.height);
    g2.lineCap = 'round';
    var cx = Math.cos(m[3]),
      sx = Math.sin(m[3]),
      cz = Math.cos(m[4]),
      sz = Math.sin(m[4]),
      ex = r.width * 0.6,
      ey = r.height * 0.4,
      i = shown(),
      on = i !== null && i >= 0 && f > 0.6,
      loom = Math.max(clamp(1 - Math.abs(f - 2) * 1.6, 0, 1), all * 0.6);
    function at(j, x, y, z) {
      x -= W / 2;
      y -= H / 2;
      if (z === undefined) z = high[j];
      var a = x * cz - y * sz,
        b = x * sz + y * cz,
        q = 2600 / (2600 - (b * sx + z * cx)),
        X = r.width / 2 + m[0] + a * m[2],
        Y = r.height / 2 + m[1] + (b * cx - z * sx) * m[2];
      return [ex + (X - ex) * q, ey + (Y - ey) * q];
    }
    function hang(a, b, dot) {
      var d = (b[1] - a[1]) * 0.5;
      g2.beginPath();
      g2.moveTo(a[0], a[1]);
      g2.bezierCurveTo(a[0], a[1] + d, b[0], b[1] - d, b[0], b[1]);
      g2.stroke();
      g2.beginPath();
      g2.arc(b[0], b[1], dot, 0, 7);
      g2.fill();
    }
    /* how the words fall into the tree: a hair from each token to its leaf, while the tree is the subject */
    if (loom > 0.02)
      X[V].toks.forEach(function (t, n) {
        if (seat(n)[3]) return;
        var a = spot(1, n),
          b = spot(2, n);
        g2.globalAlpha = loom * (1 - deep) * Math.max(0.13, Math.min(0.55, 15 / X[V].toks.length));
        g2.strokeStyle = g2.fillStyle = tint[n];
        g2.lineWidth = 1;
        hang(at(1, a[0], a[1] + 15), at(2, b[0], b[1] - 11), 1.8);
        if (!deep) return;
        a = spot(0, n);
        g2.globalAlpha = deep * 0.16;
        hang(at(0, a[0], a[1] + 15), at(2, b[0], b[1] - 11), 1.8);
      });
    /* and from the tree into the MIR: every word of a step hangs from the leaf it was made of */
    if (deep)
      LOW.words.forEach(function (w) {
        if (!w.at || !w.k) return;
        var a = spot(2, w.i);
        /* it is bright while the word is on its way, and steps back once it is there; the head of a step keeps it */
        g2.globalAlpha = deep * Math.min(1, w.k * 5) * (w.c || w.l ? mix(0.8, 0.22, w.k) : 0.85);
        g2.strokeStyle = g2.fillStyle = tint[w.i];
        g2.lineWidth = 1.25;
        hang(at(2, a[0], a[1] + 11), at(LAST, w.at[0], w.at[1] - 11, w.at[2]), 2);
      });
    g2.globalAlpha = 1;
    if (!on) return;
    /* the chosen word keeps one thread through every layer, and it bends where the tree moves the word */
    g2.strokeStyle = g2.fillStyle = '#ffcc00';
    g2.lineWidth = 2.25;
    g2.globalAlpha = 1 - clamp(deep * 2.5, 0, 1);
    if (deep < 0.4)
      for (var j = 0; j < LAST - 1; j++) {
        if (all < 0.02 && j > focus - 0.4) break;
        var a = spot(j, i),
          b = spot(j + 1, i);
        hang(at(j, a[0], a[1] + (j === 2 ? 12 : 14)), at(j + 1, b[0], b[1] - (j === 1 ? 12 : j === 3 ? 0 : 14)), 3.2);
      }
    if (deep > 0.4) {
      var text = spot(0, i),
        leaf = spot(2, i);
      g2.globalAlpha = (deep - 0.4) / 0.6;
      hang(at(0, text[0], text[1] + 14), at(2, leaf[0], leaf[1] - 12), 3.2);
      LOW.words.forEach(function (w) {
        if (w.i === i && w.k) hang(at(2, leaf[0], leaf[1] + 12), at(LAST, w.at[0], w.at[1] - 12, w.at[2]), 3.2);
      });
    }
    g2.globalAlpha = 1;
  }
  function frame(t) {
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016,
      k2 = 1 - Math.exp(-dt * 6);
    last = t;
    /* a spring without a bounce: every move starts and ends gently, also when the next step comes in the middle of one */
    pace += (SPRING * SPRING * (step - f) - 2 * SPRING * pace) * dt;
    f += pace * dt;
    if (step === END && f > LAST + 0.7) go += dt;
    else if (step < END && f < LAST + 0.2) go = 0;
    var walk = step === END && go < LOWERED;
    mx += (tx - mx) * k2;
    my += (ty - my) * k2;
    if (!drag) {
      ox += vx * dt;
      oy += vy * dt;
      vx *= Math.exp(-dt * 3);
      vy *= Math.exp(-dt * 3);
      ox *= Math.exp(-dt * 0.55);
      oy *= Math.exp(-dt * 0.9);
    }
    pose();
    if (
      seen &&
      (walk ||
        Math.abs(step - f) + Math.abs(pace) > 0.002 ||
        Math.abs(tx - mx) + Math.abs(ty - my) > 0.002 ||
        drag ||
        Math.abs(ox) + Math.abs(oy) + Math.abs(vx) + Math.abs(vy) > 0.05)
    )
      onFrame(frame);
    else {
      last = 0;
      fade = 0;
    }
  }
  function wake() {
    if (fade || !X) return;
    if (calm.matches) {
      f = step;
      pace = 0;
      mx = my = 0;
      go = step === END ? LOWERED : 0;
      pose();
      return;
    }
    fade = 1;
    onFrame(frame);
  }
  function set(n) {
    if (n === step) return;
    step = n;
    /* a query has to be right before it means something: the last layer is of the fixed one */
    if (n === END ? V === 'bad' : mended) {
      mended = n === END;
      turn();
    }
    $$('button', list).forEach(function (b, i) {
      b.toggleAttribute('aria-current', i === n);
    });
    pick(null);
  }
  function turn() {
    V = V === 'bad' ? 'good' : 'bad';
    words();
    build();
    time();
  }
  /* it plays once by itself, stops when you take over, and waits while you point at a word */
  function hold() {
    return step === LAST ? 6 : HOLD[step];
  }
  function bar() {
    [list, dots].forEach(function (l) {
      Array.from(l.children).forEach(function (e, i) {
        var p = i < step ? (l === dots ? 1 : 0) : i > step ? 0 : auto && step < END ? (clock / hold()).toFixed(3) : 1;
        if (e.p !== p) e.style.setProperty('--p', (e.p = p));
      });
    });
    var say = auto ? 'Pause' : step === END ? 'Play again' : 'Play';
    if (play.textContent !== say) play.textContent = say;
  }
  function tick(t) {
    if (!seen || !auto || document.hidden) {
      was = 0;
      tick.on = false;
      return;
    }
    onFrame(tick);
    var dt = was ? Math.min(0.05, (t - was) / 1000) : 0;
    was = t;
    if (over) return;
    clock += dt;
    /* the mistake is mended in front of the reader before the query is lowered: only a right one has a meaning */
    if (step === LAST && V === 'bad' && clock > 3.6) {
      mended = true;
      turn();
    }
    if (clock >= hold()) {
      clock = 0;
      if (step < END) set(step + 1);
      if (step === END) auto = false;
    }
    bar();
  }
  function run() {
    if (!tick.on && auto && seen && X) {
      tick.on = true;
      onFrame(tick);
    }
  }
  function jump(n) {
    auto = false;
    clock = 0;
    set(n);
    bar();
  }
  watch(
    IntersectionObserver,
    function (e) {
      seen = e.at(-1).isIntersecting;
      run();
      if (seen) wake();
    },
    { threshold: 0.3 },
  ).observe(root);
  document.addEventListener('visibilitychange', run, { signal });
  addEventListener(
    'resize',
    function () {
      room = null;
      pose();
    },
    { signal },
  );
  [list, dots].forEach(function (l) {
    l.addEventListener(
      'click',
      function (e) {
        var b = e.target.closest('[data-step]');
        if (b) jump(+b.getAttribute('data-step'));
      },
      { signal },
    );
  });
  play.addEventListener(
    'click',
    function () {
      if (auto) {
        auto = false;
        bar();
        return;
      }
      if (step === END) set(0);
      clock = 0;
      auto = true;
      bar();
      run();
    },
    { signal },
  );
  stage.addEventListener(
    'pointerenter',
    function (e) {
      over = e.pointerType !== 'touch';
    },
    { signal },
  );
  flip.addEventListener(
    'click',
    function () {
      auto = false;
      mended = false;
      if (step === END) step = LAST;
      turn();
    },
    { signal },
  );
  stage.addEventListener(
    'pointerdown',
    function (e) {
      if (e.button || calm.matches) return;
      drag = [e.clientX, e.clientY, e.timeStamp, 0];
      vx = vy = 0;
    },
    { signal },
  );
  addEventListener(
    'pointermove',
    function (e) {
      if (!drag) return;
      var dx = e.clientX - drag[0],
        dy = e.clientY - drag[1],
        dt = Math.max(8, e.timeStamp - drag[2]) / 1000;
      drag[3] += Math.abs(dx) + Math.abs(dy);
      if (drag[3] < 5) return;
      stage.setAttribute('data-drag', '');
      ox = clamp(ox + dx * 0.16, -70, 70);
      vx = clamp((dx * 0.16) / dt, -120, 120);
      if (e.pointerType !== 'touch') {
        oy = clamp(oy - dy * 0.12, -34, 22);
        vy = clamp((-dy * 0.12) / dt, -80, 80);
      }
      drag[0] = e.clientX;
      drag[1] = e.clientY;
      drag[2] = e.timeStamp;
      wake();
    },
    { signal },
  );
  ['pointerup', 'pointercancel'].forEach(function (n) {
    addEventListener(
      n,
      function () {
        if (drag) {
          drag = null;
          stage.removeAttribute('data-drag');
          wake();
        }
      },
      { signal },
    );
  });
  /* only a pointer that moves picks a word: scrolling carries the layers past a still one */
  ['pointermove', 'pointerdown'].forEach(function (n) {
    stage.addEventListener(
      n,
      function (e) {
        var t = e.target.closest('[data-i]'),
          i = t ? +t.getAttribute('data-i') : null;
        if (t && !(drag && drag[3] > 5) && i !== cur) {
          if (e.pointerType === 'touch') {
            auto = false;
            bar();
          }
          pick(i);
        }
      },
      { signal },
    );
  });
  stage.addEventListener(
    'pointerleave',
    function () {
      over = false;
      pick(null);
    },
    { signal },
  );
  stage.addEventListener(
    'click',
    function (e) {
      if (!e.target.closest('[data-i]')) pick(null);
    },
    { signal },
  );
  root.addEventListener(
    'pointermove',
    function (e) {
      if (e.pointerType === 'touch') return;
      var r = root.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
      wake();
    },
    { signal },
  );
  /* another language, another mistake */
  var tabs = $('[data-xr-ex]', root);
  function open(n) {
    AT = n;
    X = ALL[n];
    go = 0;
    var end = step === END;
    LAST = X.stages ? 5 : 4;
    END = LAST + 1;
    clock = 0;
    step = end ? END : Math.min(step, LAST);
    mended = end;
    V = end ? 'good' : 'bad';
    ms = null;
    f = Math.min(f, step);
    $$('button', tabs).forEach(function (b, i) {
      b.setAttribute('aria-pressed', String(i === n));
    });
    stage.setAttribute(
      'aria-label',
      'A ' +
        X.lines +
        '-line ' +
        X.name +
        ' query as layers: text, tokens, a syntax tree, names' +
        (X.stages ? ', the columns that survive each stage' : '') +
        ', and, coming soon, what it means',
    );
    words();
    build();
    time();
  }
  tabs.addEventListener(
    'click',
    function (e) {
      var b = e.target.closest('button');
      if (!b || !ALL) return;
      var n = $$('button', tabs).indexOf(b);
      if (n === AT) return;
      if (auto) {
        auto = false;
      }
      if (calm.matches) {
        open(n);
        return;
      }
      cam.classList.add('swap');
      after(function () {
        open(n);
        f = Math.max(0, step - 0.8);
        wake();
        cam.classList.remove('swap');
      }, 190);
    },
    { signal },
  );
  /* the real server, on the same query, now */
  function time() {
    var text = X[V].lines.join('\n');
    if (engine.state.s !== 'ready') return;
    var n = 0,
      best = 1e9,
      me = X.id + V;
    (function run() {
      engine
        .ask('open', { uri: 'file:///xray.' + X.id + V + '.' + X.lang, lang: X.lang, text: text + ' '.repeat(n % 2) })
        .then(function (r) {
          if (me !== X.id + V) return;
          best = Math.min(best, r.ms);
          if (++n < 6) return run();
          ms = best < 10 ? best.toFixed(2) : String(Math.round(best));
          tell();
        });
    })();
  }
  Promise.all([
    import('@/lib/home/xray.json').then(function (m) {
      return m.default;
    }),
    import('@/lib/home/mir.json').then(function (m) {
      return m.default;
    }),
    document.fonts ? document.fonts.load('500 15px "JetBrains Mono Variable"').catch(function () {}) : null,
  ]).then(function (d) {
    ALL = d[0];
    MEANS = d[1];
    ALL.forEach(function (x) {
      x.lines = x.bad.lines.length;
    });
    X = ALL[0];
    tabs.innerHTML = ALL.map(function (x, i) {
      return (
        '<button type="button" aria-pressed="' +
        !i +
        '"><img src="/icons/platforms/' +
        x.img +
        '" alt=""><span><b>' +
        x.name +
        '</b>' +
        x.what +
        '</span></button>'
      );
    }).join('');
    var s = document.createElement('span');
    s.className = 'tk';
    s.style.visibility = 'hidden';
    s.textContent = '0'.repeat(50);
    stage.appendChild(s);
    CH = s.offsetWidth / 50 || CH;
    s.remove();
    open(0);
    f = step;
    pose();
    run();
    engine.on(signal, function (s) {
      if (s.s === 'ready') time();
    });
    time();
  });
  watch(ResizeObserver, function () {
    room = null;
    pose();
  }).observe(stage);

  return stop;
}

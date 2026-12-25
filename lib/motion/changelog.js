import { copyText } from '@/lib/site/toast';
import { escapeHtml, shell, tint } from '@/lib/site/tint';
import { scope } from './scope';

const DATA = '/changelog/data.json';

/* The changelog. Every release of every project in one stream, from /changelog/data.json. The water in the
   header is the same data: one stroke for each change, at the date it shipped. Added and changed rise above
   the line, fixes sink below it, breaking changes are the red foam on top. The yellow line is the reader:
   put it on the version you run, and the page answers with what breaks and what to do since then. */
export function mountChangelog(view) {
  const { signal, watch, stop } = scope();

  var $ = function (s, r) {
      return (r || view).querySelector(s);
    },
    $$ = function (s, r) {
      return Array.from((r || view).querySelectorAll(s));
    };
  var esc = escapeHtml,
    calm = matchMedia('(prefers-reduced-motion:reduce)');
  var KINDS = ['breaking', 'added', 'changed', 'deprecated', 'removed', 'fixed', 'security'],
    NAME = {
      breaking: 'Breaking',
      added: 'Added',
      changed: 'Changed',
      deprecated: 'Deprecated',
      removed: 'Removed',
      fixed: 'Fixed',
      security: 'Security',
      upgrade: 'Upgrade steps',
    };
  var TONE = {
    breaking: 'breaking',
    added: 'added',
    changed: 'changed',
    deprecated: 'changed',
    removed: 'changed',
    fixed: 'fixed',
    security: 'fixed',
  };
  var CAP = 6,
    SMALL = 3,
    D = null,
    byId = {},
    proj = {},
    loading = null,
    water = null;
  var st = { p: '', k: '', q: '', since: null, open: {}, more: {}, at: '' };

  /* ---- words ---- */
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function day(d) {
    var a = d.split('-');
    return +a[2] + ' ' + MON[a[1] - 1] + ' ' + a[0];
  }
  function cmp(a, b) {
    a = a.split('.');
    b = b.split('.');
    return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  }
  function many(n, one, more) {
    return n + ' ' + (n === 1 ? one : more || one + 's');
  }
  function plain(s) {
    return s
      .replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')
      .replace(/\*\*/g, '')
      .replace(/`/g, '');
  }
  function inline(s, dead) {
    return s
      .split(/(`[^`]+`)/)
      .map(function (x, i) {
        if (i % 2) return '<code>' + esc(x.slice(1, -1)).replace(/(^|\s)(--[a-z][\w-]*)/g, '$1<span class="nw">$2</span>') + '</code>';
        return esc(x);
      })
      .join('')
      .replace(/\*\*([\s\S]+?)\*\*/g, '<b>$1</b>')
      .replace(/\[((?:[^\[\]]|\[[^\]]*\])+)\]\((https?:[^)\s]+|\/[^)\s]*)\)/g, function (all, text, href) {
        return dead ? text : '<a href="' + href + '"' + (href[0] === '/' ? '' : ' target="_blank" rel="noopener"') + '>' + text + '</a>';
      });
  }
  function md(s) {
    var out = [],
      list = [],
      code = null,
      lang = '';
    function end() {
      if (list.length)
        out.push(
          '<ul>' +
            list
              .map(function (l) {
                return '<li>' + inline(l) + '</li>';
              })
              .join('') +
            '</ul>',
        );
      list = [];
    }
    s.split('\n').forEach(function (l) {
      if (/^```/.test(l)) {
        if (code) {
          out.push('<pre tabindex="0">' + tint(lang, code.join('\n')) + '</pre>');
          code = null;
        } else {
          end();
          code = [];
          lang = l.slice(3).trim();
        }
        return;
      }
      if (code) return void code.push(l);
      if (/^- /.test(l)) return void list.push(l.slice(2));
      end();
      if (l.trim()) out.push('<p>' + inline(l) + '</p>');
    });
    end();
    return out.join('');
  }
  var words = [];
  /* marks the searched words in the text of a node, never in its tags */
  function light(html) {
    if (!words.length) return html;
    var re = new RegExp(
      '(' +
        words
          .map(function (w) {
            return esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          })
          .join('|') +
        ')',
      'gi',
    );
    return html
      .split(/(<[^>]+>|&[a-z#0-9]+;)/)
      .map(function (x, i) {
        return i % 2 ? x : x.replace(re, '<mark>$1</mark>');
      })
      .join('');
  }

  /* ---- the data ---- */
  function load() {
    return (
      loading ||
      (loading = fetch(DATA)
        .then(function (r) {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        })
        .then(function (d) {
          D = d;
          d.projects.forEach(function (p) {
            proj[p.id] = p;
            p.rs = [];
          });
          d.releases.forEach(function (r) {
            r.id = r.p + '-' + r.v;
            byId[r.id] = r;
            proj[r.p].rs.push(r);
            r.n = {};
            r.ch.forEach(function (c) {
              r.n[c.k] = (r.n[c.k] || 0) + 1;
              c.t = plain(
                c.h +
                  ' ' +
                  (c.b || '') +
                  ' ' +
                  (c.g || '') +
                  ' ' +
                  (c.r || [])
                    .map(function (x) {
                      return x[0];
                    })
                    .join(' '),
              ).toLowerCase();
            });
            r.t = (proj[r.p].name + ' ' + r.v + ' ' + plain(r.s)).toLowerCase();
            r.up.forEach(function (u) {
              u.q = plain(u.t).toLowerCase();
            });
          });
          d.projects.forEach(function (p) {
            p.rs.sort(function (a, b) {
              return cmp(b.v, a.v);
            });
          });
          var first = d.releases.find(function (r) {
            return r.ch.length > SMALL;
          });
          if (first) st.open[first.id] = 1;
          controls();
          water = Tide();
          return d;
        })
        .catch(function (e) {
          loading = null;
          if (signal.aborted) throw e;
          $('[data-cl-log]').innerHTML =
            '<p class="cl-wait">The releases did not load. Read them on <a href="https://github.com/opentidehq/opentide/releases">GitHub</a>.</p>';
          throw e;
        }))
    );
  }
  function newest(p) {
    return proj[p].rs[0];
  }
  function since() {
    return st.since
      ? proj[st.since.p].rs.filter(function (r) {
          return cmp(r.v, st.since.v) > 0;
        })
      : null;
  }

  /* ---- what is on the page: a release passes with the entries that match ---- */
  function hits(r, k) {
    k = k === undefined ? st.k : k;
    var all =
      words.length &&
      words.every(function (w) {
        return r.t.indexOf(w) >= 0;
      });
    function ok(t) {
      return (
        all ||
        words.every(function (w) {
          return t.indexOf(w) >= 0;
        })
      );
    }
    return {
      ch:
        k === 'upgrade'
          ? []
          : r.ch.filter(function (c) {
              return (!k || c.k === k) && ok(c.t);
            }),
      up:
        k && k !== 'upgrade'
          ? []
          : r.up.filter(function (u) {
              return ok(u.q);
            }),
      all: all,
    };
  }
  function pool() {
    var s = since();
    return s && s.length
      ? s
      : D.releases.filter(function (r) {
          return !st.p || r.p === st.p;
        });
  }

  /* ---- drawing ---- */
  /* the changes of one release as strokes on a small wave, in the order the list has them */
  function tally(r) {
    var n = r.ch.length,
      rows = n > 48 ? 4 : n > 16 ? 3 : n > 5 ? 2 : 1,
      cols = Math.ceil(n / rows),
      A = Math.min(9, 1.5 + n / 14),
      H = rows * 6 + A * 2 + 4,
      by = {},
      i;
    for (i = 0; i < n; i++) {
      var c = Math.floor(i / rows),
        y = 2 + A + (i % rows) * 6 + 3,
        a = c * 0.32 + 0.6,
        sl = (Math.cos(a) * A * 0.32) / 7,
        x = 5 + c * 7;
      y += Math.sin(a) * A;
      var t = TONE[r.ch[i].k];
      by[t] =
        (by[t] || '') +
        'M' +
        (x - 2.4).toFixed(1) +
        ' ' +
        (y - 2.4 * sl).toFixed(1) +
        'L' +
        (x + 2.4).toFixed(1) +
        ' ' +
        (y + 2.4 * sl).toFixed(1);
    }
    var W = cols * 7 + 6;
    return (
      '<svg class="cl-tally" viewBox="0 0 ' +
      W +
      ' ' +
      H.toFixed(0) +
      '" width="' +
      W +
      '" height="' +
      H.toFixed(0) +
      '" aria-hidden="true">' +
      Object.keys(by)
        .map(function (t) {
          return '<path data-k="' + t + '" d="' + by[t] + '"/>';
        })
        .join('') +
      '</svg>'
    );
  }
  function refs(c) {
    return (c.r || [])
      .map(function (x) {
        return '<a href="' + esc(x[1]) + '" target="_blank" rel="noopener">' + esc(x[0]) + '</a>';
      })
      .join(' ');
  }
  /* a match that is only in the detail: the words around it, under the headline */
  function found(c) {
    var head = plain(c.h).toLowerCase(),
      miss = words.filter(function (w) {
        return head.indexOf(w) < 0;
      });
    if (!miss.length) return '';
    var t = plain(c.b).replace(/\s+/g, ' '),
      low = t.toLowerCase(),
      at = -1;
    miss.some(function (w) {
      return (at = low.indexOf(w)) >= 0;
    });
    if (at < 0) return '';
    var a = Math.max(0, at - 60),
      z = Math.min(t.length, at + 110);
    if (a) a = t.indexOf(' ', a) + 1;
    if (z < t.length) z = t.lastIndexOf(' ', z);
    return '<span class="cl-f">' + (a ? '\u2026 ' : '') + light(esc(t.slice(a, z))) + (z < t.length ? ' \u2026' : '') + '</span>';
  }
  function entry(c) {
    var h = '<span class="cl-h">' + light(inline(c.h, true)) + '</span>' + (c.g ? '<span class="cl-g">' + esc(c.g) + '</span>' : ''),
      hard = /\*\*/.test(c.h) ? ' data-part' : '';
    if (!c.b) return '<div class="cl-e"' + hard + '><div>' + h + '</div>' + (c.r ? '<p class="cl-r">' + refs(c) + '</p>' : '') + '</div>';
    return (
      '<details class="cl-e"' +
      hard +
      '><summary>' +
      h +
      found(c) +
      '</summary><div class="cl-d">' +
      light(md(c.b)) +
      (c.r ? '<p class="cl-r">' + refs(c) + '</p>' : '') +
      '</div></details>'
    );
  }
  function step(u, k) {
    return (
      '<li' +
      (k ? ' data-step="' + esc(k) + '"' : '') +
      '>' +
      (k ? '<label><input type="checkbox"' + (done(k) ? ' checked' : '') + '><span>' : '<span>') +
      light(inline(u.t)) +
      (k ? '</span></label>' : '</span>') +
      '</li>'
    );
  }
  function counts(r, h) {
    var n = {};
    h.ch.forEach(function (c) {
      n[c.k] = (n[c.k] || 0) + 1;
    });
    return KINDS.filter(function (k) {
      return n[k];
    })
      .map(function (k) {
        return '<span data-k="' + TONE[k] + '">' + n[k] + ' ' + NAME[k].toLowerCase() + '</span>';
      })
      .concat(h.up.length ? ['<span>' + many(h.up.length, 'upgrade step') + '</span>'] : [])
      .join('');
  }
  function lists(r, h) {
    var html = h.up.length
        ? '<section><h4 id="' +
          r.id +
          '-upgrade">Upgrade</h4><ol class="cl-steps">' +
          h.up
            .map(function (u) {
              return step(u);
            })
            .join('') +
          '</ol></section>'
        : '',
      focus = st.k || words.length;
    KINDS.forEach(function (k) {
      var es = h.ch.filter(function (c) {
          return c.k === k;
        }),
        key = r.id + k;
      if (!es.length) return;
      var cap = k === 'breaking' ? 12 : focus ? 10 : CAP,
        show = st.more[key] || es.length <= cap + 2 ? es.length : cap;
      var part =
        '<section' +
        (k === 'breaking' ? ' class="is-breaking"' : '') +
        '><h4>' +
        NAME[k] +
        ' <span>' +
        es.length +
        '</span></h4>' +
        (r.x && r.x[k] && !words.length ? '<div class="cl-x">' + md(r.x[k]) + '</div>' : '') +
        '<div class="cl-es">' +
        es.slice(0, show).map(entry).join('') +
        '</div>' +
        (show < es.length
          ? '<button class="cl-more" type="button" data-more="' +
            key +
            '">Show ' +
            (es.length - show) +
            ' more ' +
            NAME[k].toLowerCase() +
            '</button>'
          : '') +
        '</section>';
      html = k === 'breaking' ? part + html : html + part;
    });
    return html;
  }
  function foot(r, full) {
    var twin = r.p === 'opentide' && byId['crates-' + r.v] && cmp(r.v, D.artifacts.since) >= 0 ? byId['crates-' + r.v] : null,
      links = r.l,
      html = '';
    if (full && r.i)
      html +=
        '<div class="cl-get"><code>' +
        shell(r.i) +
        '</code><button class="copy" type="button" data-copy="' +
        esc(r.i) +
        '" data-said="Install command copied.">Copy</button></div>';
    if (full && twin)
      html +=
        '<dl class="cl-pub">' +
        D.artifacts.list
          .map(function (a) {
            return (
              '<div><dt>' +
              a[0] +
              '</dt><dd>' +
              inline(a[1]) +
              '</dd><dd>' +
              a[2]
                .map(function (l) {
                  return '<a href="' + l[1].replace('{v}', r.v) + '" target="_blank" rel="noopener">' + l[0] + '</a>';
                })
                .join('') +
              '</dd></div>'
            );
          })
          .join('') +
        '</dl>';
    if (full && r.p === 'crates' && r === newest('crates'))
      html +=
        '<details class="cl-crates"><summary>' +
        D.artifacts.crates.length +
        ' crates on crates.io at ' +
        r.v +
        '</summary><ul>' +
        D.artifacts.crates
          .map(function (c) {
            return (
              '<li><a href="https://crates.io/crates/' + c + '/' + r.v + '" target="_blank" rel="noopener"><code>' + c + '</code></a></li>'
            );
          })
          .join('') +
        '</ul></details>';
    if (full && twin)
      links = links.filter(function (l) {
        return !/^(PyPI|crates\.io|npm)$/.test(l[0]);
      });
    return (
      html +
      '<p class="cl-links">' +
      links
        .map(function (l) {
          return '<a href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + '</a>';
        })
        .join('') +
      (twin ? '<a href="#' + twin.id + '">Engine crates ' + r.v + ', ' + many(twin.ch.length, 'change') + '</a>' : '') +
      '</p>'
    );
  }
  function release(r) {
    var h = hits(r),
      focus = st.k || words.length,
      tiny = r.ch.length <= SMALL,
      open = focus || tiny || st.open[r.id],
      p = proj[r.p],
      top = newest(r.p) === r;
    var label = open && !focus ? 'Close' : 'Open';
    return (
      '<article class="cl-rel" id="cl-' +
      r.id +
      '" data-id="' +
      r.id +
      '"' +
      (open ? ' data-open' : '') +
      ' aria-labelledby="cl-' +
      r.id +
      '-v"><header><div><p class="cl-p">' +
      esc(p.name) +
      '</p><h2' +
      (/\.0$/.test(r.v) ? '' : ' class="is-patch"') +
      ' id="cl-' +
      r.id +
      '-v" tabindex="-1"><a href="#' +
      r.id +
      '"><span class="vh">' +
      esc(p.name) +
      ' </span>' +
      r.v +
      '</a></h2><p class="cl-date"><time datetime="' +
      r.d +
      '">' +
      day(r.d) +
      '</time>' +
      (top ? '<b>Newest</b>' : r.pre ? '<i>Pre-release</i>' : r.tagged ? '<i>Not on a registry</i>' : '') +
      '</p></div></header><div class="cl-body">' +
      (r.s ? '<p class="cl-s">' + light(inline(r.s)) + '</p>' : '') +
      (focus || tiny
        ? ''
        : '<button class="cl-toggle" type="button" data-toggle="' +
          r.id +
          '" aria-expanded="' +
          !!open +
          '">' +
          tally(r) +
          '<span class="cl-n">' +
          counts(r, h) +
          '</span><span class="cl-go">' +
          label +
          '</span></button>') +
      (open ? '<div class="cl-in">' + lists(r, h) + (focus ? '' : foot(r, !tiny || top || st.at === r.id)) + '</div>' : '') +
      '</div></article>'
    );
  }

  /* ---- the filters ---- */
  function controls() {
    $('[data-cl-tabs]').innerHTML =
      '<button type="button" data-p="">Everything</button>' +
      D.projects
        .map(function (p) {
          return '<button type="button" data-p="' + p.id + '">' + esc(p.short) + ' <span>' + newest(p.id).v + '</span></button>';
        })
        .join('');
    $('[data-cl-rp]').innerHTML = D.projects
      .map(function (p) {
        return (
          '<option value="' +
          p.id +
          '">' +
          esc(
            p.id === 'crates'
              ? 'the engine crates'
              : p.id === 'vscode'
                ? 'the VS Code extension'
                : p.id === 'explorer'
                  ? 'the explorer'
                  : p.name,
          ) +
          '</option>'
        );
      })
      .join('');
    versions('opentide');
  }
  function versions(p) {
    $('[data-cl-rp]').value = p;
    $('[data-cl-rv]').innerHTML =
      '<option value="">pick a version</option>' +
      proj[p].rs
        .map(function (r) {
          return '<option value="' + r.v + '">' + r.v + '</option>';
        })
        .join('');
    $('[data-cl-rv]').value = st.since && st.since.p === p ? st.since.v : '';
    fit();
  }
  /* a select is as wide as what it says */
  var ruler = document.createElement('canvas').getContext('2d');
  function fit() {
    $$('.cl-run select').forEach(function (s) {
      var c = getComputedStyle(s),
        o = s.selectedOptions[0];
      if (!o || !c.fontSize) return;
      ruler.font = c.fontWeight + ' ' + c.fontSize + ' ' + c.fontFamily;
      s.style.width =
        Math.ceil(
          ruler.measureText(o.textContent).width +
            (parseFloat(c.letterSpacing) || 0) * o.textContent.length +
            parseFloat(c.fontSize) * 0.95,
        ) + 'px';
    });
  }
  function draw() {
    if (!D) return;
    words = st.q
      .toLowerCase()
      .split(/\s+/)
      .filter(function (w) {
        return w.length > 1;
      })
      .slice(0, 6);
    var base = pool(),
      focus = st.k || words.length,
      shown = [],
      n = {},
      total = 0;
    base.forEach(function (r) {
      var h = hits(r, '');
      h.ch.forEach(function (c) {
        n[c.k] = (n[c.k] || 0) + 1;
      });
      if (h.up.length) n.upgrade = (n.upgrade || 0) + h.up.length;
      var m = hits(r);
      if (!focus || m.ch.length || m.up.length) {
        shown.push(r);
        total += st.k === 'upgrade' ? m.up.length : m.ch.length;
      }
    });
    $$('[data-cl-tabs] button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-p') === st.p));
    });
    $('[data-cl-kinds]').innerHTML =
      '<button type="button" data-kind="" aria-pressed="' +
      !st.k +
      '">All</button>' +
      ['breaking', 'upgrade', 'added', 'changed', 'deprecated', 'removed', 'fixed', 'security']
        .map(function (k) {
          return (
            '<button type="button" data-kind="' +
            k +
            '" aria-pressed="' +
            (st.k === k) +
            '"' +
            (n[k] || st.k === k ? '' : ' disabled') +
            '>' +
            NAME[k] +
            ' <span>' +
            (n[k] || 0) +
            '</span></button>'
          );
        })
        .join('');
    $('[data-cl-count]').textContent = !shown.length
      ? ''
      : focus
        ? many(total, st.k === 'upgrade' ? 'step' : 'change') + ' in ' + many(shown.length, 'release')
        : many(shown.length, 'release') +
          ', ' +
          many(total, 'change').replace(/\B(?=(\d{3})+ )/, ',') +
          (st.since && since().length ? ' since ' + st.since.v : '');
    $('[data-cl-log]').innerHTML = shown.length
      ? shown.map(release).join('')
      : '<div class="cl-none"><p>No change matches' +
        (st.q ? ' <b>' + esc(st.q) + '</b>' : '') +
        '.</p><button class="btn ghost" type="button" data-cl-reset>Clear the filters</button></div>';
    plan();
    if (water) water.tell();
  }

  /* ---- since the version you run ---- */
  var ticks = null;
  function store() {
    if (!ticks)
      try {
        ticks = JSON.parse(localStorage.getItem('opentide-upgrade') || '{}');
      } catch (e) {
        ticks = {};
      }
    return ticks;
  }
  function done(k) {
    return !!store()[k];
  }
  function plan() {
    var box = $('[data-cl-plan]'),
      rs = since(),
      say = $('[data-cl-say]');
    box.hidden = !rs;
    if (!rs) {
      say.textContent = 'See what breaks, what to do, and everything new since.';
      return;
    }
    var p = proj[st.since.p],
      to = newest(p.id),
      up = rs.reduce(function (n, r) {
        return n + r.up.length;
      }, 0),
      br = rs.reduce(function (n, r) {
        return n + (r.n.breaking || 0);
      }, 0),
      ch = rs.reduce(function (n, r) {
        return n + r.ch.length;
      }, 0),
      i = 0;
    if (!rs.length) {
      say.textContent = 'That is the newest version. Nothing to do.';
      box.hidden = true;
      return;
    }
    say.innerHTML =
      many(rs.length, 'release') +
      ' behind. ' +
      (br ? '<b class="cl-hot">' + many(br, 'breaking change') + '</b>' : 'Nothing listed as breaking') +
      ', ' +
      (up ? many(up, 'upgrade step') : 'no upgrade steps') +
      '.';
    var order = rs.slice().reverse(),
      need = order.filter(function (r) {
        return r.up.length || r.n.breaking;
      });
    box.innerHTML =
      '<div class="cl-plan-h"><h2>From ' +
      st.since.v +
      ' to ' +
      to.v +
      '</h2><p>' +
      (need.length
        ? 'Work from the top: the oldest release comes first.'
        : 'No release since ' + st.since.v + ' lists a breaking change or an upgrade step. Install it and carry on.') +
      '</p><div class="cl-act">' +
      (to.i
        ? '<button class="btn inst" type="button" data-copy="' +
          esc(to.i) +
          '" data-said="Install command copied." aria-label="Copy the command ' +
          esc(to.i) +
          '"><code><i>$</i> ' +
          esc(to.i) +
          '</code></button>'
        : '') +
      '' +
      (need.length
        ? '<button class="btn sun" type="button" data-copy-from="[data-cl-brief]" data-said="Upgrade copied. Paste it to your coding agent.">Copy for your agent</button><button class="btn ghost" type="button" data-cl-rest>All ' +
          many(ch, 'change') +
          '</button>'
        : '') +
      '<button class="btn ghost" type="button" data-cl-forget>Clear</button></div></div>' +
      need
        .map(function (r) {
          var es = r.ch.filter(function (c) {
            return c.k === 'breaking';
          });
          return (
            '<div class="cl-leg"><header><h3>' +
            r.v +
            '</h3><p>' +
            day(r.d) +
            '</p></header><div>' +
            (r.up.length
              ? '<h4>Do this</h4><ol class="cl-steps" start="' +
                (i + 1) +
                '">' +
                r.up
                  .map(function (u, j) {
                    i++;
                    return step(u, r.id + '-' + j);
                  })
                  .join('') +
                '</ol>'
              : '') +
            (es.length
              ? '<h4 class="cl-hot">What breaks <span>' + es.length + '</span></h4><div class="cl-es">' + es.map(entry).join('') + '</div>'
              : '') +
            '</div></div>'
          );
        })
        .join('') +
      '<h2 class="cl-new">Everything since ' +
      st.since.v +
      '</h2>';
    $('[data-cl-brief]').textContent = brief(p, to, order);
  }
  function brief(p, to, order) {
    var out = [
      'Upgrade ' +
        p.name +
        ' from ' +
        st.since.v +
        ' to ' +
        to.v +
        '. Follow the steps in order, and check the breaking changes against this repository.',
    ];
    if (to.i) out.push('```bash\n' + to.i + '\n```');
    order.forEach(function (r) {
      var es = r.ch.filter(function (c) {
        return c.k === 'breaking';
      });
      if (!r.up.length && !es.length) return;
      out.push('## ' + r.v + ' (' + r.d + ')');
      if (r.up.length)
        out.push(
          '### Upgrade\n\n' +
            r.up
              .map(function (u, i) {
                return i + 1 + '. ' + u.t;
              })
              .join('\n'),
        );
      if (es.length) out.push('### Breaking\n\n' + es.map(entryMd).join('\n'));
    });
    out.push('Every change: ' + p.log);
    return out.join('\n\n') + '\n';
  }
  function entryMd(c) {
    return (
      '- ' +
      (/\*\*/.test(c.h) ? c.h : '**' + c.h + '**') +
      (c.r
        ? ' (' +
          c.r
            .map(function (x) {
              return '[' + x[0] + '](' + x[1] + ')';
            })
            .join(', ') +
          ')'
        : '') +
      '.' +
      (c.b ? ' ' + c.b.replace(/\n/g, '\n  ') : '')
    );
  }
  /* ---- moving through it ---- */
  function here(h) {
    if (location.hash !== h) history.replaceState(history.state, '', h || location.pathname);
  }
  function run(p, v, quiet) {
    st.since = v ? { p: p, v: v } : null;
    st.at = '';
    if (v) {
      st.p = p;
      st.k = '';
    }
    versions(p);
    here(v ? '#since-' + p + '-' + v : st.p ? '#' + st.p : '');
    title();
    if (!quiet) draw();
  }
  function title() {
    var r = byId[st.at];
    document.title =
      (r ? proj[r.p].name + ' ' + r.v : st.since ? proj[st.since.p].name + ' since ' + st.since.v : 'Changelog') + ' | opentide';
  }
  function reveal(r) {
    st.at = r.id;
    st.open[r.id] = 1;
    if ((st.p && st.p !== r.p) || (st.since && (st.since.p !== r.p || cmp(r.v, st.since.v) <= 0))) {
      st.since = null;
      st.p = '';
      versions('opentide');
    }
    st.k = st.q = '';
    $('[data-cl-q]').value = '';
    draw();
    var a = document.getElementById('cl-' + r.id);
    if (!a) return;
    document.documentElement.style.scrollBehavior = 'auto';
    a.scrollIntoView();
    document.documentElement.style.scrollBehavior = '';
    $('h2', a).focus({ preventScroll: true });
  }
  /* the address says it all: #<project>, #<project>-<version> or #since-<project>-<version> */
  function read() {
    var id = decodeURIComponent(location.hash.slice(1)),
      m = id.match(/^since-([a-z]+)-(\d+\.\d+\.\d+)$/),
      old = id.match(/^(\d+)--/);
    /* opentide's docs link a version by the heading it has in their notes: #0150--16-october-2026 */
    if (old) {
      var named = proj.opentide.rs.find(function (r) {
        return r.v.replace(/\./g, '') === old[1];
      });
      if (named) id = named.id;
    }
    st.at = '';
    if (m && byId[m[1] + '-' + m[2]]) {
      st.since = { p: m[1], v: m[2] };
      st.p = m[1];
    } else {
      st.since = null;
      if (byId[id]) st.at = id;
      else st.p = proj[id] ? id : '';
    }
    versions(st.since ? st.since.p : st.p || 'opentide');
  }
  function arrive() {
    load()
      .then(function () {
        if (signal.aborted) return;
        read();
        title();
        if (byId[st.at]) reveal(byId[st.at]);
        else draw();
        water.on(true);
      })
      .catch(function (e) {
        if (!signal.aborted) console.error(e);
      });
  }
  addEventListener('hashchange', arrive, { signal });
  view.addEventListener(
    'click',
    function (e) {
      var from = e.target.closest('[data-copy], [data-copy-from]');
      if (!from) return;
      var source = from.getAttribute('data-copy-from');
      copyText(source ? $(source).textContent : from.getAttribute('data-copy'), from.getAttribute('data-said'));
    },
    { signal },
  );
  view.addEventListener(
    'click',
    function (e) {
      var b = e.target.closest('[data-p]'),
        t = e.target.closest('[data-toggle]'),
        m = e.target.closest('[data-more]'),
        k = e.target.closest('[data-kind]');
      if (b) {
        st.p = b.getAttribute('data-p');
        st.at = '';
        if (st.since && st.since.p !== st.p) st.since = null;
        versions(st.p || 'opentide');
        if (!st.since) here(st.p ? '#' + st.p : '');
        title();
        draw();
        return settle();
      }
      if (k) {
        st.k = k.getAttribute('data-kind');
        draw();
        var again = $('[data-kind="' + st.k + '"]');
        if (again) again.focus({ preventScroll: true });
        return;
      }
      if (t) {
        var id = t.getAttribute('data-toggle'),
          a = t.closest('article'),
          was = t.getBoundingClientRect().top;
        st.open[id] = st.open[id] ? 0 : 1;
        var box = document.createElement('div');
        box.innerHTML = release(byId[id]);
        a.replaceWith(box.firstChild);
        a = document.getElementById('cl-' + id);
        t = $('[data-toggle]', a);
        t.focus({ preventScroll: true });
        if (Math.abs(t.getBoundingClientRect().top - was) > 2) scrollBy({ top: t.getBoundingClientRect().top - was, behavior: 'instant' });
        return;
      }
      if (m) {
        st.more[m.getAttribute('data-more')] = 1;
        var sec = m.closest('section'),
          art = m.closest('article'),
          n = $$('.cl-e', sec).length,
          r = byId[art.getAttribute('data-id')],
          i = $$('section', art).indexOf(sec),
          box2 = document.createElement('div');
        box2.innerHTML = release(r);
        var fresh = $$('section', box2)[i];
        sec.replaceWith(fresh);
        var next = $$('.cl-e', fresh)[n];
        next = next && ($('summary', next) || $('a', next));
        if (next) next.focus({ preventScroll: true });
        return;
      }
      if (e.target.closest('[data-cl-reset]')) {
        st.k = st.q = '';
        $('[data-cl-q]').value = '';
        draw();
        return;
      }
      if (e.target.closest('[data-cl-rest]')) {
        var nw = $('.cl-new');
        nw.tabIndex = -1;
        nw.scrollIntoView();
        nw.focus({ preventScroll: true });
      }
      if (e.target.closest('[data-cl-forget]')) {
        st.p = '';
        run('opentide', '');
        scrollTo(0, 0);
        $('[data-cl-rv]').focus({ preventScroll: true });
      }
    },
    { signal },
  );
  /* after a filter the first result is in view, under the bar */
  function settle() {
    var bar = $('.cl-bar'),
      top = bar.offsetTop - parseFloat(getComputedStyle(bar).top);
    if (scrollY > top) scrollTo({ top: top, behavior: 'instant' });
  }
  var wait;
  $('[data-cl-q]').addEventListener(
    'input',
    function () {
      clearTimeout(wait);
      var v = this.value;
      wait = setTimeout(function () {
        st.q = v.trim();
        draw();
        settle();
      }, 140);
    },
    { signal },
  );
  $('[data-cl-q]').addEventListener(
    'keydown',
    function (e) {
      if (e.key === 'Escape' && this.value) {
        e.stopPropagation();
        this.value = '';
        st.q = '';
        draw();
      }
    },
    { signal },
  );
  view.addEventListener(
    'change',
    function (e) {
      if (e.target.matches('[data-cl-rp]')) {
        st.p = e.target.value;
        run(st.p, '');
      } else if (e.target.matches('[data-cl-rv]')) run($('[data-cl-rp]').value, e.target.value);
      else if (e.target.type === 'checkbox') {
        var k = e.target.closest('[data-step]').getAttribute('data-step');
        if (e.target.checked) store()[k] = 1;
        else delete store()[k];
        try {
          localStorage.setItem('opentide-upgrade', JSON.stringify(ticks));
        } catch (x) {}
      }
    },
    { signal },
  );
  $('[data-cl-run]').addEventListener(
    'submit',
    function (e) {
      e.preventDefault();
    },
    { signal },
  );

  /* ---- the tide ---- */
  function Tide() {
    var hero = $('.cl-hero'),
      c = $('.cl-tide'),
      g = c.getContext('2d'),
      mark = $('.cl-mark'),
      tip = $('.cl-tip'),
      W = 0,
      H = 0,
      base = 0,
      small = false,
      S = [],
      X = {},
      crest = [],
      labels = [],
      raf = 0,
      on = false,
      seen = true,
      T = 0,
      last = 0,
      rise = 0,
      px = null,
      hot = null,
      held = false,
      COL = 5,
      d0,
      d1;
    var INK = { added: '#ffffff', changed: '#aebcff', fixed: '#7f93f0', breaking: '#ff6b5e' },
      YEL = '#ffcc00',
      DAY = 864e5;
    var t0 = function (d) {
      return Date.parse(d + 'T00:00:00Z');
    };
    function rnd(n) {
      var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    }
    function size() {
      var w = hero.clientWidth,
        h = hero.clientHeight;
      if (!w || !h) return;
      W = w;
      H = h;
      small = W < 700;
      COL = W > 1100 ? 7 : 5;
      var k = Math.min(devicePixelRatio || 1, 2);
      c.width = Math.round(W * k);
      c.height = Math.round(H * k);
      g.setTransform(k, 0, 0, k, 0, 0);
      var wrap = $('.cl-top'),
        gut = wrap.getBoundingClientRect().left - hero.getBoundingClientRect().left,
        first = D.releases[D.releases.length - 1].d,
        lastD = D.releases[0].d;
      d0 = small ? t0('2026-09-05') : t0(first) - 4 * DAY;
      d1 = t0(lastD) + (small ? 6 : 5) * DAY;
      var L = small ? 0 : Math.max(0, gut - 60),
        R = small ? 14 : Math.max(24, gut * 0.5);
      function xd(t) {
        return L + ((t - d0) / (d1 - d0)) * (W - L - R);
      }
      var per = xd(DAY) - xd(0);
      X = {};
      D.projects.forEach(function (p) {
        var by = {};
        p.rs
          .slice()
          .reverse()
          .forEach(function (r) {
            (by[r.d] = by[r.d] || []).push(r);
          });
        Object.keys(by).forEach(function (d) {
          by[d].forEach(function (r, i) {
            X[r.id] = xd(t0(d)) + per * (0.12 + (0.76 * (i + 0.5)) / by[d].length);
          });
        });
      });
      layout();
      months(xd);
      if (calm.matches) rise = 1;
      tell();
    }
    function layout() {
      var cols = Math.ceil(W / COL),
        up = [],
        down = [],
        i;
      for (i = 0; i <= cols; i++) {
        up[i] = [];
        down[i] = [];
      }
      S = [];
      D.releases.forEach(function (r, ri) {
        var n = r.ch.length,
          sp = (small ? 2.5 : 5) + Math.sqrt(n) * (small ? 1 : 2.3);
        r.ch.forEach(function (ch, j) {
          var a = rnd(ri * 31 + j * 7.7),
            b = rnd(ri * 17 + j * 3.3 + 9),
            z = Math.sqrt(-2 * Math.log(a + 1e-6)) * Math.cos(6.2832 * b);
          z = Math.max(-2.1, Math.min(2.1, z));
          var x = X[r.id] + z * sp,
            q = Math.max(0, Math.min(cols, Math.floor(x / COL))),
            s = {
              r: r,
              c: ch,
              x: x,
              q: q,
              up: TONE[ch.k] !== 'fixed',
              ox: 0,
              oy: 0,
              vx: 0,
              vy: 0,
              n: rnd(j * 13 + ri),
              tone: TONE[ch.k],
              a: 1,
            };
          (s.up ? up : down)[q].push(s);
          S.push(s);
        });
      });
      function side(A, rank, room, most, lean) {
        A.forEach(function (col) {
          col.sort(function (a, b) {
            return rank[a.tone] - rank[b.tone];
          });
        });
        var h = A.map(function (a) {
            return a.length;
          }),
          k = 6,
          sm = h.map(function (_, i) {
            var t = 0,
              w = 0;
            for (var j = -k; j <= k; j++) {
              var u = Math.exp((-j * j) / 9);
              w += u;
              t += u * (h[i + j] || 0);
            }
            return t / w;
          }),
          top = Math.max.apply(null, sm),
          step = Math.min(most, room / top);
        A.forEach(function (col, i) {
          col.forEach(function (s, j) {
            var f = (j + 0.5) / col.length,
              full = Math.max(sm[i], 0.8) * step;
            s.f = f;
            s.h = f * full + 5;
            s.lean = (f * f - 0.3) * Math.min(1, (sm[i] * step) / 90) * lean;
            s.sl = (((sm[Math.min(cols, i + 1)] - sm[Math.max(0, i - 1)] || 0) * step) / (2 * COL)) * f;
          });
        });
        return sm.map(function (v) {
          return v * step;
        });
      }
      var foot = small ? 126 : 118,
        room = H - foot;
      base = small ? H - foot - 74 : Math.round(H - foot - (H - foot) * 0.27);
      // The title runs across the water, so the highest crest and its version stay under it.
      var title = $('.cl-hero h1').getBoundingClientRect().bottom - hero.getBoundingClientRect().top;
      crest = side(up, { changed: 0, added: 1, breaking: 2 }, small ? 150 : Math.min(base - title - 34, 300), small ? 9 : 12, small ? 10 : 26);
      side(down, { fixed: 0 }, room - base - 4, small ? 8 : 9, 0);
      tags();
    }
    function tags() {
      var p = st.p || 'opentide',
        got = [];
      labels = proj[p].rs
        .slice()
        .sort(function (a, b) {
          return (b.v.slice(-2) === '.0') - (a.v.slice(-2) === '.0') || b.ch.length - a.ch.length;
        })
        .filter(function (r) {
          var x = X[r.id];
          if (
            r.ch.length < 3 ||
            got.length > (small ? 4 : 9) ||
            x > W - 22 ||
            got.some(function (q) {
              return Math.abs(q - x) < (small ? 42 : 58);
            })
          )
            return false;
          got.push(x);
          return true;
        })
        .map(function (r) {
          var q = Math.floor(X[r.id] / COL),
            m = 0;
          for (var j = -4; j <= 4; j++) m = Math.max(m, crest[q + j] || 0);
          return { r: r, x: X[r.id], h: m, lean: (small ? 5 : 14) * Math.min(1, m / 90) };
        });
    }
    function months(xd) {
      var html = '',
        y = 2026,
        m;
      for (m = 5; m < 12; m++) {
        var a = Math.max(Date.UTC(y, m, 1), d0),
          b = Math.min(Date.UTC(y, m + 1, 1), d1);
        if (b - a < 12 * DAY) continue;
        html +=
          '<span style="left:' +
          xd(a).toFixed(1) +
          'px;width:' +
          (xd(b) - xd(a)).toFixed(1) +
          'px">' +
          (small ? MON[m].slice(0, 3) : MON[m]) +
          '</span>';
      }
      $('.cl-months').innerHTML = html;
    }
    /* which strokes the page is about: the filters and the version decide, nothing else */
    function tell() {
      if (!W) return;
      S.forEach(function (s) {
        var r = s.r,
          live = st.since ? r.p === st.since.p && cmp(r.v, st.since.v) > 0 : !st.p || r.p === st.p;
        if (live && st.k) live = s.c.k === st.k || (st.k === 'upgrade' && r.up.length > 0);
        if (live && words.length)
          live = words.every(function (w) {
            return s.c.t.indexOf(w) >= 0 || r.t.indexOf(w) >= 0;
          });
        s.live = live;
        s.found = live && words.length > 0;
      });
      tags();
      place();
      if (!raf) paint();
    }
    function place() {
      if (!W) return;
      var p = $('[data-cl-rp]').value || 'opentide',
        rs = proj[p].rs,
        i = st.since
          ? rs.findIndex(function (r) {
              return r.v === st.since.v;
            })
          : -1,
        r = i < 0 ? rs[0] : rs[i];
      mark.hidden = false;
      mark.toggleAttribute('data-idle', !st.since);
      mark.setAttribute('aria-valuemax', rs.length - 1);
      mark.setAttribute('aria-valuenow', rs.length - 1 - Math.max(0, i));
      mark.setAttribute('aria-valuetext', st.since ? proj[p].name + ' ' + r.v + ', ' + day(r.d) : 'No version picked');
      tip.style.top = small ? '' : base + 26 + 'px';
      $('span', mark).textContent = st.since ? r.v : small ? 'Your version' : 'Drag to your version';
      put(X[r.id]);
    }
    function put(x) {
      mark.style.transform = 'translateX(' + x.toFixed(1) + 'px)';
      $('span', mark).style.transform =
        'translateX(' +
        Math.max(-x + 8, Math.min(W - x - 8 - $('span', mark).offsetWidth, -$('span', mark).offsetWidth / 2)).toFixed(1) +
        'px)';
    }
    function line(s, t) {
      var gr = Math.min(1, Math.max(0, rise * 1.9 - (s.x / W) * 0.9)),
        e = 1 - Math.pow(1 - gr, 3),
        wave = calm.matches ? 0 : Math.sin(t * 0.9 + s.x * 0.021 + s.n) * (1.2 + 2.6 * s.f),
        h = s.h * e + wave * e;
      return [
        s.x + s.lean * e + s.ox,
        base + (s.up ? -h : h) + s.oy,
        (s.up ? -1 : 1) * s.sl * e + (calm.matches ? 0 : Math.cos(t * 0.9 + s.x * 0.021 + s.n) * 0.07) + s.vy * 0.004,
        e,
      ];
    }
    function paint() {
      if (!W) return;
      g.clearRect(0, 0, W, H);
      var B = {},
        len = small ? 3.6 : W > 1100 ? 6.2 : 5,
        i,
        s;
      for (i = 0; i < S.length; i++) {
        s = S[i];
        var want = s.live === false ? 0.2 : 1;
        s.a += (want - s.a) * (calm.matches || !raf ? 1 : 0.14);
        var p = line(s, T);
        if (p[3] <= 0) continue;
        var y = hot && s.r === hot,
          col = y || s.found ? YEL : INK[s.tone],
          al = y ? 1 : Math.round(s.a * p[3] * 5) / 5,
          key = col + al,
          a = Math.atan(p[2]),
          l = len * (y || s.found ? 1.35 : 1),
          cx = Math.cos(a) * l,
          cy = Math.sin(a) * l;
        (B[key] = B[key] || { c: col, a: al, d: [] }).d.push(p[0] - cx, p[1] - cy, p[0] + cx, p[1] + cy);
        s.px = p[0];
        s.py = p[1];
      }
      /* the line of the water */
      g.lineWidth = 1;
      g.strokeStyle = '#8ea1ff';
      g.globalAlpha = 0.8;
      g.beginPath();
      for (i = 0; i <= W; i += 8) {
        var yy = base + (calm.matches ? 0 : Math.sin(T * 0.9 + i * 0.021) * 1.6);
        if (i) g.lineTo(i, yy);
        else g.moveTo(i, yy);
      }
      g.stroke();
      g.lineCap = 'round';
      g.lineWidth = small ? 1.4 : 1.7;
      Object.keys(B)
        .sort()
        .forEach(function (k) {
          var b = B[k],
            d = b.d;
          g.strokeStyle = b.c;
          g.globalAlpha = b.a;
          g.beginPath();
          for (var j = 0; j < d.length; j += 4) {
            g.moveTo(d[j], d[j + 1]);
            g.lineTo(d[j + 2], d[j + 3]);
          }
          g.stroke();
        });
      g.font = '600 ' + (small ? 12.5 : 14) + 'px ' + getComputedStyle(hero).fontFamily;
      g.textAlign = 'center';
      var tagsNow = labels;
      if (hot) {
        var hx = X[hot.id],
          q0 = Math.floor(hx / COL),
          hh = 0;
        for (i = -2; i <= 2; i++) hh = Math.max(hh, crest[q0 + i] || 0);
        g.strokeStyle = YEL;
        g.lineWidth = 1;
        g.globalAlpha = 0.9;
        g.beginPath();
        g.moveTo(hx, base - hh - 36);
        g.lineTo(hx, base);
        g.stroke();
        tagsNow = labels
          .filter(function (l) {
            return Math.abs(l.x + l.lean - hx) > 52;
          })
          .concat([{ r: hot, x: Math.max(24, Math.min(W - 24, hx)), h: hh + 24, lean: 0 }]);
      }
      tagsNow.forEach(function (l) {
        var e = Math.min(1, Math.max(0, rise * 2 - (l.x / W) * 0.9 - 0.3)),
          dim = st.since && (st.since.p !== l.r.p || cmp(l.r.v, st.since.v) <= 0);
        g.globalAlpha = e * (dim && l.r !== hot ? 0.55 : 1);
        g.fillStyle = l.r === hot ? YEL : '#fff';
        g.fillText(l.r.v, l.x + l.lean, base - l.h - 18);
      });
      g.globalAlpha = 1;
    }
    function tick(now) {
      raf = 0;
      if (!on || !seen) return;
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      T += dt;
      rise = Math.min(1, rise + dt / 1.7);
      for (var i = 0; i < S.length; i++) {
        var s = S[i];
        if (s.ox || s.oy || s.vx || s.vy) {
          s.vx += (-s.ox * 46 - s.vx * 5.5) * dt;
          s.vy += (-s.oy * 46 - s.vy * 5.5) * dt;
          s.ox += s.vx * dt;
          s.oy += s.vy * dt;
          if (Math.abs(s.ox) + Math.abs(s.oy) + Math.abs(s.vx) + Math.abs(s.vy) < 0.05) s.ox = s.oy = s.vx = s.vy = 0;
        }
      }
      paint();
      go();
    }
    function go() {
      if (!raf && on && seen && !calm.matches && !signal.aborted) {
        raf = requestAnimationFrame(tick);
      }
    }
    function near(x, y) {
      var best = null,
        m = small ? 30 : 34;
      m *= m;
      for (var i = 0; i < S.length; i++) {
        var s = S[i],
          d = (s.px - x) * (s.px - x) + (s.py - y) * (s.py - y) * 0.5;
        if (s.live === false) d *= 4;
        if (d < m) {
          m = d;
          best = s.r;
        }
      }
      return best;
    }
    function point(r) {
      if (hot === r) return;
      hot = r;
      hero.toggleAttribute('data-hot', !!r);
      tip.hidden = !r;
      if (r)
        tip.innerHTML =
          '<b>' +
          esc(proj[r.p].name) +
          ' ' +
          r.v +
          '</b><span>' +
          day(r.d) +
          '</span><span>' +
          KINDS.filter(function (k) {
            return r.n[k];
          })
            .map(function (k) {
              return '<i data-k="' + TONE[k] + '">' + r.n[k] + ' ' + NAME[k].toLowerCase() + '</i>';
            })
            .join(', ') +
          '</span>';
      if (!raf) paint();
    }
    function at(e) {
      var b = hero.getBoundingClientRect();
      return [e.clientX - b.left, e.clientY - b.top];
    }
    hero.addEventListener(
      'pointermove',
      function (e) {
        if (held) return;
        var p = at(e),
          t = e.timeStamp;
        if (e.target.closest('form,h1,.cl-mark')) return point(null);
        if (px && t > px[2] && !calm.matches) {
          var dt = Math.max(8, t - px[2]) / 1000,
            vx = (p[0] - px[0]) / dt,
            vy = (p[1] - px[1]) / dt,
            m = Math.min(1, 900 / (Math.hypot(vx, vy) || 1));
          vx *= m;
          vy *= m;
          for (var i = 0; i < S.length; i++) {
            var s = S[i],
              dx = s.px - p[0],
              dy = s.py - p[1],
              q = dx * dx + dy * dy;
            if (q < 4900) {
              var f = (1 - q / 4900) * 0.16;
              s.vx += vx * f;
              s.vy += vy * f;
            }
          }
        }
        px = [p[0], p[1], t];
        if (e.pointerType !== 'touch') point(near(p[0], p[1]));
      },
      { signal },
    );
    hero.addEventListener(
      'pointerleave',
      function (e) {
        px = null;
        if (e.pointerType !== 'touch') point(null);
      },
      { signal },
    );
    hero.addEventListener(
      'click',
      function (e) {
        if (e.target.closest('form,h1,.cl-mark,a')) return;
        var p = at(e),
          r = near(p[0], p[1]),
          touch = e.pointerType === 'touch';
        if (!r) return point(null);
        if (touch && hot !== r) return point(r);
        location.hash = r.id;
      },
      { signal },
    );
    /* the marker: drag it, or use the arrow keys; it snaps to the releases of the project you run */
    function pick(x) {
      var p = $('[data-cl-rp]').value,
        rs = proj[p].rs,
        b = 0,
        m = 1e9;
      rs.forEach(function (r, i) {
        var d = Math.abs(X[r.id] - x);
        if (d < m) {
          m = d;
          b = i;
        }
      });
      return [p, rs, b];
    }
    function set(q) {
      var v = q[2] === 0 ? '' : q[1][q[2]].v;
      if ((st.since ? st.since.v : '') !== v) run(q[0], v);
    }
    mark.addEventListener(
      'pointerdown',
      function (e) {
        if (e.button) return;
        held = true;
        point(null);
        mark.setPointerCapture(e.pointerId);
        mark.setAttribute('data-held', '');
      },
      { signal },
    );
    mark.addEventListener(
      'pointermove',
      function (e) {
        if (!held) return;
        var x = Math.max(8, Math.min(W - 8, at(e)[0])),
          q = pick(x);
        set(q);
        put(x);
      },
      { signal },
    );
    function let_go() {
      if (!held) return;
      held = false;
      mark.removeAttribute('data-held');
      place();
    }
    mark.addEventListener('pointerup', let_go, { signal });
    mark.addEventListener('pointercancel', let_go, { signal });
    mark.addEventListener('lostpointercapture', let_go, { signal });
    mark.addEventListener(
      'keydown',
      function (e) {
        var p = $('[data-cl-rp]').value,
          rs = proj[p].rs,
          i = st.since
            ? rs.findIndex(function (r) {
                return r.v === st.since.v;
              })
            : 0,
          to = {
            ArrowLeft: i + 1,
            ArrowDown: i + 1,
            ArrowRight: i - 1,
            ArrowUp: i - 1,
            PageDown: i + 5,
            PageUp: i - 5,
            Home: rs.length - 1,
            End: 0,
          }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        set([p, rs, Math.max(0, Math.min(rs.length - 1, to))]);
      },
      { signal },
    );
    watch(ResizeObserver, function () {
      size();
      fit();
    }).observe(hero);
    watch(IntersectionObserver, function (es) {
      seen = es.at(-1).isIntersecting;
      last = performance.now();
      go();
    }).observe(hero);
    if (document.fonts && document.fonts.ready)
      document.fonts.ready.then(function () {
        fit();
        place();
      });
    return {
      on: function (v) {
        if (v === on) return;
        on = v;
        last = performance.now();
        if (v) {
          size();
          tell();
          go();
        }
      },
      tell: tell,
    };
  }

  arrive();
  return stop;
}

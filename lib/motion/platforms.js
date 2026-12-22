import { escapeHtml, marked } from '@/lib/site/tint';
import { scope } from './scope';

/* The block each platform gets in a rule, whole, with every line explained from its published schema. */
export function mountPlatforms(root) {
  const { signal, watch, onFrame, after, stop } = scope();

  var $ = function (s, r) {
      return (r || root).querySelector(s);
    },
    $$ = function (s, r) {
      return Array.from((r || root).querySelectorAll(s));
    },
    esc = escapeHtml,
    tip = null,
    pinned = null;
  function code(s) {
    return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
  }
  function card(path, f) {
    return (
      "<p class='ft-p'>" +
      esc(path) +
      "</p><p class='ft-m'><b>" +
      esc(f[1]) +
      '</b>' +
      (f[2] ? '<i>required</i>' : 'optional') +
      '</p>' +
      (f[3] ? '<p>' + code(f[3]) + '</p>' : '') +
      (f[4].length
        ? "<p class='ft-e'>" +
          f[4]
            .map(function (e) {
              return '<code>' + esc(e) + '</code>';
            })
            .join(' ') +
          (f[5] > f[4].length ? ' and ' + (f[5] - f[4].length) + ' more' : '') +
          '</p>'
        : '')
    );
  }
  function off() {
    if (tip) tip.hidden = true;
    if (pinned) {
      $$('.fl[data-on]', pinned).forEach(function (l) {
        l.removeAttribute('data-on');
      });
      pinned = null;
    }
  }
  function on(pre, line, F) {
    var path = line.getAttribute('data-p'),
      f = F[path];
    if (!f) return off();
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'ftip';
      tip.id = 'field-tip';
      tip.setAttribute('role', 'tooltip');
      document.body.appendChild(tip);
      signal.addEventListener(
        'abort',
        function () {
          tip.remove();
        },
        { signal },
      );
    }
    if (pinned)
      $$('.fl[data-on]', pinned).forEach(function (l) {
        l.removeAttribute('data-on');
      });
    pinned = pre;
    $$('.fl', pre).forEach(function (l) {
      if (l.getAttribute('data-p') === path) l.setAttribute('data-on', '');
    });
    tip.innerHTML = card(path, f);
    tip.hidden = false;
    pre.setAttribute('aria-describedby', tip.id);
    /* to the right of the text when there is room, or else under the line */
    var q = pre.getBoundingClientRect(),
      r = line.getBoundingClientRect(),
      t = $('span', line).getBoundingClientRect(),
      w = tip.offsetWidth,
      h = tip.offsetHeight,
      x = Math.min(t.right, q.right) + 26,
      y = r.top - 13,
      vw = document.documentElement.clientWidth;
    if (x + w > Math.min(vw - 12, q.right + 60)) {
      x = Math.max(12, Math.min(t.left + 14, vw - w - 12));
      y = r.bottom + 7;
      if (y + h > innerHeight - 76) y = r.top - h - 7;
    }
    tip.style.transform = 'translate(' + Math.round(x + scrollX) + 'px,' + Math.round(Math.max(76, y) + scrollY) + 'px)';
  }
  /* a field that is still commented out keeps its colour, dimmed */
  function soft(l) {
    var m = plain(l).match(/^(\s*)#(- )?([\w.]+)(:.*)$/);
    return m && '<span class="xo opt">' + m[1] + '#' + (m[2] || '') + '<i class="xy">' + esc(m[3]) + '</i>' + esc(m[4]) + '</span>';
  }
  /* lines: highlighted lines; paths: the field each one belongs to; F: what each field is */
  function fields(pre, lines, paths, F) {
    pre.innerHTML = lines
      .map(function (l, i) {
        return '<div class="fl" data-p="' + esc(paths[i] || '') + '"><span>' + (soft(l) || marked(l) || ' ') + '</span></div>';
      })
      .join('');
    pre.F = F;
    if (pre.wired) return;
    pre.wired = true;
    pre.tabIndex = 0;
    pre.addEventListener(
      'pointermove',
      function (e) {
        if (e.pointerType === 'touch') return;
        var l = e.target.closest('.fl');
        if (l && !(l.hasAttribute('data-on') && pre.at === l)) {
          pre.at = l;
          on(pre, l, pre.F);
        }
      },
      { signal },
    );
    pre.addEventListener(
      'pointerleave',
      function (e) {
        if (e.pointerType !== 'touch') off();
      },
      { signal },
    );
    pre.addEventListener(
      'click',
      function (e) {
        var l = e.target.closest('.fl');
        if (!l) return;
        if (l.hasAttribute('data-on') && pre.tap === l) {
          pre.tap = null;
          off();
        } else {
          pre.tap = pre.at = l;
          on(pre, l, pre.F);
        }
      },
      { signal },
    );
    pre.addEventListener(
      'keydown',
      function (e) {
        var d = { ArrowDown: 1, ArrowUp: -1 }[e.key],
          L = $$('.fl', pre);
        if (e.key === 'Escape') return off();
        if (!d) return;
        e.preventDefault();
        var i = L.indexOf(pre.at),
          p = pre.at && pre.at.getAttribute('data-p');
        do i += d;
        while (L[i] && L[i].getAttribute('data-p') === p);
        if (L[i]) {
          pre.at = L[i];
          L[i].scrollIntoView({ block: 'nearest' });
          on(pre, L[i], pre.F);
        }
      },
      { signal },
    );
    pre.addEventListener('blur', off, { signal });
  }
  addEventListener(
    'scroll',
    function () {
      if (pinned && document.activeElement !== pinned) off();
    },
    { passive: true, signal },
  );
  addEventListener('hashchange', off, { signal });

  var SHORT = {
      sentinel: 'Microsoft Sentinel',
      microsoft_defender: 'Microsoft Defender',
      carbon_black_cloud: 'Carbon Black Cloud',
      google_secops: 'Google SecOps',
      elastic: 'Elastic Security',
      splunk: 'Splunk',
      crowdstrike: 'CrowdStrike',
      bitdefender: 'Bitdefender',
      exabeam: 'Exabeam',
      datadog: 'Datadog',
      sysdig: 'Sysdig',
    },
    CUT = 42;
  var out =
      '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 9l6-6M4 3h5v5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    back = {
      replayed: 'Backtest replays the query over past data',
      estimated: 'Backtest estimates from past data',
      native: 'Backtest runs the platform\u2019s own test',
    };
  var plain = function (s) {
    return s.replace(/\uE001/g, '').replace(/\uE000./g, '');
  };
  var data = import('@/lib/home/platforms.json').then(function (m) {
    return m.default;
  });
  function panel(side, p) {
    var full = false,
      all = false,
      n = function (v) {
        return v.toLocaleString('en-US');
      };
    side.innerHTML =
      '<div class="ph"><img src="/icons/platforms/' +
      p.i +
      '" alt=""><div><h3>' +
      esc(p.n) +
      '</h3><p>' +
      esc(p.lang) +
      '</p></div><div class="pl-a"><a href="' +
      p.doc +
      '">opentide reference' +
      out +
      '</a>' +
      (p.ven ? '<a href="' + p.ven[1] + '" target="_blank" rel="noopener">' + esc(p.ven[0]) + out + '</a>' : '') +
      '</div></div><div class="pb"><div class="pb-h"><div class="seg" role="group" aria-label="How much of the block"><button type="button" data-f="0" aria-pressed="true">A working rule</button><button type="button" data-f="1" aria-pressed="false">Every field</button></div><button type="button" class="copy" data-copy-block>Copy</button></div><pre aria-label="The ' +
      esc(p.n) +
      ' block of a rule. Use the arrow keys to read about each field."></pre><button type="button" class="pb-m" data-more-lines hidden></button></div><p class="pk"><b>The language server knows</b> ' +
      p.know
        .map(function (k, i, a) {
          return (i ? (i === a.length - 1 ? ' and ' : ', ') : '') + n(k[0]) + ' ' + esc(k[1]);
        })
        .join('') +
      '.' +
      (p.bt ? ' ' + back[p.bt] + '.' : '') +
      '</p>';
    if (side.closest('.doc')) $('.ph', side).remove();
    var pre = $('pre', side),
      more = $('[data-more-lines]', side),
      copy = $('[data-copy-block]', side);
    function put() {
      off();
      var t = (full ? p.all : p.ex).split('\n'),
        cut = full && !all && t.length > CUT + 6;
      fields(pre, cut ? t.slice(0, CUT) : t, full ? p.alp : p.exp, p.f);
      more.hidden = !cut;
      more.textContent = 'Show all ' + t.length + ' lines';
      $$('[data-f]', side).forEach(function (b) {
        b.setAttribute('aria-pressed', String(+b.getAttribute('data-f') === +full));
      });
    }
    side.onclick = function (e) {
      var b = e.target.closest('[data-f]');
      if (b) {
        full = b.getAttribute('data-f') === '1';
        all = false;
        put();
      }
      if (e.target === more) {
        all = true;
        put();
      }
      if (e.target === copy) {
        var t =
            'configurations:\n' +
            plain(full ? p.all : p.ex)
              .split('\n')
              .map(function (l) {
                return l ? '  ' + l : l;
              })
              .join('\n') +
            '\n',
          say = function (m) {
            copy.textContent = m;
            after(function () {
              copy.textContent = 'Copy';
            }, 1600);
          };
        (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(
          function () {
            say('Copied');
          },
          function () {
            say('Press Ctrl C');
            getSelection().selectAllChildren(pre);
          },
        );
      }
    };
    put();
  }
  /* The wall is one line of names. The box under it belongs to the one that is lit: a tab slides along the
     line, the old block leaves in the direction of travel, and the new one arrives line by line. */
  function wall(P) {
    var w = $('[data-wall]'),
      side = $('[data-plat]'),
      calm = matchMedia('(prefers-reduced-motion:reduce)'),
      at = -1,
      turn = 0;
    if (!w) return;
    w.innerHTML =
      '<i class="wall-t" aria-hidden="true"></i>' +
      P.map(function (p) {
        return (
          '<button type="button" aria-pressed="false"><img src="/icons/platforms/' +
          p.i +
          '" alt="">' +
          esc(SHORT[p.k] || p.n) +
          '</button>'
        );
      }).join('');
    var keys = $$('button', w),
      thumb = $('.wall-t', w),
      step = $$('[data-wall-go]');
    function seat() {
      var b = keys[at];
      if (!b) return;
      thumb.style.width = b.offsetWidth + 'px';
      thumb.style.height = b.offsetHeight + 'px';
      thumb.style.transform = 'translate(' + b.offsetLeft + 'px,' + b.offsetTop + 'px)';
    }
    function centre(smooth) {
      var b = keys[at];
      w.scrollTo({ left: b.offsetLeft - (w.clientWidth - b.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' });
    }
    function fill(p) {
      var n = function (v) {
        return v.toLocaleString('en-US');
      };
      panel(side, p);
      var ph = $('.ph', side),
        pb = $('.pb', side),
        info = document.createElement('div');
      $('.pk', side).remove();
      info.className = 'pi';
      info.appendChild(ph);
      info.insertAdjacentHTML(
        'beforeend',
        '<dl class="pn">' +
          p.know
            .map(function (k) {
              return '<div><dt>' + esc(k[1]) + '</dt><dd data-to="' + k[0] + '">' + n(k[0]) + '</dd></div>';
            })
            .join('') +
          '</dl>' +
          '<p class="pq">' +
          'What the language server knows, offline.' +
          (p.bt ? ' ' + back[p.bt] + '.' : '') +
          '</p>',
      );
      info.appendChild($('.pl-a', ph));
      side.insertBefore(info, pb);
    }
    function count(e, ms) {
      var to = +e.getAttribute('data-to'),
        t0 = performance.now(),
        me = turn;
      (function f(t) {
        if (me !== turn) return;
        var k = Math.min(1, Math.max(0, (t - t0) / ms));
        e.textContent = Math.round(to * (1 - Math.pow(1 - k, 4))).toLocaleString('en-US');
        if (k < 1) onFrame(f);
      })(t0);
    }
    function enter(dir, h0) {
      var ease = 'cubic-bezier(.2,.8,.2,1)',
        pb = $('.pb', side),
        h1 = pb.offsetHeight,
        vh = innerHeight,
        y = pb.getBoundingClientRect().top;
      if (Math.abs(h1 - h0) > 2) pb.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: 520, easing: ease });
      $$('.fl', side).forEach(function (l, i) {
        if (y + i * 25 > vh + 60) return;
        l.firstChild.animate(
          [
            { opacity: 0, transform: 'translateX(' + dir * 34 + 'px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 420, delay: 40 + i * 13, easing: ease, fill: 'backwards' },
        );
      });
      $$('.ph>img,.ph h3,.ph p,.pn>div,.pq,.pl-a a', side).forEach(function (e, i) {
        e.animate(
          [
            { opacity: 0, transform: 'translateX(' + dir * 26 + 'px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 460, delay: i * 32, easing: ease, fill: 'backwards' },
        );
      });
      $$('dd', side).forEach(function (e) {
        count(e, 760);
      });
    }
    function show(i, now) {
      i = (i + P.length) % P.length;
      if (i === at) return;
      var dir = at < 0 || i > at ? 1 : -1,
        me = ++turn;
      at = i;
      keys.forEach(function (b, j) {
        b.setAttribute('aria-pressed', String(i === j));
        b.tabIndex = i === j ? 0 : -1;
      });
      side.toggleAttribute('data-first', i === 0);
      side.toggleAttribute('data-last', i === P.length - 1);
      seat();
      if (now || calm.matches) {
        centre(false);
        fill(P[i]);
        return;
      }
      centre(true);
      off();
      var h0 = $('.pb', side).offsetHeight,
        vh = innerHeight;
      $$('.fl', side).forEach(function (l, j) {
        if (l.getBoundingClientRect().top < vh)
          l.firstChild.animate(
            [
              { opacity: 1, transform: 'none' },
              { opacity: 0, transform: 'translateX(' + -dir * 26 + 'px)' },
            ],
            { duration: 150, delay: j * 2.4, easing: 'ease-in', fill: 'forwards' },
          );
      });
      $$('.pi>*', side).forEach(function (e) {
        e.animate(
          [
            { opacity: 1, transform: 'none' },
            { opacity: 0, transform: 'translateX(' + -dir * 20 + 'px)' },
          ],
          { duration: 160, easing: 'ease-in', fill: 'forwards' },
        );
      });
      after(function () {
        if (me !== turn) return;
        fill(P[i]);
        enter(dir, h0);
      }, 215);
    }
    /* a mouse can pull the line along, as a finger does */
    var from = null,
      moved = false;
    w.addEventListener(
      'pointerdown',
      function (e) {
        if (e.pointerType !== 'touch' && !e.button) {
          from = [e.clientX, w.scrollLeft];
          moved = false;
        }
      },
      { signal },
    );
    addEventListener(
      'pointermove',
      function (e) {
        if (!from) return;
        var d = e.clientX - from[0];
        if (Math.abs(d) > 5) moved = true;
        if (moved) w.scrollLeft = from[1] - d;
      },
      { signal },
    );
    addEventListener(
      'pointerup',
      function () {
        from = null;
      },
      { signal },
    );
    w.addEventListener(
      'dragstart',
      function (e) {
        e.preventDefault();
      },
      { signal },
    );
    w.addEventListener(
      'click',
      function (e) {
        var b = e.target.closest('button');
        if (b && !moved) show(keys.indexOf(b));
        moved = false;
      },
      { signal },
    );
    step.forEach(function (b) {
      b.addEventListener(
        'click',
        function () {
          show(at + +b.getAttribute('data-wall-go'));
        },
        { signal },
      );
    });
    w.addEventListener(
      'keydown',
      function (e) {
        var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (d) {
          e.preventDefault();
          show(at + d);
          keys[at].focus({ preventScroll: true });
        }
      },
      { signal },
    );
    w.pick = show;
    show(0, true);
    watch(ResizeObserver, seat).observe(w);
    if (document.fonts) document.fonts.ready.then(seat);
    $$('img', w).forEach(function (m) {
      m.addEventListener('load', seat, { signal });
    });
  }
  data.then(function (P) {
    wall(P);
  });

  return stop;
}

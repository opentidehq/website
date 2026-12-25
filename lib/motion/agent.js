import { cli, escapeHtml, marked, shell } from '@/lib/site/tint';
import { scope } from './scope';

/* The agent session. Every command and its output is a recording of opentide 1.4.1
   (lib/home/session.json); one clock drives the transcript and the steps beside it, so any moment can be
   paused, replayed or jumped to. */
export function mountAgent(root) {
  const { signal, watch, onFrame, stop } = scope();

  var $ = function (s, r) {
      return (r || root).querySelector(s);
    },
    esc = escapeHtml;
  var box = $('[data-agent]'),
    body = $('.ag-body', box),
    rail = $('.ag-rail'),
    play = $('[data-play]', box),
    dock = $('.ag-dock', box);
  var calm = matchMedia('(prefers-reduced-motion:reduce)');

  function cut(out, keep) {
    var l = out.split('\n');
    return l.length <= keep ? out : l.slice(0, keep).join('\n') + '\n\u2026 +' + (l.length - keep) + ' lines';
  }
  function script(S, O) {
    var q = function (k) {
        return S[k];
      },
      short = function (s) {
        return s.replace(/([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, '$1\u2026');
      };
    var run = function (k, seg, stage, o) {
      o = o || {};
      return {
        k: 'run',
        seg: seg,
        cmd: short(q(k).cmd),
        out: short(o.out || q(k).out),
        code: q(k).code,
        stage: stage,
        after: o.after,
        hold: o.hold || 1.5,
      };
    };
    var plan = q('dry')
      .out.split('\n')
      .filter(function (l) {
        return !/^ {2}note:|^warning:/.test(l);
      })
      .join('\n');
    var bad = q('bad')
      .out.split('\n')
      .filter(function (l) {
        return !/^tip:/.test(l);
      })
      .join('\n');
    return [
      {
        k: 'you',
        seg: 'Ask',
        text: 'A worm is stealing cloud keys through npm packages (MAL-2026-11969). Cover what the attacker does with ours. We run Sentinel and Splunk. Don\u2019t deploy anything.',
        hold: 1,
      },
      {
        k: 'say',
        seg: 'Ask',
        text: 'The worm takes the keys your build can reach. Reading your secrets is the next step, so I\u2019ll check what already catches that.',
        hold: 0.5,
      },
      run('cover0', 'Ask', 'known', { hold: 1.3 }),
      {
        k: 'say',
        seg: 'Write',
        text: 'No rule yet. I\u2019ll write down the threat, what we would see, and the rule that sees it.',
        hold: 0.4,
      },
      run('newt', 'Write', 'threat', { out: cut(q('newt').out, 1), hold: 0.6 }),
      { k: 'edit', seg: 'Write', path: O.files.package.path.replace('objects/', ''), lines: S.edits.package, hold: 1.1 },
      run('newo', 'Write', 'objective', { out: cut(q('newo').out, 1), hold: 0.5 }),
      { k: 'edit', seg: 'Write', path: O.files.objective.path.replace('objects/', ''), lines: S.edits.objective, hold: 1.1 },
      run('newr', 'Write', 'rule', { out: cut(q('newr').out, 1), hold: 0.5 }),
      { k: 'edit', seg: 'Write', path: O.files.rule.path.replace('objects/', ''), lines: S.edits.rule, hold: 1.2 },
      run('bad', 'Check', 'bad', { out: bad, hold: 3.4 }),
      { k: 'say', seg: 'Check', text: 'count() gives a number, and I compared it with text. I\u2019ll take the quotes off.', hold: 0.5 },
      { k: 'edit', seg: 'Check', path: O.files.rule.path.replace('objects/', ''), lines: S.edits.fix, hold: 0.9 },
      run('good', 'Check', 'good', { hold: 1.6 }),
      run('dry', 'Plan', 'plan', { out: plan, hold: 2.2 }),
      { k: 'ask', seg: 'You', text: 'Both platforms have a plan. Open the pull request?', hold: 9 },
      {
        k: 'say',
        seg: 'You',
        text: 'Pull request opened. CI puts the rule on both staging tenants. Production waits for your merge.',
        hold: 9,
      },
    ];
  }
  var items = [],
    total = 0,
    now = 0,
    playing = !calm.matches,
    last = 0,
    owed = 0, // the length of the frame it paused in, for the first frame after the pause
    running = false,
    seen = false,
    stick = true;
  var TELL = {
    Ask: 'It reads the report and looks for a rule that already covers it.',
    Write: 'A threat, an objective and a rule, each pointing back at the last.',
    Check: 'A number compared with text. The check catches it, and the agent fixes it.',
    Plan: 'The dry run names every tenant and every change.',
    You: 'It stops and waits. Opening the pull request is your call.',
  };
  function build() {
    var t = 0.6;
    body.innerHTML = '';
    items.forEach(function (it) {
      var d = document.createElement('div');
      d.className = 'it ' + it.k;
      it.el = d;
      it.t0 = t;
      if (it.k === 'you') {
        d.innerHTML = '<p>' + esc(it.text) + '</p>';
        it.typed = it.text;
        it.cps = 62;
      }
      if (it.k === 'say') {
        d.innerHTML = '<span class="dot"></span><p class="ty"></p>';
        it.typed = it.text;
        it.cps = 120;
      }
      if (it.k === 'ask') {
        d.innerHTML = '<p>Yes, open the pull request.</p>';
        it.gate = 1;
      }
      if (it.k === 'run') {
        d.innerHTML =
          '<div class="cmd"><span class="dot"></span><b>Run</b><span class="ty"></span></div><pre class="out" tabindex="0">' +
          it.out
            .split('\n')
            .map(function (l) {
              return '<span class="l' + (/^[^\s\d\u2500-\u257f]/.test(l) ? ' w' : '') + '">' + (cli(l) || ' ') + '</span>';
            })
            .join('') +
          '</pre>';
        it.typed = it.cmd;
        it.cps = 95;
        it.lag = 0.45;
      }
      if (it.k === 'edit') {
        var plus = it.lines.filter(function (l) {
            return l[0] === '+';
          }).length,
          minus = it.lines.length - plus;
        d.innerHTML =
          '<div class="cmd"><span class="dot"></span><b>Edit</b><span class="fn">' +
          esc(it.path) +
          '</span><em class="t-add">+' +
          plus +
          '</em>' +
          (minus ? '<em class="t-del">\u2212' + minus + '</em>' : '') +
          '</div><pre class="diff" tabindex="0">' +
          it.lines
            .map(function (l) {
              return '<span class="l ' + (l[0] === '+' ? 'add' : 'del') + '">' + marked(l) + '</span>';
            })
            .join('') +
          '</pre>';
      }
      it.type = it.typed ? it.typed.length / it.cps : 0;
      it.ls = d.querySelectorAll('.l');
      it.stag = it.k === 'edit' ? 0.11 : 0.035;
      it.dur = it.type + (it.lag || 0) + it.ls.length * it.stag + it.hold;
      t += it.dur;
      body.appendChild(d);
    });
    total = t;
    var segs = [];
    items.forEach(function (it) {
      var s = segs[segs.length - 1];
      if (!s || s.n !== it.seg) segs.push({ n: it.seg, a: it.t0, b: it.t0 + it.dur });
      else s.b = it.t0 + it.dur;
    });
    rail.innerHTML = segs
      .map(function (s) {
        return (
          '<li><button type="button" data-t="' + (s.a + 0.01) + '"><b>' + s.n + '</b><span>' + TELL[s.n] + '</span><i></i></button></li>'
        );
      })
      .join('');
    rail.segs = segs;
  }
  /* A frame writes only what changed: the same words written again are new nodes to the browser, and it
     lays the whole session out for them. */
  function hide(el, gone) {
    if (el.hidden !== gone) el.hidden = gone;
  }
  function write(el, text) {
    if (el.textContent !== text) el.textContent = text;
  }
  /* the session follows its last line, but only a frame that changed something has to look for it */
  var stale = true;
  watch(MutationObserver, function () {
    stale = true;
    if (stick) follow();
  }).observe(body, { subtree: true, childList: true, characterData: true, attributes: true });
  function follow() {
    if (stale) body.scrollTop = body.scrollHeight;
    stale = false;
  }
  function paint(jump) {
    var cur = null,
      writes = '';
    items.forEach(function (it) {
      var dt = now - it.t0,
        on = dt >= 0;
      hide(it.el, !on || (it.k === 'you' ? dt < it.type : !!it.gate && dt < it.dur));
      if (!on) {
        it.drawn = -1;
        it.whole = false;
        return;
      }
      cur = it;
      // all of it is there already
      if (it.whole && dt >= it.dur) return;
      it.whole = dt >= it.dur;
      if (it.k === 'you') {
        if (dt < it.type) writes = it.text.slice(0, Math.ceil(dt * it.cps));
        return;
      }
      if (it.gate) return;
      if (it.typed) {
        var n = Math.min(it.typed.length, Math.ceil(dt * it.cps));
        if (n !== it.drawn) {
          $('.ty', it.el)[it.k === 'run' ? 'innerHTML' : 'textContent'] =
            it.k === 'run' ? shell(it.typed.slice(0, n)) : it.typed.slice(0, n);
          it.drawn = n;
        }
        it.el.classList.toggle('typing', n < it.typed.length);
      }
      var a = dt - it.type - (it.lag || 0);
      it.ls.forEach(function (l, i) {
        l.classList.toggle('on', a >= i * it.stag);
      });
      if (it.k === 'run') {
        var out = a >= 0;
        it.el.classList.toggle('busy', !out);
        it.el.classList.toggle('bad', out && it.code > 0);
        it.el.classList.toggle('ok', out && !it.code);
        hide($('.out', it.el), !out);
      }
    });
    if (cur && box.getAttribute('data-seg') !== cur.seg) box.setAttribute('data-seg', cur.seg);
    deck(cur, writes);
    rail.querySelectorAll('button').forEach(function (b, i) {
      var s = rail.segs[i],
        p = Math.max(0, Math.min(1, (now - s.a) / (s.b - s.a)));
      // on the bar itself: set on the button, it would have the words in it styled again
      if (b.p !== (b.p = p.toFixed(3))) b.lastChild.style.setProperty('--p', b.p);
      var here = now >= s.a && now < s.b;
      if (here === b.hasAttribute('aria-current')) return;
      if (here) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
    if (jump) stale = true;
    if (jump && stick) follow();
  }
  /* the foot of the terminal: what is being typed, what the agent is doing, or what it needs from you */
  var DO = { Ask: 'Reading', Write: 'Writing', Check: 'Checking', Plan: 'Planning', You: 'Working' },
    SPIN = '\u280b\u2819\u2839\u2838\u283c\u2834\u2826\u2827\u2807\u280f',
    mode = '';
  function deck(cur, writes) {
    var ask = cur && cur.gate && now < cur.t0 + cur.dur,
      end = cur && cur === items[items.length - 1] && now > cur.t0 + cur.type,
      m = ask ? 'ask' : 'in';
    if (m !== mode) {
      mode = m;
      dock.innerHTML = ask
        ? '<div class="need" role="group" aria-label="The agent asks for your approval"><p class="nd-h">Your approval is needed</p><p class="nd-q">' +
          esc(cur.text) +
          '</p><button type="button" data-approve><i>1</i>Yes, open the pull request</button><button type="button" data-hold><i>2</i>Not yet</button></div>'
        : '<p class="busy-l"><i></i><span></span></p><div class="line"><b>&gt;</b><span></span><u></u></div>';
    }
    if (ask) return;
    var work = cur && !end && cur.k !== 'you';
    $('.busy-l', dock).classList.toggle('on', !!work);
    if (work) {
      write($('.busy-l i', dock), SPIN[Math.floor(now * 11) % 10]);
      write($('.busy-l span', dock), DO[cur.seg] + ' ' + Math.max(1, Math.round(now - items[0].type)) + 's');
    }
    write($('.line span', dock), writes || '');
  }
  function gate() {
    return items.find(function (i) {
      return i.gate;
    });
  }
  function setPlay(p) {
    playing = p;
    play.setAttribute('aria-label', p ? 'Pause the session' : 'Play the session');
    play.toggleAttribute('data-paused', !p);
    wake();
  }
  function go(t, p) {
    now = t;
    last = owed = 0;
    stick = true;
    paint(true);
    if (p !== undefined) setPlay(p);
  }

  /* frames are asked for only while the session plays where it can be seen */
  function frame(ts) {
    if (!seen || document.hidden) {
      last = owed = 0;
      running = false;
      return;
    }
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : owed || 0.016;
    last = ts;
    if (!playing) {
      owed = dt;
      last = 0;
      running = false;
      return;
    }
    onFrame(frame);
    now += dt;
    if (now >= total) now = 0;
    paint(false);
  }
  function wake() {
    if (running || !playing || !seen || !items.length) return;
    running = true;
    onFrame(frame);
  }
  function start(S, O) {
    items = script(S, O);
    build();
    if (calm.matches) {
      now = gate().t0 + 0.1;
      paint(true);
      setPlay(false);
    } else {
      now = 0;
      paint(true);
    }
    wake();
  }
  play.addEventListener(
    'click',
    function () {
      setPlay(!playing);
    },
    { signal },
  );
  rail.addEventListener(
    'click',
    function (e) {
      var b = e.target.closest('button');
      if (b) go(+b.getAttribute('data-t'), calm.matches ? false : true);
      if (b && calm.matches) {
        var s = rail.segs[Array.prototype.indexOf.call(rail.children, b)];
        go(s.b - 0.05, false);
      }
    },
    { signal },
  );
  body.addEventListener(
    'wheel',
    function () {
      stick = body.scrollHeight - body.scrollTop - body.clientHeight < 40;
    },
    { passive: true, signal },
  );
  body.addEventListener(
    'scroll',
    function () {
      if (body.scrollHeight - body.scrollTop - body.clientHeight < 8) stick = true;
    },
    { passive: true, signal },
  );
  body.addEventListener(
    'touchmove',
    function () {
      stick = false;
    },
    { passive: true, signal },
  );
  dock.addEventListener(
    'click',
    function (e) {
      if (e.target.closest('[data-approve]')) {
        var g = gate();
        now = g.t0 + g.dur;
        last = owed = 0;
        stick = true;
        paint(false);
        if (!calm.matches) setPlay(true);
      } else if (e.target.closest('[data-hold]')) {
        setPlay(false);
        body.scrollTop = body.scrollHeight;
      }
    },
    { signal },
  );
  watch(
    IntersectionObserver,
    function (es) {
      seen = es.at(-1).isIntersecting;
      wake();
    },
    { threshold: 0.25 },
  ).observe(box);
  document.addEventListener('visibilitychange', wake, { signal });
  Promise.all([import('@/lib/home/session.json'), import('@/lib/home/objects.json')]).then(function (d) {
    if (!signal.aborted) start(d[0].default, d[1].default);
  });

  return stop;
}

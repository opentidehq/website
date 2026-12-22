import { escapeHtml } from '@/lib/site/tint';
import { engine } from './engine';
import { scope } from './scope';

/** Where a completion list is worth opening by itself. */
const OPENS = /[|(]\s*$/;

/* A small editor on the real language server. Everything it says about a query (errors, fixes,
   completions, explanations, arguments, colours) is the server's answer, from the worker beside this page. */
export function mountEditor(root) {
  const { signal, watch, after, stop } = scope();

  var esc = escapeHtml,
    calm = matchMedia('(prefers-reduced-motion:reduce)');
  function md(t) {
    var out = [],
      code = null,
      list = [],
      end = function () {
        if (list.length) {
          out.push('<ul>' + list.slice(0, 7).join('') + (list.length > 7 ? '<li>and ' + (list.length - 7) + ' more</li>' : '') + '</ul>');
          list = [];
        }
      };
    var inl = function (s) {
      return esc(s)
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
        .replace(/(^|\s)_([^_]+)_(?=\W|$)/g, '$1<i>$2</i>')
        .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    };
    String(t)
      .split('\n')
      .forEach(function (l) {
        if (code) {
          if (/^```/.test(l)) {
            out.push('<pre>' + esc(code.join('\n')) + '</pre>');
            code = null;
          } else code.push(l);
        } else if (/^```/.test(l)) {
          end();
          code = [];
        } else if (/^- /.test(l)) list.push('<li>' + inl(l.slice(2)) + '</li>');
        else {
          end();
          if (l.trim()) out.push('<p>' + inl(l) + '</p>');
        }
      });
    end();
    return out.join('');
  }
  var CLS = {
    keyword: 'k',
    'operator.pipe': 'p',
    function: 'f',
    'function.builtin': 'f',
    type: 't',
    property: 'c',
    variable: 'v',
    string: 's',
    number: 'n',
    boolean: 'b',
    constant: 'b',
    comment: 'm',
    macro: 'a',
    operator: 'o',
    'tide.property': 'y',
    'tide.uuid': 'u',
    'tide.schema': 'h',
  };
  function paint(text, tokens) {
    var L = text.split('\n'),
      by = {};
    tokens.forEach(function (t) {
      var r = t.range;
      for (var i = r.start.line; i <= r.end.line; i++)
        (by[i] = by[i] || []).push([
          i === r.start.line ? r.start.character : 0,
          i === r.end.line ? r.end.character : (L[i] || '').length,
          CLS[t.capture] || '',
        ]);
    });
    return L.map(function (l, i) {
      var o = '',
        at = 0;
      (by[i] || [])
        .sort(function (a, b) {
          return a[0] - b[0];
        })
        .forEach(function (t) {
          if (t[0] < at) return;
          o += esc(l.slice(at, t[0])) + '<span class="x' + t[2] + '">' + esc(l.slice(t[0], t[1])) + '</span>';
          at = t[1];
        });
      return o + esc(l.slice(at));
    }).join('\n');
  }

  // these compare the file with the rest of a repository, and here there is only the file
  var ALONE = ['invalid_ref', 'platform_not_enabled', 'filename_mismatch', 'duplicate_id'];
  function Editor(root, o) {
    root.classList.add('ed');
    root.innerHTML =
      '<div class="ed-main"><div class="ed-code"><ol class="ed-num" aria-hidden="true"></ol><div class="ed-in"><pre class="ed-hl" aria-hidden="true"></pre><div class="ed-sq" aria-hidden="true"></div><textarea spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="' +
      esc(o.label || 'Query') +
      '"></textarea></div></div><ul class="ed-pop" role="listbox" aria-label="Completions" hidden></ul><div class="ed-tip" hidden></div></div>' +
      (o.side ? '' : '<div class="ed-foot"><div class="ed-say" role="status"></div><div class="ed-ms" aria-hidden="true"></div></div>');
    if (o.side)
      o.side.innerHTML =
        '<div class="ls-h"><b role="status"></b><button type="button" data-reset hidden>Start again</button></div><ol class="ls-p"></ol><div class="ls-c"></div><div class="ed-ms" aria-hidden="true"></div>';
    var q = function (s) {
        return root.querySelector(s);
      },
      ta = q('textarea'),
      hl = q('.ed-hl'),
      sq = q('.ed-sq'),
      num = q('.ed-num'),
      pop = q('.ed-pop'),
      tip = q('.ed-tip'),
      side = o.side || null,
      say = side ? side.querySelector('.ls-h b') : q('.ed-say'),
      took = (side || root).querySelector('.ed-ms'),
      code = q('.ed-code'),
      main = q('.ed-main');
    var lang = o.lang,
      good = o.good,
      uri = 'file:///' + (o.name || 'query') + '.',
      items = [],
      sel = 0,
      diags = [],
      run = 0,
      first = '',
      cw = 9,
      lh = 28,
      uid = 'completions';
    pop.id = uid;
    ta.setAttribute('aria-controls', uid);
    function metrics() {
      var s = document.createElement('span');
      s.textContent = '0'.repeat(100);
      s.style.cssText = 'position:absolute;visibility:hidden;font:inherit';
      hl.appendChild(s);
      cw = s.getBoundingClientRect().width / 100 || 9;
      s.remove();
      lh = parseFloat(getComputedStyle(hl).lineHeight) || 28;
    }
    function pos(i) {
      var p = ta.value.slice(0, i).split('\n');
      return { line: p.length - 1, character: p[p.length - 1].length };
    }
    function off(p) {
      var L = ta.value.split('\n'),
        n = 0;
      for (var i = 0; i < p.line; i++) n += L[i].length + 1;
      return n + p.character;
    }
    function spent(ms) {
      took.innerHTML = (side ? 'Checked in <b>' : 'Answered in <b>') + (ms < 10 ? ms.toFixed(1) : Math.round(ms)) + ' ms</b>';
    }
    function lines() {
      var n = ta.value.split('\n').length,
        w = Math.max.apply(
          null,
          ta.value.split('\n').map(function (l) {
            return l.length;
          }),
        );
      num.innerHTML = '<li></li>'.repeat(n);
      ta.style.height = hl.style.height = n * lh + 'px';
      ta.style.width = hl.style.width = 'max(100%,' + (w + 4) + 'ch)';
    }
    function draw(tokens) {
      hl.innerHTML = paint(ta.value, tokens || []) + '\n';
      lines();
    }
    function mark() {
      sq.innerHTML = diags
        .map(function (d) {
          var a = d.range.start,
            b = d.range.end,
            w = b.line === a.line ? Math.max(1, b.character - a.character) : Math.max(1, ta.value.split('\n')[a.line].length - a.character);
          return '<i class="s' + d.severity + '" style="left:' + a.character + 'ch;top:' + a.line * lh + 'px;width:' + w + 'ch"></i>';
        })
        .join('');
      Array.prototype.forEach.call(num.children, function (l, i) {
        l.toggleAttribute(
          'data-bad',
          diags.some(function (d) {
            return d.range.start.line === i;
          }),
        );
      });
      var d = diags[0];
      root.classList.toggle('is-bad', !!d);
      root.classList.toggle('is-ok', !d);
      if (side) return report();
      if (!d) {
        say.innerHTML =
          '<p><b>No errors.</b> ' +
          esc(o.fine || 'The platform would accept this query.') +
          '</p>' +
          (o.bad && ta.value !== o.bad ? '<button type="button" class="btn ghost" data-reset>Break it again</button>' : '');
        if (o.on) o.on(true);
        return;
      }
      say.innerHTML =
        '<p><code>' +
        esc(d.code) +
        '</code> <b>' +
        esc(d.message).replace(/`([^`]+)`/g, '<code>$1</code>') +
        '</b>' +
        (diags.length > 1 ? ' and ' + (diags.length - 1) + ' more' : '') +
        '</p>';
      if (o.on) o.on(false, d);
      engine.ask('fix', { uri: uri + lang, diag: d }).then(function (r) {
        if (diags[0] !== d) return;
        var a = r.actions[0];
        if (a) {
          say.insertAdjacentHTML(
            'beforeend',
            '<button type="button" class="btn sun" data-fix>' + esc(a.title.replace('Apply suggestion: ', 'Change to ')) + '</button>',
          );
          say.querySelector('[data-fix]').onclick = function () {
            apply(a.edits);
          };
        } else if (good && ta.value === o.bad) {
          say.insertAdjacentHTML('beforeend', '<button type="button" class="btn sun" data-good>Show the fix</button>');
          say.querySelector('[data-good]').onclick = function () {
            type();
          };
        }
      });
    }
    /* beside the text: every problem the server found, with its own fix where it has one */
    function report() {
      var id = run;
      side.classList.toggle('is-ok', !diags.length);
      say.textContent = diags.length ? diags.length + (diags.length > 1 ? ' problems' : ' problem') : 'No problems';
      side.querySelector('[data-reset]').hidden = ta.value === first;
      var L = side.querySelector('.ls-p');
      L.innerHTML = diags
        .map(function (d, i) {
          return (
            '<li><button type="button" class="ls-d s' +
            d.severity +
            '" data-i="' +
            i +
            '"><code>' +
            esc(d.code) +
            '</code><i>line ' +
            (d.range.start.line + 1) +
            '</i><span>' +
            esc(d.message).replace(/`([^`]+)`/g, '<code>$1</code>') +
            '</span></button></li>'
          );
        })
        .join('');
      diags.forEach(function (d, i) {
        engine.ask('fix', { uri: uri + lang, diag: d }).then(function (r) {
          var a = r.actions[0];
          if (id !== run || !a) return;
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn sun';
          b.textContent = a.title.replace('Apply suggestion: ', 'Change to ');
          b.onclick = function () {
            apply(a.edits);
          };
          L.children[i].appendChild(b);
        });
      });
    }
    /* and what the word under the cursor means */
    var said = '';
    function about(start) {
      if (!side || engine.state.s !== 'ready') return;
      var p = pos(ta.selectionStart),
        c = side.querySelector('.ls-c'),
        id = run;
      engine.ask('hover', { uri: uri + lang, at: p }).then(function (h) {
        if (id !== run) return;
        var t = h.text || '';
        if (t === said) return;
        if (!t && start) {
          var l = ta.value.split('\n')[p.line],
            k = l.search(/[A-Za-z$]\w+/);
          if (k >= 0 && k !== p.character) {
            k = off({ line: p.line, character: k });
            ta.setSelectionRange(k, k);
            return about();
          }
        }
        said = t;
        c.innerHTML = t ? md(t) : '<p>Put the cursor on a word to read what it is.</p>';
      });
    }
    if (side) {
      ['keyup', 'click', 'focus'].forEach(function (e) {
        ta.addEventListener(
          e,
          function () {
            about();
          },
          { signal },
        );
      });
      side.addEventListener(
        'click',
        function (e) {
          if (e.target.closest('[data-reset]')) {
            ta.value = first;
            check().then(function () {
              about();
            });
          }
          var b = e.target.closest('.ls-d');
          if (b) {
            var d = diags[+b.getAttribute('data-i')];
            if (!d) return;
            ta.focus({ preventScroll: true });
            ta.setSelectionRange(off(d.range.start), off(d.range.end));
            see(d.range.start);
            about();
          }
        },
        { signal },
      );
    }
    function see(p) {
      var y = p.line * lh,
        x = p.character * cw;
      if (y < code.scrollTop || y > code.scrollTop + code.clientHeight - 3 * lh) code.scrollTop = Math.max(0, y - code.clientHeight / 2);
      if (x < code.scrollLeft || x > code.scrollLeft + code.clientWidth - 160) code.scrollLeft = Math.max(0, x - 80);
    }
    function apply(edits) {
      var v = ta.value;
      edits
        .slice()
        .sort(function (a, b) {
          return off(b.range.start) - off(a.range.start);
        })
        .forEach(function (e) {
          var a = off(e.range.start),
            b = off(e.range.end);
          v = v.slice(0, a) + e.newText + v.slice(b);
        });
      ta.value = v;
      check();
    }
    function check() {
      var id = ++run,
        text = ta.value;
      lines();
      if (engine.state.s !== 'ready') return Promise.resolve();
      return engine.ask('open', { uri: uri + lang, lang: lang, text: text }).then(function (r) {
        if (id !== run) return;
        diags = r.diags
          .filter(function (d) {
            return d.severity < 3 && ALONE.indexOf(d.code) < 0;
          })
          .sort(function (a, b) {
            return a.range.start.line - b.range.start.line;
          });
        draw(r.tokens);
        spent(r.ms);
        mark();
      });
    }
    /* beside the text it is about: under it, or over it when there is no room below */
    function place(el, p) {
      var m = main.getBoundingClientRect(),
        i = q('.ed-in').getBoundingClientRect(),
        x = i.left - m.left + p.character * cw,
        y = i.top - m.top + p.line * lh,
        w = el.offsetWidth,
        h = el.offsetHeight;
      el.style.left = Math.max(10, Math.min(x, m.width - w - 10)) + 'px';
      el.style.top = (y + lh + h + 8 > m.height && y - h - 6 > 0 ? y - h - 6 : y + lh + 4) + 'px';
    }
    function caret() {
      return ta.selectionStart;
    }
    function close() {
      pop.hidden = true;
      items = [];
      ta.removeAttribute('aria-activedescendant');
    }
    function word() {
      var i = caret(),
        v = ta.value,
        a = i;
      while (a > 0 && /[\w.@:]/.test(v[a - 1])) a--;
      return { a: a, b: i, w: v.slice(a, i) };
    }
    /* the list asked for at the start of a word is narrowed while the word is typed, as in any editor */
    var kept = { before: null, items: [] };
    function match(all, w) {
      var l = w.toLowerCase();
      return all
        .filter(function (i) {
          return i.label.toLowerCase().indexOf(l) >= 0 && i.label !== w;
        })
        .sort(function (a, b) {
          return (a.label.toLowerCase().indexOf(l) ? 1 : 0) - (b.label.toLowerCase().indexOf(l) ? 1 : 0);
        })
        .slice(0, 6);
    }
    function suggest(force) {
      if (engine.state.s !== 'ready') return;
      var w = word(),
        before = ta.value.slice(0, w.a),
        at = pos(caret()),
        id = run;
      if (!force && !w.w) return close();
      function open(l) {
        items = l;
        if (!l.length) return close();
        sel = 0;
        pop.hidden = false;
        list();
        place(pop, { line: at.line, character: at.character - w.w.length });
      }
      if (kept.before === before && w.w) {
        var l = match(kept.items, w.w);
        if (l.length) return open(l);
      }
      if (!force && w.w.length < 2) return close();
      return engine.ask('complete', { uri: uri + lang, at: at }).then(function (r) {
        if (id !== run) return;
        kept = { before: before, items: r.items };
        open(match(r.items, w.w));
      });
    }
    function list() {
      pop.innerHTML = items
        .map(function (i, j) {
          return (
            '<li role="option" id="' +
            uid +
            '-' +
            j +
            '" aria-selected="' +
            (j === sel) +
            '"><b>' +
            esc(i.label) +
            '</b><span>' +
            esc(i.detail) +
            '</span></li>'
          );
        })
        .join('');
      ta.setAttribute('aria-activedescendant', uid + '-' + sel);
    }
    function take(i) {
      var it = items[i],
        w = word();
      if (!it) return;
      var a = it.range ? off(it.range.start) : w.a,
        t = it.text.replace(/\$\{\d+:?([^}]*)\}|\$\d/g, '$1');
      if (a > w.a || a < w.a - 1) a = w.a;
      ta.value = ta.value.slice(0, a) + t + ta.value.slice(w.b);
      ta.selectionStart = ta.selectionEnd = a + t.length;
      close();
      check();
      ta.focus({ preventScroll: true });
    }
    ta.addEventListener(
      'input',
      function (e) {
        tip.hidden = true;
        check().then(function () {
          if (e.inputType && e.inputType.indexOf('delete') === 0) close();
          else suggest(OPENS.test(ta.value.slice(0, ta.selectionStart)));
        });
      },
      { signal },
    );
    ta.addEventListener(
      'keydown',
      function (e) {
        if (e.ctrlKey && e.key === ' ') {
          e.preventDefault();
          return suggest(true);
        }
        if (pop.hidden) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
          list();
        } else if (e.key === 'Enter' || e.key === 'Tab') {
          e.preventDefault();
          take(sel);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
      },
      { signal },
    );
    ta.addEventListener(
      'blur',
      function () {
        after(close, 160);
      },
      { signal },
    );
    ta.addEventListener('focus', engine.boot, { signal });
    pop.addEventListener(
      'mousedown',
      function (e) {
        var l = e.target.closest('li');
        if (l) {
          e.preventDefault();
          take(Array.prototype.indexOf.call(pop.children, l));
        }
      },
      { signal },
    );
    var tt = 0;
    ta.addEventListener(
      'mousemove',
      function (e) {
        clearTimeout(tt);
        if (engine.state.s !== 'ready' || !pop.hidden) return;
        var r = ta.getBoundingClientRect(),
          p = { line: Math.floor((e.clientY - r.top) / lh), character: Math.floor((e.clientX - r.left) / cw) },
          L = ta.value.split('\n');
        if (p.line >= L.length || p.character >= L[p.line].length) {
          tip.hidden = true;
          return;
        }
        tt = after(function () {
          engine.ask('hover', { uri: uri + lang, at: p }).then(function (h) {
            var d = diags.find(function (d) {
              return d.range.start.line === p.line && d.range.start.character <= p.character && d.range.end.character > p.character;
            });
            if (!h.text && !d) {
              tip.hidden = true;
              return;
            }
            tip.innerHTML = (d ? '<p class="e"><code>' + esc(d.code) + '</code> ' + esc(d.message) + '</p>' : '') + md(h.text);
            tip.hidden = false;
            tip.classList.remove('call');
            place(tip, p);
            if (h.text) spent(h.ms);
          });
        }, 170);
      },
      { signal },
    );
    ta.addEventListener(
      'mouseleave',
      function () {
        clearTimeout(tt);
        tip.hidden = true;
      },
      { signal },
    );
    /* types the fix, the way a person would; the server answers every keystroke */
    var typing = 0;
    function type(from, to) {
      clearTimeout(typing);
      var B = from || o.bad,
        G = to || good,
        a = 0,
        b = 0;
      if (!B || !G) return Promise.resolve();
      while (a < B.length && B[a] === G[a]) a++;
      while (b < B.length - a && b < G.length - a && B[B.length - 1 - b] === G[G.length - 1 - b]) b++;
      var add = G.slice(a, G.length - b),
        tail = B.slice(B.length - b),
        n = 0;
      if (calm.matches) {
        ta.value = G;
        return check();
      }
      return new Promise(function (y) {
        (function next() {
          ta.value = B.slice(0, a) + add.slice(0, n) + tail;
          root.classList.add('auto');
          if (n < add.length) {
            draw([]);
            engine.ask('paint', { lang: lang, text: ta.value }).then(function (r) {
              hl.innerHTML = paint(ta.value, r.tokens) + '\n';
            });
            n++;
            typing = after(next, 90);
          } else {
            root.classList.remove('auto');
            check().then(y);
          }
        })();
      });
    }
    if (!side)
      say.addEventListener(
        'click',
        function (e) {
          if (e.target.closest('[data-reset]')) {
            ta.value = o.bad;
            check();
          }
        },
        { signal },
      );
    function load(s) {
      clearTimeout(typing);
      run++;
      o.bad = first = s.bad;
      good = s.good;
      lang = s.lang || s.id;
      ta.value = s.bad;
      tip.hidden = true;
      close();
      diags = [];
      said = null;
      sq.innerHTML = '';
      code.scrollTop = code.scrollLeft = 0;
      ta.setSelectionRange(0, 0);
      metrics();
      draw([]);
      return check()
        .then(function () {
          return ta.value === s.bad ? check() : 0;
        })
        .then(function () {
          if (side && diags[0]) {
            var i = off(diags[0].range.start);
            ta.setSelectionRange(i, i);
            about(true);
          }
        });
    }
    var tell = engine.on(signal, function (s) {
      root.setAttribute('data-engine', s.s);
      if (side) {
        if (s.s === 'ready') {
          metrics();
          load({ bad: ta.value, good: good, lang: lang });
        } else
          side.querySelector('.ls-c').innerHTML =
            s.s === 'failed'
              ? '<p>The language server could not start in this browser. <code>opentide validate</code> gives the same answers.</p>'
              : '';
        return;
      }
      if (s.s === 'idle') say.innerHTML = '<p>The language server starts when you get here.</p>';
      else if (s.s === 'loading')
        say.innerHTML = '<p>Starting the language server' + (s.p ? ', ' + Math.round(s.p * 100) + '%' : '') + '</p>';
      else if (s.s === 'failed')
        say.innerHTML =
          '<p>The language server could not start in this browser. <code>opentide validate</code> gives the same answers.</p>';
      else if (s.s === 'ready') {
        metrics();
        check();
      }
    });
    metrics();
    ta.value = (o.clean ? good : o.bad) || o.text || '';
    draw([]);
    if (engine.state.s === 'ready') check();
    else tell(engine.state);
    watch(ResizeObserver, function () {
      metrics();
      lines();
      mark && diags.length && (sq.innerHTML = sq.innerHTML);
    }).observe(root);
    if (document.fonts)
      document.fonts.ready.then(function () {
        metrics();
        lines();
      });
    return {
      load: load,
      type: type,
      check: check,
      get diags() {
        return diags;
      },
      get value() {
        return ta.value;
      },
      set value(v) {
        ta.value = v;
        check();
      },
    };
  }

  /* the home page: a whole rule file, and one query in every language, ready to type in */
  var host = root.querySelector('[data-editor]');
  import('@/lib/home/languages.json')
    .then(function (m) {
      return m.default;
    })
    .then(function (L) {
      var tabs = root.querySelector('[data-langs]'),
        ed = Editor(host, {
          lang: L[0].lang || L[0].id,
          bad: L[0].bad,
          good: L[0].good,
          label: 'A rule, checked as you type',
          side: root.querySelector('[data-lsp]'),
        });
      var MARK = {
          kql: 'sentinel.svg',
          spl: 'splunk.svg',
          esql: 'elastic.svg',
          eql: 'elastic.svg',
          yaral: 'google-secops.svg',
          cql: 'crowdstrike.svg',
          falco: 'falco.svg',
          datadog: 'datadog.svg',
          lucene: 'graylog.svg',
          kuery: 'elastic.svg',
          yara: 'harfanglab.png',
          exabeam: 'exabeam.png',
        },
        own =
          '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M5 2.500h6.500L15.500 6.500v11H5zM11.500 2.500v4h4M7.500 10.500h5.500M7.500 13.500h3.500"/></svg>';
      tabs.innerHTML =
        L.map(function (l, i) {
          return (
            '<button type="button" role="tab" aria-selected="' +
            !i +
            '"' +
            (i ? ' tabindex="-1"' : '') +
            '><i>' +
            (MARK[l.id] ? '<img src="/icons/platforms/' + MARK[l.id] + '" alt="">' : own) +
            '</i><b>' +
            l.name +
            '</b>' +
            (l.on && l.on !== l.name ? '<span>' + l.on + '</span>' : '') +
            '</button>'
          );
        }).join('') + '<u class="thumb" aria-hidden="true"></u>';
      var B = Array.from(tabs.querySelectorAll('button')),
        thumb = tabs.querySelector('.thumb');
      function slide(i) {
        var b = B[i];
        thumb.style.width = b.offsetWidth + 'px';
        thumb.style.height = b.offsetHeight + 'px';
        thumb.style.transform = 'translate(' + b.offsetLeft + 'px,' + b.offsetTop + 'px)';
        tabs.setAttribute('aria-orientation', innerWidth > 1000 ? 'vertical' : 'horizontal');
      }
      watch(ResizeObserver, function () {
        slide(
          B.findIndex(function (b) {
            return b.getAttribute('aria-selected') === 'true';
          }),
        );
      }).observe(tabs);
      if (document.fonts)
        document.fonts.ready.then(function () {
          slide(0);
        });
      function pick(i) {
        B.forEach(function (b, j) {
          b.setAttribute('aria-selected', String(i === j));
          b.tabIndex = i === j ? 0 : -1;
        });
        slide(i);
        engine.boot();
        ed.load(L[i]);
        var t = B[i];
        if (tabs.scrollWidth > tabs.clientWidth)
          tabs.scrollTo({ left: t.offsetLeft - tabs.clientWidth / 2 + t.offsetWidth / 2, behavior: calm.matches ? 'auto' : 'smooth' });
      }
      tabs.addEventListener(
        'click',
        function (e) {
          var b = e.target.closest('button');
          if (b) pick(B.indexOf(b));
        },
        { signal },
      );
      tabs.addEventListener(
        'keydown',
        function (e) {
          var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key],
            i = B.indexOf(document.activeElement);
          if (!d || i < 0) return;
          e.preventDefault();
          i = (i + d + L.length) % L.length;
          pick(i);
          B[i].focus({ preventScroll: true });
        },
        { signal },
      );
      // started two screens ahead, so that it is ready by the time someone gets here
      watch(
        IntersectionObserver,
        function (es) {
          if (es[0].isIntersecting) engine.boot();
        },
        { rootMargin: '2200px' },
      ).observe(host);
    });

  return stop;
}

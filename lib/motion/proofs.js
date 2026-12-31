import { bars, stepCode, stepSays, STEPS, STILL } from '@/lib/proofs/example';
import { codeBlock, itemBody, sampleHtml } from '@/lib/proofs/code';
import { escapeHtml } from '@/lib/site/tint';
import { scope } from './scope';

const DATA = '/proofs-data/';
const loaded = new Map();
function load(path) {
  if (!loaded.has(path))
    loaded.set(
      path,
      fetch(DATA + path)
        .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`${path}: ${response.status}`))))
        .catch((error) => {
          loaded.delete(path);
          throw error;
        }),
    );
  return loaded.get(path);
}

const $ = (selector, root) => root.querySelector(selector);
const $$ = (selector, root) => [...root.querySelectorAll(selector)];
const count = (n, one, more) => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;

/**
 * The proofs' pages. Every page is written in the build and reads without this; it adds the figures that
 * play, the boxes that find something, and the contracts that come when someone opens them.
 * `go` opens another page of the site.
 */
export function mountProofs(root, go) {
  const { signal, watch, after, stop } = scope();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const on = (element, name, listener, options) => element?.addEventListener(name, listener, { signal, ...options });
  const version = root.dataset.version;

  /** A figure that plays by itself: held under the pointer or the focus, stopped off screen, with a pause button. */
  function player(figure, button, step, time) {
    let running = !still;
    let held = false;
    let seen = false;
    let timer = 0;
    const label = () => (button.textContent = running ? 'Pause' : 'Play');
    const next = () => {
      clearTimeout(timer);
      if (!running || !seen) return;
      timer = after(() => {
        if (!held && !document.hidden) step();
        next();
      }, time());
    };
    watch(
      IntersectionObserver,
      (entries) => {
        seen = entries.at(-1).isIntersecting;
        next();
      },
      { rootMargin: '-20% 0px' },
    ).observe(figure);
    on(button, 'click', () => {
      running = !running;
      label();
      if (running) step();
      next();
    });
    on(figure, 'pointerover', (event) => (held = event.pointerType === 'mouse' && !button.contains(event.target)));
    on(figure, 'pointerleave', () => (held = false));
    on(figure, 'focusin', (event) => (held = event.target !== button && event.target.matches(':focus-visible')));
    on(figure, 'focusout', () => (held = false));
    button.hidden = false;
    label();
    return () => {
      running = false;
      clearTimeout(timer);
      label();
    };
  }

  /** Keeps the height of the tallest text a box will show, so nothing below it moves. */
  function reserve(box, texts) {
    let last = 0;
    watch(ResizeObserver, () => {
      const { width } = box.getBoundingClientRect();
      if (!width || Math.round(width) === last) return;
      last = Math.round(width);
      const copy = box.cloneNode();
      copy.removeAttribute('aria-live');
      copy.style.cssText = `position:absolute;visibility:hidden;min-height:0;box-sizing:border-box;width:${width}px`;
      box.parentNode.append(copy);
      let height = 0;
      for (const text of texts) {
        copy.innerHTML = text;
        height = Math.max(height, copy.offsetHeight);
      }
      copy.remove();
      box.style.minHeight = `${height}px`;
    }).observe(box);
  }

  // ---- everywhere ----

  on(root, 'click', (event) => {
    const more = event.target.closest('[data-more]');
    if (more) {
      const rest = more.previousElementSibling;
      rest.hidden = false;
      rest.dataset.open = '';
      more.remove();
      return;
    }
    const link = event.target.closest('a[href^="/"]');
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target) return;
    const to = new URL(link.href);
    if (to.pathname === location.pathname && to.hash) return;
    event.preventDefault();
    go(to.pathname + to.search + to.hash);
  });
  for (const menu of $$('.side', root)) {
    const current = $('[aria-current]', menu);
    if (!current) continue;
    menu.scrollTop = current.offsetTop - menu.clientHeight / 3;
    menu.scrollLeft = current.offsetLeft - 20;
  }
  for (const text of $$('.moddoc', root)) {
    if (text.scrollHeight <= 420) continue;
    text.dataset.long = '';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'what-more';
    button.textContent = 'Read all of it';
    on(button, 'click', () => {
      delete text.dataset.long;
      button.remove();
    });
    text.after(button);
    signal.addEventListener('abort', () => {
      button.remove();
      delete text.dataset.long;
    });
  }

  // ---- the overview ----

  const strata = $('.strata', root);
  if (strata) {
    const says = JSON.parse(strata.dataset.says);
    const box = $('.case', root);
    const blocks = $$('a[data-crate]', strata);
    let at = 0;
    const show = (index) => {
      at = index;
      const uses = blocks[index].dataset.uses.split(' ');
      blocks.forEach((block, i) => {
        block.toggleAttribute('data-on', i === index);
        block.toggleAttribute('data-dep', uses.includes(block.dataset.crate));
      });
      box.innerHTML = says[blocks[index].dataset.crate];
    };
    const pick = (event) => {
      const block = event.target.closest('a[data-crate]');
      if (block && (event.type === 'focusin' || event.pointerType === 'mouse')) show(blocks.indexOf(block));
    };
    on(strata, 'pointerover', pick);
    on(strata, 'focusin', pick);
    show(0);
    reserve(
      box,
      blocks.map((block) => says[block.dataset.crate]),
    );
    player(
      strata,
      $('.key .pause', root),
      () => show((at + 1) % blocks.length),
      () => 3400,
    );
  }

  const example = $('.fv', root);
  if (example) {
    let at = STILL;
    const buttons = $$('.fv-steps button', example);
    const [code, out, say] = ['code', '.out', '.fv-say div'].map((selector) => $(selector, example));
    const set = (index) => {
      at = index;
      const step = STEPS[index];
      example.dataset.at = index;
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
      code.innerHTML = stepCode(step);
      out.textContent = step.out;
      say.innerHTML = stepSays(step);
    };
    $('.bars45', example).innerHTML = bars();
    reserve(code, STEPS.map(stepCode));
    reserve(
      out,
      STEPS.map((step) => step.out),
    );
    reserve(say, STEPS.map(stepSays));
    set(still ? STILL : 0);
    const pause = player(
      example,
      $('.pause', example),
      () => set((at + 1) % STEPS.length),
      () => (at === 2 || at === 3 ? 9000 : 6500),
    );
    on($('.fv-steps', example), 'click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      pause();
      set(buttons.indexOf(button));
    });
  }

  const gains = $('.gains', root);
  if (gains) watch(IntersectionObserver, (entries) => gains.toggleAttribute('data-seen', entries.at(-1).isIntersecting)).observe(gains);

  const sample = $('.sample', root);
  if (sample) {
    const [button] = $$('button', sample);
    const box = $('.shown', sample);
    const titles = JSON.parse(sample.dataset.titles);
    let at = -1;
    button.hidden = false;
    on(button, 'click', async () => {
      try {
        const samples = await load(`samples.json?v=${version}`);
        if (signal.aborted) return;
        if (at < 0) at = samples.findIndex(({ h }) => h === sample.dataset.open);
        at = (at + 1) % samples.length;
        box.innerHTML = sampleHtml(samples[at], titles);
        $('a', sample).setAttribute('href', samples[at].h);
        button.textContent = 'Show another';
      } catch {
        button.textContent = 'It did not load. Try again';
      }
    });
  }

  // ---- a list with a box over it: what does not match is hidden ----

  /** The words looked for stay in the address, so Back and a link return to them. */
  function box(input, run) {
    if (!input) return;
    input.value = new URLSearchParams(location.search).get('q') ?? '';
    on(input, 'input', () => {
      const words = input.value.trim();
      history.replaceState(history.state, '', location.pathname + (words ? `?q=${encodeURIComponent(words)}` : ''));
      run(words.toLowerCase());
    });
    if (input.value) run(input.value.trim().toLowerCase());
  }
  const none = (words) => `Nothing matches “${escapeHtml(words)}”. Try a shorter word, or the name of a language or a platform.`;

  const list = $('[data-list]', root);
  if (list) {
    const [one, more, rows] = JSON.parse(list.dataset.list);
    const groups = $$('[data-find]', list).map((group) => ({
      group,
      name: group.dataset.find,
      open: group.open,
      rows: $$(rows, group).map((row) => ({ row, text: row.textContent.toLowerCase() })),
    }));
    const wait = $('.wait', root);
    box($('.codes-find input', root), (words) => {
      const found = new Set();
      for (const { group, name, open, rows: own } of groups) {
        let any = false;
        for (const { row, text } of own) {
          const hit = !words || name.includes(words) || text.includes(words);
          row.toggleAttribute('data-gone', !hit);
          if (hit) found.add(text);
          any ||= hit;
        }
        group.toggleAttribute('data-gone', !any);
        if (group.matches('details')) group.open = words ? any : open;
      }
      $('.count', root).textContent = count(found.size, one, more);
      wait.hidden = found.size > 0;
      if (!found.size) wait.innerHTML = none(words);
    });
  }

  const finder = $('[data-names]', root);
  if (finder) {
    const parts = $('[data-parts]', root);
    let asked = 0;
    box($('.codes-find input', root), async (query) => {
      const me = ++asked;
      parts.hidden = !!query;
      if (!query) return finder.replaceChildren();
      let all;
      try {
        all = await load(`names.json?v=${version}`);
      } catch {
        finder.innerHTML = '<p class="wait">The list did not load. Try again.</p>';
        return;
      }
      if (me !== asked || signal.aborted) return;
      const words = query.split(/[\s:]+/).filter(Boolean);
      const modules = all.modules.filter((module) => words.every((word) => module.join(' ').toLowerCase().includes(word))).slice(0, 20);
      const names = all.names
        .filter(([name]) => name.toLowerCase().includes(words.join('_')) || name.toLowerCase().includes(words.join('::')))
        .sort(([a], [b]) => a.length - b.length);
      if (!modules.length && !names.length) {
        finder.innerHTML = `<p class="wait">${none(query)}</p>`;
        return;
      }
      const row = (href, name, where) => `<a href="${escapeHtml(href)}"><code>${escapeHtml(name)}</code><span>${escapeHtml(where)}</span></a>`;
      finder.innerHTML = `<p class="count">${count(modules.length, 'module', 'modules')}, ${count(names.length, 'function', 'functions')}${names.length > 80 ? ', the first 80 shown' : ''}</p><div class="found">${modules
        .map(([href, name, title]) => row(href, name, `Module of ${title}`))
        .join('')}${names
        .slice(0, 80)
        .map(([name, module, anchor]) => row(`${all.modules[module][0]}#${anchor}`, name, `${all.modules[module][2]}: ${all.modules[module][1]}`))
        .join('')}</div>`;
    });
  }

  // ---- a module ----

  const items = $('.items', root);
  if (items) {
    const { module, crate, sha } = items.dataset;
    const find = (id) => load(`${module}.json?v=${version}`).then(({ f, t }) => [...f, ...t].find(({ i }) => i === id));
    const fill = async (item) => {
      if ($('.in', item) || item.dataset.wait !== undefined) return;
      item.dataset.wait = '';
      $('.fail', item)?.remove();
      try {
        const own = await find(item.id);
        item.insertAdjacentHTML('beforeend', itemBody(own, sha, crate));
      } catch {
        item.insertAdjacentHTML('beforeend', '<p class="wait fail">The contract did not load. Close it and open it again to retry.</p>');
      }
      delete item.dataset.wait;
    };
    // `toggle` does not bubble
    on(items, 'toggle', ({ target }) => target.open && target.matches('.item') && void fill(target), { capture: true });
    on(items, 'click', async ({ target }) => {
      const button = target.closest('[data-source]');
      if (!button) return;
      const item = button.closest('.item');
      const shown = $('.src', item);
      if (shown) {
        shown.remove();
        button.textContent = 'Show the code';
        return;
      }
      button.textContent = 'Loading…';
      try {
        const [source, own] = await Promise.all([load(`${module}.src.json?v=${version}`), find(item.id)]);
        if (!$('.src', item)) $('.in', item).insertAdjacentHTML('beforeend', codeBlock(source[item.id], 'Code', own.r, own.p));
        button.textContent = 'Hide the code';
      } catch {
        button.textContent = 'It did not load. Try again';
      }
    });
    const open = async () => {
      const id = decodeURIComponent(location.hash.slice(1));
      const item = id ? document.getElementById(id) : null;
      for (const hit of $$('[data-hit]', items)) delete hit.dataset.hit;
      if (!item?.matches('.item')) return;
      item.dataset.hit = '';
      item.open = true;
      await fill(item);
      if (!signal.aborted) item.scrollIntoView({ behavior: 'instant', block: 'start' });
    };
    on(window, 'hashchange', () => void open());
    // a second press on the link to the item that is already in the address
    on(root, 'click', ({ target }) => {
      const link = target.closest('a[href*="#"]');
      if (link && link.hash && link.pathname === location.pathname && link.hash === location.hash) void open();
    });
    void open();
  }

  const graph = $('.graph', root);
  if (graph) {
    const lines = graph.dataset.lines.split(' ').map((line) => line.split('-'));
    const nodes = new Map($$('[data-n]', graph).map((node) => [node.dataset.n, node]));
    const svg = $('svg', graph);
    const box = $('.say', graph);
    const right = $$('.col:last-of-type [data-n]', graph).map((node) => node.dataset.n);
    const tell = (name) => {
      const node = nodes.get(name);
      return `<b>${escapeHtml(node.textContent)}</b>${node.dataset.about}`;
    };
    let current = right[0];
    let turn = 0;
    const light = (name) => {
      current = name;
      const near = new Set([name]);
      lines.forEach((line, index) => {
        const touches = line.includes(name);
        if (touches) line.forEach((end) => near.add(end));
        svg.children[index]?.toggleAttribute('data-on', touches);
      });
      for (const [other, node] of nodes) node.toggleAttribute('data-on', near.has(other));
      box.innerHTML = tell(name);
    };
    const draw = () => {
      const area = $('.cols', graph).getBoundingClientRect();
      if (!area.width) return;
      svg.innerHTML = lines
        .map(([from, to]) => {
          const a = nodes.get(from).getBoundingClientRect();
          const b = nodes.get(to).getBoundingClientRect();
          const [x, y, u, v] = [a.right - area.left, a.top + a.height / 2 - area.top, b.left - area.left, b.top + b.height / 2 - area.top];
          const middle = (x + u) / 2;
          return `<path d="M${x} ${y}C${middle} ${y} ${middle} ${v} ${u} ${v}"/>`;
        })
        .join('');
      light(current);
    };
    const pick = (event) => {
      const node = event.target.closest('[data-n]');
      if (node && (event.type === 'focusin' || event.pointerType === 'mouse')) light(node.dataset.n);
    };
    on(graph, 'pointerover', pick);
    on(graph, 'focusin', pick);
    watch(ResizeObserver, draw).observe(graph);
    reserve(box, [...nodes.keys()].map(tell));
    player(
      graph,
      $('.pause', graph),
      () => light(right[(turn = (turn + 1) % right.length)]),
      () => 3200,
    );
  }

  return stop;
}

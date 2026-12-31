#!/usr/bin/env node
/**
 * Finds the parts of the built site (`out/`) that cannot keep up with a 120 Hz screen. It opens each
 * page, stops at each part for a few seconds and then scrolls through the whole page, and measures
 * for every frame:
 *
 *   - how long the page itself works on it: scripts, style, layout and paint, in processor time, so
 *     a busy machine changes little. A 120 Hz screen leaves 8.3 ms for everything.
 *   - how many times it draws on a plain canvas. Safari sends every one of those calls to another
 *     process, so thousands of them are slow there and look fine in Chrome.
 *
 *   node scripts/verify-frames.mjs [--all] [address or path ...]
 *
 * Without a path it takes the pages in PAGES. `--all` prints every part with where its time goes, not only
 * those over the budget. CHANNEL picks an installed Chrome (`chrome`), and CHROMIUM_PATH a Chromium
 * anywhere else. It does not measure the graphics card, and leaves WebGL's draw calls out: a machine
 * without a card would spend the whole frame on them.
 */
import { chromium } from 'playwright-core';
import { serve } from './lib/serve-out.mjs';

const PAGES = ['/', '/docs/', '/docs/cli/validate-query/', '/docs/cli/diagnostics/', '/changelog/', '/blog/', '/blog/inside-the-language-server/', '/blog/python-to-rust/', '/proofs/'];
/** What a frame may take. `usual` is the middle one, `slow` the slowest in twenty, in
    milliseconds on a CI machine, which is two to three times slower than a phone or a laptop with such a
    screen. `longest` is the longest the page may keep a scroll waiting. */
const BUDGET = { usual: 8, slow: 12, longest: 50, calls: 1000 };
/** Milliseconds at each part, twice, as most animations are heavier later on. */
const STAY = 2000;

/** Counts what a frame draws on plain canvases, and marks the frames. */
function probe() {
  const calls = { most: 0, now: 0, at: 0 };
  window.frameCalls = calls;
  for (const name of ['fillRect', 'fill', 'stroke', 'strokeRect', 'drawImage', 'fillText', 'strokeText', 'putImageData', 'getImageData']) {
    const draw = CanvasRenderingContext2D.prototype[name];
    CanvasRenderingContext2D.prototype[name] = function (...rest) {
      calls.now++;
      return draw.apply(this, rest);
    };
  }
  for (const name of ['drawArrays', 'drawArraysInstanced', 'drawElements', 'drawElementsInstanced']) WebGL2RenderingContext.prototype[name] = () => {};
  const ask = window.requestAnimationFrame.bind(window);
  (function frame() {
    calls.most = Math.max(calls.most, calls.now);
    calls.now = 0;
    ask(frame);
  })();
}

/** The parts of the page to stop at, marked so that they can be found again. */
function parts() {
  const all = [...document.querySelectorAll('main section, main article > *, main figure, footer')].filter((e) => e.offsetHeight > 120);
  const picked = all.some((e) => e.matches('section, figure')) ? all.filter((e) => e.matches('section, figure, footer')) : all.slice(0, 1);
  // a page repeats some of its parts many times: two of a kind are enough
  const name = (part) => part.id || part.className.toString().split(' ')[0] || part.tagName.toLowerCase();
  const some = picked.filter((part, i) => picked.slice(0, i).filter((other) => name(other) === name(part)).length < 2);
  some.forEach((part, i) => (part.dataset.part = i));
  return some.map(name);
}

const at = (sorted, share) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0;

/** Processor time of each frame of the page's main thread in a trace, and where it went. */
function read(events, pid) {
  const main = events.find((e) => e.name === 'thread_name' && e.args.name === 'CrRendererMain' && e.pid === pid)?.tid;
  const mine = events.filter((e) => e.pid === pid && e.tid === main && e.ph === 'X').sort((a, b) => a.ts - b.ts);
  const frames = [];
  let task = null;
  const seen = [];
  for (const e of mine) {
    if (e.name.endsWith('RunTask')) {
      task = { end: e.ts + e.dur, cost: (e.tdur ?? e.dur) / 1000, by: {}, frame: false };
      seen.push(task);
    } else if (task && e.ts < task.end) {
      if (e.name === 'FireAnimationFrame') task.frame = true;
      if (['FireAnimationFrame', 'UpdateLayoutTree', 'Layout', 'PrePaint', 'Paint', 'Layerize', 'Commit', 'FunctionCall', 'IntersectionObserverController::computeIntersections'].includes(e.name))
        task.by[e.name] = (task.by[e.name] ?? 0) + (e.tdur ?? e.dur) / 1000;
    }
  }
  for (const t of seen) if (t.frame) frames.push(t);
  const costs = frames.map((f) => f.cost).sort((a, b) => a - b);
  const by = {};
  for (const f of frames) for (const [k, v] of Object.entries(f.by)) by[k] = (by[k] ?? 0) + v / frames.length;
  return {
    frames: frames.length,
    usual: at(costs, 0.5),
    slow: at(costs, 0.95),
    worst: Math.max(0, ...seen.map((t) => t.cost)),
    by: Object.entries(by).filter(([, v]) => v > 0.15).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '),
  };
}

async function measure(page, session, pid, what) {
  const events = [];
  const take = ({ value }) => events.push(...value);
  session.on('Tracing.dataCollected', take);
  await page.evaluate(() => void (window.frameCalls.most = 0));
  await session.send('Tracing.start', {
    transferMode: 'ReportEvents',
    traceConfig: { includedCategories: ['toplevel', 'devtools.timeline', '__metadata'], excludedCategories: ['*'] },
  });
  await what();
  const done = new Promise((resolve) => session.once('Tracing.tracingComplete', resolve));
  await session.send('Tracing.end');
  await done;
  session.off('Tracing.dataCollected', take);
  return { ...read(events, pid), calls: await page.evaluate(() => window.frameCalls.most) };
}

async function visit(browser, address, name) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await page.addInitScript(probe);
  await page.goto(address, { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  const session = await browser.newBrowserCDPSession();
  const { processInfo } = await session.send('SystemInfo.getProcessInfo');
  const pid = processInfo.filter((p) => p.type === 'renderer').sort((a, b) => b.cpuTime - a.cpuTime)[0].id;
  const found = [];
  for (const [i, part] of (await page.evaluate(parts)).entries()) {
    const show = () =>
      page.evaluate((n) => {
        const section = document.querySelector(`[data-part="${n}"]`);
        const drawn = [...section.querySelectorAll('canvas, svg, .river')].sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)[0];
        (drawn?.clientHeight > 150 ? drawn : section).scrollIntoView({ block: 'center', behavior: 'instant' });
      }, i);
    await show();
    await page.waitForTimeout(400);
    await show();
    await page.waitForTimeout(300);
    for (let round = 0; round < 2; round++) found.push({ name, part, ...(await measure(page, session, pid, () => page.waitForTimeout(STAY))) });
  }
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(300);
  const scrolled = await measure(page, session, pid, () =>
    page.evaluate(
      () =>
        new Promise((resolve) => {
          const step = Math.max(60, document.documentElement.scrollHeight / 200);
          (function frame() {
            const before = scrollY;
            scrollBy({ top: step, behavior: 'instant' });
            if (scrollY === before) resolve();
            else requestAnimationFrame(frame);
          })();
        }),
    ),
  );
  found.push({ name, part: 'scrolling', ...scrolled });
  await page.close();
  return found;
}

const over = (f) => f.usual > BUDGET.usual || f.slow > BUDGET.slow || f.worst > BUDGET.longest || f.calls > BUDGET.calls;

const all = process.argv.includes('--all');
const asked = process.argv.slice(2).filter((a) => a !== '--all');
const site = asked.some((a) => a.startsWith('http')) ? null : await serve();
let failed = 0;
for (const path of asked.length ? asked : PAGES) {
  const address = path.startsWith('http') ? path : new URL(path.replace(/^\//, ''), site.address).href;
  // a browser for each visit, so that its main thread is the only one measured
  const look = async () => {
    const browser = await chromium.launch({ channel: process.env.CHANNEL, executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] });
    const found = await visit(browser, address, path);
    await browser.close();
    return found;
  };
  const found = await look();
  // a busy machine can be slow once: a part is over the budget when it is so on a second visit too
  const again = found.some(over) ? await look() : [];
  found.forEach((f, i) => {
    const slow = over(f) && (!again[i] || over(again[i]));
    if (slow) failed++;
    if (slow || all)
      console.log(
        `${slow ? 'SLOW' : 'ok  '}  ${f.name} ${f.part}: ${f.usual.toFixed(1)} ms a frame, ${f.slow.toFixed(1)} ms in the slowest of twenty, longest task ${f.worst.toFixed(0)} ms, ${f.calls} canvas calls (${f.frames} frames; ${f.by})`,
      );
  });
}
site?.close();
if (failed) {
  console.error(`${failed} parts are over the budget: ${BUDGET.usual} ms a frame, ${BUDGET.slow} ms in the slowest of twenty, ${BUDGET.longest} ms for the longest task, ${BUDGET.calls} canvas calls a frame`);
  process.exit(1);
}
console.log('Every part keeps up with a 120 Hz screen');

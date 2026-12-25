#!/usr/bin/env node
/**
 * Runs "Start from the threat" and the end of "One query, taken apart" on the built home page
 * (`out/`) the way a phone does. An animation that stops throws nothing, so only a browser can
 * tell. It checks that the query is lowered into the MIR with its layers and the page's height
 * unchanged, that the two animations before them play to their last part, and that the story:
 *
 *   - goes on by itself after a thumb lands on a threat to scroll the page,
 *   - comes back after the phone took the graphics card away (the reader opened another app),
 *   - follows the buttons when the reader asked for reduced motion,
 *   - starts, with its six steps on the screen, on a folding phone that is open,
 *   - starts again when the browser dropped the frame it owed,
 *   - shows a still picture of each step where there is no WebGL.
 *
 *   node scripts/verify-home-motion.mjs [address]
 *
 * BROWSER is `chromium` (default) or `webkit`, the engine of every browser on an iPhone. CHANNEL
 * picks an installed Chrome (`chrome`), and CHROMIUM_PATH a Chromium anywhere else.
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as playwright from 'playwright-core';

const OUT = fileURLToPath(new URL('../out', import.meta.url));
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
};
const engine = process.env.BROWSER ?? 'chromium';

async function serve() {
  const server = createServer(async (request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
    const file = join(OUT, path.endsWith('/') ? `${path}index.html` : path);
    try {
      const body = await readFile(file);
      response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { address: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

/** What the section shows: the stop it is at, the labels that are up, and how much of the water is drawn. */
const look = () =>
  new Promise((resolve) => {
    const section = document.querySelector('#model');
    const small = document.createElement('canvas');
    small.width = 60;
    small.height = 40;
    // after the section's own frame, before the browser clears the canvas
    requestAnimationFrame(() => {
      const g = small.getContext('2d');
      g.drawImage(section.querySelector('.water'), 0, 0, 60, 40);
      const alpha = g.getImageData(0, 0, 60, 40).data.filter((_, i) => i % 4 === 3);
      resolve({
        at: [...section.querySelectorAll('[data-stops] button')].findIndex((b) => b.getAttribute('aria-pressed') === 'true'),
        labels: [...section.querySelectorAll('.tags7 div')].map((label) => Number(label.style.opacity) > 0.5),
        water: alpha.filter((a) => a > 8).length / alpha.length,
      });
    });
  });

async function until(page, what, test, seconds = 60) {
  const end = Date.now() + seconds * 1000;
  let seen;
  do {
    seen = await page.evaluate(look);
    if (test(seen)) return;
    await page.waitForTimeout(250);
  } while (Date.now() < end);
  throw new Error(`${what}. Last seen: ${JSON.stringify(seen)}`);
}

/** The still picture that stands in the river, once it has loaded: its address, or null when it is hidden. */
const still = () => {
  const image = document.querySelector('#model .still img');
  return image.checkVisibility() && image.complete && image.naturalWidth > 0 ? image.currentSrc : null;
};

/** What to change in a page before its scripts run, by check. */
const before = {
  'a dropped frame does not end the animation': () => {
    // the frame asked for when the river comes on the screen never comes
    const ask = window.requestAnimationFrame.bind(window);
    const Observer = window.IntersectionObserver;
    let river = false;
    window.IntersectionObserver = class extends Observer {
      constructor(callback, options) {
        super((entries, self) => {
          river = entries.at(-1).isIntersecting && entries[0].target.matches('#model .river');
          callback(entries, self);
          river = false;
        }, options);
      }
    };
    window.requestAnimationFrame = (callback) => {
      if (!river || window.dropped) return ask(callback);
      window.dropped = true;
      return 0;
    };
  },
  'a still picture stands in without WebGL': () => {
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return type === 'webgl2' ? null : context.call(this, type, ...rest);
    };
  },
};

/** An iPhone Duo open, one way and the other. */
const OPEN = [
  { width: 951, height: 585 },
  { width: 669, height: 867 },
];

const checks = {
  async 'it starts on an open folding phone'(page) {
    for (const size of OPEN) {
      await page.setViewportSize(size);
      await page.evaluate(() => document.querySelector('#model .river').scrollIntoView({ block: 'center', behavior: 'instant' }));
      await until(page, `The water is not drawn at ${size.width}`, ({ water, labels }) => water > 0.2 && labels[0]);
      const cut = await page.evaluate(() =>
        [...document.querySelectorAll('#model [data-stops] button')].filter((b) => b.getBoundingClientRect().right > innerWidth || b.scrollWidth > b.clientWidth).length,
      );
      if (cut) throw new Error(`${cut} of the six steps do not fit at ${size.width}`);
    }
  },

  async 'a dropped frame does not end the animation'(page) {
    await page.waitForFunction(() => window.dropped, null, { timeout: 30000 });
    await until(page, 'The animation never started', ({ water }) => water > 0.2, 30);
  },

  async 'a still picture stands in without WebGL'(page) {
    await page.waitForFunction(still, null, { timeout: 10000 });
    await page.evaluate(() => document.querySelectorAll('#model [data-stops] button')[4].click());
    await page.waitForFunction(`(${still})()?.endsWith('-4.webp')`, null, { timeout: 10000 });
  },

  async 'the attackers and the loop play to their last part'(page) {
    for (const part of ['#why-now', '#machine-speed']) {
      await page.evaluate((id) => document.querySelector(`${id} canvas`).scrollIntoView({ block: 'center', behavior: 'instant' }), part);
      await page.waitForFunction((id) => document.querySelector(`${id} .rush-b button:last-child`).getAttribute('aria-pressed') === 'true', part, {
        timeout: 60000,
      });
    }
  },

  async 'a thumb that scrolls past does not stop the story'(page) {
    await until(page, 'The water is not drawn', ({ water }) => water > 0.2);
    const grabbed = await page.evaluate(() => {
      const river = document.querySelector('#model .river');
      const box = river.getBoundingClientRect();
      const label = river.querySelector('.tags7 div:nth-child(2)').getBoundingClientRect();
      const point = { clientX: label.x + label.width / 2, clientY: label.y - 12, pointerId: 7, pointerType: 'touch', bubbles: true };
      if (point.clientY < box.top) return false;
      river.dispatchEvent(new PointerEvent('pointerdown', point));
      river.dispatchEvent(new PointerEvent('pointercancel', point));
      return true;
    });
    if (!grabbed) throw new Error('No threat to touch');
    await until(page, 'The story stopped at the first step', ({ at }) => at > 0);
  },

  async 'the water comes back with the graphics card'(page) {
    await until(page, 'The water is not drawn', ({ water }) => water > 0.2);
    await page.evaluate(async () => {
      const water = document.querySelector('#model .water');
      const card = water.getContext('webgl2').getExtension('WEBGL_lose_context');
      const lost = new Promise((resolve) => water.addEventListener('webglcontextlost', resolve, { once: true }));
      card.loseContext();
      await lost;
      setTimeout(() => card.restoreContext(), 100);
    });
    await page.waitForTimeout(500);
    await until(page, 'The water stayed blank', ({ water }) => water > 0.2, 20);
  },

  async 'the buttons move the scene with reduced motion'(page) {
    const ALERT = 8;
    const CLOUDTRAIL = 5;
    await until(page, 'The finished scene is not drawn', ({ labels }) => labels[ALERT]);
    await page.evaluate(() => document.querySelectorAll('#model [data-stops] button')[2].click());
    await until(page, 'The scene did not follow the button', ({ labels }) => labels[CLOUDTRAIL] && !labels[ALERT], 10);
  },

  async 'the query is mended and lowered into the MIR without a jump'(page) {
    const toStage = () => document.querySelector('#query .xr-stage').scrollIntoView({ block: 'center', behavior: 'instant' });
    await page.waitForSelector('#query [data-xr-ex] button');
    for (let i = 0; i < 4; i++) {
      await page.evaluate(toStage);
      await page.waitForTimeout(300);
    }
    // from the answer on, so the whole run is not waited for
    await page.evaluate(() => {
      [...document.querySelectorAll('#query .xr-steps button')].at(-2).click();
      document.querySelector('#query [data-xr-play]').click();
    });
    const seen = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const section = document.querySelector('#query');
          const layers = [...section.querySelectorAll('.pl')];
          const words = () => [...section.querySelectorAll('.pl.mir > .tk')].map((word) => Number(word.style.opacity));
          const heights = new Set();
          const start = performance.now();
          (function frame() {
            heights.add(section.offsetHeight);
            const step = section.querySelector('.xr-steps [aria-current] b').textContent;
            const landed = step.startsWith('MIR') && words().every((opacity) => opacity === 1);
            if (!landed && performance.now() - start < 45_000) return requestAnimationFrame(frame);
            resolve({ step, landed, heights: [...heights], kept: layers.every((layer) => layer.isConnected) });
          })();
        }),
    );
    if (!seen.landed || !seen.kept || seen.heights.length > 1) throw new Error(`It jumped or stopped: ${JSON.stringify(seen)}`);
  },
};

const site = process.argv[2] ? { address: process.argv[2], close() {} } : await serve();
const browser = await playwright[engine].launch(
  engine === 'chromium'
    ? { channel: process.env.CHANNEL, executablePath: process.env.CHROMIUM_PATH, args: ['--enable-unsafe-swiftshader'] }
    : {},
);
let failed = 0;
for (const [name, check] of Object.entries(checks)) {
  const context = await browser.newContext({
    ...playwright.devices['iPhone 14 Pro'],
    reducedMotion: name.includes('reduced motion') ? 'reduce' : 'no-preference',
  });
  const page = await context.newPage();
  if (before[name]) await page.addInitScript(before[name]);
  try {
    await page.goto(site.address, { waitUntil: 'load' });
    await page.waitForSelector('#model [data-stops] button');
    // the sections above fill in and push this one down, so ask again until it stays
    for (let i = 0; i < 4; i++) {
      await page.evaluate(() => document.querySelector('#model .river').scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForTimeout(300);
    }
    await check(page);
    console.log(`ok    ${name}`);
  } catch (error) {
    failed++;
    console.error(`FAIL  ${name}\n      ${error.message}`);
  }
  await context.close();
}
await browser.close();
site.close();
if (failed) process.exit(1);
console.log(`The home page's animations work on a phone (${engine})`);

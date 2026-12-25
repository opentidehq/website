#!/usr/bin/env node
/**
 * Plays the drawn figures of a blog post on screens with two and three pixels to a point, as phones
 * have. A figure that keeps the wrong scale between two pictures throws nothing, and looks right on
 * a screen with one pixel to a point, so this compares pixels: a figure is stopped while it plays,
 * the screen is turned and turned back, which draws it afresh, and both pictures must be the same.
 * It then scrolls away and back, and compares again.
 *
 *   node scripts/verify-blog-figures.mjs [address]
 *
 * BROWSER, CHANNEL and CHROMIUM_PATH are those of `verify-home-motion.mjs`.
 */
import * as playwright from 'playwright-core';
import { serve } from './lib/serve-out.mjs';

const POSTS = ['blog/inside-the-language-server/'];
const SCREENS = [
  { width: 390, height: 844, scale: 3 },
  { width: 669, height: 867, scale: 3 },
  { width: 951, height: 585, scale: 3 },
  { width: 1440, height: 1000, scale: 2 },
];
const engine = process.env.BROWSER ?? 'chromium';

/** A figure's canvases as coarse grids of colour, so that a hair's breadth doesn't count. */
const picture = (figure) =>
  [...figure.querySelectorAll('canvas')].map((canvas) => {
    const small = document.createElement('canvas');
    [small.width, small.height] = [96, 96];
    const g = small.getContext('2d', { willReadFrequently: true });
    g.drawImage(canvas, 0, 0, 96, 96);
    return { size: [canvas.width, canvas.height], cells: [...g.getImageData(0, 0, 96, 96).data] };
  });

/** The largest share of one canvas that is not the same in two pictures. */
function apart(one, other) {
  return Math.max(
    ...one.map(({ size, cells }, i) => {
      if (size.join() !== other[i].size.join()) return 1;
      const off = cells.filter((value, n) => Math.abs(value - other[i].cells[n]) > 24).length;
      return off / cells.length;
    }),
  );
}

const site = process.argv[2] ? { address: process.argv[2], close() {} } : await serve();
const browser = await playwright[engine].launch({ channel: process.env.CHANNEL, executablePath: process.env.CHROMIUM_PATH });
const faults = [];
let checked = 0;
try {
  for (const post of POSTS) {
    for (const { width, height, scale } of SCREENS) {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
      page.on('pageerror', (error) => faults.push(`${post} at ${width}: ${error.message}`));
      await page.goto(new URL(post, site.address).href, { waitUntil: 'load' });
      const figures = page.locator('figure:has(canvas):has(button[aria-label="Previous step"])');
      for (let i = 0; i < (await figures.count()); i++) {
        const figure = figures.nth(i);
        const place = () => figure.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await place();
        await page.waitForTimeout(2200);
        const pause = figure.getByRole('button', { name: 'Pause' });
        if (!(await pause.count())) throw new Error(`figure ${i + 1} of ${post} doesn't play by itself at ${width}`);
        await pause.click();
        await page.waitForTimeout(150);
        const drawn = await figure.evaluate(picture);
        const same = async (what) => {
          const off = apart(drawn, await figure.evaluate(picture));
          checked++;
          if (off > 0.004) faults.push(`${post} figure ${i + 1} at ${width}x${height}, ${scale}x: ${(off * 100).toFixed(1)}% of the picture changes ${what}`);
        };
        await page.setViewportSize({ width: height, height: width });
        await page.waitForTimeout(150);
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(250);
        await same('when the screen is turned and turned back');
        await page.evaluate(() => scrollTo(0, 0));
        await page.waitForTimeout(100);
        await place();
        await page.waitForTimeout(150);
        await same('after scrolling away and back');
      }
      await page.close();
    }
  }
} finally {
  await browser.close();
  site.close();
}
if (faults.length) {
  console.error(faults.join('\n'));
  process.exit(1);
}
console.log(`blog figures: ${checked} pictures the same after a turn and after scrolling (${engine})`);

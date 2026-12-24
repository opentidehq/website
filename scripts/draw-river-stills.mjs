#!/usr/bin/env node
/**
 * Draws the still pictures of "Start from the threat" (`public/home/river-*.webp`) from the
 * animation itself, one a stop, for a phone and for a wider screen. The home page shows them until
 * the water is drawn, and where it cannot be. Run it on a build after the scene changes:
 *
 *   npx serve out -l 4123 & node scripts/draw-river-stills.mjs http://localhost:4123/
 *
 * CHANNEL and CHROMIUM_PATH pick the browser, as in `verify-home-motion.mjs`.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const OUT = fileURLToPath(new URL('../public/home/', import.meta.url));
const SCREENS = { phone: { width: 440, height: 800, sharp: 2 }, wide: { width: 1100, height: 800, sharp: 1.5 } };

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CHANNEL,
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
});
for (const [name, { sharp, ...viewport }] of Object.entries(SCREENS)) {
  // with reduced motion each stop is drawn once, settled
  const context = await browser.newContext({ viewport, deviceScaleFactor: sharp, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(process.argv[2], { waitUntil: 'load' });
  await page.waitForSelector('#model [data-stops] button');
  const river = page.locator('#model .river');
  await river.scrollIntoViewIfNeeded();
  await page.waitForSelector('#model .river[data-live]');
  for (let stop = 0; stop < 6; stop++) {
    await page.locator('#model [data-stops] button').nth(stop).evaluate((button) => button.click());
    const png = await river.screenshot();
    const webp = await page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext('2d').drawImage(image, 0, 0);
      return canvas.toDataURL('image/webp', 0.4).split(',')[1];
    }, png.toString('base64'));
    await writeFile(`${OUT}river-${name}-${stop}.webp`, Buffer.from(webp, 'base64'));
  }
  await context.close();
}
await browser.close();

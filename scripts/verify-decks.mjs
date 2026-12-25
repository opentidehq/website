#!/usr/bin/env node
/**
 * Goes through every presentation of the built site as a reader does, step by step to the last page,
 * on a phone and on a desktop screen: nothing throws, every page draws something, the page fits the
 * viewer, a swipe, the keyboard, a link to a page and the whole screen work, and a turn is animated.
 *
 *   node scripts/verify-decks.mjs [address]
 *
 * BROWSER, CHANNEL and CHROMIUM_PATH are those of `verify-home-motion.mjs`. PICTURES is a folder for
 * a picture of every tenth page, to look at.
 */
import { readFile } from 'node:fs/promises';
import * as playwright from 'playwright-core';
import { serve } from './lib/serve-out.mjs';

const engine = process.env.BROWSER ?? 'chromium';
const { decks } = JSON.parse(await readFile(new URL('../lib/generated/decks.json', import.meta.url), 'utf8'));
const SCREENS = {
  phone: { ...playwright.devices['iPhone 14 Pro'], deviceScaleFactor: 1 },
  desktop: { viewport: { width: 1440, height: 900 } },
};

const site = process.argv[2] ? { address: process.argv[2], close() {} } : await serve();
const browser = await playwright[engine].launch({ channel: process.env.CHANNEL, executablePath: process.env.CHROMIUM_PATH });
const faults = [];
let turns = 0;

/** What the viewer shows now: where it is, and whether the page is drawn and inside its box. */
const look = (page) =>
  page.evaluate(() => {
    const host = document.querySelector('.pr-deck');
    const canvas = host.shadowRoot.querySelector('.canvas');
    const [box, drawn] = [host.getBoundingClientRect(), canvas.getBoundingClientRect()];
    return {
      at: Number(document.querySelector('.pr-seek').value),
      step: document.querySelectorAll('.pr-steps [data-on]').length,
      last: document.querySelector('.pr-turn [aria-label="Next"]').disabled,
      words: canvas.innerText.trim().length,
      fits: drawn.width > 100 && drawn.left >= box.left - 1 && drawn.right <= box.right + 1 && drawn.top >= box.top - 1 && drawn.bottom <= box.bottom + 1,
      wide: document.documentElement.scrollWidth > innerWidth,
    };
  });

/** A picture is for people: a machine too slow to take one has not found a fault. */
const picture = (page, name) =>
  page.screenshot({ path: `${process.env.PICTURES}/${engine}-${name}.png` }).catch((error) => console.warn(`No picture of ${name}: ${error.message.split('\n')[0]}`));

async function read(name, screen, { slug, pages }) {
  // Read through without motion, which a machine with no graphics card takes minutes to draw.
  const context = await browser.newContext({ ...screen, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const fault = (text) => faults.push(`${slug}, ${name}: ${text}`);
  page.on('pageerror', (error) => fault(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && message.text().includes('presentation')) fault(message.text());
  });
  const ready = () => page.waitForSelector('.pr-stage[data-ready]', { timeout: 20_000 });
  const reaches = (number) =>
    page.waitForFunction((to) => Number(document.querySelector('.pr-seek').value) === to, number, { timeout: 15_000 });
  try {
    await page.goto(new URL(`presentations/${slug}/`, site.address).href, { waitUntil: 'load' });
    await ready();
    const next = page.locator('.pr-turn [aria-label="Next"]');
    let now = await look(page);
    const seen = new Set();
    for (let guard = 0; guard < 1000; guard++) {
      if (!seen.has(now.at)) {
        seen.add(now.at);
        if (!now.words) fault(`page ${now.at} is empty`);
        if (!now.fits) fault(`page ${now.at} is not inside the viewer`);
        if (now.wide) fault(`page ${now.at} makes the site scroll sideways`);
        if (process.env.PICTURES && now.at % 10 === 1) {
          await page.waitForTimeout(500);
          await picture(page, `${name}-${slug}-${now.at}`);
        }
      }
      if (now.last) break;
      const before = `${now.at}.${now.step}`;
      // Clicked from inside the page, which doesn't wait for the turn before it to end.
      await next.evaluate((button) => button.click());
      turns++;
      await page.waitForFunction(
        (from) => `${document.querySelector('.pr-seek').value}.${document.querySelectorAll('.pr-steps [data-on]').length}` !== from,
        before,
        { timeout: 15_000 },
      );
      now = await look(page);
    }
    if (seen.size !== pages.length) fault(`${seen.size} of ${pages.length} pages were reached`);

    // A link to a page, then the ways to turn it.
    await page.goto('about:blank');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(new URL(`presentations/${slug}/#3`, site.address).href, { waitUntil: 'load' });
    await ready();
    await reaches(3);
    // Every turn from here: pages may have steps, so go back, where the page before shows whole.
    await page.evaluate(() => {
      window.moved = 0;
      const root = document.querySelector('.pr-deck').shadowRoot;
      const watch = () => {
        window.moved = Math.max(window.moved, root.getAnimations?.().length ?? document.getAnimations().length);
        requestAnimationFrame(watch);
      };
      watch();
    });
    if (screen.hasTouch) {
      await page.evaluate(() => {
        const deck = document.querySelector('.pr-deck');
        const { left, top, width, height } = deck.getBoundingClientRect();
        const send = (type, x) => {
          const event = new Event(type, { bubbles: true, cancelable: true });
          const touches = [{ clientX: left + x * width, clientY: top + height / 2 }];
          Object.assign(event, { touches: type === 'touchend' ? [] : touches, changedTouches: touches });
          deck.dispatchEvent(event);
        };
        for (let i = 0; i < 30 && document.querySelector('.pr-seek').value === '3'; i++) {
          send('touchstart', 0.2);
          send('touchend', 0.8);
        }
      });
    } else {
      for (let i = 0; i < 30 && (await look(page)).at === 3; i++) {
        await page.keyboard.press('ArrowLeft');
        await page.waitForTimeout(60);
      }
    }
    await reaches(2);
    await page.waitForTimeout(700);
    if (!(await page.evaluate(() => window.moved))) fault('turning a page is not animated');
    await page.getByRole('button', { name: 'Full screen' }).click();
    await page.waitForTimeout(500);
    const full = await page.evaluate(() => {
      const { width, height } = document.querySelector('.pr-view').getBoundingClientRect();
      return width >= innerWidth - 1 && height >= innerHeight - 1;
    });
    if (!full || !(await look(page)).fits) fault('full screen does not fill the screen');
    if (process.env.PICTURES) await picture(page, `${name}-${slug}-full`);
    // The buttons go away while nothing moves, and come back with the pointer or a finger.
    if (screen.hasTouch) await page.touchscreen.tap(20, 20);
    else await page.mouse.move(300, 300);
    await page.getByRole('button', { name: 'Leave full screen' }).click({ timeout: 15_000 });
    await page.waitForFunction(() => !document.querySelector('.pr-view[data-full]'), undefined, { timeout: 15_000 });
  } catch (error) {
    fault(error.message);
  }
  await context.close();
}

try {
  // One at a time: a busy machine drops the frames that the turns are watched in.
  for (const [name, screen] of Object.entries(SCREENS)) for (const deck of decks) await read(name, screen, deck);
} finally {
  await browser.close();
  site.close();
}
if (faults.length) {
  console.error(faults.join('\n'));
  process.exit(1);
}
console.log(`presentations: ${decks.length} decks read to the end on ${Object.keys(SCREENS).length} screens, ${turns} turns (${engine})`);

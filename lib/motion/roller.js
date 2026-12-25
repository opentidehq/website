import { away, rest, settle } from './roller-physics';
import { scope } from './scope';

const HOLD = 1500; // how long a name stays at the front
const BACK = 3200; // how long the drum waits after the reader last touched it
const STEP = 11; // the pull of the spring for one step: a crisp turn, no bounce
const FLICK = 7; // and after a flick, which travels further

/**
 * The drum of repositories. It rolls one name at a time from the top down. A finger, a mouse or its wheel takes it
 * over, it comes to rest on a name, and it goes on by itself once it is left alone.
 */
export function mountRoller(root) {
  const { signal, watch, onFrame, after, stop } = scope();
  const drum = root.querySelector('[data-drum]');
  const names = [...drum.children];
  const says = [...root.querySelectorAll('[data-say]')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const count = names.length;

  let position = 0;
  let velocity = 0;
  let target = 0;
  let pull = STEP;
  let front = 0;
  let rolling = false;
  let last = 0;
  let seen = false;
  let drag = null;
  let timer = 0;

  const listen = (element, type, callback, options) => element.addEventListener(type, callback, { signal, ...options });

  function draw() {
    names.forEach((name, at) => name.style.setProperty('--d', away(at, position, count).toFixed(4)));
    const now = ((Math.round(position) % count) + count) % count;
    if (now === front) return;
    says[front].removeAttribute('data-on');
    says[now].setAttribute('data-on', '');
    front = now;
  }

  function frame(time) {
    // A tab that was away owes a long frame: the drum goes on from where it was instead of jumping.
    const seconds = Math.min(0.05, (time - last) / 1000);
    last = time;
    if (!drag) [position, velocity] = settle(position, velocity, target, pull, seconds);
    if (!drag && Math.abs(target - position) < 0.0015 && Math.abs(velocity) < 0.02) {
      // Whole turns are taken off, so the numbers stay small on a page that is left open.
      position = target = ((target % count) + count) % count;
      velocity = 0;
      rolling = false;
    }
    draw();
    if (rolling) onFrame(frame);
  }

  function roll() {
    if (rolling) return;
    rolling = true;
    last = performance.now();
    onFrame(frame);
  }

  function go(to, how = STEP) {
    target = to;
    pull = how;
    if (calm.matches) {
      position = to;
      velocity = 0;
    }
    roll();
  }

  /** The next step, `delay` from now. Anything the reader does pushes it back. */
  function wait(delay) {
    clearTimeout(timer);
    if (!seen || drag || calm.matches || drum.querySelector(':focus-visible')) return;
    timer = after(() => {
      go(Math.round(target) + 1);
      wait(HOLD);
    }, delay);
  }

  /** The height of one step of the drum, in pixels: what a finger moves to bring the next name to the front. */
  const step = () => names[0].offsetHeight;

  let dragged = false;
  listen(drum, 'pointerdown', (event) => {
    if (event.button || !event.isPrimary) return;
    dragged = false;
    drag = { id: event.pointerId, y: event.clientY, from: position, trail: [[event.timeStamp, position]] };
    velocity = 0;
    wait(BACK);
  });
  listen(window, 'pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const moved = event.clientY - drag.y;
    if (!dragged && Math.abs(moved) < 5) return;
    if (!dragged) {
      dragged = true;
      drum.setPointerCapture(event.pointerId);
      drum.setAttribute('data-held', '');
    }
    position = drag.from + moved / step();
    drag.trail.push([event.timeStamp, position]);
    while (drag.trail.length > 2 && event.timeStamp - drag.trail[0][0] > 90) drag.trail.shift();
    roll();
  });
  function release(event) {
    if (drag?.id !== event.pointerId) return;
    const [then, was] = drag.trail[0];
    const held = event.timeStamp - drag.trail.at(-1)[0] > 90;
    const seconds = Math.max(0.008, (event.timeStamp - then) / 1000);
    velocity = held || !dragged ? 0 : (position - was) / seconds;
    drag = null;
    drum.removeAttribute('data-held');
    go(rest(position, velocity), dragged ? FLICK : STEP);
    wait(BACK);
  }
  listen(window, 'pointerup', release);
  listen(window, 'pointercancel', release);

  // The name at the front is a link. Any other comes to the front first, as on a phone.
  listen(drum, 'click', (event) => {
    const at = names.indexOf(event.target.closest('li'));
    if (at < 0) return;
    const off = away(at, Math.round(position), count);
    // `detail` is 0 when a key pressed the link: focus has already brought it to the front.
    const plain = event.detail && !event.ctrlKey && !event.metaKey && !event.shiftKey;
    if (dragged || (off && plain)) event.preventDefault();
    if (!dragged && off && plain) go(Math.round(position) + off, FLICK);
    dragged = false;
    wait(BACK);
  });

  /*
   * The wheel. The page's own scroll is never taken: the drum only follows a wheel once the pointer has moved on it,
   * so a page that brings the drum under a still pointer scrolls on, and after one whole turn the wheel is the page's
   * again.
   */
  let ours = false;
  let spun = 0;
  let sum = 0;
  let quiet = 0;
  listen(drum, 'pointermove', (event) => {
    if (event.pointerType === 'touch' || !(event.movementX || event.movementY)) return;
    // The first movement counts once the page has come to rest.
    if (performance.now() - quiet > 160) {
      ours = true;
      spun = 0;
    }
    if (!drag) wait(BACK);
  });
  listen(drum, 'pointerleave', () => {
    ours = false;
    wait(HOLD);
  });
  listen(
    window,
    'wheel',
    () => {
      if (!ours) quiet = performance.now();
    },
    { passive: true },
  );
  listen(
    drum,
    'wheel',
    (event) => {
      if (!ours || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      if (Math.abs(spun) >= count) {
        ours = false;
        return;
      }
      event.preventDefault();
      const pixels = event.deltaY * (event.deltaMode === 1 ? 30 : event.deltaMode === 2 ? 300 : 1);
      if (sum * pixels < 0) sum = 0;
      sum += pixels;
      // A notch of a wheel is one name; a trackpad's many small moves add up to one.
      const turn = Math.abs(pixels) >= 50 ? Math.sign(pixels) : Math.trunc(sum / 40);
      if (turn) {
        sum = 0;
        spun += turn;
        // Scrolling down brings up what is below, as a page does.
        go(Math.round(target) - turn);
      }
      wait(BACK);
    },
    { passive: false },
  );

  // By key, each name is a link to tab to, and the arrows roll.
  listen(drum, 'focusin', (event) => {
    if (!event.target.matches(':focus-visible')) return;
    const off = away(names.indexOf(event.target.closest('li')), Math.round(target), count);
    go(Math.round(target) + off);
    clearTimeout(timer);
  });
  listen(drum, 'focusout', () => wait(BACK));
  listen(drum, 'keydown', (event) => {
    const turn = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (!turn) return;
    event.preventDefault();
    const at = names.indexOf(event.target.closest('li'));
    names[(at + turn + count) % count].firstElementChild.focus({ preventScroll: true });
  });

  listen(calm, 'change', () => wait(HOLD));
  listen(document, 'visibilitychange', () => (document.hidden ? clearTimeout(timer) : wait(HOLD)));
  watch(
    IntersectionObserver,
    (entries) => {
      seen = entries.at(-1).isIntersecting;
      wait(HOLD);
    },
    { threshold: 0.5 },
  ).observe(drum);

  return stop;
}

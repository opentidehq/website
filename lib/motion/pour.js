import { scope } from './scope';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A page arrives as an agent gets it: the text comes word by word, quicker and quicker, behind a
 * cursor. Any key, click or scroll brings the rest at once. `progress` is told the share that has come.
 */
export function pour(pre, progress, wide = innerWidth >= 700) {
  if (reduced() || document.hidden) {
    progress(1);
    return () => {};
  }
  const { signal, stop } = scope();
  const most = Math.min(5200, wide ? 3600 : 1500);
  const words = [];
  const later = [];
  const texts = [];
  const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) texts.push(walker.currentNode);

  let length = 0;
  for (const text of texts) {
    if (length > most) {
      const rest = document.createElement('span');
      rest.className = 'later';
      text.replaceWith(rest);
      rest.append(text);
      later.push(rest);
      continue;
    }
    length += text.data.length;
    const pieces = document.createDocumentFragment();
    for (const piece of text.data.match(/\s*[^\s]{1,7}|\s+/g) ?? []) {
      const word = document.createElement('span');
      word.className = 'tkn';
      word.textContent = piece;
      pieces.append(word);
      words.push(word);
    }
    text.replaceWith(pieces);
  }

  const cursor = document.createElement('i');
  cursor.className = 'cursor';
  pre.append(cursor);
  pre.setAttribute('data-flow', '');

  let at = 0;
  let start = 0;
  function end() {
    if (signal.aborted) return;
    stop();
    for (const span of [...words, ...later]) span.classList.add('in');
    cursor.remove();
    pre.removeAttribute('data-flow');
    progress(1);
  }
  function frame(now) {
    if (signal.aborted) return;
    start ||= now;
    const seconds = (now - start) / 1000;
    const until = Math.min(words.length, Math.floor(seconds * 70 + seconds * seconds * 150));
    for (; at < until; at += 1) words[at].classList.add('in');
    const line = words[Math.max(0, at - 1)]?.getClientRects();
    if (line?.length) {
      const last = line[line.length - 1];
      const box = pre.getBoundingClientRect();
      cursor.style.transform = `translate(${last.right - box.left + 2}px, ${last.top - box.top}px)`;
      cursor.style.height = `${last.height}px`;
    }
    progress(at / Math.max(1, words.length));
    if (at >= words.length) end();
    else requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  setTimeout(() => {
    for (const event of ['wheel', 'keydown', 'pointerdown', 'touchmove'])
      addEventListener(event, end, { capture: true, passive: true, signal });
  }, 250);
  return end;
}

/** And back: what is on the screen is taken out from its end. */
export function drain(pre) {
  if (reduced()) return Promise.resolve();
  const words = [...pre.querySelectorAll('.tkn')].filter((word) => {
    const { bottom, top } = word.getBoundingClientRect();
    return bottom > 0 && top < innerHeight;
  });
  for (const rest of pre.querySelectorAll('.later')) rest.classList.remove('in');
  return new Promise((done) => {
    const start = performance.now();
    let left = words.length;
    requestAnimationFrame(function frame(now) {
      const share = Math.min(1, Math.max(0, (now - start) / 320));
      for (const keep = Math.floor(words.length * (1 - share * share)); left > keep; left -= 1) words[left - 1].classList.remove('in');
      if (share < 1) requestAnimationFrame(frame);
      else done();
    });
  });
}

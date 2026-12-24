import { scope } from './scope';

const FALL = 1300;
const NEXT = 1500;

/**
 * Four events, one after the other, fall through every query at once. An event the query keeps passes the layer and
 * lights its name below; one it drops ends at the layer. It plays once when seen, and again when asked. Without the
 * script, or with reduced motion, the section stands as it ends.
 */
export function mountMir(root) {
  const { signal, watch, after, stop } = scope();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const grid = root.querySelector('.mir-g');
  const button = root.querySelector('[data-mir-play]');
  const queries = Array.from(root.querySelectorAll('[data-mir-q]'), (query) => ({
    query,
    dot: query.querySelector('.mir-d'),
    events: Array.from(query.querySelectorAll('.mir-e li')),
  }));
  let turn = 0;
  let falls = [];

  function fall({ query, dot, events }, at) {
    const box = query.getBoundingClientRect();
    const from = query.querySelector('.mir-c').getBoundingClientRect().bottom - box.top;
    const layer = query.querySelector('.mir-m').getBoundingClientRect();
    const event = events[at];
    const to = event.getBoundingClientRect();
    const kept = event.hasAttribute('data-kept');
    const middle = box.width / 2;
    const place = (x, y) => `translate(${x}px, ${y}px)`;
    const start = place(middle, from);
    const enter = place(middle, layer.top - box.top);
    falls.push(
      dot.animate(
        kept
          ? [
              { transform: start, opacity: 1 },
              { transform: enter, opacity: 1, offset: 0.25 },
              { transform: place(middle, layer.bottom - box.top), opacity: 1, offset: 0.7 },
              { transform: place(to.left - box.left + to.width / 2, to.top - box.top), opacity: 1 },
            ]
          : [
              { transform: start, opacity: 1 },
              { transform: enter, opacity: 1, offset: 0.25 },
              { transform: place(middle, layer.top - box.top + layer.height * 0.6), opacity: 0, offset: 0.7 },
              { transform: place(middle, layer.top - box.top + layer.height * 0.6), opacity: 0 },
            ],
        { duration: FALL, easing: 'linear' },
      ),
    );
    after(() => event.removeAttribute('data-wait'), FALL * (kept ? 1 : 0.7));
  }

  function play() {
    if (calm.matches) return;
    const mine = ++turn;
    falls.forEach((one) => one.cancel());
    falls = [];
    button.disabled = true;
    queries.forEach(({ events }) => events.forEach((event) => event.setAttribute('data-wait', '')));
    (function next(at) {
      if (mine !== turn) return;
      if (at === queries[0].events.length) {
        button.disabled = false;
        return;
      }
      queries.forEach((query) => fall(query, at));
      after(() => next(at + 1), NEXT);
    })(0);
  }

  button.hidden = calm.matches;
  button.addEventListener('click', play, { signal });
  const seen = watch(
    IntersectionObserver,
    ([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      play();
    },
    { threshold: 0.35 },
  );
  seen.observe(grid);
  signal.addEventListener('abort', () => falls.forEach((one) => one.cancel()));
  return stop;
}

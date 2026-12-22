/**
 * What one animation holds on to, so a page can let go of it when the reader moves on:
 * listeners take `signal`, observers are made with `watch`, frames and timers are asked for with
 * `onFrame` and `after`, and `stop` ends them all.
 */
export function scope() {
  const controller = new AbortController();
  const { signal } = controller;
  return {
    signal,
    /** `new Observer(callback, options)`, disconnected when the scope stops. */
    watch(Observer, callback, options) {
      const observer = new Observer((entries) => {
        if (!signal.aborted) callback(entries);
      }, options);
      signal.addEventListener('abort', () => observer.disconnect());
      return observer;
    },
    onFrame: (callback) =>
      requestAnimationFrame((time) => {
        if (!signal.aborted) callback(time);
      }),
    after: (callback, delay) =>
      setTimeout(() => {
        if (!signal.aborted) callback();
      }, delay),
    stop: () => controller.abort(),
  };
}

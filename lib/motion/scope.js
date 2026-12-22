/**
 * What one animation holds on to, so a page can let go of it when the reader moves on:
 * listeners take `signal`, observers are made with `watch`, and `stop` ends them all.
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
    stop: () => controller.abort(),
  };
}

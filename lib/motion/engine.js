/**
 * opentide's language server, in a worker of this page. It is one server for every editor and
 * outlives the page that started it, so coming back to the home page finds it running.
 */
let worker = null;
let sequence = 0;
const waiting = new Map();
const listeners = new Set();

export const engine = {
  /** `s` is idle, loading (with `p`, how far along), ready (with `v`, its version) or failed. */
  state: { s: 'idle' },

  /** Calls `listener` with every change of state until `signal` aborts. Returns the listener. */
  on(signal, listener) {
    listeners.add(listener);
    signal.addEventListener('abort', () => listeners.delete(listener));
    return listener;
  },

  /** Downloads and starts the server, once. */
  boot() {
    if (worker) return;
    become({ s: 'loading', p: 0 });
    try {
      worker = new Worker(new URL('./engine.worker.js', import.meta.url), { type: 'module' });
    } catch {
      become({ s: 'failed' });
      return;
    }
    worker.onmessage = ({ data }) => {
      if (data.id) {
        const [resolve, reject] = waiting.get(data.id);
        waiting.delete(data.id);
        if (data.err) reject(new Error(data.err));
        else resolve(data.res);
      } else if (data.ready) become({ s: 'ready', v: data.ready, ms: data.ms });
      else if (data.failed) become({ s: 'failed', why: data.failed });
      else if (data.progress) become({ s: 'loading', p: data.progress });
    };
    worker.onerror = ({ message }) => become({ s: 'failed', why: message });
    worker.postMessage({ start: new URL('/engine/', location.href).href });
  },

  /** One of the worker's operations: open, complete, hover, fix, call, rename, format, links or paint. */
  ask(op, message) {
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      waiting.set(id, [resolve, reject]);
      worker.postMessage({ ...message, id, op });
    });
  },
};

function become(state) {
  engine.state = state;
  listeners.forEach((listener) => listener(state));
}

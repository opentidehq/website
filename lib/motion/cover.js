import { scope } from './scope';
import { mountStrokes } from './strokes';

/* Covers for the blog. Each is drawn from the idea of its post, in the same short strokes as the sea.
   "line": strokes lean every way until they cross a line, and leave it in order. The pointer moves the line.
   "pack": files lie scattered, and gather into one block. The pointer pulls them together or apart. */

function noise(x, y, t) {
  return Math.sin(x * 0.013 + t * 0.5) + Math.sin(y * 0.021 - t * 0.4 + x * 0.006) + Math.sin((x + y) * 0.009 + t * 0.3);
}
function h(n) {
  n = Math.sin(n * 127.1) * 43758.5453;
  return n - Math.floor(n);
}
function smooth(x) {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
}
export function mountCover(cv, kind) {
  const { signal, watch, stop } = scope();
  const calm = matchMedia('(prefers-reduced-motion:reduce)');

  /* the ends of the line cover's strokes, loose and in order, filled again on every frame */
  var groups = [[], []];
  var g = cv.getContext('2d'),
    /* the field of strokes, more than a thousand of them, is for the graphics card */
    field = kind === 'line' ? mountStrokes(cv, 'strokes', signal, draw) : null,
    W = 0,
    H = 0,
    T = 3,
    k = 0.62,
    aim = 0.62,
    own = false,
    seen = false,
    on = false,
    last = 0;
  function size() {
    var r = cv.getBoundingClientRect(),
      d = Math.min(devicePixelRatio || 1, 2);
    if (!r.width) return;
    W = r.width;
    H = r.height;
    cv.width = Math.round(W * d);
    cv.height = Math.round(H * d);
    g.setTransform(d, 0, 0, d, 0, 0);
    if (field) field.size(W, H, d);
    draw();
  }
  function line() {
    var step = Math.max(12, Math.min(17, W / 62)),
      at = k * W,
      len = step * 0.72,
      used = [0, 0];
    for (var j = 0, y = step * 0.7; y < H; y += step, j++)
      for (var i = 0, x = step * 0.5; x < W + step; x += step, i++) {
        var past = smooth((x - at) / (step * 1.6) + 0.5),
          n = i * 57 + j * 131,
          drift = 1 - past,
          px = x + (h(n) - 0.5) * step * 1.5 * drift,
          py = y + (h(n + 7) - 0.5) * step * 1.5 * drift + noise(x, y, T) * 2.4 * drift,
          a = (noise(px, py, T) * 1.5 + (h(n + 3) - 0.5) * 1.6) * drift,
          l = len * (past > 0.5 ? 1 : 0.6 + 0.5 * h(n + 5));
        var side = past > 0.5 ? 1 : 0,
          to = groups[side];
        to[used[side]++] = px - (Math.cos(a) * l) / 2;
        to[used[side]++] = py - (Math.sin(a) * l) / 2;
        to[used[side]++] = px + (Math.cos(a) * l) / 2;
        to[used[side]++] = py + (Math.sin(a) * l) / 2;
      }
    groups[0].length = used[0];
    groups[1].length = used[1];
    field.begin();
    field.group(groups[0], '#7f92e6', 1, 1.4);
    field.group(groups[1], '#ffffff', 1, 1.4);
    // it starts and ends outside the picture, so its round ends are not seen
    field.group([at, -4, at, H + 4], '#ffcc00', 1, 3);
  }
  function pack() {
    var n = 18,
      s = Math.min(H * 0.62, W * 0.34) / n,
      X = W * 0.72 - (s * n) / 2,
      Y = H / 2 - (s * n) / 2,
      q = smooth(k),
      A = [],
      B = [];
    for (var i = 0; i < n * n; i++) {
      var c = i % n,
        r = (i / n) | 0,
        late = h(i + 9) * 0.55,
        u = smooth((q - late) / 0.45),
        x0 = W * (0.03 + 0.94 * h(i)),
        y0 = H * (0.05 + 0.9 * h(i + 400)) + noise(x0, i, T) * 5,
        a = (h(i + 800) - 0.5) * 5 + T * (h(i + 77) - 0.5) * 0.5,
        x = x0 + (X + (c + 0.5) * s - x0) * u,
        y = y0 + (Y + (r + 0.5) * s - y0) * u;
      (u > 0.98 ? A : B).push([x, y, a * (1 - u)]);
    }
    /* all the squares of a kind are one shape */
    function put(L) {
      g.beginPath();
      L.forEach(function (p) {
        var c = Math.cos(p[2]) * s * 0.36,
          d = Math.sin(p[2]) * s * 0.36;
        g.moveTo(p[0] - c + d, p[1] - d - c);
        g.lineTo(p[0] + c + d, p[1] + d - c);
        g.lineTo(p[0] + c - d, p[1] + d + c);
        g.lineTo(p[0] - c - d, p[1] - d + c);
        g.closePath();
      });
    }
    g.strokeStyle = '#aebcff';
    g.lineWidth = 1.3;
    put(B);
    g.stroke();
    g.fillStyle = '#ffcc00';
    put(A);
    g.fill();
  }
  function draw() {
    if (!W) return;
    g.clearRect(0, 0, W, H);
    (kind === 'line' ? line : pack)();
  }
  function frame(t) {
    if (!seen || document.hidden) {
      on = false;
      last = 0;
      return;
    }
    requestAnimationFrame(frame);
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
    last = t;
    T += dt;
    if (!own) aim = kind === 'line' ? 0.62 + 0.1 * Math.sin(T * 0.35) : 0.56 + 0.3 * Math.sin(T * 0.4 - 1.1);
    k += (aim - k) * (1 - Math.exp(-dt * 4));
    draw();
  }
  function wake() {
    if (calm.matches) {
      k = kind === 'line' ? 0.62 : 0.9;
      draw();
      return;
    }
    if (seen && !on) {
      on = true;
      requestAnimationFrame(frame);
    }
  }
  var hot = cv.closest('.bl-row,.bl-head');
  hot.addEventListener(
    'pointermove',
    function (e) {
      if (e.pointerType === 'touch') return;
      var r = cv.getBoundingClientRect();
      own = true;
      aim = Math.max(0.04, Math.min(0.97, (e.clientX - r.left) / r.width));
    },
    { signal },
  );
  hot.addEventListener(
    'pointerleave',
    function () {
      own = false;
    },
    { signal },
  );
  watch(ResizeObserver, size).observe(cv);
  watch(IntersectionObserver, function (e) {
    seen = e.at(-1).isIntersecting;
    wake();
  }).observe(cv);
  document.addEventListener('visibilitychange', wake, { signal });

  signal.addEventListener('abort', function () {
    seen = false;
  });
  return stop;
}

/* The water of the home page's drawings is made of grains. A grain is a round dot that keeps its size: water
   that speeds up has more of them, never longer ones.

   There are thousands in every frame, so the graphics card draws them, in one call. A canvas's own `fillRect`
   for each is what made Safari slow: there every call is a message to another process, and ten thousand of
   them do not fit in a frame. Where there is no WebGL, or the phone has taken it away, the same water is
   drawn on the plain canvas. */

const DOT = `#version 300 es
precision highp float; layout(location=0) in vec3 p; layout(location=1) in vec4 ink; uniform vec2 size; uniform float dpr; out vec4 c; out vec2 e; out float r;
void main(){ vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; r=p.z*dpr*.52; e=k*(r+1.); vec2 o=p.xy+e/dpr; c=ink; gl_Position=vec4(o.x/size.x*2.-1.,1.-o.y/size.y*2.,0.,1.); }`;
const ROUND = `#version 300 es
precision highp float; in vec4 c; in vec2 e; in float r; out vec4 o; void main(){ float a=c.a*clamp(r-length(e)+.5,0.,1.)*min(1.,r*2.); o=vec4(c.rgb*a,a); }`;
const BAND = `#version 300 es
precision highp float; layout(location=0) in vec3 p; uniform vec2 size; out float a;
void main(){ a=p.z; gl_Position=vec4(p.x/size.x*2.-1.,1.-p.y/size.y*2.,0.,1.); }`;
const FLAT = `#version 300 es
precision highp float; in float a; uniform vec3 ink; out vec4 o; void main(){ o=vec4(ink*a,a); }`;

const parts = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** What the card needs for one canvas; null without WebGL 2. */
function card(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return null;
  const program = (vertex, fragment) => {
    const made = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    }
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) return null;
    const at = (name) => gl.getUniformLocation(made, name);
    return { made, size: at('size'), dpr: at('dpr'), ink: at('ink') };
  };
  const dot = program(DOT, ROUND);
  const band = program(BAND, FLAT);
  if (!dot || !band) return null;

  const dots = gl.createBuffer();
  const dotted = gl.createVertexArray();
  gl.bindVertexArray(dotted);
  gl.bindBuffer(gl.ARRAY_BUFFER, dots);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
  gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 16, 12);
  for (const at of [0, 1]) {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribDivisor(at, 1);
  }
  const edges = gl.createBuffer();
  const edged = gl.createVertexArray();
  gl.bindVertexArray(edged);
  gl.bindBuffer(gl.ARRAY_BUFFER, edges);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    clear() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    dots(data, count, w, h, dpr) {
      gl.useProgram(dot.made);
      gl.uniform2f(dot.size, w, h);
      gl.uniform1f(dot.dpr, dpr);
      gl.bindVertexArray(dotted);
      gl.bindBuffer(gl.ARRAY_BUFFER, dots);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * 4), gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    },
    /** A strip between two lines, each a row of x, y and how solid it is there. */
    band(data, ink, w, h) {
      gl.useProgram(band.made);
      gl.uniform2f(band.size, w, h);
      gl.uniform3f(band.ink, ...parts(ink).map((v) => v / 255));
      gl.bindVertexArray(edged);
      gl.bindBuffer(gl.ARRAY_BUFFER, edges);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, data.length / 3);
    },
  };
}

/**
 * The water under a drawing: a canvas of its own right behind `front`, which keeps the words and has the
 * same place and size. `changed` is called when the card is lost or comes back, to draw again.
 */
export function mountWater(front, signal, changed) {
  const back = document.createElement('canvas');
  back.className = 'grains';
  back.setAttribute('aria-hidden', 'true');
  front.before(back);
  const g = front.getContext('2d');
  let gpu = card(back);
  let W = 0;
  let H = 0;
  let dpr = 1;
  let data = new Float32Array(4 * 4096);
  let inks = new Uint32Array(data.buffer);
  let count = 0;
  let ink = '';
  const packed = new Map();

  back.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      gpu = null;
      changed();
    },
    { signal },
  );
  back.addEventListener(
    'webglcontextrestored',
    () => {
      gpu = card(back);
      changed();
    },
    { signal },
  );
  signal.addEventListener('abort', () => {
    back.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    back.remove();
  });

  function pack(colour) {
    if (!packed.has(colour)) packed.set(colour, new Uint32Array(new Uint8Array([...parts(colour), 255]).buffer)[0]);
    return packed.get(colour);
  }

  return {
    /** Whether the water has a canvas of its own; without one it is drawn on `front`, under the words. */
    get apart() {
      return !!gpu;
    },
    size(w, h, k) {
      [W, H, dpr] = [w, h, k];
      back.width = Math.round(w * k);
      back.height = Math.round(h * k);
    },
    begin() {
      gpu?.clear();
      count = 0;
      ink = '';
    },
    /** Fills between two lines, given as heights at every `step` pixels across. `soft` smooths the upper line, the lower one, or both. */
    band(upper, lower, step, colour, soft) {
      if (!gpu) {
        g.fillStyle = colour;
        g.beginPath();
        upper.forEach((y, i) => g.lineTo(i * step, y));
        for (let i = lower.length - 1; i >= 0; i--) g.lineTo(i * step, lower[i]);
        g.fill();
        return;
      }
      const edge = 0.5 / dpr;
      const strip = (from, a, to, b) => {
        const points = new Float32Array(upper.length * 6);
        for (let i = 0; i < upper.length; i++) points.set([i * step, from(i), a, i * step, to(i), b], i * 6);
        gpu.band(points, colour, W, H);
      };
      const top = soft.upper ? edge : 0;
      const bottom = soft.lower ? edge : 0;
      if (top) strip((i) => upper[i] - edge, 0, (i) => upper[i] + edge, 1);
      strip((i) => upper[i] + top, 1, (i) => lower[i] - bottom, 1);
      if (bottom) strip((i) => lower[i] - edge, 1, (i) => lower[i] + edge, 0);
    },
    grain(x, y, across, colour) {
      if (!gpu) {
        if (colour !== ink) g.fillStyle = ink = colour;
        // at a few pixels two crossed bars are a round dot, and far cheaper than an arc
        const bar = across * 0.62;
        g.fillRect(x - bar / 2, y - across / 2, bar, across);
        g.fillRect(x - across / 2, y - bar / 2, across, bar);
        return;
      }
      if ((count + 1) * 4 > data.length) {
        const more = new Float32Array(data.length * 2);
        more.set(data);
        data = more;
        inks = new Uint32Array(data.buffer);
      }
      const at = count++ * 4;
      data[at] = x;
      data[at + 1] = y;
      data[at + 2] = across;
      inks[at + 3] = pack(colour);
    },
    /** Draws the grains given since `begin`, the last ones on top. */
    end() {
      if (gpu && count) gpu.dots(data, count, W, H, dpr);
    },
  };
}

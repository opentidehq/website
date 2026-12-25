/* What the drawings on the graphics card share. */

/** A `#rrggbb` as its three parts, 0 to 255. */
export const parts = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** A linked program and where its uniforms are, or null when the card does not take it. */
export function program(gl, vertex, fragment) {
  const made = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) return null;
  const at = { made };
  for (let i = 0; i < gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(made, i);
    at[name] = gl.getUniformLocation(made, name);
  }
  return at;
}

/**
 * A canvas of its own right behind `front`, for what the card draws. `make` gets its context and returns the
 * drawing, or null. `drawing()` is null while there is no card: without WebGL 2, or after a phone has taken
 * it away. `changed` is called when it is lost or comes back, to draw again.
 */
export function behind(front, className, signal, make, changed) {
  const canvas = document.createElement('canvas');
  canvas.className = className;
  canvas.setAttribute('aria-hidden', 'true');
  front.before(canvas);
  const build = () => {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
    return gl && make(gl);
  };
  let drawing = build();
  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      drawing = null;
      // a browser shows a canvas without its card as a white box
      canvas.style.visibility = 'hidden';
      changed();
    },
    { signal },
  );
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      drawing = build();
      canvas.style.visibility = '';
      changed();
    },
    { signal },
  );
  signal.addEventListener('abort', () => {
    canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.remove();
  });
  return { canvas, drawing: () => drawing };
}

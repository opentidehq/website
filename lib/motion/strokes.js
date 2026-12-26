import { behind, parts, program } from './card';

/* Thousands of short strokes with round ends, drawn by the graphics card. A group of strokes has one colour
   and one opacity and looks as one shape, as a path does: where two of them cross, a pale group is no darker. */

const STROKE = `#version 300 es
precision highp float; layout(location=0) in vec4 p; uniform vec2 size; uniform float dpr, wide; out vec2 e; out float l;
void main(){ vec2 d=(p.zw-p.xy)*dpr; l=length(d); vec2 n=l>0.?d/l:vec2(1.,0.), k=vec2(gl_VertexID&1,gl_VertexID>>1); float r=wide*dpr*.5+1.;
  e=vec2(mix(-r,l+r,k.x),mix(-r,r,k.y)); vec2 o=p.xy*dpr+n*e.x+vec2(-n.y,n.x)*e.y; gl_Position=vec4(o/(size*dpr)*2.-1.,0.,1.)*vec4(1.,-1.,1.,1.); }`;
const ROUND = `#version 300 es
precision highp float; in vec2 e; in float l; uniform float dpr, wide; uniform vec4 ink; out vec4 o;
void main(){ float d=length(vec2(e.x-clamp(e.x,0.,l),e.y)); o=ink*clamp(wide*dpr*.5-d+.5,0.,1.); }`;
const ALL = `#version 300 es
void main(){ gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.); }`;
const LAY = `#version 300 es
precision highp float; uniform highp sampler2D shape; uniform vec4 ink; out vec4 o; void main(){ o=ink*texelFetch(shape,ivec2(gl_FragCoord.xy),0).r; }`;

function make(gl) {
  const stroke = program(gl, STROKE, ROUND);
  const lay = program(gl, ALL, LAY);
  if (!stroke || !lay) return null;
  const buffer = gl.createBuffer();
  const lines = gl.createVertexArray();
  gl.bindVertexArray(lines);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribDivisor(0, 1);
  const none = gl.createVertexArray();
  // the shape of a pale group, put together here before it is laid down once
  const shape = gl.createTexture();
  const desk = gl.createFramebuffer();
  let made = '';
  // one array for what goes to the card, kept from frame to frame
  let room = new Float32Array(0);
  gl.enable(gl.BLEND);

  return {
    clear() {
      const { width, height } = gl.canvas;
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (made === `${width} ${height}`) return;
      made = `${width} ${height}`;
      gl.bindTexture(gl.TEXTURE_2D, shape);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, width, height, 0, gl.RED, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, desk);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shape, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    group(points, colour, alpha, wide, w, h, dpr) {
      const [r, g, b] = parts(colour).map((v) => (v / 255) * alpha);
      const pale = alpha < 1;
      gl.useProgram(stroke.made);
      gl.uniform2f(stroke.size, w, h);
      gl.uniform1f(stroke.dpr, dpr);
      gl.uniform1f(stroke.wide, wide);
      if (pale) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, desk);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.blendEquation(gl.MAX);
        gl.uniform4f(stroke.ink, 1, 1, 1, 1);
      } else {
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform4f(stroke.ink, r, g, b, 1);
      }
      gl.bindVertexArray(lines);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      if (room.length < points.length) room = new Float32Array(points.length * 2);
      room.set(points);
      gl.bufferData(gl.ARRAY_BUFFER, room, gl.STREAM_DRAW, 0, points.length);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, points.length / 4);
      if (!pale) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(lay.made);
      gl.uniform4f(lay.ink, r, g, b, alpha);
      gl.bindTexture(gl.TEXTURE_2D, shape);
      gl.bindVertexArray(none);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

/** Strokes under what `front` shows. Without a card they are drawn on `front` itself, first. */
export function mountStrokes(front, className, signal, changed) {
  const g = front.getContext('2d');
  const { canvas, drawing } = behind(front, className, signal, make, changed);
  let W = 0;
  let H = 0;
  let dpr = 1;
  return {
    get apart() {
      return !!drawing();
    },
    size(w, h, k) {
      [W, H, dpr] = [w, h, k];
      canvas.width = Math.round(w * k);
      canvas.height = Math.round(h * k);
    },
    begin() {
      drawing()?.clear();
    },
    /** One group: the two ends of each stroke, four numbers a stroke. */
    group(points, colour, alpha, wide) {
      if (!points.length) return;
      if (drawing()) {
        drawing().group(points, colour, alpha, wide, W, H, dpr);
        return;
      }
      g.lineCap = 'round';
      g.lineWidth = wide;
      g.strokeStyle = colour;
      g.globalAlpha = alpha;
      g.beginPath();
      for (let j = 0; j < points.length; j += 4) {
        g.moveTo(points[j], points[j + 1]);
        g.lineTo(points[j + 2], points[j + 3]);
      }
      g.stroke();
      g.globalAlpha = 1;
    },
  };
}

import { scope } from './scope';
import { Stream } from './stream';

/* The name at the foot of the page, seen from straight above. It lies in the sea and comes up from the
   deep: small, dark and bent by the water while it is under, larger and plain white once it is out. A swell
   carries it, from the first letter to the last: one line of light where the name breaks the surface, a
   wake that spreads from the letters behind it, and, once the name is dry, a sheen that crosses it.
   While a letter is out, the current has to go round it. While it is under, the current runs over it. */

/* One round, in seconds. Every place in the name lives the same round, later the further right it is, so
   nothing in the picture starts or ends everywhere at once. The wake of the last letter is gone before
   the round ends. */
const ROUND = 12.8,
  LAG = 1.7, // from the first letter to the last
  MOVE = 1.6, // how long one place takes to come up, or to go down
  UP = 0.3,
  DOWN = 7.6,
  SHEEN = 4.3;
const f = (n) => n.toFixed(3);

export function mountWord(box) {
  const { signal, watch, stop } = scope();

  var svg = box.querySelector('svg'),
    cv = box.querySelector('canvas'),
    calm = matchMedia('(prefers-reduced-motion:reduce)'),
    s = null,
    seen = false,
    on = false,
    last = 0,
    px = null;
  var ds = Array.from(svg.querySelectorAll('path')).map(function (p) {
      return new Path2D(p.getAttribute('d'));
    }),
    vb = svg.viewBox.baseVal,
    face = document.createElement('canvas'),
    gl = null,
    U = {},
    texA,
    texD,
    T = 0,
    W = 0,
    H = 0,
    PAD = 120,
    dpr = 1,
    out = [], // which letters stand in the current
    freed = [], // when each one last let it through again
    mid = [],
    press = 0,
    aim = 0,
    spot = [0, 0],
    rings = [],
    nth = 0;
  face.className = 'face';
  face.setAttribute('aria-hidden', 'true');
  box.appendChild(face);
  var VS = '#version 300 es\nout vec2 v; void main(){ v=vec2(gl_VertexID&1,gl_VertexID>>1); gl_Position=vec4(v.x*2.-1.,1.-v.y*2.,0.,1.); }';
  var FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D A, D; uniform vec2 word, full; uniform float pad, t, now, press, k; uniform vec2 spot; uniform vec4 ring[8];
// the height of the surface, in units of the name's own travel
float sea(vec2 p){
  p*=k; vec2 q=p+vec2(sin(p.y*.021+t*.5),cos(p.x*.017-t*.4))*16.;
  float h=sin(q.x*.022+t*1.1)*.5+sin(q.y*.043-t*.9+q.x*.011)*.5+sin(q.x*.051-q.y*.034+t*1.5)*.32+sin(q.x*.016+q.y*.078+t*1.25)*.24;
  h*=.12; for(int i=0;i<8;i++){ float a=ring[i].z; if(a<0.||a>3.) continue; float r=length(p/k-ring[i].xy)*k-a*170.; h+=ring[i].w*exp(-r*r/900.)*cos(r*.09)*smoothstep(0.,.2,a)*(1.-smoothstep(2.,3.,a))*exp(-a*1.5); } return h;
}
float ease(float x){ x=clamp(x,0.,1.); return x*x*x*(x*(x*6.-15.)+10.); }
// the time at this place: the swell leans a little, and reaches the right side last
float here(vec2 p){ return now-${f(LAG)}*clamp((p.x+(p.y-word.y*.5)*.22)/word.x,-.12,1.12); }
// how far the name is out of the water here: 1 is out, below 0 it is under
float lift(vec2 p){ if(now<0.) return 1.; float a=here(p); return -1.35+2.4*(ease((a-${f(UP)})/${f(MOVE)})-ease((a-${f(DOWN)})/${f(MOVE)}))-press*1.5*exp(-dot(p-spot,p-spot)*k*k/15000.); }
// the wake: crests that leave the letters one after the other. Each is born clear of the letters,
// out of nothing, and has died away before it reaches the edge of the picture
float wake(float d, float age, float n){
  float far=min(pad*k,120.)*.94, w=0.; for(float i=0.;i<n;i++){ float r=(age-i*.42)*50.; if(r<=0.||r>far) continue; w=max(w,(1.-smoothstep(.45,1.55,abs(d-r)))*(1.-r/far)*(1.-.24*i)); }
  return w*smoothstep(7.,26.,d);
}
float strip(float from, float to, float x, float e){ return smoothstep(from-e,from+e,x)*(1.-smoothstep(to-e,to+e,x)); }
float ink(vec2 p){ vec2 u=p/word; return u.x<0.||u.y<0.||u.x>1.||u.y>1.?0.:texture(A,u).r; }
void main(){
  vec2 p=v*full-pad, c=word*.5; float h=sea(p); vec2 g=vec2(sea(p+vec2(3.,0.))-h,sea(p+vec2(0.,3.))-h)/3./k;
  float up=lift(p), over=up-h, deep=clamp(-over,0.,1.3);
  // nearer the eye, the name is larger; under water it is also bent
  vec2 q=c+(p-c)/(.965+.035*clamp(up,-2.2,1.)); vec2 bent=q+g*(280.+960.*deep)*smoothstep(0.,.25,deep);
  float a=ink(q), b=ink(bent), out_=smoothstep(-.012,.012,over);
  vec3 blue=vec3(0.,.078,.537), pale=vec3(.682,.737,1.), low=vec3(.17,.27,.78);
  vec3 col=mix(pale,low,smoothstep(0.,.55,deep)); float al=b*mix(.92,.0,smoothstep(.15,1.25,deep));
  // light through the surface draws a net of thin lines on what lies under it
  float n=abs(sin(p.x*k*.045+g.x*300.+t*.6)+sin(p.y*k*.06+g.y*300.-t*.5)); col=mix(col,vec3(1.),(1.-smoothstep(.0,.16,n))*.55*(1.-smoothstep(.1,.9,deep)));
  vec4 C=vec4(col*al,al); C=mix(C,vec4(1.)*a,out_);
  // the sheen: light off the wet face of the name, a wide bar and a thin one behind it
  float x=(q.x+(q.y-c.y)*.42+g.x*900.)/word.x-(now-${f(SHEEN)})+.2, e=1.5/word.x;
  float bar=strip(-.065,0.,x,e)+strip(-.1,-.086,x,e);
  if(now>0.) C.rgb=mix(C.rgb,pale*a,bar*out_*.7);
  // one line where the name goes through the surface
  vec2 s=vec2(lift(p+vec2(3.,0.))-up,lift(p+vec2(0.,3.))-up)/3.-g*k; float line=(1.-smoothstep(.7,1.7,abs(over)/max(length(s),.0004)))*max(a,b)*(1.-smoothstep(.7,.95,abs(up))); C=mix(C,vec4(1.,.8,0.,1.),line);
  float d=texture(D,v).r*k+h*14., at=here(p), w=now<0.?0.:max(wake(d,at-${f(UP + MOVE * 0.53)},3.),.7*wake(d,at-${f(DOWN + MOVE * 0.47)},2.))*(1.-a); C=max(C,vec4(pale*w,w));
  o=C;
}`;
  function banks(g) {
    var a = cv.getBoundingClientRect(),
      b = svg.getBoundingClientRect(),
      k = b.width / vb.width;
    g.save();
    g.translate(b.left - a.left, b.top - a.top);
    g.scale(k, k);
    g.lineWidth = 1.2;
    g.strokeStyle = '#000';
    ds.forEach(function (d, i) {
      if (!out[i]) return;
      g.fill(d, 'evenodd');
      g.stroke(d);
    });
    g.restore();
  }
  function start() {
    gl = face.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return false;
    var P = gl.createProgram();
    [
      [35633, VS],
      [35632, FS],
    ].forEach(function (x) {
      var c = gl.createShader(x[0]);
      gl.shaderSource(c, x[1]);
      gl.compileShader(c);
      if (!gl.getShaderParameter(c, 35713)) throw new Error(gl.getShaderInfoLog(c));
      gl.attachShader(P, c);
    });
    gl.linkProgram(P);
    gl.useProgram(P);
    ['A', 'D', 'word', 'full', 'pad', 't', 'now', 'press', 'k', 'spot', 'ring'].forEach(function (n) {
      U[n] = gl.getUniformLocation(P, n);
    });
    gl.bindVertexArray(gl.createVertexArray());
    texA = gl.createTexture();
    texD = gl.createTexture();
    [texA, texD].forEach(function (x, i) {
      gl.activeTexture(33984 + i);
      gl.bindTexture(3553, x);
      [
        [10241, 9729],
        [10240, 9729],
        [10242, 33071],
        [10243, 33071],
      ].forEach(function (q) {
        gl.texParameteri(3553, q[0], q[1]);
      });
    });
    gl.uniform1i(U.A, 0);
    gl.uniform1i(U.D, 1);
    return true;
  }
  /* a running mean along the rows, handed back on its side: twice is both ways */
  function soft(D, w, h) {
    var o = new Float32Array(D.length),
      n = 3;
    for (var y = 0; y < h; y++)
      for (var x = 0; x < w; x++) {
        var sum = 0;
        for (var i = -n; i <= n; i++) sum += D[y * w + Math.max(0, Math.min(w - 1, x + i))];
        o[x * h + y] = sum / (2 * n + 1);
      }
    return o;
  }
  /* two passes of a chamfer: every value becomes the way to the nearest nought */
  const NEAR = [
    [-1, 0, 1],
    [0, -1, 1],
    [-1, -1, 1.4142],
    [1, -1, 1.4142],
    [-2, -1, 2.236],
    [2, -1, 2.236],
    [-1, -2, 2.236],
    [1, -2, 2.236],
  ];
  function spread(D, w, h) {
    [1, -1].forEach(function (z) {
      for (var n = 0; n < D.length; n++) {
        var m = z > 0 ? n : D.length - 1 - n,
          x = m % w,
          y = (m / w) | 0,
          b = D[m];
        for (var f = 0; f < 8; f++) {
          var i = x + NEAR[f][0] * z,
            j = y + NEAR[f][1] * z;
          if (i >= 0 && j >= 0 && i < w && j < h) b = Math.min(b, D[j * w + i] + NEAR[f][2]);
        }
        D[m] = b;
      }
    });
    return D;
  }
  /* How far each place is from the name taken as one body: the letters, what they enclose and the gaps
     between them. A wake drawn from the letters themselves runs into itself in every one of those. */
  function away(w, h, cell) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    var g = c.getContext('2d', { willReadFrequently: true }),
      k = W / vb.width / cell,
      gap = Math.min(10 * k, (PAD / cell) * 0.8);
    g.translate(PAD / cell, PAD / cell);
    g.scale(k, k);
    // each outline on its own, so what a letter encloses is filled
    svg.querySelectorAll('path').forEach(function (p) {
      p.getAttribute('d')
        .split(/(?=M)/)
        .forEach(function (d) {
          g.fill(new Path2D(d));
        });
    });
    var a = g.getImageData(0, 0, w, h).data,
      D = new Float32Array(w * h),
      i;
    for (i = 0; i < D.length; i++) {
      var q = a[i * 4 + 3] / 255;
      D[i] = q > 0.98 ? 0 : q > 0.02 ? 1 - q : 1e4;
    }
    // swell the letters until the gaps close, then take the same width off again
    spread(D, w, h);
    for (i = 0; i < D.length; i++) D[i] = D[i] < gap ? 1e4 : 0;
    spread(D, w, h);
    for (i = 0; i < D.length; i++) D[i] = D[i] >= gap ? 0 : gap - D[i] < 1 ? gap - D[i] : 1e4;
    spread(D, w, h);
    // rounded off, so the crests have no corners
    for (i = 0; i < 2; i++) D = soft(soft(D, w, h), h, w);
    for (i = 0; i < D.length; i++) D[i] *= cell;
    return D;
  }
  function cut() {
    var a = box.getBoundingClientRect(),
      b = svg.getBoundingClientRect();
    if (!b.width || cut.no) return;
    try {
      if (!gl && !start()) {
        cut.no = 1;
        return;
      }
    } catch (e) {
      cut.no = 1;
      console.warn('word:', e);
      return;
    }
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = b.width;
    H = b.height;
    PAD = Math.min(120, b.top - a.top, innerWidth < 700 ? 60 : 120);
    var w = W + 2 * PAD,
      h = H + 2 * PAD;
    face.style.left = b.left - a.left - PAD + 'px';
    face.style.top = b.top - a.top - PAD + 'px';
    face.style.width = w + 'px';
    face.style.height = h + 'px';
    face.width = Math.round(w * dpr);
    face.height = Math.round(h * dpr);
    var m = document.createElement('canvas');
    m.width = Math.round(W * dpr);
    m.height = Math.round(H * dpr);
    var g = m.getContext('2d');
    g.scale(m.width / vb.width, m.height / vb.height);
    g.fillStyle = '#fff';
    ds.forEach(function (d) {
      g.fill(d, 'evenodd');
    });
    gl.activeTexture(33984);
    gl.pixelStorei(37441, true);
    gl.texImage2D(3553, 0, 6408, 6408, 5121, m);
    gl.pixelStorei(37441, false);
    var cell = Math.max(1.5, W / 440),
      gw = Math.round(w / cell),
      gh = Math.round(h / cell);
    gl.activeTexture(33985);
    gl.texImage2D(3553, 0, 33325, gw, gh, 0, 6403, 5126, away(gw, gh, cell));
    paint();
    box.setAttribute('data-face', '');
  }
  /* whether the letter whose middle is at x (0 to 1) hides the water behind it */
  function clear(x) {
    if (calm.matches) return true;
    var t = (T % ROUND) - LAG * x;
    return t > UP + MOVE * 0.75 && t < DOWN + MOVE * 0.3;
  }
  function paint() {
    if (!gl || !W) return;
    var R = new Float32Array(32).fill(-1);
    rings.forEach(function (r, i) {
      R.set([r[0], r[1], T - r[2], r[3]], i * 4);
    });
    gl.viewport(0, 0, face.width, face.height);
    gl.uniform2f(U.word, W, H);
    gl.uniform2f(U.full, W + 2 * PAD, H + 2 * PAD);
    gl.uniform1f(U.pad, PAD);
    gl.uniform1f(U.t, T);
    gl.uniform1f(U.now, calm.matches ? -1 : T % ROUND);
    gl.uniform1f(U.press, press);
    gl.uniform2f(U.spot, spot[0], spot[1]);
    gl.uniform1f(U.k, Math.min(2.4, Math.max(1, 1000 / W)));
    gl.uniform4fv(U.ring, R);
    gl.drawArrays(5, 0, 4);
  }
  function drop(x, y, by) {
    rings[nth++ % 8] = [x, y, T, by];
  }
  function boot() {
    if (s || boot.no) return;
    try {
      s = Stream(cv, {
        count: innerWidth < 700 ? 16000 : 52000,
        ink: '#aebcff',
        mark: '#fff000',
        hot: '#ffcc00',
        speed: 66,
        cell: innerWidth < 700 ? 4 : 7,
        banks: banks,
        restored: function () {
          if (calm.matches) run(160);
        },
      });
    } catch (e) {
      console.warn('word:', e);
    }
    if (!s) {
      boot.no = 1;
      return;
    }
    mid = Array.from(svg.querySelectorAll('path')).map(function (p) {
      var b = p.getBBox();
      return [b.x + b.width / 2, b.y + b.height / 2, b.height / 2];
    });
    if (calm.matches) out = mid.map(() => true);
    s.size();
    watch(ResizeObserver, function () {
      s.size();
      s.draw();
    }).observe(box);
    if (calm.matches) run(160);
  }
  function step(dt) {
    T += dt;
    var turned = false,
      a = cv.getBoundingClientRect(),
      b = svg.getBoundingClientRect(),
      k = b.width / vb.width;
    mid.forEach(function (m, i) {
      var c = clear(m[0] / vb.width);
      if (c !== !!out[i]) {
        out[i] = c;
        turned = true;
        if (!c) freed[i] = T;
      }
      // the current closes over a letter that has gone under, instead of leaving still water there
      if (!c && T - freed[i] < 2.4) s.push(b.left - a.left + m[0] * k, b.top - a.top + m[1] * k, 66, 0, m[2] * k * 1.1, 0.14);
    });
    if (turned) s.banks();
    press += (aim - press) * (1 - Math.exp(-dt * (aim > press ? 9 : 2.6)));
    s.step(dt);
  }
  function run(n) {
    boot();
    if (!s) return;
    for (var i = 0; i < n; i++) step(0.03);
    s.draw();
    paint();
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
    step(dt);
    s.draw();
    paint();
  }
  function wake() {
    if (s && seen && !on && !calm.matches) {
      on = true;
      requestAnimationFrame(frame);
    }
  }
  function local(e) {
    var b = svg.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  }
  /* the hand presses the letters under, and leaves rings behind it */
  box.addEventListener(
    'pointermove',
    function (e) {
      if (!s || calm.matches) return;
      var r = cv.getBoundingClientRect(),
        x = e.clientX - r.left,
        z = e.clientY - r.top,
        q = local(e);
      spot = q;
      aim = e.pointerType === 'touch' ? 0 : 1;
      if (px) {
        var dt = Math.max(8, e.timeStamp - px[2]) / 1000,
          vx = (x - px[0]) / dt,
          vy = (z - px[1]) / dt,
          m = Math.min(1, 700 / (Math.hypot(vx, vy) || 1));
        s.push(x, z, vx * m, vy * m, 52, 0.6);
        if (Math.hypot(x - px[3], z - px[4]) > 110) {
          drop(q[0], q[1], 0.3);
          px[3] = x;
          px[4] = z;
        }
      }
      px = [x, z, e.timeStamp, px ? px[3] : x, px ? px[4] : z];
    },
    { signal },
  );
  box.addEventListener(
    'pointerleave',
    function () {
      px = null;
      aim = 0;
    },
    { signal },
  );
  box.addEventListener(
    'click',
    function (e) {
      if (!s || calm.matches) return;
      var r = cv.getBoundingClientRect(),
        q = local(e);
      s.twist(e.clientX - r.left, e.clientY - r.top, Math.random() < 0.5 ? 520 : -520, 80);
      drop(q[0], q[1], 1.5);
    },
    { signal },
  );
  face.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
  });
  face.addEventListener('webglcontextrestored', function () {
    gl = null;
    cut();
  });
  watch(ResizeObserver, cut).observe(svg);
  watch(
    IntersectionObserver,
    function (e) {
      seen = e.at(-1).isIntersecting;
      if (seen) {
        boot();
        if (!W) cut();
      }
      wake();
    },
    { rootMargin: '160px' },
  ).observe(box);
  document.addEventListener('visibilitychange', wake, { signal });

  signal.addEventListener('abort', function () {
    seen = false;
    face.remove();
    if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
  });
  return stop;
}

import { scope } from './scope';
import { Stream } from './stream';

/* The name at the foot of the page, seen from straight above. It lies in the sea and comes up from the
   deep: small, dark and bent by the water while it is under, larger and plain white once it is out. A swell
   carries it, from the first letter to the last, and a wake spreads from the letters behind it. Out of the water the letters float: each is a body of its
   own, on springs, that a hand can push, tip under and set knocking against the next.
   The current feels all of it: a letter coming up holds it back, the swell drives it ahead and curls it
   on both sides, and whatever is out of the water, down to a part of a letter, it has to go round. */

/* One round, in seconds. Every place in the name lives the same round, later the further right it is, so
   nothing in the picture starts or ends everywhere at once. The wake of the last letter is gone before
   the round ends. */
const ROUND = 11.2,
  LAG = 1.1, // from the first letter to the last
  MOVE = 1.2, // how long one place takes to come up, or to go down
  UP = 0.2,
  DOWN = 7.2;
/* How a letter moves: how often a second it swings, and how soon that dies down (1 is no swing at all). */
const SWAY = [1.2, 0.3],
  TURN = [1.3, 0.3],
  BOB = [1.1, 0.34],
  TIP = [1.2, 0.34];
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
    freed = [], // when each letter last let the current through again
    letters = [],
    hand = null, // where a pointer or a finger is, and how fast it goes, in the units of the drawing
    played = -9, // when it last touched the water
    round = 0,
    shaped = 0,
    extent = 0,
    rings = [],
    nth = 0;
  letters = Array.from(svg.querySelectorAll('path')).map(function (p) {
    var b = p.getBBox();
    return {
      cx: b.x + b.width / 2,
      cy: b.y + b.height / 2,
      x0: b.x,
      x1: b.x + b.width,
      hw: b.width / 2,
      hh: b.height / 2,
      // where it has gone, how it is turned, how high it floats, which way it is tipped; then their speeds
      ...{ x: 0, y: 0, r: 0, z: 0, tx: 0, ty: 0 },
      ...{ vx: 0, vy: 0, vr: 0, vz: 0, vtx: 0, vty: 0 },
    };
  });
  face.className = 'face';
  face.setAttribute('aria-hidden', 'true');
  box.appendChild(face);
  /* how each letter is turned, and how far it reaches either way, are the same for the whole picture: worked out
     once for its four corners, not again for each of its millions of points */
  var VS = `#version 300 es
uniform vec2 word; uniform vec4 body[8], edge[8]; out vec2 v; flat out vec4 way[8];
void main(){
  for(int i=0;i<8;i++){
    float c=cos(body[i].z), s=sin(body[i].z), m=word.x*.006;
    vec2 far=vec2(max(edge[i].x-edge[i].z,edge[i].w-edge[i].x)+m,max(edge[i].y,word.y-edge[i].y));
    way[i]=vec4(c,s,(abs(c)*far+abs(s)*far.yx)*(1.+.1*body[i].w)+.5);
  }
  v=vec2(gl_VertexID&1,gl_VertexID>>1); gl_Position=vec4(v.x*2.-1.,1.-v.y*2.,0.,1.);
}`;
  var FS = `#version 300 es
precision highp float; in vec2 v; flat in vec4 way[8]; out vec4 o; uniform sampler2D A, D; uniform vec2 word, full; uniform float pad, t, now, k, bend; uniform vec2 rough; uniform vec4 ring[8], body[8], edge[8]; uniform vec2 tip[8];
// the height of the surface, in units of the name's own travel
float sea(vec2 p){
  p*=k; vec2 q=p+vec2(sin(p.y*.021+t*.5),cos(p.x*.017-t*.4))*16.;
  float h=sin(q.x*.022+t*1.1)*.5+sin(q.y*.043-t*.9+q.x*.011)*.5+sin(q.x*.051-q.y*.034+t*1.5)*.32+sin(q.x*.016+q.y*.078+t*1.25)*.24;
  h*=.15; for(int i=0;i<8;i++){ float a=ring[i].z; if(a<0.||a>3.) continue; float r=length(p/k-ring[i].xy)*k-a*170.; h+=ring[i].w*exp(-r*r/900.)*cos(r*.09)*smoothstep(0.,.2,a)*(1.-smoothstep(2.,3.,a))*exp(-a*1.5); } return h;
}
float ease(float x){ x=clamp(x,0.,1.); return x*x*x*(x*(x*6.-15.)+10.); }
// the time at this place: the swell leans a little, and reaches the right side last
float here(vec2 p){ return now-${f(LAG)}*clamp((p.x+(p.y-word.y*.5)*.22)/word.x,-.12,1.12); }
// how far the name is out of the water here: 1 is out, below 0 it is under
float lift(vec2 p){ if(now<0.) return 1.; float a=here(p); return -1.35+2.4*(ease((a-${f(UP)})/${f(MOVE)})-ease((a-${f(DOWN)})/${f(MOVE)})); }
// the wake: crests that leave the letters one after the other. Each is born clear of the letters,
// out of nothing, and has died away before it reaches the edge of the picture
float wake(float d, float age, float n){
  float far=min(pad*k,120.)*.94, w=0.; for(float i=0.;i<n;i++){ float r=(age-i*.25)*82.; if(r<=0.||r>far) continue; w=max(w,(1.-smoothstep(.45,1.55,abs(d-r)))*(1.-r/far)*(1.-.2*i)); }
  return w*smoothstep(7.,26.,d);
}
// whether there is a wake at all this long after it began
bool awake(float age, float n){ return age>0.&&(age-(n-1.)*.25)*82.<=min(pad*k,120.)*.94; }
// a place in the picture, as the letter that has moved there sees it. edge: its middle, left and right
vec2 own(vec2 p, int i){ vec2 d=p-edge[i].xy-body[i].xy; float c=way[i].x, s=way[i].y; return edge[i].xy+vec2(c*d.x+s*d.y,c*d.y-s*d.x)/(1.+.1*body[i].w); }
// whether a letter can lie this near to a place, by the box around it
bool by(vec2 p, int i, float far){ return all(lessThan(abs(p-edge[i].xy-body[i].xy),way[i].zw+far)); }
bool near(vec2 p, float far){ for(int i=0;i<8;i++) if(by(p,i,far)) return true; return false; }
float ink(vec2 p){
  float a=0., m=word.x*.006; for(int i=0;i<8;i++){ if(!by(p,i,0.)) continue; vec2 q=own(p,i); if(q.x>edge[i].z-m&&q.x<edge[i].w+m&&all(greaterThan(q,vec2(0.)))&&all(lessThan(q,word))) a=max(a,textureLod(A,q/word,0.).r); } return a;
}
// how much higher or lower than the name this place of its letter floats
float afloat(vec2 p){
  float m=word.x*.011; for(int i=0;i<8;i++){ vec2 q=own(p,i); if(q.x>edge[i].z-m&&q.x<edge[i].w+m)return body[i].w+dot(q-edge[i].xy,tip[i])/(word.y*.4); } return 0.;
}
void main(){
  // nearer the eye, the name is larger
  vec2 p=v*full-pad, c=word*.5; float tide=lift(p); vec2 q=c+(p-c)/(.965+.035*clamp(tide,-2.2,1.));
  // only a part of the picture has a letter or a wake in it, and the rest costs next to nothing. rough: how
  // high the surface can stand, and how far from it a letter can then be
  float at=here(p), up=at-${f(UP + MOVE * 0.53)}, down=at-${f(DOWN + MOVE * 0.47)}, d=0., h=0.; bool wet=now>=0.&&(awake(up,4.)||awake(down,3.)), close=near(q,bend);
  if(wet){ d=textureLod(D,v,0.).r*k; wet=d+rough.x*20.>7.&&d-rough.x*20.<min(pad*k,120.)*.94+2.; }
  vec4 C=vec4(0.);
  if(close&&tide-rough.y>.05){ C=vec4(ink(q)); if(wet) h=sea(p); }
  else if(close||wet){
    h=sea(p); float over=tide+afloat(q)-h, deep=clamp(-over,0.,1.3), out_=smoothstep(-.05,.05,over), dim=mix(.92,.0,smoothstep(.15,1.25,deep));
    // what is still under water, and not too deep to be seen, is also bent
    if(close&&out_<1.&&dim>0.){
      vec2 g=vec2(sea(p+vec2(3.,0.))-h,sea(p+vec2(0.,3.))-h)/3./k, bent=q+g*(280.+960.*deep)*smoothstep(0.,.25,deep);
      float al=ink(bent)*dim; vec3 pale=vec3(.682,.737,1.), low=vec3(.17,.27,.78), col=mix(pale,low,smoothstep(0.,.55,deep));
      // light through the surface draws a net of thin lines on what lies under it
      float n=abs(sin(p.x*k*.045+g.x*300.+t*.6)+sin(p.y*k*.06+g.y*300.-t*.5)); col=mix(col,vec3(1.),(1.-smoothstep(.0,.16,n))*.3*(1.-smoothstep(.1,.9,deep)));
      C=vec4(col*al,al);
    }
    if(close&&out_>0.) C=mix(C,vec4(1.)*ink(q),out_);
  }
  if(wet){ d+=h*20.; float w=max(wake(d,up,4.),.75*wake(d,down,3.))*(1.-ink(q)); C=max(C,vec4(vec3(.682,.737,1.)*w,w)); }
  o=C;
}`;
  function banks(g) {
    var a = cv.getBoundingClientRect(),
      b = svg.getBoundingClientRect(),
      k = b.width / vb.width;
    g.save();
    g.translate(b.left - a.left, b.top - a.top);
    g.scale(k, k);
    // what the swell has brought up so far, from just under the surface, and has not yet taken down
    if (!calm.matches) {
      var from = passed(DOWN + MOVE * 0.47) * vb.width,
        to = passed(UP + MOVE * 0.4) * vb.width,
        lean = vb.height * 0.11;
      g.beginPath();
      [
        [from + lean, 0],
        [to + lean, 0],
        [to - lean, vb.height],
        [from - lean, vb.height],
      ].forEach((q) => g.lineTo(q[0], q[1]));
      if (to <= from) return g.restore();
      g.clip();
    }
    g.lineWidth = 1.2;
    g.strokeStyle = '#000';
    ds.forEach(function (d, i) {
      var b = letters[i];
      g.save();
      g.translate(b.cx + b.x, b.cy + b.y);
      g.rotate(b.r);
      g.translate(-b.cx, -b.cy);
      g.fill(d, 'evenodd');
      g.stroke(d);
      g.restore();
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
    ['A', 'D', 'word', 'full', 'pad', 't', 'now', 'k', 'bend', 'rough', 'ring', 'body', 'edge', 'tip'].forEach(function (n) {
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
  /* how far along the name (0 to 1, and beyond) the places are that are now at this time of the round */
  function passed(time) {
    return Math.max(-0.2, Math.min(1.2, (round - time) / LAG));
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
    gl.uniform1f(U.now, calm.matches ? -1 : round);
    gl.uniform1f(U.k, Math.min(2.4, Math.max(1, 1000 / W)));
    // what the rings still add to the swell. It bends a letter by 19 px at most, and a new ring by 182 px
    var stirred = rings.reduce((sum, r) => sum + r[3] * Math.exp(-1.5 * (T - r[2])), 0),
      high = 0.24 + stirred,
      loose = Math.max(...letters.map((b) => Math.abs(b.z) + (Math.abs(b.tx) * (b.hw * 1.1 + 4) + Math.abs(b.ty) * vb.height) / (vb.height * 0.4)));
    gl.uniform1f(U.bend, 20 + 200 * stirred);
    gl.uniform2f(U.rough, high, high + loose);
    gl.uniform4fv(U.ring, R);
    var k = W / vb.width,
      B = new Float32Array(32),
      E = new Float32Array(32),
      P = new Float32Array(16);
    letters.forEach(function (b, i) {
      B.set([b.x * k, b.y * k, b.r, b.z], i * 4);
      E.set([b.cx * k, b.cy * k, b.x0 * k, b.x1 * k], i * 4);
      P.set([b.tx, b.ty], i * 2);
    });
    gl.uniform4fv(U.body, B);
    gl.uniform4fv(U.edge, E);
    gl.uniform2fv(U.tip, P);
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
    s.size();
    watch(ResizeObserver, function () {
      s.size();
      s.draw();
    }).observe(box);
    if (calm.matches) run(160);
  }
  function spring(b, at, speed, how, rest, dt) {
    var w = 6.2832 * how[0];
    b[speed] += (w * w * (rest - b[at]) - 2 * how[1] * w * b[speed]) * dt;
    b[at] += b[speed] * dt;
  }
  /* how near the hand is to a letter: 1 on it, and nothing a hand's width away */
  function near(b, x, y, reach) {
    var dx = Math.max(0, Math.abs(x - b.cx - b.x) - b.hw),
      dy = Math.max(0, Math.abs(y - b.cy - b.y) - b.hh);
    return Math.exp(-(dx * dx + dy * dy) / (reach * reach));
  }
  function limit(x, most) {
    return Math.max(-most, Math.min(most, x));
  }
  function float(dt) {
    if (hand && T - hand.at > 0.07) hand.vx = hand.vy = 0;
    letters.forEach(function (b) {
      if (hand) {
        var g = near(b, hand.x, hand.y, 7),
          rx = limit((hand.x - b.cx - b.x) / b.hw, 1),
          ry = limit((hand.y - b.cy - b.y) / b.hh, 1);
        // the hand drags the letter along, turns it by the side it holds, and leans on it
        var ax = (hand.vx - b.vx) * 9 * g,
          ay = (hand.vy - b.vy) * 9 * g;
        if (hand.vx || hand.vy) {
          b.vx += ax * dt;
          b.vy += ay * dt;
          b.vr += (rx * b.hw * ay - ry * b.hh * ax) * 0.0045 * dt;
        }
        b.vz -= 44 * g * dt;
        b.vtx -= 56 * g * rx * dt;
        b.vty -= 56 * g * ry * dt;
      }
      // left alone it rides the swell
      var wave = T * 1.5 - b.cx * 0.034;
      spring(b, 'x', 'vx', SWAY, 0.35 * Math.cos(wave), dt);
      spring(b, 'y', 'vy', SWAY, 0.9 * Math.sin(wave), dt);
      spring(b, 'r', 'vr', TURN, 0.014 * Math.cos(wave), dt);
      spring(b, 'z', 'vz', BOB, 0, dt);
      spring(b, 'tx', 'vtx', TIP, 0, dt);
      spring(b, 'ty', 'vty', TIP, 0, dt);
      b.x = limit(b.x, 14);
      b.y = limit(b.y, 9);
      b.r = limit(b.r, 0.5);
      b.z = limit(b.z, 1.4);
    });
    // letters that meet knock each other on
    for (var i = 1; i < letters.length; i++) {
      var a = letters[i - 1],
        b = letters[i],
        lap = a.x1 + a.x + 1 - (b.x0 + b.x);
      if (lap <= 0) continue;
      a.x -= lap / 2;
      b.x += lap / 2;
      var hit = a.vx - b.vx;
      if (hit <= 0) continue;
      a.vx -= hit * 0.85;
      b.vx += hit * 0.85;
      a.vr += limit(hit * 0.006, 0.8);
      b.vr -= limit(hit * 0.006, 0.8);
    }
  }
  /* a tap: the letter under it goes down, the ones beside it are thrown outward */
  function tap(x, y) {
    letters.forEach(function (b) {
      var dx = b.cx + b.x - x,
        dy = b.cy + b.y - y,
        l = Math.hypot(dx, dy) || 1,
        g = Math.exp((-l * l) / 1500),
        on = near(b, x, y, 6);
      b.vx += (dx / l) * 80 * g * Math.min(1, l / 12);
      b.vy += (dy / l) * 50 * g * Math.min(1, l / 12);
      b.vr += limit(dx / 40, 1) * 1.6 * g;
      b.vz += -11 * on + 2 * (g - on * g);
      b.vtx -= 9 * on * limit(-dx / b.hw, 1);
      b.vty -= 9 * on * limit(-dy / b.hh, 1);
    });
  }
  /* what the name does to the current while it moves */
  function stir(up, down, left, top, k, dt) {
    var beat = Math.min(2, dt * 60),
      high = vb.height * k,
      held = [];
    // the swell drives the water ahead of it, and leaves it curling above and below the name
    [up, down].forEach(function (at, i) {
      if (at < -0.08 || at > 1.08) return;
      var x = left + at * vb.width * k,
        // stronger and weaker by turns, so it leaves eddies and not one long roll
        turn = (i ? -0.6 : 1) * (4 + 4 * Math.sin(at * 17)) * beat;
      s.push(x + high * 0.35, top + high * 0.5, 210, 0, high * 0.42, 0.1 * beat);
      s.twist(x, top - high * 0.12, -turn, high * 0.5);
      s.twist(x, top + high * 1.05, turn, high * 0.5);
    });
    letters.forEach(function (m, i) {
      var x = left + (m.cx + m.x) * k,
        y = top + (m.cy + m.y) * k,
        mid = m.cx / vb.width,
        soon = (mid - up) * LAG, // seconds until it is out
        fast = Math.hypot(m.vx, m.vy);
      if (down > mid) {
        if (freed[i] === undefined) freed[i] = T;
        // the current closes over a letter that has gone under, instead of leaving still water there
        if (T - freed[i] < 2.4) s.push(x, y, 66, 0, m.hh * k * 1.1, 0.14);
      } else {
        freed[i] = undefined;
        // just under the surface it already holds the current back
        if (soon > 0 && soon < 0.6) held.push({ x: x, y: y, r: m.hh * k * 0.9, slow: 9 * (1 - soon / 0.6) });
      }
      // a letter that is knocked about takes the water with it
      if (fast > 14) s.push(x, y, m.vx * k * 1.4, m.vy * k * 1.4, m.hh * k * 1.2, 0.1 * beat);
    });
    s.set({ fields: held });
  }
  function step(dt) {
    T += dt;
    // a hand on the water while the name is under brings it up sooner
    round += dt * (T - played < 1 && (round > DOWN || round < UP) ? 2.4 : 1);
    if (hand && hand.held) played = T;
    // the name does not leave while someone plays with it
    if (T - played < 2.5 && round >= DOWN && round - dt * 1.01 < DOWN) round = DOWN - 0.001;
    round %= ROUND;
    var turned = false,
      a = cv.getBoundingClientRect(),
      b = svg.getBoundingClientRect(),
      k = b.width / vb.width;
    var up = passed(UP + MOVE * 0.53),
      down = passed(DOWN + MOVE * 0.47),
      left = b.left - a.left,
      top = b.top - a.top;
    if (!calm.matches) stir(up, down, left, top, k, dt);
    if (!calm.matches) for (var n = 0; n < 4; n++) float(dt / 4);
    // the current goes round the letters where they are now, and as far as they are out
    if (T - shaped > 0.04 && up - down !== extent) turned = true;
    else if (T - shaped > 0.12 && letters.some((m) => Math.hypot(m.x - (m.sx || 0), m.y - (m.sy || 0)) > 1.6)) turned = true;
    if (turned) {
      shaped = T;
      extent = up - down;
      letters.forEach(function (m) {
        m.sx = m.x;
        m.sy = m.y;
      });
      s.banks();
    }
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
  /* a hand on the water, a pointer's or a finger's: it stirs the current, and moves the letters */
  function move(e, time, held) {
    if (!s || calm.matches) return;
    var r = cv.getBoundingClientRect(),
      b = svg.getBoundingClientRect(),
      k = b.width / vb.width,
      x = e.clientX - r.left,
      z = e.clientY - r.top,
      q = [e.clientX - b.left, e.clientY - b.top],
      vx = 0,
      vy = 0;
    if (px) {
      var dt = Math.max(8, time - px[2]) / 1000;
      vx = (x - px[0]) / dt;
      vy = (z - px[1]) / dt;
      var m = Math.min(1, 700 / (Math.hypot(vx, vy) || 1));
      s.push(x, z, vx * m, vy * m, 52, 0.6);
      if (Math.hypot(x - px[3], z - px[4]) > 90) {
        drop(q[0], q[1], 0.3);
        px[3] = x;
        px[4] = z;
      }
    }
    px = [x, z, time, px ? px[3] : x, px ? px[4] : z];
    played = T;
    hand = { x: q[0] / k, y: q[1] / k, vx: limit(vx / k, 320), vy: limit(vy / k, 320), at: T, held };
  }
  function lift() {
    px = hand = null;
  }
  const finger = (e) => e.pointerType === 'touch';
  box.addEventListener('pointermove', (e) => finger(e) || move(e, e.timeStamp), { signal });
  box.addEventListener('pointerleave', (e) => finger(e) || lift(), { signal });
  /* A finger is followed by its touches, which go on while the page scrolls. They are passive: the page
     never waits for them, and a stroke over the name still scrolls it. */
  const touch = { signal, passive: true };
  box.addEventListener('touchstart', (e) => move(e.changedTouches[0], e.timeStamp, true), touch);
  box.addEventListener('touchmove', (e) => move(e.changedTouches[0], e.timeStamp, true), touch);
  box.addEventListener('touchend', lift, touch);
  box.addEventListener('touchcancel', lift, touch);
  box.addEventListener(
    'pointerdown',
    function (e) {
      if (!s || calm.matches) return;
      var r = cv.getBoundingClientRect(),
        b = svg.getBoundingClientRect(),
        x = e.clientX - b.left,
        y = e.clientY - b.top;
      played = T;
      s.twist(e.clientX - r.left, e.clientY - r.top, Math.random() < 0.5 ? 520 : -520, 80);
      drop(x, y, 1.2);
      tap((x * vb.width) / b.width, (y * vb.width) / b.width);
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

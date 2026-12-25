/* The current. Security telemetry drawn as water: a small fluid solver (velocity on a grid, kept
   free of divergence, with the page's own boxes as banks) moves tens of thousands of points on the
   graphics card. An attacker crossing it leaves a wake: the points it passes stay marked and drift.
   A rule is a line across the water: a marked point that reaches it turns yellow and becomes an alert. */

var MOVE = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec4 p;  // x, y, age, life
layout(location=1) in vec4 q;  // vx, vy, state, seed
uniform sampler2D field; uniform vec2 size; uniform float dt, t, dir; uniform vec4 gate, lens; uniform vec3 sink[2], foe, ptr, src[6]; uniform float give, pile, sag;
out vec4 P; out vec4 Q;
float h(float n){ return fract(sin(n)*43758.5453); }
// where the net stands at this height: it bellies out with what it holds
float net(float y){ float m=(y-gate.y)/max(1.,gate.z-gate.y)*2.-1.; return gate.x+sag*max(0.,1.-m*m); }
void main(){
  float s=q.w, st=q.z, age=p.z+dt; vec2 x=p.xy; vec3 f=texture(field,x/size).xyz; vec2 v=f.xy*dir;
  float a=sin(x.y*.021+t*.7+s*3.)*cos(x.x*.013-t*.4+s*5.); v+=vec2(-a,a*.6)*length(f.xy)*.10;
  // the wake: whatever the attacker passes is marked, and keeps turning for a while
  if(st<.5&&((foe.z>0.&&length(x-foe.xy)<foe.z*(.35+.65*h(s*13.)))||(ptr.z>0.&&length(x-ptr.xy)<ptr.z*(.3+.7*h(s*17.))))){ st=1.; age=0.; }
  // a threat keeps giving off events; an objective recognises the ones that reach it, and gathers them
  for(int i=0;i<6;i++) if(st<.5&&src[i].z>0.&&length(x-src[i].xy)<src[i].z&&h(s*31.+floor(t*3.)*.71)<give){ st=1.; age=0.; }
  if(st>.5&&st<2.5&&lens.w>.5){ vec2 r=lens.xy-x; float l=length(r); if(l<lens.z){ if(st<1.5){ st=2.; age=0.; } v=v*.72+vec2(-r.y,r.x)/max(l,1.)*46.*smoothstep(0.,lens.z*.6,l)+r/max(l,1.)*18.; } }
  if(st>.5&&st<2.5){ float k=exp(-age*.55); v+=vec2(sin(x.y*.07+s*6.+t*2.),cos(x.x*.06+s*4.-t*1.6))*34.*k; if(age>5.+3.*s){ st=0.; age=1.; } }
  float sp=length(v); vec2 aim=vec2(0.); float pull=0.;
  if(st>4.5&&st<5.5){ int i=h(s*3.3)<.5?0:1; if(sink[i].z>.5){ aim=sink[i].xy-x; pull=.92; sp=max(sp,130.); if(length(aim)<9.) age=99.; } else age=99.; } if(st>6.5&&age>1.5) age=99.;
  if(pull>0.&&length(aim)>1.) v=mix(v,normalize(aim)*max(sp,95.),pull);
  vec2 V=mix(q.xy,v,1.-exp(-dt*(st>.5?7.:14.))); float was=x.x; x+=V*dt;
  if(st>.5&&st<2.5&&gate.w>.9&&(was-net(x.y))*(x.x-net(x.y))<=0.&&x.y>gate.y&&x.y<gate.z){ st=pile>0.?3.:sink[0].z+sink[1].z>.5?5.:7.; age=0.; }
  // a filter: what is marked stays on its face, in a layer that grows; everything else goes through
  if(st>2.5&&st<3.5){ if(pile<=0.){ st=1.; age=0.; } else { x.y=clamp(x.y,gate.y+2.,gate.z-2.); x.x=net(x.y)-3.-pow(h(s*7.7),2.4)*pile*(.55+.3*sin(x.y*.11+1.)+.35*sin(x.y*.043+2.)); V=vec2(0.); if(age>3.+5.*h(s*9.1)) age=99.; } }
  bool gone=x.x>size.x+20.||x.x<-20.||x.y<-20.||x.y>size.y+20.||f.z>.5||age>p.w+(st>.5&&st<4.5?8.:0.)||age>90.;
  float life=p.w; if(gone){ float k=s*97.+t*13.7; x=vec2(h(k)*size.x,h(k+1.7)*size.y); if(h(k+4.4)<.09) x.x=dir>0.?h(k+5.5)*size.x*.16-15.:size.x*(1.-h(k+5.5)*.16)+15.; s=h(k+2.9); st=0.; age=0.; life=3.+6.*h(k+3.1); V=texture(field,x/size).xy*dir; if(texture(field,x/size).z>.4) age=life-.01; }
  P=vec4(x,age,life); Q=vec4(V,st,s); }`;
var DRAW = `#version 300 es
precision highp float; layout(location=0) in vec4 p; layout(location=1) in vec4 q;
uniform vec2 size; uniform float dpr, len, ref, thick, base, veil, still; uniform vec4 vis[2]; uniform vec3 ink, mark, seen, hot; out vec4 c; out vec2 e;
void main(){
  vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1); float sp=length(q.xy), m=q.z; vec2 n=sp>.5?q.xy/sp:vec2(1.,0.); bool hit=m>4.5&&m<5.5||m>6.5, held=m>.5&&m<4.5;
  bool stuck=m>2.5&&m<3.5; float L=clamp(sp*len,stuck?2.8:1.4,hit?30.:held?22.:26.), W=(hit?2.1:stuck?2.3:held?thick*1.6:thick)*(.75+.5*q.w); vec2 o=p.xy-n*L*k.x+vec2(-n.y,n.x)*(k.y-.5)*W;
  float fade=smoothstep(0.,.5,p.z)*(held||hit?1.:smoothstep(p.w,p.w-.8,p.z)); if(m>6.5) fade*=smoothstep(1.5,.5,p.z); float al=held?.92:hit?1.:base*(still+(1.-still)*smoothstep(.15,1.5,sp/ref))*(.35+.65*q.w);
  float in_=0.; for(int i=0;i<2;i++){ vec2 d=abs(p.xy-vis[i].xy)-vis[i].zw; in_=max(in_,smoothstep(4.,-4.,max(d.x,d.y))); } if(!hit) al*=mix(1.,mix(.07,1.25,in_),veil); if(held) al*=stuck?smoothstep(3.+5.*fract(sin(q.w*9.1)*43758.5453),2.4,p.z):smoothstep(8.,4.,p.z);
  c=vec4(hit?hot:held?(m>1.5?seen:mark):ink,al*fade); e=vec2(k.x,k.y); gl_Position=vec4(o.x/size.x*2.-1.,1.-o.y/size.y*2.,0.,1.); }`;
var INK = `#version 300 es
precision mediump float; in vec4 c; in vec2 e; out vec4 o; void main(){ float a=c.a*(1.-e.x)*smoothstep(0.,.3,e.y)*smoothstep(1.,.7,e.y); o=vec4(c.rgb*a,a); }`,
  NONE = `#version 300 es
precision mediump float; out vec4 o; void main(){ o=vec4(0.); }`;
/* A threat: events that happen to go in a circle. Each one drifts in with the current, turns red as it
     is drawn round, goes round a few times at the speed it came with, and drifts off again. There is no
     body to it, only the turning. Held under the pointer they turn yellow, one after the other. A link is
     a filament of the same points, running from one threat to the next. */
var WHIRL = `#version 300 es
precision highp float;
uniform vec2 size; uniform float t, thick; uniform int per, run; uniform vec4 w[6], m[6], ln[6]; uniform float bend[6]; uniform vec3 mark, deep, hot, ink; out vec4 c; out vec2 e;
const float TAU=6.2831853; float h(float n){ return fract(sin(n)*43758.5453); }
// in along a tangent, round, and out along a tangent: d is how far along that way it is
vec2 way(float d, float r, float a0, float tr, float in_, float arc){
  if(d<in_){ vec2 n=vec2(cos(a0),sin(a0)); return n*r-vec2(-n.y,n.x)*tr*(in_-d); }
  float a=a0+tr*min(d-in_,arc)/r; vec2 n=vec2(cos(a),sin(a)); return n*r+vec2(-n.y,n.x)*tr*max(0.,d-in_-arc);
}
vec2 bez(vec2 a, vec2 b, float k, float u){ vec2 d=b-a, n=vec2(-d.y,d.x)*k, p=a+d*.3+n, q=a+d*.7+n; float v=1.-u; return v*v*v*a+3.*v*v*u*p+3.*v*u*u*q+u*u*u*b; }
void main(){
  int id=gl_InstanceID; vec2 A, B; float al=0., W=thick; vec3 col=mark;
  if(id<per*6){
    int i=id/per; float n=float(id-i*per)+float(i)*.37; vec4 s=vec4(h(n*1.13+.3),h(n*2.71+1.1),h(n*3.17+2.3),h(n*4.93+3.7)); float R=w[i].z, tr=m[i].z;
    float r=R*(.12+.95*sqrt(s.y)+.75*pow(s.y,6.))*(1.+.05*sin(t*1.1+s.z*6.)), a0=-tr*1.5708+(s.z-.5)*1.1, in_=R*(.5+1.7*h(n*6.1)), off=R*(.5+2.2*h(n*7.7)), arc=TAU*r*max(1.,floor(R*(6.+7.*s.w)/(TAU*r)+.5)), all=in_+arc+off, d=fract(t*(R*2.1+34.*s.w)/all+s.x)*all;
    vec2 c0=w[i].xy-m[i].xy*.09*(r/R); A=c0+way(d,r,a0,tr,in_,arc); B=c0+way(max(0.,d-9.),r,a0,tr,in_,arc);
    float red=smoothstep(in_*.55,in_+R*.8,d)*smoothstep(all,in_+arc,d); al=smoothstep(0.,R*.6,d)*smoothstep(all,all-R*.7,d)*mix(.4,.95-.5*s.y*s.y*s.y,red)*smoothstep(h(n*8.3)*.8,h(n*8.3)*.8+.2,w[i].w);
    col=mix(ink,mix(h(n*3.9)>.72?deep:mark,hot,smoothstep(-.06,.06,m[i].w*1.12-.06-h(n*9.7))),red); W*=(.85+.4*h(n*5.3))*(1.+.45*m[i].w); al=mix(al,min(1.,al*1.3),m[i].w);
  } else {
    int k=id-per*6, i=k/run; float n=float(k-i*run)+float(i)*.61; vec4 L=ln[i], s=vec4(h(n*1.31+.7),h(n*2.17+1.9),h(n*3.71+.4),h(n*5.11+2.2)); if(L.w>=L.z||i>5){ gl_Position=vec4(2.,2.,0.,1.); c=vec4(0.); e=vec2(0.); return; }
    vec4 a=w[int(L.x)], b=w[int(L.y)]; float len=max(60.,length(b.xy-a.xy)), sp=(120.+60.*s.y)/len, u=fract(t*sp+s.x), j=(s.z-.5)*2., off=j*j*j*(9.-5.*sin(u*3.1416))+sin(u*7.+t*1.3+s.w)*2.2;
    vec2 p=bez(a.xy,b.xy,bend[i],u), q=bez(a.xy,b.xy,bend[i],max(0.,u-.012)), d=normalize(p-q+vec2(1e-4)); A=p+vec2(-d.y,d.x)*off; B=A-d*(6.+7.*s.w);
    al=.9*smoothstep(L.w,L.w+.04,u)*smoothstep(L.z,L.z-.02,u)*smoothstep(0.,.04,u)*smoothstep(1.,.96,u); col=s.y>.8?deep:mark; W*=.95;
  }
  vec2 d=A-B; float L=length(d); d=L>.01?d/L:vec2(1.,0.); L=clamp(L,1.6,13.); vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1), o=A-d*L*k.x+vec2(-d.y,d.x)*(k.y-.5)*W;
  c=vec4(col,al); e=k; gl_Position=vec4(o.x/size.x*2.-1.,1.-o.y/size.y*2.,0.,1.); }`;
function hex(s) {
  var n = parseInt(s.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/* a stable-fluids solver on a coarse grid. Speeds are in CSS pixels a second. */
function Fluid(W, H, cell, U) {
  var nx = Math.max(24, Math.round(W / cell)),
    ny = Math.max(16, Math.round(H / cell)),
    n = nx * ny,
    u = new Float32Array(n).fill(U),
    v = new Float32Array(n),
    a = new Float32Array(n),
    b = new Float32Array(n),
    pr = new Float32Array(n),
    dv = new Float32Array(n),
    solid = new Uint8Array(n),
    /* the cells on the four sides of each, where a bank gives back the cell itself */
    side = new Int32Array(n * 4),
    free = true,
    /* the part of each row that touches a bank, from one column to another; none when they cross */
    from = new Int32Array(ny).fill(nx),
    to = new Int32Array(ny).fill(-1),
    was0 = new Int32Array(ny),
    was1 = new Int32Array(ny),
    out = new Float32Array(n * 4),
    cx = W / nx,
    cy = H / ny;
  function step(dt, forces) {
    var i, j, k, it;
    forces(u, v, nx, ny, cx, cy, dt);
    for (j = 0; j < ny; j++)
      for (i = 0, k = j * nx; i < nx; i++, k++) {
        if (solid[k]) {
          a[k] = b[k] = 0;
          continue;
        }
        var x = i - (dt * u[k]) / cx,
          y = j - (dt * v[k]) / cy;
        x = x < 0 ? 0 : x > nx - 1.001 ? nx - 1.001 : x;
        y = y < 0 ? 0 : y > ny - 1.001 ? ny - 1.001 : y;
        var x0 = x | 0,
          y0 = y | 0,
          fx = x - x0,
          fy = y - y0,
          q = y0 * nx + x0;
        a[k] = (u[q] * (1 - fx) + u[q + 1] * fx) * (1 - fy) + (u[q + nx] * (1 - fx) + u[q + nx + 1] * fx) * fy;
        b[k] = (v[q] * (1 - fx) + v[q + 1] * fx) * (1 - fy) + (v[q + nx] * (1 - fx) + v[q + nx + 1] * fx) * fy;
      }
    var z = u;
    u = a;
    a = z;
    z = v;
    v = b;
    b = z;
    for (j = 0; j < ny; j++) {
      u[j * nx] = solid[j * nx] ? 0 : U;
      v[j * nx] = 0;
    }
    for (i = 0; i < nx; i++) {
      v[i] = 0;
      v[(ny - 1) * nx + i] = 0;
    }
    for (j = 1; j < ny - 1; j++)
      for (i = 1, k = j * nx + 1; i < nx - 1; i++, k++)
        dv[k] = solid[k]
          ? 0
          : -0.5 *
            ((solid[k + 1] ? 0 : u[k + 1]) -
              (solid[k - 1] ? 0 : u[k - 1]) +
              (solid[k + nx] ? 0 : v[k + nx]) -
              (solid[k - nx] ? 0 : v[k - nx]));
    /* Eighteen rounds over every cell are most of the work of a step. A cell waits for the one on its left, so
       a processor can do little at once in one row. Three rounds therefore run together, each two rows behind the
       one before it: there it finds the same numbers as if it had waited for that round to end. */
    for (it = 0; it < 18; it += 3)
      for (j = 1; j < ny + 3; j++) {
        if (j > 4 && j < ny - 1 && to[j] < 0 && to[j - 2] < 0 && to[j - 4] < 0) three(j * nx + 1);
        else for (i = j; i > j - 6; i -= 2) if (i > 0 && i < ny - 1) one(i);
        for (i = j; i > j - 6; i -= 2) if (i > 0 && i < ny - 1) rim(i);
      }
    /* the corners */
    pr[0] = pr[nx];
    pr[nx - 1] = pr[(ny - 1) * nx + nx - 1] = 0;
    pr[(ny - 1) * nx] = pr[(ny - 2) * nx];
    var top = U * 6;
    for (j = 1; j < ny - 1; j++)
      for (i = 1, k = j * nx + 1; i < nx - 1; i++, k++)
        if (solid[k]) {
          u[k] = v[k] = 0;
        } else {
          u[k] -= 0.5 * (pr[side[k * 4 + 1]] - pr[side[k * 4]]);
          v[k] -= 0.5 * (pr[side[k * 4 + 3]] - pr[side[k * 4 + 2]]);
          var m = u[k] * u[k] + v[k] * v[k];
          if (m > top * top) {
            m = top / Math.sqrt(m);
            u[k] *= m;
            v[k] *= m;
          }
        }
    for (j = 0; j < ny; j++) u[j * nx + nx - 1] = Math.max(U * 0.2, u[j * nx + nx - 2]);
  }
  /* a row. Open water adds up its neighbours, and only next to a bank are they looked up */
  function one(j) {
    var row = j * nx;
    if (to[j] < 0) return open(row + 1, row + nx - 1);
    open(row + 1, row + from[j]);
    for (var k = row + from[j], end = row + to[j]; k <= end; k++) {
      if (solid[k]) continue;
      var m = k * 4,
        old = pr[k];
      pr[k] = old + ((pr[side[m]] + pr[side[m + 1]] + pr[side[m + 2]] + pr[side[m + 3]] + dv[k]) * 0.25 - old) * 1.6;
    }
    open(row + to[j] + 1, row + nx - 1);
  }
  /* open water, from one cell up to another in the same row */
  function open(k, end) {
    var left = pr[k - 1];
    for (; k < end; k++) {
      var was = pr[k];
      left = pr[k] = was + ((left + pr[k + 1] + pr[k - nx] + pr[k + nx] + dv[k]) * 0.25 - was) * 1.6;
    }
  }
  /* open water: the row that starts at `k`, the one two above it and the one four above it */
  function three(k) {
    var p = pr,
      d = dv,
      w = nx,
      a = p[k - 1],
      b = p[k - 2 * w - 1],
      c = p[k - 4 * w - 1],
      wa = p[k],
      wb = p[k - 2 * w],
      wc = p[k - 4 * w];
    for (var end = k + w - 2; k < end; k++) {
      var m = k - 2 * w,
        n = k - 4 * w,
        ra = p[k + 1],
        rb = p[m + 1],
        rc = p[n + 1];
      p[k] = a = wa + ((a + ra + p[k - w] + p[k + w] + d[k]) * 0.25 - wa) * 1.6;
      p[m] = b = wb + ((b + rb + p[m - w] + p[m + w] + d[m]) * 0.25 - wb) * 1.6;
      p[n] = c = wc + ((c + rc + p[n - w] + p[n + w] + d[n]) * 0.25 - wc) * 1.6;
      wa = ra;
      wb = rb;
      wc = rc;
    }
  }
  /* the cells at the ends of a row, and the row beyond the first and the last */
  function rim(j) {
    var row = j * nx,
      i;
    pr[row] = pr[row + 1];
    pr[row + nx - 1] = 0;
    if (j === 1) for (i = 1; i < nx - 1; i++) pr[i] = pr[i + nx];
    if (j === ny - 2) for (i = 1; i < nx - 1; i++) pr[row + nx + i] = pr[row + i];
  }
  /* the four sides of the cells of a row, from one column to another */
  function sides(j, i, end) {
    for (var k = j * nx + i; i <= end; i++, k++) {
      side[k * 4] = solid[k - 1] ? k : k - 1;
      side[k * 4 + 1] = solid[k + 1] ? k : k + 1;
      side[k * 4 + 2] = solid[k - nx] ? k : k - nx;
      side[k * 4 + 3] = solid[k + nx] ? k : k + nx;
    }
  }
  for (var j0 = 1; j0 < ny - 1; j0++) sides(j0, 1, nx - 2);
  /* call it after `solid` changes */
  function shore() {
    var i, j, k;
    for (j = 0; j < ny; j++) {
      was0[j] = from[j];
      was1[j] = to[j];
      from[j] = nx;
      to[j] = -1;
    }
    free = true;
    for (j = 0, k = 0; j < ny; j++)
      for (i = 0; i < nx; i++, k++) {
        if (!solid[k]) continue;
        free = false;
        for (var n = Math.max(1, j - 1); n <= Math.min(ny - 2, j + 1); n++) {
          if (i - 1 < from[n]) from[n] = Math.max(1, i - 1);
          if (i + 1 > to[n]) to[n] = Math.min(nx - 2, i + 1);
        }
      }
    for (j = 1; j < ny - 1; j++) sides(j, Math.min(from[j], was0[j]), Math.max(to[j], was1[j]));
  }
  function pack() {
    for (var k = 0; k < n; k++) {
      out[k * 4] = u[k];
      out[k * 4 + 1] = v[k];
      out[k * 4 + 2] = solid[k];
    }
    return out;
  }
  function at(x, y) {
    var i = Math.max(0, Math.min(nx - 1, (x / cx) | 0)),
      j = Math.max(0, Math.min(ny - 1, (y / cy) | 0)),
      k = j * nx + i;
    return [u[k], v[k]];
  }
  return { nx: nx, ny: ny, cx: cx, cy: cy, solid: solid, shore: shore, open: () => free, step: step, pack: pack, at: at };
}

function Stream(canvas, o) {
  var gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  function program(vs, fs, out) {
    var P = gl.createProgram(),
      U = {};
    [
      [35633, vs],
      [35632, fs],
    ].forEach(function (x) {
      var s = gl.createShader(x[0]);
      gl.shaderSource(s, x[1]);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, 35713)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(P, s);
    });
    if (out) gl.transformFeedbackVaryings(P, out, 35980);
    gl.linkProgram(P);
    if (!gl.getProgramParameter(P, 35714)) throw new Error(gl.getProgramInfoLog(P));
    for (var i = 0, n = gl.getProgramParameter(P, 35718); i < n; i++) {
      var m = gl.getActiveUniform(P, i).name;
      U[m.replace('[0]', '')] = gl.getUniformLocation(P, m);
    }
    return { p: P, u: U };
  }
  var MV,
    DR,
    WH,
    bare,
    WU = [new Float32Array(24), new Float32Array(24), new Float32Array(24), new Float32Array(6)],
    N = o.count,
    W = 0,
    H = 0,
    dpr = 1,
    T = 5,
    U = o.speed || 60,
    fluid = null,
    tex,
    room = null,
    tf,
    cur = 0,
    bufs,
    sim,
    vis,
    push = [],
    acc = 0,
    shown = 1,
    SRC = new Float32Array(18);
  var S = {
      foe: [0, 0, 0],
      ptr: [0, 0, 0],
      src: [
        [0, 0, 0],
        [0, 0, 0],
      ],
      lens: [0, 0, 0, 0],
      fields: [],
      vis: [
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
      veil: 0,
      gate: [0, 0, 0, 0],
      sink: [
        [0, 0, 0],
        [0, 0, 0],
      ],
      whirls: [],
      links: [],
      sag: 0,
      dir: 1,
    },
    G = JSON.parse(JSON.stringify(S));
  /* all that lives on the graphics card */
  function build() {
    MV = program(MOVE, NONE, ['P', 'Q']);
    DR = program(DRAW, INK);
    WH = o.whirl ? program(WHIRL, INK) : null;
    bare = gl.createVertexArray();
    tex = gl.createTexture();
    tf = gl.createTransformFeedback();
    room = bufs = sim = vis = null;
    cur = 0;
    gl.bindTexture(3553, tex);
    gl.texParameteri(3553, 10241, 9729);
    gl.texParameteri(3553, 10240, 9729);
    gl.texParameteri(3553, 10242, 33071);
    gl.texParameteri(3553, 10243, 33071);
  }
  build();
  /* a phone takes the graphics card back when the reader leaves for another app. Without
     preventDefault the browser never returns it, and the water stays blank. */
  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
  });
  canvas.addEventListener('webglcontextrestored', function () {
    build();
    if (!fluid) return;
    seed();
    if (o.restored) o.restored();
  });
  function seed() {
    var d = new Float32Array(N * 8),
      i;
    for (i = 0; i < N; i++) {
      var k = i * 8;
      d[k] = Math.random() * W;
      d[k + 1] = Math.random() * H;
      d[k + 2] = Math.random() * 6;
      d[k + 3] = 3 + Math.random() * 6;
      d[k + 4] = U;
      d[k + 7] = Math.random();
    }
    function vao(b, div) {
      var v = gl.createVertexArray();
      gl.bindVertexArray(v);
      gl.bindBuffer(34962, b);
      [0, 1].forEach(function (a) {
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a, 4, 5126, false, 32, a * 16);
        gl.vertexAttribDivisor(a, div);
      });
      return v;
    }
    if (!bufs) {
      bufs = [0, 1].map(function () {
        return gl.createBuffer();
      });
    }
    bufs.forEach(function (b) {
      gl.bindBuffer(34962, b);
      gl.bufferData(34962, d, 35050);
    });
    if (!sim) {
      sim = bufs.map(function (b) {
        return vao(b, 0);
      });
      vis = bufs.map(function (b) {
        return vao(b, 1);
      });
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(34962, null);
  }
  /* the banks: whatever the page asks to keep clear, drawn once at the grid's size */
  function banks() {
    if (!fluid || !o.banks) return;
    var c = document.createElement('canvas');
    c.width = fluid.nx;
    c.height = fluid.ny;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.scale(fluid.nx / W, fluid.ny / H);
    g.fillStyle = '#000';
    o.banks(g, W, H);
    var d = g.getImageData(0, 0, c.width, c.height).data;
    for (var i = 0; i < fluid.solid.length; i++) fluid.solid[i] = d[i * 4 + 3] > 120 ? 1 : 0;
    fluid.shore();
  }
  function size() {
    var r = canvas.getBoundingClientRect(),
      d = Math.min(devicePixelRatio || 1, 2);
    if (!r.width || !r.height) return false;
    var w = Math.round(r.width),
      h = Math.round(r.height);
    if (w === W && h === H && d === dpr && fluid) {
      banks();
      return true;
    }
    W = w;
    H = h;
    dpr = d;
    canvas.width = Math.round(W * d);
    canvas.height = Math.round(H * d);
    fluid = Fluid(W, H, Math.max(o.cell || 9, Math.sqrt((W * H) / 13000)), U);
    banks();
    seed();
    // the current finds its way round the banks; open water has nothing to find
    if (!fluid.open()) for (var i = 0; i < 40; i++) fluid.step(0.05, forces);
    return true;
  }
  function forces(u, v, nx, ny, cx, cy, dt) {
    var i, j, k;
    /* what stands in the water: a threat stirs it, an objective slows it, a rule holds it back */
    S.fields.forEach(function (p) {
      var R = p.r,
        tall = p.y1 || p.y,
        x0 = Math.max(1, ((p.x - R * 2) / cx) | 0),
        x1 = Math.min(nx - 2, ((p.x + R * 2) / cx) | 0),
        y0 = Math.max(1, ((p.y - R * 2) / cy) | 0),
        y1 = Math.min(ny - 2, ((tall + R * 2) / cy) | 0);
      for (j = y0; j <= y1; j++)
        for (i = x0; i <= x1; i++) {
          var px = (i + 0.5) * cx,
            py = (j + 0.5) * cy,
            dx = px - p.x,
            dy = py < p.y ? py - p.y : py > tall ? py - tall : 0,
            m = Math.hypot(dx, dy),
            g = Math.exp((-m * m) / (R * R));
          k = j * nx + i;
          if (p.spin) {
            u[k] += (-dy / (m + 1)) * p.spin * g * dt;
            v[k] += (dx / (m + 1)) * p.spin * g * dt;
          }
          if (p.slow) {
            var f = Math.exp(-p.slow * g * dt);
            u[k] *= f;
            v[k] *= p.y1 ? 1 : f;
          }
        }
    });
    push.forEach(function (p) {
      var R = p.r,
        x0 = Math.max(1, ((p.x - R * 2) / cx) | 0),
        x1 = Math.min(nx - 2, ((p.x + R * 2) / cx) | 0),
        y0 = Math.max(1, ((p.y - R * 2) / cy) | 0),
        y1 = Math.min(ny - 2, ((p.y + R * 2) / cy) | 0);
      for (j = y0; j <= y1; j++)
        for (i = x0; i <= x1; i++) {
          var dx = (i + 0.5) * cx - p.x,
            dy = (j + 0.5) * cy - p.y,
            g = Math.exp(-(dx * dx + dy * dy) / (R * R));
          k = j * nx + i;
          if (p.spin) {
            var r = Math.hypot(dx, dy) + 1;
            u[k] += (-dy / r) * p.spin * g;
            v[k] += (dx / r) * p.spin * g;
          } else {
            u[k] += (p.vx - u[k]) * g * p.k;
            v[k] += (p.vy - v[k]) * g * p.k;
          }
        }
    });
    push = [];
  }
  function mix(a, b, k) {
    return a + (b - a) * k;
  }
  function step(dt) {
    T += dt;
    var k = 1 - Math.exp(-dt * 2.6);
    S.dir = mix(S.dir, G.dir, k);
    S.veil = mix(S.veil, G.veil, k);
    S.foe = G.foe;
    S.ptr = G.ptr;
    S.src = G.src;
    S.lens = G.lens;
    S.fields = G.fields;
    S.vis = G.vis;
    S.sink = G.sink;
    S.gate = G.gate;
    S.pile = G.pile;
    S.sag = G.sag;
    S.whirls = G.whirls;
    S.links = G.links;
    acc += dt;
    if (acc > 1 / 40) {
      fluid.step(Math.min(acc, 0.05), forces);
      acc = 0;
      gl.bindTexture(3553, tex);
      // the same room on the card is filled again until the grid has another size
      if (room === fluid) gl.texSubImage2D(3553, 0, 0, 0, fluid.nx, fluid.ny, 6408, 5126, fluid.pack());
      else gl.texImage2D(3553, 0, 34842, fluid.nx, fluid.ny, 0, 6408, 5126, fluid.pack());
      room = fluid;
    }
    var u = MV.u;
    gl.useProgram(MV.p);
    gl.bindTexture(3553, tex);
    gl.uniform1i(u.field, 0);
    gl.uniform2f(u.size, W, H);
    gl.uniform1f(u.dt, dt);
    gl.uniform1f(u.t, T);
    gl.uniform1f(u.dir, S.dir);
    gl.uniform3fv(u.foe, S.foe);
    gl.uniform3fv(u.ptr, S.ptr);
    for (var q = 0; q < 6; q++) for (var z = 0; z < 3; z++) SRC[q * 3 + z] = S.src[q] ? S.src[q][z] : 0;
    gl.uniform3fv(u.src, SRC);
    gl.uniform1f(u.give, o.give || 0.16);
    gl.uniform1f(u.pile, S.pile || 0);
    gl.uniform1f(u.sag, S.sag || 0);
    gl.uniform4fv(u.lens, S.lens);
    gl.uniform4fv(u.gate, S.gate);
    gl.uniform3fv(u.sink, S.sink[0].concat(S.sink[1]));
    gl.bindVertexArray(sim[cur]);
    gl.bindTransformFeedback(36386, tf);
    gl.bindBufferBase(35982, 0, bufs[1 - cur]);
    gl.enable(35977);
    gl.beginTransformFeedback(0);
    gl.drawArrays(0, 0, (N * shown) | 0);
    gl.endTransformFeedback();
    gl.disable(35977);
    gl.bindBufferBase(35982, 0, null);
    gl.bindTransformFeedback(36386, null);
    cur = 1 - cur;
    gl.bindVertexArray(null);
  }
  function draw() {
    var u = DR.u;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(16384);
    gl.enable(3042);
    gl.blendFunc(1, 771);
    gl.useProgram(DR.p);
    gl.uniform2f(u.size, W, H);
    gl.uniform1f(u.dpr, dpr);
    gl.uniform1f(u.len, o.len || 0.16);
    gl.uniform1f(u.ref, U);
    gl.uniform1f(u.still, o.still || 0.18);
    gl.uniform1f(u.veil, S.veil);
    gl.uniform4fv(u.vis, S.vis[0].concat(S.vis[1]));
    gl.uniform1f(u.thick, o.thick || 1.1);
    gl.uniform1f(u.base, o.alpha || 0.8);
    gl.uniform3fv(u.ink, hex(o.ink));
    gl.uniform3fv(u.mark, hex(o.mark));
    gl.uniform3fv(u.hot, hex(o.hot));
    gl.uniform3fv(u.seen, hex(o.seen || o.hot));
    gl.bindVertexArray(vis[cur]);
    gl.drawArraysInstanced(5, 0, 4, (N * shown) | 0);
    gl.bindVertexArray(null);
    whirls();
  }
  function whirls() {
    if (!WH || !S.whirls.length) return;
    var u = WH.u,
      i,
      per = o.whirl,
      run = o.run || 260;
    WU.forEach(function (a) {
      a.fill(0);
    });
    for (i = 0; i < 6; i++) WU[2][i * 4 + 3] = 9;
    S.whirls.forEach(function (w, i) {
      WU[0].set([w.x, w.y, w.r, w.on], i * 4);
      WU[1].set([w.vx || 0, w.vy || 0, w.turn || 1, w.hot || 0], i * 4);
    });
    S.links.forEach(function (l, i) {
      WU[2].set([l.a, l.b, l.head, l.tail], i * 4);
      WU[3][i] = l.bend || 0;
    });
    gl.useProgram(WH.p);
    gl.uniform2f(u.size, W, H);
    gl.uniform1f(u.t, T);
    gl.uniform1f(u.thick, (o.thick || 1.1) * 1.35);
    gl.uniform1i(u.per, per);
    gl.uniform1i(u.run, run);
    gl.uniform4fv(u.w, WU[0]);
    gl.uniform4fv(u.m, WU[1]);
    gl.uniform4fv(u.ln, WU[2]);
    gl.uniform1fv(u.bend, WU[3]);
    gl.uniform3fv(u.mark, hex(o.mark));
    gl.uniform3fv(u.ink, hex(o.ink));
    gl.uniform3fv(u.deep, hex(o.deep || o.mark));
    gl.uniform3fv(u.hot, hex(o.caught || o.hot));
    gl.bindVertexArray(bare);
    gl.drawArraysInstanced(5, 0, 4, per * 6 + run * 6);
    gl.bindVertexArray(null);
  }
  return {
    size: size,
    step: step,
    draw: draw,
    banks: banks,
    set: function (g, now) {
      Object.assign(G, g);
      if (now) {
        S = JSON.parse(JSON.stringify(G));
      }
    },
    push: function (x, y, vx, vy, r, k) {
      push.push({ x: x, y: y, vx: vx, vy: vy, r: r || 46, k: k || 0.5 });
    },
    twist: function (x, y, s, r) {
      push.push({ x: x, y: y, spin: s, r: r || 60 });
    },
    at: function (x, y) {
      return fluid ? fluid.at(x, y) : [0, 0];
    },
    thin: function () {
      shown = Math.max(0.4, shown - 0.2);
    },
    get w() {
      return W;
    },
    get h() {
      return H;
    },
  };
}

export { Stream };

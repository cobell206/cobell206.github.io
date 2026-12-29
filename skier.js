// A cartoon skier in a 2D wind tunnel, solved live on the GPU.
// The air is a lattice Boltzmann solver (D2Q9, regularized collision, Smagorinsky eddy viscosity). The drawing of the
// skier is also the solid: the same shapes are rasterized onto the grid, and air bounces back off them. The snow moves
// with the wind, as it does past a skier. Smoke is released upstream and carried by the solved velocity.

const WIND = 0.085, VISCOSITY = 0.0075, TILT = -9 * Math.PI / 180, GROUND = 44, ASPECT = 2;

// joints in skier units: feet at the origin, x forward is negative (downhill is to the left), y up
const TUCK = { ankle: [0, 9], knee: [-17, 28], hip: [15, 37], shoulder: [-19, 53], head: [-35, 63], elbow: [-31, 32], hand: [-55, 41], pole: [30, 39] };
const STAND = { ankle: [0, 9], knee: [-10, 31], hip: [5, 55], shoulder: [-4, 87], head: [-9, 108], elbow: [-21, 71], hand: [-37, 78], pole: [-27, 5] };
const mix = (t) => Object.fromEntries(Object.keys(TUCK).map((k) => [k, TUCK[k].map((v, i) => v + (STAND[k][i] - v) * t)]));

// Draws the skier with feet at the origin, y up. solid: one flat color, without the poles (thinner than a cell).
export function drawSkier(g, t, solid) {
  const j = mix(t);
  g.lineCap = g.lineJoin = 'round';
  const line = (pts, w, c, dx = 0, dy = 0) => {
    g.strokeStyle = solid || c; g.lineWidth = w; g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy))); g.stroke();
  };
  const along = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const ski = (c, dx, dy) => {
    g.strokeStyle = solid || c; g.lineWidth = 3.4; g.beginPath();
    g.moveTo(50 + dx, 2.2 + dy); g.lineTo(-52 + dx, 2.2 + dy); g.quadraticCurveTo(-66 + dx, 2.4 + dy, -73 + dx, 10 + dy); g.stroke();
  };
  const leg = (dx, dy, pant, boot) => {
    line([j.hip, j.knee], 17, pant, dx, dy); line([j.knee, j.ankle], 13.5, pant, dx, dy);
    line([along(j.ankle, j.knee, 0.3), j.ankle, [-7, 8.5]], 11.5, boot, dx, dy);
  };
  const pole = (dx, dy) => { if (!solid) { line([j.hand, j.pole], 1.7, '#e8edf0', dx, dy); const b = along(j.pole, j.hand, 0.1); line([along(b, j.hand, 0.03), b], 6, '#14342c', dx, dy); } };
  // far side, a little up and ahead
  ski('#b9862c', -6, 3.5); pole(-5, 4); leg(-6, 3.5, '#123f49', '#0d2229');
  line([j.shoulder, j.elbow, j.hand], 10, '#b8451a', -5, 4);
  // near side
  ski('#f5b942', 0, 0); leg(0, 0, '#1d6474', '#17323b');
  line([along(j.hip, j.shoulder, 0.02), along(j.hip, j.shoulder, 0.5), j.shoulder], 25, '#f0682a');
  if (!solid) {
    const a = along(j.hip, j.shoulder, 0.3), b = along(j.hip, j.shoulder, 0.42);
    g.save(); const n = Math.atan2(j.shoulder[1] - j.hip[1], j.shoulder[0] - j.hip[0]);
    g.translate(...along(a, b, 0.5)); g.rotate(n); g.fillStyle = '#fff3df'; g.fillRect(-3, -12.4, 6, 24.8); g.restore();
  }
  // head: neck gaiter, helmet, goggles
  line([j.shoulder, j.head], 12, '#17323b');
  const lean = -0.5 + 0.42 * t;
  g.save(); g.translate(...j.head); g.rotate(-lean);
  g.fillStyle = solid || '#f7cfa6'; g.beginPath(); g.arc(-4, -4.5, 10.5, 0, 7); g.fill();
  g.fillStyle = solid || '#fbf7ec'; g.beginPath(); g.arc(1, 1.5, 15.5, -0.62, Math.PI - 0.02); g.quadraticCurveTo(-15, -3, -11, -2); g.lineTo(3, -5); g.quadraticCurveTo(8, -13, 13.6, -7.5); g.fill();
  if (!solid) {
    g.fillStyle = '#f0682a'; g.beginPath(); g.arc(1, 1.5, 15.5, 1.15, 1.72); g.lineTo(-0.6, 9.6); g.arc(1, 1.5, 8.2, 1.72, 1.15, true); g.fill();
    g.strokeStyle = '#17323b'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(-8, 0.4); g.lineTo(15, -1.5); g.stroke();
    g.fillStyle = '#17323b'; g.beginPath(); g.roundRect(-17.6, -6.4, 12.4, 11.2, 4.6); g.fill();
    const l = g.createLinearGradient(-16, 4, -7, -5); l.addColorStop(0, '#ffd98a'); l.addColorStop(0.45, '#ff7a45'); l.addColorStop(1, '#7a2f7e');
    g.fillStyle = l; g.beginPath(); g.roundRect(-16.4, -5, 10, 8.4, 3.6); g.fill();
    g.strokeStyle = '#8a4a2a'; g.lineWidth = 1.3; g.beginPath(); g.arc(-9.5, -9.2, 3, 0.2 + Math.PI, 1.75 * Math.PI); g.stroke();
  }
  g.restore();
  // near arm and pole, over the body
  pole(0, 0);
  line([j.shoulder, j.elbow], 12, '#d9541c'); line([j.elbow, j.hand], 10, '#d9541c');
  line([along(j.hand, j.elbow, 0.1), j.hand], 11.5, '#17323b');
}

const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
const vec2 c[9]=vec2[9](vec2(0),vec2(1,0),vec2(0,1),vec2(-1,0),vec2(0,-1),vec2(1,1),vec2(-1,1),vec2(-1,-1),vec2(1,-1));
const float w[9]=float[9](4./9.,1./9.,1./9.,1./9.,1./9.,1./36.,1./36.,1./36.,1./36.);
const int op[9]=int[9](0,3,4,1,2,7,8,5,6);
`;
// distributions are stored as their difference from rest (f - w), which keeps half floats accurate enough on phones
const STEP = HEAD + `
uniform sampler2D A,B,C,solid;uniform ivec2 N;uniform float U,nu,ground;uniform bool start;
layout(location=0) out vec4 a;layout(location=1) out vec4 b;layout(location=2) out vec4 d;
float get(int i,ivec2 p){return i<4?texelFetch(A,p,0)[i]:i<8?texelFetch(B,p,0)[i-4]:texelFetch(C,p,0).x;}
float eq(int i,float r,vec2 u){float q=3.*dot(c[i],u);return w[i]*(r+(1.+r)*(q+.5*q*q-1.5*dot(u,u)));}
bool snow(ivec2 p){return float(p.y)<ground;}
bool body(ivec2 p){return texelFetch(solid,p,0).r>.5;}
void put(float f[9],float r,vec2 u){a=vec4(f[0],f[1],f[2],f[3]);b=vec4(f[4],f[5],f[6],f[7]);d=vec4(f[8],r,u);}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);float f[9];
 if(snow(p)||body(p)){for(int i=0;i<9;i++)f[i]=0.;put(f,0.,snow(p)?vec2(U,0):vec2(0));return;}
 if(start||p.x==0||p.y==N.y-1){for(int i=0;i<9;i++)f[i]=eq(i,0.,vec2(U,0));put(f,0.,vec2(U,0));return;}
 ivec2 o=p;if(p.x==N.x-1)o.x--;                       // outlet: what the cell before it has
 float r=0.;vec2 u=vec2(0);
 for(int i=0;i<9;i++){ivec2 s=o-ivec2(c[i]);
  if(snow(s))f[i]=get(op[i],o)+6.*w[i]*c[i].x*U;      // off the snow, which moves with the wind
  else if(body(s))f[i]=get(op[i],o);                  // off the skier
  else f[i]=get(i,s);
  r+=f[i];u+=f[i]*c[i];}
 u/=1.+r;
 float m=length(u);if(m>.32)u*=.32/m;r=clamp(r,-.3,.3);
 vec3 P=vec3(0);for(int i=0;i<9;i++){float n=f[i]-eq(i,r,u);P+=n*vec3(c[i].x*c[i].x,c[i].y*c[i].y,c[i].x*c[i].y);}
 float t0=3.*nu+.5,S=sqrt(P.x*P.x+P.y*P.y+2.*P.z*P.z),t=.5*(t0+sqrt(t0*t0+18.*1.41421*.04*S/(1.+r)));
 t+=.5*smoothstep(float(N.x)*.88,float(N.x),float(p.x))+.3*smoothstep(float(N.y)*.9,float(N.y),float(p.y));   // sponges, so eddies and sound leave quietly
 for(int i=0;i<9;i++){vec3 q=vec3(c[i].x*c[i].x-1./3.,c[i].y*c[i].y-1./3.,c[i].x*c[i].y);
  f[i]=eq(i,r,u)+(1.-1./t)*4.5*w[i]*(q.x*P.x+q.y*P.y+2.*q.z*P.z);}
 put(f,r,u);}`;
const VEL = `
vec2 vel(vec2 x){x=clamp(x-.5,vec2(0),vec2(N)-1.001);ivec2 i=ivec2(x);vec2 f=x-vec2(i);
 return mix(mix(texelFetch(C,i,0).zw,texelFetch(C,i+ivec2(1,0),0).zw,f.x),mix(texelFetch(C,i+ivec2(0,1),0).zw,texelFetch(C,i+ivec2(1),0).zw,f.x),f.y);}`;
const SMOKE = HEAD + `
uniform sampler2D C,D,solid;uniform ivec2 N;uniform vec2 M;uniform float dt,ground;out vec4 o;` + VEL + `
vec4 cubic(vec2 uv){vec2 x=uv*M-.5,i=floor(x),f=x-i;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),s=w1+w2;
 vec2 a=(i-.5)/M,b=(i+.5+w2/s)/M,e=(i+2.5)/M;vec4 r=texture(D,vec2(b.x,b.y))*s.x*s.y+texture(D,vec2(a.x,b.y))*w0.x*s.y+texture(D,vec2(e.x,b.y))*w3.x*s.y+texture(D,vec2(b.x,a.y))*s.x*w0.y+texture(D,vec2(b.x,e.y))*s.x*w3.y;
 float k=s.x*s.y+w0.x*s.y+w3.x*s.y+s.x*w0.y+s.x*w3.y;return clamp(r/k,0.,1.);}
void main(){vec2 k=vec2(N)/M,x=gl_FragCoord.xy*k;
 if(texelFetch(solid,ivec2(x),0).r>.5||x.y<ground){o=vec4(0);return;}
 vec2 h=x-.5*dt*vel(x);vec2 s=x-dt*vel(h);o=cubic(s/vec2(N))*.9982;
 if(s.x<2.5){float y=(x.y-ground)/11.5,q=abs(fract(y)-.5);float d=1.-smoothstep(.12,.30,q);o=vec4(d,d*mod(floor(y),2.),0,1);}}`;
const SHOW = HEAD + `
uniform sampler2D C,D,solid;uniform ivec2 N;uniform vec2 R,at;uniform float U,ground,tilt,zoom;out vec4 o;` + VEL + `
float rnd(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float ns(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+1.),f.x),f.y);}
void main(){vec2 s=(gl_FragCoord.xy-.5*R)*zoom;float k=cos(tilt),n=sin(tilt);vec2 x=at+vec2(k*s.x-n*s.y,n*s.x+k*s.y),v=gl_FragCoord.xy/R;
 vec3 sky=mix(vec3(.055,.20,.215),vec3(.018,.075,.10),smoothstep(0.,1.,v.y))+vec3(.05,.10,.10)*exp(-3.2*length((v-vec2(.3,.62))*vec2(1.3,1.)));
 if(x.y<ground){float d=ground-x.y;vec3 g=mix(vec3(.93,.97,1.),vec3(.50,.68,.76),smoothstep(0.,60.,d+8.*ns(x*.05)));g-=.05*ns(x*vec2(.06,.5));g+=.05*step(.985,rnd(floor(x*1.6)));o=vec4(g,1);return;}
 vec2 q=clamp(x,vec2(1),vec2(N)-1.);vec2 u=vel(q);vec4 D0=texture(D,q/vec2(N));
 float sp=length(u)/U,curl=.5*(vel(q+vec2(3,0)).y-vel(q-vec2(3,0)).y-vel(q+vec2(0,3)).x+vel(q-vec2(0,3)).x)/U;
 vec3 slow=vec3(1.,.42,.18),mid=vec3(.62,.93,.88),fast=vec3(1.,.95,.72);
 vec3 col=mix(slow,mid,smoothstep(.15,.95,sp));col=mix(col,fast,smoothstep(1.08,1.45,sp));
 float den=smoothstep(.06,.95,D0.r);
 vec2 e=1.6/vec2(N),gr=vec2(texture(D,(q/vec2(N))+vec2(e.x,0)).r-texture(D,(q/vec2(N))-vec2(e.x,0)).r,texture(D,(q/vec2(N))+vec2(0,e.y)).r-texture(D,(q/vec2(N))-vec2(0,e.y)).r);
 vec3 nr=normalize(vec3(-gr*1.5,.75));float lit=max(dot(nr,normalize(vec3(-.45,.75,.6))),0.),gl=pow(max(dot(nr,normalize(vec3(-.3,.55,.9))),0.),24.);
 vec3 l=sky+col*den*(.22+.62*lit)+vec3(1.)*gl*den*.22;
 l+=vec3(1.,.36,.14)*smoothstep(.03,.30,curl)*.30+vec3(.08,.55,.62)*smoothstep(.03,.30,-curl)*.30;
 l+=vec3(.6,.8,.85)*.10*exp(-(x.y-ground)*.12);
 o=vec4(1.-exp(-l*1.45),1);}`;

export function startTunnel(view, art, { onready } = {}) {
  const gl = view.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const full = gl.getExtension('EXT_color_buffer_float');
  if (!full && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  const small = Math.min(innerWidth, innerHeight) < 600;
  const k = small ? 0.72 : 1, NX = Math.round(620 * k), NY = Math.round(350 * k), MX = NX * 2, MY = NY * 2, ground = GROUND * k;
  const program = (fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(p));
    const at = {};
    return { use() { gl.useProgram(p); }, u: (n) => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) };
  };
  const texture = (w, h, format, filter) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    for (const [n, v] of [['MIN_FILTER', filter], ['MAG_FILTER', filter], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + n], v);
    return t;
  };
  const target = (tex) => {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    return { f, tex, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE };
  };
  let kind = full ? gl.RGBA32F : gl.RGBA16F, air;
  const make = () => [0, 1].map(() => target([0, 1, 2].map(() => texture(NX, NY, kind, gl.NEAREST))));
  air = make();
  if (!air[0].ok) { kind = gl.RGBA16F; air = make(); if (!air[0].ok) return null; }
  const smoke = [0, 1].map(() => target([texture(MX, MY, gl.RGBA16F, gl.LINEAR)]));
  if (!smoke[0].ok) return null;
  const mask = texture(NX, NY, gl.RGBA8, gl.NEAREST), vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  let step, dye, show;
  try { step = program(STEP); dye = program(SMOKE); show = program(SHOW); } catch (e) { console.warn('Wind tunnel:', e.message); return null; }

  const flat = document.createElement('canvas'); flat.width = NX; flat.height = NY;
  const fg = flat.getContext('2d', { willReadFrequently: true }), ag = art.getContext('2d');
  const feet = [NX * 0.38, ground], scale = 1.06 * k;
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  function setBody(t) {
    fg.setTransform(1, 0, 0, 1, 0, 0); fg.fillStyle = '#000'; fg.fillRect(0, 0, NX, NY);
    fg.setTransform(scale, 0, 0, scale, ...feet);        // row 0 is the floor, as in the solver
    drawSkier(fg, t, '#fff');
    bind(0, mask); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NY, gl.RGBA, gl.UNSIGNED_BYTE, fg.getImageData(0, 0, NX, NY));
  }
  // the window onto the tunnel: turned by the slope, centered a little downwind of the skier
  const look = [NX * 0.47, ground + NY * 0.232], span = NX * 0.8;
  let W = 0, H = 0;
  function size() {
    const r = Math.min(devicePixelRatio || 1, 2), w = Math.round(view.clientWidth * r), h = Math.round(view.clientHeight * r);
    if (!w || (w === W && h === H)) return;
    W = view.width = art.width = w; H = view.height = art.height = h; drawArt();
  }
  let pose = 0, goal = 0;
  const zoom = () => Math.max(span / W, span / ASPECT / H * 0.98);
  function drawArt() {
    const z = 1 / zoom();
    ag.setTransform(1, 0, 0, 1, 0, 0); ag.clearRect(0, 0, W, H);
    ag.translate(W / 2, H / 2); ag.scale(z, -z); ag.rotate(-TILT); ag.translate(feet[0] - look[0], feet[1] - look[1]); ag.scale(scale, scale);
    drawSkier(ag, pose);
  }
  let i = 0, j = 0, fresh = true, per = small ? 11 : 15, slow = 0;
  function advance(n) {
    step.use(); gl.viewport(0, 0, NX, NY); bind(3, mask);
    ['A', 'B', 'C', 'solid'].forEach((name, u) => gl.uniform1i(step.u(name), u));
    gl.uniform2i(step.u('N'), NX, NY); gl.uniform1f(step.u('U'), WIND); gl.uniform1f(step.u('nu'), VISCOSITY * k); gl.uniform1f(step.u('ground'), ground);
    for (let s = 0; s < n; s++) {
      gl.uniform1i(step.u('start'), fresh ? 1 : 0); fresh = false;
      air[i].tex.forEach((t, u) => bind(u, t)); i ^= 1;
      gl.bindFramebuffer(gl.FRAMEBUFFER, air[i].f); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    dye.use(); gl.viewport(0, 0, MX, MY); bind(0, air[i].tex[2]); bind(1, smoke[j].tex[0]); bind(2, mask); j ^= 1;
    gl.uniform1i(dye.u('C'), 0); gl.uniform1i(dye.u('D'), 1); gl.uniform1i(dye.u('solid'), 2);
    gl.uniform2i(dye.u('N'), NX, NY); gl.uniform2f(dye.u('M'), MX, MY); gl.uniform1f(dye.u('dt'), n); gl.uniform1f(dye.u('ground'), ground);
    gl.bindFramebuffer(gl.FRAMEBUFFER, smoke[j].f); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function draw() {
    show.use(); gl.viewport(0, 0, W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    bind(0, air[i].tex[2]); bind(1, smoke[j].tex[0]);
    gl.uniform1i(show.u('C'), 0); gl.uniform1i(show.u('D'), 1);
    gl.uniform2i(show.u('N'), NX, NY); gl.uniform2f(show.u('R'), W, H); gl.uniform2f(show.u('at'), ...look);
    gl.uniform1f(show.u('U'), WIND); gl.uniform1f(show.u('ground'), ground); gl.uniform1f(show.u('tilt'), TILT); gl.uniform1f(show.u('zoom'), zoom());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  setBody(0); size();
  let raf = 0, last = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const ms = last ? now - last : 16; last = now;
    if (ms < 7) { last = now - ms; return; }                       // fast displays: the flow keeps one speed
    if (ms > 26 && ms < 200) { if (++slow > 40 && per > 4) { per -= 2; slow = 0; } } else slow = Math.max(0, slow - 1);
    size();
    if (pose !== goal) {
      const d = Math.min(0.05, ms / 1000) / 0.8; pose = goal > pose ? Math.min(goal, pose + d) : Math.max(goal, pose - d);
      setBody(pose * pose * (3 - 2 * pose)); const p = pose; pose = p * p * (3 - 2 * p); drawArt(); pose = p;
    }
    advance(Math.max(2, Math.round(per * Math.min(ms, 34) / 16.7))); draw();
  }
  let lost = false;                                               // a lost context is not coming back: the page falls back to the still
  view.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; cancelAnimationFrame(raf); raf = 0; view.dispatchEvent(new Event('tunnellost')); });
  onready?.();
  return {
    play() { if (!raf && !lost) { last = 0; raf = requestAnimationFrame(frame); } },
    pause() { cancelAnimationFrame(raf); raf = 0; },
    stand(on) { goal = on ? 1 : 0; },
    run(n) {                                                      // for stills: a few passes a tick, so a phone is not stalled in one burst
      size();
      return new Promise((done) => {
        const burst = () => {
          if (lost || raf) return done();
          for (let q = 0; q < 24 && n > 0; q++, n--) advance(12);
          if (n > 0) return requestAnimationFrame(burst);
          draw(); done();
        };
        burst();
      });
    },
    get playing() { return !!raf; },
  };
}

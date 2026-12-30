// g3d.js — Moteur graphique commun (batailles navales, batailles terrestres, cinématiques, cartes) : rendu 3D « dessiné ».
// Tout est modelé par le code (aucune image à télécharger) : un constructeur de formes, une matière « peinte » avec trait d'encre,
// des soldats articulés animés par la carte graphique, de l'eau, un ciel, de la fumée et du feu.
// Repère : x vers la droite de la carte, z vers le bas de la carte, y vers le haut. Les modèles regardent vers +x.

import * as T from './three.js';
export { T };
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const TEAM = ['#2f7bff', '#f03a2a'];

// Bruit doux, utilisé pour les reliefs.
export function makeNoise(seed) {
  const R = rng(seed * 7919 + 13), P = new Float32Array(1024); for (let i = 0; i < 1024; i++) P[i] = R();
  const h = (x, y) => P[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) & 1023];
  const v = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), a = smooth(x - xi), b = smooth(y - yi); return lerp(lerp(h(xi, yi), h(xi + 1, yi), a), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), a), b); };
  return (x, y, oct = 3) => { let s = 0, a = 1, n = 0; for (let o = 0; o < oct; o++) { s += v(x, y) * a; n += a; a *= 0.5; x = x * 2.03 + 11; y = y * 2.03 + 7; } return s / n; };
}

// ================================================================================================================
// HORLOGE ET RÉGLAGES PARTAGÉS PAR TOUTES LES MATIÈRES
// ================================================================================================================
export const U = { uT: { value: 0 }, uPx: { value: new T.Vector2(1 / 800, 1 / 600) }, uInk: { value: 1 }, uWind: { value: new T.Vector2(1, 0.4) } };
const T00 = typeof performance !== 'undefined' ? performance.now() : 0;
export const clock = () => (U.uT.value = (performance.now() - T00) / 1000);

// ================================================================================================================
// CONSTRUCTEUR DE FORMES : assemble des volumes simples en une seule géométrie colorée.
// m (matière) : 0 uni, 1 planches, 2 toile qui bat au vent (w = souplesse), 3 bottes de roseau, 4 couleur du camp, 5 métal, 6 pierres, 7 chaume/tuiles, 8 terre
// ================================================================================================================
const _c = new T.Color(), _v = new T.Vector3(), _n = new T.Vector3(), _nm = new T.Matrix3();
const _e = new T.Euler(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3();
export function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _e.set(rx, ry, rz); _q.setFromEuler(_e); return new T.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
}
const GC = new Map();
const gc = (k, f) => { let g = GC.get(k); if (!g) GC.set(k, (g = f(), g = g.index ? g.toNonIndexed() : g)); return g; };
export class Geo {
  constructor() { this.P = []; this.N = []; this.C = []; this.UV = []; this.M = []; this.W = []; this.A = []; this.part = 0; this.lift = 0; this.stack = null; this.det = 1; }
  // Ajoute une géométrie three.js ; col : couleur ou fonction (x,y,z) → couleur.
  add(g, mat, col, o = {}) {
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, m = this.stack ? this.stack.clone().multiply(mat || new T.Matrix4()) : mat || new T.Matrix4();
    _nm.getNormalMatrix(m); const flip = m.determinant() < 0, fn = typeof col === 'function'; if (!fn) _c.set(col);
    const idx = g.index ? g.index.array : null, cnt = idx ? idx.length : p.count, k0 = o.ao ? o.ao[2] : 1;
    for (let t = 0; t < cnt; t += 3) for (let q = 0; q < 3; q++) {
      const j = t + (flip ? 2 - q : q), i = idx ? idx[j] : j;
      _v.set(p.getX(i), p.getY(i), p.getZ(i)); const ly = _v.y; _v.applyMatrix4(m); _n.set(n.getX(i), n.getY(i), n.getZ(i)).applyMatrix3(_nm).normalize();
      if (fn) _c.set(col(_v.x, _v.y, _v.z, i));
      let k = 1; if (o.ao) k = lerp(k0, 1, clamp((_v.y - o.ao[0]) / (o.ao[1] - o.ao[0]), 0, 1));
      this.P.push(_v.x, _v.y, _v.z); this.N.push(_n.x, _n.y, _n.z); this.C.push(_c.r * k, _c.g * k, _c.b * k);
      this.UV.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0); this.M.push(o.m || 0); this.W.push(typeof o.w === 'function' ? o.w(_v.x, _v.y, _v.z, ly) : (o.w || 0) + this.lift); this.A.push(o.part != null ? o.part : this.part);
    }
    return this;
  }
  box(x, y, z, sx, sy, sz, col, o = {}) { return this.add(gc('box', () => new T.BoxGeometry(1, 1, 1)), M(x, y, z, o.rx, o.ry, o.rz, sx, sy, sz), col, o); }
  cyl(x, y, z, r, h, col, o = {}) { const n = Math.max(4, Math.round((o.n || 8) * this.det)), k = o.top == null ? 1 : o.top; return this.add(gc(`c${n}|${k}|${o.open ? 1 : 0}`, () => new T.CylinderGeometry(k, 1, 1, n, 1, !!o.open)), M(x, y, z, o.rx, o.ry, o.rz, r, h, o.rz2 || r), col, o); }
  cone(x, y, z, r, h, col, o = {}) { return this.cyl(x, y, z, r, h, col, { ...o, top: 0.001 }); }
  ball(x, y, z, r, col, o = {}) { const n = Math.max(4, Math.round((o.n || 8) * this.det)); return this.add(gc(`s${n}`, () => new T.SphereGeometry(1, n, Math.max(3, Math.round(n * 0.62)))), M(x, y, z, o.rx, o.ry, o.rz, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1)), col, o); }
  rock(x, y, z, r, col, o = {}) { return this.add(gc(`i${o.d || 0}`, () => new T.IcosahedronGeometry(1, o.d || 0)), M(x, y, z, o.rx, o.ry, o.rz, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1)), col, o); }
  torus(x, y, z, r, t, col, o = {}) { return this.add(gc(`t${(t / r).toFixed(2)}|${o.arc || 0}`, () => new T.TorusGeometry(1, t / r, 5, 14, o.arc || TAU)), M(x, y, z, o.rx, o.ry, o.rz, r), col, o); }
  // barre d'un point à un autre
  bar(a, b, r, col, o = {}) {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length() || 1; _q.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    const n = o.n || 6, k = o.top == null ? 1 : o.top; return this.add(gc(`c${n}|${k}|0`, () => new T.CylinderGeometry(k, 1, 1, n, 1)), new T.Matrix4().compose(new T.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, new T.Vector3(r, L, r)), col, o);
  }
  // tube le long d'une ligne de points, rayon fixe ou fonction de t
  tube(pts, r, col, o = {}) {
    const f = typeof r === 'function' ? r : () => r; const n = o.n || 6, sec = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      const s = Math.abs(d.y) > 0.95 ? new T.Vector3(0, 0, 1) : new T.Vector3(-d.z, 0, d.x).normalize(), u = new T.Vector3().crossVectors(s, d).normalize(), R = f(i / (pts.length - 1)), ring = [];
      for (let k = 0; k <= n; k++) { const t = k / n * TAU, c = Math.cos(t) * R, q = Math.sin(t) * R * (o.flat || 1); ring.push([pts[i][0] + s.x * c + u.x * q, pts[i][1] + s.y * c + u.y * q, pts[i][2] + s.z * c + u.z * q]); }
      sec.push(ring);
    }
    return this.skin(sec, col, o);
  }
  // peau tendue entre des sections (chaque section : même nombre de points)
  skin(sec, col, o = {}) {
    const n = sec[0].length, pos = [], uv = [], ix = [];
    sec.forEach((s, i) => s.forEach((p, k) => { pos.push(p[0], p[1], p[2]); uv.push(i / (sec.length - 1), k / (n - 1)); }));
    for (let i = 0; i + 1 < sec.length; i++) for (let k = 0; k + 1 < n; k++) { const a = i * n + k, b = a + n; if (o.flip) ix.push(a, a + 1, b, b, a + 1, b + 1); else ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    return this.add(o.hard ? hard(g) : g, o.mat, col, o);
  }
  // plaque extrudée d'une forme plane [[x,y]…], épaisseur en z
  plate(pts, th, mat, col, o = {}) {
    const s = new T.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
    const g = new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }); g.translate(0, 0, -th / 2); return this.add(g, mat, col, o);
  }
  // toit à deux pans (faîtage selon x)
  roof(x, y, z, sx, h, sz, col, o = {}) {
    const g = gc('roof', () => { const s = new T.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); const e = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); e.translate(0, 0, -0.5); e.rotateY(Math.PI / 2); return e; });
    return this.add(g, M(x, y, z, 0, o.ry || 0, 0, sx, h, sz), col, { m: 7, ...o });
  }
  with(mat, f) { const s = this.stack; this.stack = s ? s.clone().multiply(mat) : mat; f(this); this.stack = s; return this; }
  build() {
    const g = new T.BufferGeometry(), P = this.P, n = P.length / 3, key = i => `${Math.round(P[i * 3] * 200)},${Math.round(P[i * 3 + 1] * 200)},${Math.round(P[i * 3 + 2] * 200)}`;
    const sum = new Map(), N = this.N, S = new Float32Array(n * 3), keys = new Array(n);
    for (let i = 0; i < n; i++) { const k = (keys[i] = key(i)); let s = sum.get(k); if (!s) sum.set(k, (s = [0, 0, 0])); s[0] += N[i * 3]; s[1] += N[i * 3 + 1]; s[2] += N[i * 3 + 2]; }
    for (let i = 0; i < n; i++) { const s = sum.get(keys[i]), l = Math.hypot(s[0], s[1], s[2]) || 1; S[i * 3] = s[0] / l; S[i * 3 + 1] = s[1] / l; S[i * 3 + 2] = s[2] / l; }
    const F = (a, k) => new T.BufferAttribute(new Float32Array(a), k);
    g.setAttribute('position', F(P, 3)); g.setAttribute('normal', F(N, 3)); g.setAttribute('color', F(this.C, 3)); g.setAttribute('uv', F(this.UV, 2)); g.setAttribute('aS', new T.BufferAttribute(S, 3));
    g.setAttribute('aM', F(this.M, 1)); g.setAttribute('aW', F(this.W, 1)); g.setAttribute('aP', F(this.A, 1));
    g.computeBoundingSphere(); this.P = this.N = this.C = this.UV = this.M = this.W = this.A = null;
    return g;
  }
}
function hard(g) { const h = g.index ? g.toNonIndexed() : g; h.computeVertexNormals(); return h; }

// ================================================================================================================
// MATIÈRE « PEINTE » : ombre en aplats, veines du bois, toile, pierres… et trait d'encre (coque retournée).
// ================================================================================================================
const gradTex = (() => { const n = 32, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const x = i / (n - 1), s = (a, b, w) => a + (b - a), v = 0.36 + 0.3 * smooth((x - 0.44) / 0.07) + 0.34 * smooth((x - 0.66) / 0.08); d.set([v * 255, v * 255, v * 255, 255], i * 4); } const t = new T.DataTexture(d, n, 1); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; })();
export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return .55*vn(p)+.3*vn(p*2.1+7.)+.15*vn(p*4.3+3.);}
`;
// Animation des soldats (partagée par la peinture et par le trait d'encre).
const FIGGL = `
attribute vec4 iA; attribute vec4 iT;
vec2 r2(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c-p.y*s,p.x*s+p.y*c);}
void fig(inout vec3 p, inout vec3 n, float part, float lift){
  float m=iA.x, ph=iA.y, tt=uT-iA.z, amp=iA.w;
  float leg=0., aR=0., aL=0., bob=0., lean=0., wp=0., thr=0.; float sh=1.36+lift, hip=.78+lift;
  float w=uT*8.*amp+ph;
  if(m<.5){ float b=sin(uT*1.8+ph); aR=.05*b; bob=.012*b; }
  else if(m<1.5){ leg=.7*sin(w); aR=-.3*sin(w); aL=.3*sin(w); bob=.055*abs(cos(w)); lean=-.08; }
  else if(m<2.5){ float k=exp(-max(tt,0.)*4.); aR=1.42+.12*k; aL=1.42; lean=.1*k; wp=1.; thr=-.18*k; }
  else if(m<3.5){ float s=.5+.5*sin(uT*7.5*amp+ph); s*=s; aR=.5+1.5*s; aL=.75; lean=-.22*s; leg=.3*sin(uT*3.7+ph); wp=2.; thr=.4*s; bob=.05*s; }
  else if(m<4.5){ float s=sin(amp+ph*.0); lean=-.28*s; aR=1.15+.2*s; aL=aR; leg=1.35; hip-=.02; bob=-.42; }
  else if(m<5.5){ aR=1.; aL=.8; }
  else if(m<6.5){ aR=2.7+.25*sin(uT*9.+ph); aL=1.9+.3*sin(uT*8.+ph*2.); bob=.12*abs(sin(uT*6.+ph)); wp=3.; }
  else { leg=.95*sin(w); aR=.7; aL=.6; bob=.07*abs(cos(w)); lean=-.2; wp=2.; }
  if(part>10.5&&part<14.5){ float s=part<12.5?1.:-1., k=mod(part,2.)<.5?1.:-1.; float a=(m>.5&&m<1.5||m>6.5)?.75*sin(w*.9+(s>0.?0.:2.6)+(k>0.?.5:0.)):0.; vec2 c=vec2(s*.62,1.02); p.xy=c+r2(p.xy-c,a); n.xy=r2(n.xy,a); }
  else if(part>.5&&part<2.5){ float a=part<1.5?leg:(m>3.5&&m<4.5?leg:-leg); if(lift>.1)a=0.; vec2 c=vec2(0.,hip); p.xy=c+r2(p.xy-c,a); n.xy=r2(n.xy,a); }
  else if(part>2.5&&part<10.5&&part!=5.){
    float a=(part>3.5&&part<4.5)?aL:aR; vec2 c=vec2(0.,sh);
    if(part>7.5){ vec2 hd=vec2(.12,.8+lift), q=p.xy-hd; float t;
      if(part<8.5) t=wp>2.5?0.:wp>1.5?-1.4:wp>.5?0.:-.06+aR*.25;
      else if(part<9.5) t=wp>2.5?-.1:wp>1.5?.5-aR*1.05:-.45;
      else t=(wp>.5&&wp<1.5)?0.:wp>2.5?1.3:.75;
      if(wp>1.5&&wp<2.5&&part<8.5) q.y+=thr*1.2;
      q=r2(q,t); n.xy=r2(n.xy,t); if(wp>.5&&wp<1.5) q.x+=thr; p.xy=c+r2(hd-c,a)+q; }
    else { p.xy=c+r2(p.xy-c,a); n.xy=r2(n.xy,a); }
  }
  if(part!=1.&&part!=2.&&part<10.5||lift>.1&&part<10.5){ vec2 c=vec2(0.,hip); p.xy=c+r2(p.xy-c,lean); n.xy=r2(n.xy,lean); }
  p.y+=bob;
  if(m>4.5&&m<5.5){ float k=clamp(tt*2.4,0.,1.); k*=k; float a=(fract(ph*3.7)>.5?1.52:-1.52)*k; p.xy=r2(p.xy,a); n.xy=r2(n.xy,a); p.y+=.16*k; }
}`;
const CLOTHGL = `
void cloth(inout vec3 p, float mt, float w, vec2 uvv){ if(mt>1.5&&mt<2.5&&w>0.){ float s=sin(uT*5.+p.y*1.1+p.x*.9+uvv.x*6.)*.6+sin(uT*3.1+p.y*.5+p.z*.8)*.4; p.x+=s*w; p.z+=cos(uT*4.3+p.y*.8+p.x*1.3+uvv.x*5.)*w*.8; } }`;
const PAINTGL = `
vec3 paint(vec3 c, float mt, vec3 o, vec3 nn){
  vec3 an=abs(nn); float g=fbm(o.xz*1.7+o.y*2.3);
  if(mt>.5&&mt<1.5){ float v=an.y>.6?o.z:o.y, u=o.x; float pl=v*1.35, id=floor(pl), f=fract(pl); float gr=fbm(vec2(u*.55+id*17.3,pl*7.)); c*=.86+.3*gr; c*=mix(.62,1.,smoothstep(.0,.13,f)*smoothstep(1.,.93,f)); c*=.92+.14*h21(vec2(id,floor(u*.16+id*.37))); }
  else if(mt>1.5&&mt<2.5){ c*=.94+.1*fbm(o.zy*2.2); }
  else if(mt>2.5&&mt<3.5){ float s=vn(vec2(o.x*.6,(o.y+o.z*.7)*9.)); c*=.72+.45*s; }
  else if(mt>4.5&&mt<5.5){ c*=.9+.5*pow(max(0.,nn.y*.6+nn.x*.35+.25),3.); }
  else if(mt>5.5&&mt<6.5){ vec2 q=an.y>.6?o.xz:vec2(an.x>an.z?o.z:o.x,o.y); q*=vec2(.55,.95); float r=floor(q.y); q.x+=mod(r,2.)*.5; vec2 f=fract(q); float id=h21(floor(q)+.5); c*=.86+.26*id; c*=mix(.7,1.,smoothstep(0.,.08,f.x)*smoothstep(0.,.12,f.y)); }
  else if(mt>6.5&&mt<7.5){ float r=(o.y+an.x*o.z*.0)*3.2, f=fract(r); c*=.8+.28*f; c*=.9+.2*h21(vec2(floor(r),floor((o.x+o.z)*2.2+mod(floor(r),2.)*.5))); }
  else if(mt>7.5){ c*=.84+.32*fbm(o.xz*.35)+.06*(vn(o.xz*3.)-.5); }
  c*=.95+.1*g; return c; }`;
const MATS = new Map();
// opts : fig (soldats), map (texture), double, noInk
export function paintMat(opts = {}) {
  const key = opts.map ? null : `${opts.fig ? 1 : 0}|${opts.double ? 1 : 0}|${opts.inst ? 1 : 0}|${opts.alpha || 1}`;
  if (key && MATS.has(key)) return MATS.get(key);
  const m = new T.MeshToonMaterial({ vertexColors: true, gradientMap: gradTex, map: opts.map || null, side: opts.double ? T.DoubleSide : T.FrontSide, transparent: !!opts.alpha, opacity: opts.alpha || 1, alphaTest: opts.map ? 0.35 : 0 });
  m.onBeforeCompile = s => {
    s.uniforms.uT = U.uT;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uT; attribute float aM,aW,aP; varying float vMt; varying vec3 vO,vNo; varying vec3 vTi;\n${CLOTHGL}${opts.fig ? FIGGL : ''}`)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal=normal; vec3 pp=position; vMt=aM; vO=position*${opts.fig ? '3.' : '1.'}; vNo=normal; vTi=vec3(1.);
        ${opts.fig ? 'fig(pp,objectNormal,aP,aW); vTi=iT.rgb;' : opts.inst ? 'cloth(pp,aM,aW,uv); vO=(instanceMatrix*vec4(position,1.)).xyz; vTi=vec3(1.);' : 'cloth(pp,aM,aW,uv);'}`)
      .replace('#include <begin_vertex>', 'vec3 transformed=pp;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vMt; varying vec3 vO,vNo,vTi;\n${NOISE}${PAINTGL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n if(vMt>3.5&&vMt<4.5) diffuseColor.rgb*=vTi; diffuseColor.rgb=paint(diffuseColor.rgb,vMt,vO,vNo);`)
      .replace('#include <opaque_fragment>', `{ float rim=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.); outgoingLight+=diffuseColor.rgb*rim*.22; }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'paint' + (opts.fig ? 'f' : '') + (opts.inst ? 'i' : '') + (opts.map ? 'm' : '');
  if (key) MATS.set(key, m);
  return m;
}
export function inkMat(fig = false, w = 1.5) {
  const key = 'ink' + fig + w; if (MATS.has(key)) return MATS.get(key);
  const m = new T.ShaderMaterial({ side: T.BackSide, fog: true, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), uW: { value: w } },
    vertexShader: `uniform float uT,uW,uInk; uniform vec2 uPx; attribute float aM,aW,aP; attribute vec3 aS; attribute vec3 color; varying vec3 vC;\n#include <fog_pars_vertex>\n${CLOTHGL}${fig ? FIGGL : ''}
      void main(){ vec3 p=position,n=aS; ${fig ? 'fig(p,n,aP,aW);' : 'cloth(p,aM,aW,vec2(0.));'} mat4 mm=modelMatrix;
      #ifdef USE_INSTANCING
        mm=modelMatrix*instanceMatrix;
      #endif
      vec4 mvPosition=viewMatrix*mm*vec4(p,1.); gl_Position=projectionMatrix*mvPosition; vec3 vn=normalize(mat3(viewMatrix)*mat3(mm)*n); vec2 d=vn.xy/max(length(vn.xy),.25);
      float k=clamp(60./gl_Position.w,.35,1.6); gl_Position.xy+=d*uPx*uW*uInk*k*2.*gl_Position.w; gl_Position.z+=.0004*gl_Position.w; vC=color*.16+vec3(.012,.008,.01);
      #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 vC;\n#include <common>\n#include <fog_pars_fragment>\nvoid main(){ gl_FragColor=vec4(vC,1.);\n#include <colorspace_fragment>\n#include <fog_fragment>\n}` });
  m.uniforms.uT = U.uT; m.uniforms.uPx = U.uPx; m.uniforms.uInk = U.uInk; MATS.set(key, m); return m;
}
// Objet peint + son trait d'encre.
export function painted(geo, o = {}) {
  const g = new T.Group(), a = new T.Mesh(geo, o.mat || paintMat(o)); a.castShadow = o.cast !== false; a.receiveShadow = o.receive !== false; g.add(a);
  if (!o.noInk) { const b = new T.Mesh(geo, inkMat(false, o.ink || 1.5)); b.isInk = true; g.add(b); }
  return g;
}
// Semis d'un même modèle (arbres, tentes, maisons…). list : [x,y,z,rotation,échelle]
export function scatter(geo, list, o = {}) {
  const g = new T.Group(); if (!list.length) return g;
  const a = new T.InstancedMesh(geo, paintMat({ inst: true, double: o.double }), list.length), b = o.noInk ? null : new T.InstancedMesh(geo, inkMat(false, o.ink || 1.3), list.length);
  list.forEach((l, i) => { const m = M(l[0], l[1], l[2], 0, l[3] || 0, 0, l[4] || 1, (l[4] || 1) * (l[5] || 1), l[4] || 1); a.setMatrixAt(i, m); if (b) b.setMatrixAt(i, m); });
  a.castShadow = o.cast !== false; a.receiveShadow = true; a.computeBoundingSphere(); g.add(a); if (b) { b.isInk = true; b.boundingSphere = a.boundingSphere; g.add(b); }
  return g;
}

// ================================================================================================================
// SOLDATS : silhouettes articulées. Une tenue = une arme + une coiffe + un bouclier + un vêtement.
// Parties : 0 corps, 1/2 jambes, 3 bras droit, 4 bras gauche (et bouclier), 5 tête, 8 arme d'hast, 9 épée/hache, 10 arme de jet, 11-14 pattes du cheval.
// ================================================================================================================
const SKIN = { egy: '#a5683c', nub: '#5a3622', gre: '#d29a6c', per: '#b8804e', chn: '#dcae7c', jap: '#e2b98c', vik: '#eebc98', eur: '#e8b48e', tur: '#bf8a5c', byz: '#cf9a70' };
const W = '#6b4526', IRON = '#b9c2cc', GOLD = '#f0b93a', BRONZE = '#d08a35', DK = '#2b2622';
// b : corps, l : jambes, h : coiffe, s : bouclier, w : arme, c : cape, sk : peau ; 'T' = couleur du camp
const LOOK = {
  egy: { b: '#f4ecd8', l: 'skin', sash: 'T', h: 'nemes', sh: 'egy', bare: 1 }, nub: { b: '#c9763a', l: 'skin', sash: 'T', h: 'feather', sh: 'hide', bare: 1 },
  gre: { b: 'T', l: 'skin', arm: BRONZE, h: 'hoplite', sh: 'hoplon', greave: BRONZE }, per: { b: 'T', l: '#c99a3a', h: 'tiara', sh: 'wicker', long: 1 },
  sea: { b: 'T', l: 'skin', arm: '#8a6a40', h: 'plume', sh: 'round' }, chn: { b: 'T', l: '#3a3230', arm: '#5a4636', h: 'bun', sh: 'tall', lamel: 1 },
  jap: { b: 'T', l: '#2e2a30', arm: '#2a2430', h: 'kabuto', sh: null, lamel: 1 }, vik: { b: 'T', l: '#5a4634', arm: '#8a8f96', h: 'norse', sh: 'viking', beard: 1, mail: 1 },
  sax: { b: 'T', l: '#6a5a3c', h: 'norse', sh: 'viking', mail: 0 }, byz: { b: 'T', l: '#7a2a2a', arm: '#c9a24a', h: 'spangen', sh: 'kite', lamel: 1 },
  cor: { b: 'T', l: '#efe6d2', h: 'tricorne', sh: null, coat: 1 }, pir: { b: '#efe2c4', l: '#4a3a4a', h: 'bandana', sash: 'T', sh: null, vest: 'T' },
  tur: { b: 'T', l: '#e8dcc0', h: 'turban', sh: null, sash: '#e8b030', vest: '#7a2a2a' },
  med: { b: 'T', l: '#5a4a3a', arm: '#9aa3ae', h: 'kettle', sh: 'heater', mail: 1 },
};
function person(g, L, o) {
  const sk = SKIN[o.skin || o.cu] || SKIN.eur, col = c => (c === 'T' ? '#ffffff' : c === 'skin' ? sk : c), mt = (c, m = 0) => ({ m: c === 'T' ? 4 : m }), y = g.lift;
  const leg = L.long ? L.b : L.l;
  for (const [p, z] of [[1, -0.15], [2, 0.15]]) {
    g.box(0, 0.45 + y, z, 0.24, 0.68, 0.23, col(leg), { part: p, ...mt(leg), ao: [y, 0.6 + y, 0.7] });
    g.box(0.05, 0.07 + y, z, 0.36, 0.15, 0.25, L.greave || '#4a3222', { part: p }); if (L.greave) g.box(0.03, 0.32 + y, z, 0.25, 0.4, 0.25, L.greave, { part: p, m: 5 });
  }
  const bb = L.bare && !o.elite ? 'skin' : L.b;
  g.cyl(0, 1.12 + y, 0, 0.33, 0.68, col(bb), { n: 8, top: 0.92, rz2: 0.4, ...mt(bb), ao: [0.7 + y, 1.4 + y, 0.8] });
  g.cyl(0, 0.76 + y, 0, 0.4, 0.36, col(L.b), { n: 8, top: 0.82, rz2: 0.45, ...mt(L.b) });     // jupe / bas de tunique
  if (L.coat) { g.cyl(0, 0.66 + y, 0, 0.45, 0.5, col(L.b), { n: 8, top: 0.75, ...mt(L.b) }); g.box(0.34, 1.12 + y, 0, 0.06, 0.6, 0.14, '#fff6e0'); g.bar([0.36, 1.42 + y, -0.3], [0.36, 0.86 + y, 0.3], 0.05, '#fff6e0'); }
  if (L.arm && !o.light) { g.cyl(0, 1.18 + y, 0, 0.36, 0.5, L.arm, { n: 8, top: 0.94, rz2: 0.44, m: L.lamel || L.mail ? 7 : 5 }); }
  if (L.vest) for (const z of [-0.26, 0.26]) g.box(0.03, 1.14 + y, z, 0.62, 0.62, 0.2, col(L.vest), mt(L.vest));
  if (o.elite) { g.torus(0, 1.42 + y, 0, 0.27, 0.07, GOLD, { rx: Math.PI / 2, m: 5 }); g.box(0.36, 1.18 + y, 0, 0.05, 0.22, 0.22, GOLD, { m: 5 }); }
  g.cyl(0, 0.92 + y, 0, 0.36, 0.13, col(L.sash || '#4a2e1a'), { n: 8, rz2: 0.44, ...mt(L.sash) });
  if (o.cape || o.elite) { const c = o.cape || 'T'; g.plate([[-0.42, 0], [0.42, 0], [0.55, -1.05], [-0.55, -1.05]], 0.05, M(-0.36, 1.45 + y, 0, 0, Math.PI / 2, 0).multiply(M(0, 0, 0, -0.16)), col(c), mt(c)); }
  // bras
  const sleeve = L.bare ? 'skin' : L.arm && L.mail ? L.arm : L.b;
  for (const [p, z] of [[3, 0.44], [4, -0.44]]) {
    g.ball(0, 1.38 + y, z, 0.17, L.arm && !o.light ? L.arm : col(sleeve), { part: p, n: 6, ...(L.arm ? {} : mt(sleeve)) });
    g.box(0.02, 1.16 + y, z, 0.19, 0.42, 0.19, col(sleeve), { part: p, ...mt(sleeve) }); g.box(0.07, 0.9 + y, z, 0.17, 0.26, 0.17, sk, { part: p }); g.ball(0.12, 0.78 + y, z, 0.12, sk, { part: p, n: 6 });
  }
  // tête
  const hy = 1.72 + y, H = o.h || L.h; g.part = 0;
  g.ball(0.02, hy, 0, 0.27, sk, { n: 9, sy: 1.08 });
  g.box(0.27, hy - 0.02, 0, 0.09, 0.1, 0.08, sk); g.box(0.235, hy + 0.06, -0.1, 0.05, 0.07, 0.06, '#1a1210'); g.box(0.235, hy + 0.06, 0.1, 0.05, 0.07, 0.06, '#1a1210');
  if (o.beard || L.beard) { const bc = o.beardC || '#b5652a'; g.ball(0.13, hy - 0.2, 0, 0.2, bc, { n: 6, sy: 1.2 }); }
  helm(g, H, hy, o, sk);
  shield(g, o.sh === undefined ? L.sh : o.sh, y, o);
  weapon(g, o.w, y, o);
}
function helm(g, H, y, o, sk) {
  const F = '#ffffff', tm = { m: 4 };
  const dome = (r, c, m = 5, sy = 1) => g.ball(0, y + 0.08, 0, r, c, { n: 9, m, sy });
  switch (H) {
    case 'nemes': g.ball(-0.03, y + 0.08, 0, 0.32, F, { n: 8, ...tm }); g.box(-0.1, y - 0.2, 0, 0.3, 0.36, 0.62, F, tm); g.cyl(0.02, y + 0.14, 0, 0.32, 0.08, o.elite ? GOLD : '#f4e8c8', { n: 9 }); break;
    case 'feather': g.ball(-0.02, y + 0.1, 0, 0.29, '#1c1410', { n: 7 }); g.cyl(0, y + 0.13, 0, 0.3, 0.07, F, { n: 9, ...tm }); g.plate([[-0.06, 0], [0.06, 0], [0.1, 0.5], [0, 0.62], [-0.08, 0.5]], 0.03, M(-0.18, y + 0.28, 0, 0, 0.3, 0.35), '#fff4e0'); break;
    case 'hoplite': dome(0.32, BRONZE); g.box(0.2, y - 0.1, -0.17, 0.2, 0.36, 0.12, BRONZE, { m: 5 }); g.box(0.2, y - 0.1, 0.17, 0.2, 0.36, 0.12, BRONZE, { m: 5 });
      g.plate([[-0.42, -0.1], [-0.36, 0.25], [-0.1, 0.42], [0.2, 0.36], [0.3, 0.16], [0, 0.22], [-0.24, 0.05]], 0.12, M(-0.02, y + 0.2, 0), F, tm); break;
    case 'tiara': g.cyl(-0.02, y + 0.22, 0, 0.31, 0.4, F, { n: 8, top: 0.75, rz: 0.12, ...tm }); g.box(-0.08, y - 0.12, 0, 0.3, 0.3, 0.6, F, tm); break;
    case 'plume': g.cyl(0, y + 0.12, 0, 0.32, 0.14, BRONZE, { n: 9, m: 5 }); g.cyl(0, y + 0.36, 0, 0.29, 0.4, F, { n: 9, top: 1.25, ...tm }); break;
    case 'bun': g.ball(-0.02, y + 0.09, 0, 0.29, '#17120f', { n: 8 }); g.ball(-0.04, y + 0.38, 0.05, 0.13, '#17120f', { n: 6 }); g.box(-0.04, y + 0.32, 0.05, 0.2, 0.06, 0.2, F, tm); break;
    case 'chelm': dome(0.32, '#565e68', 7); g.box(-0.08, y - 0.1, 0, 0.42, 0.3, 0.6, '#565e68', { m: 7 }); g.cone(0, y + 0.55, 0, 0.09, 0.4, F, { n: 5, ...tm }); break;
    case 'kabuto': dome(0.33, '#26222c', 5); g.cyl(-0.05, y - 0.02, 0, 0.5, 0.2, F, { n: 8, top: 0.66, ...tm }); g.plate([[-0.34, 0.45], [-0.16, 0.12], [0, 0.04], [0.16, 0.12], [0.34, 0.45], [0.12, 0], [-0.12, 0]], 0.05, M(0.3, y + 0.17, 0, 0, Math.PI / 2, 0), GOLD, { m: 5 }); break;
    case 'jingasa': g.cone(0, y + 0.22, 0, 0.5, 0.26, F, { n: 10, ...tm }); break;
    case 'norse': g.ball(0, y + 0.06, 0, 0.32, IRON, { n: 8, m: 5, sy: 1.15 }); g.cyl(0, y + 0.05, 0, 0.34, 0.08, '#8a6a34', { n: 9, m: 5 }); g.box(0.32, y - 0.06, 0, 0.06, 0.24, 0.08, IRON, { m: 5 }); break;
    case 'spangen': g.cone(0, y + 0.26, 0, 0.33, 0.5, IRON, { n: 8, m: 5 }); g.box(-0.1, y - 0.1, 0, 0.36, 0.3, 0.58, IRON, { m: 7 }); g.cone(0, y + 0.6, 0, 0.07, 0.3, F, { n: 5, ...tm }); break;
    case 'kettle': g.cyl(0, y + 0.1, 0, 0.45, 0.08, IRON, { n: 10, m: 5, top: 0.9 }); dome(0.29, IRON); break;
    case 'great': g.cyl(0, y + 0.03, 0, 0.33, 0.56, '#aeb8c4', { n: 9, m: 5, top: 0.92 }); g.box(0.3, y + 0.06, 0, 0.06, 0.05, 0.42, DK); g.box(0.31, y + 0.03, 0, 0.06, 0.46, 0.06, GOLD, { m: 5 }); if (o.elite) g.cone(0, y + 0.55, 0, 0.1, 0.5, F, { n: 6, ...tm }); break;
    case 'hood': g.ball(-0.05, y + 0.06, 0, 0.33, F, { n: 8, ...tm }); g.cone(-0.26, y + 0.12, 0, 0.18, 0.4, F, { n: 6, rz: 1.3, ...tm }); break;
    case 'monk': g.ball(-0.06, y + 0.04, 0, 0.33, '#ffffff', { n: 8 }); g.box(0.02, y + 0.16, 0, 0.6, 0.05, 0.08, '#d23030'); break;
    case 'tricorne': g.ball(-0.03, y - 0.02, 0, 0.3, '#e8dcc8', { n: 7 }); g.plate([[0.46, 0], [-0.34, 0.42], [-0.34, -0.42]], 0.12, M(0, y + 0.24, 0, Math.PI / 2), '#1e1a22'); g.plate([[0.5, 0], [-0.38, 0.46], [-0.38, -0.46]], 0.05, M(0, y + 0.2, 0, Math.PI / 2), GOLD); g.ball(0, y + 0.3, 0, 0.22, '#1e1a22', { n: 7 }); break;
    case 'bandana': g.ball(-0.02, y + 0.08, 0, 0.3, F, { n: 8, ...tm }); g.box(-0.34, y + 0.04, 0.05, 0.22, 0.1, 0.06, F, { ry: 0.4, ...tm }); g.box(0.22, y + 0.02, 0, 0.12, 0.08, 0.5, F, tm); break;
    case 'turban': g.torus(0, y + 0.16, 0, 0.25, 0.13, '#fff8ea', { rx: Math.PI / 2 }); g.ball(0, y + 0.24, 0, 0.24, F, { n: 7, ...tm }); break;
    case 'spiky': g.ball(-0.03, y + 0.1, 0, 0.29, '#17120f', { n: 7 }); for (const [x, z, a, b, h] of [[0, 0, 0, 0, 0.62], [-0.16, 0.1, 0.5, 0.35, 0.6], [-0.16, -0.1, 0.5, -0.35, 0.6], [0.14, 0.08, -0.45, 0.3, 0.42], [0.14, -0.08, -0.45, -0.3, 0.42], [-0.22, 0, 1.0, 0, 0.6], [-0.02, 0.2, 0.1, 0.9, 0.45], [-0.02, -0.2, 0.1, -0.9, 0.45]]) g.cone(x - Math.sin(a) * 0.2, y + 0.24 + Math.cos(a) * h * 0.35, z + Math.sin(b) * 0.2, 0.15, h, '#17120f', { n: 5, rz: a, rx: b }); break;
    case 'crown': g.ball(-0.04, y + 0.05, 0, 0.29, o.hair || '#5a3a20', { n: 8 }); g.cyl(0, y + 0.24, 0, 0.29, 0.16, GOLD, { n: 8, top: 1.1, m: 5 }); for (let i = 0; i < 6; i++) g.cone(Math.cos(i * TAU / 6) * 0.29, y + 0.4, Math.sin(i * TAU / 6) * 0.29, 0.07, 0.2, GOLD, { n: 4, m: 5 }); break;
    case 'khepresh': g.ball(-0.04, y + 0.16, 0, 0.32, '#2a62c8', { n: 9, sy: 1.25 }); g.cyl(0.02, y + 0.06, 0, 0.31, 0.08, GOLD, { n: 9 }); break;
    default: g.ball(-0.04, y + 0.07, 0, 0.29, o.hair || '#5a3a20', { n: 7 });
  }
}
function shield(g, S, y, o) {
  if (!S) return; g.part = 4; const F = '#ffffff', tm = { m: 4, part: 4 }, x = 0.2, h = 1.0 + y, z = -0.62, disk = (r, c, m = 0, th = 0.1) => g.cyl(x, h, z, r, th, c, { n: 12, rx: Math.PI / 2, ry: 0, m, part: 4 });
  switch (S) {
    case 'hoplon': disk(0.55, BRONZE, 5); g.cyl(x, h, z - 0.05, 0.45, 0.08, F, { n: 12, rx: Math.PI / 2, ...tm }); g.ball(x, h, z - 0.1, 0.13, BRONZE, { n: 6, m: 5, part: 4 }); break;
    case 'viking': disk(0.52, F, 4); g.cyl(x, h, z - 0.03, 0.54, 0.05, '#4a3220', { n: 12, rx: Math.PI / 2, part: 4 }); g.cyl(x, h, z - 0.06, 0.44, 0.06, F, { n: 12, rx: Math.PI / 2, ...tm }); g.box(x, h, z - 0.1, 0.14, 0.86, 0.03, '#f6ead0', { part: 4 }); g.box(x, h, z - 0.1, 0.86, 0.14, 0.03, '#f6ead0', { part: 4 }); g.ball(x, h, z - 0.1, 0.15, IRON, { n: 7, m: 5, part: 4 }); break;
    case 'round': disk(0.46, '#c9a060', 0); g.cyl(x, h, z - 0.05, 0.3, 0.06, F, { n: 10, rx: Math.PI / 2, ...tm }); g.ball(x, h, z - 0.08, 0.1, BRONZE, { n: 6, part: 4 }); break;
    case 'egy': g.plate([[-0.38, -0.6], [0.38, -0.6], [0.38, 0.35], [0.22, 0.6], [-0.22, 0.6], [-0.38, 0.35]], 0.09, M(x, h, z), '#f0dcae', { part: 4 }); g.plate([[-0.28, -0.5], [0.28, -0.5], [0.28, 0.05], [-0.28, 0.05]], 0.12, M(x, h, z), F, tm); break;
    case 'hide': g.plate([[-0.3, -0.6], [0, -0.7], [0.3, -0.6], [0.36, 0], [0.3, 0.6], [0, 0.7], [-0.3, 0.6], [-0.36, 0]], 0.08, M(x, h, z), '#b9824a', { part: 4 }); g.box(x, h, z - 0.06, 0.12, 1, 0.04, F, tm); break;
    case 'wicker': g.box(x, h, z, 0.72, 1.15, 0.09, '#cfa35a', { m: 3, part: 4 }); g.box(x, h, z - 0.06, 0.5, 0.26, 0.05, F, tm); break;
    case 'tall': g.plate([[-0.3, -0.62], [0, -0.5], [0.3, -0.62], [0.36, 0.2], [0.18, 0.55], [0, 0.7], [-0.18, 0.55], [-0.36, 0.2]], 0.09, M(x, h, z), F, tm); g.box(x, h, z - 0.06, 0.06, 1.0, 0.04, '#e8c070', { part: 4 }); break;
    case 'kite': g.plate([[0, -0.85], [0.36, 0.05], [0.3, 0.45], [0, 0.6], [-0.3, 0.45], [-0.36, 0.05]], 0.09, M(x, h, z), F, tm); g.ball(x, h + 0.1, z - 0.06, 0.12, IRON, { n: 6, m: 5, part: 4 }); break;
    case 'heater': g.plate([[0, -0.6], [0.34, -0.12], [0.38, 0.45], [-0.38, 0.45], [-0.34, -0.12]], 0.1, M(x, h, z), F, tm); g.box(x, h + 0.02, z - 0.06, 0.12, 0.84, 0.03, '#fff4d8', { part: 4 }); g.box(x, h + 0.16, z - 0.06, 0.68, 0.12, 0.03, '#fff4d8', { part: 4 }); break;
    case 'pavise': g.plate([[-0.48, -0.95], [0.48, -0.95], [0.5, 0.5], [0.25, 0.72], [-0.25, 0.72], [-0.5, 0.5]], 0.12, M(x + 0.14, h - 0.02, z + 0.1, 0, -0.55), F, tm); g.box(x + 0.14, h, z + 0.02, 0.14, 1.5, 0.05, '#fff4d8', { ry: -0.55, part: 4 }); break;
  }
  g.part = 0;
}
function weapon(g, w, y, o) {
  if (!w) return; const hx = 0.12, hy = 0.8 + y, z = 0.46, P8 = { part: 8 }, P9 = { part: 9 }, P10 = { part: 10 };
  const pole = (a, b, r = 0.045, c = W) => g.bar([hx, hy + a, z], [hx, hy + b, z], r, c, P8), tip = (b, h = 0.32, r = 0.09, c = IRON) => g.cone(hx, hy + b + h / 2, z, r, h, c, { n: 4, m: 5, ...P8 });
  switch (w) {
    case 'spear': pole(-0.75, 1.6); tip(1.6); break;
    case 'pike': pole(-0.75, 2.7); tip(2.7, 0.36); break;
    case 'halberd': pole(-0.75, 1.7); tip(1.7, 0.4); g.plate([[0, -0.2], [0.42, -0.1], [0.5, 0.12], [0.36, 0.3], [0, 0.14]], 0.06, M(hx, hy + 1.45, z), IRON, { m: 5, ...P8 }); break;
    case 'ji': pole(-0.75, 1.75); tip(1.75, 0.38); g.box(hx + 0.2, hy + 1.55, z, 0.62, 0.1, 0.05, IRON, { m: 5, ...P8 }); g.box(hx + 0.05, hy + 1.3, z, 0.08, 0.5, 0.05, IRON, { m: 5, ...P8 }); g.box(hx - 0.04, hy + 1.2, z, 0.16, 0.16, 0.1, '#ffffff', { m: 4, part: 8 }); break;
    case 'naginata': pole(-0.75, 1.35); g.plate([[0, 0], [0.1, 0.02], [0.2, 0.5], [0.16, 0.85], [0.03, 0.45]], 0.05, M(hx - 0.04, hy + 1.3, z), '#e4ecf4', { m: 5, ...P8 }); break;
    case 'hook': pole(-0.75, 1.7); g.torus(hx + 0.2, hy + 1.75, z, 0.2, 0.05, IRON, { arc: 3.8, rz: -0.8, m: 5, ...P8 }); break;
    case 'banner': pole(-0.8, 2.5, 0.05); tip(2.5, 0.25, 0.1, GOLD); g.plate([[0, 0], [-1.25, 0], [-1.1, -0.45], [-1.3, -0.9], [0, -0.9]], 0.04, M(hx - 0.04, hy + 2.45, z), '#ffffff', { m: 4, part: 8 }); break;
    case 'torch': pole(-0.2, 0.7); g.ball(hx, hy + 0.85, z, 0.16, '#ffb03a', { n: 6, sy: 1.5, ...P8 }); break;
    case 'staff': pole(-0.75, 1.3, 0.05); g.box(hx, hy + 1.35, z, 0.08, 0.5, 0.08, GOLD, P8); g.box(hx, hy + 1.45, z, 0.08, 0.08, 0.36, GOLD, P8); break;
    case 'sword': g.box(hx, hy + 0.55, z, 0.11, 0.85, 0.04, '#e6edf4', { m: 5, ...P9 }); g.cone(hx, hy + 1.05, z, 0.055, 0.16, '#e6edf4', { n: 4, ...P9 }); g.box(hx, hy + 0.12, z, 0.32, 0.07, 0.09, GOLD, P9); g.box(hx, hy, z, 0.07, 0.24, 0.07, W, P9); break;
    case 'cutlass': g.plate([[-0.05, 0.1], [0.05, 0.1], [0.14, 0.5], [0.1, 0.85], [-0.06, 1.0], [0, 0.5]], 0.05, M(hx, hy, z), '#e6edf4', { m: 5, ...P9 }); g.torus(hx + 0.05, hy + 0.02, z, 0.13, 0.035, GOLD, P9); break;
    case 'khopesh': g.plate([[-0.04, 0.05], [0.05, 0.05], [0.05, 0.4], [0.26, 0.62], [0.22, 0.95], [0.08, 1.02], [0.12, 0.72], [-0.04, 0.45]], 0.06, M(hx, hy, z), BRONZE, { m: 5, ...P9 }); break;
    case 'axe': g.bar([hx, hy - 0.25, z], [hx, hy + 0.85, z], 0.045, W, P9); g.plate([[0, -0.1], [0.34, -0.26], [0.42, 0], [0.34, 0.26], [0, 0.1]], 0.07, M(hx, hy + 0.72, z), '#dce4ec', { m: 5, ...P9 }); break;
    case 'dane': g.bar([hx, hy - 0.5, z], [hx, hy + 1.25, z], 0.05, W, P9); g.plate([[0, -0.1], [0.42, -0.4], [0.54, 0], [0.42, 0.4], [0, 0.1]], 0.08, M(hx, hy + 1.1, z), '#e4ecf4', { m: 5, ...P9 }); break;
    case 'bow': g.torus(hx + 0.02, hy + 0.02, z - 0.1, 0.62, 0.05, '#8a5426', { arc: 2.6, rz: -1.3, ...P10 }); g.bar([hx + 0.18, hy - 0.58, z - 0.1], [hx + 0.18, hy + 0.62, z - 0.1], 0.015, '#f4ecd8', P10); g.bar([hx - 0.1, hy, z - 0.1], [hx + 0.85, hy, z - 0.1], 0.022, '#e8dcc0', P10); g.cyl(-0.38, 1.2 + y, 0.16, 0.12, 0.7, '#7a4a26', { n: 6, rz: 0.35 }); g.box(-0.52, 1.6 + y, 0.16, 0.16, 0.14, 0.16, '#fff8e8', { rz: 0.35 }); break;
    case 'xbow': g.box(hx + 0.2, hy + 0.02, z - 0.1, 0.95, 0.12, 0.13, '#7a4a26', P10); g.torus(hx + 0.45, hy + 0.05, z - 0.1, 0.5, 0.055, '#4a3a30', { arc: 2.4, rx: Math.PI / 2, rz: -1.2, ...P10 }); g.bar([hx + 0.45, hy + 0.1, z - 0.1], [hx + 1.02, hy + 0.1, z - 0.1], 0.03, IRON, P10); break;
    case 'musket': g.box(hx - 0.12, hy - 0.02, z - 0.08, 0.5, 0.16, 0.1, '#6a3e20', P10); g.bar([hx, hy + 0.05, z - 0.08], [hx + 1.35, hy + 0.05, z - 0.08], 0.05, '#6a3e20', P10); g.bar([hx + 0.2, hy + 0.1, z - 0.08], [hx + 1.5, hy + 0.1, z - 0.08], 0.035, '#9aa4b0', { m: 5, ...P10 }); break;
    case 'sling': g.bar([hx, hy, z], [hx + 0.55, hy + 0.3, z], 0.03, '#c9a878', P10); g.ball(hx + 0.6, hy + 0.32, z, 0.1, '#8a8478', { n: 6, ...P10 }); break;
    case 'heal': g.box(hx + 0.12, hy - 0.05, z, 0.3, 0.26, 0.2, '#ffffff', P9); g.box(hx + 0.12, hy + 0.02, z - 0.11, 0.2, 0.06, 0.02, '#d23030', P9); g.box(hx + 0.12, hy + 0.02, z - 0.11, 0.06, 0.2, 0.02, '#d23030', P9); break;
  }
}
function horse(g, col, barding, dark) {
  const o = { ao: [0.7, 1.4, 0.75] };
  g.ball(0, 1.3, 0, 0.42, col, { n: 9, sx: 2.05, sy: 1.02, sz: 0.95, ...o }); g.ball(-0.62, 1.34, 0, 0.43, col, { n: 8 }); g.ball(0.6, 1.36, 0, 0.4, col, { n: 8 });
  g.tube([[0.62, 1.45, 0], [0.95, 1.85, 0], [1.16, 2.2, 0]], t => 0.3 - t * 0.1, col, { n: 7 }); g.ball(1.3, 2.18, 0, 0.19, col, { n: 7, sx: 1.9, sy: 0.95, rz: -0.55 }); for (const z of [-0.09, 0.09]) g.cone(1.08, 2.44, z, 0.06, 0.2, col, { n: 4 });
  g.plate([[0.5, 1.6], [0.98, 2.42], [1.12, 2.44], [0.94, 1.95], [0.7, 1.55]], 0.1, M(-0.06, 0.02, 0), dark); g.tube([[-0.98, 1.5, 0], [-1.25, 1.3, 0], [-1.3, 0.8, 0]], t => 0.13 - t * 0.04, dark, { n: 5 });
  for (const [p, x, z] of [[11, 0.62, -0.2], [12, 0.62, 0.2], [13, -0.62, -0.2], [14, -0.62, 0.2]]) { g.box(x, 0.72, z, 0.21, 0.72, 0.2, col, { part: p }); g.box(x, 0.24, z, 0.15, 0.4, 0.15, col, { part: p }); g.box(x + 0.02, 0.06, z, 0.22, 0.14, 0.2, '#2a2018', { part: p }); }
  if (barding) { g.ball(0, 1.26, 0, 0.47, '#ffffff', { n: 9, sx: 2.1, sy: 1.12, sz: 1.0, m: 4 }); g.box(1.3, 2.26, 0, 0.42, 0.16, 0.26, IRON, { rz: -0.55, m: 5 }); } else g.box(-0.05, 1.66, 0, 0.8, 0.12, 0.72, '#ffffff', { m: 4 });
  g.box(-0.05, 1.74, 0, 0.56, 0.12, 0.42, '#5a3420');
}
const FIGS = new Map();
// Tenue : { cu : culture, w : arme, h, sh, elite, horse… } ; key : identifiant unique.
export function figGeo(key, def, det = 0.8) {
  key += '|' + det; let g = FIGS.get(key); if (g) return g;
  const G = new Geo(), L = { ...LOOK[def.cu], ...(def.look || {}) };
  G.det = det; if (def.horse) { horse(G, def.horse === true ? '#7a4a2a' : def.horse, def.barding, def.mane || '#2a1c14'); G.lift = 0.98; if (!def.solo) person(G, L, def); G.lift = 0; }
  else person(G, L, def);
  g = G.build(); g.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 4); FIGS.set(key, g); return g;
}
// Foule : range les soldats par tenue ; begin() puis add()… puis end() à chaque image.
export class Crowd {
  constructor(scene, o = {}) { this.scene = scene; this.sets = new Map(); this.o = o; this.sh = new Inst(scene, blobGeo(), blobMat(), 256); this.sh.mesh.renderOrder = 1; this._m = new T.Matrix4(); this._c = new T.Color(); this.det = 0.8; }
  begin() { for (const s of this.sets.values()) s.n = 0; this.sh.n = 0; }
  // mode : 0 repos, 1 marche, 2 tir, 3 mêlée, 4 rame, 5 mort, 6 joie, 7 charge. amp : cadence (ou phase de la rame). t0 : date du geste.
  add(key, def, x, y, z, yaw, scale, mode, phase, t0, amp, tint, shadow = true, roll = null) {
    const kk = this.det < 0.7 ? key + '~' : key; let s = this.sets.get(kk);
    if (!s) { s = this._set(figGeo(key, def, this.det)); this.sets.set(kk, s); }
    if (s.n >= s.cap) this._grow(s);
    const i = s.n++, c = Math.cos(yaw) * scale, q = Math.sin(yaw) * scale, a = s.mat.array, o = i * 16;
    if (roll) { this._m.makeRotationY(-yaw).premultiply(roll); const e = this._m.elements; for (let k = 0; k < 12; k++) a[o + k] = (k & 3) === 3 ? 0 : e[k] * scale; }
    else { a[o] = c; a[o + 1] = 0; a[o + 2] = q; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = scale; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = -q; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0; }
    a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
    const A = s.iA.array; A[i * 4] = mode; A[i * 4 + 1] = phase; A[i * 4 + 2] = t0; A[i * 4 + 3] = amp;
    let col = TINT.get(tint); if (!col) { this._c.set(tint); TINT.set(tint, (col = [this._c.r, this._c.g, this._c.b])); }
    const B = s.iT.array; B[i * 4] = col[0]; B[i * 4 + 1] = col[1]; B[i * 4 + 2] = col[2]; B[i * 4 + 3] = 1;
    if (shadow && mode !== 5) this.sh.put(x, y + 0.06, z, def.horse ? scale * 1.25 : scale * 0.62, yaw);
  }
  _set(geo) {
    const g = geo.clone(); g.boundingSphere = geo.boundingSphere; const s = { geo: g, cap: 64, n: 0 };
    s.a = new T.InstancedMesh(g, paintMat({ fig: true }), 64); s.b = this.o.noInk ? null : new T.InstancedMesh(g, inkMat(true, 1.25), 64); this._attrs(s);
    for (const m of [s.a, s.b]) if (m) { m.frustumCulled = false; this.scene.add(m); } if (s.b) s.b.isInk = true; s.a.receiveShadow = true; s.a.castShadow = false; return s;
  }
  _attrs(s) {
    s.mat = new T.InstancedBufferAttribute(new Float32Array(s.cap * 16), 16); s.iA = new T.InstancedBufferAttribute(new Float32Array(s.cap * 4), 4); s.iT = new T.InstancedBufferAttribute(new Float32Array(s.cap * 4), 4);
    for (const b of [s.mat, s.iA, s.iT]) b.setUsage(T.DynamicDrawUsage); s.geo.setAttribute('iA', s.iA); s.geo.setAttribute('iT', s.iT); s.a.instanceMatrix = s.mat; if (s.b) s.b.instanceMatrix = s.mat;
  }
  _grow(s) { const o = [s.mat.array, s.iA.array, s.iT.array]; s.cap *= 2; const old = s.geo; s.geo = old.clone(); s.geo.boundingSphere = old.boundingSphere; s.a.geometry = s.geo; if (s.b) s.b.geometry = s.geo; this._attrs(s); s.mat.array.set(o[0]); s.iA.array.set(o[1]); s.iT.array.set(o[2]); old.dispose(); }
  end() { for (const s of this.sets.values()) { s.a.count = s.n; s.a.visible = s.n > 0; if (s.b) { s.b.count = s.n; s.b.visible = s.n > 0 && U.uInk.value > 0; } if (s.n) for (const b of [s.mat, s.iA, s.iT]) { b.clearUpdateRanges(); b.addUpdateRange(0, s.n * b.itemSize); b.needsUpdate = true; } } this.sh.flush(); }
  dispose() { for (const s of this.sets.values()) { this.scene.remove(s.a); if (s.b) this.scene.remove(s.b); s.geo.dispose(); s.a.dispose(); if (s.b) s.b.dispose(); } this.sets.clear(); this.sh.dispose(); }
}
const TINT = new Map();
// Petit réservoir d'instances (ombres rondes, flèches, rames…)
export class Inst {
  constructor(scene, geo, mat, cap = 128, ink = 0) { this.scene = scene; this.cap = cap; this.n = 0; this.geo = geo; this.mat = mat; this.ink = ink; this._mk(); }
  _mk() { this.mesh = new T.InstancedMesh(this.geo, this.mat, this.cap); this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); this.scene.add(this.mesh); if (this.ink) { this.im = new T.InstancedMesh(this.geo, inkMat(false, this.ink), this.cap); this.im.instanceMatrix = this.mesh.instanceMatrix; this.im.frustumCulled = false; this.im.isInk = true; this.scene.add(this.im); } }
  _room() { if (this.n < this.cap) return; const old = this.mesh, oi = this.im, a = old.instanceMatrix.array; this.cap *= 2; this.scene.remove(old); if (oi) this.scene.remove(oi); const ro = old.renderOrder, cs = old.castShadow; this._mk(); this.mesh.renderOrder = ro; this.mesh.castShadow = cs; this.mesh.instanceMatrix.array.set(a); old.dispose(); if (oi) oi.dispose(); }
  put(x, y, z, s, yaw = 0) { this._room(); const a = this.mesh.instanceMatrix.array, o = this.n++ * 16, c = Math.cos(yaw) * s, q = Math.sin(yaw) * s; a.fill(0, o, o + 16); a[o] = c; a[o + 2] = q; a[o + 5] = s; a[o + 8] = -q; a[o + 10] = c; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1; }
  putM(m) { this._room(); m.toArray(this.mesh.instanceMatrix.array, this.n++ * 16); }
  flush() { const b = this.mesh.instanceMatrix; this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.im) { this.im.count = this.n; this.im.visible = this.n > 0; } if (this.n) { b.clearUpdateRanges(); b.addUpdateRange(0, this.n * 16); b.needsUpdate = true; } this.n = 0; }
  dispose() { this.scene.remove(this.mesh); if (this.im) this.scene.remove(this.im); this.mesh.dispose(); }
}
let _bg = null; function blobGeo() { if (_bg) return _bg; _bg = new T.CircleGeometry(1, 14); _bg.rotateX(-Math.PI / 2); return _bg; }
let _bm = null; function blobMat() { return _bm || (_bm = new T.MeshBasicMaterial({ color: '#0a1020', transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); }
// Matrice qui aligne +x sur la direction (dx,dy,dz)
const _X = new T.Vector3(1, 0, 0), _d = new T.Vector3(), _pp = new T.Vector3(), _ss = new T.Vector3(), _qq = new T.Quaternion();
export function aimM(out, x, y, z, dx, dy, dz, s = 1, sl = s) { _d.set(dx, dy, dz).normalize(); _qq.setFromUnitVectors(_X, _d); return out.compose(_pp.set(x, y, z), _qq, _ss.set(sl, s, s)); }

// ================================================================================================================
// FUMÉE, FEU, ÉCUME, ÉCLATS : particules calculées par la carte graphique (écrites une seule fois à leur naissance).
// Genres : 0 bouffée, 1 flamme, 2 étincelle, 3 gerbe d'eau, 4 débris, 5 anneau d'écume à plat, 6 lueur
// ================================================================================================================
export class Puffs {
  constructor(scene, cap = 1400) {
    this.cap = cap; this.i = 0; this.dirty = []; const g = new T.InstancedBufferGeometry(); const q = new T.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    const mk = (n, k) => { const a = new T.InstancedBufferAttribute(new Float32Array(cap * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.a = mk('a0', 4); this.b = mk('a1', 4); this.c = mk('a2', 4); this.d = mk('a3', 4); this.a.array.fill(0); for (let i = 0; i < cap; i++) this.a.array[i * 4 + 3] = -999;
    g.instanceCount = cap; g.boundingSphere = new T.Sphere(new T.Vector3(), 1e9);
    this.mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), uLit: { value: new T.Color(1, 1, 1) } },
      vertexShader: `uniform float uT; attribute vec4 a0,a1,a2,a3; varying vec2 vU; varying float vL,vK,vS; varying vec3 vC;\n#include <fog_pars_vertex>\nvoid main(){ float age=uT-a0.w, L=age/a1.w; vL=L; vK=a3.w; vC=a2.rgb; vU=uv; vS=fract(a0.x*.37+a0.z*.71+a0.w*3.1);
        vec4 mvPosition=vec4(0.,0.,0.,1.);
        if(L<0.||L>1.){ gl_Position=vec4(2.,2.,2.,1.); } else { float gr=(a3.w>1.5&&a3.w<4.5)?-9.:(a3.w<.5?.25:0.); float dr=(a3.w<.5)?(1.-exp(-age*1.6))/1.6:age; vec3 p=a0.xyz+a1.xyz*dr+vec3(0.,.5*gr*age*age*(a3.w<.5?1.:a3.z),0.); float s=mix(a3.x,a3.y,1.-(1.-L)*(1.-L));
        if(a3.w>4.5&&a3.w<5.5){ vec3 q=p+vec3(position.x*s,0.,position.y*s); mvPosition=viewMatrix*vec4(q,1.); }
        else { float an=vS*6.28+(a3.w<.5?age*.3:a3.w>3.5&&a3.w<4.5?age*7.:0.); if(a3.w>.5&&a3.w<1.5) an=0.; vec2 c=vec2(cos(an),sin(an)); vec2 k=position.xy; if(a3.w>3.5&&a3.w<4.5) k.y*=.28; k=vec2(k.x*c.x-k.y*c.y,k.x*c.y+k.y*c.x); mvPosition=viewMatrix*vec4(p,1.); mvPosition.xy+=k*s; }
        gl_Position=projectionMatrix*mvPosition; }\n#include <fog_vertex>\n}`,
      fragmentShader: `uniform float uT; uniform vec3 uLit; varying vec2 vU; varying float vL,vK,vS; varying vec3 vC;\n#include <common>\n#include <fog_pars_fragment>\n${NOISE}void main(){ vec2 p=vU*2.-1.; float r=length(p); vec3 c=vC; float a=0.;
        if(vK<.5){ float n=vn(p*1.7+vS*40.+vL*1.2)*.55+vn(p*3.6+vS*9.)*.25; float e=r+n*.55-.28; float cut=mix(.72,.18,vL*vL); a=smoothstep(cut,cut-.08,e); float sh=smoothstep(-.5,.55,p.y+p.x*.35+n*.5-.25); vec3 vc=pow(vC,vec3(.68)); c=mix(vc*.62,vc*1.1,sh); c*=uLit; a*=.86*(1.-smoothstep(.72,1.,vL)); }
        else if(vK<1.5){ float n=vn(vec2(p.x*2.2+vS*20.,p.y*1.6-uT*3.2)); float w=(.62-.55*(p.y*.5+.5))*(1.-vL*.55); float e=abs(p.x+(n-.5)*.5)/max(w,.02); a=smoothstep(1.,.86,e)*smoothstep(-1.,-.82,p.y)*smoothstep(1.,.5,p.y+n*.5)*(1.-smoothstep(.75,1.,vL)); float h=e*.7+(p.y*.5+.5)*.75; c=h<.42?vec3(1.,.92,.5):h<.75?vec3(1.,.55,.1):vec3(.86,.16,.05); }
        else if(vK<2.5){ a=smoothstep(1.,.2,r)*(1.-vL); c=vC*1.4; }
        else if(vK<3.5){ float n=vn(p*3.+vS*30.); a=smoothstep(.85,.7,r+n*.4)*(1.-smoothstep(.6,1.,vL)); c=mix(vC*.8,vC,step(.0,p.y))*uLit; }
        else if(vK<4.5){ a=step(max(abs(p.x),abs(p.y)),.95)*(1.-smoothstep(.85,1.,vL)); c=vC*uLit; }
        else if(vK<5.5){ float n=vn(p*4.+vS*30.); float q=abs(r-.74+n*.14); a=smoothstep(.2*(1.-vL)+.02,.0,q-.03)*(1.-vL)*.85; c=vC*uLit; }
        else { a=pow(max(0.,1.-r),2.)*(1.-vL)*.8; c=vC*1.3; gl_FragColor=vec4(c*a,0.); \n#include <colorspace_fragment>\n return; }
        if(a<.02) discard; gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n#include <fog_fragment>\n gl_FragColor=vec4(gl_FragColor.rgb*a,a); }` });
    this.mat.uniforms.uT = U.uT; this.mesh = new T.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh); this._c = new T.Color(); this.lo = 1e9; this.hi = -1;
  }
  add(k, x, y, z, vx, vy, vz, life, s0, s1, col, grav = 1, delay = 0) {
    const i = this.i; this.i = (i + 1) % this.cap; const j = i * 4; let c = TINT.get(col); if (!c) { this._c.set(col); TINT.set(col, (c = [this._c.r, this._c.g, this._c.b])); }
    const A = this.a.array, B = this.b.array, C = this.c.array, D = this.d.array; A[j] = x; A[j + 1] = y; A[j + 2] = z; A[j + 3] = U.uT.value + delay; B[j] = vx; B[j + 1] = vy; B[j + 2] = vz; B[j + 3] = life; C[j] = c[0]; C[j + 1] = c[1]; C[j + 2] = c[2]; D[j] = s0; D[j + 1] = s1; D[j + 2] = grav; D[j + 3] = k;
    if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i;
  }
  flush() { if (this.hi < 0) return; for (const b of [this.a, this.b, this.c, this.d]) { b.clearUpdateRanges(); b.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); b.needsUpdate = true; } this.lo = 1e9; this.hi = -1; }
  clear() { for (let i = 0; i < this.cap; i++) this.a.array[i * 4 + 3] = -999; this.lo = 0; this.hi = this.cap - 1; }
  // recettes
  smoke(x, y, z, s = 4, col = '#8a8580', n = 1, up = 3) { for (let i = 0; i < n; i++) this.add(0, x + (Math.random() - 0.5) * s, y, z + (Math.random() - 0.5) * s, U.uWind.value.x * 2 + (Math.random() - 0.5), up * (0.7 + Math.random() * 0.6), U.uWind.value.y * 2 + (Math.random() - 0.5), 2.2 + Math.random() * 1.8, s * 0.6, s * 2.2, col); }
  fire(x, y, z, s = 3, n = 1) { for (let i = 0; i < n; i++) this.add(1, x + (Math.random() - 0.5) * s * 0.8, y + s * 0.45, z + (Math.random() - 0.5) * s * 0.8, U.uWind.value.x * 0.6, 1.2 + Math.random() * 1.5, U.uWind.value.y * 0.6, 0.45 + Math.random() * 0.45, s * (0.7 + Math.random() * 0.6), s * 0.5, '#ffffff'); if (Math.random() < 0.3) this.add(2, x, y + s, z, (Math.random() - 0.5) * 3, 5 + Math.random() * 4, (Math.random() - 0.5) * 3, 1.1, 0.5, 0.2, '#ffb040', 0.2); }
  splash(x, z, s = 4, col = '#eefaff') { for (let i = 0; i < 7; i++) { const a = Math.random() * TAU, v = s * (0.4 + Math.random() * 0.6); this.add(3, x, 0.3, z, Math.cos(a) * v, s * (1.6 + Math.random() * 1.6), Math.sin(a) * v, 0.75 + Math.random() * 0.35, s * 0.35, s * 0.75, col, 0.9); } this.add(5, x, 0.35, z, 0, 0, 0, 1.3, s * 0.8, s * 4, col); }
  debris(x, y, z, s = 3, col = '#7a4e2a', n = 8) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 3 + Math.random() * 7; this.add(4, x, y, z, Math.cos(a) * v, 5 + Math.random() * 9, Math.sin(a) * v, 1.1 + Math.random() * 0.6, s * (0.4 + Math.random() * 0.7), s * 0.4, col, 1); } }
  burst(x, y, z, s = 6) { this.add(6, x, y, z, 0, 0, 0, 0.35, s * 3, s * 5, '#ffcc66'); for (let i = 0; i < 6; i++) { const a = Math.random() * TAU; this.add(1, x + Math.cos(a) * s * 0.3, y, z + Math.sin(a) * s * 0.3, Math.cos(a) * 3, 3, Math.sin(a) * 3, 0.5, s, s * 1.4, '#ffffff'); } this.smoke(x, y, z, s, '#4a4440', 4, 4); this.debris(x, y, z, s * 0.4, '#5a3a22', 6); }
}

// ================================================================================================================
// CIEL, LUMIÈRE, EAU
// ================================================================================================================
export const SKY = {
  jour:     { top: '#2f86d8', hor: '#c4e6f2', low: '#dff0ea', sun: '#fff3d6', si: 2.5, amb: '#bfd9ff', gnd: '#c8a878', ai: 1.55, el: 0.95, az: 0.7, cloud: 0.5, cc: '#ffffff', cs: '#a9c4dc', fog: '#c2dfea' },
  aube:     { top: '#4a78b8', hor: '#ffd2a0', low: '#ffe6c0', sun: '#ffd9a0', si: 2.4, amb: '#c8c8f0', gnd: '#c89a80', ai: 1.7, el: 0.42, az: 2.5, cloud: 0.55, cc: '#ffe3c8', cs: '#c08a9a', fog: '#f2cfae' },
  couchant: { top: '#3a4a86', hor: '#ff9a4a', low: '#ffc878', sun: '#ffb060', si: 3.3, amb: '#c4b4e4', gnd: '#d08a68', ai: 1.75, el: 0.36, az: 2.2, cloud: 0.6, cc: '#ffb488', cs: '#7a4a78', fog: '#eda070' },
  nuit:     { top: '#0a1330', hor: '#2a4474', low: '#30507c', sun: '#a8c4ff', si: 1.15, amb: '#5a78c8', gnd: '#28304a', ai: 0.95, el: 0.7, az: 2.4, cloud: 0.4, cc: '#4a5f92', cs: '#1a2648', fog: '#22365e', stars: 1 },
  orage:    { top: '#2a3440', hor: '#7a8a92', low: '#8a9a9c', sun: '#cfdde2', si: 1.1, amb: '#9ab0bc', gnd: '#5a5a50', ai: 1.25, el: 0.9, az: 1.2, cloud: 0.95, cc: '#76848e', cs: '#2e3842', fog: '#7c8a90' },
  brume:    { top: '#a4b8c2', hor: '#dfe6e2', low: '#e6eae4', sun: '#fff0d8', si: 1.5, amb: '#d0dce4', gnd: '#b0aca0', ai: 1.55, el: 0.6, az: 1.0, cloud: 0.7, cc: '#eef2ee', cs: '#c2ccd0', fog: '#d4dcd8' },
};
SKY.day = SKY.jour; SKY.dawn = SKY.aube; SKY.dusk = SKY.couchant; SKY.night = SKY.nuit;
export class Sky {
  constructor(scene, name = 'jour', o = {}) {
    this.scene = scene; const g = new T.SphereGeometry(1, 24, 14);
    this.mat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { uT: U.uT, top: { value: new T.Color() }, hor: { value: new T.Color() }, low: { value: new T.Color() }, sunC: { value: new T.Color() }, cc: { value: new T.Color() }, cs: { value: new T.Color() }, sd: { value: new T.Vector3() }, k: { value: new T.Vector4() } },
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.); gl_Position=p.xyww; }',
      fragmentShader: `uniform float uT; uniform vec3 top,hor,low,sunC,cc,cs,sd; uniform vec4 k; varying vec3 vD; ${NOISE}
      void main(){ vec3 d=normalize(vD); float y=d.y; vec3 c=mix(hor,top,smoothstep(0.,.55,y)); c=mix(c,low,smoothstep(.06,-.05,y)); float s=max(0.,dot(d,sd)); c+=sunC*(pow(s,9.)*.22+pow(s,60.)*.3)*(1.-k.y*.7);
      float disc=smoothstep(k.y>.5?.9986:.9975,k.y>.5?.9989:.998,s); c=mix(c,sunC*1.25,disc);
      if(k.y>.5){ vec2 q=vec2(atan(d.z,d.x)*28.,y*46.); float h=h21(floor(q)); vec2 f=fract(q)-.5; c+=vec3(.9,.95,1.)*step(.93,h)*smoothstep(.16,.02,length(f+(h-.96)*6.))*(.6+.4*sin(uT*2.+h*90.))*smoothstep(.02,.2,y); }
      if(y>.0){ float at=atan(d.z,d.x); vec2 q=vec2(at*3.2+uT*.006,y*7.5-y*y*3.); float n=fbm(q+3.)+.28*vn(q*5.+uT*.02), sh=fbm(q+3.)-fbm(q+3.+vec2(.06,.22)); if(at>2.){ vec2 q2=q-vec2(20.1062,0.); float mq=smoothstep(2.,3.1,at); n=mix(n,fbm(q2+3.)+.28*vn(q2*5.+uT*.02),mq); sh=mix(sh,fbm(q2+3.)-fbm(q2+3.+vec2(.06,.22)),mq); } float e=smoothstep(1.02-k.x*.52,1.10-k.x*.52,n+.12*(1.-y)); float li=smoothstep(-.05,.18,sh+.02); vec3 cl=mix(cs,cc,li); c=mix(c,cl,e*smoothstep(0.,.09,y)*(1.-smoothstep(.55,.95,y))*.92); }
      gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` });
    this.mesh = new T.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = -10; scene.add(this.mesh);
    this.sun = new T.DirectionalLight('#fff', 2); this.sun.castShadow = true; this.sun.shadow.mapSize.set(o.shadow || 2048, o.shadow || 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.35; this.hemi = new T.HemisphereLight('#fff', '#888', 1); scene.add(this.sun, this.sun.target, this.hemi);
    scene.fog = new T.Fog('#fff', 200, 900); this.dir = new T.Vector3(); this.set(name, o);
  }
  set(name, o = {}) {
    const S = { ...(SKY[name] || SKY.jour), ...o }; this.S = S; const u = this.mat.uniforms; u.top.value.set(S.top); u.hor.value.set(S.hor); u.low.value.set(S.low); u.sunC.value.set(S.sun); u.cc.value.set(S.cc); u.cs.value.set(S.cs); u.k.value.set(S.cloud, S.stars || 0, 0, 0);
    this.angle(S.az, S.el); this.sun.color.set(S.sun); this.sun.intensity = S.si; this.hemi.color.set(S.amb); this.hemi.groundColor.set(S.gnd); this.hemi.intensity = S.ai; this.scene.fog.color.set(S.fog);
    this.lit = new T.Color(S.sun).lerp(new T.Color(S.amb), 0.5).multiplyScalar(clamp(0.35 + S.si * 0.27, 0.4, 1.05));
  }
  angle(az, el) { this.dir.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize(); this.mat.uniforms.sd.value.copy(this.dir); }
  // zone couverte par les ombres
  aim(x, z, r, y = 0) { const s = this.sun, c = s.shadow.camera; s.target.position.set(x, y, z); s.position.copy(this.dir).multiplyScalar(r * 2.2).add(s.target.position); if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = r * 4.6; c.updateProjectionMatrix(); } }
  fog(a, b) { this.scene.fog.near = a; this.scene.fog.far = b; }
}
export const SEA = {
  nil: ['#2f7f74', '#3f9a80', '#8fbf86', '#eef6e0'], egee: ['#0f6fb0', '#1a92c4', '#5fd6cc', '#ffffff'], asie: ['#2b6f78', '#4a9088', '#9ab98a', '#f2f4e2'], nord: ['#1f4f66', '#2f7080', '#6aa39c', '#f0f6f4'],
  caraibes: ['#0a6fae', '#12a0c4', '#5fe0cc', '#ffffff'], huanghe: ['#8f6e3a', '#ab8848', '#c9a96a', '#f6ead0'],
};
export const waveY = (x, z, t, A = 1) => A * (Math.sin(x * 0.05 + t * 0.9) * 0.45 + Math.sin(z * 0.045 + t * 1.15 + 1.7) * 0.4 + Math.sin((x + z) * 0.1 - t * 1.7) * 0.2);
// Plan d'eau. depth : texture des profondeurs (r : 0 terre → 1 profond) posée sur le rectangle [0,w]×[0,h].
export function makeWater(o = {}) {
  const w = o.w || 1200, h = o.h || 800, pad = o.pad == null ? 900 : o.pad, seg = o.seg || 110, cols = SEA[o.sea] || SEA.egee;
  const g = new T.PlaneGeometry(w + pad * 2, h + pad * 2, seg, seg); g.rotateX(-Math.PI / 2); g.translate(w / 2, 0, h / 2);
  const m = new T.MeshLambertMaterial({ color: '#ffffff' });
  const un = { uT: U.uT, tD: { value: o.depth || null }, hasD: { value: o.depth ? 1 : 0 }, uB: { value: new T.Vector2(w, h) }, c0: { value: new T.Color(cols[0]) }, c1: { value: new T.Color(cols[1]) }, c2: { value: new T.Color(cols[2]) }, c3: { value: new T.Color(cols[3]) }, uA: { value: o.amp == null ? 1 : o.amp }, uC: { value: new T.Vector2(...(o.cur || [0.5, 0.15])) }, uSk: { value: new T.Color(o.sky || '#bfe0f0') }, uZ: { value: o.scale || 1 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, un);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uA; varying vec3 vW;').replace('#include <begin_vertex>', 'vec3 transformed=position; transformed.y+=uA*(sin(position.x*.05+uT*.9)*.45+sin(position.z*.045+uT*1.15+1.7)*.4+sin((position.x+position.z)*.1-uT*1.7)*.2); vW=transformed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uT,hasD,uA,uZ; uniform sampler2D tD; uniform vec2 uB,uC; uniform vec3 c0,c1,c2,c3,uSk; varying vec3 vW;\n${NOISE}`)
      .replace('#include <color_fragment>', `
      vec2 q=vW.xz*uZ; float d=1.; if(hasD>.5) d=texture2D(tD,clamp(vW.xz/uB,vec2(.004),vec2(.996))).r;
      float n1=fbm(q*.022-uC*uT*.10), n2=fbm(q*.05+vec2(uT*.09,-uT*.06)+n1*2.);
      vec3 c=mix(c1,c0,smoothstep(.35,.95,d+ (n1-.5)*.35)); c=mix(c2,c,smoothstep(.06,.5,d+(n2-.5)*.16));
      float band=n2+vW.y*.09; c=mix(c,c*1.09+uSk*.025,smoothstep(.51,.57,band)); c=mix(c,c*.92,smoothstep(.41,.35,band));
      vec3 vd=normalize(cameraPosition-vW); float fr=pow(1.-max(0.,vd.y),4.); c=mix(c,uSk,fr*.55);
      float cr=vn(vec2(q.x*.11+q.y*.05-uT*.35,q.y*.34+uT*.2)); float cr2=vn(vec2(q.x*.5+uT*.5,q.y*1.4)); c=mix(c,c3,smoothstep(.875,.905,cr)*smoothstep(.52,.62,cr2)*(.12+.5*min(uA,1.6)));
      if(hasD>.5){ float sh=d*9.-uT*.35+ (n2-.5)*1.6; float ed=smoothstep(.42,.05,d); float ln=smoothstep(.72,.86,abs(fract(sh)*2.-1.)); c=mix(c,c3,ed*ln*.75*step(.02,d)); c=mix(c,c3,smoothstep(.10,.03,d)*.85*smoothstep(.0,.02,d)); }
      diffuseColor.rgb=c;`)
      .replace('#include <opaque_fragment>', `float sp=vn(q*.5+uT*.8)*vn(q*.67-uT*.6); outgoingLight+=uSk*smoothstep(.74,.82,sp)*.35*(1.-smoothstep(200.,600.,length(cameraPosition-vW)));\n#include <opaque_fragment>`);
  };
  const mesh = new T.Mesh(g, m); mesh.receiveShadow = true; mesh.un = un; return mesh;
}

// ================================================================================================================
// RENDU : écran, qualité qui s'adapte à la machine
// ================================================================================================================
export function createGfx(canvas, o = {}) {
  let r; try { r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: !!o.alpha, preserveDrawingBuffer: !!o.keep }); } catch { return null; }
  r.outputColorSpace = T.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NoToneMapping;
  const G = { r, W: 1, H: 1, q: o.q == null ? 3 : o.q, auto: o.auto !== false, dpr: 1 };
  const dprOf = () => Math.min((typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1, [1, 1.25, 1.6, 2][G.q]);
  G.resize = (w, h) => { w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); const d = dprOf(); if (w === G.W && h === G.H && d === G.dpr) return false; G.W = w; G.H = h; G.dpr = d; r.setPixelRatio(d); r.setSize(w, h, false); return true; };
  let slow = 0, fast = 0, last = 0, fr = 0;
  G.render = (scene, cam) => {
    const now = performance.now(), dt = now - last; last = now; fr++;
    if (G.auto && fr > 40 && dt < 400) { if (dt > 27) { slow++; fast = 0; } else { fast++; if (fast > 30) slow = Math.max(0, slow - 1); } if (slow > 45 && G.q > 0) { G.q--; slow = 0; const w = G.W; G.W = 0; G.resize(w, G.H); r.shadowMap.enabled = G.q > 0; U.uInk.value = G.q > 0 ? 1 : 0.0; scene.traverse(x => { if (x.isMesh && x.material && !Array.isArray(x.material)) x.material.needsUpdate = true; if (x.isInk) x.visible = G.q > 0; }); } }
    U.uPx.value.set(1 / G.W, 1 / G.H); if (cam.aspect !== G.W / G.H) { cam.aspect = G.W / G.H; cam.updateProjectionMatrix(); }
    r.render(scene, cam);
  };
  G.dispose = () => { r.dispose(); try { r.forceContextLoss(); } catch {} };
  return G;
}
// Vide une scène (géométries et textures propres à la scène ; les matières partagées restent).
export function clearScene(s) { s.traverse(o => { if (o.isMesh || o.isSprite) { if (o.geometry && !o.geometry.keep) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); } }); s.clear(); }
// Étiquette texte (noms de villes, de camps) : image dessinée puis posée face caméra.
export function label(txt, o = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), fs = 44, f = `${o.italic ? 'italic ' : ''}700 ${fs}px Georgia,"Iowan Old Style",serif`; g.font = f; const w = Math.ceil(g.measureText(txt).width) + 28; c.width = w; c.height = 64; g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = o.stroke || 'rgba(30,18,8,.9)'; g.strokeText(txt, w / 2, 33); g.fillStyle = o.color || '#fff2d0'; g.fillText(txt, w / 2, 33);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: o.depth !== false ? false : true, fog: false })); s.scale.set((o.size || 6) * w / 64, o.size || 6, 1); s.renderOrder = 8; return s;
}

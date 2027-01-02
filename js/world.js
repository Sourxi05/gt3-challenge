// Construction de la scene 3D d'un circuit a partir des donnees reelles.
import { oldOval } from './anneau.js';
import * as T from '../vendor/three.module.js';
import { canvas, tex, rnd, BRANDS } from './textures.js';
import { KERB_W } from './track.js';
import { Night } from './night.js';
import { Sky } from './sky.js';
import { digPit, pitWorld } from './pitworld.js';
import { plant, decorTex, treeGeo, treeMat, stands } from './decor.js';
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const COLS = 12;

class Geo { // accumulateur de geometrie
  constructor(at = {}, flip = false) { this.flip = flip; this.p = []; this.n = []; this.u = []; this.i = []; this.c = []; this.ex = {}; for (const k in at) this.ex[k] = { size: at[k], a: [] }; this.k = 0; }
  v(x, y, z, u = 0, w = 0, c = null, ex = null) { this.p.push(x, y, z); this.u.push(u, w); if (c) this.c.push(c[0], c[1], c[2]); if (ex) for (const k in ex) this.ex[k].a.push(...ex[k]); return this.k++; }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  quad(A, B, C, D, uv = [0, 0, 1, 0, 1, 1, 0, 1], c = null) { const a = this.v(...A, uv[0], uv[1], c), b = this.v(...B, uv[2], uv[3], c), e = this.v(...C, uv[4], uv[5], c), f = this.v(...D, uv[6], uv[7], c); this.q(a, b, e, f); }
  box(x, y, z, sx, sy, sz, yaw = 0, c = null) { const s = Math.sin(yaw), k = Math.cos(yaw), P = (a, b, e) => [x + (a * k - e * s), y + b, z + (a * s + e * k)], X = sx / 2, Z = sz / 2; const f = [[[-X, 0, Z], [X, 0, Z], [X, sy, Z], [-X, sy, Z]], [[X, 0, -Z], [-X, 0, -Z], [-X, sy, -Z], [X, sy, -Z]], [[X, 0, Z], [X, 0, -Z], [X, sy, -Z], [X, sy, Z]], [[-X, 0, -Z], [-X, 0, Z], [-X, sy, Z], [-X, sy, -Z]], [[-X, sy, Z], [X, sy, Z], [X, sy, -Z], [-X, sy, -Z]], [[-X, 0, -Z], [X, 0, -Z], [X, 0, Z], [-X, 0, Z]]]; for (const g of f) this.quad(...g.map(q => P(...q)), undefined, c); }
  build(normals = true) { if (this.flip) for (let k = 0; k < this.i.length; k += 3) { const a = this.i[k]; this.i[k] = this.i[k + 1]; this.i[k + 1] = a; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); if (this.c.length) g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); for (const k in this.ex) g.setAttribute(k, new T.Float32BufferAttribute(this.ex[k].a, this.ex[k].size)); g.setIndex(this.i); if (normals) g.computeVertexNormals(); return g; }
}

const GROUND_VS = `varying vec3 vWp; varying vec2 vMt; varying float vRib;\n`;
const GROUND_FS = `varying vec3 vWp; varying vec2 vMt; varying float vRib;
uniform sampler2D uSat,uMask,uGrass,uGravel,uAsph,uNoise; uniform vec4 uBox; uniform float uSatH,uPt;\n`;
const GROUND_MAIN = `
 vec2 p=vWp.xz; float dist=length(vViewPosition);
 vec3 n1=texture2D(uNoise,p*.0043).rgb, n2=texture2D(uNoise,p*.031).rgb;
 vec3 sat=texture2D(uSat,vec2(p.x+uSatH,uSatH-p.y)/(2.*uSatH)).rgb;
 float sl=dot(sat,vec3(.33)); sat=mix(vec3(sl),sat,.92); sat=pow(sat,vec3(.80))*1.12;
 vec3 g1=texture2D(uGrass,p*.23).rgb, g2=texture2D(uGrass,p.yx*.047+.3).rgb; float gd=dot(g1,vec3(.4))*mix(1.,dot(g2,vec3(.4))*4.6,.55)*4.4;
 gd=mix(gd,1.,smoothstep(60.,260.,dist)*.8);
 vec3 lawn=vec3(.112,.138,.047)*(.72+.6*n1.r)*mix(vec3(1.),vec3(1.28,1.08,.72),smoothstep(.45,.72,n2.g)*.55);
 vec2 mt=vMt; float forest=0.;
 if(vRib<.5){ vec2 mu=vec2((p.x-uBox.x)/uBox.z,(-p.y-uBox.y)/uBox.w); if(mu.x>0.&&mu.y>0.&&mu.x<1.&&mu.y<1.){ vec3 m=texture2D(uMask,mu).rgb; mt=vec2(m.g,m.r); forest=m.b; } }
 vec3 field=mix(lawn,sat,vRib<.5?.82:.0);
 vec3 col=field*gd; col=mix(col,vec3(.040,.042,.018)*gd*(.7+n2.r*.7),forest*.8*(1.-smoothstep(200.,600.,dist)*.6));
 float ns=(n2.r-.5)*.30+(texture2D(uNoise,p*.21).r-.5)*.24;
 float a=smoothstep(.44,.56,mt.x+ns*.35), gv=smoothstep(.46,.54,mt.y+ns*.4);
 vec3 asph=texture2D(uAsph,p*.31).rgb*(.60+.3*n1.g)*vec3(1.,.985,.95); if(vRib<.5){ vec3 sg=sat*mix(1.,gd,.35)*.95; asph=mix(asph,sg,.72); } col=mix(col,asph,a);
 vec3 grv=texture2D(uGravel,p*.37).rgb*mix(1.,texture2D(uGravel,p*.071).r*2.6,.4)*(.8+.3*n1.r); col=mix(col,grv,gv);
 if(vRib<.5&&uPt>.5){ // hors du ruban : peinture vue du ciel, melangee a l'enrobe
  float mu_=dot(sat,vec3(.333))+.02, B=smoothstep(.05,.22,(sat.b-(sat.r+sat.g)*.5)/mu_), R=smoothstep(.22,.42,(sat.r-sat.g)/mu_)*smoothstep(-.12,0.,(sat.b-sat.g)/mu_); vec3 gp=texture2D(uAsph,p*.31).rgb*(.60+.3*n1.g);
  col=mix(col,mix(gp,vec3(.018,.080,.30),.5),B*(1.-R)); col=mix(col,mix(gp,vec3(.36,.022,.026),.5),R); }
 #ifdef RUN
 { float e=vRn.x, w=a*(1.-gv)*smoothstep(1.7,1.8,e), aa=fwidth(e)*.8+.02; // bandes abrasives peintes : bleues puis rouges, reperees sur l'image satellite
  float f=abs(fract(e/2.4)-.5)*2.4, bd=1.-smoothstep(.62-aa,.62+aa,f); bd=mix(bd,.52,smoothstep(.8,2.2,fwidth(e))); float us=.80+.28*n2.r, B=smoothstep(.30,.42,vRn.y), R=smoothstep(.30,.42,vRn.z);
  col=mix(col,vec3(.018,.080,.30)*us,bd*B*(1.-R)*w*.92); col=mix(col,vec3(.36,.022,.026)*us,bd*R*w*.92); }
 #endif
 diffuseColor.rgb=col;`;

export class World {
  constructor(trk, tx, q) { this.night = new Night(this); this.live = []; this.nt = 0; this.dayU = { value: 1 }; this.trk = trk; this.tx = tx; this.q = q; this.scene = new T.Scene(); this.dyn = []; }
  *build(renderer) {
    const s = this.scene, trk = this.trk;
    yield 'Ciel et lumière'; plant(trk); this.renderer = renderer; this.sky = new Sky(this, renderer, this.q);
    yield 'Relief réel du terrain'; this.bakeShadows(); this.terrainHeights(); this.carve(); this.terrain(); this.night.bake();
    yield 'Piste et dégagements'; this.road(); this.ribbon(); this.kerbs(); this.marks();
    yield 'Barrières et grillages'; this.barriers(); pitWorld(this, Geo);
    yield 'Tribunes et bâtiments'; this.stands(); this.buildings(); this.extras();
    yield 'Forêts'; this.trees(); this.night.masts(Geo); this.night.wrap(s);
    s.traverse(o => { if (o.isMesh && !o.userData.dyn) { o.matrixAutoUpdate = false; o.updateMatrix(); } }); this.sky.set(13);
  }
  follow(x, y, z) { // ombre calee sur des pas fixes pour eviter le scintillement
    const s = this.q.shadowR * 2 / (this.q.shadow || 1024) * 8; x = Math.round(x / s) * s; z = Math.round(z / s) * s; this.light.target.position.set(x, y, z); this.light.position.set(x, y, z).addScaledVector(this.sky.lightDir, 200); this.light.target.updateMatrixWorld(); if (this.shU) this.shU.uShC.value.set(x, z, this.q.shadowR * .93);
    if (this.chunks) for (const c of this.chunks) { const d = Math.hypot(c.userData.cx - x, c.userData.cz - z), N = this.q.near * (this.eco > 2 ? .6 : 1); c.visible = c.userData.near ? d < N : c.userData.far && d < N ? false : d < (this.eco > 3 ? .6 : 1) * this.q.trees + 190; if (this.q.treeShadow) c.castShadow = d < (this.eco > 2 ? 0 : 210); }
  }
  terrainHeights() {
    const t = this.trk, g = t.grid, H = this.H = g.H.slice(), D = new Float32Array(H.length).fill(1e9), I = new Int32Array(H.length), R = 95;
    for (let i = 0; i < t.n; i++) { const x = t.x[i], y = -t.z[i], a = Math.max(0, Math.ceil((x - R - g.x0) / g.s)), b = Math.min(g.nx - 1, (x + R - g.x0) / g.s | 0), c = Math.max(0, Math.ceil((y - R - g.y0) / g.s)), d = Math.min(g.ny - 1, (y + R - g.y0) / g.s | 0); for (let v = c; v <= d; v++) for (let u = a; u <= b; u++) { const k = v * g.nx + u, e = (g.x0 + u * g.s - x) ** 2 + (g.y0 + v * g.s - y) ** 2; if (e < D[k]) { D[k] = e; I[k] = i; } } }
    for (let k = 0; k < H.length; k++) if (D[k] < R * R) { const i = I[k], x = g.x0 + (k % g.nx) * g.s, z = -(g.y0 + (k / g.nx | 0) * g.s), d = (x - t.x[i]) * t.nx[i] + (z - t.z[i]) * t.nz[i], sd = d > 0 ? 1 : -1, W = sd > 0 ? t.wr[i] : t.wl[i], B = sd > 0 ? t.br[i] : t.bl[i], e = Math.sqrt(D[k]) - W, rel = e - B; const h = t.sideH(i, sd, Math.max(0, e)); H[k] = rel < 7 ? Math.min(h, t.h[i] + 3) - 1.9 : h + (H[k] - h) * smooth(7, 48, rel); }
  }
  // abaisse le terrain partout ou une facette depasserait la route ou ses abords (devers, cuvettes, lacets proches)
  carve(fix = true) {
    const t = this.trk, g = t.grid, H = this.H; let bad = 0, worst = 0;
    for (let pass = 0; pass < (fix ? 6 : 1); pass++) { bad = worst = 0; for (let i = 0; i < t.n; i++) for (const sd of [-1, 1]) {
      const W = sd > 0 ? t.wr[i] : t.wl[i], B = sd > 0 ? t.br[i] : t.bl[i];
      for (let q = 0; q < 12; q++) { const e = q < 5 ? -W * (1 - q / 5) : B * (q - 5) / 6, d = sd * (W + e), y = (e < 0 ? t.road(i, d) : t.sideH(i, sd, e)) - .12, u = (t.x[i] + t.nx[i] * d - g.x0) / g.s, v = (-(t.z[i] + t.nz[i] * d) - g.y0) / g.s, a = u | 0, b = v | 0; if (u < 0 || v < 0 || a >= g.nx - 1 || b >= g.ny - 1) continue;
        const f = u - a, h = v - b, k = b * g.nx + a, m = f > h ? k + 1 : k + g.nx, z = f > h ? H[k] * (1 - f) + H[m] * (f - h) + H[k + g.nx + 1] * h : H[k] * (1 - h) + H[m] * (h - f) + H[k + g.nx + 1] * f; if (z > y) { bad++; worst = Math.max(worst, z - y); if (fix) { const o = z - y + .02; H[k] -= o; H[m] -= o; H[k + g.nx + 1] -= o; } } } } if (!bad) break; }
    if (t.pit && fix) for (let q = 0; q < 3; q++) digPit(t.pit, (x, z, y) => { const u = (x - g.x0) / g.s, v = (-z - g.y0) / g.s, a = u | 0, b = v | 0, f = u - a, h = v - b, k = b * g.nx + a, m = f > h ? k + 1 : k + g.nx, c = this.ground(x, z); if (c > y) { H[k] -= c - y; H[m] -= c - y; H[k + g.nx + 1] -= c - y; } });
    return [bad, worst];
  }
  ground(x, z) { const g = this.trk.grid, u = (x - g.x0) / g.s, v = (-z - g.y0) / g.s; if (u < 0 || v < 0 || u >= g.nx - 1 || v >= g.ny - 1) return this.trk.groundRaw(x, z) - 3; return this.trk.bil(this.H, g.nx, u, v); }
  // ombres longues au sol (2 m par point) : chaque arbre et chaque mur projette un quadrilatere, redessine par la carte graphique quand le soleil a tourne
  bakeShadows() {
    const g = this.trk.grid, D = this.trk.trees, r = Math.max(2, Math.ceil(Math.max(g.nx, g.ny) * g.s / 4096 * 2) / 2), W = Math.ceil((g.nx - 1) * g.s / r), H = Math.ceil((g.ny - 1) * g.s / r), A = [], B = [];
    for (let i = 0; i < D.length; i += 4) { const s = D[i + 2] / 1000, c = D[i + 3]; A.push(D[i] / 8, -D[i + 1] / 8, (c ? 17 : 13.5) * s, (c ? 2.4 : 4.4) * s); B.push(0, 0, c ? 1 : 0); }
    for (const b of this.trk.data.buildings) { const P = b.p; for (let i = 0; i < P.length; i += 2) { const j = (i + 2) % P.length; A.push(P[i], -P[i + 1], b.h, 0); B.push(P[j], -P[j + 1], 2); } }
    const G = new T.InstancedBufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); G.setIndex([0, 1, 2, 0, 2, 3]); G.setAttribute('iA', new T.InstancedBufferAttribute(new Float32Array(A), 4)); G.setAttribute('iB', new T.InstancedBufferAttribute(new Float32Array(B), 3)); G.instanceCount = A.length / 4;
    const box = new T.Vector4(g.x0, g.y0, W * r, H * r), U = { uB: { value: box }, uL: { value: new T.Vector3() } }, m = new T.ShaderMaterial({ side: T.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, blending: T.CustomBlending, blendEquation: T.MinEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, uniforms: U,
      vertexShader: 'attribute vec4 iA; attribute vec3 iB; uniform vec4 uB; uniform vec3 uL; varying vec3 q; void main(){ float n=min(iB.z>1.5?48.:60.,iA.z*uL.z); vec2 p=iA.xy; q=vec3(position.xy,iB.z); if(iB.z>1.5) p=mix(iA.xy,iB.xy,position.y*.5+.5)+uL.xy*n*position.x; else p+=uL.xy*n*mix(.12,1.,position.x)+vec2(-uL.y,uL.x)*position.y*iA.w*1.15; gl_Position=vec4((p.x-uB.x)/uB.z*2.-1.,(-p.y-uB.y)/uB.w*2.-1.,0.,1.); }',
      fragmentShader: 'varying vec3 q; void main(){ float v=.235; if(q.z<1.5){ float w=q.z>.5?1.-q.x*.87:sin(min(1.,q.x*1.25+.12)*3.)*.87; if(abs(q.y)>w) discard; v=.30; } gl_FragColor=vec4(v,0.,0.,1.); }' });
    const M = new T.Mesh(G, m), sc = new T.Scene(), cam = new T.Camera(), rt = this.shT = new T.WebGLRenderTarget(W, H, { format: T.RedFormat, type: T.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, anisotropy: 4 }); M.frustumCulled = false; sc.add(M); sc.background = null;
    this.castMap = d => { const R = this.renderer, l = Math.hypot(d.x, d.z) || .001, o = R.getRenderTarget(), c = R.getClearColor(new T.Color()), a = R.getClearAlpha(), sh = R.shadowMap.autoUpdate; U.uL.value.set(-d.x / l, -d.z / l, l / Math.max(.05, d.y)); R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.setClearColor(0xffffff, 1); R.clear(); const ac = R.autoClear; R.autoClear = false; R.render(sc, cam); R.autoClear = ac; R.setRenderTarget(o); R.setClearColor(c, a); R.shadowMap.autoUpdate = sh; };
    this.castOff = () => { G.dispose(); m.dispose(); }; this.shU = { uShT: { value: rt.texture }, uShB: { value: box }, uShC: { value: new T.Vector3(0, 0, 60) } };
  }
  // ajoute l'ombre precalculee a un materiau dont le fragment connait vWp (position monde)
  shade(s) { Object.assign(s.uniforms, this.shU); s.fragmentShader = 'uniform sampler2D uShT; uniform vec4 uShB; uniform vec3 uShC;\n' + s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n float bs=mix(1.,texture2D(uShT,vec2((vWp.x-uShB.x)/uShB.z,(-vWp.z-uShB.y)/uShB.w)).r,smoothstep(uShC.z*.72,uShC.z*.98,max(abs(vWp.x-uShC.x),abs(vWp.z-uShC.y)))); reflectedLight.directDiffuse*=bs; reflectedLight.directSpecular*=bs;'); }
  stdMat(o) { const m = new T.MeshStandardMaterial(o); m.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp=position;'); s.fragmentShader = 'varying vec3 vWp;\n' + s.fragmentShader; this.shade(s); }; m.customProgramCacheKey = () => 'std-sh'; return m; }
  groundMat(rib, run) {
    const x = this.tx, t = this.trk, g = t.grid;
    if (!this.gu) { const ld = new T.TextureLoader(), sat = ld.load(t.data.sat), mask = ld.load(t.data.mask); sat.colorSpace = T.SRGBColorSpace; sat.anisotropy = 4; mask.anisotropy = 4; this.gu = { uSat: { value: sat }, uMask: { value: mask }, uGrass: { value: x.grass }, uGravel: { value: x.gravel }, uAsph: { value: x.asphalt }, uNoise: { value: x.noise }, uBox: { value: new T.Vector4(g.x0, g.y0, Math.floor((g.nx - 1) * g.s / t.data.maskS) * t.data.maskS, Math.floor((g.ny - 1) * g.s / t.data.maskS) * t.data.maskS) }, uSatH: { value: t.data.satH }, uPt: { value: t.id === 'ricard' ? 1 : 0 } }; }
    const m = new T.MeshLambertMaterial(); m.onBeforeCompile = s => { Object.assign(s.uniforms, this.gu); s.vertexShader = (rib ? 'attribute vec2 aMat;' : '') + (run ? '\n#define RUN\nattribute vec3 aRun; varying vec3 vRn;\n' : '') + GROUND_VS + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vWp=(modelMatrix*vec4(position,1.)).xyz; ${rib ? 'vMt=aMat; vRib=1.;' : 'vMt=vec2(0.); vRib=0.;'}${run ? 'vRn=aRun;' : ''}`); s.fragmentShader = (run ? '#define RUN\nvarying vec3 vRn;\n' : '') + GROUND_FS + s.fragmentShader.replace('#include <map_fragment>', GROUND_MAIN); this.shade(s); }; m.customProgramCacheKey = () => 'g' + rib + !!run; return m;
  }
  terrain() {
    const t = this.trk, g = t.grid, m = this.groundMat(false), C = 32;
    for (let b = 0; b < g.ny - 1; b += C) for (let a = 0; a < g.nx - 1; a += C) {
      const w = Math.min(C, g.nx - 1 - a), h = Math.min(C, g.ny - 1 - b), P = new Float32Array((w + 1) * (h + 1) * 3), N = new Float32Array(P.length), I = []; let k = 0; const at = (u, v) => this.H[Math.min(g.ny - 1, Math.max(0, v)) * g.nx + Math.min(g.nx - 1, Math.max(0, u))];
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const u = a + i, v = b + j; const nx = (at(u - 1, v) - at(u + 1, v)) / (2 * g.s), nz = -(at(u, v - 1) - at(u, v + 1)) / (2 * g.s), l = Math.hypot(nx, 1, nz); P[k] = g.x0 + u * g.s; P[k + 1] = at(u, v); P[k + 2] = -(g.y0 + v * g.s); N[k] = nx / l; N[k + 1] = 1 / l; N[k + 2] = nz / l; k += 3; }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = j * (w + 1) + i; I.push(q, q + 1, q + w + 2, q, q + w + 2, q + w + 1); }
      const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setIndex(I); const M = new T.Mesh(G, m); M.receiveShadow = true; this.scene.add(M);
    }
    const f = t.far, c = (f.n - 1) / 2, P = [], I = [], x1 = g.x0 + (g.nx - 1) * g.s, y1 = g.y0 + (g.ny - 1) * g.s;
    for (let j = 0; j < f.n; j++) for (let i = 0; i < f.n; i++) { const x = (i - c) * f.s, y = (j - c) * f.s, ins = Math.min(x - g.x0, x1 - x, y - g.y0, y1 - y); P.push(x, f.H[j * f.n + i] - (ins > 0 ? 40 : ins > -170 ? 1.5 : 0), -y); }
    for (let j = 0; j < f.n - 1; j++) for (let i = 0; i < f.n - 1; i++) { const q = j * f.n + i; I.push(q, q + 1, q + f.n + 1, q, q + f.n + 1, q + f.n); }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setIndex(I); G.computeVertexNormals(); this.scene.add(new T.Mesh(G, m));
  }
  road() {
    const t = this.trk, N = t.n, g = new Geo({ aR: 4, aS: 3 }), p = t.profile(t.line), br = new Float32Array(N); for (let i = 0; i < N; i++) br[i] = Math.max(0, Math.min(1, (p.v[i] - p.v[t.w(i + 1)]) * 2.2));
    let b2 = br; for (let k = 0; k < 3; k++) { const o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = (b2[t.w(i - 2)] + b2[t.w(i - 1)] + b2[i] + b2[t.w(i + 1)] + b2[t.w(i + 2)]) / 5; b2 = o; }
    this.road_ = []; const seg = 160;
    const m = new T.MeshStandardMaterial({ roughness: .60, metalness: 0, normalMap: this.tx.asphaltN, normalScale: new T.Vector2(.42, .42), envMapIntensity: 1.0 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uAsph: { value: this.tx.asphalt }, uNoise: { value: this.tx.noise }, uDk: { value: this.trk.id === 'monza' ? .74 : 1 } });
      s.vertexShader = 'attribute vec4 aR; attribute vec3 aS; varying vec4 vR; varying vec3 vS; varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vR=aR; vS=aS; vWp=position;');
      s.fragmentShader = 'varying vec4 vR; varying vec3 vS; varying vec3 vWp; uniform sampler2D uAsph,uNoise; uniform float uDk;\n' + s.fragmentShader.replace('#include <map_fragment>', `
        vec2 p=vWp.xz; float d=vR.x, eL=d+vR.y, eR=vR.z-d, off=d-vR.w; vec3 n1=texture2D(uNoise,p*.0061).rgb,n2=texture2D(uNoise,vec2(vS.x*.013,d*.09)).rgb,n3=texture2D(uNoise,p*.11).rgb;
        float far=smoothstep(8.,70.,length(vViewPosition)); vec3 c=mix(texture2D(uAsph,p*.42).rgb,vec3(.153),.34+.5*far)*mix(1.,texture2D(uAsph,p*.083).r*5.2,.45*(1.-.6*far)); c*=(.55+.22*n1.r)*uDk; float wear=smoothstep(.35,.75,n2.g), tar=smoothstep(.62,.66,texture2D(uNoise,vec2(vS.x*.021,floor(d*.5)*.37)).g)*step(.2,fract(d*.5+.1)); c*=mix(1.,.90,tar);
        float conc=smoothstep(.10,.16,abs(vS.z))*step(0.,d*sign(vS.z)+.4); if(conc>.01){ float jt=(1.-smoothstep(.02,.05,abs(fract(vS.x/4.2)-.5)*4.2)); c=mix(c,vec3(.33,.32,.30)*(.75+.4*n3.r)*(1.-jt*.55),conc); }
        float ln=exp(-off*off/7.)*.30+(exp(-pow((off-.78)/.42,2.))+exp(-pow((off+.78)/.42,2.)))*(.16+.42*vS.y); c*=1.-clamp(ln*(.7+.6*n2.g),0.,.72);
        c*=1.-.10*smoothstep(.55,.75,n2.r); float seam=(1.-smoothstep(.0,.05,abs(d-(vR.z-vR.y)*.5+.4))); c*=1.-seam*.28;
        c=mix(c,c*vec3(1.22,1.16,1.02),(1.-smoothstep(0.,1.6,min(eL,eR)))*.55*n3.r);
        float aa=fwidth(d)*1.1+.012, wl=smoothstep(.10-aa,.10+aa,eL)*(1.-smoothstep(.27-aa,.27+aa,eL))+smoothstep(.10-aa,.10+aa,eR)*(1.-smoothstep(.27-aa,.27+aa,eR));
        c=mix(c,vec3(.72,.72,.69),clamp(wl,0.,1.)*(.72+.28*n3.g));
        diffuseColor.rgb=c; float rub=ln;`).replace('#include <roughnessmap_fragment>', 'float gz=1.-saturate(abs(dot(normalize(vNormal),normalize(vViewPosition)))); float roughnessFactor=clamp(roughness+.16*(n3.r-.5)-.10*wear-clamp(rub,0.,.5)*.46-tar*.03+clamp(wl,0.,1.)*.05-.09*pow(gz,6.)+.10*far,.27,.95);');
      this.shade(s);
    };
    for (let a = 0; a < N; a += seg) {
      const G = new Geo({ aR: 4, aS: 3 }), e = Math.min(N, a + seg);
      for (let k = a; k <= e; k++) { const i = k % N, s = k * t.ds, W = t.wr[i], L = t.wl[i]; for (let c = 0; c < 5; c++) { const d = -L + (W + L) * c / 4; G.v(t.x[i] + t.nx[i] * d, t.road(i, d), t.z[i] + t.nz[i] * d, (t.x[i] + t.nx[i] * d) * .42, (t.z[i] + t.nz[i] * d) * .42, null, { aR: [d, L, W, t.line[i]], aS: [s, b2[i], t.cam[i]] }); } if (k > a) for (let c = 0; c < 4; c++) { const q = (k - a - 1) * 5 + c; G.q(q, q + 1, q + 6, q + 5); } }
      const M = new T.Mesh(G.build(), m); M.receiveShadow = true; this.scene.add(M);
    }
  }
  ribbon() {
    const t = this.trk, N = t.n, run = t.data.pr ? { 1: t.data.pr, [-1]: t.data.pl } : null, m = this.groundMat(true, !!run), seg = 160, C = COLS + 2;
    for (const sd of [1, -1]) { const Wd = sd > 0 ? t.wr : t.wl, B = sd > 0 ? t.br : t.bl, H = sd > 0 ? t.hR : t.hL, M = sd > 0 ? t.matR : t.matL, F = sd > 0 ? t.freeR : t.freeL;
      for (let a = 0; a < N; a += seg) { const G = new Geo(run ? { aMat: 2, aRun: 3 } : { aMat: 2 }), e = Math.min(N, a + seg);
        for (let k = a; k <= e; k++) { const i = k % N, ext = Math.max(.7, Math.min(10, F[i] - B[i] + .3)); for (let c = 0; c < C; c++) { const cc = Math.min(c, 11), ed = c < 12 ? B[i] * t.fr[c] : B[i] + ext * (c === 12 ? .62 : 1), d = sd * (Wd[i] + ed - (c ? 0 : .02)); let y = c < 12 ? H[i * COLS + c] : t.sideH(i, sd, ed); if (!c) y = t.road(i, sd * Wd[i]) - .012; if (c === 13) y -= 2.2; const mt = M[i * COLS + cc]; G.v(t.x[i] + t.nx[i] * d, y, t.z[i] + t.nz[i] * d, 0, 0, null, { aMat: [mt === 1 ? 1 : 0, mt === 2 ? 1 : 0], ...(run && { aRun: [ed, +run[sd][0][i * COLS + cc] / 9, +run[sd][1][i * COLS + cc] / 9] }) }); } if (k > a) for (let c = 0; c < C - 1; c++) { const q = (k - a - 1) * C + c; sd > 0 ? G.q(q, q + 1, q + C + 1, q + C) : G.q(q + 1, q, q + C, q + C + 1); } }
        const X = new T.Mesh(G.build(), m); X.receiveShadow = true; this.scene.add(X); } }
  }
  kerbs() {
    const t = this.trk, N = t.n, G = new Geo();
    for (const sd of [1, -1]) { const K = sd > 0 ? t.kR : t.kL, Wd = sd > 0 ? t.wr : t.wl; const st = [0, .45, KERB_W, KERB_W + .12], hy = [.004, .05, .062, -.09];
      for (let i = 0; i < N; i++) { const j = t.w(i + 1); if (!K[i] && !K[j]) continue; const row = (k, s) => { const on = K[k] ? 1 : 0; return st.map((e, c) => { const d = sd * (Wd[k] + (on ? e : e * .05)); return G.v(t.x[k] + t.nx[k] * d, t.road(k, sd * Wd[k]) + (on ? hy[c] : -.02), t.z[k] + t.nz[k] * d, e, s / 3); }); }; const a = row(i, i * t.ds), b = row(j, (i + 1) * t.ds); for (let c = 0; c < 3; c++) sd > 0 ? G.q(a[c], a[c + 1], b[c + 1], b[c]) : G.q(a[c + 1], a[c], b[c], b[c + 1]); } }
    const M = new T.Mesh(G.build(), this.stdMat({ map: this.trk.id === 'ricard' ? this.tx.kerb3 : this.tx.kerb, roughness: .52, envMapIntensity: .9 })); M.receiveShadow = true; this.scene.add(M);
  }
  strip(s0, s1, d0, d1, y = .012) { const t = this.trk, a = t.pos(s0, 0), b = t.pos(s1, 0), P = (p, d) => { const q = t.pos(p, d); return [q.x, t.at(t.h, p) - t.at(t.cam, p) * d + y, q.z]; }; this.mk.quad(P(s0, d0), P(s0, d1), P(s1, d1), P(s1, d0), undefined, [1, 1, 1]); }
  marks() {
    const t = this.trk; this.mk = new Geo(); const W = t.wr[0], L = t.wl[0], n = Math.round((W + L) / .5);
    for (let r = 0; r < 2; r++) for (let k = 0; k < n; k++) if ((k + r) % 2) this.strip(r * .5, r * .5 + .5, -L + (W + L) * k / n, -L + (W + L) * (k + 1) / n);
    for (let p = 0; p < 23; p++) { const s = t.length - 11.4 - p * 8, d = p % 2 ? 2.9 : -2.9; this.strip(s, s + .16, d - 1.25, d + 1.25); this.strip(s - 1.3, s, d - 1.25, d - 1.12); this.strip(s - 1.3, s, d + 1.12, d + 1.25); }
    const M = new T.Mesh(this.mk.build(), new T.MeshStandardMaterial({ color: '#d6d5cf', roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); M.receiveShadow = true; this.scene.add(M);
  }
  barriers() {
    const t = this.trk, N = t.n, A = new Geo(), C = new Geo(), Y = new Geo(), F = new Geo(), AD = new Geo(), L = t.length;
    for (const sd of [1, -1]) { const Wd = sd > 0 ? t.wr : t.wl, B = sd > 0 ? t.br : t.bl, H = sd > 0 ? t.hR : t.hL, M = sd > 0 ? t.matR : t.matL; const type = new Uint8Array(N), fen = new Uint8Array(N);
      for (let i = 0; i < N; i++) { const s = i * t.ds; let gr = 0; for (let k = -8; k <= 8; k += 4) for (let c = 5; c < 12; c++) if (M[t.w(i + k) * COLS + c] === 2) gr = 1; type[i] = (s < 330 || s > L - 230) ? 1 : gr ? 2 : 0; }
      const near = (this.standPts ||= t.data.stands.flatMap(q => q.p.map(p => [p[0], -p[1]]))); for (let i = 0; i < N; i++) { const x = t.x[i] + t.nx[i] * sd * (Wd[i] + B[i]), z = t.z[i] + t.nz[i] * sd * (Wd[i] + B[i]); fen[i] = type[i] === 1 || type[i] === 2 || near.some(p => Math.abs(p[0] - x) < 28 && Math.abs(p[1] - z) < 28) ? 1 : 0; }
      const gap = t.pit && sd === t.pit.sd ? t.pit.gap : null; for (let i = 0; i < N; i++) { const j = t.w(i + 1), s = i * t.ds, ty = type[i]; if (gap && (gap[i] || gap[j])) continue; const G = ty === 1 ? C : ty === 2 ? Y : A, h = ty === 1 ? 1.05 : ty === 2 ? 1.15 : .98, th = ty === 2 ? .9 : ty === 1 ? .35 : .22, ul = ty === 1 ? 4 : 4.0; const P = (k, o, y) => { const d = sd * (Wd[k] + B[k] + .06 + o); return [t.x[k] + t.nx[k] * d, H[k * COLS + 11] + y, t.z[k] + t.nz[k] * d]; }; const u0 = s / ul, u1 = (s + t.ds) / ul; const f = (a, b, c, d, uv) => sd > 0 ? G.quad(b, a, d, c, [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]]) : G.quad(a, b, c, d, uv);
        f(P(i, 0, -.15), P(j, 0, -.15), P(j, 0, h), P(i, 0, h), [u0, 0, u1, 0, u1, 1, u0, 1]); f(P(i, 0, h), P(j, 0, h), P(j, th, h), P(i, th, h), [u0, .96, u1, .96, u1, 1, u0, 1]); f(P(j, th, -.4), P(i, th, -.4), P(i, th, h), P(j, th, h), [u0, 0, u1, 0, u1, 1, u0, 1]);
        if (fen[i]) { const a = P(i, th + .3, .2), b = P(j, th + .3, .2), c = P(j, th + .3, 3.9), d = P(i, th + .3, 3.9); F.quad(a, b, c, d, [u0, 0, u1, 0, u1, 1.4, u0, 1.4]); }
        if (ty && i % 5 === 0 && (Math.floor(i / 40) + (sd > 0 ? 1 : 0)) % 2) { const k = t.w(i + 4); if (type[k] === ty) { const b = (Math.floor(i / 15) + (sd > 0 ? 3 : 0)) % BRANDS.length, v1 = 1 - b / 8 - .004, v0 = v1 - .117, u = sd > 0 ? [1, v0, 0, v0, 0, v1, 1, v1] : [0, v0, 1, v0, 1, v1, 0, v1]; const o = ty === 2 ? th + .2 : -.045, y = ty === 2 ? 1.15 : .12; const q = [P(i, o, y), P(k, o, y), P(k, o, y + .88), P(i, o, y + .88)]; sd > 0 ? AD.quad(q[1], q[0], q[3], q[2], [0, v0, 1, v0, 1, v1, 0, v1]) : AD.quad(...q, [0, v0, 1, v0, 1, v1, 0, v1]); } } } }
    const add = (g, m, cs = true) => { if (!g.k) return; const M = new T.Mesh(g.build(), m); M.castShadow = cs; M.receiveShadow = true; this.scene.add(M); return M; };
    add(A, this.stdMat({ map: this.tx.armco, metalness: .55, roughness: .42 })); add(C, this.stdMat({ map: this.tx.concrete, roughness: .85 })); add(Y, this.stdMat({ map: this.tx.tyres, roughness: .7 }));
    const am = new T.MeshStandardMaterial({ map: this.tx.ads, roughness: .6, side: T.DoubleSide }); am.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb = vec3(.16, .17, .18);'); }; add(AD, am, false); const fm = add(F, new T.MeshLambertMaterial({ map: this.tx.fence, transparent: true, depthWrite: false, side: T.DoubleSide, opacity: .8 }), false); if (fm) fm.renderOrder = 3;
  }
  stands() { stands(this, Geo); }
  buildings() {
    const G1 = new Geo(), G2 = new Geo(), R = new Geo(), tint = [[1, 1, 1], [.95, .93, .88], [.86, .88, .9], [.93, .88, .8], [.8, .8, .8]];
    let k = 0; for (const b of this.trk.data.buildings) { const P = []; for (let i = 0; i < b.p.length; i += 2) P.push([b.p[i], -b.p[i + 1]]); let area = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; area += p[0] * q[1] - q[0] * p[1]; }); area = Math.abs(area / 2); let g0 = 1e9, g1 = -1e9; for (const p of P) { const g = this.ground(p[0], p[1]); g0 = Math.min(g0, g); g1 = Math.max(g1, g); } const top = Math.max(g0 + b.h, g1 + 2.6), big = area > 900 || b.h > 12, G = big ? G1 : G2, c = big ? tint[k % 3] : tint[k % 5]; k++; const fl = Math.max(1, Math.round((top - g0) / 3.6)); let u = 0;
      for (let i = 0; i < P.length; i++) { const a = P[i], d = P[(i + 1) % P.length], l = Math.hypot(d[0] - a[0], d[1] - a[1]), n = big ? l / 8 : Math.max(1, Math.round(l / 7)); G.quad([d[0], g0 - 3, d[1]], [a[0], g0 - 3, a[1]], [a[0], top, a[1]], [d[0], top, d[1]], [u + n, -.8, u, -.8, u, fl, u + n, fl], c); u += big ? n : 0; }
      const V2 = P.map(p => new T.Vector2(p[0], p[1])); const tr = T.ShapeUtils.triangulateShape(V2, []), o = R.k; const rc = big ? [.55, .56, .57] : area < 400 ? [.33, .2, .16] : [.42, .42, .42]; P.forEach(p => R.v(p[0], top, p[1], 0, 0, rc)); for (const f of tr) R.i.push(o + f[0], o + f[2], o + f[1]); }
    const ad = (g, m) => { if (!g.k) return; const M = new T.Mesh(g.build(), m); M.castShadow = M.receiveShadow = true; this.scene.add(M); }; ad(G1, new T.MeshStandardMaterial({ map: this.tx.glassWall, vertexColors: true, roughness: .45, metalness: .15, side: T.DoubleSide, userData: { win: 4 } })); ad(G2, new T.MeshLambertMaterial({ map: this.tx.wall, vertexColors: true, side: T.DoubleSide, userData: { win: 1 } })); ad(R, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  }
  extras() {
    const t = this.trk, G = new Geo(), dark = [.10, .11, .12], white = [.9, .9, .88];
    { // portique de depart avec feux
      const s = 6, i = Math.round(s / t.ds), R = t.pos(s, t.wr[i] + Math.min(t.br[i], 3) + .4), L = t.pos(s, -(t.wl[i] + Math.min(t.bl[i], 3) + .4)), h = t.h[i], cx = (R.x + L.x) / 2, cz = (R.z + L.z) / 2, w = Math.hypot(R.x - L.x, R.z - L.z), yaw = Math.atan2(R.z - L.z, R.x - L.x);
      G.box(R.x, h - 1, R.z, .5, 8.2, .5, yaw, white); G.box(L.x, h - 1, L.z, .5, 8.2, .5, yaw, white); G.box(cx, h + 6.1, cz, w, 1.3, .7, yaw, dark);
      this.lamps = []; const c = t.pos(s - .45, 0), th = t.pos(s, 0).yaw; const lg = new T.CircleGeometry(.23, 18); for (let k = 0; k < 5; k++) for (let r = 0; r < 2; r++) { const m = new T.Mesh(lg, new T.MeshBasicMaterial({ color: 0x1a0505 })), p = t.pos(s - .40, (k - 2) * .72); m.position.set(p.x, h + 6.42 + r * .6, p.z); m.rotation.y = -th - Math.PI / 2; m.userData.k = k; this.scene.add(m); this.lamps.push(m); } }
    oldOval(this, Geo);
    for (const b of t.data.bridges) { const i = b.i, A = [b.a[0], -b.a[1]], B = [b.b[0], -b.b[1]], w = Math.hypot(B[0] - A[0], B[1] - A[1]), yaw = Math.atan2(B[1] - A[1], B[0] - A[0]), h = t.h[i], cx = (A[0] + B[0]) / 2, cz = (A[1] + B[1]) / 2; G.box(cx, h + 6.2, cz, w, .7, 3.4, yaw, white); for (const o of [-1.6, 1.6]) G.box(cx - Math.sin(yaw) * o, h + 6.9, cz + Math.cos(yaw) * o, w, 1.3, .12, yaw, [.16, .27, .45]); for (const e of [A, B]) G.box(e[0], h - 3, e[1], 1.2, 9.2, 3, yaw, [.7, .7, .68]); }
    // panneaux de distance avant les gros freinages
    const pr = t.profile(t.line), bd = [canvas(256, 64)], cx = bd[0].getContext('2d'); ['150', '100', '50'].forEach((n, k) => { cx.fillStyle = '#f3f3f0'; cx.fillRect(k * 85, 0, 85, 64); cx.fillStyle = '#111'; cx.font = '900 44px Arial'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(n, k * 85 + 42, 34); }); const BG = new Geo();
    let last = -999; for (let i = 0; i < t.n; i++) { if (!(pr.v[i] <= pr.v[t.w(i - 1)] && pr.v[i] < pr.v[t.w(i + 1)] && pr.v[i] < 48)) continue; let j = i, v = 0; while (Math.abs(pr.K[t.w(j)]) > 1 / 260 && i - j < 70) j--; const e = t.w(j - Math.round(20 / t.ds)); v = pr.v[t.w(j - Math.round(110 / t.ds))]; if (v - pr.v[i] < 17 || (i - last) * t.ds < 180) continue; last = i; const sd = pr.K[i] > 0 ? -1 : 1; [150, 100, 50].forEach((m, k) => { const q = t.w(j - Math.round(m / t.ds)), B = sd > 0 ? t.br[q] : t.bl[q], W = sd > 0 ? t.wr[q] : t.wl[q], e = Math.min(B - .4, 3.2); if (sd === t.pit?.sd && t.pit.noSign[q]) return; const p = t.pos(q * t.ds, sd * (W + e)), h = t.height(q, 0, sd * (W + e)), a = p.yaw, rx = -Math.sin(a), rz = Math.cos(a); BG.quad([p.x - rx * .55, h + .8, p.z - rz * .55], [p.x + rx * .55, h + .8, p.z + rz * .55], [p.x + rx * .55, h + 1.65, p.z + rz * .55], [p.x - rx * .55, h + 1.65, p.z - rz * .55], [k * .332, 0, (k + 1) * .332, 0, (k + 1) * .332, 1, k * .332, 1]); G.box(p.x, h, p.z, .08, 1, .08, 0, dark); }); }
    if (BG.k) this.scene.add(new T.Mesh(BG.build(), new T.MeshLambertMaterial({ map: tex(bd[0], { rep: false }), side: T.DoubleSide })));
    if (t.id === 'nordschleife') { const [x, z] = [-745, 1370], g = this.ground(x, z); G.box(x, g, z, 9, 34, 9, .3, [.42, .38, .33]); G.box(x + 12, g, z + 8, 34, 10, 16, .3, [.45, .41, .36]); } // chateau de Nurburg, sur sa butte
    const M = new T.Mesh(G.build(), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); M.castShadow = true; this.scene.add(M);
  }
  setLights(n) { if (this.lamps) for (const m of this.lamps) m.material.color.set(n > m.userData.k ? 0xff1a10 : 0x1a0505).multiplyScalar(n > m.userData.k ? 7 : 1); }
  trees() {
    const D = this.trk.trees, mk = con => { const G = new T.BufferGeometry(), P = [], U = [], N = [], I = [], w = con ? 3.4 : 5.6, h = con ? 17 : 13.5; let k = 0; for (let a = 0; a < 3; a++) { const c = Math.cos(a * Math.PI / 3), s = Math.sin(a * Math.PI / 3); for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(x * w * c, y * h - .4, x * w * s); U.push((x + 1) / 2, y); const nx = x * c * .55, nz = x * s * .55, l = Math.hypot(nx, .8, nz); N.push(nx / l, .8 / l, nz / l); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; } G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); G.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); G.setIndex(I); return G; };
    // lisiere (moins de 62 m de la piste) : arbres a branches de pres, silhouettes au loin ; le reste de la foret : silhouettes
    const X = decorTex(), t = this.trk, geo = [mk(false), mk(true)], mat = [treeMat(this.tx.leafy, this, false), treeMat(this.tx.conifer, this, false)], dg = [treeGeo(0), treeGeo(1), treeGeo(2)], dl = treeMat(X.leaf, this, true), dm = [dl, treeMat(X.fir, this, true), dl], map = new Map(), hash = new Map(); this.chunks = [];
    for (let i = 0; i < t.n; i += 3) { const k = Math.floor(t.x[i] / 64) + ',' + Math.floor(t.z[i] / 64); (hash.get(k) || hash.set(k, []).get(k)).push(i); }
    const put = (x, z, s, c, edge) => { const C = edge ? 120 : 260, k = (edge ? 'b' : 'a') + Math.floor(x / C) + ',' + Math.floor(z / C) + ',' + c; (map.get(k) || map.set(k, { c, edge, a: [] }).get(k)).a.push(x, z, s); };
    for (let i = 0; i < D.length; i += 4) { const x = D[i] / 8, z = -D[i + 1] / 8, s = D[i + 2] / 1000; let m = 1e9, q = 0; const a = Math.floor(x / 64), b = Math.floor(z / 64); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (const e of hash.get((a + u) + ',' + (b + v)) || []) { const r = (t.x[e] - x) ** 2 + (t.z[e] - z) ** 2; if (r < m) { m = r; q = e; } } m = Math.sqrt(m); if (t.id === 'silverstone' && m < 26) continue; const edge = m < 62; put(x, z, s, D[i + 3], edge);
      if (edge && m < 40 && rnd() < .62) { const d = (x - t.x[q]) * t.nx[q] + (z - t.z[q]) * t.nz[q], W = d > 0 ? t.wr[q] + t.br[q] : t.wl[q] + t.bl[q], o = Math.max(W + 2.6, Math.abs(d) - 1.5 - rnd() * 3.5), e = (o - Math.abs(d)) * Math.sign(d); put(x + t.nx[q] * e + t.tx[q] * (rnd() - .5) * 4, z + t.nz[q] * e + t.tz[q] * (rnd() - .5) * 4, .65 + rnd() * .7, 2, true); } }
    const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), up = new T.Vector3(0, 1, 0), col = new T.Color();
    for (const { c, edge, a } of map.values()) { const n = a.length / 3, m = new T.InstancedMesh(c === 2 ? dg[2] : geo[c], c === 2 ? dm[2] : mat[c], n); let sx = 0, sz = 0; for (let i = 0; i < n; i++) { const x = a[i * 3], z = a[i * 3 + 1], s = a[i * 3 + 2]; sx += x; sz += z; V.set(x, this.ground(x, z), z); Q.setFromAxisAngle(up, rnd() * 6.28); S.set(s * (.9 + rnd() * .25), s * (.85 + rnd() * .35), s); M.compose(V, Q, S); m.setMatrixAt(i, M); const v = c ? .78 + rnd() * .42 : .82 + rnd() * .50; col.setRGB(v * (.88 + rnd() * .26), v, v * (.85 + rnd() * .3)); m.setColorAt(i, col); }
      const add = o => { o.userData.cx = sx / n; o.userData.cz = sz / n; o.computeBoundingSphere(); o.receiveShadow = false; this.chunks.push(o); this.scene.add(o); }; if (c === 2) { m.userData.near = true; add(m); continue; } add(m);
      if (edge) { const d = new T.InstancedMesh(dg[c], dm[c], n); d.instanceMatrix = m.instanceMatrix; d.instanceColor = m.instanceColor; d.userData.near = true; m.userData.far = true; add(d); } }
  }
  dispose() { this.scene.traverse(o => { o.geometry?.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); if (o.isInstancedMesh) o.dispose(); }); this.shT?.dispose(); this.castOff?.(); this.night.dispose(); this.sky.dispose(); this.gu?.uSat.value.dispose(); this.gu?.uMask.value.dispose();  this.light.shadow.map?.dispose(); }
}
export { Geo };

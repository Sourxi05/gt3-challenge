// Conduite de nuit : lampadaires par zones (carte de lumiere au sol) et phares des voitures. Le ciel est dans sky.js.
import * as T from '../vendor/three.module.js';
import { CAR } from './physics.js';
// zones eclairees, en metres depuis la ligne ; tout le reste n'a que les phares
const ZONES = {
  spa: [[-560, 640], [2280, 2780], [3780, 4060], [5060, 5380]],
  silverstone: [[-420, 760], [1880, 2420], [4960, 5887]],
  nordschleife: [[-420, 520], [4880, 5120], [7450, 7720], [11830, 12180], [14000, 14240], [16640, 16860], [18250, 18700], [19900, 20380]],
  ricard: [[-520, 700], [1150, 1620], [3700, 3960], [5000, 5400]],
  magnycours: [[-420, 760], [1560, 1820], [2480, 2720], [3380, 3600], [4040, 4300]],
  monza: [[-560, 760], [1740, 2000], [2460, 2680], [3600, 4080], [4780, 5130]],
  lemans: [[-520, 1000], [1480, 1720], [3860, 4040], [5840, 6000], [7330, 7640], [9660, 10180], [12950, 13645]]
};
const NH = 6;
const DECL = `uniform float uNt,uRg; uniform sampler2D uLM; uniform vec4 uLB; uniform vec2 uLH; uniform vec4 uHP[${NH}]; uniform vec4 uHD[${NH}];\n`;
const BODY = `#include <lights_fragment_end>
 if(uNt>.002){ mat3 nT=transpose(mat3(viewMatrix)); vec3 nP=cameraPosition-nT*vViewPosition, nN=normalize(nT*normal), nE=vec3(0.);
  vec2 lu=vec2((nP.x-uLB.x)/uLB.z,(-nP.z-uLB.y)/uLB.w); if(lu.x>0.&&lu.y>0.&&lu.x<1.&&lu.y<1.){ vec2 lm=texture2D(uLM,lu).rg; if(lm.r>.004) nE+=vec3(1.,.76,.47)*1.75*uNt*lm.r*lm.r*(1.-smoothstep(7.,17.,nP.y-(uLH.x+lm.g*uLH.y)))*(.34+.66*max(nN.y,0.)); }
  for(int i=0;i<${NH};i++){ if(uHP[i].w<=0.) continue; vec3 L=nP-uHP[i].xyz; float d2=dot(L,L); if(d2>28900.) continue; float d=sqrt(d2); vec3 q=L/max(d,.01); float c=dot(q,uHD[i].xyz); if(c<.55) continue;
   float bm=smoothstep(.62,.96,c)*.30+smoothstep(.945,.997,c), ct=mix(.16,1.,(1.-smoothstep(-.02,.055,q.y-uHD[i].y)));
   nE+=vec3(1.,.96,.88)*uHP[i].w*bm*ct*(1.-smoothstep(80.*uRg,170.*uRg,d))/(1.+d2/(560.*uRg*uRg))*(.30+.70*max(dot(nN,-q),0.)); }
  reflectedLight.directDiffuse+=diffuseColor.rgb*nE; }`;
export class Night {
  constructor(world) {
    this.w = world; const v = n => Array.from({ length: n }, () => new T.Vector4());
    this.hl = 0; this.U = { uNt: { value: 0 }, uRg: { value: 1 }, uLM: { value: null }, uLB: { value: new T.Vector4() }, uLH: { value: new T.Vector2() }, uHP: { value: v(NH) }, uHD: { value: v(NH) } }; this.done = new WeakSet(); this.v = new T.Vector3();
  }
  // position des mats : derriere la barriere, jamais sur une autre portion de piste ni dans un batiment
  plan() {
    const t = this.w.trk, out = [], bd = t.data.buildings.map(b => { const P = []; let a = 1e9, c = 1e9, e = -1e9, f = -1e9; for (let i = 0; i < b.p.length; i += 2) { const x = b.p[i], z = -b.p[i + 1]; P.push([x, z]); a = Math.min(a, x); e = Math.max(e, x); c = Math.min(c, z); f = Math.max(f, z); } return { P, a, c, e, f }; });
    const st = t.data.stands.map(s => [...s.p.map(p => [p[0], -p[1]]), ...s.p.slice().reverse().map(p => [p[2], -p[3]])]);
    const inP = (P, x, z) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };
    const free = (x, z) => { for (let i = 0; i < t.n; i += 2) { const dx = x - t.x[i], dz = z - t.z[i]; if (dx * dx + dz * dz < 3600) { const d = dx * t.nx[i] + dz * t.nz[i], l = dx * t.tx[i] + dz * t.tz[i]; if (Math.abs(l) < 3 && d < t.wr[i] + Math.min(t.br[i], 60) + .7 && d > -t.wl[i] - Math.min(t.bl[i], 60) - .7) return false; } } for (const b of bd) if (x > b.a - 1 && x < b.e + 1 && z > b.c - 1 && z < b.f + 1 && inP(b.P, x, z)) return false; return !st.some(P => inP(P, x, z)); };
    let k = 0; for (const [a, b] of ZONES[t.id] || []) for (let s = a; s < b; s += 36, k++) { const S = (s + t.length) % t.length, i = Math.floor(S / t.ds) % t.n; let ok = false; for (const sd of k % 2 ? [1, -1] : [-1, 1]) { const W = sd > 0 ? t.wr[i] : t.wl[i], B = sd > 0 ? t.br[i] : t.bl[i], d = sd * (W + B + 1.6), p = t.pos(S, d); if (!free(p.x, p.z)) continue; const far = B > 13, c = t.pos(S, sd * W * .3); out.push({ x: p.x, z: p.z, y: this.w.ground(p.x, p.z), cx: c.x, cz: c.z, cy: t.h[i], h: far ? 15 : 9.2, far, dx: -t.nx[i] * sd, dz: -t.nz[i] * sd, r: far ? 24 : 19 }); ok = true; break; }
      if (!ok) { const c = t.pos(S, 0); out.push({ cx: c.x, cz: c.z, cy: t.h[i], r: 19, h: 0 }); } }
    return this.L = out;
  }
  bake() {
    const t = this.w.trk, g = t.grid, L = this.plan(), r = 2, W = Math.ceil((g.nx - 1) * g.s / r), H = Math.ceil((g.ny - 1) * g.s / r), E = new Map(), A = new Uint8Array(W * H * 2); let y0 = 1e9, y1 = -1e9; for (const l of L) { y0 = Math.min(y0, l.cy); y1 = Math.max(y1, l.cy); } y0 -= 4; const yr = Math.max(20, y1 - y0 + 8);
    const add = (cx, cz, cy, R, k) => { const n = Math.ceil(R * 2.1 / r), I = Math.round((cx - g.x0) / r), J = Math.round((-cz - g.y0) / r), hy = (cy - y0) / yr * 255; for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) { const i = I + a, j = J + b; if (i < 0 || j < 0 || i >= W || j >= H) continue; const d = Math.hypot(g.x0 + i * r - cx, -(g.y0 + j * r) - cz), q = j * W + i, e = k * Math.exp(-((d / R) ** 2) * 1.5) * Math.max(0, 1 - (d / (R * 2.1)) ** 4); E.set(q, (E.get(q) || 0) + e); if (!A[q * 2 + 1] || e > .25) A[q * 2 + 1] = hy; } };
    const pl = t.pit; if (pl) for (let u = pl.z0; u < pl.z1; u += 6) { const p = pl.pos(u, pl.eb * .6); add(p.x, p.z, pl.h0[Math.min(pl.n - 1, Math.round(u))], 11, .85); }
    for (const l of L) { add(l.cx, l.cz, l.cy, l.r, 1); if (l.h) add(l.x, l.z, l.cy, 7, .5); } for (const [q, e] of E) A[q * 2] = Math.sqrt(1 - Math.exp(-e * 1.35)) * 255;
    const x = this.tx = new T.DataTexture(A, W, H, T.RGFormat); x.minFilter = x.magFilter = T.LinearFilter; x.unpackAlignment = 1; x.needsUpdate = true; this.U.uLM.value = x; this.U.uLB.value.set(g.x0, g.y0, W * r, H * r); this.U.uLH.value.set(y0, yr);
  }
  masts(Geo) {
    const G = new Geo(), P = [], I = [], c = [.20, .21, .22]; for (const l of this.L) { if (!l.h) continue; const yaw = Math.atan2(l.dz, l.dx), n = l.far ? 1.2 : 2.4; G.box(l.x, l.y - 1, l.z, .17, l.h + 1, .17, yaw, c); G.box(l.x + l.dx * n / 2, l.y + l.h, l.z + l.dz * n / 2, n, .10, .10, yaw, c); const hx = l.x + l.dx * n, hz = l.z + l.dz * n; G.box(hx, l.y + l.h - .1, hz, .9, .12, l.far ? 1.6 : .34, yaw, c); P.push(hx, l.y + l.h - .22, hz); I.push(l.far ? 1.5 : 1); }
    if (!G.k) return; const s = this.w.scene; s.add(new T.Mesh(G.build(), new T.MeshLambertMaterial({ vertexColors: true })));
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aI', new T.Float32BufferAttribute(I, 1)); const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uH: { value: 800 }, uNt: this.U.uNt }, vertexShader: 'attribute float aI; varying float vI; uniform float uH,uNt; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; vI=aI*exp(m.z/1500.)*uNt; if(uNt<.01) gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=clamp(uH*2.3*aI/-m.z,3.,190.); }', fragmentShader: 'varying float vI; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-d),3.)*.5+(1.-smoothstep(.07,.20,d))*4.; gl_FragColor=vec4(vec3(1.,.78,.48)*a*vI,1.); }' });
    const p = this.pts = new T.Points(g, m); p.renderOrder = 4; s.add(p);
  }
  // ajoute la lumiere de nuit a tous les materiaux eclaires d'un objet
  wrap(root) {
    root.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) { if (this.done.has(m) || !(m.isMeshLambertMaterial || m.isMeshStandardMaterial)) continue; this.done.add(m); const old = m.onBeforeCompile, key = m.customProgramCacheKey, win = m.userData.win; m.onBeforeCompile = (s, r) => { old.call(m, s, r); Object.assign(s.uniforms, this.U); s.fragmentShader = DECL + s.fragmentShader.replace('#include <lights_fragment_end>', BODY); if (win) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n { vec2 wc=floor(vMapUv*vec2(${win},1.)); float wh=fract(sin(dot(wc,vec2(41.3,289.1)))*43758.5), wl=dot(texture2D(map,vMapUv).rgb,vec3(.33)); totalEmissiveRadiance+=uNt*vec3(1.,.70,.36)*step(.62,wh)*(1.-smoothstep(.08,.20,wl))*(.35+.9*fract(wh*17.)); }`); }; const base = key.call(m); m.customProgramCacheKey = () => base + '|nuit' + (win || ''); m.needsUpdate = true; } });
  }
  // les six phares les plus utiles : le joueur, puis les voitures proches de la camera
  update(cars, cam, H) {
    if (this.pts) this.pts.material.uniforms.uH.value = H; const HL = this.hl; if (HL < .01) { for (const v of this.U.uHP.value) v.w = 0; return; }
    const P = this.U.uHP.value, D = this.U.uHD.value, cx = cam.position.x, cz = cam.position.z, f = cam.getWorldDirection(this.v), q = []; for (const c of cars) { if (c.rx === undefined) continue; const dx = c.rx - cx, dz = c.rz - cz, d = Math.hypot(dx, dz), a = dx * f.x + dz * f.z; if (c.id && (d > 260 || (a < -90))) continue; q.push([c.id ? d + (a < -12 ? 40 : 0) : -1, c]); }
    q.sort((a, b) => a[0] - b[0]); for (let i = 0; i < NH; i++) { const c = q[i]?.[1]; if (!c) { P[i].w = 0; continue; } const y = c.ryaw, cy = Math.cos(y), sy = Math.sin(y), vp = Math.sin(c.vp || 0); P[i].set(c.rx + cy * CAR.hx, c.visY + CAR.hy + .06, c.rz + sy * CAR.hx, (c.id ? 3.2 : 6.2) * HL); D[i].set(cy, vp - .028, sy, 0).multiplyScalar(1 / Math.hypot(1, vp - .028)); }
  }
  dispose() { this.tx?.dispose(); }
}

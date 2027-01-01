// Voiture fantome : enregistrement d'un tour du joueur et relecture, sans aucun contact possible.
import * as T from '../vendor/three.module.js';
import { LIVERIES, loadKit } from './cars.js';
import { CAR } from './physics.js';

export const EVERY = 12, STEP = EVERY / 120, MAX = 9000; // un point toutes les 12 etapes de physique, 15 minutes au plus
// ---- enregistrement ----
export class Tape {
  constructor(t0) { this.t0 = t0; this.k = 0; this.a = []; }
  tick(c) { if (this.k++ % EVERY || this.a.length >= MAX * 5) return; this.a.push(c.x, c.z, c.yaw, c.steer, c.brk); }
  pack(t, car) {
    const n = this.a.length / 5; if (n < 20 || n >= MAX) return null; const b = new DataView(new ArrayBuffer(n * 8)), a = this.a; let X = Math.round(a[0] * 100), Z = Math.round(a[1] * 100); const x0 = X, z0 = Z, lim = v => Math.max(-32767, Math.min(32767, Math.round(v))), by = v => Math.max(-127, Math.min(127, Math.round(v * 100)));
    for (let i = 0; i < n; i++) { const p = i * 5, dx = lim(a[p] * 100 - X), dz = lim(a[p + 1] * 100 - Z); X += dx; Z += dz; b.setInt16(i * 8, dx, true); b.setInt16(i * 8 + 2, dz, true); b.setInt16(i * 8 + 4, lim(Math.atan2(Math.sin(a[p + 2]), Math.cos(a[p + 2])) * 1e4), true); b.setInt8(i * 8 + 6, by(a[p + 3])); b.setInt8(i * 8 + 7, by(a[p + 4])); }
    const u = new Uint8Array(b.buffer); let s = ''; for (let i = 0; i < u.length; i += 4096) s += String.fromCharCode(...u.subarray(i, i + 4096)); return { t, t0: this.t0, n, x: x0, z: z0, car, d: btoa(s) };
  }
}
export function unpack(g, trk) {
  const s = atob(g.d), n = Math.min(g.n, s.length / 8 | 0), u = Uint8Array.from(s, c => c.charCodeAt(0)), b = new DataView(u.buffer), r = { n, t: g.t, t0: +g.t0 || 0, x: new Float32Array(n), z: new Float32Array(n), yaw: new Float32Array(n), steer: new Float32Array(n), brk: new Float32Array(n), s: new Float32Array(n) }; let X = g.x, Z = g.z, o = null, m = 0; const L = trk.length;
  for (let i = 0; i < n; i++) { X += b.getInt16(i * 8, true); Z += b.getInt16(i * 8 + 2, true); r.x[i] = X / 100; r.z[i] = Z / 100; r.yaw[i] = b.getInt16(i * 8 + 4, true) / 1e4; r.steer[i] = b.getInt8(i * 8 + 6) / 100; r.brk[i] = b.getInt8(i * 8 + 7) / 100; if (!o) o = trk.find(r.x[0], r.z[0]); else trk.locate(o, r.x[i], r.z[i]); let q = o.s; if (i < n / 4 && q > L * .75) q = 0; if (i > n * 3 / 4 && q < L / 4) q = L; r.s[i] = m = Math.max(m, q); }
  return r;
}
// position a l'instant t : courbe lisse entre les points ; apres un replacement, saut net
export function sample(r, t, o = {}) {
  const u = Math.max(0, Math.min((r.t - r.t0) / STEP + 12, (t - r.t0) / STEP)), i = Math.min(r.n - 2, u | 0), f = u - i, j = i + 1, a = Math.max(0, i - 1), b = Math.min(r.n - 1, i + 2), far = (p, q) => Math.hypot(r.x[p] - r.x[q], r.z[p] - r.z[q]) > 10.5; o.k = i;
  if (far(i, j)) { const k = f < 1 ? i : j; o.x = r.x[k]; o.z = r.z[k]; o.yaw = r.yaw[k]; o.v = 0; }
  else { const c = f <= 1 && !far(a, i) && !far(j, b), h = A => { const p = A[i], q = A[j]; if (!c) return p + (q - p) * f; const m = (q - A[a]) / (j - a), w = (A[b] - p) / (b - i), g = f * f, k = g * f; return p * (2 * k - 3 * g + 1) + m * (k - 2 * g + f) + q * (3 * g - 2 * k) + w * (k - g); }; o.x = h(r.x); o.z = h(r.z); const d = r.yaw[j] - r.yaw[i]; o.yaw = r.yaw[i] + Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, f); o.v = Math.hypot(r.x[j] - r.x[i], r.z[j] - r.z[i]) / STEP; }
  const e = Math.min(1, f); o.steer = r.steer[i] + (r.steer[j] - r.steer[i]) * e; o.brk = r.brk[e < .5 ? i : j]; return o;
}
// temps du fantome au meme endroit de la piste
export function timeAt(r, s) { let a = 0, b = r.n - 1; if (s >= r.s[b]) return r.t; while (b - a > 1) { const m = a + b >> 1; r.s[m] <= s ? a = m : b = m; } const d = r.s[b] - r.s[a]; return r.t0 + (a + (d > .001 ? Math.min(1, Math.max(0, (s - r.s[a]) / d)) : 0)) * STEP; }

// ---- affichage ----
const mat = (uC, uA, uB, depth) => new T.ShaderMaterial({ transparent: true, depthWrite: depth, colorWrite: !depth, uniforms: { uA, uB, uC },
  vertexShader: 'varying vec3 vN,vV,vO; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-p.xyz; vO=position; gl_Position=projectionMatrix*p; }',
  fragmentShader: 'varying vec3 vN,vV,vO; uniform float uA,uB; uniform vec3 uC; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vV))); vec3 c=uC*(.40+1.5*f*f); float r=step(vO.x,-1.9)*step(.52,vO.y)*step(vO.y,.86)*step(.42,abs(vO.z)); c=mix(c,vec3(1.6,.07,.04),r*uB); gl_FragColor=vec4(c,uA*(.36+.6*f)); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' });
export class Ghost {
  constructor(world, g) {
    this.w = world; this.trk = world.trk; this.r = unpack(g, world.trk); const K = this.K = loadKit(), li = LIVERIES[g.car] || LIVERIES[0], S = K.sh[li[4]], o = this.o = new T.Group(), A = this.A = { value: 0 }, B = this.B = { value: 0 }, zero = { value: 0 }, C = this.C = { value: new T.Color() }; this.m = [mat(C, A, zero, true), mat(C, A, B, false), mat(C, A, zero, false)];
    const add = (q, geo, body) => { for (const k of [0, 1]) { const m = new T.Mesh(geo, this.m[k ? body ? 1 : 2 : 0]); m.renderOrder = 6 + k; m.userData.dyn = true; q.add(m); } }; o.userData.dyn = true; o.rotation.order = 'YZX'; add(o, S.body[1], true); add(o, S.glass[1], false);
    this.wh = [[K.FA, CAR.fz], [K.FA, -CAR.fz], [K.RA, CAR.rz], [K.RA, -CAR.rz]].map(([a, b]) => { const p = new T.Group(), q = new T.Group(); p.userData.dyn = q.userData.dyn = true; p.position.set(a, K.WR, b); p.rotation.order = 'YXZ'; p.add(q); add(q, K.wheel[1], false); o.add(p); return { p, q, a, b }; });
    o.visible = false; world.scene.add(o); this.p = {}; this.g = { i: 0, f: 0, d: 0 }; this.spin = 0; this.k = -1; this.on = true;
  }
  gap(c) { return c.lap < 0 || c.fin ? null : c.lapT - timeAt(this.r, c.s); }
  update(c, al, dt, cam) {
    const t = c.lapT + al, r = this.r, end = t - r.t; this.live = this.on && c.lap >= 0 && end < .8; if (!this.live) { this.o.visible = false; return; }
    this.C.value.setRGB(.42, .80, 1).multiplyScalar(1.25 - .85 * this.w.nt);
    const p = sample(r, t, this.p), tr = this.trk, g = this.g, cy = Math.cos(p.yaw), sy = Math.sin(p.yaw); if (this.k < 0 || Math.abs(p.k - this.k) > 3) { const q = tr.find(p.x, p.z); g.i = q.i; g.f = q.f; } this.k = p.k; tr.locate(g, p.x, p.z);
    const q = this.q ||= {}, h = (a, b) => { q.i = g.i; q.f = g.f; tr.locate(q, p.x + cy * a - sy * b, p.z + sy * a + cy * b); return tr.height(q.i, q.f, q.d); }, fl = h(CAR.a, -.82), fr = h(CAR.a, .82), rl = h(-CAR.b, -.82), rr = h(-CAR.b, .82), y = (fl + fr + rl + rr) / 4, o = this.o; o.position.set(p.x, y, p.z); o.rotation.set(-Math.atan2((fr + rr - fl - rl) / 2, 1.64), -p.yaw, Math.atan2((fl + fr - rl - rr) / 2, CAR.L));
    this.spin = (this.spin - p.v * dt / this.K.WR) % 6.28318; for (const w of this.wh) { w.p.rotation.y = (w.b < 0 ? Math.PI : 0) + (w.a > 0 ? -p.steer : 0); w.q.rotation.z = w.b < 0 ? -this.spin : this.spin; }
    // il s'efface quand il se superpose a la voiture ou passe devant la camera
    const sm = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); }, d = Math.hypot(c.rx - p.x, c.rz - p.z), e = Math.hypot(cam.position.x - p.x, cam.position.z - p.z); this.A.value = sm(2.5, 9, d) * sm(4, 10, e) * (1 - sm(500, 900, e)) * (end > 0 ? 1 - end / .8 : 1); this.B.value = p.brk > .05 ? 1 : 0; o.visible = this.A.value > .01;
  }
  dispose() { this.w.scene.remove(this.o); this.m.forEach(m => m.dispose()); }
}

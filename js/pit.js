// Voie des stands : axe reel, largeur, hauteurs, murs, emplacements des ecuries et conduite dans la voie.
// Repere propre a la voie : u = abscisse le long de l'axe (en pas de `ds`), e > 0 cote garages.
// `sd` = cote des stands par rapport a la piste : 1 a droite, -1 a gauche (Magny-Cours) ; le repere de la voie est alors en miroir.
import { CAR } from './physics.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const blur = (A, r, n) => { let s = A; const N = A.length; for (let k = 0; k < n; k++) { const o = new Float32Array(N); for (let i = 0; i < N; i++) { let a = 0, c = 0; for (let j = Math.max(0, i - r); j <= Math.min(N - 1, i + r); j++) { a += s[j]; c++; } o[i] = a / c; } s = o; } return s; };
export const BOXES = 12, LIMIT = 60 / 3.6, COLS = 7;
export class Pit {
  constructor(trk, j) {
    this.trk = trk; const sd = this.sd = j.sd || 1; this.tw = sd > 0 ? trk.wr : trk.wl; this.tb = sd > 0 ? trk.br : trk.bl; const n = this.n = j.x.length, F = a => Float32Array.from(a); this.ds = j.ds; this.x = F(j.x); this.z = F(j.y.map(v => -v)); this.hr = F(j.hr); this.hl = j.hl; this.fac = j.fac; this.bh = j.h; this.len = (n - 1) * j.ds;
    for (const k of ['tx', 'tz', 'nx', 'nz', 'si', 'dm', 'kap', 'h0']) this[k] = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz); this.tx[i] = dx / l; this.tz[i] = dz / l; this.nx[i] = -dz / l * sd; this.nz[i] = dx / l * sd; }
    for (let i = 1; i < n - 1; i++) { const a = Math.atan2(this.tz[i - 1], this.tx[i - 1]), b = Math.atan2(this.tz[i + 1], this.tx[i + 1]); this.kap[i] = Math.atan2(Math.sin(b - a), Math.cos(b - a)) / (2 * this.ds); } this.kap = blur(this.kap, 2, 2);
    // correspondance avec la piste : indice le plus proche, toujours croissant, puis lisse
    let q = trk.find(this.x[0], this.z[0]).i; const s = new Float32Array(n); let turn = 0; for (let i = 0; i < n; i++) { let b = 1e9, k = 0; for (let c = 0; c < 45; c++) { const g = trk.w(q + c), d = (trk.x[g] - this.x[i]) ** 2 + (trk.z[g] - this.z[i]) ** 2; if (d < b) { b = d; k = c; } } if (q + k >= trk.n) turn = trk.length; q = trk.w(q + k); const o = trk.locate({ i: q, f: 0 }, this.x[i], this.z[i]); s[i] = turn + q * trk.ds; this.si[i] = q; this.dm[i] = sd * (Math.abs(o.i - q) < 4 ? o.d : (this.x[i] - trk.x[q]) * trk.nx[q] + (this.z[i] - trk.z[q]) * trk.nz[q]); }
    this.s = blur(s, 6, 3); for (let i = 1; i < n; i++) this.s[i] = Math.max(this.s[i], this.s[i - 1] + .05); this.s0 = this.s[0] % trk.length; this.s1 = this.s[n - 1] % trk.length;
    // la voie sort-elle de la zone de degagement de la piste ?
    this.out = Uint8Array.from({ length: n }, (_, i) => { const g = this.si[i]; return this.dm[i] > this.tw[g] + this.tb[g] ? 1 : 0; });
    this.b0 = j.b[0]; this.b1 = j.b[1]; this.z0 = this.b0 - 9; this.z1 = this.b1 + 9; this.ub = Float32Array.from({ length: BOXES }, (_, k) => this.b0 + (this.b1 - this.b0) * (k + .5) / BOXES); this.pitch = (this.b1 - this.b0) * this.ds / BOXES; this.eb = this.fac - 2.75;
    this.range = [this.s0 - 40, this.s1 + 40];
  }
  // hauteurs, appelees une fois le relief de la piste pret
  relief() {
    const t = this.trk, sd = this.sd, tw = this.tw, tb = this.tb, n = this.n, h = new Float32Array(n); for (let i = 0; i < n; i++) { const g = this.si[i], W = tw[g], a = t.h[g] - t.cam[g] * sd * W, b = t.groundRaw(this.x[i], this.z[i]), w = sm(22, 48, this.dm[i] - W - tb[g]); h[i] = a * (1 - w) + b * w; } this.h0 = blur(h, 7, 3);
    this.H = new Float32Array(n * COLS); this.W = new Uint8Array(n * 2); // W : muret a gauche, muret ou facade a droite
    for (let i = 0; i < n; i++) for (let c = 0; c < COLS; c++) { const e = this.col(i, c), x = this.x[i] + this.nx[i] * e, z = this.z[i] + this.nz[i] * e, o = t.locate({ i: this.si[i], f: 0 }, x, z), far = Math.hypot(t.x[this.si[i]] - x, t.z[this.si[i]] - z) > 60 || Math.abs(o.d) > 60, od = o.d * sd, lim = t.lerp(tw, o.i, o.f) + t.lerp(tb, o.i, o.f), w = far || od < 0 ? 1 : sm(-3, 3, od - lim); this.H[i * COLS + c] = (w < 1 ? t.height(o.i, o.f, o.d) * (1 - w) : 0) + this.h0[i] * w + .025; if (!c) this.W[i * 2] = far || od > lim + .1 ? 1 : 0; if (c === COLS - 1) this.W[i * 2 + 1] = far || od > lim + .1 ? 1 : 0; }
    // la barriere de la piste s'ouvre la ou la voie la traverse
    this.gap = new Uint8Array(t.n); for (let k = -400; k < 400; k++) { const i = t.w(Math.round(this.s0 / t.ds) + k + 200), d = (tw[i] + tb[i]) * sd, o = this.near(t.x[i] + t.nx[i] * d, t.z[i] + t.nz[i] * d); if (o && o.e > -this.hl - .3 && o.e < this.hr[o.u | 0] + .3) this.gap[i] = 1; }
  }
  // ni vibreur ni panneau dans l'ouverture des stands
  clear() { const t = this.trk; this.noSign = new Uint8Array(t.n); for (let k = 0; k < this.n; k++) { const i = this.si[k], a = this.dm[k] - this.hl - this.tw[i], K = this.sd > 0 ? t.kR : t.kL; for (let q = -2; q <= 2; q++) { if (a < 1.8) K[t.w(i + q)] = 0; if (this.dm[k] - this.hl < this.tw[i] + this.tb[i]) this.noSign[t.w(i + q)] = 1; } } }
  col(i, c) { return -this.hl + (this.hr[i] + this.hl) * c / (COLS - 1); }
  // projection sur l'axe de la voie ; `far` : recherche complete
  locate(o, x, z, far) {
    let i = clamp(o.pu | 0, 0, this.n - 2); if (far) { let b = 1e9; for (let k = 0; k < this.n; k += 3) { const d = (x - this.x[k]) ** 2 + (z - this.z[k]) ** 2; if (d < b) { b = d; i = k; } } i = Math.min(i, this.n - 2); }
    let f = 0; for (let k = 0; k < 40; k++) { const a = (x - this.x[i]) * this.tx[i] + (z - this.z[i]) * this.tz[i], j = i + 1, b = (x - this.x[j]) * this.tx[j] + (z - this.z[j]) * this.tz[j]; if (a < -.01 && i > 0) { i--; f = 1; continue; } if (b >= 0 && i < this.n - 2) { i++; f = 0; continue; } f = clamp(a / (a - b || 1), -2, 3); break; }
    const j = i + 1, g = clamp(f, 0, 1), nx = this.nx[i] * (1 - g) + this.nx[j] * g, nz = this.nz[i] * (1 - g) + this.nz[j] * g; o.pu = i + f; o.pe = (x - this.x[i] * (1 - g) - this.x[j] * g) * nx + (z - this.z[i] * (1 - g) - this.z[j] * g) * nz; return o;
  }
  near(x, z) { const o = this.locate({ pu: 0 }, x, z, true); return o.pu < -.5 || o.pu > this.n - .5 ? null : { u: clamp(o.pu, 0, this.n - 1), e: o.pe }; }
  lerp(A, u) { u = clamp(u, 0, this.n - 1.001); const i = u | 0, f = u - i; return A[i] * (1 - f) + A[i + 1] * f; }
  pos(u, e, o = {}) { const nx = this.lerp(this.nx, u), nz = this.lerp(this.nz, u); o.x = this.lerp(this.x, u) + nx * e; o.z = this.lerp(this.z, u) + nz * e; o.yaw = Math.atan2(-nx * this.sd, nz * this.sd); return o; }
  height(u, e) { u = clamp(u, 0, this.n - 1.001); const i = u | 0, f = u - i, hr = this.lerp(this.hr, u), c = clamp((e + this.hl) / (hr + this.hl) * (COLS - 1), 0, COLS - 1.001), k = c | 0, g = c - k, H = this.H, q = a => H[a * COLS + k] * (1 - g) + H[a * COLS + k + 1] * g; return q(i) * (1 - f) + q(i + 1) * f; }
  within(o, m = 0) { return o.pu > -.5 && o.pu < this.n - .5 && o.pe > -this.hl - m && o.pe < this.lerp(this.hr, o.pu) + m; }
  // appelee apres chaque pas : place la voiture sur la piste ou dans la voie
  follow(c) {
    const t = this.trk, sd = this.sd, tw = this.tw, tb = this.tb;
    if (!c.inPit) {
      t.locate(c, c.x, c.z); c.onPit = false; if (c.d * sd < tw[c.i] - 3) return; let g = c.s - this.s0; if (g < -t.length / 2) g += t.length; else if (g > t.length / 2) g -= t.length; let L = this.s1 - this.s0; if (L < 0) L += t.length; if (g < -30 || g > L + 30) { c.pu = undefined; return; }
      this.locate(c, c.x, c.z, c.pu === undefined || this.tick++ % 40 === 0); if (Math.abs(c.pe) > 30) c.pu = undefined; else if (this.within(c)) { c.onPit = true; if (c.d * sd > t.lerp(tw, c.i, c.f) + t.lerp(tb, c.i, c.f) && !c.noPit) c.inPit = true; } if (!c.inPit) return;
    }
    this.locate(c, c.x, c.z); c.onPit = true; const u = clamp(c.pu, 0, this.n - 1), s = this.lerp(this.s, u), S = s >= t.length ? s - t.length : s, k = Math.min(t.n - 1, S / t.ds | 0); const o = this.tmp ||= {}; o.i = this.si[Math.round(u)]; o.f = 0; t.locate(o, c.x, c.z);
    const od = o.d * sd, lim = t.lerp(tw, o.i, o.f) + t.lerp(tb, o.i, o.f), same = Math.abs(o.i - this.si[Math.round(u)]) < 12;
    if (same && od < lim - .05 && od > 0 || c.pu < 0 || c.pu > this.n - 1) { c.inPit = false; c.i = o.i; c.f = o.f; c.d = o.d; c.s = o.s; c.onPit = this.within(c); return; }
    c.i = k; c.f = clamp(S / t.ds - k, 0, 1); c.s = S; c.d = sd * Math.max(this.lerp(this.dm, u) + c.pe, 12);
  }
  tick = 0;
  limited(c) { return c.inPit && c.pu > this.z0 && c.pu < this.z1; }
  // vitesse maximale de la voie : virages, limiteur, freinage progressif jusqu'a l'arret `stop` (en u)
  speed(u, stop, v) {
    let m = 90; const N = Math.min(this.n - 1, u + (v * v / 14 + 14) / this.ds); for (let k = Math.max(0, Math.floor(u)); k <= N; k++) { const d = Math.max(0, (k - u) * this.ds - 1.5), a = k >= this.z0 && k <= this.z1 ? LIMIT * .985 : Math.min(45, Math.sqrt(8.2 / Math.max(.002, Math.abs(this.kap[k])))); m = Math.min(m, Math.sqrt(a * a + 14 * d)); }
    if (stop !== undefined && stop > u - 2) { const d = Math.max(0, (stop - u) * this.ds); m = Math.min(m, d < .35 ? 0 : Math.sqrt(9 * d) * .92 + .15); } return m;
  }
  // angle de volant pour suivre la voie ; `box` : rejoindre cet emplacement
  steer(c, box) {
    const v = Math.max(0, c.vx), Ld = clamp(3.6 + v * .42, 4.5, 16), u = c.pu + Ld / this.ds; let e = 0;
    if (box !== undefined) { const b = this.ub[box], w = 13 / this.ds; e = this.eb * (sm(b - w, b - 2.2, u) - sm(b + 2.4, b + w * 1.05, u)); } else if (c.boxOut !== undefined) { const b = this.ub[c.boxOut]; e = this.eb * (1 - sm(b + 2, b + 7.5, u)); }
    const p = this.pos(u, e, this.t2 ||= {}); if (u > this.n - 1) { const k = (u - this.n + 1) * this.ds; p.x += this.tx[this.n - 1] * k; p.z += this.tz[this.n - 1] * k; } if (u < 0) { p.x += this.tx[0] * u * this.ds; p.z += this.tz[0] * u * this.ds; }
    const dx = p.x - c.x, dz = p.z - c.z, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), lx = cy * dx + sy * dz, ly = -sy * dx + cy * dz; return clamp(Math.atan(2 * ly / Math.max(6, lx * lx + ly * ly) * CAR.L), -.5, .5);
  }
}

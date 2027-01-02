// Circuit : geometrie, relief, surfaces, trajectoire et profils de vitesse.
// Repere : x = est, y = haut, z = sud. Un decalage lateral d > 0 est a DROITE de l'axe.
import { CAR, G } from './physics.js';
import { Pit } from './pit.js';

export const ROAD = 0, KERB = 1, TARMAC = 2, GRASS = 3, GRAVEL = 4;
export const KERB_W = 1.15;
const COLS = 12;

export const CORNERS = {
  spa: [[405, 'La Source'], [1062, 'Eau Rouge'], [1185, 'Raidillon'], [1750, 'Ligne droite de Kemmel'], [2430, 'Les Combes'], [2679, 'Malmedy'], [3006, 'Bruxelles'], [3306, 'Virage sans nom'], [3889, 'Pouhon'], [4552, 'Fagnes'], [4960, 'Campus'], [5221, 'Stavelot'], [6208, 'Blanchimont'], [6751, 'Bus Stop']],
  silverstone: [[393, 'Abbey'], [642, 'Farm'], [891, 'Village'], [1044, 'The Loop'], [1248, 'Aintree'], [1998, 'Brooklands'], [2181, 'Luffield'], [2500, 'Woodcote'], [3080, 'Copse'], [3640, 'Maggotts'], [3930, 'Becketts'], [4189, 'Chapel'], [4550, 'Hangar Straight'], [5080, 'Stowe'], [5512, 'Vale'], [5680, 'Club']],
  ricard: [[540, 'S de la Verrerie'], [1224, 'Virage de l’Hôtel'], [1434, 'Virage du Camp'], [1560, 'La Sainte-Baume'], [2400, 'Ligne droite du Mistral'], [3780, 'Courbe de Signes'], [4240, 'Double droite du Beausset'], [4701, 'Bendor'], [4960, 'Courbe du Garlaban'], [5240, 'Virage du Lac'], [5361, 'Virage du Pont']],
  magnycours: [[260, 'Grande Courbe'], [560, 'Estoril'], [1150, 'Ligne droite du Golf'], [1683, 'Adelaide'], [2229, 'Nürburgring'], [2604, '180°'], [3199, 'Imola'], [3487, 'Château d’Eau'], [4102, 'Lycée']],
  monza: [[640, 'Variante del Rettifilo'], [1180, 'Curva Biassono'], [1850, 'Variante della Roggia'], [2214, 'Lesmo 1'], [2577, 'Lesmo 2'], [3100, 'Curva del Serraglio'], [3760, 'Variante Ascari'], [4440, 'Ligne droite arrière'], [4870, 'Curva Alboreto (Parabolica)']]
};

const dec = (b64, T) => {
  const s = atob(b64), u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return new T(u.buffer);
};
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function blur(A, r, n) {
  const N = A.length; let s = A, o;
  for (let k = 0; k < n; k++) {
    o = new Float32Array(N); let acc = 0;
    for (let i = -r; i <= r; i++) acc += s[(i + N) % N];
    for (let i = 0; i < N; i++) { o[i] = acc / (2 * r + 1); acc += s[(i + r + 1) % N] - s[(i - r + N) % N]; }
    s = o;
  }
  return s;
}

export class Track {
  constructor(j) {
    this.data = j; this.id = j.id; this.name = j.name; const N = this.n = j.n; this.ds = j.ds; this.length = j.length;
    const F = a => Float32Array.from(a);
    this.x = F(j.x); this.z = F(j.y.map(v => -v)); this.h = F(j.h); this.cam = j.cam ? F(j.cam) : new Float32Array(N); // devers : positif = cote droit plus bas
    this.wr = F(j.wr); this.wl = F(j.wl); this.br = F(j.br); this.bl = F(j.bl);
    this.freeR = F(j.fr); this.freeL = F(j.fl);
    this.line = F(j.line);
    this.tx = new Float32Array(N); this.tz = new Float32Array(N); this.nx = new Float32Array(N); this.nz = new Float32Array(N);
    this.slope = new Float32Array(N); this.kap = new Float32Array(N);
    const w = i => (i + N) % N; this.w = w;
    for (let i = 0; i < N; i++) {
      const a = w(i - 1), b = w(i + 1), dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz);
      this.tx[i] = dx / l; this.tz[i] = dz / l; this.nx[i] = -dz / l; this.nz[i] = dx / l;
      this.slope[i] = (this.h[b] - this.h[a]) / (2 * this.ds);
    }
    this.kap = this.curvature(new Float32Array(N));
    this.vcurv = new Float32Array(N);
    for (let i = 0; i < N; i++) this.vcurv[i] = (this.slope[w(i + 1)] - this.slope[w(i - 1)]) / (2 * this.ds);
    this.vcurv = blur(this.vcurv, 3, 2);
    // relief de fond
    const g = j.grid; const H = dec(g.h, Uint16Array); this.grid = { ...g, H: Float32Array.from(H, v => v / 50 + g.hmin) };
    const f = j.far, FH = dec(f.h, Uint16Array); this.far = { ...f, H: Float32Array.from(FH, v => v / 20 + f.hmin) };
    this.matR = Uint8Array.from(j.mr, c => +c); this.matL = Uint8Array.from(j.ml, c => +c); this.fr = j.fr12;
    this.trees = dec(j.trees, Int16Array);
    // hauteurs des degagements : profil lateral par colonne
    this.hR = this.sideHeights(1); this.hL = this.sideHeights(-1);
    this.makeKerbs();
    if (j.pit) { this.pit = new Pit(this, j.pit); this.pit.relief(); this.pit.clear(); }
    this.corners = (CORNERS[this.id] || j.names.map(([i, n]) => [i * this.ds + 60, n])).map(([s, n]) => ({ i: Math.round(s / this.ds) % N, s, name: n }));
    const pads = Math.ceil(8 / this.ds);
    this.minW = new Float32Array(N);
    for (let i = 0; i < N; i++) { let m = 99; for (let k = -pads; k <= pads; k++) m = Math.min(m, this.wr[w(i + k)] + this.wl[w(i + k)]); this.minW[i] = m; }
  }
  curvature(off) {
    const N = this.n, w = this.w, K = new Float32Array(N), px = i => this.x[i] + this.nx[i] * off[i], pz = i => this.z[i] + this.nz[i] * off[i];
    for (let i = 0; i < N; i++) {
      const a = w(i - 2), b = i, c = w(i + 2), ax = px(b) - px(a), az = pz(b) - pz(a), bx = px(c) - px(b), bz = pz(c) - pz(b), cx = px(c) - px(a), cz = pz(c) - pz(a);
      K[i] = 2 * (ax * bz - az * bx) / (Math.hypot(ax, az) * Math.hypot(bx, bz) * Math.hypot(cx, cz) + 1e-9);
    }
    return blur(K, 1, 2);
  }
  groundRaw(x, z) {
    const g = this.grid, u = (x - g.x0) / g.s, v = (-z - g.y0) / g.s;
    if (u < 0 || v < 0 || u >= g.nx - 1 || v >= g.ny - 1) {
      const f = this.far, c = (f.n - 1) / 2, a = Math.min(f.n - 1.01, Math.max(0, x / f.s + c)), b = Math.min(f.n - 1.01, Math.max(0, -z / f.s + c));
      return this.bil(f.H, f.n, a, b);
    }
    return this.bil(g.H, g.nx, u, v);
  }
  bil(H, nx, u, v) {
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i;
    return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + nx] * (1 - a) + H[k + nx + 1] * a) * b;
  }
  // hauteur du sol amenage a une distance e du bord de piste
  sideH(i, side, e) {
    const W = side > 0 ? this.wr[i] : this.wl[i], d = side * (W + e), h = this.h[i] - this.cam[i] * side * W;
    const g = this.groundRaw(this.x[i] + this.nx[i] * d, this.z[i] + this.nz[i] * d);
    const lim = .14 * e; const dh = Math.max(-lim, Math.min(lim, g - h));
    return h + dh * smooth(1, 40, e) - .05 * smooth(0, 3, e);
  }
  sideHeights(side) {
    const N = this.n, A = new Float32Array(N * COLS), B = side > 0 ? this.br : this.bl;
    for (let i = 0; i < N; i++) for (let c = 0; c < COLS; c++) A[i * COLS + c] = this.sideH(i, side, B[i] * this.fr[c]);
    for (let c = 1; c < COLS; c++) { const col = blur(Float32Array.from({ length: N }, (_, i) => A[i * COLS + c]), 2, 2); for (let i = 0; i < N; i++) A[i * COLS + c] = col[i]; }
    return A;
  }
  makeKerbs() {
    const N = this.n, R = new Float32Array(N), L = new Float32Array(N), K = blur(Float32Array.from(this.kap), 4, 1);
    for (let i = 0; i < N; i++) {
      const gr = this.wr[i] - this.line[i], gl = this.wl[i] + this.line[i]; let near = 0;
      for (let k = -26; k <= 26; k++) near = Math.max(near, Math.abs(K[this.w(i + k)]));
      if (near > 1 / 240) { if (gr < 2.3) R[i] = 1; if (gl < 2.3) L[i] = 1; }
      if (K[i] > 1 / 170) R[i] = 1; if (K[i] < -1 / 170) L[i] = 1;
    }
    this.kR = blur(R, 2, 2).map(v => v > .45 ? 1 : 0); this.kL = blur(L, 2, 2).map(v => v > .45 ? 1 : 0);
  }
  // projection (x,z) -> indice, fraction, decalage lateral ; o est mis a jour sur place
  locate(o, x, z) {
    let i = o.i | 0; const N = this.n, ds = this.ds;
    for (let k = 0; k < 60; k++) {
      const a = (x - this.x[i]) * this.tx[i] + (z - this.z[i]) * this.tz[i];
      if (a < -.02) i = i ? i - 1 : N - 1;
      else {
        const j = i + 1 < N ? i + 1 : 0, b = (x - this.x[j]) * this.tx[j] + (z - this.z[j]) * this.tz[j];
        if (b >= 0) i = j; else { o.f = Math.min(1, Math.max(0, a / (a - b))); break; }
      }
    }
    o.i = i; const j = i + 1 < N ? i + 1 : 0, f = o.f, g = 1 - f;
    const nx = this.nx[i] * g + this.nx[j] * f, nz = this.nz[i] * g + this.nz[j] * f, l = Math.hypot(nx, nz);
    o.d = ((x - this.x[i] * g - this.x[j] * f) * nx + (z - this.z[i] * g - this.z[j] * f) * nz) / l;
    o.s = (i + f) * ds;
    return o;
  }
  find(x, z) { let b = 1e9, k = 0; for (let i = 0; i < this.n; i++) { const d = (x - this.x[i]) ** 2 + (z - this.z[i]) ** 2; if (d < b) { b = d; k = i; } } return this.locate({ i: k, f: 0, d: 0 }, x, z); }
  road(i, d) { return this.h[i] - this.cam[i] * d; }
  lerp(A, i, f) { const j = i + 1 < this.n ? i + 1 : 0; return A[i] * (1 - f) + A[j] * f; }
  at(A, s) { const u = ((s / this.ds) % this.n + this.n) % this.n, i = u | 0; return this.lerp(A, i % this.n, u - i); }
  pos(s, d, out = {}) {
    const u = ((s / this.ds) % this.n + this.n) % this.n, i = (u | 0) % this.n, f = u - (u | 0);
    const nx = this.lerp(this.nx, i, f), nz = this.lerp(this.nz, i, f);
    out.x = this.lerp(this.x, i, f) + nx * d; out.z = this.lerp(this.z, i, f) + nz * d; out.yaw = Math.atan2(-nx, nz); out.i = i; out.f = f; return out;
  }
  height(i, f, d) {
    const W = d > 0 ? this.lerp(this.wr, i, f) : this.lerp(this.wl, i, f), e = Math.abs(d) - W, h = this.lerp(this.h, i, f);
    const cm = this.lerp(this.cam, i, f); if (e <= 0) return h - cm * d; const he = h - cm * (d > 0 ? W : -W);
    const B = d > 0 ? this.lerp(this.br, i, f) : this.lerp(this.bl, i, f), A = d > 0 ? this.hR : this.hL, u = Math.min(.9999, e / B), F = this.fr;
    let c = 0; while (c < COLS - 2 && F[c + 1] < u) c++;
    const t = (u - F[c]) / (F[c + 1] - F[c]), j = i + 1 < this.n ? i + 1 : 0, q = k => A[k * COLS + c] * (1 - t) + A[k * COLS + c + 1] * t;
    let y = q(i) * (1 - f) + q(j) * f;
    if (e < KERB_W && (d > 0 ? this.kR[i] : this.kL[i])) y = Math.max(y, he + .055 * Math.min(1, e / .5));
    return y;
  }
  surface(i, f, d) {
    const W = d > 0 ? this.lerp(this.wr, i, f) : this.lerp(this.wl, i, f), e = Math.abs(d) - W;
    if (e <= 0) return ROAD;
    if (e < KERB_W && (d > 0 ? this.kR[i] : this.kL[i])) return KERB;
    const B = d > 0 ? this.lerp(this.br, i, f) : this.lerp(this.bl, i, f), M = d > 0 ? this.matR : this.matL, u = e / B, F = this.fr;
    let c = 0; while (c < COLS - 1 && (F[c] + F[c + 1]) / 2 < u) c++;
    const m = M[(f > .5 ? this.w(i + 1) : i) * COLS + c];
    return m === 1 ? TARMAC : m === 2 ? GRAVEL : GRASS;
  }
  // hauteur du sol sous un point voisin de la voiture c, voie des stands comprise
  under(c, o, x, z) {
    const p = this.pit; if (p && c.pu !== undefined && (c.onPit || c.inPit)) { o.pu = c.pu; p.locate(o, x, z); if (p.within(o, c.inPit ? 9 : .1)) return p.height(o.pu, o.pe); }
    o.i = c.i; o.f = c.f; this.locate(o, x, z); return this.height(o.i, o.f, o.d);
  }
  // vitesse atteignable le long d'un decalage lateral avec exactement la voiture du joueur
  // vitesse permise sur un bout de chemin parallele a une ligne de courbure K0 : decalages o[k] tous les h points a partir de i0
  pathSpeed(i0, h, K0, o, n, use, out) {
    const m = CAR.m, mu = CAR.mu * use * .955, st = h * this.ds, s2 = st * st;
    for (let k = n - 1; k >= 0; k--) {
      const i = this.w(i0 + k * h), k0 = K0[i], e = Math.max(1, Math.min(k, n - 2)), q = k0 / Math.max(.5, 1 - k0 * o[k]) + (o[e + 1] - 2 * o[e] + o[e - 1]) / s2, a = Math.abs(q), cb = Math.max(0, this.cam[i] * Math.sign(q)), den = a - mu * (CAR.kl / m + this.vcurv[i]); let v = den > 1e-5 ? Math.min(CAR.vcap, Math.sqrt((mu + cb) * G / den)) : CAR.vcap;
      if (k < n - 1) { const V = out[k + 1], c = CAR.mu * use * Math.max(3, G + V * V * (CAR.kl / m + this.vcurv[i])), ay = Math.min(c, Math.max(0, V * V * a - G * cb)), ax = Math.sqrt(1 - (ay / c) ** 2) * c * .86 + CAR.kd * V * V / m + G * this.slope[i]; v = Math.min(v, Math.sqrt(V * V + 2 * Math.max(.5, ax) * st)); }
      out[k] = v;
    }
  }
  profile(off, use = 1) {
    const N = this.n, K = this.curvature(off), v = new Float32Array(N), ds = new Float32Array(N), w = this.w, m = CAR.m;
    for (let i = 0; i < N; i++) {
      const j = w(i + 1); ds[i] = Math.hypot(this.x[j] + this.nx[j] * off[j] - this.x[i] - this.nx[i] * off[i], this.z[j] + this.nz[j] * off[j] - this.z[i] - this.nz[i] * off[i]);
      const k = Math.abs(K[i]), mu = CAR.mu * use * .955, cb = Math.max(0, this.cam[i] * Math.sign(K[i])), den = k - mu * (CAR.kl / m + this.vcurv[i]);
      v[i] = den > 1e-5 ? Math.min(CAR.vcap, Math.sqrt((mu + cb) * G / den)) : CAR.vcap;
    }
    const cap = (V, i) => CAR.mu * use * Math.max(3, G + V * V * (CAR.kl / m + this.vcurv[i]));
    for (let p = 0; p < 2; p++) for (let q = N - 1; q >= 0; q--) {
      const j = w(q + 1), V = v[j], c = cap(V, j), ay = Math.max(0, V * V * Math.abs(K[j]) - G * Math.max(0, this.cam[j] * Math.sign(K[j]))), ax = Math.sqrt(Math.max(0, 1 - (ay / c) ** 2)) * c * .86 + CAR.kd * V * V / m + G * this.slope[j];
      v[q] = Math.min(v[q], Math.sqrt(V * V + 2 * Math.max(.5, ax) * ds[q]));
    }
    const lim = v.slice();
    for (let p = 0; p < 2; p++) for (let q = 0; q < N; q++) {
      const j = w(q + 1), V = Math.max(8, v[q]), c = cap(V, q), ay = Math.max(0, V * V * Math.abs(K[q]) - G * Math.max(0, this.cam[q] * Math.sign(K[q]))), tr = Math.sqrt(Math.max(0, 1 - (ay / c) ** 2)) * c * .56;
      const ax = Math.min(tr, CAR.power * CAR.pEff / V / m) - (CAR.kd * V * V + CAR.roll) / m - G * this.slope[q];
      v[j] = Math.min(v[j], Math.sqrt(Math.max(36, V * V + 2 * ax * ds[q])));
    }
    let T = 0; for (let i = 0; i < N; i++) T += ds[i] / ((v[i] + v[w(i + 1)]) / 2);
    return { v, lim, K, time: T };
  }
}

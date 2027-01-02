// Ancien anneau de vitesse de Monza : virages de beton releves, mur exterieur a contreforts, pont au-dessus de la piste.
import * as T from '../vendor/three.module.js';
const W = 10, RISE = 5.1, PRO = [0, .22, .42, .6, .76, .89, 1];
export function oldOval(w, Geo) {
  const t = w.trk, o = t.data.oval; if (!o) return;
  const n = o.x.length, S = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = o.x[b] - o.x[a], dz = -(o.y[b] - o.y[a]), l = Math.hypot(dx, dz), x = o.x[i], z = -o.y[i], rx = -dz / l, rz = dx / l; // droite du sens de marche = interieur
    let m = 1e9, k = 0; for (let j = 0; j < t.n; j++) { const e = (t.x[j] - x) ** 2 + (t.z[j] - z) ** 2; if (e < m) { m = e; k = j; } }
    const over = e => { const X = x - rx * e, Z = z - rz * e; for (let q = -14; q < 15; q++) { const j = t.w(k + q), ex = X - t.x[j], ez = Z - t.z[j]; if (Math.abs(ex * t.tx[j] + ez * t.tz[j]) > 3) continue; const d = ex * t.nx[j] + ez * t.nz[j]; if (d < t.wr[j] + t.br[j] + 1.1 && d > -t.wl[j] - t.bl[j] - 1.1) return true; } return false; };
    const P = PRO.map(u => { const e = (u - .5) * W; return [x - rx * e, o.z[i] + o.b[i] * RISE * (.34 * u + .66 * u * u), z - rz * e]; });
    S.push({ P, rx, rz, d: Math.sqrt(m), br: m < 3600 && (over(-5) || over(0) || over(5)), g: p => Math.min(w.ground(p[0], p[2]) - .6, p[1] - .7) });
  }
  const mat = w.stdMat({ map: w.tx.concrete, vertexColors: true, roughness: .93, side: T.DoubleSide, envMapIntensity: .5 }), N = PRO.length - 1;
  for (let c = 0; c < n - 1; c += 58) {
    const G = new Geo();
    for (let i = c; i < Math.min(n - 1, c + 58); i++) {
      const A = S[i], B = S[i + 1], f = .82 + .14 * Math.sin(i * 12.9898) * Math.cos(i * 4.1), br = A.br || B.br;
      for (let k = 0; k < N; k++) { const v = f * (k === 0 ? .62 : k === 1 ? .84 : .94 - .05 * ((i * 7 + k * 3) % 4)), C = [v * .84, v * .83, v * .77]; G.quad(A.P[k], B.P[k], B.P[k + 1], A.P[k + 1], [i * .75, k * .3, (i + 1) * .75, k * .3, (i + 1) * .75, k * .3 + .3, i * .75, k * .3 + .3], C); }
      const dn = (p, h) => [p[0], h, p[2]], E = [A.P[0], B.P[0]], F = [A.P[N], B.P[N]], gr = [.58, .57, .53], top = .85;
      const lo = (s, p) => br ? p[1] - .95 : s.g(p), uv = (h, q) => [i * .75, 0, (i + 1) * .75, 0, (i + 1) * .75, q / 4, i * .75, h / 4];
      for (const [p, q] of [E, F]) { const a = lo(A, p), b = lo(B, q); G.quad(dn(p, a), dn(q, b), q, p, uv(p[1] - a, q[1] - b), gr); }
      if (br) { G.quad(dn(E[0], E[0][1] - .95), dn(E[1], E[1][1] - .95), dn(F[1], F[1][1] - .95), dn(F[0], F[0][1] - .95), undefined, [.36, .36, .34]); }
      const rail = [.60, .62, .64]; // glissiere au sommet et au pied du pont
      if (o.b[i] > .15 || br) { const add = (p, y) => [p[0], p[1] + y, p[2]]; G.quad(add(F[0], .35), add(F[1], .35), add(F[1], top), add(F[0], top), undefined, rail); G.box(F[0][0], F[0][1] - .1, F[0][2], .12, .95, .12, 0, [.42, .43, .44]); }
      if (br) G.quad([E[0][0], E[0][1], E[0][2]], [E[1][0], E[1][1], E[1][2]], [E[1][0], E[1][1] + .9, E[1][2]], [E[0][0], E[0][1] + .9, E[0][2]], undefined, [.72, .71, .67]);
      else if (i % 2 === 0 && A.d < 420 && F[0][1] - A.g(F[0]) > 2.2) { const g = A.g(F[0]), yaw = Math.atan2(A.rz, A.rx); G.box(F[0][0] - A.rx * .45, g, F[0][2] - A.rz * .45, .9, F[0][1] - g - .25, .55, yaw, [.52, .51, .47]); }
    }
    // culees du pont : mur plein a chaque bout du tablier
    for (let i = c; i < Math.min(n - 1, c + 58); i++) if (S[i].br !== S[i + 1].br) { const s = S[i].br ? S[i + 1] : S[i], a = s.P[0], b = s.P[N], g = Math.min(s.g(a), s.g(b)) - 3; G.quad([a[0], g, a[2]], [b[0], g, b[2]], [b[0], b[1] - .05, b[2]], [a[0], a[1] - .05, a[2]], [0, 0, 2.5, 0, 2.5, 2, 0, 2], [.55, .54, .5]); }
    const M = new T.Mesh(G.build(), mat); M.receiveShadow = M.castShadow = true; w.scene.add(M);
  }
}

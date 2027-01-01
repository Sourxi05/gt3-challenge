// V12 atmospherique : 12 explosions tous les deux tours, deux bancs de six cylindres et leurs echappements.
// Chaque regime de reference est calcule une fois puis lu en boucle ; le melange suit le compte-tours.
export const RPMS = [1700, 2900, 4400, 6100, 7900];
// cyl = 8 : V8 turbo des hypercars, plus rauque et plus grave, les deux echappements nettement separes
export function v12(sr, rpm, load, cyl = 12) {
  const V8 = cyl === 8;
  const cyc = sr * 120 / rpm, n = Math.max(6, Math.round(sr * 1.1 / cyc)), N = Math.round(cyc * n), A = new Float32Array(N), B = new Float32Array(N); let sd = rpm * 7 + (load ? 1 : 2); const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647 - .5; };
  const amp = Array.from({ length: cyl }, () => 1 + R() * .34), tau = sr * ((load ? .00034 : .00052) * (V8 ? 1.45 : 1)) * Math.sqrt(4400 / rpm), M = Math.ceil(tau * 9);
  for (let c = 0; c < n; c++) for (let k = 0; k < cyl; k++) { const t0 = (c + (k + R() * (load ? .11 : .16)) / cyl) * cyc, a = amp[k] * (1 + R() * (load ? .34 : .85)), P = k & 1 ? B : A, i0 = Math.ceil(t0); for (let i = 0; i < M; i++) { const u = (i0 + i - t0) / tau; P[(i0 + i + N) % N] += a * u * Math.exp(1 - u) * (1 - .32 * u) * (1 + R() * (load ? 1.5 : .8)); } }
  // collecteurs et lignes : echo inverse amorti, un peu different sur chaque banc
  const pipe = (x, d, fb) => { const D = Math.round(sr * d), y = new Float32Array(N), z = new Float32Array(D); let p = 0, l = 0; for (let q = 0; q < 2; q++) for (let i = 0; i < N; i++) { l += (z[p] - l) * .55; const v = x[i] - fb * l; z[p] = v; p = (p + 1) % D; y[i] = v; } return y; };
  const a = pipe(A, .0031, .50), b = pipe(B, .0036, .46), o = new Float32Array(N), sh = Math.round(sr * .0007);
  for (let i = 0; i < N; i++) o[i] = a[i] + .80 * b[(i - sh + N) % N];
  { let f = 0, g = 0; const W = Math.round(cyc / cyl), E = Math.sqrt(o.reduce((q, v) => q + v * v, 0) / N) * (load ? 1.0 : .55); for (let i = 0; i < N; i++) { f += (Math.abs(A[i] + B[i]) - f) * 4 / W; g = f; const h = R() * 2; o[i] += h * E * Math.min(1.6, .35 + g * .9); } } // souffle d'echappement et d'admission, module par les explosions
  // resonances : corps grave, chant vers 1,1 kHz, brillance ; filtre deux fois pour rester en boucle parfaite
  const bq = (x, f, Q, g) => { const w = 2 * Math.PI * f / sr, al = Math.sin(w) / 2 / Q, c = Math.cos(w), a0 = 1 + al; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const y = new Float32Array(N); for (let q = 0; q < 2; q++) for (let i = 0; i < N; i++) { const v = (al * (x[i] - x2) + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v * g; } return y; };
  const r1 = bq(o, V8 ? 155 : 210, .8, V8 ? 1.5 : 1.1), r2 = bq(o, V8 ? 760 : 1120, 1.5, load ? V8 ? 1.15 : 1.35 : .5), r3 = bq(o, 2700, 1.2, load ? V8 ? .6 : .85 : .18); let m = 0, dc = 0; for (let i = 0; i < N; i++) { o[i] = o[i] * .38 + r1[i] + r2[i] + r3[i]; dc += o[i]; } dc /= N;
  let e = 0; for (let i = 0; i < N; i++) { o[i] -= dc; e += o[i] * o[i]; } e = Math.sqrt(e / N); const dr = load ? 1.15 : .75; let e2 = 0; for (let i = 0; i < N; i++) { o[i] = Math.tanh(o[i] / e * dr * .75); e2 += o[i] * o[i]; } e2 = Math.sqrt(e2 / N); for (let i = 0; i < N; i++) { o[i] *= .32 / e2; m = Math.max(m, Math.abs(o[i])); }
  return { d: o, rpm: 120 * sr * n / N, peak: m };
}

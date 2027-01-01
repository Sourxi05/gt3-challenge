// Ecran du tableau de bord. Rien n'est redessine ni renvoye en image a la carte graphique pendant la course : le fond est peint
// une fois, les caracteres sont ranges une fois dans une planche, puis seuls de petits rectangles changent de place et de couleur.
import * as T from '../vendor/three.module.js';
import { canvas, tex } from './textures.js';
import { CAR } from './physics.js';
const W = 768, H = 384, N = 420, cl = (x, a, b) => Math.min(b, Math.max(a, x)), FONT = (s, w) => `${w} ${s}px "Saira Condensed","Arial Narrow",Arial`;
const SETS = [[176, 700, '0123456789R'], [88, 700, '0123456789:.,-+−%/ABCDEFGHIJKLMNOPQRSTUVWXYZÉÈÀ '], [40, 600, '0123456789:.,-+−%/ABCDEFGHIJKLMNOPQRSTUVWXYZÉÈÀ ']];
const fmt = t => t > 0 ? `${t / 60 | 0}:${(t % 60).toFixed(3).padStart(6, '0')}` : '-:--.---';
function atlas() {
  const c = canvas(1024, 1024), x = c.getContext('2d'), G = []; x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.fillRect(1000, 1000, 24, 24); let X = 6, Y = 6;
  SETS.forEach(([s, w, L], k) => { x.font = FONT(s, w); const h = Math.ceil(s * 1.16); if (k) { X = 6; Y += Math.ceil(SETS[k - 1][0] * 1.16) + 8; } G[k] = {}; for (const ch of L) { const a = x.measureText(ch).width, b = Math.ceil(a) + 4; if (X + b > 990) { X = 6; Y += h + 6; } x.fillText(ch, X + 2, Y + s * .94); G[k][ch] = [X / 1024, 1 - Y / 1024, (X + b) / 1024, 1 - (Y + h) / 1024, a / s, b / s, h / s]; X += b + 8; } });
  if (Y + 60 > 1000) console.warn('planche de caracteres trop haute', Y); return [c, G];
}
function base() {
  const c = canvas(W, H), x = c.getContext('2d'), tx = (t, a, b, s, col, al = 'left') => { x.font = FONT(s, 600); x.fillStyle = col; x.textAlign = al; x.fillText(t, a, b); }, box = (a, b, w, h, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect ? x.roundRect(a, b, w, h, r) : x.rect(a, b, w, h); x.fill(); };
  x.fillStyle = '#04060a'; x.fillRect(0, 0, W, H); for (let k = 0; k < 60; k++) { x.fillStyle = '#1a2028'; x.fillRect(16 + k * 12.3, 14, 9.5, 34 - 10 * (1 - k / 60)); } for (let k = 1; k <= 8; k++) tx(k, 16 + k / 8.5 * 738, 68, 18, k > 6 ? '#ff6a55' : '#8f9aa5', 'center');
  box(298, 82, 172, 210, 13, '#38424d'); box(300, 84, 168, 206, 12, '#0d1218'); tx('km/h', 284, 214, 28, '#8f9aa5', 'right'); box(24, 96, 16, 112, 2, '#1a2028'); box(48, 96, 16, 112, 2, '#1a2028'); ['TOUR', 'DERN.', 'MEIL.', 'ÉCART'].forEach((t, k) => tx(t, 486, 118 + k * 52, 24, '#8f9aa5')); for (const [a, w] of [[16, 118], [142, 150], [484, 130], [622, 130]]) box(a, 304, w, 68, 8, '#10161d'); tx(CAR.cls === 'hyper' ? 'ÉNERGIE' : 'CARBURANT', 549, 325, 18, '#8f9aa5', 'center'); tx('AIDE', 687, 325, 18, '#8f9aa5', 'center'); box(374, 308, 20, 60, 3, '#26303a'); return c;
}
export class Dash {
  constructor(w, h) {
    const [c, G] = atlas(); this.G = G; this.a = tex(c, { rep: false, aniso: 4 }); this.b = tex(base(), { rep: false, aniso: 4 }); this.cols = {}; this.k = w / W; this.last = -1e9;
    const g = this.g = new T.BufferGeometry(), at = (n, s) => { const a = new T.BufferAttribute(new Float32Array(N * 4 * s), s); a.usage = T.DynamicDrawUsage; g.setAttribute(n, a); return a.array; }; this.P = at('position', 3); this.U = at('uv', 2); this.C = at('color', 3); const I = new Uint16Array(N * 6); for (let i = 0; i < N; i++) I.set([0, 2, 1, 1, 2, 3].map(q => q + i * 4), i * 6); g.setIndex(new T.BufferAttribute(I, 1)); g.setDrawRange(0, 0); this.w = w; this.h = h;
    this.m = new T.MeshBasicMaterial({ map: this.a, vertexColors: true, transparent: true, depthWrite: false, fog: false }); this.o = new T.Mesh(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 3; this.o.userData.dyn = true;
  }
  col(h) { return this.cols[h] ||= (c => [c.r, c.g, c.b])(new T.Color(h)); }
  quad(x0, y0, x1, y1, u0, v0, u1, v1, c) { const n = this.n; if (n >= N) return; this.n++; const P = this.P, U = this.U, C = this.C, k = this.k, X0 = x0 * k - this.w / 2, X1 = x1 * k - this.w / 2, Y0 = this.h / 2 - y0 * k, Y1 = this.h / 2 - y1 * k; let p = n * 12, u = n * 8; P[p] = P[p + 6] = X0; P[p + 3] = P[p + 9] = X1; P[p + 1] = P[p + 4] = Y0; P[p + 7] = P[p + 10] = Y1; U[u] = U[u + 4] = u0; U[u + 2] = U[u + 6] = u1; U[u + 1] = U[u + 3] = v0; U[u + 5] = U[u + 7] = v1; for (let i = 0; i < 4; i++) { C[p + i * 3] = c[0]; C[p + i * 3 + 1] = c[1]; C[p + i * 3 + 2] = c[2]; } }
  rect(x, y, w, h, c) { this.quad(x, y, x + w, y + h, .988, .012, .988, .012, this.col(c)); }
  text(t, x, y, s, c, al = 0) { t = String(t); const G = this.G[s > 150 ? 0 : s > 28 ? 1 : 2]; let w = 0; for (const ch of t) w += G[ch]?.[4] || 0; x -= w * s * al; c = this.col(c); for (const ch of t) { const g = G[ch]; if (!g) continue; if (ch !== ' ') this.quad(x - 2 / 88 * s, y - .94 * s, x + (g[5] - 2 / 88) * s, y + (g[6] - .94) * s, g[0], g[1], g[2], g[3], c); x += g[4] * s; } }
  draw(c, i, now) {
    if (now - this.last < 45) return; this.last = now; this.n = 0; const r = cl(c.rpm / (CAR.rpmMax + 200), 0, 1), hot = c.rpm > CAR.rpmMax * .934;
    for (let k = 0; k < 60; k++) { const u = k / 60; if (u < r) this.rect(16 + k * 12.3, 14, 9.5, 34 - 10 * (1 - u), u > .90 ? '#ff2a1c' : u > .78 ? '#ffb400' : '#e9edf0'); }
    if (hot) this.rect(302, 86, 164, 202, '#d3170f'); this.text(c.gear < 0 ? 'R' : c.gear, 384, 262, 210, '#ffffff', .5); this.text(Math.abs(c.vx * 3.6) | 0, 284, 184, 128, '#ffffff', 1); for (const [a, v, l] of [[24, c.thr, '#22c55e'], [48, c.brk, '#ef2b1f']]) { const h = 112 * cl(v || 0, 0, 1); if (h > .5) this.rect(a, 208 - h, 16, h, l); }
    const g = i.gap; this.text(fmt(c.lap < 0 ? 0 : c.lapT), 754, 122, 52, c.valid === false ? '#ff6a55' : '#ffd23c', 1); this.text(fmt(c.last), 754, 174, 44, '#ffffff', 1); this.text(fmt(c.best), 754, 226, 44, '#c58bff', 1); this.text(g === null ? '--.--' : (g > 0 ? '+' : '−') + Math.abs(g).toFixed(2), 754, 278, 48, g === null ? '#5b6570' : g > 0 ? '#ff6a55' : '#35d873', 1);
    this.text(i.pos ? 'POSITION' : 'SÉANCE', 75, 325, 18, '#8f9aa5', .5); this.text(i.pos || 'ESSAI', 75, 364, 42, '#ffffff', .5); this.text(i.lapN[0], 217, 325, 18, '#8f9aa5', .5); this.text(i.lapN[1], 217, 364, 42, '#ffffff', .5); this.text(i.fuel, 549, 364, 42, i.low ? '#ff6a55' : '#ffffff', .5); this.text(i.aid, 687, 364, 42, '#5cc8ff', .5);
    const d = c.dmg; for (const [w, a, b] of [[0, 346, 304], [1, 402, 304], [2, 346, 341], [3, 402, 341]]) { const t = d?.tyre?.[w]; this.rect(a, b, 20, 31, t > 1 ? '#5b1010' : t === 1 ? '#ff2a1c' : '#2fbf5f'); }
    const q = i.warn; if (q) { this.rect(0, 74, 768, 6, q[1]); this.rect(0, 294, 768, 5, q[1]); this.rect(16, 222, 270, 62, q[1]); this.text(q[0], 151, 264, 34, q[2] || '#ffffff', .5); }
    this.g.setDrawRange(0, this.n * 6); for (const k of ['position', 'uv', 'color']) { const a = this.g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4 * a.itemSize); a.needsUpdate = true; }
  }
  dispose() { this.a.dispose(); this.b.dispose(); this.g.dispose(); this.m.dispose(); }
}

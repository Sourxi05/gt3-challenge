// Textures generees au chargement : aucun fichier image a telecharger.
import * as T from '../vendor/three.module.js';
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let seed = 1; export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export function tex(c, { srgb = true, rep = true, aniso = 8 } = {}) {
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = aniso; return t;
}
// bruit de valeur raccordable
function noise(n, cells, oct) {
  const out = new Float32Array(n * n); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++, cells *= 2, amp *= .55) {
    if (cells > n) break; tot += amp; const g = Float32Array.from({ length: cells * cells }, rnd);
    for (let y = 0; y < n; y++) {
      const v = y / n * cells, j = v | 0, b = v - j, sb = b * b * (3 - 2 * b), j1 = (j + 1) % cells;
      for (let x = 0; x < n; x++) { const u = x / n * cells, i = u | 0, a = u - i, sa = a * a * (3 - 2 * a), i1 = (i + 1) % cells; out[y * n + x] += amp * ((g[j * cells + i] * (1 - sa) + g[j * cells + i1] * sa) * (1 - sb) + (g[j1 * cells + i] * (1 - sa) + g[j1 * cells + i1] * sa) * sb); }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
function paint(n, f) { const c = canvas(n, n), x = c.getContext('2d'), d = x.createImageData(n, n); for (let i = 0; i < n * n; i++) { const q = f(i); d.data[i * 4] = q[0]; d.data[i * 4 + 1] = q[1]; d.data[i * 4 + 2] = q[2]; d.data[i * 4 + 3] = q[3] ?? 255; } x.putImageData(d, 0, 0); return c; }
function normalFrom(H, n, k) { return paint(n, i => { const x = i % n, y = i / n | 0, dx = H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n], dy = H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]; const l = Math.hypot(dx * k, dy * k, 1); return [128 - dx * k / l * 127, 128 + dy * k / l * 127, 127 + 128 / l]; }); }

export function makeTextures() {
  const n = 512, R = {};
  { // bitume : granulats clairs et sombres
    const a = noise(n, 6, 3), b = noise(n, 170, 2), H = new Float32Array(n * n); for (let i = 0; i < n * n; i++) H[i] = b[i] * .7 + rnd() * .5;
    R.asphalt = tex(paint(n, i => { const v = 108 + (a[i] - .5) * 34 + (H[i] - .6) * 72 + (rnd() > .985 ? 34 : 0); return [v, v, v * 1.01]; })); R.asphaltN = tex(normalFrom(H, n, 1.1), { srgb: false });
  }
  { // herbe : brins
    const a = noise(n, 8, 4), c = paint(n, i => { const v = .55 + a[i] * .9; return [118 * v, 128 * v, 74 * v]; }), x = c.getContext('2d');
    for (let i = 0; i < 15000; i++) { const px = rnd() * n, py = rnd() * n, l = 4 + rnd() * 8, v = .5 + rnd() * .95, w = (rnd() - .5) * 5; x.strokeStyle = `rgba(${120 * v | 0},${130 * v | 0},${68 * v | 0},.32)`; x.lineWidth = 1 + rnd() * .8; for (const ox of [0, -n]) { x.beginPath(); x.moveTo(px + ox, py); x.lineTo(px + ox + w, py - l); x.stroke(); } }
    R.grass = tex(c);
  }
  { // gravier
    const c = canvas(n, n), x = c.getContext('2d'); x.fillStyle = '#8d8069'; x.fillRect(0, 0, n, n);
    for (let i = 0; i < 9000; i++) { const px = rnd() * n, py = rnd() * n, r = 1.4 + rnd() * 3.2, v = .72 + rnd() * .5; for (const ox of [0, n, -n]) { if (ox && px > r + 3 && px < n - r - 3) continue; x.fillStyle = 'rgba(50,42,30,.5)'; x.beginPath(); x.ellipse(px + ox + .8, py + 1, r, r * .75, rnd() * 3, 0, 7); x.fill(); x.fillStyle = `rgb(${176 * v | 0},${161 * v | 0},${132 * v | 0})`; x.beginPath(); x.ellipse(px + ox, py, r, r * .75, rnd() * 3, 0, 7); x.fill(); } }
    R.gravel = tex(c);
  }
  R.noise = tex(paint(256, (() => { const a = noise(256, 4, 5), b = noise(256, 16, 3); return i => [a[i] * 255, b[i] * 255, rnd() * 255]; })()), { srgb: false });
  { // vibreurs bleu, blanc, rouge (Paul Ricard)
    const c = canvas(64, 384), x = c.getContext('2d'); ['#16357e', '#d9d6d0', '#a81d18'].forEach((k, i) => { x.fillStyle = k; x.fillRect(0, i * 128, 64, 128); });
    for (let i = 0; i < 1300; i++) { x.fillStyle = `rgba(20,20,22,${rnd() * .16})`; x.fillRect(rnd() * 64, rnd() * 384, 2 + rnd() * 5, 6 + rnd() * 30); } R.kerb3 = tex(c); R.kerb3.repeat.set(1, 2 / 3);
  }
  { // vibreurs rouge et blanc
    const c = canvas(64, 256), x = c.getContext('2d'); for (let i = 0; i < 2; i++) { x.fillStyle = i ? '#d9d6d0' : '#a81d18'; x.fillRect(0, i * 128, 64, 128); }
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(20,20,22,${rnd() * .16})`; x.fillRect(rnd() * 64, rnd() * 256, 2 + rnd() * 5, 6 + rnd() * 30); } R.kerb = tex(c);
  }
  { // glissiere a trois lisses
    const c = canvas(256, 128), x = c.getContext('2d'); x.clearRect(0, 0, 256, 128); x.fillStyle = '#3b3d3e'; x.fillRect(0, 0, 256, 128);
    for (const px of [18, 146]) { x.fillStyle = '#6a6c6c'; x.fillRect(px, 0, 14, 128); }
    for (let k = 0; k < 3; k++) { const y = 4 + k * 42, g = x.createLinearGradient(0, y, 0, y + 34); [[0, '#8b9091'], [.18, '#d3d7d7'], [.38, '#757b7c'], [.5, '#5c6163'], [.62, '#c4c9ca'], [.85, '#8d9394'], [1, '#4d5152']].forEach(q => g.addColorStop(...q)); x.fillStyle = g; x.fillRect(0, y, 256, 34); x.fillStyle = '#55595a'; for (const px of [22, 28, 150, 156]) x.fillRect(px, y + 14, 3, 3); }
    for (let i = 0; i < 150; i++) { x.fillStyle = `rgba(60,48,34,${rnd() * .14})`; x.fillRect(rnd() * 256, rnd() * 128, rnd() * 20, 2 + rnd() * 12); } R.armco = tex(c);
  }
  { // muret beton
    const a = noise(256, 6, 4), c = paint(256, i => { const y = i / 256 | 0, x = i % 256, v = 168 + (a[i] - .5) * 60 - (y > 215 ? 45 * ((y - 215) / 41) : 0); const j = x < 3 ? .55 : 1; return [v * j, v * j * .985, v * j * .95]; }); R.concrete = tex(c);
  }
  { // mur de pneus avec bande de protection
    const c = canvas(256, 128), x = c.getContext('2d'); x.fillStyle = '#0c0c0d'; x.fillRect(0, 0, 256, 128);
    for (let r = 0; r < 5; r++) for (let k = 0; k < 8; k++) { const px = k * 32 + (r % 2 ? 0 : 0), y = r * 26, g = x.createLinearGradient(px, 0, px + 32, 0); g.addColorStop(0, '#0a0a0b'); g.addColorStop(.5, '#3c3c3e'); g.addColorStop(1, '#0a0a0b'); x.fillStyle = g; x.fillRect(px + 1, y + 1, 30, 23); x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(px + 1, y + 11, 30, 2); }
    x.fillStyle = '#e2e2de'; x.fillRect(0, 18, 256, 52); x.fillStyle = '#b3211b'; x.fillRect(0, 18, 128, 52); x.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 0; k < 8; k++) x.fillRect(k * 32, 18, 2, 52); R.tyres = tex(c);
  }
  { // grillage
    const c = canvas(256, 256), x = c.getContext('2d'); x.clearRect(0, 0, 256, 256); x.strokeStyle = 'rgba(190,196,198,.75)'; x.lineWidth = 1.6; for (let i = -256; i < 512; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 256, 256); x.moveTo(i + 256, 0); x.lineTo(i, 256); x.stroke(); }
    x.fillStyle = 'rgba(150,156,158,1)'; x.fillRect(0, 0, 7, 256); for (const y of [0, 84, 168, 250]) x.fillRect(0, y, 256, 3); R.fence = tex(c);
  }
  { // public
    const c = canvas(512, 512), x = c.getContext('2d'); x.fillStyle = '#5f6469'; x.fillRect(0, 0, 512, 512); const cols = ['#c8322b', '#e8e6e1', '#23364f', '#d9a521', '#3a6ea8', '#1c1d20', '#8d2430', '#4e7d4f', '#e07b2a', '#9aa3ab'], skin = ['#e0b596', '#c98f6b', '#8a5a3e', '#f0cbae'];
    for (let r = 0; r < 16; r++) { const y = r * 32; x.fillStyle = '#43474b'; x.fillRect(0, y + 25, 512, 7); x.fillStyle = '#7e858b'; x.fillRect(0, y + 23, 512, 2); for (let k = 0; k < 32; k++) { const px = k * 16 + 1; x.fillStyle = r % 8 < 4 ? '#2b5c93' : '#a7adb2'; x.fillRect(px + 1, y + 13, 12, 11); if (rnd() < .74) { x.fillStyle = cols[rnd() * cols.length | 0]; x.fillRect(px + 1 + rnd() * 2, y + 9, 11, 15); x.fillStyle = skin[rnd() * 4 | 0]; x.beginPath(); x.arc(px + 7, y + 6, 4, 0, 7); x.fill(); x.fillStyle = rnd() < .4 ? cols[rnd() * cols.length | 0] : '#3a2a20'; x.fillRect(px + 3, y + 1, 8, 3.5); } } }
    R.crowd = tex(c);
  }
  { // facades : un etage par module
    const c = canvas(256, 128), x = c.getContext('2d'); x.fillStyle = '#c9c7c1'; x.fillRect(0, 0, 256, 128); const g = x.createLinearGradient(0, 24, 0, 98); g.addColorStop(0, '#5d7280'); g.addColorStop(.5, '#2c3a44'); g.addColorStop(1, '#1a232a'); x.fillStyle = g; x.fillRect(4, 24, 248, 74); x.fillStyle = '#e4e2dc'; for (let i = 0; i < 5; i++) x.fillRect(i * 64 - 2, 24, 4, 74); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(0, 98, 256, 4); x.fillRect(0, 122, 256, 6); R.glassWall = tex(c);
    const d = canvas(256, 128), y = d.getContext('2d'); y.fillStyle = '#cfcac0'; y.fillRect(0, 0, 256, 128); for (let i = 0; i < 260; i++) { y.fillStyle = `rgba(70,60,45,${rnd() * .07})`; y.fillRect(rnd() * 256, rnd() * 128, rnd() * 40, rnd() * 20); } for (const px of [40, 168]) { y.fillStyle = '#f1efea'; y.fillRect(px - 4, 30, 56, 62); y.fillStyle = '#28323a'; y.fillRect(px, 34, 48, 54); y.fillStyle = '#e9e7e1'; y.fillRect(px + 22, 34, 4, 54); } R.wall = tex(d);
  }
  R.conifer = tex(tree(true), { rep: false, aniso: 4 }); R.leafy = tex(tree(false), { rep: false, aniso: 4 }); R.ads = tex(ads(), { rep: false });
  { const c = canvas(128, 128), x = c.getContext('2d'), d = x.createImageData(128, 128), a = noise(128, 4, 5); for (let i = 0; i < 16384; i++) { const u = (i % 128 - 63.5) / 63.5, v = ((i / 128 | 0) - 63.5) / 63.5, h = Math.hypot(u, v), q = Math.max(0, 1 - h * (1.02 + (a[i] - .5) * .9)) * Math.min(1, Math.max(0, (.96 - h) * 4)); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255; d.data[i * 4 + 3] = 255 * Math.min(1, q ** 1.25 * (.45 + a[i] * 1.5)); } x.putImageData(d, 0, 0); R.puff = tex(c, { rep: false }); }
  { const c = canvas(64, 128), x = c.getContext('2d'); x.filter = 'none'; const id = x.createImageData(64, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) { const u = Math.abs(i - 31.5) / 31.5, v = Math.abs(j - 63.5) / 63.5, e = Math.max(0, 1 - Math.max(0, u - .55) / .45) * Math.max(0, 1 - Math.max(0, v - .72) / .28); id.data[(j * 64 + i) * 4 + 3] = 215 * e * e * (3 - 2 * e); } x.putImageData(id, 0, 0); R.blob = tex(c, { rep: false }); }
  { const c = canvas(4, 4), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 4, 4); R.white = tex(c); }
  return R;
}
function tree(con) {
  const W = 512, H = con ? 1024 : 640, c = canvas(W, H), x = c.getContext('2d'), sh = (a, b, d, v) => `rgb(${a * v | 0},${b * v | 0},${d * v | 0})`;
  if (con) { // epicea : branches retombantes couvertes d'aiguilles, coeur sombre
    x.fillStyle = '#2e241b'; x.fillRect(249, 60, 14, 964);
    for (let y = 14; y < 975; y += 7) { const w = Math.min(228, 8 + (y / 975) ** .9 * 226) * (.70 + rnd() * .34); for (let k = 0; k < 7 + y / 60; k++) { const s = rnd() * 2 - 1, l = w * Math.abs(s), dy = 10 + Math.abs(s) * 34, sg = Math.sign(s), v0 = .40 + Math.abs(s) * .55 + rnd() * .25; x.strokeStyle = sh(44, 48, 30, v0 * .8); x.lineWidth = 2; x.beginPath(); x.moveTo(256, y - 8); x.quadraticCurveTo(256 + sg * l * .6, y, 256 + sg * l, y + dy); x.stroke();
      for (let q = .12; q < 1; q += 7 / Math.max(30, l)) { const px = 256 + sg * l * q, py = y - 8 + (dy + 8) * q * q * .7 + dy * .25 * q, v = v0 * (.75 + rnd() * .5); x.strokeStyle = sh(58, 74, 46, v); x.lineWidth = 1.3; for (let e = 0; e < 3; e++) { x.beginPath(); x.moveTo(px, py); x.lineTo(px + sg * (2 + rnd() * 8), py + 3 + rnd() * 11); x.stroke(); } } } }
  } else { // feuillu : masses de petites feuilles eclairees par le haut, trouees de ciel
    x.strokeStyle = '#3f3226'; x.lineCap = 'round'; x.lineWidth = 20; x.beginPath(); x.moveTo(256, 640); x.lineTo(258, 380); x.stroke(); for (let k = 0; k < 9; k++) { x.lineWidth = 5 + rnd() * 6; const s = k % 2 ? 1 : -1, y = 470 - k * 26; x.beginPath(); x.moveTo(257, y); x.quadraticCurveTo(257 + s * 60, y - 50, 257 + s * (90 + rnd() * 90), y - 110 - rnd() * 60); x.stroke(); }
    const bl = []; for (let i = 0; i < 74; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()); bl.push([256 + Math.cos(a) * r * 188, 268 + Math.sin(a) * r * 222, 26 + rnd() * 40]); } bl.sort((a, b) => b[1] - a[1]);
    for (const [bx, by, br] of bl) { const tone = .82 + rnd() * .36, wm = rnd() * .25; for (let k = 0; k < 620; k++) { const a = rnd() * 6.28, r = rnd() ** .62 * br * 1.12, px = bx + Math.cos(a) * r, py = by + Math.sin(a) * r * .8, v = (.36 + (1 - (py - by + br) / (2 * br)) * .62 + rnd() * .30) * tone; x.fillStyle = sh(80 + wm * 60, 92, 46, v); x.beginPath(); x.ellipse(px, py, 1.4 + rnd() * 2.6, 1.1 + rnd() * 1.5, rnd() * 3.1, 0, 7); x.fill(); } }
  }
  return c;
}
export const BRANDS = [['VOLTIS', '#0b3b8c', '#fff'], ['NORDIK TYRES', '#f2c200', '#111'], ['APEX OIL', '#c4161c', '#fff'], ['KRONEL', '#f4f4f2', '#0b2d5c'], ['RAPIDO', '#0f7a4a', '#fff'], ['TURBINE+', '#111418', '#ff6a13'], ['HELVION', '#e9e9e6', '#b3122a'], ['GT SERIES', '#15181c', '#f4f4f2']];
function ads() { const c = canvas(1024, 1024), x = c.getContext('2d'); BRANDS.forEach(([n, a, b], i) => { const y = i * 128; x.fillStyle = a; x.fillRect(0, y, 1024, 128); x.fillStyle = b; x.font = 'italic 900 92px "Arial Narrow",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 260, y + 68, 440); x.fillText(n, 772, y + 68, 440); }); return c; }

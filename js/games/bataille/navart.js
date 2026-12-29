// navart.js — Mode « Batailles navales » : tout le dessin (mer, îles, navires vus d'en haut et de profil, effets,
// cinématiques peintes). Rien que du canvas, aucune image à télécharger.

import { SHIPS, CIVS, TROOPS, szOf } from './navdata.js';
import { painterly } from './sprites.js';

export const TILT = 0.8;
// Les navires sont dessinés à leur taille de simulation (cotes historiques × szOf, navdata.js), un peu plus pour la lisibilité.
export const visOf = type => szOf(SHIPS[type].len) * 1.07;
const UP = 0.62;                  // une hauteur de 1 m se voit sur 0,62 m d'écran
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---------- Couleurs ----------
function hexRgb(h) { if (h[0] !== '#') { const m = h.match(/[\d.]+/g) || [0, 0, 0]; return [+m[0], +m[1], +m[2]]; } const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function shade(hex, f) { const [r, g, b] = hexRgb(hex); const k = f < 0 ? 1 + f : 1 - f, t = f < 0 ? 0 : 255 * f; return `rgb(${Math.round(r * k + t)},${Math.round(g * k + t)},${Math.round(b * k + t)})`; }
export function mix(a, b, t) { const A = hexRgb(a), Bc = hexRgb(b); return `rgb(${Math.round(A[0] + (Bc[0] - A[0]) * t)},${Math.round(A[1] + (Bc[1] - A[1]) * t)},${Math.round(A[2] + (Bc[2] - A[2]) * t)})`; }
const rgba = (hex, a) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${a})`; };
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
export const TEAM_COL = ['#4f8ff0', '#e0483a'];

// ---------- Mers et terres par ère ----------
export const SEAS = {
  nil:      { deep: [38, 86, 88], mid: [56, 112, 104], shoal: [128, 146, 104], sand: '#d4bc84', land: '#c2a66a', land2: '#9c8a4e', veg: '#56702e', rock: '#8a7a62', foam: '#eef2dc', glint: 'rgba(255,240,200,0.10)' },
  egee:     { deep: [14, 58, 104], mid: [26, 92, 140], shoal: [92, 158, 176], sand: '#e0cc9a', land: '#b8a47a', land2: '#8a7a58', veg: '#5e6e3c', rock: '#8a847a', foam: '#ffffff', glint: 'rgba(255,255,255,0.10)' },
  asie:     { deep: [26, 70, 80], mid: [44, 102, 98], shoal: [112, 152, 130], sand: '#c8b88e', land: '#8c7c58', land2: '#6a5c40', veg: '#3c5c30', rock: '#706c62', foam: '#eef4ee', glint: 'rgba(240,255,240,0.09)', cliff: '#9a3a26' },
  nord:     { deep: [24, 44, 60], mid: [40, 70, 86], shoal: [92, 120, 122], sand: '#a8a088', land: '#66665a', land2: '#4c4c44', veg: '#30483a', rock: '#5c5c5a', foam: '#e6eef2', glint: 'rgba(220,235,255,0.08)', snow: '#e6ecee' },
  // Fleuve Jaune : eaux chargées de lœss, d'où son nom ; berges de terre ocre.
  huanghe:  { deep: [116, 92, 52], mid: [146, 116, 66], shoal: [176, 148, 92], sand: '#d8bc84', land: '#c4a066', land2: '#9a7a48', veg: '#6a7a3a', rock: '#8a7a60', foam: '#f2e6c8', glint: 'rgba(255,240,200,0.10)' },
  caraibes: { deep: [10, 70, 120], mid: [22, 130, 168], shoal: [96, 210, 200], sand: '#eedcae', land: '#d8c898', land2: '#a89868', veg: '#3c7c3a', rock: '#8a8070', foam: '#ffffff', glint: 'rgba(255,255,255,0.12)' },
};

// =================================================================================================================
// CARTE : couches d'eau et de terre peintes une fois par bataille
// =================================================================================================================
export function paintMap(map) {
  const P = SEAS[map.sea] || SEAS.egee;
  const res = Math.min(1.3, 2600 / map.w, 1800 / map.h);
  const W = Math.ceil(map.w * res), H = Math.ceil(map.h * res * TILT);
  const water = document.createElement('canvas'); water.width = W; water.height = H;
  const land = document.createElement('canvas'); land.width = W; land.height = H + 40;
  const wg = water.getContext('2d'), lg = land.getContext('2d');
  const wi = wg.createImageData(W, H), li = lg.createImageData(W, H + 40);
  const R = rng(map.seed * 977 + 13);
  // bruit de valeur pour les textures
  const NZ = new Float32Array(64 * 64); for (let i = 0; i < NZ.length; i++) NZ[i] = R();
  const nz = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const a = NZ[(yi & 63) * 64 + (xi & 63)], b = NZ[(yi & 63) * 64 + ((xi + 1) & 63)], c = NZ[((yi + 1) & 63) * 64 + (xi & 63)], d = NZ[((yi + 1) & 63) * 64 + ((xi + 1) & 63)]; return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; };
  const fbm = (x, y) => nz(x, y) * 0.5 + nz(x * 2.1, y * 2.1) * 0.3 + nz(x * 4.3, y * 4.3) * 0.2;
  const gw = map.gw, gh = map.gh;
  const sample = (arr, x, y) => { // interpolation bilinéaire sur la grille (x, y en mètres)
    const fx = clamp(x / 10 - 0.5, 0, gw - 1.001), fy = clamp(y / 10 - 0.5, 0, gh - 1.001), xi = fx | 0, yi = fy | 0, xf = fx - xi, yf = fy - yi;
    const a = arr[yi * gw + xi], b = arr[yi * gw + xi + 1], c = arr[(yi + 1) * gw + xi], d = arr[(yi + 1) * gw + xi + 1];
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
  // champs adoucis : la grille de 10 m donnerait des côtes en escalier
  const blur = (src, passes) => { let A = Float32Array.from(src), T = new Float32Array(A.length);
    for (let p = 0; p < passes; p++) {
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x; T[i] = (A[i] * 2 + A[y * gw + Math.max(0, x - 1)] + A[y * gw + Math.min(gw - 1, x + 1)]) / 4; }
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x; A[i] = (T[i] * 2 + T[Math.max(0, y - 1) * gw + x] + T[Math.min(gh - 1, y + 1) * gw + x]) / 4; }
    } return A; };
  const coast = blur(map.land.map(v => (v > 0 ? 1 : 0)), 3);
  const hgtF = blur(map.land.map(v => Math.max(0, v)), 2);
  const depF = blur(map.depth, 3);
  const sand = hexRgb(P.sand), l1 = hexRgb(P.land), l2 = hexRgb(P.land2), veg = hexRgb(P.veg), rock = hexRgb(P.rock), cliff = P.cliff ? hexRgb(P.cliff) : rock, snow = P.snow ? hexRgb(P.snow) : null;
  const LO = 40;   // marge en haut du calque de terre (arbres et bâtiments qui dépassent)
  for (let py = 0; py < H; py++) {
    const y = py / (res * TILT);
    for (let px = 0; px < W; px++) {
      const x = px / res, o = (py * W + px) * 4;
      const n = fbm(x / 35, y / 35), n2 = fbm(x / 7 + 3, y / 7);
      const lv = sample(coast, x, y) - 0.5 + (fbm(x / 14, y / 14) - 0.5) * 0.22;   // > 0 : terre
      const dep = sample(depF, x, y) + (n - 0.5) * 0.35;
      // eau : du haut-fond sableux à l'eau profonde
      let c;
      if (dep < 1.7) { const t = clamp((dep - 0.9) / 0.8, 0, 1); c = mixA(P.shoal, P.mid, t * t); c = mixA(c, sand, clamp(1.15 - dep, 0, 1) * 0.35); }
      else { const t = clamp((dep - 1.7) / 1.2, 0, 1); c = mixA(P.mid, P.deep, t); }
      // reflets de fond : taches claires et sombres
      const k = 0.9 + n * 0.14 + (n2 - 0.5) * 0.05;
      // écume le long des côtes
      const foam = lv > -0.14 && lv <= 0 ? (1 - Math.abs(lv + 0.05) / 0.09) : 0;
      if (foam > 0) c = mixA(c, [245, 248, 244], clamp(foam, 0, 1) * 0.55);
      wi.data[o] = c[0] * k; wi.data[o + 1] = c[1] * k; wi.data[o + 2] = c[2] * k; wi.data[o + 3] = 255;
      if (lv > 0) {
        const hgt = sample(hgtF, x, y) * 1.6 + (n2 - 0.5) * 0.3;
        // relief éclairé depuis le nord-ouest
        const hx = sample(hgtF, x - 8, y - 8);
        const light = clamp(0.92 + (hgt / 1.6 - hx) * 1.4, 0.55, 1.3);
        let cc;
        const beach = clamp(1 - lv / 0.12, 0, 1);
        { const t = clamp((hgt - 0.3) / 2.4, 0, 1); const nn = fbm(x / 22 + 5, y / 22); cc = mixA(mixA(l1, veg, clamp(nn * 1.6 - 0.35, 0, 1)), l2, t * 0.6);
          if (hgt > 3) cc = mixA(cc, rock, clamp((hgt - 3) / 2, 0, 0.8)); if (snow && hgt > 4.2) cc = mixA(cc, snow, clamp((hgt - 4.2) / 1.6, 0, 0.6));
          if (map.cliffs && lv < 0.25) cc = mixA(cc, cliff, 0.6); }
        cc = mixA(cc, sand, map.cliffs ? beach * 0.3 : beach);
        const kk = light * (0.9 + n2 * 0.2);
        const a = clamp(lv / 0.03, 0, 1);
        const oo = ((py + LO) * W + px) * 4;
        li.data[oo] = cc[0] * kk; li.data[oo + 1] = cc[1] * kk; li.data[oo + 2] = cc[2] * kk; li.data[oo + 3] = 255 * a;
      }
    }
  }
  wg.putImageData(wi, 0, 0);
  lg.putImageData(li, 0, 0);
  // roseaux
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) if (map.reed[gy * gw + gx] && R() < 0.8) {
    const x = (gx + R()) * 10 * res, y = (gy + R()) * 10 * res * TILT + 40;
    reedTuft(lg, x, y, res * (4 + R() * 3), R);
  }
  // décor : arbres, temples, maisons selon l'ère
  decorate(lg, map, res, R, P);
  return { water, land, res, W, H };
}
function mixA(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function reedTuft(g, x, y, s, R) {
  g.strokeStyle = 'rgba(60,92,36,0.85)'; g.lineWidth = Math.max(1, s * 0.08);
  for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (R() - 0.5) * 1.1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.6, x + Math.cos(a) * s, y + Math.sin(a) * s * 1.2); g.stroke(); }
  g.fillStyle = 'rgba(150,140,80,0.9)'; g.beginPath(); g.arc(x + (R() - 0.5) * s * 0.4, y - s * 1.1, s * 0.12, 0, TAU); g.fill();
}
function decorate(g, map, res, R, P) {
  const sea = map.sea, gw = map.gw, gh = map.gh;
  const spots = [];
  for (let gy = 1; gy < gh - 1; gy++) for (let gx = 1; gx < gw - 1; gx++) { const v = map.land[gy * gw + gx]; if (v > 0.6) spots.push([gx, gy, v]); }
  // densité : environ un objet pour 6 cases de terre
  const n = Math.min(900, Math.floor(spots.length / 5));
  const items = [];
  for (let i = 0; i < n; i++) { const s = spots[Math.floor(R() * spots.length)]; items.push({ x: (s[0] + R()) * 10, y: (s[1] + R()) * 10, v: s[2] }); }
  // quelques bâtiments, près des côtes
  const builds = [];
  for (let i = 0; i < 6; i++) { const s = spots[Math.floor(R() * spots.length)]; if (s && s[2] > 0.8 && s[2] < 3) builds.push({ x: (s[0] + 0.5) * 10, y: (s[1] + 0.5) * 10 }); }
  items.sort((a, b) => a.y - b.y);
  for (const it of items) {
    const x = it.x * res, y = it.y * res * TILT + 40, s = res * (5 + R() * 4);
    if (sea === 'nil' || sea === 'caraibes') palm(g, x, y, s * 1.3, R);
    else if (sea === 'egee') (R() < 0.3 ? cypress : olive)(g, x, y, s, R);
    else if (sea === 'asie') (R() < 0.15 ? bamboo : pine)(g, x, y, s * 1.1, R);
    else pineDark(g, x, y, s * 1.2, R, P);
  }
  for (const b of builds) {
    const x = b.x * res, y = b.y * res * TILT + 40 - 4 * res, s = res * 14;
    if (sea === 'nil') temple(g, x, y, s, '#d8c290', '#b89a60');
    else if (sea === 'egee') temple(g, x, y, s, '#ece6d8', '#a8443a');
    else if (sea === 'asie') pagoda(g, x, y, s, R);
    else if (sea === 'nord') longhouse(g, x, y, s);
    else house(g, x, y, s, R);
  }
}
function treeShadow(g, x, y, s) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.ellipse(x + s * 0.4, y + s * 0.15, s * 0.7, s * 0.3, 0, 0, TAU); g.fill(); }
function palm(g, x, y, s, R) {
  treeShadow(g, x, y, s * 0.6);
  g.strokeStyle = '#6a5034'; g.lineWidth = Math.max(1, s * 0.09); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 0.15, y - s * 0.5, x + s * 0.05, y - s); g.stroke();
  const cx = x + s * 0.05, cy = y - s;
  for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + R() * 0.4; g.strokeStyle = i % 2 ? '#4e7a2a' : '#3e6a22'; g.lineWidth = Math.max(1, s * 0.12); g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + Math.cos(a) * s * 0.4, cy + Math.sin(a) * s * 0.25 - s * 0.15, cx + Math.cos(a) * s * 0.7, cy + Math.sin(a) * s * 0.45); g.stroke(); }
}
function olive(g, x, y, s, R) { treeShadow(g, x, y, s); g.fillStyle = '#5a5a30'; g.fillRect(x - s * 0.05, y - s * 0.4, s * 0.1, s * 0.4); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#7a8a5a' : '#6a7a4a'; g.beginPath(); g.arc(x + (R() - 0.5) * s * 0.5, y - s * 0.6 + (R() - 0.5) * s * 0.3, s * 0.32, 0, TAU); g.fill(); } }
function cypress(g, x, y, s) { treeShadow(g, x, y, s * 0.5); g.fillStyle = '#2e4426'; g.beginPath(); g.ellipse(x, y - s * 0.8, s * 0.18, s * 0.8, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(120,150,90,0.35)'; g.beginPath(); g.ellipse(x - s * 0.05, y - s * 0.9, s * 0.07, s * 0.6, 0, 0, TAU); g.fill(); }
function pine(g, x, y, s, R) { treeShadow(g, x, y, s * 0.7); g.fillStyle = '#4a3a2a'; g.fillRect(x - s * 0.04, y - s * 0.5, s * 0.08, s * 0.5); for (let k = 0; k < 3; k++) { g.fillStyle = k % 2 ? '#2e4a2c' : '#3a5a34'; g.beginPath(); g.ellipse(x + (k - 1) * s * 0.18, y - s * (0.55 + k * 0.18), s * (0.45 - k * 0.1), s * 0.14, (R() - 0.5) * 0.3, 0, TAU); g.fill(); } }
function bamboo(g, x, y, s) { g.strokeStyle = '#7a9a4a'; g.lineWidth = Math.max(1, s * 0.05); for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x + i * s * 0.08, y); g.lineTo(x + i * s * 0.12, y - s * 1.2); g.stroke(); } g.fillStyle = 'rgba(90,130,60,0.8)'; g.beginPath(); g.ellipse(x, y - s * 1.1, s * 0.35, s * 0.2, 0, 0, TAU); g.fill(); }
function pineDark(g, x, y, s, R, P) { treeShadow(g, x, y, s * 0.5); for (let k = 0; k < 3; k++) { g.fillStyle = k === 0 ? '#22382a' : k === 1 ? '#2a4432' : '#30503a'; const w = s * (0.42 - k * 0.11), yy = y - s * (0.3 + k * 0.32); g.beginPath(); g.moveTo(x - w, yy); g.lineTo(x, yy - s * 0.55); g.lineTo(x + w, yy); g.fill(); } if (P.snow && R() < 0.5) { g.fillStyle = 'rgba(235,240,245,0.8)'; g.beginPath(); g.moveTo(x - s * 0.12, y - s * 0.95); g.lineTo(x, y - s * 1.2); g.lineTo(x + s * 0.12, y - s * 0.95); g.fill(); } }
function temple(g, x, y, s, stone, roof) {
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - s * 0.5 + s * 0.2, y - s * 0.1, s * 1.1, s * 0.4);
  g.fillStyle = shade(stone, -0.25); g.fillRect(x - s * 0.55, y - s * 0.05, s * 1.1, s * 0.12);
  g.fillStyle = stone; g.fillRect(x - s * 0.55, y - s * 0.12, s * 1.1, s * 0.08);
  for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? stone : shade(stone, -0.12); g.fillRect(x - s * 0.5 + i * s * 0.16, y - s * 0.55, s * 0.07, s * 0.45); }
  g.fillStyle = roof; g.beginPath(); g.moveTo(x - s * 0.6, y - s * 0.55); g.lineTo(x, y - s * 0.78); g.lineTo(x + s * 0.6, y - s * 0.55); g.closePath(); g.fill();
  g.fillStyle = shade(roof, 0.2); g.fillRect(x - s * 0.6, y - s * 0.6, s * 1.2, s * 0.06);
}
function pagoda(g, x, y, s, R) {
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - s * 0.2, y - s * 0.05, s * 0.8, s * 0.3);
  for (let k = 0; k < 4; k++) { const w = s * (0.4 - k * 0.07), yy = y - k * s * 0.3; g.fillStyle = '#a8342a'; g.fillRect(x - w * 0.7, yy - s * 0.22, w * 1.4, s * 0.22); g.fillStyle = '#2a3434'; g.beginPath(); g.moveTo(x - w * 1.3, yy - s * 0.2); g.quadraticCurveTo(x, yy - s * 0.34, x + w * 1.3, yy - s * 0.2); g.lineTo(x + w * 0.9, yy - s * 0.28); g.lineTo(x - w * 0.9, yy - s * 0.28); g.fill(); }
  g.strokeStyle = '#d8b040'; g.lineWidth = Math.max(1, s * 0.03); g.beginPath(); g.moveTo(x, y - s * 1.2); g.lineTo(x, y - s * 1.45); g.stroke();
}
function longhouse(g, x, y, s) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - s * 0.5, y, s * 1.2, s * 0.2); g.fillStyle = '#5a4430'; g.fillRect(x - s * 0.55, y - s * 0.2, s * 1.1, s * 0.2); g.fillStyle = '#4a6a3a'; g.beginPath(); g.moveTo(x - s * 0.62, y - s * 0.2); g.quadraticCurveTo(x, y - s * 0.6, x + s * 0.62, y - s * 0.2); g.fill(); }
function house(g, x, y, s, R) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - s * 0.3, y, s * 0.8, s * 0.2); g.fillStyle = R() < 0.5 ? '#e8dcc0' : '#d8c8a0'; g.fillRect(x - s * 0.35, y - s * 0.28, s * 0.7, s * 0.28); g.fillStyle = '#8a4a2a'; g.beginPath(); g.moveTo(x - s * 0.42, y - s * 0.28); g.lineTo(x, y - s * 0.5); g.lineTo(x + s * 0.42, y - s * 0.28); g.fill(); }

// Vagues animées : motif qu'on fait glisser lentement.
let WAVE_TILE = null;
export function waveTile() {
  if (WAVE_TILE) return WAVE_TILE;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const R = rng(77);
  for (let i = 0; i < 70; i++) {
    const x = R() * 256, y = R() * 256, w = 8 + R() * 22, a = 0.05 + R() * 0.12;
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
      g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 1 + R() * 0.6;
      g.beginPath(); g.moveTo(x + ox - w, y + oy); g.quadraticCurveTo(x + ox, y + oy - 3, x + ox + w, y + oy); g.stroke();
      g.strokeStyle = `rgba(0,20,40,${a * 0.8})`; g.beginPath(); g.moveTo(x + ox - w * 0.8, y + oy + 2); g.quadraticCurveTo(x + ox, y + oy - 1, x + ox + w * 0.8, y + oy + 2); g.stroke();
    }
  }
  return (WAVE_TILE = c);
}

// =================================================================================================================
// NAVIRES VUS D'EN HAUT
// =================================================================================================================
// Demi-largeur de la coque à la position u (0 = poupe, 1 = proue), pour chaque forme.
const PROF = {
  papyrus: u => Math.pow(Math.sin(Math.PI * u), 0.75),
  canoe: u => Math.pow(Math.sin(Math.PI * u), 0.55),
  barge: u => Math.pow(Math.min(1, u * 5, (1 - u) * 5), 0.6),
  galere_eg: u => Math.pow(Math.sin(Math.PI * clamp(u * 1.05, 0, 1)), 0.6),
  oiseau: u => Math.pow(Math.sin(Math.PI * u), 0.6),
  trireme: u => Math.pow(Math.sin(Math.PI * u), 0.5) * (u < 0.15 ? 0.6 + u * 2.6 : 1),
  catamaran: u => Math.pow(Math.sin(Math.PI * u), 0.4),
  jonque: u => 0.62 + 0.38 * Math.sin(Math.PI * u) - (u > 0.9 ? (u - 0.9) * 2.5 : 0),
  japon: u => (u < 0.78 ? 0.8 + 0.2 * Math.sin(Math.PI * u / 0.78 * 0.5) : Math.pow((1 - u) / 0.22, 0.8)),
  clinker: u => Math.pow(Math.sin(Math.PI * u), 0.72),
  dromon: u => Math.pow(Math.sin(Math.PI * u), 0.45),
  galley: u => Math.pow(Math.sin(Math.PI * u), 0.4),
  galion: u => (1 - Math.pow(Math.max(0, u - 0.55) / 0.45, 2.2)) * (0.8 + 0.2 * Math.sin(Math.PI * u)),
  sloop: u => (1 - Math.pow(Math.max(0, u - 0.45) / 0.55, 1.8)) * (0.72 + 0.28 * Math.sin(Math.PI * u)),
  chaloupe: u => (1 - Math.pow(Math.max(0, u - 0.5) / 0.5, 1.6)) * (0.7 + 0.3 * Math.sin(Math.PI * u)),
  chebec: u => Math.pow(Math.sin(Math.PI * u), 0.55),
};
function hullPoly(kind, L, Bm, scale = 1) {
  const f = PROF[kind] || PROF.clinker, pts = [], N = 22;
  for (let i = 0; i <= N; i++) { const u = i / N; pts.push([(u - 0.5) * L, f(u) * Bm / 2 * scale]); }
  for (let i = N; i >= 0; i--) { const u = i / N; pts.push([(u - 0.5) * L, -f(u) * Bm / 2 * scale]); }
  return pts;
}
const polyPath = (g, pts) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); };
// Matrice : monde → écran pour un navire (écrasement vertical TILT, rotation a).
function setT(g, sx, sy, a, z, dpr = 1) { const c = Math.cos(a), s = Math.sin(a); g.setTransform(dpr * z * c, dpr * z * TILT * s, -dpr * z * s, dpr * z * TILT * c, dpr * sx, dpr * sy); }
const freeboard = d => clamp(d.len * 0.07, 0.8, 6) * (d.look.hull === 'galion' ? 1.4 : d.look.hull === 'jonque' ? 1.2 : 1);
const mastH = d => clamp(d.len * 0.55, 6, 34);
function mastPos(d) { const L = d.len, n = d.look.masts || 0; return n === 1 ? [d.look.hull === 'galere_eg' || d.look.hull === 'papyrus' ? 0.02 * L : 0.05 * L] : n === 2 ? [0.22 * L, -0.15 * L] : n === 3 ? [0.28 * L, 0.02 * L, -0.24 * L] : []; }

// Cache des navires dessinés : type, civilisation, angle (64 pas), voile, côté du vent, zoom.
const CACHE = new Map();
const ANG = 64;
export function shipSprite(type, civ, a, z, sailUp, windSide) {
  const ai = ((Math.round(a / TAU * ANG) % ANG) + ANG) % ANG;
  const zb = Math.pow(2, Math.round(Math.log2(Math.max(0.15, z)) * 4) / 4);
  const key = type + '|' + civ + '|' + ai + '|' + (sailUp ? 1 : 0) + '|' + (windSide > 0 ? 1 : 0) + '|' + zb;
  let c = CACHE.get(key);
  if (c) { CACHE.delete(key); CACHE.set(key, c); return c; }
  const d = SHIPS[type]; const pal = (CIVS[civ] || CIVS[d.civ]).pal;
  const ang = ai * TAU / ANG;
  const ext = (d.len / 2 + d.beam * 1.6 + 4) * zb, up = (mastH(d) * UP + 6) * zb;
  const W = Math.ceil(ext * 2 + 6), H = Math.ceil(ext * 2 * TILT + up + 6);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const ox = W / 2, oy = up + ext * TILT + 3;
  drawShipTop(g, d, pal, civ, ox, oy, ang, zb, sailUp, windSide);
  c = { cv, ox, oy, zb };
  CACHE.set(key, c);
  if (CACHE.size > 700) CACHE.delete(CACHE.keys().next().value);
  return c;
}

// Dessine un navire vu d'en haut (sans troupes ni effets) en (sx, sy), cap a, zoom z.
export function drawShipTop(g, d, pal, civ, sx, sy, a, z, sailUp, windSide = 1) {
  const L = d.len, Bm = d.beam, lk = d.look, fb = freeboard(d) * UP * z;
  const pts = hullPoly(lk.hull, L, Bm);
  const gold = lk.gold;
  // éperon sous la ligne de flottaison
  if (lk.prow === 'belier') {
    setT(g, sx, sy + fb * 0.8, a, z);
    g.fillStyle = '#b08a3e'; g.beginPath(); g.moveTo(L / 2 - 1, -Bm * 0.12); g.lineTo(L / 2 + Math.max(2, L * 0.07), 0); g.lineTo(L / 2 - 1, Bm * 0.12); g.closePath(); g.fill();
    g.fillStyle = '#d8b060'; g.beginPath(); g.moveTo(L / 2, -Bm * 0.05); g.lineTo(L / 2 + Math.max(2, L * 0.07), 0); g.lineTo(L / 2, Bm * 0.02); g.fill();
  }
  // ombre portée sur l'eau
  setT(g, sx + fb * 0.5, sy + fb * 1.1, a, z);
  g.fillStyle = 'rgba(0,10,20,0.28)'; polyPath(g, hullPoly(lk.hull, L * 1.02, Bm * 1.15)); g.fill();
  if (lk.hull === 'catamaran') {
    for (const off of [-Bm * 0.32, Bm * 0.32]) { setT(g, sx, sy + fb, a, z); g.translate(0, off); g.fillStyle = shade(pal.hull, -0.25); polyPath(g, hullPoly('trireme', L, Bm * 0.36)); g.fill(); setT(g, sx, sy, a, z); g.translate(0, off); g.fillStyle = pal.hull; polyPath(g, hullPoly('trireme', L, Bm * 0.36)); g.fill(); }
    setT(g, sx, sy - fb * 0.3, a, z); g.fillStyle = pal.deck; g.fillRect(-L * 0.4, -Bm * 0.42, L * 0.8, Bm * 0.84);
  } else {
    // flanc (épaisseur) puis pont
    const steps = Math.max(1, Math.round(fb / 1.5));
    for (let i = steps; i >= 1; i--) { setT(g, sx, sy + fb * i / steps, a, z); g.fillStyle = i === steps ? shade(pal.hull2, -0.2) : shade(pal.hull, -0.12 - 0.25 * i / steps); polyPath(g, pts); g.fill(); }
    // bandeau coloré sur le flanc (Égypte, galions, Chine)
    setT(g, sx, sy + fb * 0.35, a, z);
    g.strokeStyle = gold ? '#e0b848' : pal.acc; g.lineWidth = Math.max(0.25, Bm * 0.05); polyPath(g, pts); g.stroke();
    setT(g, sx, sy, a, z);
    g.fillStyle = pal.hull; polyPath(g, pts); g.fill();
    // pont intérieur
    const inner = hullPoly(lk.hull, L * 0.94, Bm * 0.8);
    g.fillStyle = pal.deck; polyPath(g, inner); g.fill();
    // bordages
    g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = Math.max(0.12, 0.6 / z);
    for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(-L * 0.44, k * Bm * 0.13); g.lineTo(L * 0.42, k * Bm * 0.13); g.stroke(); }
    if (lk.hull === 'papyrus') { g.strokeStyle = 'rgba(80,50,20,0.35)'; for (let k = 0; k < 9; k++) { const x = (-0.42 + k * 0.1) * L; g.beginPath(); g.moveTo(x, -Bm * 0.45); g.lineTo(x, Bm * 0.45); g.stroke(); } }
    // liston (lisse) clair
    g.strokeStyle = gold ? '#f0cc58' : shade(pal.hull, 0.25); g.lineWidth = Math.max(0.2, Bm * 0.06); polyPath(g, pts); g.stroke();
  }
  // proue
  setT(g, sx, sy - fb * 0.4, a, z);
  prowTop(g, d, pal, L, Bm, gold);
  // superstructures
  for (const f of lk.deck || []) deckTop(g, f, d, pal, sx, sy, a, z, civ);
  if (lk.wheels) { setT(g, sx, sy, a, z); for (let i = 0; i < lk.wheels; i++) for (const sd of [-1, 1]) { const x = (-0.3 + i * 0.3) * L; g.fillStyle = shade(pal.hull, -0.2); g.fillRect(x - L * 0.06, sd * Bm * 0.5 - (sd < 0 ? Bm * 0.18 : 0), L * 0.12, Bm * 0.18); g.strokeStyle = '#2a1a10'; g.lineWidth = 0.4; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x - L * 0.05 + k * L * 0.033, sd * Bm * 0.5); g.lineTo(x - L * 0.05 + k * L * 0.033, sd * Bm * 0.68); g.stroke(); } } }
  // mâts et voiles
  const masts = mastPos(d), H = mastH(d);
  masts.forEach((mx, mi) => {
    const hh = H * (mi === 0 && masts.length === 3 ? 0.95 : mi === masts.length - 1 && masts.length > 1 ? 0.8 : 1);
    // pied du mât à l'écran
    const c = Math.cos(a), s = Math.sin(a);
    const bx = sx + c * mx * z, by = sy + s * mx * z * TILT;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.strokeStyle = '#3a2814'; g.lineWidth = Math.max(1, d.beam * 0.08 * z);
    g.beginPath(); g.moveTo(bx, by); g.lineTo(bx, by - hh * UP * z * (sailUp ? 1 : 0.85)); g.stroke();
    if (sailUp && d.sail) sailTop(g, d, pal, civ, bx, by, a, z, hh, windSide, mi, masts.length);
    else if (d.sail) { // voile ferlée sur la vergue
      setT(g, bx, by - hh * UP * z * 0.8, a, z);
      g.fillStyle = shade(pal.sail, -0.15); g.fillRect(-Bm * 0.08, -Bm * 0.75, Bm * 0.16, Bm * 1.5);
    }
  });
  g.setTransform(1, 0, 0, 1, 0, 0);
}
function prowTop(g, d, pal, L, Bm, gold) {
  const p = d.look.prow, x = L / 2;
  const G = gold ? '#f0c448' : pal.acc;
  switch (p) {
    case 'lotus': { g.fillStyle = gold ? '#f0c448' : '#3a8a5a'; for (const ex of [x, -L / 2]) { g.beginPath(); g.moveTo(ex, 0); for (let k = -3; k <= 3; k++) { const aa = k * 0.32; g.lineTo(ex + Math.sign(ex) * Math.cos(aa) * Bm * 0.55, Math.sin(aa) * Bm * 0.55); } g.closePath(); g.fill(); g.fillStyle = gold ? '#c8962a' : '#2a6a42'; } break; }
    case 'lion': { g.fillStyle = '#e8b840'; g.beginPath(); g.arc(x - Bm * 0.15, 0, Bm * 0.32, 0, TAU); g.fill(); g.fillStyle = '#a86a20'; g.beginPath(); g.arc(x - Bm * 0.05, 0, Bm * 0.16, 0, TAU); g.fill(); break; }
    case 'oiseau': { g.fillStyle = pal.acc; for (const [ex, sg] of [[x, 1], [-L / 2, -1]]) { g.beginPath(); g.moveTo(ex - sg * Bm * 0.3, -Bm * 0.12); g.lineTo(ex + sg * Bm * 0.45, -Bm * 0.05); g.lineTo(ex + sg * Bm * 0.2, Bm * 0.14); g.closePath(); g.fill(); } break; }
    case 'dragon': { g.fillStyle = gold ? '#e8b840' : '#3a6a3a'; g.beginPath(); g.moveTo(x - Bm * 0.2, -Bm * 0.15); g.quadraticCurveTo(x + Bm * 0.7, -Bm * 0.3, x + Bm * 0.9, 0); g.quadraticCurveTo(x + Bm * 0.7, Bm * 0.25, x - Bm * 0.2, Bm * 0.15); g.fill(); g.fillStyle = '#c83a1a'; g.beginPath(); g.arc(x + Bm * 0.55, -Bm * 0.08, Bm * 0.06, 0, TAU); g.fill();
      g.strokeStyle = gold ? '#e8b840' : '#3a6a3a'; g.lineWidth = Bm * 0.15; g.beginPath(); g.moveTo(-L / 2 + Bm * 0.2, 0); g.quadraticCurveTo(-L / 2 - Bm * 0.5, -Bm * 0.3, -L / 2 - Bm * 0.3, Bm * 0.2); g.stroke(); break; }
    case 'spirale': { g.strokeStyle = shade(pal.hull, 0.2); g.lineWidth = Bm * 0.1; g.beginPath(); g.arc(x + Bm * 0.1, 0, Bm * 0.2, 0, TAU * 0.8); g.stroke(); break; }
    case 'tete': { g.fillStyle = gold ? '#e8c050' : '#c8a060'; g.beginPath(); g.ellipse(x + Bm * 0.2, 0, Bm * 0.28, Bm * 0.1, 0, 0, TAU); g.fill(); break; }
    case 'fer': { g.fillStyle = '#7a7a80'; g.beginPath(); g.moveTo(x - Bm * 0.6, -Bm * 0.35); g.lineTo(x + Bm * 0.15, 0); g.lineTo(x - Bm * 0.6, Bm * 0.35); g.closePath(); g.fill(); g.strokeStyle = '#4a4a50'; g.lineWidth = 0.3; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x - Bm * 0.15 * k, -Bm * 0.3); g.lineTo(x - Bm * 0.15 * k, Bm * 0.3); g.stroke(); } break; }
  }
  if (d.look.eyes || p === 'oeil') { for (const sd of [-1, 1]) { g.fillStyle = '#f2ece0'; g.beginPath(); g.ellipse(x - L * 0.08, sd * Bm * 0.36, Bm * 0.14, Bm * 0.07, 0, 0, TAU); g.fill(); g.fillStyle = '#b02a1a'; g.beginPath(); g.arc(x - L * 0.075, sd * Bm * 0.36, Bm * 0.05, 0, TAU); g.fill(); } }
}
// Superstructures vues d'en haut.
function deckTop(g, f, d, pal, sx, sy, a, z, civ) {
  const L = d.len, Bm = d.beam;
  const raised = (h, fn) => { // dessine une forme surélevée : flanc puis dessus
    const hh = h * UP * z, n = Math.max(1, Math.round(hh / 1.5));
    for (let i = 0; i <= n; i++) { setT(g, sx, sy - hh * i / n, a, z); fn(i < n); }
  };
  switch (f) {
    case 'boucliers': { setT(g, sx, sy, a, z); const n = Math.max(4, Math.round(L / 2.6)); const cols = pal.shield; for (let k = 0; k < n; k++) { const u = 0.12 + k * 0.76 / (n - 1), x = (u - 0.5) * L, hw = (PROF[d.look.hull] || PROF.clinker)(u) * Bm / 2; for (const sd of [-1, 1]) { g.fillStyle = cols[(k + (sd > 0 ? 1 : 0)) % cols.length]; g.beginPath(); g.arc(x, sd * hw * 0.92, Math.min(Bm * 0.16, 0.6), 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(x, sd * hw * 0.92, Math.min(Bm * 0.05, 0.2), 0, TAU); g.fill(); } } break; }
    case 'cabine': { const isCh = d.look.hull === 'jonque', roof = isCh ? pal.acc2 : pal.acc;
      raised(isCh ? 3 : 1.8, side => { g.fillStyle = side ? shade(isCh ? pal.hull : pal.deck, -0.35) : (isCh ? roof : rgba(pal.acc2 || '#e8e0c8', 0.95)); g.fillRect(-L * 0.38, -Bm * 0.28, L * 0.22, Bm * 0.56); if (!side) { g.strokeStyle = isCh ? '#c8a040' : pal.acc3 || '#b8402a'; g.lineWidth = 0.25; g.strokeRect(-L * 0.38, -Bm * 0.28, L * 0.22, Bm * 0.56); } }); break; }
    case 'dais': { raised(2.6, side => { g.fillStyle = side ? '#9a7020' : '#f0c848'; g.fillRect(-L * 0.15, -Bm * 0.25, L * 0.18, Bm * 0.5); if (!side) { g.fillStyle = '#1f6fa8'; for (let k = 0; k < 4; k++) g.fillRect(-L * 0.15 + k * L * 0.05, -Bm * 0.25, L * 0.02, Bm * 0.5); } }); break; }
    case 'plateforme': { raised(2.4, side => { g.fillStyle = side ? shade(pal.deck, -0.4) : shade(pal.deck, 0.08); g.fillRect(-L * 0.18, -Bm * 0.4, L * 0.36, Bm * 0.8); if (!side) { g.strokeStyle = pal.acc; g.lineWidth = 0.3; g.strokeRect(-L * 0.18, -Bm * 0.4, L * 0.36, Bm * 0.8); } }); break; }
    case 'nid': { const mx = mastPos(d)[0] || 0; raised(mastH(d) * 0.7, side => { if (side) return; g.fillStyle = shade(pal.deck, -0.2); g.beginPath(); g.arc(mx, 0, Bm * 0.18, 0, TAU); g.fill(); }); break; }
    case 'grappins': { setT(g, sx, sy, a, z); g.strokeStyle = '#3a3a3a'; g.lineWidth = 0.35; for (const k of [-0.2, 0.05, 0.3]) for (const sd of [-1, 1]) { g.beginPath(); g.arc(k * L, sd * Bm * 0.48, Bm * 0.1, 0, Math.PI); g.stroke(); } break; }
    case 'aphlaston': { setT(g, sx, sy - 2 * UP * z, a, z); g.strokeStyle = shade(pal.hull, 0.15); g.lineWidth = Bm * 0.12; g.beginPath(); g.arc(-L / 2 + Bm * 0.5, 0, Bm * 0.4, Math.PI * 0.6, Math.PI * 1.4); g.stroke(); break; }
    case 'epotides': { setT(g, sx, sy, a, z); g.fillStyle = shade(pal.hull, 0.1); g.fillRect(L * 0.36, -Bm * 0.75, L * 0.04, Bm * 1.5); break; }
    case 'perches': { setT(g, sx, sy - 1.5 * UP * z, a, z); g.strokeStyle = '#5a3a1a'; g.lineWidth = 0.35; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(L * 0.35, sd * Bm * 0.2); g.lineTo(L * 0.62, sd * Bm * 0.6); g.stroke(); g.fillStyle = '#e8661a'; g.beginPath(); g.arc(L * 0.62, sd * Bm * 0.6, Bm * 0.12, 0, TAU); g.fill(); } break; }
    case 'catapulte': { raised(1.6, side => { g.fillStyle = side ? '#4a2e14' : '#8a5a2a'; g.fillRect(L * 0.12, -Bm * 0.18, L * 0.1, Bm * 0.36); if (!side) { g.strokeStyle = '#3a2410'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(L * 0.12, 0); g.lineTo(L * 0.28, 0); g.stroke(); } }); break; }
    case 'tours': {
      if (d.look.hull === 'jonque') { // pavillons superposés : navire-tour chinois
        const lv = d.len >= 45 ? 3 : 2;
        for (let k = 0; k < lv; k++) { const w = 0.62 - k * 0.14, hgt = 3 + k * 3; raised(hgt, side => { g.fillStyle = side ? shade('#7a2a1e', -0.2) : '#a8382a'; g.fillRect(-L * w / 2 - L * 0.05, -Bm * (0.42 - k * 0.08), L * w, Bm * (0.84 - k * 0.16)); });
          setT(g, sx, sy - (hgt + 0.8) * UP * z, a, z); g.fillStyle = '#2c3a3a'; g.beginPath(); const rw = L * w / 2 + 1.5, rb = Bm * (0.5 - k * 0.08); g.moveTo(-rw - L * 0.05, -rb); g.quadraticCurveTo(-L * 0.05, -rb * 0.6, rw - L * 0.05, -rb); g.lineTo(rw - L * 0.05, rb); g.quadraticCurveTo(-L * 0.05, rb * 0.6, -rw - L * 0.05, rb); g.closePath(); g.fill();
          g.strokeStyle = '#d8a838'; g.lineWidth = 0.3; g.stroke(); }
      } else { for (const x of [0.25, -0.25]) raised(4, side => { g.fillStyle = side ? shade(pal.deck, -0.4) : shade(pal.deck, 0.12); g.fillRect(x * L - Bm * 0.25, -Bm * 0.25, Bm * 0.5, Bm * 0.5); if (!side) { g.strokeStyle = pal.acc; g.lineWidth = 0.3; g.strokeRect(x * L - Bm * 0.25, -Bm * 0.25, Bm * 0.5, Bm * 0.5); } }); }
      break;
    }
    case 'creneaux': { raised(1.2, side => { g.strokeStyle = side ? shade(pal.hull, -0.3) : shade(pal.hull, 0.1); g.lineWidth = Bm * 0.08; polyPath(g, hullPoly(d.look.hull, L * 0.92, Bm * 0.86)); g.stroke(); }); setT(g, sx, sy - 1.3 * UP * z, a, z); g.fillStyle = '#d8b040'; const n = Math.round(L / 2); for (let k = 0; k < n; k++) for (const sd of [-1, 1]) g.fillRect((-0.44 + k * 0.88 / n) * L, sd * Bm * 0.42 - 0.2, 0.5, 0.4); break; }
    case 'peau': { raised(2.2, side => { g.fillStyle = side ? '#4a3420' : '#8a6a44'; polyPath(g, hullPoly(d.look.hull, L * 0.9, Bm * 0.9)); g.fill(); if (!side) { g.strokeStyle = 'rgba(40,24,10,0.6)'; g.lineWidth = 0.25; for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(k * L * 0.1, -Bm * 0.42); g.quadraticCurveTo(k * L * 0.1 + 0.5, 0, k * L * 0.1, Bm * 0.42); g.stroke(); } g.fillStyle = '#1a1008'; for (let k = -3; k <= 3; k++) for (const sd of [-1, 1]) g.fillRect(k * L * 0.11, sd * Bm * 0.35, 0.8, 0.25); } }); break; }
    case 'flotteurs': { setT(g, sx, sy + 0.5 * UP * z, a, z); g.fillStyle = shade(pal.hull, -0.1); for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(L * 0.05, sd * Bm * 0.72, L * 0.3, Bm * 0.13, 0, 0, TAU); g.fill(); } g.strokeStyle = '#4a2a14'; g.lineWidth = 0.4; for (const k of [-0.15, 0.25]) { g.beginPath(); g.moveTo(k * L, -Bm * 0.72); g.lineTo(k * L, Bm * 0.72); g.stroke(); } break; }
    case 'paille': { raised(1.6, side => { g.fillStyle = side ? '#8a7a3a' : '#d8c060'; polyPath(g, hullPoly(d.look.hull, L * 0.86, Bm * 0.92)); g.fill(); if (!side) { g.strokeStyle = 'rgba(120,100,40,0.7)'; g.lineWidth = 0.3; for (let k = 0; k < 18; k++) { const x = (-0.4 + k * 0.047) * L; g.beginPath(); g.moveTo(x, -Bm * 0.4); g.lineTo(x + 0.6, Bm * 0.4); g.stroke(); } } });
      setT(g, sx, sy - 2 * UP * z, a, z); for (let k = 0; k < 10; k++) { const x = (-0.35 + (k % 5) * 0.17) * L, y = (k < 5 ? -1 : 1) * Bm * 0.2; g.fillStyle = '#5a4a2a'; g.beginPath(); g.arc(x, y, 0.45, 0, TAU); g.fill(); g.fillStyle = '#c8302a'; g.fillRect(x - 0.1, y - 1.2, 0.2, 0.8); } break; }
    case 'fagots': { raised(1.4, side => { g.fillStyle = side ? '#5a3a1a' : '#9a7a3a'; g.fillRect(-L * 0.35, -Bm * 0.3, L * 0.7, Bm * 0.6); if (!side) { g.strokeStyle = '#6a4a20'; g.lineWidth = 0.3; for (let k = 0; k < 12; k++) { g.beginPath(); g.moveTo(-L * 0.33 + k * L * 0.055, -Bm * 0.28); g.lineTo(-L * 0.3 + k * L * 0.055, Bm * 0.28); g.stroke(); } } }); break; }
    case 'paigan': { setT(g, sx, sy - 4 * UP * z, a, z); g.strokeStyle = '#6a4220'; g.lineWidth = Bm * 0.07; for (const [x, sd] of [[0.3, -1], [0.3, 1], [-0.05, -1], [-0.05, 1]]) { g.beginPath(); g.moveTo(x * L, 0); g.lineTo(x * L + L * 0.05, sd * Bm * 1.0); g.stroke(); g.fillStyle = '#3a3a3a'; g.beginPath(); g.arc(x * L + L * 0.05, sd * Bm * 1.0, Bm * 0.1, 0, TAU); g.fill(); } break; }
    case 'maku': { setT(g, sx, sy - 1 * UP * z, a, z); g.strokeStyle = '#f2ece0'; g.lineWidth = Bm * 0.1; polyPath(g, hullPoly(d.look.hull, L * 0.7, Bm * 0.9)); g.stroke(); g.fillStyle = '#1a1a1a'; for (const k of [-0.2, 0.15]) for (const sd of [-1, 1]) { g.beginPath(); g.arc(k * L, sd * Bm * 0.42, Bm * 0.07, 0, TAU); g.fill(); } break; }
    case 'pavois': { raised(1.5, side => { g.strokeStyle = side ? '#7a5a34' : '#c8a070'; g.lineWidth = Bm * 0.09; polyPath(g, hullPoly(d.look.hull, L * 0.9, Bm * 0.9)); g.stroke(); }); break; }
    case 'yagura': { raised(3.2, side => { g.fillStyle = side ? '#5a3a20' : '#2a2a2a'; g.fillRect(-L * 0.12, -Bm * 0.3, L * 0.3, Bm * 0.6); if (!side) { g.strokeStyle = '#b02a1a'; g.lineWidth = 0.3; g.strokeRect(-L * 0.12, -Bm * 0.3, L * 0.3, Bm * 0.6); } }); break; }
    case 'cargaison': { setT(g, sx, sy - 0.8 * UP * z, a, z); for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#8a6a3a' : '#a08050'; g.fillRect((-0.25 + (k % 3) * 0.15) * L, (k < 3 ? -0.3 : 0.02) * Bm, L * 0.12, Bm * 0.26); } break; }
    case 'siphon': { setT(g, sx, sy - 1.2 * UP * z, a, z); g.fillStyle = '#b08a3e'; g.fillRect(L * 0.38, -Bm * 0.07, L * 0.14, Bm * 0.14); g.fillStyle = '#3a2a1a'; g.beginPath(); g.arc(L * 0.52, 0, Bm * 0.07, 0, TAU); g.fill(); break; }
    case 'canons': case 'canons2': { setT(g, sx, sy - (f === 'canons2' ? 0.6 : 0) * UP * z, a, z); const n = Math.max(2, d.guns), prof = PROF[d.look.hull] || PROF.galion; g.fillStyle = '#1a1a1a';
      for (let k = 0; k < n; k++) { const u = 0.2 + k * 0.6 / Math.max(1, n - 1); const x = (u - 0.5) * L, hw = prof(u) * Bm / 2; for (const sd of [-1, 1]) g.fillRect(x - 0.35, sd > 0 ? hw - 0.2 : -hw - 1.2, 0.7, 1.4); } break; }
    case 'chateaux': { raised(2.6, side => { g.fillStyle = side ? shade(pal.hull, -0.35) : shade(pal.deck, -0.05); polyPath(g, [[-L * 0.5, -Bm * 0.36], [-L * 0.22, -Bm * 0.42], [-L * 0.22, Bm * 0.42], [-L * 0.5, Bm * 0.36]]); g.fill(); if (!side) { g.strokeStyle = '#e0b848'; g.lineWidth = 0.4; g.stroke(); } });
      raised(1.6, side => { g.fillStyle = side ? shade(pal.hull, -0.35) : shade(pal.deck, -0.05); g.fillRect(L * 0.26, -Bm * 0.3, L * 0.14, Bm * 0.6); }); break; }
    case 'mortiers': { setT(g, sx, sy, a, z); for (const x of [0.15, -0.05]) { g.fillStyle = '#2a2a2a'; g.beginPath(); g.arc(x * L, 0, Bm * 0.2, 0, TAU); g.fill(); g.fillStyle = '#0a0a0a'; g.beginPath(); g.arc(x * L, 0, Bm * 0.12, 0, TAU); g.fill(); } break; }
    case 'coursier': { setT(g, sx, sy, a, z); g.fillStyle = '#1a1a1a'; g.fillRect(L * 0.36, -Bm * 0.08, L * 0.12, Bm * 0.16); break; }
  }
}
// Voile vue d'en haut : une bande qui se gonfle sous le vent.
function sailTop(g, d, pal, civ, bx, by, a, z, hh, windSide, mi, nm) {
  const rig = d.rig, Bm = d.beam, L = d.len, sw = (d.look.sailW || 1);
  const top = by - hh * UP * z;
  const col = pal.sail, col2 = pal.sail2;
  const stack = d.look.hull === 'galion' ? 2 : 1;
  if (rig === 'carre') {
    for (let k = 0; k < stack; k++) {
      const yy = top + (k ? hh * 0.45 * UP * z : hh * 0.05 * UP * z);
      setT(g, bx, yy, a, z);
      const w = Bm * 1.25 * sw * (k ? 0.82 : 1) * (d.look.hull === 'galion' ? 1.3 : 1), depth = Bm * 0.5 * (k ? 0.8 : 1);
      // ombre de la voile
      g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.moveTo(-0.3, -w); g.quadraticCurveTo(depth * 1.6, 0, -0.3, w); g.lineTo(-depth * 0.2, w); g.quadraticCurveTo(depth * 0.8, 0, -depth * 0.2, -w); g.closePath(); g.fill();
      const gr = g.createLinearGradient(0, -w, 0, w); gr.addColorStop(0, shade(col, -0.18)); gr.addColorStop(0.5, col); gr.addColorStop(1, shade(col, -0.22));
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, -w); g.quadraticCurveTo(depth * 2, 0, 0, w); g.lineTo(-depth * 0.3, w * 0.96); g.quadraticCurveTo(depth * 1.2, 0, -depth * 0.3, -w * 0.96); g.closePath(); g.fill();
      sailPattern(g, civ, col2, w, depth);
      g.strokeStyle = '#4a3218'; g.lineWidth = Math.max(0.3, Bm * 0.06); g.beginPath(); g.moveTo(0, -w * 1.05); g.lineTo(0, w * 1.05); g.stroke();
    }
  } else if (rig === 'jonque') {
    setT(g, bx, top + hh * 0.1 * UP * z, a, z);
    const w = Bm * 0.95 * sw, len = Bm * 0.8;
    const side = -windSide;
    g.fillStyle = col; g.beginPath(); g.moveTo(len * 0.4, 0); g.lineTo(-len * 0.6, 0); g.lineTo(-len * 0.7, side * w); g.lineTo(len * 0.5, side * w * 0.9); g.closePath(); g.fill();
    g.strokeStyle = shade(col2, -0.2); g.lineWidth = Math.max(0.25, Bm * 0.05);
    for (let k = 1; k <= 5; k++) { const t = k / 6; g.beginPath(); g.moveTo(len * 0.4 + 0.1 * len * t, side * w * 0.9 * t); g.lineTo(-len * 0.6 - 0.1 * len * t, side * w * t); g.stroke(); }
  } else { // latine ou aurique : la voile s'étend vers l'arrière, gonflée du côté sous le vent
    setT(g, bx, top + hh * 0.15 * UP * z, a, z);
    const side = -windSide, len = rig === 'latine' ? L * 0.42 : L * 0.36;
    const gr = g.createLinearGradient(0, 0, -len, 0); gr.addColorStop(0, col); gr.addColorStop(1, shade(col, -0.2));
    g.fillStyle = gr; g.beginPath(); g.moveTo(rig === 'latine' ? len * 0.35 : 0, 0); g.quadraticCurveTo(-len * 0.4, side * Bm * 1.1, -len, side * Bm * 0.25); g.lineTo(-len * 0.95, 0); g.closePath(); g.fill();
    if (civ === 'barbaresque') { g.strokeStyle = rgba(col2, 0.6); g.lineWidth = 0.5; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(-len * k / 4, 0); g.lineTo(-len * k / 4, side * Bm * 0.6); g.stroke(); } }
    g.strokeStyle = '#4a3218'; g.lineWidth = Math.max(0.3, Bm * 0.05); g.beginPath(); g.moveTo(rig === 'latine' ? len * 0.4 : 0, 0); g.lineTo(-len, 0); g.stroke();
    if (rig === 'aurique' && mi === 0) { // foc
      g.fillStyle = shade(col, -0.05); g.beginPath(); g.moveTo(L * 0.1, 0); g.quadraticCurveTo(L * 0.3, side * Bm * 0.6, L * 0.62, 0); g.closePath(); g.fill();
      g.strokeStyle = '#4a3218'; g.lineWidth = 0.3; g.beginPath(); g.moveTo(L * 0.4, 0); g.lineTo(L * 0.72, 0); g.stroke();
    }
  }
}
function sailPattern(g, civ, c2, w, depth) {
  g.save(); g.clip();
  if (civ === 'viking' || civ === 'danois') { g.fillStyle = rgba(c2, 0.85); for (let k = -4; k <= 4; k += 2) g.fillRect(-depth, k * w / 5, depth * 3, w / 5); }
  else if (civ === 'egypte') { g.fillStyle = rgba(c2, 0.7); g.fillRect(-depth, -w, depth * 3, w * 0.12); g.fillRect(-depth, w * 0.88, depth * 3, w * 0.12); g.fillStyle = 'rgba(31,111,168,0.6)'; g.fillRect(-depth, -w * 0.88, depth * 3, w * 0.06); g.fillRect(-depth, w * 0.82, depth * 3, w * 0.06); }
  else if (civ === 'perse' || civ === 'hellenistique') { g.fillStyle = rgba(c2, 0.5); for (let k = -3; k <= 3; k += 2) g.fillRect(-depth, k * w / 4, depth * 3, w / 8); }
  else if (civ === 'espagne' || civ === 'saxon' || civ === 'byzance' || civ === 'francs') { g.strokeStyle = rgba(c2, 0.8); g.lineWidth = w * 0.12; g.beginPath(); g.moveTo(-depth, 0); g.lineTo(depth * 2, 0); g.moveTo(depth * 0.4, -w * 0.6); g.lineTo(depth * 0.4, w * 0.6); g.stroke(); }
  else if (civ === 'pirate') { g.fillStyle = 'rgba(80,70,50,0.25)'; g.fillRect(0, -w * 0.4, depth, w * 0.3); g.fillRect(-depth * 0.2, w * 0.2, depth, w * 0.25); }
  else if (civ === 'japon') { g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(depth * 0.5, 0, w * 0.22, 0, TAU); g.fill(); }
  else if (civ === 'corsaire') { g.fillStyle = 'rgba(42,74,138,0.18)'; g.fillRect(-depth, -w * 0.15, depth * 3, w * 0.3); }
  g.restore();
}

// Positions des hommes sur le pont (en mètres, repère du navire), mises en cache par type.
const SLOTS = {};
export function deckSlots(type) {
  if (SLOTS[type]) return SLOTS[type];
  const d = SHIPS[type], L = d.len, Bm = d.beam, prof = PROF[d.look.hull] || PROF.clinker, out = [];
  const step = clamp(Math.sqrt(L * Bm * 0.6 / Math.max(6, (d.crew + Object.values(d.troops).reduce((a, b) => a + b, 0)) * 1.2)), 0.9, 2.2);
  for (let u = 0.12; u < 0.9; u += step / L) { const hw = prof(u) * Bm / 2 * 0.72; for (let y = -hw; y <= hw + 0.01; y += step) out.push([(u - 0.5) * L, y]); }
  // ordre : on remplit d'abord les bords (tireurs aux bastingages)
  out.sort((p, q) => Math.abs(q[1]) - Math.abs(p[1]) + (p[0] - q[0]) * 0.001);
  return (SLOTS[type] = out);
}

// =================================================================================================================
// NAVIRES DE PROFIL (chantier naval, cinématiques)
// =================================================================================================================
// Ligne de pont (hauteur au-dessus de l'eau, en part de la longueur) selon u (0 = poupe, 1 = proue).
const SHEER = {
  papyrus: u => 0.05 + Math.pow(Math.abs(u - 0.5) * 2, 4) * 0.22,
  canoe: u => 0.035 + Math.pow(Math.abs(u - 0.5) * 2, 3) * 0.03,
  barge: u => 0.06 + Math.pow(Math.abs(u - 0.5) * 2, 6) * 0.03,
  galere_eg: u => 0.05 + (u < 0.5 ? Math.pow((0.5 - u) * 2, 3) * 0.13 : Math.pow((u - 0.5) * 2, 4) * 0.06),
  oiseau: u => 0.06 + Math.pow(Math.abs(u - 0.5) * 2, 5) * 0.2,
  trireme: u => 0.065 + (u < 0.5 ? Math.pow((0.5 - u) * 2, 3) * 0.12 : Math.pow((u - 0.5) * 2, 3) * 0.035),
  catamaran: u => 0.08 + (u < 0.5 ? Math.pow((0.5 - u) * 2, 3) * 0.08 : 0.01),
  jonque: u => 0.1 + (u < 0.3 ? (0.3 - u) * 0.25 : 0) + (u > 0.85 ? (u - 0.85) * 0.25 : 0),
  japon: u => 0.08 + (u > 0.8 ? (u - 0.8) * 0.2 : 0) + (u < 0.1 ? (0.1 - u) * 0.2 : 0),
  clinker: u => 0.055 + Math.pow(Math.abs(u - 0.5) * 2, 3.2) * 0.14,
  dromon: u => 0.065 + (u < 0.5 ? Math.pow((0.5 - u) * 2, 3) * 0.06 : Math.pow((u - 0.5) * 2, 3) * 0.02),
  galley: u => 0.05 + (u < 0.5 ? Math.pow((0.5 - u) * 2, 3) * 0.05 : 0.01),
  galion: u => 0.075 + (u < 0.22 ? (0.22 - u) * 0.3 : 0) + (u > 0.82 ? (u - 0.82) * 0.25 : 0),
  sloop: u => 0.08 + Math.pow(Math.abs(u - 0.4), 2) * 0.12,
  chaloupe: u => 0.07 + Math.pow(Math.abs(u - 0.45), 2) * 0.1,
  chebec: u => 0.07 + (u > 0.75 ? (u - 0.75) * 0.25 : 0) + (u < 0.15 ? (0.15 - u) * 0.3 : 0),
};
let GRAIN = null;
function grainTile() {
  if (GRAIN) return GRAIN;
  const c = document.createElement('canvas'); c.width = 160; c.height = 40; const g = c.getContext('2d'); const R = rng(5);
  for (let i = 0; i < 140; i++) { const y = R() * 40, x = R() * 160, l = 20 + R() * 90, d = R() < 0.5; g.strokeStyle = d ? `rgba(40,20,5,${0.08 + R() * 0.18})` : `rgba(255,230,190,${0.05 + R() * 0.1})`; g.lineWidth = 0.6 + R(); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + (R() - 0.5) * 2, x + l, y); g.stroke(); if (x + l > 160) { g.beginPath(); g.moveTo(x - 160, y); g.quadraticCurveTo(x - 160 + l / 2, y, x - 160 + l, y); g.stroke(); } }
  return (GRAIN = c);
}
// Dessine un navire de profil, proue vers la droite (dir = 1) ou la gauche (dir = -1). x, y : milieu de la ligne de flottaison.
// px : longueur à l'écran. t : temps (rames, drapeaux). opts : { dir, sail (voile hissée), fire, light (couleur de la lumière), haze (0..1) }
export function drawShipSide(g, type, civ, x, y, px, t = 0, opts = {}) {
  const d = SHIPS[type]; if (!d) return;
  const pal = (CIVS[civ] || CIVS[d.civ]).pal, lk = d.look, dir = opts.dir || 1;
  const k = px / d.len;                  // pixels par mètre
  const sh = SHEER[lk.hull] || SHEER.clinker;
  const L = px, gold = lk.gold;
  g.save(); g.translate(x, y); g.scale(dir, 1);
  const X = u => (u - 0.5) * L, Y = u => -sh(u) * L;
  const draft = Math.max(2, d.beam * (lk.hull === 'galion' || lk.hull === 'jonque' ? 0.32 : 0.18) * k);
  const haze = opts.haze || 0;
  const hullC = pal.hull, hull2 = pal.hull2;
  // rames (côté invisible, derrière)
  const nO = lk.oars || 0;
  const oarStroke = (back) => {
    if (!nO) return;
    g.strokeStyle = back ? shade('#6a4a2a', -0.35) : '#8a6438'; g.lineWidth = Math.max(1, k * 0.25);
    const n = Math.min(nO, Math.max(6, Math.round(L / (k * 1.1))), 30);
    for (let i = 0; i < n; i++) { const u = 0.22 + i * 0.56 / Math.max(1, n - 1); const ph = Math.sin(t * 2.4 + i * 0.25) ; const x0 = X(u), y0 = Y(u) * 0.55; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 - (2.5 + ph * 2.2) * k * (back ? 0.8 : 1), draft + (1.6 + ph * 0.6) * k); g.stroke(); }
  };
  oarStroke(true);
  // éperon
  if (lk.prow === 'belier') { g.fillStyle = '#b08a3e'; g.beginPath(); g.moveTo(X(0.97), -draft * 0.2); g.lineTo(X(1) + L * 0.08, draft * 0.35); g.lineTo(X(0.96), draft * 0.9); g.closePath(); g.fill(); g.fillStyle = '#e0bc68'; g.fillRect(X(0.98), -draft * 0.1, L * 0.06, Math.max(1, k * 0.25)); }
  // coque
  const N = 30;
  g.beginPath(); g.moveTo(X(0), Y(0));
  for (let i = 1; i <= N; i++) { const u = i / N; g.lineTo(X(u), Y(u)); }
  // étrave puis quille
  const keel = u => draft * (lk.hull === 'barge' ? 1 : lk.hull === 'galion' || lk.hull === 'jonque' ? Math.pow(Math.sin(Math.PI * clamp(u * 1.02, 0, 1)), 0.22) : Math.pow(Math.sin(Math.PI * u), 0.4));
  for (let i = N; i >= 0; i--) { const u = i / N; g.lineTo(X(u), keel(u)); }
  g.closePath();
  const hg = g.createLinearGradient(0, -L * 0.12, 0, draft);
  hg.addColorStop(0, shade(hullC, 0.12)); hg.addColorStop(0.55, hullC); hg.addColorStop(1, shade(hull2, -0.3));
  g.fillStyle = hg; g.fill();
  g.save(); g.clip();
  // bordages
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = Math.max(0.6, k * 0.12);
  const nb = lk.hull === 'clinker' ? 6 : 4;
  for (let b = 1; b <= nb; b++) { g.beginPath(); for (let i = 0; i <= N; i++) { const u = i / N, yy = Y(u) + (keel(u) - Y(u)) * b / (nb + 1); i ? g.lineTo(X(u), yy) : g.moveTo(X(u), yy); } g.stroke(); }
  // fil du bois, galbe de la coque (extrémités plus sombres), reflet sous le plat-bord
  if (k > 2) { const pat = g.createPattern(grainTile(), 'repeat'); pat.setTransform(new DOMMatrix([Math.max(0.5, k / 6), 0, 0, Math.max(0.5, k / 6), 0, 0])); g.fillStyle = pat; g.globalAlpha = 0.55; g.fillRect(-L, -L, L * 2, L * 2); g.globalAlpha = 1; }
  { const cg = g.createLinearGradient(X(0), 0, X(1), 0); cg.addColorStop(0, 'rgba(0,0,0,0.38)'); cg.addColorStop(0.22, 'rgba(0,0,0,0)'); cg.addColorStop(0.78, 'rgba(0,0,0,0)'); cg.addColorStop(1, 'rgba(0,0,0,0.32)'); g.fillStyle = cg; g.fillRect(-L, -L, L * 2, L * 2);
    g.strokeStyle = 'rgba(255,240,210,0.22)'; g.lineWidth = Math.max(1, k * 0.35); g.beginPath(); for (let i = 0; i <= N; i++) { const u = i / N; i ? g.lineTo(X(u), Y(u) + k * 0.4) : g.moveTo(X(u), Y(u) + k * 0.4); } g.stroke();
    const wl = g.createLinearGradient(0, -k * 1.5, 0, draft); wl.addColorStop(0, 'rgba(0,0,0,0)'); wl.addColorStop(1, 'rgba(0,10,20,0.45)'); g.fillStyle = wl; g.fillRect(-L, -k * 1.5, L * 2, draft + k * 1.5); }
  if (lk.hull === 'papyrus') { g.strokeStyle = 'rgba(70,40,10,0.4)'; g.lineWidth = Math.max(0.8, k * 0.18); for (let i = 0; i < 26; i++) { const u = 0.04 + i * 0.035; g.beginPath(); g.moveTo(X(u), Y(u)); g.lineTo(X(u) + 2, keel(u)); g.stroke(); } }
  // bande décorative
  g.fillStyle = gold ? '#e8bc48' : pal.acc;
  g.beginPath(); for (let i = 0; i <= N; i++) { const u = i / N; i ? g.lineTo(X(u), Y(u) + L * 0.012) : g.moveTo(X(u), Y(u) + L * 0.012); } for (let i = N; i >= 0; i--) { const u = i / N; g.lineTo(X(u), Y(u) + L * 0.022); } g.fill();
  if (lk.hull === 'galere_eg' || lk.hull === 'papyrus') { g.fillStyle = pal.acc2; for (let i = 0; i < 14; i++) { const u = 0.15 + i * 0.05; g.beginPath(); g.arc(X(u), Y(u) + L * 0.035, Math.max(1, L * 0.006), 0, TAU); g.fill(); } }
  // sabords (canons)
  if (d.guns) { const rows = (lk.deck || []).includes('canons2') ? 2 : 1; for (let r = 0; r < rows; r++) { g.fillStyle = pal.acc; g.beginPath(); for (let i = 0; i <= N; i++) { const u = i / N; const yy = Y(u) + L * (0.045 + r * 0.035); i ? g.lineTo(X(u), yy) : g.moveTo(X(u), yy); } for (let i = N; i >= 0; i--) { const u = i / N; g.lineTo(X(u), Y(u) + L * (0.06 + r * 0.035)); } g.fill();
      const n = Math.min(d.guns, 18); for (let i = 0; i < n; i++) { const u = 0.18 + i * 0.64 / Math.max(1, n - 1); const yy = Y(u) + L * (0.045 + r * 0.035); g.fillStyle = '#120c08'; g.fillRect(X(u) - L * 0.006, yy + L * 0.002, L * 0.012, L * 0.011); g.fillStyle = '#2a2a2a'; g.fillRect(X(u) - L * 0.002, yy + L * 0.004, L * 0.016, L * 0.005); } } }
  g.restore();
  // ligne de flottaison sombre
  g.fillStyle = 'rgba(10,20,25,0.35)'; g.fillRect(X(0.02), -1, L * 0.96, Math.max(1.5, k * 0.25));
  // yeux (Grèce)
  if (lk.eyes || lk.prow === 'oeil') { const u = 0.93, ex = X(u), ey = Y(u) + L * 0.03; g.fillStyle = '#f2ece0'; g.beginPath(); g.ellipse(ex, ey, L * 0.018, L * 0.009, 0, 0, TAU); g.fill(); g.fillStyle = '#a02a1a'; g.beginPath(); g.arc(ex + L * 0.004, ey, L * 0.006, 0, TAU); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(ex + L * 0.004, ey, L * 0.003, 0, TAU); g.fill(); }
  // proue et poupe décorées
  prowSide(g, d, pal, X, Y, L, k, gold);
  // superstructures
  sideDeck(g, d, pal, civ, X, Y, L, k, t);
  // hommes sur le pont
  if (opts.crew !== false && k > 3) crewSide(g, d, civ, X, Y, L, k, t);
  // boucliers au bastingage
  if ((lk.deck || []).includes('boucliers')) { const n = Math.max(5, Math.round(d.len / 2.2)); const r = Math.max(2, Math.min(d.beam * 0.16, 0.55) * k); for (let i = 0; i < n; i++) { const u = 0.14 + i * 0.72 / (n - 1); const cx = X(u), cy = Y(u) + r * 0.2; g.fillStyle = pal.shield[i % pal.shield.length]; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = Math.max(0.5, r * 0.12); g.stroke(); g.fillStyle = '#b8a070'; g.beginPath(); g.arc(cx, cy, r * 0.28, 0, TAU); g.fill(); } }
  // rames (côté visible)
  oarStroke(false);
  // mâts et voiles
  const masts = mastPos(d), H = mastH(d) * k;
  masts.forEach((mx, mi) => {
    const u = mx / d.len + 0.5, bx = X(u), by = Y(u);
    const hh = H * (masts.length === 3 ? [1, 1.08, 0.82][mi] : masts.length === 2 ? [1, 0.82][mi] : 1);
    g.strokeStyle = '#3a2614'; g.lineWidth = Math.max(1.2, d.beam * 0.07 * k); g.beginPath(); g.moveTo(bx, by); g.lineTo(bx, by - hh); g.stroke();
    // haubans
    g.strokeStyle = 'rgba(40,30,20,0.55)'; g.lineWidth = Math.max(0.5, k * 0.06);
    g.beginPath(); g.moveTo(bx, by - hh); g.lineTo(X(Math.min(1, u + 0.35)), Y(Math.min(1, u + 0.35))); g.moveTo(bx, by - hh); g.lineTo(X(Math.max(0, u - 0.3)), Y(Math.max(0, u - 0.3))); g.stroke();
    if (d.sail && opts.sail !== false) sailSide(g, d, pal, civ, bx, by, hh, k, t, mi, masts.length);
    else if (d.sail) { g.fillStyle = shade(pal.sail, -0.2); g.fillRect(bx - d.beam * 0.9 * k, by - hh * 0.92, d.beam * 1.8 * k, Math.max(2, k * 0.5)); }
    // flamme au sommet
    g.fillStyle = CIVS[civ] ? CIVS[civ].flag : '#c83a2a';
    const fl = Math.max(6, k * 3);
    g.beginPath(); g.moveTo(bx, by - hh); g.quadraticCurveTo(bx - fl * 0.5, by - hh - fl * 0.15 + Math.sin(t * 5 + mi) * 2, bx - fl * 1.6, by - hh + Math.sin(t * 4 + mi) * 3); g.lineTo(bx, by - hh + fl * 0.35); g.fill();
    if (civ === 'pirate' && mi === 0) jollyRoger(g, bx, by - hh - fl * 0.2, fl * 1.4, t);
  });
  // beaupré et foc des navires à voiles carrées modernes
  if (lk.hull === 'galion') { const x0 = X(0.97), y0 = Y(0.97), x1 = X(1) + L * 0.16, y1 = Y(1) - L * 0.07; g.strokeStyle = '#3a2614'; g.lineWidth = Math.max(1.2, k * 0.3); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    if (opts.sail !== false && masts.length) { const mx = X(masts[0] / d.len + 0.5), my = Y(masts[0] / d.len + 0.5) - H * 0.8; g.fillStyle = shade(pal.sail, -0.05); g.beginPath(); g.moveTo(mx + k, my); g.lineTo(x1 - k, y1 + k * 0.3); g.lineTo(X(0.94), Y(0.94) - k * 2); g.closePath(); g.fill(); } }
  if (opts.fire) { for (let i = 0; i < 6; i++) { const u = 0.2 + i * 0.12; fireSide(g, X(u), Y(u), L * 0.08 * (0.6 + 0.4 * Math.sin(t * 7 + i)), t + i); } }
  if (haze) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(${opts.hazeCol || '180,190,200'},${haze})`; g.fillRect(-L, -L, L * 2, L * 2); g.globalCompositeOperation = 'source-over'; }
  g.restore();
}
// Silhouettes des soldats sur le pont, selon leur arme et leur peuple.
const SKIN = { egypte: '#8a5a34', hyksos: '#a87850', nubie: '#4a2e1c', peuples_mer: '#c09070', grece: '#c08a60', perse: '#b08060', sparte: '#c08a60', syracuse: '#c08a60', hellenistique: '#c08a60', chine: '#d0a878', wu: '#d0a878', japon: '#d0a878', viking: '#e0b898', danois: '#e0b898', saxon: '#e0b898', francs: '#e0b898', byzance: '#c89a70', corsaire: '#d8a880', pirate: '#b88a60', espagne: '#c89a70', anglais: '#e0b898', hollande: '#e0b898', barbaresque: '#a87850', rebelles: '#8a5a34', egine: '#c08a60', corinthe: '#c08a60', jelling: '#e0b898', portugal: '#c89a70', qin: '#d0a878', hann: '#d0a878', zhao: '#d0a878', wei: '#d0a878', yan: '#d0a878', chu: '#d0a878', qi: '#d0a878' };
const CNC = ['chine', 'wu', 'qin', 'hann', 'zhao', 'wei', 'yan', 'chu', 'qi'];
function crewSide(g, d, civ, X, Y, L, k, t) {
  const list = [];
  for (const [tp, n] of Object.entries(d.troops)) for (let i = 0; i < n; i++) list.push(tp);
  const max = Math.max(2, Math.floor(d.len / 1.5));
  const step = Math.max(1, list.length / max);
  const men = []; for (let i = 0; i < list.length && men.length < max; i += step) men.push(list[Math.floor(i)]);
  const pal = (CIVS[civ] || CIVS[d.civ]).pal, skin = SKIN[civ] || '#c89a70';
  const H = 1.75 * k;
  men.forEach((tp, i) => {
    const u = 0.16 + (i + 0.5) / men.length * 0.68, x = X(u) + Math.sin(i * 7.3) * k * 0.3, y = Y(u) + k * 0.15;
    const bob = Math.sin(t * 1.7 + i) * k * 0.05;
    const body = tp === 'hoplite' || tp === 'huscarl' || tp === 'garde' ? shade(pal.acc3 || '#8a3a2a', 0) : tp.startsWith('arbal') ? '#5a4a3a' : tp === 'samourai' ? '#2a2a2a' : tp === 'mousquetaire' || tp === 'soldat' ? (civ === 'anglais' ? '#b02a1a' : civ === 'espagne' ? '#d8c8a0' : '#2a3a6a') : tp === 'berserker' ? '#6a5040' : ['ji', 'gou', 'ruishi', 'wuzu', 'jiji', 'nu_han'].includes(tp) ? '#3a3632' : tp === 'grenadier' ? (civ === 'anglais' ? '#b02a1a' : '#2a3a6a') : tp === 'epibate' || tp === 'jomsviking' ? shade(pal.acc3 || '#8a3a2a', 0) : pal.acc2 || '#7a6a50';
    g.save(); g.translate(x, y + bob);
    // corps
    g.fillStyle = body; g.beginPath(); g.moveTo(-H * 0.14, 0); g.lineTo(-H * 0.12, -H * 0.62); g.lineTo(H * 0.12, -H * 0.62); g.lineTo(H * 0.14, 0); g.fill();
    // tête
    g.fillStyle = skin; g.beginPath(); g.arc(0, -H * 0.73, H * 0.11, 0, TAU); g.fill();
    // coiffe
    const helm = c => { g.fillStyle = c; g.beginPath(); g.arc(0, -H * 0.76, H * 0.12, Math.PI, 0); g.fill(); };
    switch (tp) {
      case 'hoplite': case 'garde': helm('#b08a3e'); g.fillStyle = '#b02a1a'; g.fillRect(-H * 0.16, -H * 0.98, H * 0.32, H * 0.08); break;
      case 'viking': case 'huscarl': case 'fyrd': { g.fillStyle = '#7a7a80'; g.beginPath(); g.moveTo(-H * 0.12, -H * 0.76); g.lineTo(0, -H * 0.95); g.lineTo(H * 0.12, -H * 0.76); g.fill(); break; }
      case 'berserker': g.fillStyle = '#5a3a20'; g.beginPath(); g.arc(0, -H * 0.78, H * 0.15, Math.PI, 0); g.fill(); break;
      case 'samourai': case 'bushi': helm('#1a1a1a'); g.strokeStyle = '#d8b040'; g.lineWidth = Math.max(1, k * 0.12); g.beginPath(); g.moveTo(-H * 0.12, -H * 0.86); g.lineTo(-H * 0.05, -H * 0.8); g.lineTo(0, -H * 0.84); g.lineTo(H * 0.05, -H * 0.8); g.lineTo(H * 0.12, -H * 0.86); g.stroke();
        // bannière dans le dos
        g.strokeStyle = '#3a2a1a'; g.lineWidth = Math.max(1, k * 0.08); g.beginPath(); g.moveTo(-H * 0.08, -H * 0.5); g.lineTo(-H * 0.08, -H * 1.35); g.stroke(); g.fillStyle = i % 2 ? '#f0ece0' : '#b02a1a'; g.fillRect(-H * 0.08, -H * 1.35, H * 0.2, H * 0.4); break;
      case 'mousquetaire': case 'soldat': g.fillStyle = '#1a1a1a'; g.beginPath(); g.ellipse(0, -H * 0.82, H * 0.2, H * 0.05, 0, 0, TAU); g.fill(); helm('#1a1a1a'); break;
      case 'abordeur': helm(i % 2 ? '#b02a1a' : '#2a2a2a'); break;
      case 'ji': case 'gou': case 'ruishi': case 'jiji': case 'nu_han':      // chignon de côté, cordon rouge
        g.fillStyle = '#1e1a18'; g.beginPath(); g.arc(0, -H * 0.76, H * 0.12, Math.PI, 0); g.fill(); g.beginPath(); g.arc(-H * 0.09, -H * 0.88, H * 0.06, 0, TAU); g.fill();
        if (tp === 'ruishi' || tp === 'jiji') { g.fillStyle = '#b8402a'; g.fillRect(-H * 0.13, -H * 0.36, H * 0.26, H * 0.05); }
        break;
      case 'wuzu': helm('#2a2622'); g.fillStyle = '#3a3632'; g.fillRect(-H * 0.14, -H * 0.72, H * 0.28, H * 0.08); break;   // casque de cuir et camail
      case 'medjay_t': g.fillStyle = '#e8d8a8'; g.fillRect(-H * 0.02, -H * 1.0, H * 0.04, H * 0.18); break;              // plume des Medjay
      case 'epibate': helm('#b08a3e'); break;
      case 'jomsviking': { g.fillStyle = '#6a6a70'; g.beginPath(); g.arc(0, -H * 0.78, H * 0.14, Math.PI, 0); g.fill(); g.fillRect(-H * 0.02, -H * 0.8, H * 0.04, H * 0.12); break; }
      case 'grenadier': g.fillStyle = civ === 'anglais' ? '#b02a1a' : '#2a3a6a'; g.beginPath(); g.moveTo(-H * 0.12, -H * 0.76); g.lineTo(0, -H * 1.05); g.lineTo(H * 0.12, -H * 0.76); g.fill(); break;   // bonnet en mitre
      case 'perse': helm('#e8e0c8'); break;
      case 'archer': case 'archer_elite': case 'frondeur': case 'lancier':
        if (civ === 'egypte') { g.fillStyle = '#e8e0c8'; g.fillRect(-H * 0.13, -H * 0.84, H * 0.26, H * 0.12); g.fillStyle = '#1f6fa8'; g.fillRect(-H * 0.13, -H * 0.8, H * 0.26, H * 0.03); g.fillRect(-H * 0.15, -H * 0.76, H * 0.07, H * 0.2); }
        else if (CNC.includes(civ)) helm('#3a2a2a');
        else if (civ === 'japon') helm('#2a2a2a');
        else helm(shade(skin, -0.5));
        break;
      default: if (tp.startsWith('arbal')) { g.fillStyle = '#8a8a90'; g.beginPath(); g.ellipse(0, -H * 0.8, H * 0.18, H * 0.05, 0, 0, TAU); g.fill(); helm('#8a8a90'); } else helm(shade(skin, -0.5));
    }
    // arme
    g.lineWidth = Math.max(1, k * 0.09); g.lineCap = 'round';
    if (tp.startsWith('archer')) { g.strokeStyle = '#4a3018'; g.beginPath(); g.arc(H * 0.18, -H * 0.55, H * 0.3, -1.2, 1.2); g.stroke(); g.strokeStyle = 'rgba(230,220,200,0.6)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(H * 0.18 + Math.cos(-1.2) * H * 0.3, -H * 0.55 + Math.sin(-1.2) * H * 0.3); g.lineTo(H * 0.05, -H * 0.55); g.lineTo(H * 0.18 + Math.cos(1.2) * H * 0.3, -H * 0.55 + Math.sin(1.2) * H * 0.3); g.stroke(); }
    else if (tp.startsWith('arbal')) { g.strokeStyle = '#4a3018'; g.beginPath(); g.moveTo(0, -H * 0.5); g.lineTo(H * 0.4, -H * 0.56); g.stroke(); g.beginPath(); g.moveTo(H * 0.34, -H * 0.72); g.lineTo(H * 0.36, -H * 0.4); g.stroke(); }
    else if (tp === 'mousquetaire' || tp === 'soldat') { g.strokeStyle = '#3a2a1a'; g.beginPath(); g.moveTo(H * 0.05, -H * 0.3); g.lineTo(H * 0.2, -H * 1.15); g.stroke(); }
    else if (tp === 'frondeur') { g.strokeStyle = '#6a5030'; g.beginPath(); g.moveTo(H * 0.1, -H * 0.6); g.lineTo(H * 0.3 + Math.sin(t * 8 + i) * H * 0.15, -H * 0.9); g.stroke(); }
    else if (tp === 'samourai' || tp === 'bushi') { g.strokeStyle = '#c8c8d0'; g.beginPath(); g.moveTo(H * 0.1, -H * 0.45); g.lineTo(H * 0.42, -H * 0.95); g.stroke(); }
    else if (tp === 'viking' || tp === 'berserker' || tp === 'huscarl' || tp === 'hallebardier') { g.strokeStyle = '#5a4030'; g.beginPath(); g.moveTo(H * 0.12, -H * 0.35); g.lineTo(H * 0.2, -H * 1.0); g.stroke(); g.fillStyle = '#9a9aa0'; g.beginPath(); g.moveTo(H * 0.2, -H * 1.0); g.lineTo(H * 0.36, -H * 0.98); g.lineTo(H * 0.32, -H * 0.84); g.lineTo(H * 0.18, -H * 0.9); g.fill(); }
    else if (tp === 'ji' || tp === 'gou' || tp === 'ruishi' || tp === 'wuzu' || tp === 'jiji') {   // hallebarde-poignard : pointe + lame de côté
      g.strokeStyle = '#5a4030'; g.beginPath(); g.moveTo(H * 0.14, -H * 0.1); g.lineTo(H * 0.18, -H * 1.35); g.stroke();
      g.fillStyle = '#b8b0a0'; g.beginPath(); g.moveTo(H * 0.16, -H * 1.35); g.lineTo(H * 0.18, -H * 1.5); g.lineTo(H * 0.2, -H * 1.35); g.fill();
      g.beginPath(); g.moveTo(H * 0.18, -H * 1.25); g.lineTo(H * 0.42, -H * 1.18); g.lineTo(H * 0.18, -H * 1.16); g.fill(); }
    else if (tp === 'nu_han') { g.strokeStyle = '#4a3018'; g.beginPath(); g.moveTo(0, -H * 0.5); g.lineTo(H * 0.4, -H * 0.56); g.stroke(); g.beginPath(); g.moveTo(H * 0.34, -H * 0.72); g.lineTo(H * 0.36, -H * 0.4); g.stroke(); }
    else if (tp === 'grenadier') { g.fillStyle = '#111'; g.beginPath(); g.arc(H * 0.24, -H * 0.7, H * 0.08, 0, TAU); g.fill(); g.strokeStyle = '#f0a030'; g.beginPath(); g.moveTo(H * 0.24, -H * 0.78); g.lineTo(H * 0.28 + Math.sin(t * 9 + i) * H * 0.04, -H * 0.9); g.stroke(); }
    else if (tp === 'marin' || tp === 'rameur') { }
    else { g.strokeStyle = '#5a4030'; g.beginPath(); g.moveTo(H * 0.14, -H * 0.1); g.lineTo(H * 0.18, -H * 1.3); g.stroke(); g.fillStyle = '#b8b0a0'; g.beginPath(); g.moveTo(H * 0.15, -H * 1.3); g.lineTo(H * 0.18, -H * 1.45); g.lineTo(H * 0.21, -H * 1.3); g.fill(); }
    // bouclier
    if (tp === 'hoplite' || tp === 'garde' || tp === 'lancier' || tp === 'huscarl' || tp === 'viking' || tp === 'fyrd' || tp === 'epibate' || tp === 'jomsviking' || tp === 'medjay_t' || tp === 'wuzu') {
      const sc = tp === 'hoplite' || tp === 'garde' || tp === 'epibate' ? '#b08a3e' : pal.shield ? pal.shield[i % pal.shield.length] : '#8a6a3a';
      g.fillStyle = sc; g.beginPath(); if (civ === 'egypte') { g.moveTo(-H * 0.28, -H * 0.15); g.lineTo(-H * 0.28, -H * 0.55); g.arc(-H * 0.14, -H * 0.55, H * 0.14, Math.PI, 0); g.lineTo(0, -H * 0.15); } else g.arc(-H * 0.06, -H * 0.38, H * 0.24, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = Math.max(0.5, k * 0.05); g.stroke();
    }
    g.restore();
  });
}
function jollyRoger(g, x, y, s, t) { g.fillStyle = '#111'; g.fillRect(x - s * 1.1, y - s * 0.35, s * 1.1, s * 0.7); g.fillStyle = '#eee'; g.beginPath(); g.arc(x - s * 0.55, y - s * 0.08, s * 0.16, 0, TAU); g.fill(); g.strokeStyle = '#eee'; g.lineWidth = s * 0.06; g.beginPath(); g.moveTo(x - s * 0.8, y + s * 0.05); g.lineTo(x - s * 0.3, y + s * 0.25); g.moveTo(x - s * 0.3, y + s * 0.05); g.lineTo(x - s * 0.8, y + s * 0.25); g.stroke(); }
function prowSide(g, d, pal, X, Y, L, k, gold) {
  const p = d.look.prow, G = gold ? '#f0c448' : pal.acc;
  const bx = X(1), by = Y(1), sx = X(0), sy = Y(0);
  g.lineCap = 'round';
  switch (p) {
    case 'lotus': { for (const [x, y, sg] of [[bx, by, 1], [sx, sy, -1]]) { g.strokeStyle = gold ? '#d8a838' : '#5a7a3a'; g.lineWidth = Math.max(2, L * 0.012); g.beginPath(); g.moveTo(x - sg * L * 0.02, y + L * 0.02); g.quadraticCurveTo(x + sg * L * 0.03, y - L * 0.02, x + sg * L * 0.015, y - L * 0.06); g.stroke(); g.fillStyle = gold ? '#f0c448' : '#4a8a4a'; g.beginPath(); g.moveTo(x + sg * L * 0.015, y - L * 0.06); for (let i = -3; i <= 3; i++) g.lineTo(x + sg * L * 0.015 + Math.sin(i * 0.35) * L * 0.035, y - L * 0.06 - Math.cos(i * 0.35) * L * 0.04); g.closePath(); g.fill(); } break; }
    case 'lion': { g.fillStyle = '#e8b840'; g.beginPath(); g.arc(bx - L * 0.01, by - L * 0.005, L * 0.022, 0, TAU); g.fill(); g.fillStyle = '#a8701e'; g.beginPath(); g.arc(bx, by, L * 0.012, 0, TAU); g.fill(); break; }
    case 'oiseau': { for (const [x, y, sg] of [[bx, by, 1], [sx, sy, -1]]) { g.strokeStyle = pal.hull; g.lineWidth = Math.max(2, L * 0.016); g.beginPath(); g.moveTo(x - sg * L * 0.01, y + L * 0.03); g.lineTo(x, y - L * 0.05); g.stroke(); g.fillStyle = pal.acc; g.beginPath(); g.moveTo(x, y - L * 0.05); g.quadraticCurveTo(x + sg * L * 0.02, y - L * 0.08, x + sg * L * 0.045, y - L * 0.06); g.lineTo(x + sg * L * 0.012, y - L * 0.045); g.closePath(); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(x + sg * L * 0.014, y - L * 0.062, Math.max(1, L * 0.003), 0, TAU); g.fill(); } break; }
    case 'dragon': { const c = gold ? '#e0b040' : '#3e6a3a'; g.strokeStyle = c; g.lineWidth = Math.max(2.5, L * 0.016);
      g.beginPath(); g.moveTo(bx - L * 0.02, by + L * 0.01); g.bezierCurveTo(bx + L * 0.03, by - L * 0.03, bx - L * 0.01, by - L * 0.08, bx + L * 0.02, by - L * 0.11); g.stroke();
      g.fillStyle = c; g.beginPath(); g.moveTo(bx + L * 0.01, by - L * 0.12); g.lineTo(bx + L * 0.055, by - L * 0.105); g.lineTo(bx + L * 0.05, by - L * 0.095); g.lineTo(bx + L * 0.02, by - L * 0.095); g.closePath(); g.fill();
      g.fillStyle = '#d8301a'; g.beginPath(); g.moveTo(bx + L * 0.05, by - L * 0.1); g.lineTo(bx + L * 0.07, by - L * 0.09); g.lineTo(bx + L * 0.045, by - L * 0.096); g.fill();
      g.fillStyle = '#ffe080'; g.beginPath(); g.arc(bx + L * 0.03, by - L * 0.108, Math.max(1, L * 0.003), 0, TAU); g.fill();
      g.beginPath(); g.moveTo(sx + L * 0.02, sy + L * 0.01); g.bezierCurveTo(sx - L * 0.03, sy - L * 0.03, sx + L * 0.01, sy - L * 0.07, sx - L * 0.025, sy - L * 0.08); g.strokeStyle = c; g.stroke(); break; }
    case 'spirale': { g.strokeStyle = shade(pal.hull, 0.15); g.lineWidth = Math.max(2, L * 0.014); g.beginPath(); g.moveTo(bx - L * 0.01, by + L * 0.01); g.quadraticCurveTo(bx + L * 0.025, by - L * 0.04, bx, by - L * 0.06); g.arc(bx - L * 0.012, by - L * 0.06, L * 0.012, 0, Math.PI * 1.5, true); g.stroke(); break; }
    case 'tete': { g.fillStyle = gold ? '#e8c050' : '#b8945a'; g.beginPath(); g.ellipse(bx + L * 0.025, by + L * 0.005, L * 0.03, L * 0.01, -0.3, 0, TAU); g.fill(); g.strokeStyle = '#5a3a1a'; g.lineWidth = Math.max(1, L * 0.006); g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + L * 0.12, by - L * 0.05); g.stroke(); break; }
    case 'fer': { g.fillStyle = '#6e6e74'; g.beginPath(); g.moveTo(bx - L * 0.06, by + L * 0.02); g.lineTo(bx + L * 0.015, by - L * 0.04); g.lineTo(bx + L * 0.01, by + L * 0.06); g.closePath(); g.fill(); g.fillStyle = '#9a9aa0'; for (let i = 0; i < 4; i++) g.fillRect(bx - L * 0.05 + i * L * 0.014, by - L * 0.01, Math.max(1, L * 0.004), L * 0.05); break; }
  }
  if ((d.look.deck || []).includes('aphlaston')) { g.strokeStyle = shade(pal.hull, 0.1); g.lineWidth = Math.max(2, L * 0.012); for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(sx + L * 0.02, sy + L * 0.01); g.quadraticCurveTo(sx - L * 0.02, sy - L * 0.03 - i * L * 0.008, sx + L * (0.01 + i * 0.012), sy - L * (0.07 + i * 0.006)); g.stroke(); } }
}
function sideDeck(g, d, pal, civ, X, Y, L, k, t) {
  const deck = d.look.deck || [];
  const yAt = u => Y(u);
  for (const f of deck) {
    switch (f) {
      case 'cabine': { const isCh = d.look.hull === 'jonque'; const u0 = 0.12, u1 = 0.3, h = (isCh ? 3.4 : 2) * k; const y0 = Math.min(yAt(u0), yAt(u1));
        g.fillStyle = isCh ? '#9a3226' : (pal.acc2 || '#e8e0c8'); g.fillRect(X(u0), y0 - h, X(u1) - X(u0), h);
        if (!isCh) { g.fillStyle = pal.acc3 || '#b8402a'; for (let i = 0; i < 6; i++) g.fillRect(X(u0) + i * (X(u1) - X(u0)) / 6, y0 - h, (X(u1) - X(u0)) / 12, h); }
        else { g.fillStyle = '#2c3a3a'; g.beginPath(); g.moveTo(X(u0) - 4, y0 - h); g.quadraticCurveTo((X(u0) + X(u1)) / 2, y0 - h - k, X(u1) + 4, y0 - h); g.lineTo(X(u1), y0 - h - k * 1.2); g.lineTo(X(u0), y0 - h - k * 1.2); g.fill(); }
        break; }
      case 'dais': { const u = 0.62, x = X(u), y0 = yAt(u), h = 3.2 * k; g.fillStyle = '#f0c848'; g.fillRect(x - 3 * k, y0 - h, 6 * k, Math.max(2, k * 0.6)); g.fillStyle = '#1f6fa8'; for (const dx of [-2.6, 2.4]) g.fillRect(x + dx * k, y0 - h, Math.max(1.2, k * 0.25), h); g.fillStyle = '#e8b840'; g.beginPath(); g.arc(x, y0 - h * 0.55, k * 0.9, 0, TAU); g.fill(); break; }
      case 'plateforme': { const u0 = 0.35, u1 = 0.65, h = 2.4 * k, y0 = Math.min(yAt(u0), yAt(u1)); g.fillStyle = shade(pal.deck, -0.15); g.fillRect(X(u0), y0 - h, X(u1) - X(u0), h); g.strokeStyle = pal.acc; g.lineWidth = Math.max(1, k * 0.2); g.strokeRect(X(u0), y0 - h, X(u1) - X(u0), h); break; }
      case 'tours': {
        if (d.look.hull === 'jonque') { const lv = d.len >= 45 ? 3 : 2; for (let i = 0; i < lv; i++) { const w = 0.6 - i * 0.14, u0 = 0.45 - w / 2, u1 = 0.45 + w / 2, base = Math.min(yAt(u0), yAt(u1)) - i * 3.2 * k, h = 3 * k;
          g.fillStyle = i % 2 ? '#b2402e' : '#9a3226'; g.fillRect(X(u0), base - h, X(u1) - X(u0), h);
          g.fillStyle = '#e8c870'; for (let j = 0; j < 8; j++) g.fillRect(X(u0) + (j + 0.3) * (X(u1) - X(u0)) / 8, base - h * 0.7, (X(u1) - X(u0)) / 20, h * 0.4);
          g.fillStyle = '#26302f'; g.beginPath(); g.moveTo(X(u0) - 3 * k, base - h + k * 0.2); g.quadraticCurveTo((X(u0) + X(u1)) / 2, base - h - k * 0.6, X(u1) + 3 * k, base - h + k * 0.2); g.lineTo(X(u1) + 3.4 * k, base - h - k * 0.6); g.quadraticCurveTo((X(u0) + X(u1)) / 2, base - h - k * 1.2, X(u0) - 3.4 * k, base - h - k * 0.6); g.closePath(); g.fill();
          g.strokeStyle = '#d8a838'; g.lineWidth = Math.max(0.8, k * 0.12); g.stroke(); }
          // bannières
          for (let j = 0; j < 4; j++) { const u = 0.15 + j * 0.22, x = X(u), y0 = yAt(u); g.strokeStyle = '#3a2a1a'; g.lineWidth = Math.max(1, k * 0.12); g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 - 9 * k); g.stroke(); g.fillStyle = j % 2 ? '#e8b830' : '#c8302a'; g.beginPath(); g.moveTo(x, y0 - 9 * k); g.lineTo(x - 2.6 * k + Math.sin(t * 3 + j) * k * 0.3, y0 - 8.5 * k); g.lineTo(x - 2.4 * k, y0 - 5.5 * k); g.lineTo(x, y0 - 6 * k); g.fill(); }
        } else { for (const u of [0.28, 0.72]) { const x = X(u), y0 = yAt(u), h = 4 * k; g.fillStyle = shade(pal.deck, 0.05); g.fillRect(x - 2 * k, y0 - h, 4 * k, h); g.fillStyle = shade(pal.deck, -0.3); for (let j = 0; j < 3; j++) g.fillRect(x - 2 * k + j * 1.5 * k, y0 - h - k * 0.6, k * 0.8, k * 0.6); } }
        break; }
      case 'creneaux': { g.fillStyle = shade(pal.hull, -0.1); const n = Math.round(d.len / 1.6); for (let i = 0; i < n; i++) { const u = 0.08 + i * 0.84 / n; g.fillRect(X(u), yAt(u) - 1.3 * k, (X(1) - X(0)) * 0.84 / n * 0.6, 1.3 * k); } g.fillStyle = '#d8b040'; for (let i = 0; i < n; i += 2) { const u = 0.08 + i * 0.84 / n; g.fillRect(X(u), yAt(u) - 0.7 * k, Math.max(1, k * 0.3), Math.max(1, k * 0.25)); } break; }
      case 'peau': { g.fillStyle = '#8a6a44'; g.beginPath(); g.moveTo(X(0.06), yAt(0.06)); g.quadraticCurveTo(X(0.5), yAt(0.5) - 4 * k, X(0.92), yAt(0.92)); g.closePath(); g.fill(); g.strokeStyle = 'rgba(40,24,10,0.6)'; g.lineWidth = Math.max(0.6, k * 0.1); for (let i = 1; i < 9; i++) { const u = 0.06 + i * 0.1; g.beginPath(); g.moveTo(X(u), yAt(u)); g.lineTo(X(u), yAt(u) - 2.5 * k * Math.sin(Math.PI * (u - 0.06) / 0.86)); g.stroke(); } g.fillStyle = '#1a1008'; for (let i = 0; i < 8; i++) { const u = 0.15 + i * 0.09; g.fillRect(X(u), yAt(u) - 1.2 * k, k * 0.7, k * 0.3); } break; }
      case 'paille': { g.fillStyle = '#d8c060'; g.beginPath(); g.moveTo(X(0.08), yAt(0.08)); g.quadraticCurveTo(X(0.5), yAt(0.5) - 3.5 * k, X(0.92), yAt(0.92)); g.closePath(); g.fill(); g.strokeStyle = 'rgba(140,110,40,0.8)'; g.lineWidth = Math.max(0.6, k * 0.08); for (let i = 0; i < 30; i++) { const u = 0.1 + i * 0.027; g.beginPath(); g.moveTo(X(u), yAt(u)); g.lineTo(X(u) + k * 0.6, yAt(u) - 2.6 * k * Math.sin(Math.PI * u)); g.stroke(); }
        for (let i = 0; i < 7; i++) { const u = 0.2 + i * 0.1, x = X(u), y0 = yAt(u) - 2.5 * k; g.fillStyle = '#5a4a2a'; g.fillRect(x - 0.4 * k, y0 - 2 * k, 0.8 * k, 2 * k); g.beginPath(); g.arc(x, y0 - 2.4 * k, 0.5 * k, 0, TAU); g.fill(); } break; }
      case 'fagots': { g.fillStyle = '#9a7a3a'; g.beginPath(); g.moveTo(X(0.12), yAt(0.12)); g.quadraticCurveTo(X(0.5), yAt(0.5) - 3 * k, X(0.88), yAt(0.88)); g.closePath(); g.fill(); g.strokeStyle = '#6a4a1a'; g.lineWidth = Math.max(0.6, k * 0.1); for (let i = 0; i < 20; i++) { const u = 0.15 + i * 0.036; g.beginPath(); g.moveTo(X(u), yAt(u)); g.lineTo(X(u) - k, yAt(u) - 2 * k); g.stroke(); } break; }
      case 'paigan': { g.strokeStyle = '#6a4220'; g.lineWidth = Math.max(2, k * 0.5); for (const u of [0.3, 0.55, 0.78]) { const x = X(u), y0 = yAt(u) - 4 * k; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + 6 * k, y0 - 9 * k); g.stroke(); g.fillStyle = '#3a3a3a'; g.beginPath(); g.arc(x + 6 * k, y0 - 9 * k, k * 0.9, 0, TAU); g.fill(); } break; }
      case 'maku': { g.fillStyle = '#f2ece0'; g.fillRect(X(0.2), yAt(0.5) - 1.6 * k, X(0.8) - X(0.2), 1.6 * k); g.fillStyle = '#1a1a1a'; for (const u of [0.32, 0.5, 0.68]) { g.beginPath(); g.arc(X(u), yAt(0.5) - 0.8 * k, 0.55 * k, 0, TAU); g.fill(); g.fillStyle = '#f2ece0'; g.beginPath(); g.arc(X(u), yAt(0.5) - 0.8 * k, 0.25 * k, 0, TAU); g.fill(); g.fillStyle = '#1a1a1a'; } break; }
      case 'pavois': { g.fillStyle = '#c8a070'; const n = Math.round(d.len / 1.2); for (let i = 0; i < n; i++) { const u = 0.1 + i * 0.8 / n; g.fillRect(X(u), yAt(u) - 1.5 * k, (X(1) - X(0)) * 0.8 / n * 0.85, 1.5 * k); } break; }
      case 'yagura': { const u0 = 0.38, u1 = 0.62, y0 = Math.min(yAt(u0), yAt(u1)), h = 3.4 * k; g.fillStyle = '#2a2a2a'; g.fillRect(X(u0), y0 - h, X(u1) - X(u0), h); g.fillStyle = '#b02a1a'; g.fillRect(X(u0), y0 - h, X(u1) - X(u0), k * 0.5); g.fillStyle = '#5a3a20'; g.beginPath(); g.moveTo(X(u0) - 2 * k, y0 - h); g.lineTo((X(u0) + X(u1)) / 2, y0 - h - 2 * k); g.lineTo(X(u1) + 2 * k, y0 - h); g.fill(); break; }
      case 'siphon': { const x = X(0.95), y0 = yAt(0.95); g.fillStyle = '#b08a3e'; g.fillRect(x - 3 * k, y0 - 1.5 * k, 5 * k, k * 0.8); g.fillStyle = '#e0bc68'; g.beginPath(); g.arc(x + 2 * k, y0 - 1.1 * k, k * 0.5, 0, TAU); g.fill(); break; }
      case 'chateaux': { g.fillStyle = shade(pal.hull, -0.05); const y0 = yAt(0.02); g.fillRect(X(0), y0 - 2 * k, X(0.22) - X(0), 2 * k + L * 0.02); g.fillStyle = '#e0b848'; g.fillRect(X(0), y0 - 2 * k, X(0.22) - X(0), Math.max(1, k * 0.3)); for (let i = 0; i < 4; i++) { g.fillStyle = '#f8e8a0'; g.fillRect(X(0.02) + i * k * 1.4, y0 + k * 0.4, k * 0.8, k * 0.8); } break; }
      case 'mortiers': { for (const u of [0.55, 0.68]) { g.fillStyle = '#2a2a2a'; g.fillRect(X(u) - k, yAt(u) - 1.6 * k, 2 * k, 1.6 * k); } break; }
      case 'catapulte': { const x = X(0.62), y0 = yAt(0.62); g.strokeStyle = '#6a4220'; g.lineWidth = Math.max(1.2, k * 0.3); g.beginPath(); g.moveTo(x - 1.5 * k, y0); g.lineTo(x, y0 - 3 * k); g.lineTo(x + 1.5 * k, y0); g.moveTo(x, y0 - 3 * k); g.lineTo(x + 3 * k, y0 - 4.5 * k); g.stroke(); break; }
      case 'perches': { const x = X(0.92), y0 = yAt(0.92); g.strokeStyle = '#5a3a1a'; g.lineWidth = Math.max(1, k * 0.2); g.beginPath(); g.moveTo(x, y0); g.lineTo(x + 7 * k, y0 - 3 * k); g.stroke(); g.fillStyle = '#e8661a'; g.beginPath(); g.arc(x + 7 * k, y0 - 2.4 * k, k * 0.8, 0, TAU); g.fill(); break; }
      case 'cargaison': { for (let i = 0; i < 5; i++) { const u = 0.3 + i * 0.09; g.fillStyle = i % 2 ? '#8a6a3a' : '#a08050'; g.fillRect(X(u), yAt(u) - 1.4 * k, 1.8 * k, 1.4 * k); } break; }
    }
  }
}
function sailSide(g, d, pal, civ, bx, by, hh, k, t, mi, nm) {
  const rig = d.rig, sw = d.look.sailW || 1, col = pal.sail, col2 = pal.sail2;
  const flap = Math.sin(t * 1.3 + mi) * 0.04;
  if (rig === 'carre') {
    const tall = d.look.hull === 'galion';
    const stack = tall ? 3 : 1;
    const Lpx = d.len * k, lim = Lpx * (nm === 1 ? 0.21 : nm === 2 ? 0.17 : 0.135);
    const wBase = Math.min(d.beam * 2.1 * sw * k, lim);
    const bands = tall ? [[0.16, 0.5, 1], [0.53, 0.8, 0.85], [0.82, 0.97, 0.66]] : [[0.2, 0.88, 1]];
    for (let s = 0; s < stack; s++) {
      const [b0, b1, wf] = bands[s];
      const top = by - hh * b1, bot = by - hh * b0;
      const w = wBase * wf;
      const gr = g.createLinearGradient(bx - w, 0, bx + w, 0); gr.addColorStop(0, shade(col, -0.25)); gr.addColorStop(0.45, shade(col, 0.08)); gr.addColorStop(1, shade(col, -0.15));
      g.fillStyle = gr; g.beginPath(); g.moveTo(bx - w, top); g.lineTo(bx + w, top);
      g.quadraticCurveTo(bx + w * (1.06 + flap), (top + bot) / 2, bx + w * 0.98, bot); g.quadraticCurveTo(bx, bot + (bot - top) * 0.1, bx - w * 0.98, bot); g.quadraticCurveTo(bx - w * (1.04 - flap), (top + bot) / 2, bx - w, top); g.fill();
      g.save(); g.clip();
      if (civ === 'viking' || civ === 'danois') { g.fillStyle = rgba(col2, 0.88); for (let i = -4; i <= 4; i += 2) g.fillRect(bx + i * w / 5, top, w / 5, bot - top + 10); }
      else if (civ === 'egypte') { g.fillStyle = rgba(col2, 0.75); g.fillRect(bx - w, top, w * 2, (bot - top) * 0.1); g.fillRect(bx - w, bot - (bot - top) * 0.12, w * 2, (bot - top) * 0.12); g.fillStyle = 'rgba(31,111,168,0.7)'; g.fillRect(bx - w, top + (bot - top) * 0.1, w * 2, (bot - top) * 0.05); }
      else if ((civ === 'espagne' || civ === 'byzance' || civ === 'saxon' || civ === 'francs') && s === 0) { g.strokeStyle = rgba(col2, 0.85); g.lineWidth = w * 0.12; g.beginPath(); g.moveTo(bx - w * 0.5, top + (bot - top) * 0.2); g.lineTo(bx + w * 0.5, bot - (bot - top) * 0.2); g.moveTo(bx + w * 0.5, top + (bot - top) * 0.2); g.lineTo(bx - w * 0.5, bot - (bot - top) * 0.2); g.stroke(); }
      else if (civ === 'perse' || civ === 'hellenistique') { g.fillStyle = rgba(col2, 0.55); for (let i = 0; i < 4; i++) g.fillRect(bx - w, top + (i + 0.5) * (bot - top) / 4, w * 2, (bot - top) / 10); }
      else if (civ === 'pirate') { g.fillStyle = 'rgba(70,60,40,0.25)'; g.fillRect(bx - w * 0.3, top + (bot - top) * 0.3, w * 0.4, (bot - top) * 0.25); }
      { const vg = g.createLinearGradient(0, top, 0, bot); vg.addColorStop(0, 'rgba(0,0,0,0.2)'); vg.addColorStop(0.4, 'rgba(255,250,235,0.14)'); vg.addColorStop(1, 'rgba(0,0,0,0.25)'); g.fillStyle = vg; g.fillRect(bx - w * 1.2, top, w * 2.4, bot - top + 12);
        g.lineCap = 'round'; for (let f = 0; f < 3; f++) { const fx = bx + (f - 1) * w * 0.55 + Math.sin(t * 0.8 + f) * w * 0.03; g.strokeStyle = 'rgba(0,0,0,0.07)'; g.lineWidth = w * 0.14; g.beginPath(); g.moveTo(fx, top + (bot - top) * 0.05); g.quadraticCurveTo(fx + w * 0.08, (top + bot) / 2, fx - w * 0.02, bot); g.stroke(); } g.lineCap = 'butt'; }
      g.strokeStyle = 'rgba(60,40,20,0.22)'; g.lineWidth = Math.max(0.5, k * 0.08); for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(bx + i * w / 3, top); g.lineTo(bx + i * w / 3 * 1.02, bot); g.stroke(); }
      g.restore();
      g.strokeStyle = '#3a2614'; g.lineWidth = Math.max(1.2, k * 0.25); g.beginPath(); g.moveTo(bx - w * 1.05, top); g.lineTo(bx + w * 1.05, top); g.stroke();
    }
  } else if (rig === 'jonque') {
    const top = by - hh * 0.98, bot = by - hh * 0.36, w0 = Math.min(d.beam * 1.1, d.len * 0.13) * k * sw;
    g.fillStyle = col; g.beginPath(); g.moveTo(bx - w0 * 0.3, top); g.lineTo(bx + w0 * 1.1, top + (bot - top) * 0.08); g.lineTo(bx + w0 * 1.25, bot); g.lineTo(bx - w0 * 0.55, bot); g.closePath(); g.fill();
    g.strokeStyle = shade(col2, -0.1); g.lineWidth = Math.max(1, k * 0.2);
    for (let i = 1; i <= 6; i++) { const tt = i / 7; g.beginPath(); g.moveTo(bx - w0 * (0.3 + 0.25 * tt), top + (bot - top) * tt); g.quadraticCurveTo(bx + w0 * 0.4, top + (bot - top) * tt + k * 0.6, bx + w0 * (1.1 + 0.15 * tt), top + (bot - top) * (0.08 + 0.92 * tt)); g.stroke(); }
  } else { // latine, aurique
    if (rig === 'latine') {
      const yTop = by - hh * 1.15, yBot = by - hh * 0.1, xf = bx + d.len * 0.18 * k, xa = bx - d.len * 0.2 * k;
      g.fillStyle = col; g.beginPath(); g.moveTo(xf, yBot); g.lineTo(xa, yTop); g.quadraticCurveTo(xa + d.len * 0.05 * k, by - hh * 0.4, xa + d.len * 0.02 * k, yBot); g.closePath(); g.fill();
      if (civ === 'barbaresque') { g.save(); g.clip(); g.fillStyle = rgba(col2, 0.55); for (let i = 0; i < 4; i++) g.fillRect(xa - 50 + i * 30 * k / 3, yTop, 6 * k / 3, hh * 1.2); g.restore(); }
      g.strokeStyle = '#3a2614'; g.lineWidth = Math.max(1.2, k * 0.2); g.beginPath(); g.moveTo(xf + 4, yBot + 2); g.lineTo(xa - 2, yTop - 2); g.stroke();
    } else {
      const yTop = by - hh * 0.92, yBot = by - hh * 0.08, xa = bx - d.len * 0.34 * k;
      g.fillStyle = col; g.beginPath(); g.moveTo(bx, yTop); g.lineTo(xa, yTop - hh * 0.1); g.quadraticCurveTo(xa - k * 2, (yTop + yBot) / 2, xa, yBot); g.lineTo(bx, yBot); g.closePath(); g.fill();
      if (mi === 0) { g.fillStyle = shade(col, -0.05); g.beginPath(); g.moveTo(bx + 0.5, yTop); g.lineTo(bx + d.len * 0.5 * k, yBot + hh * 0.05); g.lineTo(bx + 0.5, yBot); g.closePath(); g.fill(); }
      g.strokeStyle = 'rgba(60,40,20,0.3)'; g.lineWidth = 1; g.strokeRect(xa, yTop, bx - xa, yBot - yTop);
    }
  }
}
function fireSide(g, x, y, s, t) {
  for (const [c, kk] of [['rgba(200,40,10,0.85)', 1], ['rgba(255,140,30,0.85)', 0.7], ['rgba(255,230,120,0.9)', 0.38]]) {
    const w = Math.sin(t * 9) * 0.3;
    g.fillStyle = c; g.beginPath(); g.moveTo(x - s * 0.5 * kk, y);
    g.bezierCurveTo(x - s * 0.6 * kk, y - s * 0.9 * kk, x + w * s, y - s * 1.3 * kk, x + w * s * 1.5, y - s * 2.2 * kk);
    g.bezierCurveTo(x + s * 0.3 * kk, y - s * 1.2 * kk, x + s * 0.7 * kk, y - s * 0.6 * kk, x + s * 0.5 * kk, y); g.closePath(); g.fill();
  }
}

// Petite image d'un navire pour les cartes du chantier (mise en cache).
const CARD = new Map();
export function shipCard(type, civ, w = 120, h = 80) {
  const key = type + civ + w + 'x' + h;
  if (CARD.has(key)) return CARD.get(key);
  const cv = document.createElement('canvas'); const dpr = Math.min(2, (globalThis.devicePixelRatio || 1));
  cv.width = w * dpr; cv.height = h * dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const d = SHIPS[type];
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9cc4d8'); gr.addColorStop(0.62, '#d8e4e0'); gr.addColorStop(0.64, '#3e7088'); gr.addColorStop(1, '#1e4458');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  // la taille à l'écran suit (un peu) la vraie longueur
  const px = clamp(46 + d.len * 1.3, 56, w * 0.92);
  drawShipSide(g, type, civ, w / 2, h * 0.66, px, 1.2, { sail: true });
  g.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 6; i++) g.fillRect(w * (0.1 + i * 0.15), h * 0.7 + (i % 2) * 5, 10, 1);
  CARD.set(key, cv);
  return cv;
}

// =================================================================================================================
// VUE DE LA BATAILLE
// =================================================================================================================
export function createNavRenderer(canvas) {
  const g = canvas.getContext('2d');
  let layers = null, map = null;
  const cam = { x: 0, y: 0, z: 1, fit: 1 };
  let W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    // ne retailler le canvas que si sa taille change : le retailler l'efface (sinon : un éclair noir à chaque mise à jour des boutons)
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    if (map) { cam.fit = Math.min(W / map.w, H / (map.h * TILT)); clampCam(); }
  }
  let edges = null;
  function edgeCols() {
    if (edges) return edges;
    const c = document.createElement('canvas'); c.width = 1; c.height = 3; const x = c.getContext('2d', { willReadFrequently: true });
    const avg = (y, h) => { x.clearRect(0, 0, 1, 3); x.drawImage(layers.water, 0, y, layers.W, h, 0, 0, 1, 1); x.drawImage(layers.land, 0, y + 40, layers.W, h, 0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})`; };
    edges = { top: avg(0, 30), bot: avg(layers.H - 30, 30), mid: avg(layers.H / 2 - 20, 40) };
    return edges;
  }
  function setMap(m) { map = m; edges = null; layers = paintMap(m); resize(); resetView(); }
  function resetView() { if (!map) return; cam.fit = Math.min(W / map.w, H / (map.h * TILT)); cam.z = cam.fit * 0.98; cam.x = map.w / 2; cam.y = map.h / 2; }
  function clampCam() { if (!map) return; cam.z = clamp(cam.z, cam.fit * 0.8, 6); const hw = W / 2 / cam.z, hh = H / 2 / cam.z / TILT; cam.x = clamp(cam.x, Math.min(hw, map.w / 2), Math.max(map.w - hw, map.w / 2)); cam.y = clamp(cam.y, Math.min(hh, map.h / 2), Math.max(map.h - hh, map.h / 2)); }
  const toScreen = (x, y) => [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z * TILT + H / 2];
  const toWorld = (sx, sy) => [(sx - W / 2) / cam.z + cam.x, (sy - H / 2) / cam.z / TILT + cam.y];
  function zoomAt(f, sx, sy) { const [wx, wy] = toWorld(sx, sy); cam.z *= f; clampCam(); const [nx, ny] = toWorld(sx, sy); cam.x += wx - nx; cam.y += wy - ny; clampCam(); }
  function pan(dx, dy) { cam.x -= dx / cam.z; cam.y -= dy / cam.z / TILT; clampCam(); }
  function focus(x, y, z) { cam.x = x; cam.y = y; if (z) cam.z = z; clampCam(); }

  // view : { B, now, sel (id), zone (bool), ghost {type,x,y,ok}, paths, hideFoes, myTeam }
  function draw(view) {
    const B = view.B; if (!B || !layers) return;
    const now = view.now / 1000;
    const z = cam.z;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#0a1622'; g.fillRect(0, 0, W, H);
    const [ox, oy] = toScreen(0, 0);
    const sc = z / layers.res;
    // Au-delà du bord de la carte : la rive continue (couleur moyenne du bord), assombrie vers l'écran.
    { const mw = map.w * z, mh = map.h * z * TILT, e = edgeCols();
      const band = (y0, y1, col, up) => { const gr = g.createLinearGradient(0, up ? y1 : y0, 0, up ? y0 : y1); gr.addColorStop(0, col); gr.addColorStop(1, '#0a1622'); g.fillStyle = gr; g.fillRect(0, y0, W, y1 - y0); };
      if (oy > 0) band(0, oy + mh / 2, e.top, true);
      if (oy + mh < H) band(oy + mh / 2, H, e.bot, false);
      if (ox > 0) { g.fillStyle = e.mid; g.fillRect(0, oy, ox + 1, mh); }
      if (ox + mw < W) { g.fillStyle = e.mid; g.fillRect(ox + mw - 1, oy, W - ox - mw + 1, mh); } }
    g.imageSmoothingEnabled = true;
    g.drawImage(layers.water, ox, oy, layers.W * sc, layers.H * sc);
    // vagues
    const pat = g.createPattern(waveTile(), 'repeat');
    const drift = now * (6 + B.wind.f * 18);
    g.save(); g.beginPath(); g.rect(ox, oy, map.w * z, map.h * z * TILT); g.clip();
    g.globalAlpha = 0.55 + B.wind.f * 0.4;
    for (const [k, sp] of [[1, 1], [1.7, 0.6]]) {
      const m = new DOMMatrix([z * k * 0.5, 0, 0, z * k * 0.5 * TILT, ox + Math.cos(B.wind.a) * drift * sp * z, oy + Math.sin(B.wind.a) * drift * sp * z * TILT]);
      pat.setTransform(m); g.fillStyle = pat; g.fillRect(ox, oy, map.w * z, map.h * z * TILT);
    }
    g.globalAlpha = 1; g.restore();
    g.drawImage(layers.land, ox, oy - 40 * sc, layers.W * sc, (layers.H + 40) * sc);
    // zone de déploiement
    if (view.zone) {
      const zw = map.w * 0.26;
      const [x1] = toScreen(zw, 0); g.fillStyle = 'rgba(80,150,255,0.10)'; g.fillRect(ox, oy, x1 - ox, map.h * z * TILT);
      g.strokeStyle = 'rgba(140,190,255,0.7)'; g.setLineDash([8, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(x1, oy); g.lineTo(x1, oy + map.h * z * TILT); g.stroke(); g.setLineDash([]);
      const [x2] = toScreen(map.w - zw, 0); g.fillStyle = 'rgba(255,90,70,0.07)'; g.fillRect(x2, oy, map.w * z - (x2 - ox), map.h * z * TILT);
    }
    // chaînes de fer
    for (const ch of B.chains) if (ch.hp > 0) { const [a1, b1] = toScreen(ch.x, ch.y0), [a2, b2] = toScreen(ch.x, ch.y1); g.strokeStyle = '#2a2a2e'; g.lineWidth = Math.max(2, z * 1.5); g.setLineDash([z * 3, z * 2]); g.beginPath(); g.moveTo(a1, b1); g.lineTo(a2, b2); g.stroke(); g.setLineDash([]); for (let y = ch.y0 + 20; y < ch.y1; y += 40) { const [fx, fy] = toScreen(ch.x, y); g.fillStyle = '#6a4a2a'; g.fillRect(fx - z * 3, fy - z * 1.5, z * 6, z * 3); } }
    // forts
    for (const f of B.forts) fortDraw(g, f, toScreen, z, now);
    // sillages et halos
    const ships = B.ships.filter(s => s.state !== 'sunk' && !(view.hideFoes && s.team !== 0));
    for (const s of ships) {
      if (s.state !== 'ok') continue;
      const [sx, sy] = toScreen(s.x, s.y);
      if (sx < -200 || sy < -200 || sx > W + 200 || sy > H + 200) continue;
      const v = Math.abs(s.v), zz = z * visOf(s.type);
      const c = Math.cos(s.a), sn = Math.sin(s.a), L = SHIPS[s.type].len * zz, Bw = SHIPS[s.type].beam * zz;
      const P = (fx, fy) => [sx + (c * fx - sn * fy), sy + (sn * fx + c * fy) * TILT];
      if (v > 0.6) { // sillage : un V d'écume qui s'élargit derrière le navire
        const len = L * Math.min(0.9, 0.25 + v * 0.06), a = clamp(v / 9, 0.06, 0.26);
        for (const sd of [-1, 1]) {
          const p0 = P(L * 0.42, sd * Bw * 0.45), p1 = P(-L * 0.2, sd * Bw * 0.9), p2 = P(-L * 0.5 - len, sd * (Bw * 1.1 + len * 0.45));
          const gr = g.createLinearGradient(p0[0], p0[1], p2[0], p2[1]); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
          g.strokeStyle = gr; g.lineWidth = Math.max(1, zz * 0.9); g.beginPath(); g.moveTo(p0[0], p0[1]); g.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]); g.stroke();
        }
        const q0 = P(-L * 0.45, 0), q1 = P(-L * 0.5 - len * 0.8, 0);
        const gr = g.createLinearGradient(q0[0], q0[1], q1[0], q1[1]); gr.addColorStop(0, `rgba(230,245,250,${a * 0.9})`); gr.addColorStop(1, 'rgba(230,245,250,0)');
        g.strokeStyle = gr; g.lineWidth = Math.max(2, Bw * 0.7); g.lineCap = 'round'; g.beginPath(); g.moveTo(q0[0], q0[1]); g.lineTo(q1[0], q1[1]); g.stroke(); g.lineCap = 'butt';
        const bw = P(L * 0.47, 0); g.fillStyle = `rgba(255,255,255,${a * 0.8})`; g.beginPath(); g.ellipse(bw[0], bw[1], Math.max(1, Bw * 0.3), Math.max(1, Bw * 0.2), 0, 0, TAU); g.fill();
      }
      // halo de camp
      g.strokeStyle = s.derelict ? 'rgba(180,180,180,0.4)' : rgba(TEAM_COL[s.team], s.id === view.sel ? 0.95 : 0.35);
      g.lineWidth = s.id === view.sel ? 2.5 : 1.2;
      g.beginPath(); g.ellipse(sx, sy, L * 0.6 + 4, Bw * 1.3 + 4, Math.atan2(sn * TILT, c), 0, TAU); g.stroke();
    }
    // navires, du fond vers l'avant
    ships.sort((a, b) => a.y - b.y);
    for (const s of ships) drawShipLive(s, B, now, view);
    // passerelles d'abordage
    for (const s of ships) for (const l of s.links) if (l.kind === 'grip' && s.id < l.id) { const o = B.ships.find(x => x.id === l.id); if (!o) continue; const [ax, ay] = toScreen(s.x, s.y), [bx, by] = toScreen(o.x, o.y); g.strokeStyle = 'rgba(70,50,30,0.9)'; g.lineWidth = Math.max(1, z * 0.6); for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(ax + k * z * 4, ay - z * 2); g.lineTo(bx + k * z * 4, by - z * 2); g.stroke(); } }
    // projectiles
    projDraw(B, now, view);
    // effets
    fxDraw(B, now, view);
    // chemins tracés (placement)
    if (view.paths) for (const p of view.paths) { g.strokeStyle = 'rgba(255,225,80,0.9)'; g.lineWidth = 2.5; g.setLineDash([6, 5]); g.beginPath(); p.pts.forEach((q, i) => { const [x, y] = toScreen(q[0], q[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.setLineDash([]); const q = p.pts[p.pts.length - 1]; if (q) { const [x, y] = toScreen(q[0], q[1]); g.fillStyle = '#ffe14d'; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); } }
    if (view.ghost) { const gh = view.ghost, d = SHIPS[gh.type]; const [sx, sy] = toScreen(gh.x, gh.y); const zv = z * visOf(gh.type), sp = shipSprite(gh.type, gh.civ, 0, zv, d.sail > 0, 1); g.globalAlpha = 0.65; g.drawImage(sp.cv, sx - sp.ox * zv / sp.zb, sy - sp.oy * zv / sp.zb, sp.cv.width * zv / sp.zb, sp.cv.height * zv / sp.zb); g.globalAlpha = 1; g.strokeStyle = gh.ok ? 'rgba(120,255,140,0.9)' : 'rgba(255,80,60,0.9)'; g.lineWidth = 2; g.beginPath(); g.ellipse(sx, sy, d.len * 0.62 * zv + 3, (d.beam * 1.4 + 4) * zv * TILT, 0, 0, TAU); g.stroke(); }
    // repères d'ordre
    if (view.marks) for (const m of view.marks) { const u = (performance.now() - m.t) / 900; if (u > 1) continue; const [mx, my] = toScreen(m.x, m.y); g.strokeStyle = m.col; g.globalAlpha = 1 - u; g.lineWidth = 3; g.beginPath(); g.ellipse(mx, my, 26 * (1 - u) + 6, (26 * (1 - u) + 6) * TILT, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    // brume / nuit
    if (B.vis < 500) visOverlay(B, now);
    if (B.weather === 'tempete' || B.weather === 'grele') weatherOverlay(B, now);
  }

  function drawShipLive(s, B, now, view) {
    const z = cam.z * visOf(s.type), [sx, sy] = toScreen(s.x, s.y), d = SHIPS[s.type];
    if (sx < -250 || sy < -250 || sx > W + 250 || sy > H + 300) return;
    const windSide = Math.sin(B.wind.a - s.a) >= 0 ? 1 : -1;
    const sink = s.state === 'sinking' ? clamp(s.sinkT / 6, 0, 1) : 0;
    let civ = s.civ;
    if (s.disguised && s.team === 1 && view.myTeam === 0) civ = B.teams[0].civ;   // faux pavillon / brûlot déguisé
    const sp = shipSprite(s.type, civ, s.a, z, s.sailUp && s.sailDmg < 0.8, windSide);
    const k = z / sp.zb;
    const dx = sx - sp.ox * k, dy = sy - sp.oy * k + sink * d.beam * z * 2;
    if (sink) { g.save(); g.globalAlpha = 1 - sink * 0.85; g.beginPath(); g.rect(dx - 10, dy - 10, sp.cv.width * k + 20, sp.oy * k + (1 - sink) * d.beam * z * 3 + 10); g.clip(); }
    // rames
    if (d.look.oars && !s.derelict && s.state === 'ok' && !s.sailUp) oarsDraw(s, sx, sy, z, now);
    g.drawImage(sp.cv, dx, dy, sp.cv.width * k, sp.cv.height * k);
    // assombrissement selon les dégâts
    const dmg = 1 - s.hull / s.hullMax;
    if (s.derelict) { g.fillStyle = 'rgba(30,30,30,0.0)'; }
    // hommes à bord
    if (z > 0.8 && s.state === 'ok') crewDraw(s, sx, sy, z, now);
    if (sink) g.restore();
    // pavillon (camp) au mât principal
    if (s.state === 'ok') {
      const hh = mastH(d) * UP * z, fl = Math.max(5, z * 4);
      const mx = (mastPos(d)[0] || 0), bx = sx + Math.cos(s.a) * mx * z, by = sy + Math.sin(s.a) * mx * z * TILT - (d.look.masts ? hh : 3 * z * UP + 4);
      const wa = B.wind.a, wv = Math.sin(now * 6 + s.id) * 0.25;
      const col = s.derelict ? '#888' : s.disguised && s.team === 1 ? TEAM_COL[0] : TEAM_COL[s.team];
      g.fillStyle = col; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(wa + wv) * fl * 2.2, by + Math.sin(wa + wv) * fl * TILT * 1.6 + 2); g.lineTo(bx, by + fl * 0.8); g.fill();
      if (s.isFlag) { g.fillStyle = '#ffd34a'; g.font = `${Math.max(10, z * 6)}px serif`; g.textAlign = 'center'; g.fillText('★', bx, by - 3); }
    }
    // feu et fumée
    if (s.fire > 0 && s.state === 'ok') fireOn(s, sx, sy, z, now);
    if (dmg > 0.5 && s.state === 'ok') { g.fillStyle = `rgba(40,40,40,${(dmg - 0.5) * 0.5})`; for (let i = 0; i < 3; i++) { const t = (now * 0.5 + i / 3 + s.id * 0.1) % 1; g.beginPath(); g.arc(sx + Math.cos(B.wind.a) * t * 40 * z, sy - t * 25 * z + Math.sin(B.wind.a) * t * 20 * z * TILT, (2 + t * 8) * z, 0, TAU); g.fill(); } }
    // barre de vie
    if (s.state === 'ok' && (dmg > 0.02 || s.id === view.sel) && z > 0.35) {
      const w = Math.max(18, d.len * z * 0.8), yb = sy - (mastH(d) * UP + 8) * z - 6;
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(sx - w / 2 - 1, yb - 1, w + 2, 6);
      g.fillStyle = s.hull / s.hullMax > 0.5 ? '#6ad26a' : s.hull / s.hullMax > 0.25 ? '#e8c040' : '#e04a3a'; g.fillRect(sx - w / 2, yb, w * s.hull / s.hullMax, 2.5);
      const men = s.troops.filter(t => t.team === s.team).length + s.crew, menMax = s.crewMax + Object.values(d.troops).reduce((a, b) => a + b, 0);
      g.fillStyle = '#9ac8ff'; g.fillRect(sx - w / 2, yb + 2.8, w * clamp(men / menMax, 0, 1), 1.8);
      if (s.troops.some(t => t.team !== s.team)) { g.fillStyle = '#ff6040'; g.font = 'bold 11px system-ui'; g.textAlign = 'center'; g.fillText('⚔', sx, yb - 3); }
      if (s.aground > 0) { g.fillStyle = '#ffd060'; g.font = '11px system-ui'; g.textAlign = 'center'; g.fillText('échoué', sx, yb - 3); }
      if (s.derelict) { g.fillStyle = '#ccc'; g.font = '11px system-ui'; g.textAlign = 'center'; g.fillText('à la dérive', sx, yb - 3); }
    }
  }
  function oarsDraw(s, sx, sy, z, now) {
    const d = SHIPS[s.type], n = Math.min(d.look.oars, 16), prof = PROF[d.look.hull] || PROF.clinker;
    const c = Math.cos(s.a), sn = Math.sin(s.a);
    g.strokeStyle = 'rgba(120,90,50,0.9)'; g.lineWidth = Math.max(0.8, z * 0.25);
    const ph = s.oarPhase, broken = s.oarDmg > 0;
    for (let i = 0; i < n; i++) {
      const u = 0.22 + i * 0.56 / Math.max(1, n - 1), lx = (u - 0.5) * d.len, hw = prof(u) * d.beam / 2;
      for (const sd of [-1, 1]) {
        if (broken && (i + (sd > 0 ? 1 : 0)) % 2) continue;
        const sw = Math.sin(ph * 2.2) * 0.45, len = d.beam * 0.75 + 1.5;
        const ex = lx - Math.sin(sw) * len * 0.8, ey = sd * (hw + Math.cos(sw) * len);
        const p0x = sx + (c * lx - sn * sd * hw) * z, p0y = sy + (sn * lx + c * sd * hw) * z * TILT;
        const p1x = sx + (c * ex - sn * ey) * z, p1y = sy + (sn * ex + c * ey) * z * TILT;
        g.beginPath(); g.moveTo(p0x, p0y); g.lineTo(p1x, p1y); g.stroke();
      }
    }
  }
  function crewDraw(s, sx, sy, z, now) {
    const slots = deckSlots(s.type), c = Math.cos(s.a), sn = Math.sin(s.a);
    const n = Math.min(slots.length, s.troops.length + Math.min(s.crew, Math.max(0, slots.length - s.troops.length)));
    const r = Math.max(0.8, z * 0.33);
    const lift = freeboard(s.d) * 0 ;
    for (let i = 0; i < n; i++) {
      const [lx, ly] = slots[i];
      const px = sx + (c * lx - sn * ly) * z, py = sy + (sn * lx + c * ly) * z * TILT - r;
      let col;
      if (i < s.troops.length) { const t = s.troops[i]; col = TEAM_COL[t.team]; const T = TROOPS[t.t]; if (T.r && T.r.rg >= 60) col = t.team === 0 ? '#8ab8ff' : '#ff9a7a'; }
      else col = s.team === 0 ? '#c8d4e0' : '#e0c8b8';
      const bob = (i < s.troops.length && s.troops.some(t => t.team !== s.team)) ? Math.sin(now * 12 + i) * r * 0.6 : 0;
      g.fillStyle = col; g.beginPath(); g.arc(px, py + bob, r * 0.75, 0, TAU); g.fill();
      if (bob && Math.sin(now * 7 + i * 2.3) > 0.93) { g.strokeStyle = 'rgba(255,240,180,0.95)'; g.lineWidth = Math.max(1, r * 0.25); g.beginPath(); for (let k = 0; k < 3; k++) { const aa = k * 2.1 + now * 5; g.moveTo(px, py - r); g.lineTo(px + Math.cos(aa) * r * 1.6, py - r + Math.sin(aa) * r * 1.6); } g.stroke(); }
      if (z > 2) { g.fillStyle = 'rgba(232,200,160,0.9)'; g.beginPath(); g.arc(px, py - r * 0.35 + bob, r * 0.4, 0, TAU); g.fill(); }
    }
  }
  function fireOn(s, sx, sy, z, now) {
    const n = Math.ceil(s.fire / 12), d = SHIPS[s.type], c = Math.cos(s.a), sn = Math.sin(s.a);
    for (let i = 0; i < n; i++) {
      const lx = ((i * 0.37 + s.id * 0.13) % 1 - 0.5) * d.len * 0.8, ly = (((i * 0.61) % 1) - 0.5) * d.beam * 0.6;
      const px = sx + (c * lx - sn * ly) * z, py = sy + (sn * lx + c * ly) * z * TILT;
      const sz = (2 + s.fire / 25) * z * (0.8 + 0.3 * Math.sin(now * 9 + i * 2));
      fireSide(g, px, py, sz, now + i);
    }
    // fumée
    for (let i = 0; i < 4; i++) { const t = (now * 0.35 + i / 4 + s.id * 0.07) % 1; g.fillStyle = `rgba(30,28,26,${0.35 * (1 - t) * s.fire / 100})`; g.beginPath(); g.arc(sx + Math.cos(s._wa || 0) * t * 60 * z, sy - t * 50 * z, (3 + t * 14) * z, 0, TAU); g.fill(); }
    // lueur
    const gr = g.createRadialGradient(sx, sy, 0, sx, sy, d.len * z); gr.addColorStop(0, `rgba(255,140,40,${0.25 * s.fire / 100})`); gr.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gr; g.beginPath(); g.arc(sx, sy, d.len * z, 0, TAU); g.fill();
  }
  function projDraw(B, now, view) {
    const t = B.t + (view.alpha || 0) / 20;
    for (const p of B.proj) {
      if (t < p.t0 || t > p.t1) continue;
      const u = (t - p.t0) / (p.t1 - p.t0);
      const x = p.x0 + (p.x1 - p.x0) * u, y = p.y0 + (p.y1 - p.y0) * u;
      const dist = Math.hypot(p.x1 - p.x0, p.y1 - p.y0);
      const hArc = (p.k === 'balle' || p.k === 'boulet' || p.k === 'mitraille' ? 0.03 : p.arc ? 0.35 : 0.18) * dist;
      const zh = 4 * hArc * u * (1 - u) + 2;
      const [sx, sy] = toScreen(x, y);
      const yy = sy - zh * UP * cam.z;
      const z = cam.z;
      switch (p.k) {
        case 'fleche': case 'carreau': case 'javelot': {
          const ux = (p.x1 - p.x0) / dist, uy = (p.y1 - p.y0) / dist, vz = 4 * hArc * (1 - 2 * u) / dist;
          const l = (p.k === 'javelot' ? 3 : 2) * z + 2;
          g.strokeStyle = p.fire ? '#ffb040' : p.k === 'carreau' ? '#3a2a1a' : '#2a1e14'; g.lineWidth = Math.max(0.8, z * 0.25);
          g.beginPath(); g.moveTo(sx - ux * l, yy - uy * l * TILT + vz * l * UP); g.lineTo(sx, yy); g.stroke(); break;
        }
        case 'pierre': g.fillStyle = '#6a6a6a'; g.fillRect(sx - 1, yy - 1, 2, 2); break;
        case 'balle': g.fillStyle = '#ddd'; g.fillRect(sx - 0.7, yy - 0.7, 1.4, 1.4); break;
        case 'boulet': g.fillStyle = '#111'; g.beginPath(); g.arc(sx, yy, Math.max(1.3, z * 0.5), 0, TAU); g.fill(); break;
        case 'mitraille': g.fillStyle = '#222'; for (let k = 0; k < 4; k++) g.fillRect(sx + (k - 2) * z * 0.8, yy + ((k * 7) % 3 - 1) * z * 0.8, 1.2, 1.2); break;
        case 'boulet_pierre': g.fillStyle = '#7a7266'; g.beginPath(); g.arc(sx, yy, Math.max(1.6, z * 0.9), 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(sx, sy, z, z * 0.5, 0, 0, TAU); g.fill(); break;
        case 'pot_feu': g.fillStyle = '#ff8a2a'; g.beginPath(); g.arc(sx, yy, Math.max(1.6, z * 0.8), 0, TAU); g.fill(); g.fillStyle = 'rgba(255,160,40,0.3)'; g.beginPath(); g.arc(sx, yy, Math.max(3, z * 2), 0, TAU); g.fill(); break;
        case 'bombe': g.fillStyle = '#111'; g.beginPath(); g.arc(sx, yy, Math.max(2, z * 1.2), 0, TAU); g.fill(); g.fillStyle = '#ffd040'; g.fillRect(sx + z, yy - z * 1.5, 1.5, 1.5); break;
      }
    }
  }
  function fxDraw(B, now, view) {
    const t = B.t + (view.alpha || 0) / 20, z = cam.z;
    for (const f of B.fx) {
      if (t < f.t0 || t > f.t1) continue;
      const u = (t - f.t0) / (f.t1 - f.t0);
      const [sx, sy] = toScreen(f.x, f.y);
      switch (f.k) {
        case 'jump': { // un abordeur saute d'un bord à l'autre, en arc
          const a = B.ships.find(x => x.id === f.sid), b = B.ships.find(x => x.id === f.oid); if (!a || !b) break;
          const dx = b.x - a.x, dy = b.y - a.y, dd = Math.hypot(dx, dy) || 1, ux = dx / dd, uy = dy / dd, side = (f.n - 3) * 0.12;
          const lat = (q, k) => [q.x + (-uy) * q.d.len * side * k, q.y + ux * q.d.len * side * k];
          const [ax, ay] = lat(a, 1), [bx2, by2] = lat(b, 1);
          const x0 = ax + ux * a.d.beam * 0.25, y0 = ay + uy * a.d.beam * 0.25, x1 = bx2 - ux * b.d.beam * 0.15, y1 = by2 - uy * b.d.beam * 0.15;
          const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
          const [px, py] = toScreen(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e), hop = Math.sin(u * Math.PI) * (4 + dd * 0.08) * z * UP;
          const r = Math.max(1.6, z * 0.7);
          g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(px, py, r, r * 0.5, 0, 0, TAU); g.fill();
          g.fillStyle = TEAM_COL[f.team]; g.beginPath(); g.ellipse(px, py - hop - r, r * 0.7, r, 0, 0, TAU); g.fill();
          g.fillStyle = '#e8c8a0'; g.beginPath(); g.arc(px, py - hop - r * 2.2, r * 0.55, 0, TAU); g.fill();
          if (f.melee) { g.strokeStyle = '#e8e8f0'; g.lineWidth = Math.max(1, r * 0.3); g.beginPath(); g.moveTo(px + r * 0.6, py - hop - r * 1.4); g.lineTo(px + r * 1.6, py - hop - r * 2.8); g.stroke(); }
          break;
        }
        case 'splash': g.strokeStyle = `rgba(255,255,255,${0.8 * (1 - u)})`; g.lineWidth = 1.2; g.beginPath(); g.ellipse(sx, sy, (2 + u * f.r * 1.5) * z, (2 + u * f.r * 1.5) * z * TILT, 0, 0, TAU); g.stroke(); if (u < 0.4) { g.fillStyle = `rgba(255,255,255,${0.7 * (1 - u / 0.4)})`; g.fillRect(sx - z, sy - (6 * u / 0.4) * z, 2 * z, 6 * z * u / 0.4); } break;
        case 'hit': g.fillStyle = `rgba(110,80,40,${1 - u})`; for (let k = 0; k < 5; k++) { const a = k * 1.3 + f.t0; g.fillRect(sx + Math.cos(a) * u * 10 * z, sy + Math.sin(a) * u * 8 * z - u * 6 * z, 1.5, 1.5); } break;
        case 'fireburst': g.fillStyle = `rgba(255,150,40,${0.8 * (1 - u)})`; g.beginPath(); g.arc(sx, sy, (3 + u * 10) * z, 0, TAU); g.fill(); break;
        case 'boom': { g.fillStyle = `rgba(255,200,80,${0.8 * (1 - u)})`; g.beginPath(); g.arc(sx, sy, (4 + u * f.r) * z, 0, TAU); g.fill(); g.fillStyle = `rgba(60,55,50,${0.5 * (1 - u)})`; g.beginPath(); g.arc(sx, sy - u * 10 * z, (6 + u * f.r * 1.2) * z, 0, TAU); g.fill(); break; }
        case 'smoke': { const d = u * 22; g.fillStyle = `rgba(230,230,225,${0.65 * (1 - u)})`; g.beginPath(); g.arc(sx + Math.cos(f.a) * d * z, sy + Math.sin(f.a) * d * z * TILT - u * 8 * z, (2.5 + u * 9) * z, 0, TAU); g.fill(); if (u < 0.12) { g.fillStyle = 'rgba(255,220,120,0.9)'; g.beginPath(); g.arc(sx, sy, 2.2 * z, 0, TAU); g.fill(); } break; }
        case 'ram': g.strokeStyle = `rgba(255,255,255,${1 - u})`; g.lineWidth = 2; g.beginPath(); g.arc(sx, sy, (3 + u * f.r) * z, 0, TAU); g.stroke(); g.fillStyle = `rgba(120,80,40,${1 - u})`; for (let k = 0; k < 8; k++) { const a = k * 0.8; g.fillRect(sx + Math.cos(a) * u * f.r * z, sy + Math.sin(a) * u * f.r * z * TILT - u * 10 * z, 2, 2); } break;
        case 'splinters': g.fillStyle = `rgba(140,100,50,${1 - u})`; for (let k = 0; k < 10; k++) { const a = k * 0.63; g.fillRect(sx + Math.cos(a) * u * f.r * z, sy + Math.sin(a) * u * f.r * z * TILT, 1.5, 1.5); } break;
        case 'sinkfoam': g.strokeStyle = `rgba(255,255,255,${0.5 * (1 - u)})`; g.lineWidth = 1.5; for (let k = 0; k < 3; k++) { const r = (f.r * (0.3 + u * 1.2 + k * 0.3)) * z; g.beginPath(); g.ellipse(sx, sy, r, r * TILT * 0.6, 0, 0, TAU); g.stroke(); } break;
        case 'flame': { const [ex, ey] = toScreen(f.x1, f.y1); const gr = g.createLinearGradient(sx, sy, ex, ey); gr.addColorStop(0, `rgba(255,240,140,${1 - u})`); gr.addColorStop(0.5, `rgba(255,120,30,${0.9 * (1 - u)})`); gr.addColorStop(1, `rgba(200,40,10,${0.5 * (1 - u)})`); g.strokeStyle = gr; g.lineWidth = Math.max(3, z * 3); g.lineCap = 'round'; g.beginPath(); g.moveTo(sx, sy - 3 * z); g.quadraticCurveTo((sx + ex) / 2, (sy + ey) / 2 - 12 * z, ex, ey); g.stroke(); break; }
        case 'paigan': { g.strokeStyle = `rgba(90,60,30,${1 - u})`; g.lineWidth = Math.max(2, z); g.beginPath(); g.moveTo(sx, sy - 20 * z * (1 - u)); g.lineTo(sx, sy); g.stroke(); g.strokeStyle = `rgba(255,255,255,${1 - u})`; g.beginPath(); g.arc(sx, sy, (3 + u * 12) * z, 0, TAU); g.stroke(); break; }
      }
    }
  }
  function fortDraw(g2, f, ts, z, now) {
    const [sx, sy] = ts(f.x, f.y), s = Math.max(10, 16 * z);
    g2.fillStyle = 'rgba(0,0,0,0.3)'; g2.fillRect(sx - s * 0.5 + 4, sy - s * 0.1, s * 1.1, s * 0.4);
    g2.fillStyle = '#8a8070'; g2.fillRect(sx - s * 0.5, sy - s * 1.1, s, s * 1.1);
    g2.fillStyle = '#a89a86'; g2.fillRect(sx - s * 0.55, sy - s * 1.25, s * 1.1, s * 0.18);
    for (let k = 0; k < 4; k++) g2.fillRect(sx - s * 0.55 + k * s * 0.3, sy - s * 1.4, s * 0.16, s * 0.16);
    g2.strokeStyle = '#3a2a1a'; g2.lineWidth = 1.5; g2.beginPath(); g2.moveTo(sx, sy - s * 1.4); g2.lineTo(sx, sy - s * 2.1); g2.stroke();
    g2.fillStyle = TEAM_COL[f.team]; g2.beginPath(); g2.moveTo(sx, sy - s * 2.1); g2.lineTo(sx + s * 0.6, sy - s * 1.95 + Math.sin(now * 5) * 2); g2.lineTo(sx, sy - s * 1.8); g2.fill();
  }
  function visOverlay(B, now) {
    // assombrir tout, sauf autour de nos navires et des navires en feu
    const night = B.weather === 'nuit';
    if (!visOverlay.cv) visOverlay.cv = document.createElement('canvas');
    const cv = visOverlay.cv; if (cv.width !== canvas.width || cv.height !== canvas.height) { cv.width = canvas.width; cv.height = canvas.height; }
    const o = cv.getContext('2d');
    o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-over';
    o.fillStyle = night ? 'rgba(6,10,28,0.72)' : 'rgba(200,206,210,0.62)'; o.fillRect(0, 0, cv.width, cv.height);
    o.globalCompositeOperation = 'destination-out';
    o.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const s of B.ships) {
      if (s.state !== 'ok') continue;
      const mine = s.team === 0, lit = s.fire > 15;
      if (!mine && !lit) continue;
      const [sx, sy] = toScreen(s.x, s.y), r = (lit && !mine ? 60 + s.fire : B.vis) * cam.z;
      const gr = o.createRadialGradient(sx, sy, r * 0.25, sx, sy, r); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      o.fillStyle = gr; o.beginPath(); o.ellipse(sx, sy, r, r * TILT, 0, 0, TAU); o.fill();
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(cv, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (night) { // étoiles de lumière : lanternes
      for (const s of B.ships) if (s.state === 'ok' && s.team === 0) { const [sx, sy] = toScreen(s.x, s.y); g.fillStyle = 'rgba(255,210,120,0.8)'; g.beginPath(); g.arc(sx - Math.cos(s.a) * s.d.len * 0.45 * cam.z, sy - Math.sin(s.a) * s.d.len * 0.45 * cam.z * TILT - 3, 1.8, 0, TAU); g.fill(); }
    }
  }
  function weatherOverlay(B, now) {
    const hail = B.weather === 'grele' && B.t > 35 && B.t < 110;
    if (B.weather === 'tempete') { g.fillStyle = 'rgba(30,40,50,0.25)'; g.fillRect(0, 0, W, H); }
    if (B.weather === 'tempete' || hail) {
      g.strokeStyle = hail ? 'rgba(240,245,255,0.7)' : 'rgba(200,215,230,0.45)'; g.lineWidth = hail ? 2 : 1;
      const n = hail ? 160 : 220, a = B.wind.a;
      for (let i = 0; i < n; i++) { const x = ((i * 137.5 + now * 600 * Math.cos(a)) % W + W) % W, y = ((i * 71.3 + now * 900) % H + H) % H; g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(a) * 8, y - 14); g.stroke(); }
    }
    if (B.weather === 'tempete' && Math.sin(now * 0.7) > 0.995) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, 0, W, H); }
  }
  // Navire sous le doigt
  function pick(B, sx, sy, team = -1) {
    const [wx, wy] = toWorld(sx, sy); let best = null, bd = 1e9;
    for (const s of B.ships) { if (s.state !== 'ok' || (team >= 0 && s.team !== team)) continue; const d = Math.hypot(s.x - wx, s.y - wy) - s.d.len * 0.45; if (d < bd && d < 18 / cam.z + 6) { bd = d; best = s; } }
    return best;
  }
  return { resize, setMap, resetView, zoomAt, pan, focus, draw, toWorld, toScreen, pick, cam, get map() { return map; } };
}

// =================================================================================================================
// CINÉMATIQUES : tableaux peints, animés (houle, navires qui tanguent, flammes, fumée, travelling lent)
// =================================================================================================================
// Chaque plan : sky (aube, jour, couchant, nuit, orage, brume), land (décor lointain), fleets (navires de profil),
// fx (feu, fumée, flèches, canons, pluie), text (sous-titre).
export const CINES = {
  nil: { title: 'Le Nil des pharaons', shots: [
    { sky: 'couchant', land: 'pyramides', sea: 'nil', fleets: [{ civ: 'egypte', types: ['barque_royale'], n: 1, y: 0.74, x: 0.52, size: 0.55 }, { civ: 'egypte', types: ['galere_guerre', 'pount', 'esquif'], n: 5, y: 0.62, size: 0.18 }], text: 'Vers 1555 avant notre ère. Le Nord de l’Égypte est aux mains des Hyksos, rois venus d’Asie.' },
    { sky: 'jour', land: 'temples', sea: 'nil', fleets: [{ civ: 'egypte', types: ['galere_guerre', 'nef_archers', 'barque_lanciers'], n: 6, y: 0.7, size: 0.26 }, { civ: 'egypte', types: ['esquif', 'medjay'], n: 6, y: 0.6, size: 0.1 }], fx: ['fleches'], text: 'À Thèbes, le roi Kamosé arme une flotte de péniches dorées. Le fleuve des dieux sera son champ de bataille.' },
    { sky: 'aube', land: 'roseaux', sea: 'nil', fleets: [{ civ: 'egypte', types: ['galere_guerre'], n: 2, y: 0.76, size: 0.38 }, { civ: 'hyksos', types: ['galere_cananeenne', 'barque_hyksos'], n: 4, y: 0.63, size: 0.16, dir: -1 }], text: 'Pendant quatre siècles, de Kamosé à Ramsès III, les pharaons se battront sur l’eau.' },
  ] },
  nil_fin: { title: 'La bataille du Delta', shots: [
    { sky: 'couchant', land: 'delta', sea: 'nil', fleets: [{ civ: 'peuples_mer', types: ['nef_oiseau', 'nef_peleset'], n: 4, y: 0.7, size: 0.3, fire: 1, dir: -1 }, { civ: 'egypte', types: ['grappins', 'galere_guerre'], n: 4, y: 0.62, size: 0.16 }], fx: ['fumee', 'fleches'], text: '« Ceux qui atteignirent ma frontière, leur semence n’est plus. » — Ramsès III, Médinet Habou.' },
    { sky: 'nuit', land: 'temples', sea: 'nil', fleets: [{ civ: 'egypte', types: ['barque_royale'], n: 1, y: 0.75, size: 0.5 }], fx: ['torches'], text: 'Les Peuples de la mer sont repoussés. L’Égypte tient. Mais au nord, sur une autre mer, les Grecs apprennent à combattre…' },
  ] },
  grece: { title: 'La Grèce antique', shots: [
    { sky: 'aube', land: 'acropole', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 7, y: 0.7, size: 0.32 }, { civ: 'grece', types: ['triere', 'pentecontere'], n: 8, y: 0.6, size: 0.12 }], text: 'Vers 500 avant notre ère. Sur la mer Égée, les cités grecques lancent des trières : 170 rameurs, un éperon de bronze.' },
    { sky: 'jour', land: 'iles', sea: 'egee', fleets: [{ civ: 'perse', types: ['triere_phenicienne', 'navire_amiral_perse'], n: 12, y: 0.62, size: 0.13, dir: -1 }, { civ: 'grece', types: ['triere'], n: 3, y: 0.76, size: 0.36 }], text: 'Face à elles, l’empire du Grand Roi et les flottes phéniciennes. Le nombre contre la manœuvre.' },
  ] },
  salamine: { title: 'Salamine', shots: [
    { sky: 'aube', land: 'detroit', sea: 'egee', fleets: [{ civ: 'perse', types: ['triere_phenicienne'], n: 14, y: 0.6, size: 0.12, dir: -1 }, { civ: 'grece', types: ['triere', 'triere_lourde'], n: 4, y: 0.76, size: 0.34 }], text: 'Septembre 480 avant notre ère. Xerxès regarde du haut de son trône d’or. Thémistocle a choisi le lieu : le détroit.' },
    { sky: 'jour', land: 'detroit', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 2, y: 0.74, size: 0.42 }, { civ: 'perse', types: ['triere_phenicienne'], n: 3, y: 0.66, size: 0.22, dir: -1, fire: 1 }], fx: ['fumee'], text: '« Ô fils des Grecs, allez ! Libérez la patrie ! » — Eschyle, Les Perses.' },
  ] },
  grece_fin: { title: 'L’héritage d’Alexandre', shots: [
    { sky: 'couchant', land: 'iles', sea: 'egee', fleets: [{ civ: 'hellenistique', types: ['tessarakontere'], n: 1, y: 0.72, size: 0.85, fire: 1 }, { civ: 'grece', types: ['heptere', 'triere'], n: 4, y: 0.62, size: 0.16 }], fx: ['fumee'], text: 'Le géant de Ptolémée sombre devant Chypre. L’âge des navires-monstres touche à sa fin…' },
    { sky: 'nuit', land: 'falaises_rouges', sea: 'asie', fleets: [{ civ: 'chine', types: ['louchuan'], n: 1, y: 0.74, size: 0.5 }], fx: ['torches'], text: '…tandis qu’à l’autre bout du monde, sur le grand fleuve de Chine, on construit des châteaux qui flottent.' },
  ] },
  asie: { title: 'L’Asie antique', shots: [
    { sky: 'brume', land: 'karst', sea: 'asie', fleets: [{ civ: 'chine', types: ['louchuan'], n: 2, y: 0.72, size: 0.45 }, { civ: 'chine', types: ['doujian', 'mengchong', 'haigu'], n: 8, y: 0.6, size: 0.13 }], text: 'An 208. Cao Cao a réuni le Nord. Sa flotte descend le Yangzi : des navires-tours à trois étages, des milliers d’arbalètes.' },
    { sky: 'jour', land: 'falaises_rouges', sea: 'asie', fleets: [{ civ: 'wu', types: ['doujian', 'mengchong', 'zouge'], n: 7, y: 0.64, size: 0.16, dir: -1 }, { civ: 'chine', types: ['doujian'], n: 2, y: 0.76, size: 0.33 }], fx: ['fleches'], text: 'En face, Zhou Yu et Zhuge Liang. On dit d’eux qu’ils lisent dans le vent et dans le cœur des hommes.' },
    { sky: 'nuit', land: 'falaises_rouges', sea: 'asie', fleets: [{ civ: 'wu', types: ['huochuan'], n: 5, y: 0.66, size: 0.15, fire: 1, dir: -1 }, { civ: 'chine', types: ['louchuan'], n: 2, y: 0.74, size: 0.4 }], fx: ['fumee'], text: '« Celui qui attaque par le feu doit attendre le vent. » — Sun Zi, L’Art de la guerre.' },
  ] },
  chibi: { title: 'La Falaise rouge', shots: [
    { sky: 'couchant', land: 'falaises_rouges', sea: 'asie', fleets: [{ civ: 'chine', types: ['louchuan', 'doujian'], n: 5, y: 0.66, size: 0.2 }, { civ: 'wu', types: ['huochuan'], n: 3, y: 0.76, size: 0.24, dir: -1 }], text: 'Le vétéran Huang Gai a fait dire qu’il passait à l’ennemi. Ses navires approchent, chargés de… provisions.' },
    { sky: 'nuit', land: 'falaises_rouges', sea: 'asie', fleets: [{ civ: 'chine', types: ['louchuan'], n: 3, y: 0.7, size: 0.32, fire: 1 }, { civ: 'wu', types: ['huochuan'], n: 4, y: 0.76, size: 0.18, fire: 1, dir: -1 }], fx: ['fumee'], text: '« Les flammes montaient jusqu’au ciel ; hommes et chevaux brûlés ou noyés furent innombrables. » — Chroniques des Trois Royaumes.' },
  ] },
  asie_fin: { title: 'Le vent divin', shots: [
    { sky: 'orage', land: 'japon', sea: 'asie', fleets: [{ civ: 'chine', types: ['louchuan', 'doujian'], n: 5, y: 0.68, size: 0.22 }, { civ: 'japon', types: ['kobaya', 'sekibune'], n: 6, y: 0.76, size: 0.13, dir: -1 }], fx: ['pluie'], text: '1281. Le typhon que les Japonais appelleront « kamikaze » brise la plus grande flotte d’invasion de l’histoire.' },
    { sky: 'brume', land: 'fjord', sea: 'nord', fleets: [{ civ: 'viking', types: ['dreki'], n: 1, y: 0.74, size: 0.45 }], text: 'Bien plus au nord, depuis trois siècles déjà, d’autres hommes vivent par la mer et par la hache…' },
  ] },
  viking: { title: 'L’âge des Vikings', shots: [
    { sky: 'aube', land: 'fjord', sea: 'nord', fleets: [{ civ: 'viking', types: ['dreki', 'skeid'], n: 3, y: 0.74, size: 0.34 }, { civ: 'viking', types: ['snekkja', 'karvi', 'faering'], n: 14, y: 0.62, size: 0.09 }], text: '8 juin 793. Des navires-dragons surgissent de la brume devant le monastère de Lindisfarne.' },
    { sky: 'jour', land: 'cote', sea: 'nord', fleets: [{ civ: 'viking', types: ['snekkja', 'karvi'], n: 18, y: 0.64, size: 0.1 }, { civ: 'viking', types: ['snekkja'], n: 2, y: 0.76, size: 0.3 }], text: 'Leurs navires sont petits, mais innombrables. Ils remontent les fleuves jusqu’à Paris, jusqu’à Constantinople.' },
  ] },
  svolder: { title: 'Svolder', shots: [
    { sky: 'jour', land: 'cote', sea: 'nord', fleets: [{ civ: 'viking', types: ['ormrinn'], n: 1, y: 0.7, size: 0.6 }, { civ: 'danois', types: ['skeid', 'dreki'], n: 6, y: 0.62, size: 0.15, dir: -1 }], fx: ['fleches'], text: 'An 1000. Le roi Olaf a amarré ses navires autour du Long Serpent. « Les Norvégiens ne fuient jamais. »' },
  ] },
  viking_fin: { title: 'La fin des Vikings', shots: [
    { sky: 'couchant', land: 'cote', sea: 'nord', fleets: [{ civ: 'viking', types: ['dreki', 'skeid', 'snekkja'], n: 6, y: 0.7, size: 0.2 }], text: 'Harald Hardrada mourra en Angleterre en 1066. Avec lui s’achève l’âge des Vikings.' },
    { sky: 'couchant', land: 'caraibes', sea: 'caraibes', fleets: [{ civ: 'corsaire', types: ['fregate'], n: 1, y: 0.74, size: 0.45 }], text: 'Six siècles plus tard, des navires portant cent canons croisent sur des mers que les Vikings n’avaient pas imaginées.' },
  ] },
  pirates: { title: 'Pirates et corsaires', shots: [
    { sky: 'couchant', land: 'caraibes', sea: 'caraibes', fleets: [{ civ: 'corsaire', types: ['fregate', 'brigantin'], n: 2, y: 0.74, size: 0.4 }, { civ: 'pirate', types: ['sloop', 'goelette'], n: 4, y: 0.62, size: 0.12, dir: -1 }], fx: ['canons'], text: 'Fin du XVIIe siècle. Le Roi délivre des « lettres de marque » : la course est une guerre, la piraterie un crime.' },
    { sky: 'jour', land: 'fort', sea: 'caraibes', fleets: [{ civ: 'pirate', types: ['qar'], n: 1, y: 0.72, size: 0.52 }, { civ: 'espagne', types: ['galion'], n: 2, y: 0.62, size: 0.18, dir: -1 }], fx: ['canons', 'fumee'], text: 'Barbe-Noire, Morgan, Roberts : les noms font trembler toutes les mers. À vous de les chasser.' },
  ] },
  pirates_fin: { title: 'La fin de l’âge d’or', shots: [
    { sky: 'couchant', land: 'fort', sea: 'caraibes', fleets: [{ civ: 'pirate', types: ['qar'], n: 1, y: 0.7, size: 0.45, fire: 1 }, { civ: 'corsaire', types: ['fregate', 'vaisseau'], n: 2, y: 0.76, size: 0.34, dir: -1 }], fx: ['fumee', 'canons'], text: 'Nassau tombe. L’âge d’or de la piraterie s’achève dans la fumée des canons.' },
    { sky: 'aube', land: 'iles', sea: 'egee', fleets: [{ civ: 'egypte', types: ['barque_royale'], n: 1, y: 0.68, x: 0.25, size: 0.2 }, { civ: 'grece', types: ['triere'], n: 1, y: 0.7, x: 0.42, size: 0.2 }, { civ: 'chine', types: ['louchuan'], n: 1, y: 0.72, x: 0.6, size: 0.2 }, { civ: 'viking', types: ['dreki'], n: 1, y: 0.74, x: 0.78, size: 0.18 }], text: 'Du Nil aux Caraïbes, trois mille ans de batailles navales. Vous les avez toutes livrées.' },
  ] },
  // ======================= Campagnes par époque (navcamp.js) =======================
  ph_intro: { title: 'L’héritier de Thèbes', shots: [
    { sky: 'couchant', land: 'thebes', sea: 'nil', fleets: [{ civ: 'egypte', types: ['barque_royale'], n: 1, y: 0.76, x: 0.5, size: 0.5 }, { civ: 'egypte', types: ['esquif', 'galere_guerre'], n: 5, y: 0.62, size: 0.12 }], fx: ['torches'], text: 'Thèbes, vers 1550 avant notre ère. Le roi Kamosé est mort en combattant. Son frère Ahmès n’a qu’une dizaine d’années.' },
    { sky: 'jour', land: 'thebes', sea: 'nil', fleets: [{ civ: 'egypte', types: ['galere_guerre', 'nef_archers'], n: 4, y: 0.72, size: 0.24 }], text: 'La reine Ahhotep tient le royaume pour son fils. Une stèle de Karnak dit qu’elle « a ramené les fuyards et rassemblé les déserteurs ».' },
    { sky: 'aube', land: 'avaris', sea: 'nil', fleets: [{ civ: 'hyksos', types: ['galere_cananeenne', 'barque_hyksos', 'chaland_hyksos'], n: 6, y: 0.64, size: 0.14, dir: -1 }], text: 'Au nord, à Avaris, règnent les rois hyksos venus d’Asie. Au sud, à Kerma, le roi de Koush. Entre les deux, le Nil.' },
    { sky: 'jour', land: 'roseaux', sea: 'nil', fleets: [{ civ: 'egypte', types: ['galere_guerre'], n: 2, y: 0.78, size: 0.36 }, { civ: 'egypte', types: ['esquif', 'barque_lanciers'], n: 6, y: 0.62, size: 0.1 }], text: 'Le fleuve est la seule vraie route du royaume. Qui tient le Nil tient l’Égypte.' },
  ] },
  ph_ch2: { title: 'Vers le Nord', shots: [
    { sky: 'aube', land: 'pyramides', sea: 'nil', fleets: [{ civ: 'egypte', types: ['galere_guerre', 'nef_archers', 'barque_lanciers'], n: 5, y: 0.72, size: 0.22 }], text: 'Le roi a grandi. Sa flotte descend le fleuve vers Memphis, sous les pyramides des anciens rois.' },
    { sky: 'jour', land: 'delta', sea: 'nil', fleets: [{ civ: 'hyksos', types: ['galere_cananeenne', 'barque_hyksos'], n: 4, y: 0.7, size: 0.22, dir: -1 }, { civ: 'egypte', types: ['galere_guerre'], n: 4, y: 0.6, size: 0.1 }], fx: ['fleches'], text: 'Ahmès, fils d’Abana, soldat d’El-Kab, l’a fait graver sur sa tombe : « Je combattis sur l’eau, dans le canal Padjedkou d’Avaris. »' },
    { sky: 'couchant', land: 'avaris', sea: 'nil', fleets: [{ civ: 'hyksos', types: ['galere_cananeenne'], n: 3, y: 0.7, size: 0.2, dir: -1 }], text: 'Avaris, la capitale des Hyksos, est entourée d’eau et de canaux. On ne la prendra que par le fleuve.' },
  ] },
  ph_ch3: { title: 'Le pays de Koush', shots: [
    { sky: 'jour', land: 'kerma', sea: 'nil', fleets: [{ civ: 'nubie', types: ['grande_pirogue', 'pirogue_nubienne'], n: 6, y: 0.68, size: 0.16, dir: -1 }], text: 'Avaris est tombée. Mais au sud, le royaume de Kerma, allié des Hyksos, menace la frontière.' },
    { sky: 'couchant', land: 'kerma', sea: 'nil', fleets: [{ civ: 'egypte', types: ['galere_guerre', 'nef_archers'], n: 3, y: 0.74, size: 0.28 }, { civ: 'nubie', types: ['pirogue_nubienne'], n: 5, y: 0.62, size: 0.1, dir: -1 }], fx: ['fleches'], text: '« Sa Majesté remonta vers Khenthennefer pour abattre les archers de Nubie. » — Ahmès, fils d’Abana.' },
    { sky: 'aube', land: 'roseaux', sea: 'nil', fleets: [{ civ: 'nubie', types: ['pirogue_nubienne'], n: 4, y: 0.7, size: 0.2, dir: -1 }], text: 'Aux cataractes, rochers, rapides et roseaux. Les pirogues nubiennes y sont chez elles ; les grandes galères, non.' },
  ] },
  ph_ch4: { title: 'Les Deux Terres', shots: [
    { sky: 'jour', land: 'delta', sea: 'nil', fleets: [{ civ: 'egypte', types: ['galere_guerre', 'nef_archers', 'pount'], n: 6, y: 0.7, size: 0.2 }], text: 'Les derniers Hyksos se sont enfermés à Sharouhen, au pays de Canaan. Le siège durera trois ans.' },
    { sky: 'orage', land: 'thebes', sea: 'nil', fleets: [{ civ: 'egypte', types: ['barque_royale'], n: 1, y: 0.76, x: 0.6, size: 0.4 }], fx: ['pluie'], text: 'La stèle de la Tempête raconte un orage terrible sur Thèbes, comme jamais on n’en avait vu. Les dieux semblent hésiter.' },
    { sky: 'couchant', land: 'temples', sea: 'nil', fleets: [{ civ: 'rebelles', types: ['galere_guerre', 'barque_lanciers'], n: 5, y: 0.68, size: 0.18, dir: -1 }], text: 'Dans le Sud, un rebelle nommé Aata, puis un certain Téti-an se soulèvent. Le pharaon doit tenir tout le fleuve à la fois.' },
  ] },
  ph_fin: { title: 'Le maître des Deux Terres', shots: [
    { sky: 'couchant', land: 'pyramides', sea: 'nil', fleets: [{ civ: 'egypte', types: ['faucon_horus'], n: 1, y: 0.78, x: 0.45, size: 0.5 }, { civ: 'egypte', types: ['galere_guerre', 'nef_archers', 'pount'], n: 8, y: 0.62, size: 0.12 }], text: 'L’Égypte est réunie, de la mer jusqu’à la deuxième cataracte.' },
    { sky: 'jour', land: 'thebes', sea: 'nil', fleets: [{ civ: 'egypte', types: ['barque_royale', 'galere_guerre'], n: 3, y: 0.72, size: 0.26 }], text: 'Ahmès Ier fonde la XVIIIe dynastie. Après lui viendront Thoutmosis, Hatchepsout, Amenhotep, Toutânkhamon…' },
    { sky: 'nuit', land: 'pyramides', sea: 'nil', fleets: [{ civ: 'egypte', types: ['barque_royale'], n: 1, y: 0.74, x: 0.55, size: 0.36 }], fx: ['torches'], text: 'Son nom veut dire « la Lune est née ». Le Nouvel Empire commence : cinq siècles de grandeur.' },
  ] },
  gr_intro: { title: 'Le mur de bois', shots: [
    { sky: 'jour', land: 'acropole', sea: 'egee', fleets: [{ civ: 'grece', types: ['pentecontere'], n: 3, y: 0.7, size: 0.2 }], text: 'Athènes, 493 avant notre ère. Thémistocle fait fortifier le Pirée. Il regarde la mer plus que les champs.' },
    { sky: 'jour', land: 'iles', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 2, y: 0.76, size: 0.36 }, { civ: 'grece', types: ['triere'], n: 8, y: 0.62, size: 0.1 }], text: 'On trouve un filon d’argent immense aux mines du Laurion. Thémistocle convainc l’Assemblée : avec cet argent, on bâtira deux cents trières.' },
    { sky: 'aube', land: 'detroit', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 5, y: 0.68, size: 0.18 }], text: '« Le mur de bois vous sauvera », a dit la Pythie de Delphes. Thémistocle a compris : ce mur, ce sont les navires.' },
  ] },
  gr_ch2: { title: 'Contre le Grand Roi', shots: [
    { sky: 'couchant', land: 'iles', sea: 'egee', fleets: [{ civ: 'perse', types: ['triere_phenicienne', 'pentecontere_perse'], n: 12, y: 0.62, size: 0.08, dir: -1 }, { civ: 'perse', types: ['navire_amiral_perse'], n: 1, y: 0.76, x: 0.6, size: 0.38, dir: -1 }], text: '480 : Xerxès, Roi des rois, descend sur la Grèce avec la plus grande armée et la plus grande flotte jamais vues.' },
    { sky: 'orage', land: 'iles', sea: 'egee', fleets: [{ civ: 'perse', types: ['triere_phenicienne'], n: 4, y: 0.7, size: 0.22, dir: -1 }], fx: ['pluie'], text: 'Près de l’Artémision, une tempête de trois jours brise une partie de la flotte perse avant même la bataille.' },
    { sky: 'nuit', land: 'acropole', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 6, y: 0.68, size: 0.16 }], fx: ['torches'], text: 'Les Thermopyles sont tombées. Athènes est évacuée vers Salamine. Tout se jouera sur l’eau.' },
  ] },
  gr_ch3: { title: 'La Ligue de Délos', shots: [
    { sky: 'jour', land: 'iles', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere', 'triere_lourde'], n: 6, y: 0.7, size: 0.2 }], text: '478 : les cités des îles et d’Ionie s’unissent autour d’Athènes. Le trésor commun est gardé dans l’île sacrée de Délos.' },
    { sky: 'couchant', land: 'iles', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 3, y: 0.76, size: 0.3 }, { civ: 'perse', types: ['triere_phenicienne'], n: 6, y: 0.62, size: 0.1, dir: -1 }], text: 'Cimon, fils de Miltiade le vainqueur de Marathon, chasse les Perses de la mer Égée, île après île.' },
    { sky: 'aube', land: 'cote', sea: 'egee', fleets: [{ civ: 'perse', types: ['triere_phenicienne'], n: 4, y: 0.7, size: 0.2, fire: 1, dir: -1 }], fx: ['fumee'], text: 'Vers 466, à l’embouchure de l’Eurymédon, il bat leur flotte puis leur armée le même jour.' },
  ] },
  gr_ch4: { title: 'La guerre du Péloponnèse', shots: [
    { sky: 'jour', land: 'acropole', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 5, y: 0.7, size: 0.18 }], text: '431 : Sparte et Athènes entrent en guerre. Périclès : « Restez derrière les murs, et régnez sur la mer. »' },
    { sky: 'couchant', land: 'detroit', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 3, y: 0.76, size: 0.28 }, { civ: 'corinthe', types: ['triere', 'hoplitagogos'], n: 8, y: 0.62, size: 0.1, dir: -1 }], text: '429 : près de Naupacte, Phormion, avec vingt navires, en défait quarante-sept de Corinthe et de ses alliés.' },
    { sky: 'nuit', land: 'iles', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere', 'triere_lourde'], n: 8, y: 0.66, size: 0.12 }], text: '415 : la grande expédition de Sicile part en fanfare. Elle ne reviendra pas.' },
  ] },
  gr_fin: { title: 'Cnide', shots: [
    { sky: 'couchant', land: 'cote', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 5, y: 0.68, size: 0.18, fire: 1 }], fx: ['fumee'], text: '405 : à Aigos Potamos, Lysandre surprend la flotte athénienne tirée sur la plage. Athènes capitule.' },
    { sky: 'jour', land: 'iles', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere_lourde', 'triere'], n: 3, y: 0.76, size: 0.3 }, { civ: 'sparte', types: ['triere', 'tetrere'], n: 5, y: 0.62, size: 0.1, dir: -1 }], text: '394 : Conon, l’amiral qui avait survécu, revient avec une flotte et écrase les Spartiates à Cnide.' },
    { sky: 'aube', land: 'acropole', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 6, y: 0.68, size: 0.16 }], text: 'Les Longs Murs du Pirée sont relevés. Un siècle d’histoire d’Athènes sur la mer s’achève, de Thémistocle à Conon.' },
  ] },
  gm_intro: { title: 'Le chef de Jelling', shots: [
    { sky: 'aube', land: 'jelling', sea: 'nord', fleets: [{ civ: 'jelling', types: ['faering', 'karvi'], n: 3, y: 0.72, size: 0.22 }], text: 'Jutland, vers 900. Gorm n’est qu’un fils de chef, avec quelques barques et une poignée d’hommes.' },
    { sky: 'brume', land: 'fjord', sea: 'nord', fleets: [{ civ: 'jelling', types: ['karvi'], n: 1, y: 0.76, x: 0.45, size: 0.4 }], text: 'Ici, la richesse se gagne sur la mer : l’argent, les esclaves, les étoffes, et la gloire qui fait les rois.' },
    { sky: 'couchant', land: 'jelling', sea: 'nord', fleets: [{ civ: 'jelling', types: ['snekkja', 'karvi'], n: 4, y: 0.7, size: 0.2 }], fx: ['torches'], text: 'Les sagas l’appelleront Gorm le Vieux, premier roi d’une famille qui règne encore aujourd’hui sur le Danemark.' },
  ] },
  gm_ch2: { title: 'Les mers de l’Ouest', shots: [
    { sky: 'jour', land: 'cote', sea: 'nord', fleets: [{ civ: 'jelling', types: ['snekkja', 'skeid'], n: 6, y: 0.68, size: 0.16 }], text: 'Les navires traversent la mer du Nord : la Frise, l’Angleterre, l’Irlande.' },
    { sky: 'orage', land: 'cote', sea: 'nord', fleets: [{ civ: 'saxon', types: ['navire_alfred', 'barque_saxonne'], n: 3, y: 0.74, size: 0.26, dir: -1 }], fx: ['pluie'], text: 'Les Anglo-Saxons d’Alfred le Grand ont appris à bâtir de grands navires pour attendre les Danois.' },
    { sky: 'couchant', land: 'fjord', sea: 'nord', fleets: [{ civ: 'jelling', types: ['knorr', 'skeid'], n: 3, y: 0.72, size: 0.24 }], text: 'Chaque expédition rapporte de l’argent. Chaque pièce d’argent paie un navire de plus.' },
  ] },
  gm_ch3: { title: 'Les rois de la mer', shots: [
    { sky: 'brume', land: 'fjord', sea: 'nord', fleets: [{ civ: 'danois', types: ['dreki', 'skeid'], n: 4, y: 0.7, size: 0.2, dir: -1 }], text: 'Fionie, Seeland, Scanie : chaque île a son roi de la mer. Il faudra les soumettre un par un.' },
    { sky: 'jour', land: 'fjord', sea: 'nord', fleets: [{ civ: 'jelling', types: ['dreki', 'skeid'], n: 3, y: 0.74, size: 0.3 }, { civ: 'danois', types: ['skeid'], n: 4, y: 0.62, size: 0.1, dir: -1 }], text: 'Au combat, les navires sont amarrés bord à bord : la bataille devient une mêlée sur un grand pont flottant.' },
    { sky: 'nuit', land: 'jelling', sea: 'nord', fleets: [{ civ: 'jelling', types: ['jarnbardi'], n: 1, y: 0.76, x: 0.5, size: 0.4 }], fx: ['torches'], text: 'Les guerriers de Jomsborg se vendent au plus offrant. Ils ont juré de ne jamais fuir.' },
  ] },
  gm_ch4: { title: 'Le trône de Hedeby', shots: [
    { sky: 'jour', land: 'hedeby', sea: 'nord', fleets: [{ civ: 'danois', types: ['knorr', 'snekkja'], n: 6, y: 0.68, size: 0.14 }], text: 'Hedeby, la ville la plus riche du Nord, derrière son rempart. Des rois venus de Suède y règnent.' },
    { sky: 'couchant', land: 'hedeby', sea: 'nord', fleets: [{ civ: 'danois', types: ['dreki'], n: 2, y: 0.76, size: 0.32, dir: -1 }], text: 'Une pierre runique de la reine Asfrid y nomme encore son fils Sigtrygg, de la famille suédoise de Gnúpa.' },
    { sky: 'aube', land: 'hedeby', sea: 'nord', fleets: [{ civ: 'jelling', types: ['ormrinn', 'dreki', 'skeid'], n: 4, y: 0.72, size: 0.24 }], text: 'Qui tient Hedeby tient la route entre la Baltique et la mer du Nord.' },
  ] },
  gm_fin: { title: 'Le roi des Danois', shots: [
    { sky: 'couchant', land: 'jelling', sea: 'nord', fleets: [{ civ: 'jelling', types: ['ormrinn'], n: 1, y: 0.78, x: 0.5, size: 0.48 }, { civ: 'jelling', types: ['dreki', 'skeid'], n: 8, y: 0.62, size: 0.1 }], text: 'Gorm est roi du Danemark. À Jelling, il fait élever une pierre pour sa reine.' },
    { sky: 'jour', land: 'jelling', sea: 'nord', fleets: [], text: '« Le roi Gorm fit ce monument pour Thyra, sa femme, ornement du Danemark. » — la petite pierre de Jelling.' },
    { sky: 'nuit', land: 'jelling', sea: 'nord', fleets: [{ civ: 'jelling', types: ['dreki'], n: 3, y: 0.7, size: 0.2 }], fx: ['torches'], text: 'Son fils Harald à la Dent bleue unira tout le Danemark et le fera chrétien.' },
  ] },
  co_intro: { title: 'Lettre de marque', shots: [
    { sky: 'jour', land: 'stmalo', sea: 'nord', fleets: [{ civ: 'corsaire', types: ['chaloupe', 'sloop'], n: 3, y: 0.72, size: 0.22 }], text: 'Saint-Malo, 1689. La guerre reprend entre la France et la moitié de l’Europe.' },
    { sky: 'couchant', land: 'stmalo', sea: 'nord', fleets: [{ civ: 'corsaire', types: ['fregate'], n: 1, y: 0.76, x: 0.55, size: 0.4 }], text: 'Le roi accorde des lettres de marque : avec elles, on peut attaquer les navires ennemis. Sans elles, on est pirate, et on finit pendu.' },
    { sky: 'brume', land: 'cote', sea: 'nord', fleets: [{ civ: 'anglais', types: ['fregate', 'sloop'], n: 3, y: 0.7, size: 0.2, dir: -1 }], text: 'Vous avez seize ans. Comme le jeune Duguay-Trouin, vous embarquez comme volontaire.' },
  ] },
  co_ch2: { title: 'La guerre de course', shots: [
    { sky: 'jour', land: 'cote', sea: 'nord', fleets: [{ civ: 'hollande', types: ['fluyt'], n: 8, y: 0.64, size: 0.1 }, { civ: 'hollande', types: ['fregate'], n: 2, y: 0.76, size: 0.3, dir: -1 }], text: '1694 : la famine menace la France. Un grand convoi de blé arrive de la Baltique.' },
    { sky: 'couchant', land: 'cote', sea: 'nord', fleets: [{ civ: 'corsaire', types: ['fregate', 'vaisseau'], n: 3, y: 0.74, size: 0.28 }], fx: ['canons'], text: 'Au Texel, Jean Bart, le corsaire de Dunkerque, reprend le convoi aux Hollandais : plus de cent navires de blé sauvés.' },
    { sky: 'orage', land: 'fort', sea: 'caraibes', fleets: [{ civ: 'corsaire', types: ['fregate', 'galiote'], n: 4, y: 0.7, size: 0.2 }], fx: ['canons', 'fumee'], text: '1697 : les flibustiers et l’escadre du baron de Pointis prennent Carthagène des Indes, le coffre-fort de l’Espagne.' },
  ] },
  co_ch3: { title: 'Les Caraïbes', shots: [
    { sky: 'jour', land: 'caraibes', sea: 'caraibes', fleets: [{ civ: 'corsaire', types: ['brigantin', 'goelette'], n: 3, y: 0.72, size: 0.24 }], text: 'Une nouvelle guerre : la France et l’Espagne sont maintenant alliées. Les Anglais et les Hollandais sont les ennemis.' },
    { sky: 'orage', land: 'caraibes', sea: 'caraibes', fleets: [{ civ: 'corsaire', types: ['fregate'], n: 1, y: 0.76, x: 0.5, size: 0.4 }], fx: ['pluie'], text: 'Ouragans, fièvres, récifs : aux Caraïbes, la mer tue plus de marins que les boulets.' },
    { sky: 'nuit', land: 'caraibes', sea: 'caraibes', fleets: [{ civ: 'pirate', types: ['sloop', 'brigantin'], n: 3, y: 0.7, size: 0.22, dir: -1 }], fx: ['torches'], text: 'Et partout, des pirates sans lettre de marque, qui n’obéissent à aucun roi.' },
  ] },
  co_ch4: { title: 'Rio de Janeiro', shots: [
    { sky: 'jour', land: 'stmalo', sea: 'nord', fleets: [{ civ: 'corsaire', types: ['vaisseau', 'fregate'], n: 5, y: 0.7, size: 0.2 }], text: '1711 : les Portugais ont humilié un corsaire français à Rio. Duguay-Trouin arme une escadre avec l’argent des armateurs de Saint-Malo.' },
    { sky: 'brume', land: 'fort', sea: 'caraibes', fleets: [{ civ: 'corsaire', types: ['vaisseau'], n: 2, y: 0.76, size: 0.34 }], fx: ['canons'], text: 'Il force l’entrée de la baie dans la brume, à pleines voiles, sous le feu des forts.' },
    { sky: 'couchant', land: 'fort', sea: 'caraibes', fleets: [{ civ: 'portugal', types: ['galion', 'vaisseau_ligne'], n: 3, y: 0.72, size: 0.22, fire: 1, dir: -1 }], fx: ['fumee'], text: 'La ville paie une rançon énorme : six cent dix mille cruzados, cent caisses de sucre et deux cents bœufs.' },
  ] },
  co_fin: { title: 'Capitaine du roi', shots: [
    { sky: 'couchant', land: 'stmalo', sea: 'nord', fleets: [{ civ: 'corsaire', types: ['vaisseau'], n: 1, y: 0.78, x: 0.5, size: 0.46 }, { civ: 'corsaire', types: ['fregate', 'vaisseau'], n: 6, y: 0.62, size: 0.1 }], text: 'De retour à Saint-Malo, les armateurs touchent près du double de leur mise.' },
    { sky: 'jour', land: 'stmalo', sea: 'nord', fleets: [], text: 'Duguay-Trouin est fait noble. Sa devise : « Dedit haec insignia virtus », c’est le courage qui a donné ces armes. Et vous, son compagnon, devenez capitaine de vaisseau du roi.' },
    { sky: 'nuit', land: 'stmalo', sea: 'nord', fleets: [{ civ: 'corsaire', types: ['fregate'], n: 2, y: 0.72, size: 0.2 }], fx: ['torches'], text: '1713 : la paix d’Utrecht met fin à la guerre. Les corsaires rangent leurs lettres de marque.' },
  ] },
  // ======================= Le Premier Empereur (qin.js) =======================
  qin_intro: { title: 'Le roi de Qin', shots: [
    { sky: 'aube', land: 'xianyang', ground: 'loess', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.74, rows: 6, size: 0.03, kind: 'inf' }], text: 'Xianyang, 238 avant notre ère. Ying Zheng, roi de Qin, a vingt et un ans. Il reçoit enfin le bonnet d’homme et le pouvoir.' },
    { sky: 'nuit', land: 'xianyang', ground: 'loess', armies: [{ col: '#4a4038', acc: '#8a7a5a', banner: '#8a7a5a', y: 0.8, rows: 4, size: 0.04, kind: 'inf', dir: -1 }], fx: ['torches'], text: 'La même année, Lao Ai, favori de la reine mère, vole les sceaux royaux et soulève ses gardes. Le roi doit écraser la révolte.' },
    { sky: 'jour', land: 'loess', ground: 'loess', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.66, rows: 5, size: 0.022, kind: 'mix' }, { col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.9, rows: 4, size: 0.05, kind: 'arb' }], fx: ['poussiere'], text: 'Qin vit sous les lois de Shang Yang : chaque soldat monte en grade selon les têtes ennemies qu’il rapporte. C’est l’armée la plus disciplinée du monde chinois.' },
    { sky: 'couchant', land: 'loess', sea: 'huanghe', fleets: [{ civ: 'qin', types: ['louchuan_zg'], n: 1, y: 0.78, x: 0.5, size: 0.42 }, { civ: 'qin', types: ['zhongyi', 'xiaoyi', 'fang'], n: 7, y: 0.63, size: 0.1 }], text: 'À l’est, six royaumes : Han, Zhao, Wei, Yan, Chu et Qi. Le Fleuve Jaune mène droit à leur cœur.' },
  ] },
  qin_limu: { title: 'Le rempart de Li Mu', shots: [
    { sky: 'brume', land: 'loess', ground: 'steppe', armies: [{ col: '#4a2a20', acc: '#d0a040', banner: '#7a1e14', y: 0.78, rows: 3, size: 0.04, kind: 'cav' }], fx: ['poussiere'], text: 'Zhao a un général que personne n’a jamais battu : Li Mu, qui a écrasé les cavaliers Xiongnu au nord.' },
    { sky: 'couchant', land: 'loess', ground: 'steppe', armies: [{ col: '#4a2a20', acc: '#d0a040', banner: '#7a1e14', y: 0.68, rows: 4, size: 0.025, kind: 'inf', dir: -1 }, { col: '#4a2a20', acc: '#d0a040', banner: '#7a1e14', y: 0.86, rows: 3, size: 0.045, kind: 'cav', dir: -1, speed: 2 }], fx: ['poussiere'], text: '233 : à Fei, Li Mu attend que l’armée de Huan Yi s’épuise, puis l’enveloppe par les deux ailes. Qin recule pour la première fois depuis des années.' },
    { sky: 'nuit', land: 'xianyang', ground: 'loess', fx: ['torches'], text: 'Le roi de Qin comprend : tant que Li Mu vivra, Zhao ne tombera pas par les armes seules.' },
  ] },
  qin_han: { title: 'La chute de Han', shots: [
    { sky: 'jour', land: 'remparts', ground: 'loess', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.8, rows: 5, size: 0.035, kind: 'mix' }], fx: ['poussiere'], text: '230 : Han est le plus petit des six royaumes. Le général Teng prend sa capitale, Xinzheng. Le roi An est capturé.' },
    { sky: 'couchant', land: 'loess', ground: 'loess', armies: [{ col: '#2e3448', acc: '#c0c0c0', banner: '#3a4a8a', y: 0.84, rows: 4, size: 0.045, kind: 'arb', dir: -1 }], text: 'Ses arbalètes étaient les meilleures du monde : « Tous les arcs puissants et toutes les arbalètes redoutables viennent de Han », disait Su Qin.' },
    { sky: 'nuit', land: 'remparts', ground: 'loess', fx: ['torches'], text: '229 : à Handan, le ministre Guo Kai, payé avec l’or de Qin, accuse Li Mu de trahison. Le roi de Zhao fait exécuter son meilleur général.' },
  ] },
  qin_handan: { title: 'Handan et le poignard', shots: [
    { sky: 'orage', land: 'remparts_feu', ground: 'loess', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.82, rows: 5, size: 0.04, kind: 'mix' }], fx: ['incendie', 'fumee'], text: '228 : Wang Jian prend Handan. Le roi Qian de Zhao est capturé. Son frère Jia s’enfuit au pays de Dai.' },
    { sky: 'nuit', land: 'xianyang', ground: 'loess', fx: ['torches'], text: '227 : Jing Ke, envoyé par le prince Dan de Yan, offre au roi la carte du pays de Dukang et la tête d’un traître, le général Fan Yuqi.' },
    { sky: 'nuit', land: 'xianyang', ground: 'loess', fx: ['torches'], text: 'Dans la carte roulée, un poignard empoisonné. Le roi tourne autour d’une colonne, tire enfin sa trop longue épée… et survit.' },
  ] },
  qin_jingke: { title: 'Le vent de la rivière Yi', shots: [
    { sky: 'brume', land: 'loess', sea: 'huanghe', fleets: [{ civ: 'yan', types: ['xiaoyi'], n: 1, y: 0.76, x: 0.5, size: 0.3 }], text: 'Au bord de la rivière Yi, le prince Dan et ses amis, vêtus de blanc comme pour un deuil, avaient dit adieu à Jing Ke.' },
    { sky: 'brume', land: 'loess', sea: 'huanghe', fleets: [], text: '« Le vent souffle, l’eau de la Yi est froide ; le héros s’en va et ne reviendra pas. »' },
    { sky: 'couchant', land: 'loess', sea: 'huanghe', fleets: [{ civ: 'qin', types: ['louchuan_zg', 'tumao'], n: 3, y: 0.74, size: 0.26 }, { civ: 'yan', types: ['zhongyi', 'gechuan'], n: 5, y: 0.62, size: 0.1, dir: -1 }], text: 'Le roi de Qin a juré de venger l’attentat. Sa flotte remonte vers le pays de Yan.' },
  ] },
  qin_daliang: { title: 'Les eaux de Daliang', shots: [
    { sky: 'jour', land: 'remparts', ground: 'loess', armies: [{ col: '#3a4060', acc: '#c0c0c0', banner: '#2a5a9a', y: 0.8, rows: 4, size: 0.035, kind: 'inf', dir: -1 }], text: '225 : Wang Ben assiège Daliang, la capitale de Wei. Ses murs de terre damée sont trop épais pour être pris d’assaut.' },
    { sky: 'orage', land: 'remparts', sea: 'huanghe', flood: 1, fleets: [{ civ: 'qin', types: ['fang', 'zhongyi'], n: 4, y: 0.72, size: 0.2 }], fx: ['pluie'], text: 'Alors il détourne les eaux du Fleuve Jaune et du canal Honggou sur la ville. Trois mois sous l’eau.' },
    { sky: 'couchant', land: 'remparts', sea: 'huanghe', fleets: [{ civ: 'qin', types: ['louchuan_zg'], n: 1, y: 0.76, x: 0.55, size: 0.36 }], text: 'Les murs de terre s’effondrent comme du sable mouillé. Le roi Jia de Wei se rend.' },
  ] },
  qin_chu: { title: 'Le Sud', shots: [
    { sky: 'jour', land: 'chu', sea: 'asie', fleets: [{ civ: 'chu', types: ['yuhuang'], n: 1, y: 0.76, x: 0.5, size: 0.42, dir: -1 }, { civ: 'chu', types: ['dayi', 'zhongyi', 'louchuan_zg'], n: 8, y: 0.62, size: 0.1, dir: -1 }], text: 'Chu est immense : lacs, forêts, le fleuve Bleu. Le roi demande à ses généraux combien d’hommes il faudra.' },
    { sky: 'jour', land: 'xianyang', ground: 'loess', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.84, rows: 3, size: 0.05, kind: 'inf' }], text: 'Le jeune Li Xin : « Deux cent mille. » Le vieux Wang Jian : « Six cent mille. » Le roi choisit Li Xin.' },
    { sky: 'nuit', land: 'chu', ground: 'boue', armies: [{ col: '#5a1e16', acc: '#e0b040', banner: '#b02a1a', y: 0.84, rows: 5, size: 0.04, kind: 'mix', dir: -1, speed: 2 }], fx: ['torches'], text: '224 : l’armée de Chu, menée par Xiang Yan, poursuit Li Xin trois jours et trois nuits sans s’arrêter, et le bat.' },
  ] },
  qin_wangjian: { title: 'Les six cent mille', shots: [
    { sky: 'aube', land: 'loess', ground: 'loess', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.64, rows: 6, size: 0.018, kind: 'mix' }, { col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.78, rows: 6, size: 0.03, kind: 'inf' }, { col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.94, rows: 3, size: 0.055, kind: 'chars' }], fx: ['poussiere'], text: 'Le roi va lui-même chercher Wang Jian dans sa retraite. Six cent mille hommes partent pour le Sud.' },
    { sky: 'jour', land: 'chu', ground: 'champ', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.82, rows: 4, size: 0.04, kind: 'inf', speed: 0 }], text: 'Wang Jian ne bouge pas. Ses soldats se reposent, mangent bien, s’amusent à lancer des pierres et à sauter. Il attend.' },
    { sky: 'couchant', land: 'chu', ground: 'boue', armies: [{ col: '#5a1e16', acc: '#e0b040', banner: '#b02a1a', y: 0.7, rows: 4, size: 0.025, kind: 'inf', dir: -1 }, { col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.9, rows: 4, size: 0.05, kind: 'chars', speed: 2.5 }], fx: ['poussiere', 'fleches'], text: '223 : quand l’armée de Chu, lassée, se retire vers l’est, Wang Jian frappe. Xiang Yan meurt ; le roi Fuchu est capturé.' },
  ] },
  qin_qi: { title: 'L’unification', shots: [
    { sky: 'brume', land: 'remparts', ground: 'neige', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.8, rows: 4, size: 0.035, kind: 'cav' }], text: '222 : Wang Ben prend le Liaodong, où s’était réfugié le roi Xi de Yan, puis Dai, dernier refuge des princes de Zhao.' },
    { sky: 'jour', land: 'remparts', sea: 'egee', fleets: [{ civ: 'qi', types: ['haichuan_qi', 'louchuan_zg', 'dayi'], n: 4, y: 0.72, size: 0.22, dir: -1 }], text: 'Reste Qi, le riche royaume de la mer, du sel et de la soie. Pendant quarante ans, il n’a aidé aucun de ses voisins.' },
    { sky: 'aube', land: 'remparts', ground: 'champ', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.84, rows: 5, size: 0.04, kind: 'mix' }, { col: '#5a4a24', acc: '#c89a2a', banner: '#c89a2a', y: 0.68, rows: 3, size: 0.022, kind: 'inf', dir: -1, speed: 0 }], text: '221 : l’armée de Qin descend du nord jusqu’à Linzi. Le roi Jian de Qi se rend sans combattre… mais sa garde, elle, veut se battre.' },
  ] },
  qin_fin: { title: 'Le Premier Empereur', shots: [
    { sky: 'jour', land: 'xianyang', ground: 'loess', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.72, rows: 6, size: 0.024, kind: 'inf', speed: 0 }, { col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.92, rows: 3, size: 0.05, kind: 'chars', speed: 0.5 }], text: '221 avant notre ère : les sept royaumes n’en font plus qu’un. Ying Zheng prend un titre nouveau : Shi Huangdi, le Premier Empereur.' },
    { sky: 'couchant', land: 'loess', sea: 'huanghe', fleets: [{ civ: 'qin', types: ['ba_shu'], n: 1, y: 0.78, x: 0.5, size: 0.48 }, { civ: 'qin', types: ['louchuan_zg', 'dayi', 'zhongyi'], n: 8, y: 0.62, size: 0.1 }], text: 'Il unifie l’écriture, les poids et mesures, la monnaie, et même l’écartement des roues des chars.' },
    { sky: 'nuit', land: 'xianyang', ground: 'loess', fx: ['torches'], text: 'Les armes des six royaumes sont fondues en douze colosses de bronze, dressés devant son palais.' },
    { sky: 'aube', land: 'loess', ground: 'loess', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.82, rows: 6, size: 0.035, kind: 'mix', speed: 0.6 }], text: 'Le nom de son royaume, Qin, deviendra celui que le monde entier donne au pays : la Chine.' },
  ] },
};

const SKIES = {
  aube:     { top: '#2a3a5a', mid: '#c87a5a', low: '#f2c08a', sun: '#ffd8a0', sunY: 0.6, light: '#ffd0a0', sea: '#3a5a6a', amb: 0.85 },
  jour:     { top: '#3a6aa0', mid: '#8ab4d8', low: '#d8e6ea', sun: '#fff6d8', sunY: 0.2, light: '#fff4e0', sea: '#2e6a8a', amb: 1 },
  couchant: { top: '#2a2a4a', mid: '#a8463a', low: '#f0a050', sun: '#ffcc70', sunY: 0.58, light: '#ffb070', sea: '#3a3a4a', amb: 0.8 },
  nuit:     { top: '#05070f', mid: '#141a30', low: '#2a2a3a', sun: '#d8e0f0', sunY: 0.22, light: '#9aa8c8', sea: '#0c1420', amb: 0.45, moon: 1 },
  orage:    { top: '#1a1e24', mid: '#3a4048', low: '#6a6e70', sun: null, sunY: 0.3, light: '#a8b0b8', sea: '#1e2a30', amb: 0.55 },
  brume:    { top: '#8a949a', mid: '#b8c0c2', low: '#d8dcd8', sun: '#f4f0e0', sunY: 0.35, light: '#e8ece8', sea: '#6a7c80', amb: 0.9, fog: 1 },
};

// Peint le fond fixe d'un plan (ciel, terre lointaine, mer, flottes lointaines) une seule fois.
export function paintShotBase(w, h, shot, seed = 1) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  const S = SKIES[shot.sky] || SKIES.jour, R = rng(seed * 31 + 7);
  const hor = h * 0.56;
  // ciel
  const sg = g.createLinearGradient(0, 0, 0, hor); sg.addColorStop(0, S.top); sg.addColorStop(0.6, S.mid); sg.addColorStop(1, S.low);
  g.fillStyle = sg; g.fillRect(0, 0, w, hor + 2);
  if (S.sun) { const sx = w * 0.68, sy = h * S.sunY; const gr = g.createRadialGradient(sx, sy, 0, sx, sy, w * 0.45); gr.addColorStop(0, S.sun); gr.addColorStop(0.08, rgba(S.sun.length === 7 ? S.sun : '#ffffff', 0.85)); gr.addColorStop(0.3, rgba(S.sun, 0.18)); gr.addColorStop(1, rgba(S.sun, 0)); g.fillStyle = gr; g.fillRect(0, 0, w, hor);
    g.fillStyle = S.moon ? '#e8eef8' : '#fffaf0'; g.beginPath(); g.arc(sx, sy, w * (S.moon ? 0.022 : 0.03), 0, TAU); g.fill(); }
  if (S.moon) { for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + R() * 0.6})`; g.fillRect(R() * w, R() * hor * 0.8, R() < 0.1 ? 2 : 1, 1); } }
  // nuages
  paintClouds(g, w, hor, shot.sky, S, seed);
  // terre lointaine
  paintLand(g, w, h, hor, shot.land, S, R);
  // mer (ou plaine, pour les batailles de l'armée)
  if (shot.ground) paintGround(g, w, h, hor, S, seed, shot.ground);
  else paintSea(g, w, h, hor, S, seed, shot.sky, WATER[shot.sea]);
  if (shot.flood) { const fl = g.createLinearGradient(0, hor, 0, h); fl.addColorStop(0, 'rgba(150,120,70,0.85)'); fl.addColorStop(1, 'rgba(110,86,48,0.25)'); g.fillStyle = fl; g.fillRect(0, hor, w, (h - hor) * 0.45); }
  // flottes lointaines (silhouettes peintes, voilées par la distance)
  for (const f of shot.fleets || []) if (f.size < 0.2) paintFleet(g, w, h, f, S, R, 0, true);
  if (S.fog) { const fg = g.createLinearGradient(0, hor - h * 0.15, 0, hor + h * 0.2); fg.addColorStop(0, 'rgba(220,226,226,0)'); fg.addColorStop(0.5, 'rgba(220,226,226,0.55)'); fg.addColorStop(1, 'rgba(220,226,226,0)'); g.fillStyle = fg; g.fillRect(0, hor - h * 0.15, w, h * 0.35); }
  try { painterly(cv, 2, 0.25); } catch {}
  return cv;
}
// Bruit de valeur lissé (pour nuages et vagues des tableaux).
function makeNoise(seed) {
  const R = rng(seed * 7919 + 1), N = 256, T = new Float32Array(N * N); for (let i = 0; i < T.length; i++) T[i] = R();
  const sm = t => t * t * (3 - 2 * t);
  const n = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi), X = xi & 255, Y = yi & 255, X1 = (X + 1) & 255, Y1 = (Y + 1) & 255;
    const a = T[Y * N + X], b = T[Y * N + X1], c = T[Y1 * N + X], d = T[Y1 * N + X1]; return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; };
  return (x, y, oct = 5) => { let v = 0, amp = 0.5, f = 1, tot = 0; for (let o = 0; o < oct; o++) { v += n(x * f + o * 17.3, y * f + o * 9.1) * amp; tot += amp; amp *= 0.5; f *= 2.03; } return v / tot; };
}
// Nuages : bruit fractal déformé, en perspective (aplatis vers l'horizon), éclairés du côté du soleil.
function paintClouds(g, w, hor, sky, S, seed) {
  const cover = { aube: 0.5, jour: 0.42, couchant: 0.55, nuit: 0.5, orage: 0.82, brume: 0.7 }[sky] ?? 0.45;
  const q = 3, W = Math.ceil(w / q), H = Math.ceil(hor / q);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'); const im = c.createImageData(W, H);
  const F = makeNoise(seed + 3);
  const lit = hexRgb(S.light.length === 7 ? S.light : '#ffffff'), dark = sky === 'orage' ? [40, 44, 52] : sky === 'nuit' ? [18, 22, 40] : hexRgb(S.mid.length === 7 ? S.mid : '#707080').map(v => v * 0.55);
  const sunx = 0.68 * W, suny = (S.sunY || 0.3) * hor / q;
  for (let y = 0; y < H; y++) {
    const p = y / H, depth = 1 / (0.25 + p * 1.6);   // plus près de l'horizon, plus loin et plus aplati
    for (let x = 0; x < W; x++) {
      const u = (x / W - 0.5) * depth * 2.2, v = depth * 1.4;
      const wx = F(u * 1.3 + 4, v * 2.5, 3) * 1.4;
      let d = F(u * 2.2 + wx, v * 5 + wx * 0.6, 6);
      d = clamp((d - (1 - cover) * 0.75 - 0.18) * 3.2, 0, 1);
      const o = (y * W + x) * 4;
      if (d <= 0) continue;
      // lumière : plus clair en haut des nuages et vers le soleil
      const tex = F(u * 6 + 9, v * 12, 3);
      const sunD = Math.hypot(x - sunx, (y - suny) * 1.6) / W;
      const l = clamp(0.25 + (1 - d) * 0.55 + tex * 0.35 + (0.5 - sunD) * 0.6 * (S.sun ? 1 : 0), 0, 1.15);
      im.data[o] = dark[0] + (lit[0] - dark[0]) * l; im.data[o + 1] = dark[1] + (lit[1] - dark[1]) * l; im.data[o + 2] = dark[2] + (lit[2] - dark[2]) * l;
      im.data[o + 3] = 255 * Math.min(1, d * 1.3) * (0.55 + 0.45 * (1 - p * 0.6));
    }
  }
  c.putImageData(im, 0, 0);
  g.imageSmoothingEnabled = true; g.drawImage(cv, 0, 0, w, hor);
}
// Mer en perspective : vagues de plus en plus petites vers l'horizon, ciel reflété au loin, chemin du soleil.
function paintSea(g, w, h, hor, S, seed, sky, water) {
  const q = 2, W = Math.ceil(w / q), H = Math.ceil((h - hor) / q);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'); const im = c.createImageData(W, H);
  const F = makeNoise(seed + 11);
  const sea = water ? mixA(hexRgb(S.sea), hexRgb(water), 0.65) : hexRgb(S.sea), deep = sea.map(v => v * 0.45), skyc = hexRgb(S.low.length === 7 ? S.low : '#a0b0c0'), lit = hexRgb(S.light.length === 7 ? S.light : '#ffffff');
  const rough = sky === 'orage' ? 1.8 : sky === 'brume' ? 0.6 : 1;
  const sunx = 0.68 * W;
  for (let y = 0; y < H; y++) {
    const p = (y + 0.5) / H, z = 1 / (p + 0.03);                // distance
    const fres = clamp(Math.pow(1 - p, 4), 0, 1);               // au loin, la mer reflète le ciel
    for (let x = 0; x < W; x++) {
      const u = (x - W / 2) / W * z, v = z;
      // pente des vagues : dérivée du bruit
      const e = 0.04;
      const hgt = F(u * 3, v * 9, 5), hy = F(u * 3, (v + e) * 9, 5), hx = F((u + e) * 3, v * 9, 5);
      const ny = (hgt - hy) * rough * 14, nx = (hgt - hx) * rough * 6;
      const shade_ = clamp(0.5 + ny * 0.9 + nx * 0.2, 0, 1);
      let r = deep[0] + (sea[0] - deep[0]) * shade_, gg = deep[1] + (sea[1] - deep[1]) * shade_, b = deep[2] + (sea[2] - deep[2]) * shade_;
      const f = clamp(fres + (ny < -0.1 ? 0.15 : 0), 0, 1);
      r += (skyc[0] - r) * f; gg += (skyc[1] - gg) * f; b += (skyc[2] - b) * f;
      // chemin du soleil (ou de la lune)
      if (S.sun) { const dx = Math.abs(x - sunx) / (W * (0.04 + p * 0.25)); const glint = clamp(1 - dx, 0, 1) * clamp(ny * 3 - 0.2, 0, 1) * (S.moon ? 0.7 : 1); r += (lit[0] - r) * glint; gg += (lit[1] - gg) * glint; b += (lit[2] - b) * glint; }
      // crêtes d'écume au premier plan
      if (p > 0.45 && hgt > 0.68 - rough * 0.04 && ny > 0.25) { const a = clamp((hgt - 0.66) * 8, 0, 0.6) * p; r += (235 - r) * a; gg += (240 - gg) * a; b += (240 - b) * a; }
      const o = (y * W + x) * 4; im.data[o] = r; im.data[o + 1] = gg; im.data[o + 2] = b; im.data[o + 3] = 255;
    }
  }
  c.putImageData(im, 0, 0);
  g.imageSmoothingEnabled = true; g.drawImage(cv, 0, hor, w, h - hor);
  // brume sur l'horizon
  const hz = g.createLinearGradient(0, hor - 6, 0, hor + (h - hor) * 0.12); hz.addColorStop(0, rgba(S.low.length === 7 ? S.low : '#c0c8d0', 0.7)); hz.addColorStop(1, rgba(S.low.length === 7 ? S.low : '#c0c8d0', 0));
  g.fillStyle = hz; g.fillRect(0, hor - 6, w, (h - hor) * 0.12 + 6);
}
function paintLand(g, w, h, hor, land, S, R) {
  const far = mix(S.mid, '#304050', 0.25), near = mix(S.low, '#3a3428', 0.55);
  const ridge = (y0, amp, col, rough = 1) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, hor); for (let x = 0; x <= w; x += 8) g.lineTo(x, y0 - Math.abs(Math.sin(x * 0.004 * rough + y0) * amp) - R() * amp * 0.15); g.lineTo(w, hor); g.closePath(); g.fill(); };
  switch (land) {
    case 'pyramides': {
      ridge(hor - 4, 10, mix(S.low, '#a88a5a', 0.4));
      for (const [px, ps] of [[0.18, 0.16], [0.3, 0.11], [0.08, 0.07]]) { const x = w * px, s = w * ps; g.fillStyle = mix('#d8b878', S.light, 0.3); g.beginPath(); g.moveTo(x - s, hor - 2); g.lineTo(x, hor - s * 0.68); g.lineTo(x + s, hor - 2); g.fill(); g.fillStyle = 'rgba(80,50,30,0.35)'; g.beginPath(); g.moveTo(x, hor - s * 0.68); g.lineTo(x + s, hor - 2); g.lineTo(x + s * 0.15, hor - 2); g.fill(); }
      for (let i = 0; i < 30; i++) { const x = R() * w; palmSil(g, x, hor + 2, 14 + R() * 18, mix('#2a3a1a', S.mid, 0.3)); }
      break;
    }
    case 'temples': case 'delta': case 'roseaux': {
      ridge(hor - 6, 14, mix(S.low, '#b09868', 0.35));
      if (land === 'temples') for (const x of [0.15, 0.34]) { const s = w * 0.07; g.fillStyle = mix('#d8c090', S.light, 0.25); g.fillRect(w * x - s, hor - s * 0.9, s * 2, s * 0.9); g.fillStyle = 'rgba(60,40,20,0.35)'; for (let k = 0; k < 8; k++) g.fillRect(w * x - s + k * s * 0.27, hor - s * 0.75, s * 0.06, s * 0.75); g.fillStyle = mix('#c8a870', S.light, 0.2); g.beginPath(); g.moveTo(w * x - s * 1.3, hor - s * 0.9); g.lineTo(w * x - s * 1.15, hor - s * 1.25); g.lineTo(w * x - s * 1.0, hor - s * 0.9); g.fill(); }
      for (let i = 0; i < 40; i++) { const x = R() * w; palmSil(g, x, hor + 2, 10 + R() * 20, mix('#26381a', S.mid, 0.25)); }
      if (land !== 'temples') for (let i = 0; i < 200; i++) { const x = R() * w; g.strokeStyle = mix('#3a5a24', S.mid, 0.2); g.lineWidth = 1; g.beginPath(); g.moveTo(x, hor + 4); g.lineTo(x + (R() - 0.5) * 6, hor - 8 - R() * 14); g.stroke(); }
      break;
    }
    case 'acropole': case 'iles': case 'detroit': {
      ridge(hor - h * 0.06, h * 0.07, far, 1.6); ridge(hor - h * 0.025, h * 0.04, near, 2.4);
      if (land === 'acropole') { const x = w * 0.22, s = w * 0.08; g.fillStyle = mix(near, '#000', 0.1); g.beginPath(); g.ellipse(x, hor - h * 0.04, s * 1.4, s * 0.45, 0, Math.PI, 0); g.fill(); g.fillStyle = mix('#ece4d0', S.light, 0.3); g.fillRect(x - s * 0.6, hor - h * 0.04 - s * 0.62, s * 1.2, s * 0.34); g.fillStyle = 'rgba(60,50,40,0.4)'; for (let k = 0; k < 9; k++) g.fillRect(x - s * 0.55 + k * s * 0.13, hor - h * 0.04 - s * 0.55, s * 0.04, s * 0.27); g.fillStyle = mix('#d8d0bc', S.light, 0.3); g.beginPath(); g.moveTo(x - s * 0.66, hor - h * 0.04 - s * 0.62); g.lineTo(x, hor - h * 0.04 - s * 0.8); g.lineTo(x + s * 0.66, hor - h * 0.04 - s * 0.62); g.fill(); }
      if (land === 'detroit') { g.fillStyle = mix(near, '#000', 0.15); g.beginPath(); g.moveTo(0, hor); g.lineTo(0, hor - h * 0.14); g.quadraticCurveTo(w * 0.15, hor - h * 0.16, w * 0.3, hor); g.fill(); g.beginPath(); g.moveTo(w, hor); g.lineTo(w, hor - h * 0.12); g.quadraticCurveTo(w * 0.85, hor - h * 0.13, w * 0.72, hor); g.fill(); }
      break;
    }
    case 'karst': case 'falaises_rouges': case 'japon': {
      if (land === 'karst' || land === 'japon') for (let i = 0; i < 14; i++) { const x = R() * w, s = h * (0.08 + R() * 0.18), c = mix(far, S.low, 0.2 + R() * 0.4); g.fillStyle = c; g.beginPath(); g.moveTo(x - s * 0.35, hor); g.bezierCurveTo(x - s * 0.4, hor - s * 0.9, x - s * 0.1, hor - s * 1.1, x, hor - s); g.bezierCurveTo(x + s * 0.15, hor - s * 1.05, x + s * 0.4, hor - s * 0.8, x + s * 0.35, hor); g.fill(); }
      if (land === 'falaises_rouges') { g.fillStyle = mix('#8a2e1e', S.mid, 0.25); g.beginPath(); g.moveTo(0, hor); g.lineTo(0, hor - h * 0.2); for (let x = 0; x < w * 0.55; x += 10) g.lineTo(x, hor - h * 0.2 + Math.sin(x * 0.03) * 6 + R() * 4 + x * 0.12); g.lineTo(w * 0.55, hor); g.fill();
        g.fillStyle = 'rgba(40,10,5,0.35)'; for (let i = 0; i < 40; i++) { const x = R() * w * 0.5; g.fillRect(x, hor - h * 0.18 + x * 0.12 + R() * 20, 2, 10 + R() * 30); }
        g.fillStyle = mix('#c83a28', S.light, 0.2); g.font = `bold ${Math.round(h * 0.06)}px serif`; g.fillText('赤壁', w * 0.08, hor - h * 0.08); }
      if (land === 'japon') { const x = w * 0.2, s = h * 0.1; g.fillStyle = mix('#2a2a2a', S.mid, 0.4); g.fillRect(x - s * 0.3, hor - s, s * 0.6, s); g.beginPath(); g.moveTo(x - s * 0.6, hor - s); g.quadraticCurveTo(x, hor - s * 1.3, x + s * 0.6, hor - s); g.fill(); }
      if (land === 'karst') { const x = w * 0.15, s = h * 0.09; for (let k = 0; k < 4; k++) { g.fillStyle = mix('#3a3030', S.mid, 0.4); g.fillRect(x - s * (0.25 - k * 0.04), hor - s * (0.3 + k * 0.3), s * (0.5 - k * 0.08), s * 0.22); g.beginPath(); g.moveTo(x - s * (0.45 - k * 0.06), hor - s * (0.08 + k * 0.3) - s * 0.22); g.quadraticCurveTo(x, hor - s * (0.18 + k * 0.3) - s * 0.3, x + s * (0.45 - k * 0.06), hor - s * (0.08 + k * 0.3) - s * 0.22); g.fill(); } }
      break;
    }
    case 'fjord': case 'cote': {
      ridge(hor - h * 0.16, h * 0.14, mix(far, '#ffffff', 0.08), 2.2);
      ridge(hor - h * 0.05, h * 0.06, mix(near, '#203028', 0.5), 3);
      for (let i = 0; i < 80; i++) { const x = R() * w, s = 6 + R() * 10; g.fillStyle = mix('#1e3028', S.mid, 0.3); g.beginPath(); g.moveTo(x - s * 0.3, hor - h * 0.02); g.lineTo(x, hor - h * 0.02 - s); g.lineTo(x + s * 0.3, hor - h * 0.02); g.fill(); }
      break;
    }
    case 'thebes': {     // rive ouest : la montagne thébaine ; rive est : les pylônes de Karnak
      ridge(hor - h * 0.08, h * 0.08, mix(S.low, '#c09060', 0.45), 0.8);
      for (const x of [0.2, 0.3]) { const s = w * 0.05; g.fillStyle = mix('#dcc494', S.light, 0.25); g.beginPath(); g.moveTo(w * x - s, hor); g.lineTo(w * x - s * 0.75, hor - s * 1.3); g.lineTo(w * x - s * 0.1, hor - s * 1.3); g.lineTo(w * x - s * 0.05, hor); g.fill(); g.beginPath(); g.moveTo(w * x + s * 0.05, hor); g.lineTo(w * x + s * 0.1, hor - s * 1.3); g.lineTo(w * x + s * 0.75, hor - s * 1.3); g.lineTo(w * x + s, hor); g.fill(); g.fillStyle = '#1f6fa8'; g.fillRect(w * x - s * 0.04, hor - s * 1.7, s * 0.04, s * 0.6); g.fillStyle = '#e8e0c8'; g.fillRect(w * x, hor - s * 1.7, s * 0.25, s * 0.08); }
      for (let i = 0; i < 26; i++) palmSil(g, R() * w, hor + 2, 10 + R() * 18, mix('#26381a', S.mid, 0.25));
      break;
    }
    case 'avaris': case 'kerma': {
      ridge(hor - 5, 10, mix(S.low, '#a88a5a', 0.4));
      if (land === 'avaris') { const x0 = w * 0.05, x1 = w * 0.42, ht = h * 0.05; g.fillStyle = mix('#a8885a', S.light, 0.2); g.fillRect(x0, hor - ht, x1 - x0, ht); g.fillStyle = 'rgba(60,40,20,0.35)'; for (let x = x0; x < x1; x += w * 0.02) g.fillRect(x, hor - ht - h * 0.012, w * 0.01, h * 0.012); }
      else { const x = w * 0.22, s = w * 0.07; g.fillStyle = mix('#a86a44', S.light, 0.2); g.fillRect(x - s, hor - s * 0.9, s * 2, s * 0.9); g.fillStyle = 'rgba(40,20,10,0.3)'; g.fillRect(x - s * 0.15, hor - s * 0.9, s * 0.3, s * 0.9);
        for (let i = 0; i < 14; i++) { const rx = R() * w, rs = 6 + R() * 18; g.fillStyle = mix('#3a3028', S.mid, 0.3); g.beginPath(); g.ellipse(rx, hor + 3, rs, rs * 0.45, 0, Math.PI, 0); g.fill(); } }
      for (let i = 0; i < 22; i++) palmSil(g, R() * w, hor + 2, 10 + R() * 16, mix('#26381a', S.mid, 0.25));
      break;
    }
    case 'jelling': case 'hedeby': {
      ridge(hor - h * 0.02, h * 0.025, mix(near, '#3a4a30', 0.4), 1.2);
      if (land === 'jelling') { for (const [x, s] of [[0.14, 0.06], [0.3, 0.05]]) { g.fillStyle = mix('#4a6a3a', S.mid, 0.3); g.beginPath(); g.ellipse(w * x, hor, w * s, h * 0.04, 0, Math.PI, 0); g.fill(); }
        g.fillStyle = mix('#8a8680', S.light, 0.2); g.fillRect(w * 0.22, hor - h * 0.035, w * 0.012, h * 0.035); }
      else { g.fillStyle = mix('#5a6a40', S.mid, 0.3); g.beginPath(); g.ellipse(w * 0.22, hor + 2, w * 0.2, h * 0.04, 0, Math.PI, 0); g.fill(); g.strokeStyle = mix('#3a3020', S.mid, 0.3); g.lineWidth = 2; for (let x = w * 0.06; x < w * 0.38; x += 5) { g.beginPath(); g.moveTo(x, hor - h * 0.03); g.lineTo(x, hor - h * 0.042); g.stroke(); } }
      for (let i = 0; i < 6; i++) { const x = w * (0.4 + R() * 0.5), s = w * (0.02 + R() * 0.02); g.fillStyle = mix('#3a3024', S.mid, 0.35); g.beginPath(); g.moveTo(x - s, hor); g.quadraticCurveTo(x, hor - s * 0.9, x + s, hor); g.fill(); }
      for (let i = 0; i < 50; i++) { const x = R() * w, s = 5 + R() * 9; g.fillStyle = mix('#1e3028', S.mid, 0.3); g.beginPath(); g.moveTo(x - s * 0.3, hor - h * 0.01); g.lineTo(x, hor - h * 0.01 - s); g.lineTo(x + s * 0.3, hor - h * 0.01); g.fill(); }
      break;
    }
    case 'stmalo': {
      const x0 = w * 0.04, x1 = w * 0.4, ht = h * 0.06; g.fillStyle = mix('#8a8478', S.light, 0.2); g.fillRect(x0, hor - ht, x1 - x0, ht);
      for (let i = 0; i < 14; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / 14, hh = ht * (0.6 + R() * 0.9); g.fillStyle = mix('#a8a094', S.light, 0.2); g.fillRect(x - w * 0.01, hor - ht - hh, w * 0.02, hh); g.fillStyle = mix('#4a4a52', S.mid, 0.3); g.beginPath(); g.moveTo(x - w * 0.012, hor - ht - hh); g.lineTo(x, hor - ht - hh - w * 0.012); g.lineTo(x + w * 0.012, hor - ht - hh); g.fill(); }
      g.fillStyle = mix('#6a6a72', S.mid, 0.25); g.fillRect(w * 0.21, hor - ht * 3.4, w * 0.008, ht * 1.6); g.beginPath(); g.moveTo(w * 0.206, hor - ht * 3.4); g.lineTo(w * 0.214, hor - ht * 4.2); g.lineTo(w * 0.222, hor - ht * 3.4); g.fill();
      break;
    }
    case 'loess': case 'xianyang': case 'remparts': case 'remparts_feu': case 'chu': {
      if (land === 'chu') { ridge(hor - h * 0.1, h * 0.1, mix(far, '#3a5a40', 0.35), 1.8); ridge(hor - h * 0.03, h * 0.05, mix(near, '#2a4a28', 0.5), 2.6);
        for (let i = 0; i < 160; i++) { const x = R() * w; g.strokeStyle = mix('#3a5a24', S.mid, 0.2); g.lineWidth = 1; g.beginPath(); g.moveTo(x, hor + 3); g.lineTo(x + (R() - 0.5) * 5, hor - 6 - R() * 12); g.stroke(); } break; }
      // plateau de lœss : falaises jaunes en gradins
      const lo = mix('#c8a468', S.light.length === 7 ? S.light : '#ffffff', 0.12), lo2 = mix('#9a7a48', S.mid, 0.25);
      for (let k = 0; k < 3; k++) { const y0 = hor - h * (0.12 - k * 0.035); g.fillStyle = mix(k % 2 ? lo2 : lo, S.low.length === 7 ? S.low : '#c0c0c0', 0.35 - k * 0.1); g.beginPath(); g.moveTo(0, hor); for (let x = 0; x <= w; x += 14) g.lineTo(x, y0 + Math.round(Math.sin(x * 0.006 + k * 2) * h * 0.012 / 4) * 4 + (R() < 0.08 ? -h * 0.01 : 0)); g.lineTo(w, hor); g.fill(); }
      if (land === 'xianyang') { const x = w * 0.24, s = w * 0.11; g.fillStyle = mix('#a8845a', S.light, 0.15); g.fillRect(x - s, hor - s * 0.35, s * 2, s * 0.35); g.fillRect(x - s * 0.7, hor - s * 0.6, s * 1.4, s * 0.25);
        g.fillStyle = mix('#6a2a1e', S.mid, 0.2); g.fillRect(x - s * 0.55, hor - s * 0.86, s * 1.1, s * 0.26); g.fillStyle = 'rgba(0,0,0,0.3)'; for (let k = 0; k < 10; k++) g.fillRect(x - s * 0.5 + k * s * 0.11, hor - s * 0.84, s * 0.03, s * 0.24);
        g.fillStyle = mix('#2a2826', S.mid, 0.2); g.beginPath(); g.moveTo(x - s * 0.85, hor - s * 0.84); g.quadraticCurveTo(x - s * 0.6, hor - s * 0.9, x - s * 0.45, hor - s * 1.08); g.lineTo(x + s * 0.45, hor - s * 1.08); g.quadraticCurveTo(x + s * 0.6, hor - s * 0.9, x + s * 0.85, hor - s * 0.84); g.closePath(); g.fill();
        g.fillStyle = '#1a1a1a'; for (const dx of [-0.9, 0.9]) { g.fillRect(x + dx * s - 2, hor - s * 0.35 - s * 0.4, 3, s * 0.4); g.fillRect(x + dx * s, hor - s * 0.75, s * 0.08, s * 0.12); } }
      if (land === 'remparts' || land === 'remparts_feu') cnWalls(g, w, hor, h, S, w * 0.04, w * 0.46, h * 0.045, land === 'remparts_feu');
      break;
    }
    case 'caraibes': case 'fort': {
      g.fillStyle = mix('#3a6a3a', S.mid, 0.3); g.beginPath(); g.moveTo(w * 0.02, hor); g.quadraticCurveTo(w * 0.15, hor - h * 0.08, w * 0.32, hor); g.fill();
      g.fillStyle = mix('#e8d8a8', S.light, 0.3); g.fillRect(w * 0.02, hor - 3, w * 0.32, 4);
      for (let i = 0; i < 12; i++) palmSil(g, w * (0.05 + R() * 0.25), hor - 2, 14 + R() * 16, mix('#1e3a1e', S.mid, 0.25));
      if (land === 'fort') { const x = w * 0.2, y = hor - h * 0.05, s = w * 0.06; g.fillStyle = mix('#a89a82', S.light, 0.25); g.beginPath(); g.moveTo(x - s, y + s * 0.3); g.lineTo(x - s * 0.8, y - s * 0.2); g.lineTo(x + s * 0.8, y - s * 0.2); g.lineTo(x + s, y + s * 0.3); g.fill(); g.fillStyle = 'rgba(40,30,20,0.4)'; for (let k = 0; k < 6; k++) g.fillRect(x - s * 0.7 + k * s * 0.28, y - s * 0.12, s * 0.08, s * 0.06); g.strokeStyle = '#2a1a10'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - s * 0.2); g.lineTo(x, y - s * 0.7); g.stroke(); g.fillStyle = '#c8302a'; g.fillRect(x, y - s * 0.7, s * 0.3, s * 0.18); }
      break;
    }
  }
}
// Eaux particulières des cinématiques.
const WATER = { huanghe: '#8a6a3a', nil: '#4a6a50' };
// Plaine (lœss, steppe, champs) en perspective, pour les batailles de l'armée.
const GROUNDS = { loess: ['#b89660', '#8a6a3c'], steppe: ['#9a9a5a', '#6a6a3a'], champ: ['#8a9a4a', '#5a6a2a'], boue: ['#7a6a4a', '#4a3e2a'], neige: ['#d8dce0', '#9aa0a8'] };
function paintGround(g, w, h, hor, S, seed, kind) {
  const [a, b] = GROUNDS[kind] || GROUNDS.loess, R = rng(seed * 13 + 5);
  const gr = g.createLinearGradient(0, hor, 0, h); gr.addColorStop(0, mix(a, S.low.length === 7 ? S.low : '#c0c0c0', 0.45)); gr.addColorStop(0.35, mix(a, S.light.length === 7 ? S.light : '#ffffff', 0.12)); gr.addColorStop(1, mix(b, '#000000', 0.25 - S.amb * 0.15));
  g.fillStyle = gr; g.fillRect(0, hor, w, h - hor);
  // sillons, touffes et ornières qui fuient vers l'horizon
  for (let i = 0; i < 420; i++) {
    const p = R(), y = hor + Math.pow(p, 1.8) * (h - hor), s = 1 + p * 9, x = R() * w;
    g.fillStyle = R() < 0.5 ? `rgba(40,30,15,${0.08 + p * 0.12})` : `rgba(255,240,200,${0.05 + p * 0.06})`;
    g.beginPath(); g.ellipse(x, y, s * 3, s * 0.5, 0, 0, TAU); g.fill();
  }
  if (kind === 'loess') for (let k = 0; k < 4; k++) { const y = hor + (h - hor) * (0.05 + k * 0.03); g.strokeStyle = 'rgba(90,60,30,0.25)'; g.lineWidth = 1 + k; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 20) g.lineTo(x, y + Math.sin(x * 0.01 + k) * 3); g.stroke(); }
}
// Armées en marche : rangs de soldats peints une fois, qui avancent pendant le plan.
// a : { col, acc, y (pied du premier rang, fraction de h), rows, size (hauteur d'un homme, fraction de h), dir, kind: inf|arb|chars|cav|mix, banner, x0, x1 }
function paintArmy(w, h, a, S, seed) {
  const R = rng(seed * 7 + 3), H = h * (a.size || 0.035), rows = a.rows || 5, x0 = (a.x0 ?? 0) * w, x1 = (a.x1 ?? 1) * w;
  const cw = Math.ceil((x1 - x0) + w * 0.4), top = H * (rows * 0.55 + 2.2), ch = Math.ceil(top + H * 0.3);
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; const g = cv.getContext('2d');
  const col = a.col || '#2a2622', acc = a.acc || '#b8402a', light = S.light.length === 7 ? S.light : '#ffffff';
  const haze = S.low.length === 7 ? S.low : '#c0c8d0';
  for (let r = rows - 1; r >= 0; r--) {
    const sc = 1 - r * 0.09, hh = H * sc, yb = ch - H * 0.2 - r * H * 0.55, hz = clamp(r * 0.07, 0, 0.42);
    const body = mix(col, haze, hz), skin = mix('#c89a70', haze, hz + 0.15), steel = mix('#b8b4a8', haze, hz);
    const kind = a.kind === 'mix' ? (r === 0 ? 'arb' : r === rows - 1 ? 'chars' : 'inf') : a.kind || 'inf';
    const step = kind === 'chars' ? hh * 3.2 : kind === 'cav' ? hh * 1.6 : hh * 0.42;
    for (let x = R() * step; x < cw - step * 0.5; x += step * (0.85 + R() * 0.3)) {
      const bx = x, bob = (R() - 0.5) * hh * 0.04;
      g.save(); g.translate(bx, yb + bob); if (a.dir === -1) g.scale(-1, 1);
      if (kind === 'chars') {
        g.fillStyle = mix('#3a2a1e', haze, hz); for (const dx of [hh * 0.9, hh * 1.2]) { g.beginPath(); g.ellipse(dx, -hh * 0.62, hh * 0.42, hh * 0.18, 0, 0, TAU); g.fill(); g.fillRect(dx + hh * 0.25, -hh * 0.95, hh * 0.1, hh * 0.35); g.fillRect(dx - hh * 0.3, -hh * 0.5, hh * 0.06, hh * 0.5); g.fillRect(dx + hh * 0.28, -hh * 0.5, hh * 0.06, hh * 0.5); }
        g.fillStyle = mix('#5a3a1e', haze, hz); g.fillRect(-hh * 0.45, -hh * 0.75, hh * 0.8, hh * 0.38);
        g.strokeStyle = mix('#2a1a10', haze, hz); g.lineWidth = Math.max(1, hh * 0.05); g.beginPath(); g.arc(-hh * 0.05, -hh * 0.32, hh * 0.32, 0, TAU); g.stroke();
        for (const dx of [-hh * 0.3, hh * 0.05]) { g.fillStyle = body; g.fillRect(dx, -hh * 1.25, hh * 0.18, hh * 0.5); g.fillStyle = skin; g.beginPath(); g.arc(dx + hh * 0.09, -hh * 1.32, hh * 0.08, 0, TAU); g.fill(); }
        g.strokeStyle = mix('#4a3018', haze, hz); g.beginPath(); g.moveTo(hh * 0.1, -hh * 1.0); g.lineTo(hh * 0.3, -hh * 2.0); g.stroke();
      } else if (kind === 'cav') {
        g.fillStyle = mix('#4a3020', haze, hz); g.beginPath(); g.ellipse(0, -hh * 0.62, hh * 0.45, hh * 0.18, 0, 0, TAU); g.fill(); g.fillRect(hh * 0.3, -hh * 0.95, hh * 0.1, hh * 0.35);
        for (const dx of [-0.3, -0.18, 0.2, 0.32]) g.fillRect(dx * hh, -hh * 0.5, hh * 0.06, hh * 0.5);
        g.fillStyle = body; g.fillRect(-hh * 0.1, -hh * 1.15, hh * 0.18, hh * 0.45); g.fillStyle = skin; g.beginPath(); g.arc(0, -hh * 1.22, hh * 0.08, 0, TAU); g.fill();
        g.strokeStyle = steel; g.lineWidth = Math.max(1, hh * 0.04); g.beginPath(); g.moveTo(-hh * 0.1, -hh * 0.8); g.lineTo(hh * 0.5, -hh * 1.6); g.stroke();
      } else {
        g.fillStyle = body; g.beginPath(); g.moveTo(-hh * 0.1, 0); g.lineTo(-hh * 0.09, -hh * 0.7); g.lineTo(hh * 0.09, -hh * 0.7); g.lineTo(hh * 0.1, 0); g.fill();
        g.fillStyle = mix(acc, haze, hz); g.fillRect(-hh * 0.1, -hh * 0.42, hh * 0.2, hh * 0.04);
        g.fillStyle = skin; g.beginPath(); g.arc(0, -hh * 0.8, hh * 0.085, 0, TAU); g.fill();
        g.fillStyle = mix('#1e1a18', haze, hz); g.beginPath(); g.arc(-hh * 0.04, -hh * 0.9, hh * 0.04, 0, TAU); g.fill();
        g.strokeStyle = mix('#4a3018', haze, hz); g.lineWidth = Math.max(1, hh * 0.035);
        if (kind === 'arb') { g.beginPath(); g.moveTo(-hh * 0.05, -hh * 0.55); g.lineTo(hh * 0.3, -hh * 0.6); g.stroke(); g.beginPath(); g.moveTo(hh * 0.26, -hh * 0.72); g.lineTo(hh * 0.28, -hh * 0.46); g.stroke(); }
        else { g.beginPath(); g.moveTo(hh * 0.12, 0); g.lineTo(hh * 0.18 + (R() - 0.5) * hh * 0.08, -hh * 1.6); g.stroke(); g.fillStyle = steel; g.fillRect(hh * 0.16, -hh * 1.6, hh * 0.14, hh * 0.04); }
      }
      g.restore();
    }
    // étendards au-dessus des rangs
    if (a.banner && r % 2 === 1) for (let x = R() * hh * 6; x < cw; x += hh * (5 + R() * 4)) {
      g.strokeStyle = mix('#3a2a1a', haze, hz); g.lineWidth = Math.max(1, hh * 0.04); g.beginPath(); g.moveTo(x, yb); g.lineTo(x, yb - hh * 2.3); g.stroke();
      g.fillStyle = mix(a.banner, haze, hz * 0.7); g.fillRect(x, yb - hh * 2.3, hh * 0.45, hh * 0.8);
      g.fillStyle = mix(light, a.banner, 0.5); g.fillRect(x, yb - hh * 2.3, hh * 0.45, hh * 0.08);
    }
  }
  // lumière de la scène
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = rgba(light, 0.1); g.fillRect(0, 0, cw, ch); g.globalCompositeOperation = 'source-over';
  return { cv, x: x0 - w * 0.2, y: h * a.y - ch + H * 0.2, dir: a.dir || 1, speed: a.speed ?? 1 };
}
// Ville chinoise à murailles de terre damée, avec tours de porte (Handan, Ji, Daliang, Linzi).
function cnWalls(g, w, hor, h, S, x0, x1, ht, burning) {
  const wall = mix('#b08a58', S.light.length === 7 ? S.light : '#ffffff', 0.15), dark = mix('#6a4e2e', S.mid, 0.2), roof = mix('#3a3632', S.mid, 0.2);
  g.fillStyle = dark; g.fillRect(x0, hor - ht, x1 - x0, ht);
  g.fillStyle = wall; g.fillRect(x0, hor - ht, x1 - x0, ht * 0.82);
  g.fillStyle = 'rgba(80,50,20,0.25)'; for (let y = hor - ht; y < hor; y += Math.max(2, ht * 0.12)) g.fillRect(x0, y, x1 - x0, 1);
  for (const fx of [0.12, 0.5, 0.88]) { const x = x0 + (x1 - x0) * fx, tw = ht * 1.6, th = ht * 0.8;
    g.fillStyle = mix('#7a5030', S.mid, 0.2); g.fillRect(x - tw / 2, hor - ht - th, tw, th);
    g.fillStyle = roof; g.beginPath(); g.moveTo(x - tw * 0.8, hor - ht - th + 2); g.quadraticCurveTo(x - tw * 0.55, hor - ht - th - ht * 0.1, x - tw * 0.4, hor - ht - th - ht * 0.45); g.lineTo(x + tw * 0.4, hor - ht - th - ht * 0.45); g.quadraticCurveTo(x + tw * 0.55, hor - ht - th - ht * 0.1, x + tw * 0.8, hor - ht - th + 2); g.closePath(); g.fill();
    if (fx === 0.5) { g.fillStyle = '#1a120c'; g.beginPath(); g.moveTo(x - ht * 0.35, hor); g.lineTo(x - ht * 0.35, hor - ht * 0.5); g.arc(x, hor - ht * 0.5, ht * 0.35, Math.PI, 0); g.lineTo(x + ht * 0.35, hor); g.fill(); } }
  if (burning) for (let i = 0; i < 6; i++) { const x = x0 + (x1 - x0) * (0.1 + i * 0.16); const gr = g.createRadialGradient(x, hor - ht, 0, x, hor - ht, ht * 2); gr.addColorStop(0, 'rgba(255,150,50,0.7)'); gr.addColorStop(1, 'rgba(255,80,20,0)'); g.fillStyle = gr; g.fillRect(x - ht * 2, hor - ht * 3, ht * 4, ht * 3); g.fillStyle = 'rgba(40,30,30,0.35)'; g.beginPath(); g.ellipse(x + ht, hor - ht * 4, ht * 1.5, ht * 2.5, 0.4, 0, TAU); g.fill(); }
}
function palmSil(g, x, y, s, col) { g.strokeStyle = col; g.lineWidth = Math.max(1, s * 0.07); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 0.1, y - s * 0.5, x + s * 0.05, y - s); g.stroke(); g.fillStyle = col; for (let i = 0; i < 6; i++) { const a = Math.PI + i * Math.PI / 5; g.beginPath(); g.moveTo(x + s * 0.05, y - s); g.quadraticCurveTo(x + s * 0.05 + Math.cos(a) * s * 0.3, y - s - s * 0.2, x + s * 0.05 + Math.cos(a) * s * 0.55, y - s + Math.abs(Math.sin(a)) * s * 0.15 + s * 0.12); g.lineTo(x + s * 0.05 + Math.cos(a) * s * 0.4, y - s + s * 0.05); g.fill(); } }
function paintFleet(g, w, h, f, S, R, t, base) {
  const n = f.n || 1;
  // les navires lointains : rangés en profondeur, plus petits et plus voilés vers l'horizon
  const order = [];
  for (let i = 0; i < n; i++) order.push({ i, dy: (R() - 0.5) * h * 0.035, x: f.x != null && n === 1 ? w * f.x : w * (0.06 + (i + 0.2 + R() * 0.6) / n * 0.88) });
  order.sort((a, b) => a.dy - b.dy);
  for (const o of order) {
    const type = f.types[o.i % f.types.length];
    const y = h * f.y + o.dy, sc = 1 + o.dy / h * 6;
    const px = w * f.size * (0.8 + R() * 0.35) * sc;
    const haze = clamp(0.62 - f.size * 2.5 - o.dy / h * 3, 0.12, 0.7);
    const cw = Math.ceil(px * 1.6), ch = Math.ceil(px * 1.2), cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const c = cv.getContext('2d');
    drawShipSide(c, type, f.civ, cw / 2, ch * 0.8, px, t + o.i, { dir: f.dir || 1, fire: f.fire && (o.i % 2 === 0), crew: px > 120 });
    c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(${hazeOf(S)},${haze})`; c.fillRect(0, 0, cw, ch);
    g.drawImage(cv, o.x - cw / 2, y - ch * 0.8);
  }
}
const hazeOf = S => { const [r, g2, b] = hexRgb(S.low.length === 7 ? S.low : '#c0c8d0'); return `${r},${g2},${b}`; };

// Prépare un plan : fond peint + navires proches peints un à un (même touche de peinture que le fond).
export function prepareShot(w, h, shot, seed = 1) {
  const base = paintShotBase(w, h, shot, seed);
  const S = SKIES[shot.sky] || SKIES.jour, near = [];
  for (const f of shot.fleets || []) if (f.size >= 0.2) {
    const n = f.n || 1;
    for (let i = 0; i < n; i++) {
      const type = f.types[i % f.types.length], px = w * f.size * (n > 1 ? (i % 2 ? 0.86 : 1.08) : 1);
      const cw = Math.ceil(px * 1.5), ch = Math.ceil(px * 1.05);
      const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      const g = cv.getContext('2d'), ox = cw / 2, oy = ch * 0.8;
      drawShipSide(g, type, f.civ, ox, oy, px, i * 0.4, { dir: f.dir || 1, light: S.light });
      // lumière de la scène : teinte chaude ou froide sur le navire
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = rgba(S.light.length === 7 ? S.light : '#ffffff', 0.12); g.fillRect(0, 0, cw, ch);
      const sh = g.createLinearGradient(0, 0, 0, ch); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, `rgba(0,0,0,${0.55 - S.amb * 0.3})`); g.fillStyle = sh; g.fillRect(0, 0, cw, ch);
      g.globalCompositeOperation = 'source-over';
      // touche de peinture, en gardant la silhouette nette (sinon un halo rectangulaire apparaît)
      try { const keep = document.createElement('canvas'); keep.width = cw; keep.height = ch; keep.getContext('2d').drawImage(cv, 0, 0);
        painterly(cv, px > 300 ? 2 : 1, 0.2); g.globalCompositeOperation = 'destination-in'; g.drawImage(keep, 0, 0); g.globalCompositeOperation = 'source-over'; } catch {}
      const x0 = f.x != null && n === 1 ? w * f.x : w * (0.1 + (i + 0.5) / n * 0.8) + (i % 2 ? 1 : -1) * w * 0.03;
      near.push({ cv, ox, oy, x0, y: h * f.y + (n > 1 ? (i % 2 ? -1 : 1) * h * 0.025 : 0), px, dir: f.dir || 1, fire: f.fire && i % 2 === 0, k: i });
    }
  }
  near.sort((a, b) => a.y - b.y);
  const armies = (shot.armies || []).map((a, k) => paintArmy(w, h, a, S, seed * 5 + k));
  return { base, near, armies };
}

// Dessine un plan à l'instant t (secondes depuis le début du plan).
export function drawShot(g, w, h, shot, prep, t) {
  // travelling lent
  const zoom = 1.04 + t * 0.006, px = Math.sin(t * 0.05) * w * 0.012 - t * w * 0.002;
  g.save();
  g.translate(w / 2, h / 2); g.scale(zoom, zoom); g.translate(-w / 2 + px, -h / 2);
  g.drawImage(prep.base, 0, 0, w, h);
  // armées : elles avancent lentement, en rangs (la plus lointaine d'abord)
  for (const a of prep.armies || []) g.drawImage(a.cv, a.x + a.dir * t * w * 0.006 * a.speed, a.y + Math.sin(t * 3.1) * h * 0.0015);
  // flottes proches : elles tanguent et avancent
  for (const s of prep.near) {
    const x = s.x0 + s.dir * t * w * 0.005, y = s.y + Math.sin(t * 0.9 + s.k * 1.7) * h * 0.004;
    g.save(); g.translate(x, y); g.rotate(Math.sin(t * 0.7 + s.k) * 0.012);
    // reflet sombre dans l'eau
    g.save(); g.scale(1, -0.3); g.globalAlpha = 0.1; g.drawImage(s.cv, -s.ox, -s.oy); g.restore();
    g.drawImage(s.cv, -s.ox, -s.oy);
    if (s.fire) for (let k = 0; k < 5; k++) fireSide(g, (k - 2) * s.px * 0.16 * s.dir, -s.px * 0.07, s.px * 0.05 * (0.7 + 0.3 * Math.sin(t * 7 + k)), t + k);
    g.restore();
    g.fillStyle = 'rgba(255,255,255,0.22)'; for (let k = 0; k < 9; k++) g.fillRect(x - s.px * 0.5 + k * s.px * 0.12 + Math.sin(t * 2 + k) * 4, y + 2 + (k % 2) * 3, s.px * 0.06, 1.5);
  }
  // effets
  const fx = shot.fx || [];
  if (fx.includes('fleches')) { g.strokeStyle = 'rgba(30,20,10,0.7)'; g.lineWidth = 1.2; for (let i = 0; i < 60; i++) { const u = ((t * 0.35 + i * 0.137) % 1), x = w * (0.1 + (i * 0.173) % 0.8) + u * w * 0.3, y = h * 0.6 - Math.sin(u * Math.PI) * h * 0.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 8, y + (u < 0.5 ? 4 : -4)); g.stroke(); } }
  if (fx.includes('fumee') || fx.includes('canons')) { const col = fx.includes('canons') && !fx.includes('fumee') ? '215,210,200' : '45,40,38';
    for (let i = 0; i < 22; i++) { const u = (t * 0.05 + i / 22) % 1, x = w * ((i * 0.37 + 0.05) % 0.9) + u * w * 0.12, y = h * 0.6 - u * h * 0.42, r = h * (0.05 + u * 0.16);
      const a = 0.28 * Math.sin(Math.PI * u); const gr = g.createRadialGradient(x, y, r * 0.1, x, y, r); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(0.6, `rgba(${col},${a * 0.5})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 1.4, r, 0, 0, TAU); g.fill(); } }
  if (fx.includes('canons')) { const ph = (t * 0.8) % 1; if (ph < 0.08) { g.fillStyle = 'rgba(255,220,140,0.9)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w * (0.3 + i * 0.08), h * 0.7, h * 0.012, 0, TAU); g.fill(); } } }
  if (fx.includes('torches')) for (let i = 0; i < 10; i++) { const x = w * (0.1 + i * 0.09), y = h * 0.58; const gr = g.createRadialGradient(x, y, 0, x, y, h * 0.03); gr.addColorStop(0, 'rgba(255,200,100,0.9)'); gr.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, h * 0.03 * (0.8 + 0.2 * Math.sin(t * 9 + i)), 0, TAU); g.fill(); }
  if (fx.includes('poussiere')) for (let i = 0; i < 16; i++) { const u = (t * 0.04 + i / 16) % 1, x = w * ((i * 0.29 + 0.03) % 1) + u * w * 0.1, y = h * 0.72 - u * h * 0.2, r = h * (0.05 + u * 0.12); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(190,160,110,${0.22 * Math.sin(Math.PI * u)})`); gr.addColorStop(1, 'rgba(190,160,110,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0, 0, TAU); g.fill(); }
  if (fx.includes('incendie')) for (let i = 0; i < 8; i++) { const x = w * (0.06 + i * 0.05), y = h * 0.53; for (let k = 0; k < 3; k++) fireSide(g, x + k * 6, y, h * 0.03 * (0.7 + 0.3 * Math.sin(t * 6 + i + k)), t + i * 2 + k); }
  if (fx.includes('pluie')) { g.strokeStyle = 'rgba(200,210,220,0.35)'; g.lineWidth = 1; for (let i = 0; i < 260; i++) { const x = ((i * 97.3 + t * 300) % w), y = ((i * 53.1 + t * 900) % h); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 16); g.stroke(); } if (Math.sin(t * 1.3) > 0.985) { g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(0, 0, w, h); } }
  g.restore();
  // lumière chaude du feu
  if ((shot.fleets || []).some(f => f.fire)) { const gr = g.createRadialGradient(w * 0.5, h * 0.7, 0, w * 0.5, h * 0.7, w * 0.6); gr.addColorStop(0, `rgba(255,120,40,${0.12 + 0.04 * Math.sin(t * 7)})`); gr.addColorStop(1, 'rgba(255,100,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  // vignette et grain
  const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
  // bandes noires (format cinéma)
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h * 0.07); g.fillRect(0, h * 0.93, w, h * 0.07);
}

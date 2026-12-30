// backdrop.js — Fonds peints des menus (écran titre, camp, arbre…), dessinés une fois sur canvas.
// Aucune image externe : ciel, montagnes, château, fumées et deux armées faites avec les figurines du jeu.

import { sprite, shade, brushTexture, painterly } from './sprites.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Figurine teintée (perspective atmosphérique : les rangs du fond se fondent dans la brume).
const tintCache = new Map();
function tinted(type, color, haze, amt, flip) {
  const key = [type, color, haze, amt.toFixed(2), flip].join('|');
  let c = tintCache.get(key);
  if (c) return c;
  const s = sprite(type, color);
  c = document.createElement('canvas'); c.width = s.width; c.height = s.height;
  const g = c.getContext('2d');
  if (flip) { g.translate(s.width, 0); g.scale(-1, 1); }
  g.drawImage(s, 0, 0);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (amt > 0) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = amt; g.fillStyle = haze; g.fillRect(0, 0, c.width, c.height); }
  tintCache.set(key, c);
  return c;
}

const PALETTES = {
  // Écran titre : la bataille au soleil couchant.
  title: { sky: ['#1d1530', '#5b2a45', '#c4552c', '#f3a65a'], sun: '#ffd88a', far: '#5a3a52', mid: '#3a2632', ground: ['#4a3624', '#1c140e'], haze: '#d9824a', armies: true, castle: true, smoke: true },
  // Le camp : crépuscule bleu, tentes et feux.
  camp: { sky: ['#0c1226', '#1e2a4d', '#4b4466', '#a86a52'], sun: '#f4e6c0', moon: true, far: '#2a2e4a', mid: '#1f2236', ground: ['#2c2a26', '#121110'], haze: '#5a5a80', tents: true, castle: true, smoke: true },
  // L'arbre et les écrans calmes : nuit étoilée sur les montagnes.
  night: { sky: ['#05070f', '#0d1430', '#1c2550', '#33406a'], moon: true, stars: true, far: '#151b33', mid: '#0e1324', ground: ['#10131c', '#07080c'], haze: '#2a3560' },
  // Victoire / chapitres : aube dorée sur le champ de bataille.
  dawn: { sky: ['#20304f', '#5a6a8a', '#d9a066', '#f6d59a'], sun: '#fff2c8', far: '#6a6a80', mid: '#4a4650', ground: ['#5a4a30', '#231a10'], haze: '#e8c088', armies: 'won', castle: true, smoke: true },
};

export function paintBackdrop(cv, w, h, variant = 'title') {
  const P = PALETTES[variant] || PALETTES.title;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.max(1, Math.round(w * dpr)); cv.height = Math.max(1, Math.round(h * dpr));
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const R = rng(variant.length * 7919 + 13);
  const hz = h * 0.56;                     // ligne d'horizon

  // Ciel
  const sky = g.createLinearGradient(0, 0, 0, hz);
  P.sky.forEach((c, i) => sky.addColorStop(i / (P.sky.length - 1), c));
  g.fillStyle = sky; g.fillRect(0, 0, w, hz + 2);
  if (P.stars) {
    for (let i = 0; i < 160; i++) {
      g.globalAlpha = 0.3 + R() * 0.7; g.fillStyle = '#fff';
      const r = R() < 0.1 ? 1.6 : 0.8;
      g.beginPath(); g.arc(R() * w, R() * hz * 0.9, r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  // Soleil ou lune, avec halo
  const sx = w * (P.moon ? 0.78 : 0.62), sy = P.moon ? h * 0.16 : hz - h * 0.06, sr = Math.min(w, h) * (P.moon ? 0.045 : 0.09);
  const halo = g.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 6);
  halo.addColorStop(0, P.moon ? 'rgba(220,230,255,.35)' : 'rgba(255,220,150,.55)'); halo.addColorStop(1, 'rgba(255,200,150,0)');
  g.fillStyle = halo; g.fillRect(0, 0, w, hz);
  g.fillStyle = P.moon ? '#eef0ff' : P.sun; g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill();
  // Nuages étirés
  for (let i = 0; i < 7; i++) {
    const cx = R() * w, cy = hz * (0.15 + R() * 0.55), cw = w * (0.15 + R() * 0.25), ch = h * (0.012 + R() * 0.02);
    g.globalAlpha = 0.25 + R() * 0.25; g.fillStyle = shade(P.sky[1], -0.2);
    g.beginPath(); g.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;

  // Montagnes lointaines puis collines
  const ridge = (base, amp, color, rough, seedOff) => {
    const r2 = rng(seedOff);
    g.fillStyle = color; g.beginPath(); g.moveTo(0, h);
    let y = base - r2() * amp;
    for (let x = 0; x <= w + 20; x += 20) {
      y += (r2() - 0.5) * rough; y = Math.max(base - amp, Math.min(base, y));
      g.lineTo(x, y);
    }
    g.lineTo(w, h); g.closePath(); g.fill();
  };
  ridge(hz - h * 0.02, h * 0.16, P.far, h * 0.05, 11);
  // Château sur sa colline
  if (P.castle) castle(g, w * 0.16, hz - h * 0.05, Math.min(w, h) * 0.11, P.mid);
  ridge(hz + h * 0.03, h * 0.06, P.mid, h * 0.02, 23);

  // Sol
  const gr = g.createLinearGradient(0, hz, 0, h);
  gr.addColorStop(0, P.ground[0]); gr.addColorStop(1, P.ground[1]);
  g.fillStyle = gr; g.fillRect(0, hz + h * 0.02, w, h);
  // Herbes et cailloux
  for (let i = 0; i < 220; i++) {
    const y = hz + h * 0.04 + R() ** 0.7 * h * 0.44, k = (y - hz) / (h - hz);
    g.globalAlpha = 0.15 + k * 0.3; g.fillStyle = R() < 0.5 ? shade(P.ground[0], 0.15) : shade(P.ground[0], -0.3);
    g.fillRect(R() * w, y, 2 + k * 6, 1 + k * 2);
  }
  g.globalAlpha = 1;

  // Fumées
  if (P.smoke) for (let i = 0; i < 6; i++) smoke(g, w * (0.25 + R() * 0.55), hz + h * (0.02 + R() * 0.08), h * (0.08 + R() * 0.1), R);
  if (P.tents) camp(g, w, h, hz, P, R);
  if (P.armies) armies(g, w, h, hz, P, R);

  // Flèches dans le ciel
  if (P.armies === true) {
    g.strokeStyle = 'rgba(20,14,10,.75)'; g.lineWidth = 1.4;
    for (let i = 0; i < 26; i++) {
      const x = w * (0.2 + R() * 0.3), y = hz * (0.35 + R() * 0.4), L = Math.min(w, h) * 0.025;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + L, y + L * 0.25); g.stroke();
    }
  }

  // Vignette (plus sombre en bas et sur les côtés : les fenêtres restent lisibles)
  const vg = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.3, w / 2, h * 0.5, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)');
  g.fillStyle = vg; g.fillRect(0, 0, w, h);
}

function castle(g, x, base, s, color) {
  g.fillStyle = color;
  const tower = (tx, tw, th) => {
    g.fillRect(tx - tw / 2, base - th, tw, th);
    for (let k = 0; k < 3; k++) g.fillRect(tx - tw / 2 + k * tw / 2.5, base - th - s * 0.06, tw / 5, s * 0.06);
  };
  g.fillRect(x - s * 0.9, base - s * 0.45, s * 1.8, s * 0.45);
  for (let k = 0; k < 9; k++) g.fillRect(x - s * 0.9 + k * s * 0.2, base - s * 0.5, s * 0.1, s * 0.05);
  tower(x - s * 0.9, s * 0.28, s * 0.75); tower(x + s * 0.9, s * 0.28, s * 0.75); tower(x, s * 0.36, s * 1.05);
  // Fanion
  g.fillRect(x - 1, base - s * 1.4, 2, s * 0.3);
  g.fillStyle = '#b33a2a'; g.beginPath(); g.moveTo(x + 1, base - s * 1.4); g.lineTo(x + s * 0.22, base - s * 1.34); g.lineTo(x + 1, base - s * 1.28); g.fill();
  // Fenêtres éclairées
  g.fillStyle = 'rgba(255,190,90,.8)';
  g.fillRect(x - s * 0.05, base - s * 0.8, s * 0.06, s * 0.1); g.fillRect(x - s * 0.93, base - s * 0.55, s * 0.05, s * 0.08);
}

function smoke(g, x, y, s, R) {
  for (let k = 0; k < 5; k++) {
    const cx = x + (R() - 0.3) * s * 0.6 + k * s * 0.18, cy = y - k * s * 0.45, r = s * (0.25 + k * 0.12);
    const gd = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    gd.addColorStop(0, 'rgba(70,60,60,.28)'); gd.addColorStop(1, 'rgba(70,60,60,0)');
    g.fillStyle = gd; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  }
}

function banner(g, x, y, hgt, color, flip) {
  g.strokeStyle = '#2a1e14'; g.lineWidth = Math.max(1.5, hgt * 0.03);
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - hgt); g.stroke();
  const d = flip ? -1 : 1, bw = hgt * 0.42, bh = hgt * 0.3;
  g.fillStyle = color; g.beginPath(); g.moveTo(x, y - hgt); g.lineTo(x + d * bw, y - hgt + bh * 0.15);
  g.lineTo(x + d * bw * 0.8, y - hgt + bh * 0.55); g.lineTo(x + d * bw, y - hgt + bh); g.lineTo(x, y - hgt + bh); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,215,120,.8)'; g.beginPath(); g.arc(x + d * bw * 0.4, y - hgt + bh * 0.5, bh * 0.18, 0, Math.PI * 2); g.fill();
}

// Deux armées qui se chargent : bleus à gauche, rouges à droite, en rangs du fond vers l'avant.
function armies(g, w, h, hz, P, R) {
  const won = P.armies === 'won';
  const blue = ['fantassin', 'bouclier', 'piquier', 'chevalier', 'cavalier', 'archer', 'arbaletrier', 'fantassin'];
  const red = ['fantassin', 'piquier', 'cavalier', 'bouclier', 'chevalier', 'fantassin', 'arbaletrier'];
  const rows = 6;
  for (let r = 0; r < rows; r++) {
    const k = r / (rows - 1);                         // 0 = fond, 1 = devant
    const y = hz + h * (0.06 + k * k * 0.36);
    const size = h * (0.05 + k * 0.17);
    const haze = 0.65 * (1 - k);
    const gap = w * (0.02 + (1 - k) * 0.02);
    const spacing = size * 0.55;
    // Bleus : de la gauche vers le centre
    const bEnd = w * 0.5 - gap, n1 = Math.ceil((bEnd + size) / spacing);
    for (let i = 0; i < n1; i++) {
      const x = bEnd - i * spacing + (R() - 0.5) * spacing * 0.4, t = blue[(i + r) % blue.length];
      put(g, t, '#2f6fdf', P.haze, haze, false, x, y + (R() - 0.5) * size * 0.08, size);
      if (i % 5 === 2 && k < 0.8) banner(g, x - spacing * 0.3, y - size * 0.15, size * 1.3, '#2f5fbf', false);
    }
    if (won && r < 2) continue;                      // l'aube : l'ennemi a fui, il ne reste que quelques rangs au loin
    const rStart = w * 0.5 + gap, n2 = Math.ceil((w - rStart + size) / spacing);
    for (let i = 0; i < n2; i++) {
      if (won && R() < 0.75) continue;
      const x = rStart + i * spacing + (R() - 0.5) * spacing * 0.4, t = red[(i + r * 2) % red.length];
      put(g, t, '#d23c3c', P.haze, haze, true, x, y + (R() - 0.5) * size * 0.08, size);
      if (i % 5 === 3 && k < 0.8) banner(g, x + spacing * 0.3, y - size * 0.15, size * 1.3, '#a82a2a', true);
    }
    // Poussière au point de choc
    if (!won) {
      const dx = w * 0.5, gd = g.createRadialGradient(dx, y - size * 0.2, 0, dx, y - size * 0.2, size * 1.2);
      gd.addColorStop(0, 'rgba(200,160,110,.35)'); gd.addColorStop(1, 'rgba(200,160,110,0)');
      g.fillStyle = gd; g.beginPath(); g.arc(dx, y - size * 0.2, size * 1.2, 0, Math.PI * 2); g.fill();
    }
  }
}

function put(g, type, color, haze, amt, flip, x, y, size) {
  const s = tinted(type, color, haze, amt, flip), k = size / 128;
  g.drawImage(s, x - s.width * k / 2, y - s.height * k * 0.88, s.width * k, s.height * k);
}

// Le camp : tentes rayées, feu de camp, sentinelles.
function camp(g, w, h, hz, P, R) {
  const tents = [[0.08, 0.7, 1.0], [0.3, 0.62, 0.7], [0.62, 0.64, 0.8], [0.86, 0.72, 1.1], [0.47, 0.58, 0.5]];
  for (const [fx, fy, sc] of tents.sort((a, b) => a[1] - b[1])) {
    const x = w * fx, y = h * fy, s = Math.min(w, h) * 0.16 * sc;
    g.fillStyle = '#d8cbb0'; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x, y - s * 0.9); g.lineTo(x + s, y); g.closePath(); g.fill();
    g.save(); g.clip();
    g.fillStyle = '#2f5fbf';
    for (let k = -3; k <= 3; k += 2) { g.beginPath(); g.moveTo(x + k * s / 4, y); g.lineTo(x, y - s * 0.9); g.lineTo(x + (k + 1) * s / 4, y); g.fill(); }
    g.fillStyle = 'rgba(0,0,30,.45)'; g.fillRect(x, y - s, s, s);
    g.restore();
    g.fillStyle = '#1a1410'; g.beginPath(); g.moveTo(x - s * 0.15, y); g.lineTo(x, y - s * 0.45); g.lineTo(x + s * 0.15, y); g.fill();
    banner(g, x, y - s * 0.88, s * 0.5, '#2f5fbf', false);
  }
  // Feu de camp
  const fx = w * 0.5, fy = h * 0.82, fs = Math.min(w, h) * 0.05;
  const glow = g.createRadialGradient(fx, fy, 0, fx, fy, fs * 8);
  glow.addColorStop(0, 'rgba(255,160,60,.55)'); glow.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = glow; g.fillRect(fx - fs * 8, fy - fs * 8, fs * 16, fs * 16);
  for (const [c, s] of [['#c0391b', 1], ['#f08a24', 0.7], ['#ffd65a', 0.4]]) {
    g.fillStyle = c; g.beginPath(); g.moveTo(fx - fs * s, fy); g.quadraticCurveTo(fx - fs * s * 0.6, fy - fs * 1.4 * s, fx, fy - fs * 2.2 * s);
    g.quadraticCurveTo(fx + fs * s * 0.6, fy - fs * 1.4 * s, fx + fs * s, fy); g.fill();
  }
  // Soldats autour du feu
  const around = [['fantassin', -2.6, false], ['archer', -1.6, false], ['chevalier', 1.7, true], ['bouclier', 2.7, true]];
  for (const [t, dx, flip] of around) put(g, t, '#2f6fdf', '#ff9a40', 0.12, flip, fx + dx * fs * 1.6, fy + fs * 0.4, fs * 3.4);
  // Feux ennemis sur les collines
  for (let i = 0; i < 9; i++) {
    const x = w * (0.55 + R() * 0.4), y = hz + h * (0.0 + R() * 0.03);
    g.fillStyle = 'rgba(255,150,60,.9)'; g.beginPath(); g.arc(x, y, 1.5 + R() * 1.5, 0, Math.PI * 2); g.fill();
  }
}

// ---------- Cinématiques : grandes planches peintes ----------
// Chaque scène est composée comme un tableau (ciel, nuages, montagnes, décor, foules en silhouettes),
// puis passée au filtre « peinture » (touches de pinceau + trait d'encre) : tout le tableau a la même matière.
// campui.js l'anime ensuite (lent travelling, flammes, fumée, neige) et y pose les personnages.
export const SCENE_LIGHT = {
  day: { sky: ['#2f5f9c', '#6f9cc8', '#bcd4e2', '#efe6cf'], light: '#fff0d0', shadow: '#2a3450', far: '#8796ae', mid: '#56664c', ground: ['#66763a', '#262c16'], haze: '#d6e0ea', sun: [0.72, 0.18] },
  dawn: { sky: ['#232c50', '#6c5f86', '#e09a6c', '#fbdca2'], light: '#ffd49a', shadow: '#2c2440', far: '#8c7a92', mid: '#544250', ground: ['#584630', '#1c140c'], haze: '#f2c494', sun: [0.66, 0.5] },
  dusk: { sky: ['#1a1434', '#5e2646', '#cc522a', '#f6ac58'], light: '#ffae5a', shadow: '#2a1428', far: '#5c3a4e', mid: '#38222e', ground: ['#46301e', '#140c06'], haze: '#e0804c', sun: [0.6, 0.52] },
  night: { sky: ['#03050c', '#0a1230', '#18275a', '#33507e'], light: '#b0c4ff', shadow: '#03040a', far: '#18213c', mid: '#0d1326', ground: ['#0f131e', '#040508'], haze: '#2a3a6a', sun: [0.78, 0.16] },
  fire: { sky: ['#0c0306', '#360a0e', '#86240f', '#e8722a'], light: '#ff9a44', shadow: '#12040a', far: '#2c1216', mid: '#1a0a0c', ground: ['#2a140c', '#080303'], haze: '#c8501e', sun: [0.5, 0.6] },
};
export const lightOf = sc => SCENE_LIGHT[(sc.fx || []).includes('fire') ? 'fire' : sc.time] || SCENE_LIGHT.day;

const hexRgb = c => { if (c[0] === '#') { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; } return c.slice(c.indexOf('(') + 1, c.indexOf(')')).split(',').map(Number); };
const mixC = (a, b, t) => { const A = hexRgb(a), B = hexRgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
const alpha = (c, a) => { const [r, g, b] = hexRgb(c); return `rgba(${r},${g},${b},${a})`; };

export function paintScene(cv, w, h, sc) {
  // rendu interne limité (le filtre coûte cher) : l'image est ensuite agrandie à l'écran, ce qui adoucit encore la touche
  const dpr = Math.min(2, window.devicePixelRatio || 1), k = Math.min(dpr, 1280 / w, 820 / h);
  cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.setTransform(k, 0, 0, k, 0, 0);
  const T = lightOf(sc), R = rng(JSON.stringify(sc.text || '').length * 31 + (sc.bg || '').length * 7 + 7);
  if (sc.bg === 'hall') hallPlate(g, w, h, sc, T, R);
  else landPlate(g, w, h, sc, T, R);
  g.setTransform(1, 0, 0, 1, 0, 0);
  brushTexture(g, cv.width, cv.height, 'plate' + (sc.bg || ''), Math.round(cv.width * cv.height / 90), Math.max(1, cv.width / 700));
  painterly(cv, cv.width > 900 ? 3 : 2, 0.55);
}

function landPlate(g, w, h, sc, T, R) {
  const fx = sc.fx || [], fire = fx.includes('fire'), S = Math.min(w, h);
  const hz = h * (sc.bg === 'tower' ? 0.62 : 0.58);
  // --- ciel ---
  const sky = g.createLinearGradient(0, 0, 0, hz);
  T.sky.forEach((c, i) => sky.addColorStop(i / (T.sky.length - 1), c));
  g.fillStyle = sky; g.fillRect(0, 0, w, hz + 4);
  const sx = w * T.sun[0], sy = sc.time === 'night' || sc.time === 'day' ? h * T.sun[1] : hz - h * 0.05;
  if (sc.time === 'night' && !fire) {
    for (let i = 0; i < 220; i++) { g.globalAlpha = 0.25 + R() * 0.75; g.fillStyle = '#fff'; g.beginPath(); g.arc(R() * w, R() * hz * 0.85, R() < 0.08 ? 1.6 : 0.7, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
    const mw = g.createLinearGradient(0, hz * 0.1, w, hz * 0.7);     // voie lactée
    mw.addColorStop(0, 'rgba(150,170,255,0)'); mw.addColorStop(0.5, 'rgba(170,185,255,0.1)'); mw.addColorStop(1, 'rgba(150,170,255,0)');
    g.fillStyle = mw; g.beginPath(); g.moveTo(0, hz * 0.6); g.lineTo(w * 0.2, 0); g.lineTo(w * 0.45, 0); g.lineTo(w * 0.15, hz * 0.8); g.fill();
  }
  if (!fire) {
    const moon = sc.time === 'night', sr = S * (moon ? 0.05 : 0.07);
    const halo = g.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * (moon ? 7 : 11));
    const ha = moon ? 0.4 : sc.time === 'day' ? 0.4 : 0.75;
    halo.addColorStop(0, alpha(T.light, ha)); halo.addColorStop(0.3, alpha(T.light, ha * 0.35)); halo.addColorStop(1, alpha(T.light, 0));
    g.fillStyle = halo; g.fillRect(0, 0, w, hz + 4);
    g.fillStyle = moon ? '#f2f2ff' : mixC(T.light, '#ffffff', 0.6); g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill();
    if (moon) { g.fillStyle = 'rgba(150,160,200,0.35)'; g.beginPath(); g.arc(sx - sr * 0.3, sy - sr * 0.2, sr * 0.25, 0, Math.PI * 2); g.arc(sx + sr * 0.3, sy + sr * 0.25, sr * 0.18, 0, Math.PI * 2); g.fill(); }
  }
  clouds(g, w, h, hz, T, R, sx, sy, fire);
  if (!fire && sc.time !== 'night') rays(g, sx, sy, w, h, T.light, R, sc.time === 'day' ? 0.05 : 0.1);
  // --- montagnes et collines, de plus en plus proches ---
  mountains(g, w, hz - h * 0.02, h * 0.24, mixC(T.far, T.haze, 0.35), mixC(T.light, '#ffffff', 0.3), R, sx, sc.fx && fx.includes('snow'));
  mountains(g, w, hz + h * 0.01, h * 0.13, mixC(T.far, T.mid, 0.4), null, R, sx, false);
  haze(g, w, hz, h, T.haze, 0.35);
  // --- décor principal ---
  if (sc.bg === 'castle') bigCastle(g, w * 0.5, hz + h * 0.04, S * 0.5, T, R, { fire, lit: sc.time !== 'day' });
  else if (sc.bg === 'ruins') bigCastle(g, w * 0.52, hz + h * 0.04, S * 0.46, T, R, { ruin: true });
  else if (sc.bg === 'tower') { hill(g, w * 0.3, hz + h * 0.02, w * 0.5, h * 0.12, mixC(T.mid, T.ground[0], 0.4), T); lonelyTower(g, w * 0.3, hz - h * 0.06, S * 0.5, T, R); }
  else if (sc.bg === 'camp' || sc.bg === 'field') bigCastle(g, w * 0.16, hz + h * 0.005, S * 0.13, T, R, { far: true, lit: sc.time === 'night' });
  // --- sol ---
  const gr = g.createLinearGradient(0, hz, 0, h);
  gr.addColorStop(0, mixC(T.ground[0], T.haze, 0.25)); gr.addColorStop(0.4, T.ground[0]); gr.addColorStop(1, T.ground[1]);
  g.fillStyle = gr; g.beginPath(); g.moveTo(0, h);
  for (let x = 0; x <= w + 10; x += 10) g.lineTo(x, hz + h * 0.03 + Math.sin(x / w * 5 + 1) * h * 0.012);
  g.lineTo(w, h); g.closePath(); g.fill();
  // touffes d'herbe et pierres, plus grandes devant
  for (let i = 0; i < 260; i++) {
    const t = R() ** 1.8, y = hz + h * 0.04 + t * h * 0.46, x = R() * w, sz = (0.004 + t * 0.016) * h;
    g.strokeStyle = alpha(R() < 0.5 ? mixC(T.ground[0], T.light, 0.2) : T.ground[1], 0.2 + t * 0.3); g.lineWidth = 0.5 + t * 1.2;
    g.beginPath(); for (let k = -2; k <= 2; k++) { g.moveTo(x + k * sz * 0.3, y); g.lineTo(x + k * sz * 0.5 + sz * 0.2, y - sz * (0.8 + R())); } g.stroke();
  }
  if (fx.includes('snow')) { const sn = g.createLinearGradient(0, hz, 0, h); sn.addColorStop(0, 'rgba(235,240,255,0.75)'); sn.addColorStop(1, 'rgba(150,160,190,0.6)'); g.fillStyle = sn; g.fillRect(0, hz + h * 0.025, w, h); }
  if (fire) glow(g, w * 0.5, hz, w * 0.7, '#ff7a2a', 0.5);
  if (fx.includes('smoke') || fire) for (let i = 0; i < 5; i++) smokeColumn(g, w * (0.3 + R() * 0.45), hz + h * 0.02, h * (0.35 + R() * 0.2), T, R, fire);
  if (sc.bg === 'field' && fx.includes('embers')) village(g, w, h, hz, T, R);
  if (sc.bg === 'camp') campPlate(g, w, h, hz, T, R);
  if (sc.army === 'clash') battle(g, w, h, hz, T, R);
  if (sc.army === 'victory') victory(g, w, h, hz, T, R);
  if (sc.army === 'march') column(g, w, h, hz, T, R);
  if (sc.bg === 'ruins') rubble(g, w, h, hz, T, R);
  // premier plan sombre qui encadre la scène (comme au théâtre)
  const fg = g.createLinearGradient(0, h * 0.78, 0, h);
  fg.addColorStop(0, alpha(T.shadow, 0)); fg.addColorStop(1, alpha(T.shadow, 0.75));
  g.fillStyle = fg; g.fillRect(0, h * 0.78, w, h * 0.22);
  vignette(g, w, h, T.shadow);
}

function clouds(g, w, h, hz, T, R, sx, sy, fire) {
  // longs bancs de nuages, bords fondus, éclairés du côté du soleil
  const lit = mixC(T.light, T.sky[2], 0.25), dark = mixC(T.sky[1], T.shadow, fire ? 0.5 : 0.3);
  for (let c = 0; c < 6; c++) {
    const cx = R() * w, cy = hz * (0.1 + R() * 0.6), cw = w * (0.12 + R() * 0.2), ch = h * (0.025 + R() * 0.035);
    for (let i = 0; i < 70; i++) {
      const x = cx + (R() - 0.5) * cw * 2 * (1 - R() * 0.3), y = cy + (R() - 0.65) * ch * 1.4, r = ch * (0.8 + R() * 1.2);
      const dx = sx - x, dy = sy - y, d = Math.hypot(dx, dy) || 1, ox = dx / d * r * 0.5, oy = dy / d * r * 0.5;
      const gd = g.createRadialGradient(x + ox, y + oy, r * 0.1, x, y, r * 1.1);
      gd.addColorStop(0, alpha(lit, 0.3)); gd.addColorStop(0.5, alpha(mixC(lit, dark, 0.6), 0.22)); gd.addColorStop(1, alpha(dark, 0));
      g.fillStyle = gd; g.save(); g.translate(x, y); g.scale(3.2, 1); g.beginPath(); g.arc(0, 0, r * 1.1, 0, Math.PI * 2); g.restore(); g.fill();
    }
  }
}
function rays(g, sx, sy, w, h, col, R, a) {
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const ang = Math.PI * (0.15 + R() * 0.7), len = Math.max(w, h) * 1.2, wd = 0.03 + R() * 0.05;
    const gd = g.createRadialGradient(sx, sy, 0, sx, sy, len);
    gd.addColorStop(0, alpha(col, a)); gd.addColorStop(1, alpha(col, 0));
    g.fillStyle = gd; g.beginPath(); g.moveTo(sx, sy);
    g.lineTo(sx + Math.cos(ang - wd) * len, sy + Math.sin(ang - wd) * len); g.lineTo(sx + Math.cos(ang + wd) * len, sy + Math.sin(ang + wd) * len); g.closePath(); g.fill();
  }
  g.restore();
}
function mountains(g, w, base, amp, col, snow, R, sx, snowy) {
  const pts = []; let x = -40;
  while (x < w + 60) { pts.push([x, base - amp * (0.3 + R() * 0.7)]); x += w * (0.05 + R() * 0.1); pts.push([x, base - amp * (0.05 + R() * 0.3)]); x += w * (0.03 + R() * 0.06); }
  g.fillStyle = col; g.beginPath(); g.moveTo(-40, base + 40); for (const [px, py] of pts) g.lineTo(px, py); g.lineTo(w + 60, base + 40); g.closePath(); g.fill();
  // faces éclairées (côté soleil) et neige sur les sommets
  for (let i = 0; i < pts.length - 1; i++) {
    const [px, py] = pts[i], [qx, qy] = pts[i + 1];
    if (py > qy) continue;
    const lightSide = sx > px;                       // la face tournée vers le soleil
    const ox = lightSide ? qx : (pts[i - 1] || pts[i])[0], oy = lightSide ? qy : (pts[i - 1] || pts[i])[1];
    g.fillStyle = lightSide ? 'rgba(255,240,220,0.12)' : 'rgba(0,0,20,0.14)';
    g.beginPath(); g.moveTo(px, py); g.lineTo(ox, oy); g.lineTo(px + (ox - px) * 0.2, base + 20); g.closePath(); g.fill();
    if (snow && (base - py) > amp * 0.55) {
      const sh = (base - py) * (snowy ? 0.45 : 0.28);
      g.fillStyle = alpha(snow, 0.75); g.beginPath(); g.moveTo(px, py);
      g.lineTo(px + (qx - px) * sh / (qy - py + 1) * 0.9, py + sh); g.lineTo(px + 3, py + sh * 0.7); g.lineTo(px - (px - (pts[i - 1] || pts[i])[0]) * 0.35, py + sh * 0.9); g.closePath(); g.fill();
    }
  }
}
function haze(g, w, hz, h, col, a) {
  const gd = g.createLinearGradient(0, hz - h * 0.12, 0, hz + h * 0.06);
  gd.addColorStop(0, alpha(col, 0)); gd.addColorStop(0.7, alpha(col, a)); gd.addColorStop(1, alpha(col, 0));
  g.fillStyle = gd; g.fillRect(0, hz - h * 0.12, w, h * 0.18);
}
function glow(g, x, y, r, col, a) {
  const gd = g.createRadialGradient(x, y, 0, x, y, r);
  gd.addColorStop(0, alpha(col, a)); gd.addColorStop(1, alpha(col, 0));
  g.fillStyle = gd; g.fillRect(x - r, y - r, r * 2, r * 2);
}
function vignette(g, w, h, col) {
  const vg = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.5, Math.max(w, h) * 0.78);
  vg.addColorStop(0, alpha(col, 0)); vg.addColorStop(1, alpha(col, 0.7));
  g.fillStyle = vg; g.fillRect(0, 0, w, h);
}
function hill(g, x, base, rw, rh, col, T) {
  const gd = g.createLinearGradient(x - rw, base - rh, x + rw, base);
  gd.addColorStop(0, mixC(col, T.light, 0.25)); gd.addColorStop(1, mixC(col, T.shadow, 0.4));
  g.fillStyle = gd; g.beginPath(); g.moveTo(x - rw, base + rh * 0.4); g.bezierCurveTo(x - rw * 0.5, base - rh * 1.1, x + rw * 0.4, base - rh * 1.1, x + rw, base + rh * 0.4); g.closePath(); g.fill();
}
function smokeColumn(g, x, y, hgt, T, R, fire) {
  for (let k = 0; k < 14; k++) {
    const t = k / 13, cx = x + Math.sin(t * 3 + x) * hgt * 0.08 + t * hgt * 0.25, cy = y - t * hgt, r = hgt * (0.05 + t * 0.12);
    const gd = g.createRadialGradient(cx - r * 0.3, cy + r * 0.3, 0, cx, cy, r);
    const base = fire ? mixC('#3a2020', '#ff8a3a', Math.max(0, 0.5 - t)) : mixC(T.shadow, T.haze, 0.35);
    gd.addColorStop(0, alpha(base, 0.55 * (1 - t * 0.5))); gd.addColorStop(1, alpha(base, 0));
    g.fillStyle = gd; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  }
}

// Un grand château fort sur son rocher : remparts, tours à toits pointus, donjon, fenêtres éclairées.
function bigCastle(g, x, base, s, T, R, o = {}) {
  const ink = o.far ? mixC(T.far, T.shadow, 0.3) : mixC(T.mid, T.shadow, 0.35);
  const litC = mixC(ink, T.light, o.far ? 0.15 : 0.32), shC = mixC(ink, T.shadow, 0.35);
  const roof = mixC(o.fire ? '#2a1010' : '#2c3448', T.shadow, 0.3);
  // rocher
  g.fillStyle = mixC(ink, T.ground[1], 0.3); g.beginPath(); g.moveTo(x - s * 1.3, base + s * 0.08);
  g.lineTo(x - s * 1.05, base - s * 0.1); g.lineTo(x - s * 0.7, base - s * 0.16); g.lineTo(x + s * 0.6, base - s * 0.18); g.lineTo(x + s * 1.0, base - s * 0.08); g.lineTo(x + s * 1.35, base + s * 0.08); g.closePath(); g.fill();
  const wallTop = base - s * 0.42;
  const block = (x0, x1, top, bottom) => {
    const gd = g.createLinearGradient(x0, 0, x1, 0); gd.addColorStop(0, litC); gd.addColorStop(0.6, ink); gd.addColorStop(1, shC);
    g.fillStyle = gd; g.fillRect(x0, top, x1 - x0, bottom - top);
    if (o.ruin) return;
    const m = (x1 - x0) / Math.max(2, Math.round((x1 - x0) / (s * 0.06)));
    for (let cx = x0; cx < x1 - 1; cx += m * 2) g.fillRect(cx, top - s * 0.035, m, s * 0.036);   // créneaux
  };
  const tower = (tx, tw, th, cone) => {
    const top = base - s * 0.16 - th;
    if (o.ruin) {
      const gd = g.createLinearGradient(tx - tw / 2, 0, tx + tw / 2, 0); gd.addColorStop(0, litC); gd.addColorStop(1, shC);
      g.fillStyle = gd; g.beginPath(); g.moveTo(tx - tw / 2, base - s * 0.16); g.lineTo(tx - tw / 2, top + th * 0.35);
      for (let k = 1; k <= 4; k++) g.lineTo(tx - tw / 2 + tw * k / 4, top + th * (0.3 + ((k * 37 + tx) % 7) / 14));
      g.lineTo(tx + tw / 2, base - s * 0.16); g.closePath(); g.fill();
      return;
    }
    block(tx - tw / 2, tx + tw / 2, top, base - s * 0.16);
    if (cone) {
      const gd = g.createLinearGradient(tx - tw, 0, tx + tw, 0); gd.addColorStop(0, mixC(roof, T.light, 0.25)); gd.addColorStop(1, mixC(roof, T.shadow, 0.4));
      g.fillStyle = gd; g.beginPath(); g.moveTo(tx - tw * 0.62, top + s * 0.01); g.lineTo(tx, top - tw * 1.5); g.lineTo(tx + tw * 0.62, top + s * 0.01); g.closePath(); g.fill();
      g.strokeStyle = ink; g.lineWidth = Math.max(1, s * 0.006); g.beginPath(); g.moveTo(tx, top - tw * 1.5); g.lineTo(tx, top - tw * 1.5 - s * 0.08); g.stroke();
      g.fillStyle = o.fire ? '#c83a1a' : '#2f5fbf'; g.beginPath(); g.moveTo(tx, top - tw * 1.5 - s * 0.08); g.lineTo(tx + s * 0.07, top - tw * 1.5 - s * 0.065); g.lineTo(tx, top - tw * 1.5 - s * 0.05); g.fill();
    }
    // fenêtres
    for (let k = 0; k < 3; k++) {
      const wy = top + th * (0.2 + k * 0.25), lit = (o.lit || o.fire) && R() < 0.7;
      g.fillStyle = lit ? (o.fire ? '#ffb040' : '#ffd890') : 'rgba(10,8,14,0.7)';
      g.beginPath(); g.moveTo(tx - tw * 0.08, wy + s * 0.04); g.lineTo(tx - tw * 0.08, wy + s * 0.01); g.quadraticCurveTo(tx, wy - s * 0.005, tx + tw * 0.08, wy + s * 0.01); g.lineTo(tx + tw * 0.08, wy + s * 0.04); g.fill();
      if (lit && !o.far) glow(g, tx, wy + s * 0.02, s * 0.06, o.fire ? '#ff8030' : '#ffd090', 0.35);
    }
  };
  if (o.far) { block(x - s * 0.9, x + s * 0.9, wallTop, base - s * 0.14); tower(x - s * 0.9, s * 0.2, s * 0.5, true); tower(x + s * 0.9, s * 0.2, s * 0.45, true); tower(x, s * 0.3, s * 0.8, true); return; }
  // remparts arrière, donjon, tours, remparts avant
  block(x - s * 0.7, x + s * 0.7, base - s * 0.62, base - s * 0.16);
  tower(x - s * 0.12, s * 0.3, s * 0.95, true);              // donjon
  tower(x + s * 0.22, s * 0.16, s * 0.72, true);
  block(x - s * 1.0, x + s * 1.0, wallTop, base - s * 0.14);
  tower(x - s * 1.02, s * 0.2, s * 0.56, true); tower(x + s * 1.02, s * 0.2, s * 0.5, true);
  tower(x - s * 0.5, s * 0.17, s * 0.42, true); tower(x + s * 0.55, s * 0.18, s * 0.46, true);
  // porte
  g.fillStyle = 'rgba(8,6,10,0.85)'; g.beginPath(); g.moveTo(x - s * 0.07, base - s * 0.14); g.lineTo(x - s * 0.07, base - s * 0.26); g.quadraticCurveTo(x, base - s * 0.33, x + s * 0.07, base - s * 0.26); g.lineTo(x + s * 0.07, base - s * 0.14); g.fill();
  if (o.fire) {
    // l'incendie : flammes sur les toits, lueur rouge sur la pierre
    glow(g, x, base - s * 0.5, s * 1.4, '#ff6a20', 0.45);
    for (let i = 0; i < 12; i++) flame(g, x + (R() - 0.5) * s * 1.9, base - s * (0.25 + R() * 0.55), s * (0.08 + R() * 0.1), R);
  }
  if (o.ruin) for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(10,8,8,0.55)'; g.fillRect(x + (R() - 0.5) * s * 1.8, base - s * (0.2 + R() * 0.5), s * 0.05, s * 0.07); }
}
export function flame(g, x, y, s, R) {
  const t = (R() - 0.5) * 0.6;
  for (const [c, k] of [['rgba(200,40,10,0.8)', 1], ['rgba(255,140,30,0.85)', 0.7], ['rgba(255,230,120,0.9)', 0.38]]) {
    g.fillStyle = c; g.beginPath(); g.moveTo(x - s * 0.5 * k, y);
    g.bezierCurveTo(x - s * 0.6 * k, y - s * 0.9 * k, x + t * s, y - s * 1.3 * k, x + t * s * 1.5, y - s * 2.2 * k);
    g.bezierCurveTo(x + s * 0.3 * k, y - s * 1.2 * k, x + s * 0.7 * k, y - s * 0.6 * k, x + s * 0.5 * k, y); g.closePath(); g.fill();
  }
}

// La vieille tour de la Marche, seule sur sa colline, avec un arbre tordu.
function lonelyTower(g, x, base, s, T, R) {
  const ink = mixC(T.mid, T.shadow, 0.3), litC = mixC(ink, T.light, 0.35), shC = mixC(ink, T.shadow, 0.4);
  const tw = s * 0.26, th = s * 0.85;
  const gd = g.createLinearGradient(x - tw / 2, 0, x + tw / 2, 0); gd.addColorStop(0, litC); gd.addColorStop(0.55, ink); gd.addColorStop(1, shC);
  g.fillStyle = gd; g.fillRect(x - tw / 2, base - th, tw, th);
  for (let k = 0; k < 4; k++) g.fillRect(x - tw / 2 + k * tw / 3.5, base - th - s * 0.04, tw / 6, s * 0.04);
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1;
  for (let y = base - th + s * 0.05; y < base; y += s * 0.035) { g.beginPath(); g.moveTo(x - tw / 2, y); g.lineTo(x + tw / 2, y); g.stroke(); }
  const gd2 = g.createLinearGradient(x - s * 0.36, 0, x + s * 0.36, 0); gd2.addColorStop(0, litC); gd2.addColorStop(1, shC);
  g.fillStyle = gd2; g.fillRect(x - s * 0.34, base - s * 0.26, s * 0.68, s * 0.26);       // logis
  g.fillStyle = mixC('#3a2a22', T.shadow, 0.3); g.beginPath(); g.moveTo(x - s * 0.38, base - s * 0.26); g.lineTo(x, base - s * 0.42); g.lineTo(x + s * 0.38, base - s * 0.26); g.fill();
  const lit = T !== SCENE_LIGHT.day;
  g.fillStyle = lit ? '#ffd27a' : 'rgba(10,8,12,0.8)'; g.fillRect(x - tw * 0.1, base - th * 0.72, tw * 0.2, th * 0.12);
  g.fillRect(x + s * 0.14, base - s * 0.18, s * 0.06, s * 0.08);
  if (lit) { glow(g, x, base - th * 0.66, s * 0.3, '#ffc060', 0.35); glow(g, x + s * 0.17, base - s * 0.14, s * 0.15, '#ffc060', 0.3); }
  g.strokeStyle = ink; g.lineWidth = Math.max(1.2, s * 0.008); g.beginPath(); g.moveTo(x + tw * 0.3, base - th - s * 0.04); g.lineTo(x + tw * 0.3, base - th - s * 0.2); g.stroke();
  g.fillStyle = '#2f5fbf'; g.beginPath(); g.moveTo(x + tw * 0.3, base - th - s * 0.2); g.quadraticCurveTo(x + tw * 0.8, base - th - s * 0.21, x + tw * 1.1, base - th - s * 0.17); g.lineTo(x + tw * 0.3, base - th - s * 0.13); g.fill();
  // arbre
  const ax = x + s * 0.75, ay = base + s * 0.06;
  g.strokeStyle = mixC('#2a1e16', T.shadow, 0.4); g.lineCap = 'round';
  const branch = (bx, by, len, ang, wd, d) => {
    if (d === 0 || len < 2) return;
    const ex = bx + Math.cos(ang) * len, ey = by + Math.sin(ang) * len;
    g.lineWidth = wd; g.beginPath(); g.moveTo(bx, by); g.lineTo(ex, ey); g.stroke();
    branch(ex, ey, len * 0.72, ang - 0.4 - R() * 0.3, wd * 0.65, d - 1); branch(ex, ey, len * 0.7, ang + 0.35 + R() * 0.3, wd * 0.65, d - 1);
  };
  branch(ax, ay, s * 0.18, -Math.PI / 2 - 0.15, s * 0.03, 6);
}

// Foules en silhouettes : chaque soldat est une petite forme d'encre (casque, épaules, bouclier, lance),
// avec un filet de lumière sur le bord tourné vers le soleil.
function soldier(g, x, y, s, ink, rim, side, kind, R) {
  const hd = s * 0.11;
  g.fillStyle = ink;
  if (kind === 'horse') {
    g.beginPath(); g.ellipse(x, y - s * 0.42, s * 0.38, s * 0.16, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(x + side * s * 0.3, y - s * 0.5); g.lineTo(x + side * s * 0.55, y - s * 0.72); g.lineTo(x + side * s * 0.62, y - s * 0.62); g.lineTo(x + side * s * 0.36, y - s * 0.36); g.fill();
    for (const lx of [-0.26, -0.12, 0.14, 0.28]) g.fillRect(x + lx * s, y - s * 0.3, s * 0.05, s * 0.3);
    g.beginPath(); g.ellipse(x, y - s * 0.78, s * 0.08, s * 0.16, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x, y - s * 0.98, hd * 0.9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = ink; g.lineWidth = Math.max(1, s * 0.025); g.beginPath(); g.moveTo(x - side * s * 0.2, y - s * 0.6); g.lineTo(x + side * s * 0.9, y - s * 0.95); g.stroke();
  } else {
    g.beginPath(); g.moveTo(x - s * 0.13, y); g.lineTo(x - s * 0.16, y - s * 0.55); g.quadraticCurveTo(x, y - s * 0.68, x + s * 0.16, y - s * 0.55); g.lineTo(x + s * 0.13, y); g.closePath(); g.fill();
    g.beginPath(); g.arc(x, y - s * 0.72, hd, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(x - hd * 1.2, y - s * 0.72); g.quadraticCurveTo(x, y - s * 0.72 - hd * 2.2, x + hd * 1.2, y - s * 0.72); g.fill();   // casque
    if (kind !== 'archer') { g.beginPath(); g.ellipse(x + side * s * 0.13, y - s * 0.36, s * 0.1, s * 0.17, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = ink; g.lineWidth = Math.max(0.8, s * 0.022);
    g.beginPath(); g.moveTo(x - side * s * 0.1, y - s * 0.1); g.lineTo(x - side * s * 0.18 + (R() - 0.5) * s * 0.1, y - s * (kind === 'pike' ? 1.7 : 1.25)); g.stroke();
  }
  if (rim) { g.strokeStyle = rim; g.lineWidth = Math.max(0.7, s * 0.02); g.beginPath(); g.arc(x, y - s * 0.72, hd, Math.PI * 0.9, Math.PI * 1.5); g.stroke(); g.beginPath(); g.moveTo(x - s * 0.16, y - s * 0.5); g.lineTo(x - s * 0.15, y - s * 0.2); g.stroke(); }
}
function bannerAt(g, x, y, hgt, col, side, R) {
  g.strokeStyle = 'rgba(20,14,10,0.9)'; g.lineWidth = Math.max(1, hgt * 0.025);
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - hgt); g.stroke();
  const bw = hgt * 0.38, bh = hgt * 0.34, wv = (R() - 0.5) * bh * 0.2;
  g.fillStyle = col; g.beginPath(); g.moveTo(x, y - hgt);
  g.quadraticCurveTo(x + side * bw * 0.5, y - hgt - bh * 0.1 + wv, x + side * bw, y - hgt + bh * 0.05);
  g.lineTo(x + side * bw * 0.85, y - hgt + bh * 0.6); g.lineTo(x + side * bw, y - hgt + bh); g.quadraticCurveTo(x + side * bw * 0.5, y - hgt + bh * 0.9 + wv, x, y - hgt + bh); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,215,120,0.85)'; g.beginPath(); g.arc(x + side * bw * 0.45, y - hgt + bh * 0.5, bh * 0.16, 0, Math.PI * 2); g.fill();
}
function host(g, x0, x1, y, size, rows, T, R, side, depth, colBanner, opts = {}) {
  for (let r = 0; r < rows; r++) {
    const k = rows === 1 ? 1 : r / (rows - 1), s = size * (0.35 + k * 0.65), yy = y + depth * k;
    const ink = mixC(mixC('#141018', T.shadow, 0.4), T.haze, (1 - k) * 0.55), rim = alpha(T.light, 0.25 + k * 0.4);
    const gap = s * (0.3 + R() * 0.05);
    for (let x = x0 + (R() - 0.5) * gap; x < x1; x += gap * (0.8 + R() * 0.4)) {
      if (opts.sparse && R() < opts.sparse) continue;
      const kind = opts.horse && R() < opts.horse ? 'horse' : R() < 0.35 ? 'pike' : R() < 0.15 ? 'archer' : 'foot';
      soldier(g, x, yy + (R() - 0.5) * s * 0.06, s, ink, rim, side, kind, R);
      if (R() < 0.04 && k < 0.9) bannerAt(g, x, yy - s * 0.3, s * 1.8, colBanner, side, R);
    }
  }
}
function dust(g, x, y, r, T) { const gd = g.createRadialGradient(x, y, 0, x, y, r); gd.addColorStop(0, alpha(mixC(T.haze, '#c8a070', 0.4), 0.55)); gd.addColorStop(1, alpha(T.haze, 0)); g.fillStyle = gd; g.fillRect(x - r, y - r, r * 2, r * 2); }
function battle(g, w, h, hz, T, R) {
  host(g, -20, w * 0.48, hz + h * 0.05, h * 0.06, 4, T, R, 1, h * 0.1, '#2f5fbf');
  host(g, w * 0.52, w + 20, hz + h * 0.05, h * 0.06, 4, T, R, -1, h * 0.1, '#b0302a');
  dust(g, w * 0.5, hz + h * 0.1, h * 0.25, T);
  host(g, -20, w * 0.46, hz + h * 0.2, h * 0.13, 2, T, R, 1, h * 0.08, '#2f5fbf', { horse: 0.3 });
  host(g, w * 0.54, w + 20, hz + h * 0.2, h * 0.13, 2, T, R, -1, h * 0.08, '#b0302a', { horse: 0.3 });
  dust(g, w * 0.5, hz + h * 0.26, h * 0.22, T);
  host(g, -40, w * 0.4, hz + h * 0.4, h * 0.3, 1, T, R, 1, 0, '#2f5fbf', { horse: 0.5 });
  host(g, w * 0.6, w + 40, hz + h * 0.4, h * 0.3, 1, T, R, -1, 0, '#b0302a', { horse: 0.5 });
  dust(g, w * 0.5, hz + h * 0.3, h * 0.3, T);
  // volée de flèches
  g.strokeStyle = 'rgba(15,10,10,0.6)'; g.lineWidth = 1;
  for (let i = 0; i < 60; i++) { const x = w * (0.3 + R() * 0.4), y = hz * (0.3 + R() * 0.5), l = h * 0.02; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + l * 0.35); g.stroke(); }
}
function victory(g, w, h, hz, T, R) {
  hill(g, w * 0.5, hz + h * 0.16, w * 0.7, h * 0.12, mixC(T.ground[0], T.shadow, 0.2), T);
  host(g, w * 0.1, w * 0.9, hz + h * 0.1, h * 0.09, 3, T, R, 1, h * 0.1, '#2f5fbf', { sparse: 0.1 });
  for (let i = 0; i < 5; i++) bannerAt(g, w * (0.16 + i * 0.17) + (R() - 0.5) * 30, hz + h * (0.12 + R() * 0.05), h * (0.17 + R() * 0.06), '#2f5fbf', 1, R);
  host(g, -40, w + 40, hz + h * 0.4, h * 0.26, 1, T, R, 1, 0, '#2f5fbf', { sparse: 0.25 });
  host(g, w * 0.55, w * 1.1, hz + h * 0.02, h * 0.035, 1, T, R, -1, 0, '#b0302a', { sparse: 0.6 });   // l'ennemi qui fuit au loin
}
function column(g, w, h, hz, T, R) {
  // une route qui serpente vers l'horizon, et l'armée qui la suit
  g.fillStyle = alpha(mixC(T.ground[0], T.light, 0.3), 0.6);
  g.beginPath(); g.moveTo(w * 0.62, h); g.bezierCurveTo(w * 0.5, hz + h * 0.25, w * 0.85, hz + h * 0.12, w * 0.72, hz + h * 0.03);
  g.lineTo(w * 0.73, hz + h * 0.03); g.bezierCurveTo(w * 0.9, hz + h * 0.12, w * 0.62, hz + h * 0.25, w * 0.95, h); g.fill();
  for (let i = 0; i < 160; i++) {
    const t = i / 160, s = h * (0.025 + t * t * 0.2), lane = (i % 3 - 1) * s * 0.28;
    const x = lerpBez(w * 0.725, w * 0.85, w * 0.5, w * 0.78, 1 - t) + lane + (R() - 0.5) * s * 0.2, y = hz + h * 0.03 + (h * 0.45) * t * t;
    const ink = mixC(mixC('#141018', T.shadow, 0.4), T.haze, (1 - t) * 0.5);
    soldier(g, x, y, s, ink, alpha(T.light, 0.3 + t * 0.3), 1, R() < 0.2 ? 'horse' : 'pike', R);
    if (i % 23 === 5) bannerAt(g, x, y - s * 0.3, s * 1.8, '#2f5fbf', 1, R);
  }
}
const lerpBez = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
function rubble(g, w, h, hz, T, R) {
  for (let i = 0; i < 40; i++) {
    const t = R(), x = R() * w, y = hz + h * 0.06 + t * h * 0.3, s = h * (0.01 + t * 0.03);
    g.fillStyle = mixC(T.mid, T.shadow, 0.3 + R() * 0.3); g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * 0.6, y - s * 0.8); g.lineTo(x + s * 0.5, y - s); g.lineTo(x + s, y); g.fill();
  }
}
// Un village qui brûle : maisons à colombages, toits de chaume en flammes.
function village(g, w, h, hz, T, R) {
  const houses = [[0.28, 0.07, 0.9], [0.4, 0.05, 0.7], [0.52, 0.08, 1.1], [0.64, 0.06, 0.8], [0.74, 0.1, 1.3], [0.2, 0.12, 1.4]];
  for (const [fx, fy, sc] of houses.sort((a, b) => a[1] - b[1])) {
    const x = w * fx, y = hz + h * fy, s = h * 0.09 * sc, wall = mixC('#8a7458', T.shadow, 0.45);
    const gd = g.createLinearGradient(x - s, 0, x + s, 0); gd.addColorStop(0, mixC(wall, T.light, 0.35)); gd.addColorStop(1, mixC(wall, T.shadow, 0.4));
    g.fillStyle = gd; g.fillRect(x - s * 0.7, y - s * 0.55, s * 1.4, s * 0.55);
    g.strokeStyle = 'rgba(30,20,12,0.7)'; g.lineWidth = Math.max(1, s * 0.04);
    g.beginPath(); g.moveTo(x - s * 0.7, y - s * 0.3); g.lineTo(x + s * 0.7, y - s * 0.3); g.moveTo(x - s * 0.2, y - s * 0.55); g.lineTo(x - s * 0.2, y); g.moveTo(x + s * 0.3, y - s * 0.55); g.lineTo(x + s * 0.3, y); g.stroke();
    g.fillStyle = mixC('#3a2416', T.shadow, 0.3); g.beginPath(); g.moveTo(x - s * 0.85, y - s * 0.52); g.lineTo(x - s * 0.1, y - s * 1.05); g.lineTo(x + s * 0.85, y - s * 0.52); g.fill();
    g.fillStyle = '#ffb040'; g.fillRect(x + s * 0.05, y - s * 0.24, s * 0.16, s * 0.14);
    glow(g, x, y - s * 0.8, s * 1.6, '#ff7a2a', 0.4);
    for (let k = 0; k < 3; k++) flame(g, x + (R() - 0.5) * s * 1.1, y - s * (0.7 + R() * 0.2), s * (0.22 + R() * 0.18), R);
  }
}
function campPlate(g, w, h, hz, T, R) {
  const tents = [[0.1, 0.74, 1.1], [0.3, 0.66, 0.7], [0.66, 0.67, 0.8], [0.88, 0.76, 1.2], [0.5, 0.62, 0.5], [0.78, 0.63, 0.45], [0.2, 0.63, 0.4]];
  for (const [fx, fy, sc] of tents.sort((a, b) => a[1] - b[1])) {
    const x = w * fx, y = h * fy, s = Math.min(w, h) * 0.17 * sc;
    const gd = g.createLinearGradient(x - s, 0, x + s, 0); gd.addColorStop(0, mixC('#e8dcc0', T.light, 0.3)); gd.addColorStop(1, mixC('#6a6050', T.shadow, 0.5));
    g.fillStyle = gd; g.beginPath(); g.moveTo(x - s, y); g.quadraticCurveTo(x - s * 0.4, y - s * 0.5, x, y - s * 0.9); g.quadraticCurveTo(x + s * 0.4, y - s * 0.5, x + s, y); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,170,80,0.75)'; g.beginPath(); g.moveTo(x - s * 0.14, y); g.lineTo(x, y - s * 0.45); g.lineTo(x + s * 0.14, y); g.fill();
    bannerAt(g, x, y - s * 0.88, s * 0.5, '#2f5fbf', 1, R);
  }
  const fx = w * 0.5, fy = h * 0.84, fs = Math.min(w, h) * 0.06;
  glow(g, fx, fy, fs * 9, '#ff9a40', 0.55);
  flame(g, fx, fy, fs, R);
  const ring = [[-3, 1], [-1.8, -1], [1.9, -1], [3.1, 1]];
  for (const [dx, sd] of ring) soldier(g, fx + dx * fs * 1.3, fy + fs * 0.5, fs * 3.2, mixC('#141018', T.shadow, 0.3), 'rgba(255,170,90,0.6)', sd, 'foot', R);
}

// La cathédrale de Valmorne : nef en perspective, piliers, grande rosace, rayons de lumière, foule et trône.
function hallPlate(g, w, h, sc, T, R) {
  const vx = w * 0.5, vy = h * 0.42;
  const wall = g.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, '#1c1612'); wall.addColorStop(0.5, '#4a3c30'); wall.addColorStop(1, '#14100c');
  g.fillStyle = wall; g.fillRect(0, 0, w, h);
  // fond de la nef : rosace et vitraux
  const rr = Math.min(w, h) * 0.12, ry = vy - h * 0.12;
  glow(g, vx, ry, rr * 4, '#ffd9a0', 0.4);
  const cols = ['#1d3c88', '#8a1c24', '#b8902a', '#1d3c88', '#5a2a80', '#24603a'];
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 16; i++) { const a0 = (i + ring * 0.5) / 16 * Math.PI * 2, r0 = rr * (0.3 + ring * 0.23), r1 = r0 + rr * 0.23; g.fillStyle = cols[(i + ring * 2) % cols.length]; g.beginPath(); g.arc(vx, ry, r1, a0, a0 + Math.PI / 8); g.arc(vx, ry, r0, a0 + Math.PI / 8, a0, true); g.fill(); }
  glow(g, vx, ry, rr * 1.2, '#ffe0a0', 0.35);
  g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(vx, ry, rr * 0.3, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#2a2018'; g.lineWidth = rr * 0.06; g.beginPath(); g.arc(vx, ry, rr, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; g.beginPath(); g.moveTo(vx + Math.cos(a) * rr * 0.3, ry + Math.sin(a) * rr * 0.3); g.lineTo(vx + Math.cos(a) * rr, ry + Math.sin(a) * rr); g.stroke(); }
  // piliers et arcs brisés, du fond vers l'avant
  for (let i = 6; i >= 0; i--) {
    const k = 1 / (1 + i * 0.55), half = w * 0.62 * k, top = vy - h * 0.75 * k, bot = vy + h * 0.62 * k;
    const pw = w * 0.05 * k, light = 0.15 + (1 - k) * 0.2;
    for (const s of [-1, 1]) {
      const px = vx + s * half;
      const gd = g.createLinearGradient(px - pw, 0, px + pw, 0);
      gd.addColorStop(0, mixC('#6a5a48', '#ffd9a0', s < 0 ? light : 0)); gd.addColorStop(1, mixC('#2a2018', '#000000', s < 0 ? 0 : 0.2));
      g.fillStyle = gd; g.fillRect(px - pw, top, pw * 2, bot - top);
      g.fillStyle = 'rgba(255,220,160,0.08)'; g.fillRect(px - pw, top, pw * 0.3, bot - top);
    }
    g.strokeStyle = mixC('#5a4a3a', '#000000', 0.2 + k * 0.2); g.lineWidth = w * 0.025 * k;
    g.beginPath(); g.moveTo(vx - half, top); g.quadraticCurveTo(vx - half * 0.2, top - h * 0.3 * k, vx, top - h * 0.38 * k); g.quadraticCurveTo(vx + half * 0.2, top - h * 0.3 * k, vx + half, top); g.stroke();
    if (i % 2 === 0 && i > 0) for (const s of [-1, 1]) {      // bannières bleues entre les piliers
      const bx = vx + s * half * 0.82, bw = w * 0.03 * k, bh = h * 0.28 * k;
      g.fillStyle = '#244a9a'; g.beginPath(); g.moveTo(bx - bw, top + h * 0.05 * k); g.lineTo(bx + bw, top + h * 0.05 * k); g.lineTo(bx + bw, top + bh); g.lineTo(bx, top + bh * 0.88); g.lineTo(bx - bw, top + bh); g.closePath(); g.fill();
      g.fillStyle = '#e8c04a'; g.beginPath(); g.arc(bx, top + bh * 0.45, bw * 0.45, 0, Math.PI * 2); g.fill();
    }
  }
  // sol dallé en perspective
  const fl = g.createLinearGradient(0, vy, 0, h); fl.addColorStop(0, '#5a4838'); fl.addColorStop(1, '#16100c');
  g.fillStyle = fl; g.beginPath(); g.moveTo(vx - w * 0.06, vy + h * 0.06); g.lineTo(vx + w * 0.06, vy + h * 0.06); g.lineTo(w * 1.2, h); g.lineTo(-w * 0.2, h); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1;
  for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(vx + i * w * 0.008, vy + h * 0.06); g.lineTo(vx + i * w * 0.2, h); g.stroke(); }
  for (let i = 1; i < 12; i++) { const y = vy + h * 0.06 + (h - vy) * (i / 12) ** 1.8; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  // tapis rouge, autel et trône
  g.fillStyle = '#7a1a1e'; g.beginPath(); g.moveTo(vx - w * 0.015, vy + h * 0.06); g.lineTo(vx + w * 0.015, vy + h * 0.06); g.lineTo(vx + w * 0.16, h); g.lineTo(vx - w * 0.16, h); g.closePath(); g.fill();
  g.fillStyle = 'rgba(220,170,60,0.6)'; g.fillRect(vx - w * 0.16, h - 2, w * 0.32, 2);
  g.fillStyle = '#3a2614'; g.fillRect(vx - w * 0.025, vy - h * 0.06, w * 0.05, h * 0.12);
  g.fillStyle = '#d9a83a'; g.beginPath(); g.moveTo(vx - w * 0.032, vy - h * 0.06); g.lineTo(vx, vy - h * 0.1); g.lineTo(vx + w * 0.032, vy - h * 0.06); g.fill();
  // cierges
  for (let i = 0; i < 10; i++) { const x = vx + (i - 4.5) * w * 0.018, y = vy + h * 0.04; g.fillStyle = '#efe6cc'; g.fillRect(x - 1.5, y - h * 0.03, 3, h * 0.03); glow(g, x, y - h * 0.035, h * 0.03, '#ffcf70', 0.6); }
  // rayons de lumière tombant des fenêtres hautes
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const x = w * (0.08 + i * 0.12), gd = g.createLinearGradient(x, 0, x + w * 0.25, h);
    gd.addColorStop(0, 'rgba(255,225,160,0.2)'); gd.addColorStop(1, 'rgba(255,225,160,0)');
    g.fillStyle = gd; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w * 0.05, 0); g.lineTo(x + w * 0.34, h); g.lineTo(x + w * 0.22, h); g.closePath(); g.fill();
  }
  g.restore();
  // la foule, de dos, de chaque côté du tapis
  for (let r = 0; r < 4; r++) {
    const y = vy + h * (0.1 + r * 0.09), s = h * (0.06 + r * 0.045);
    for (const side of [-1, 1]) for (let x = vx + side * w * (0.05 + r * 0.04); side < 0 ? x > -20 : x < w + 20; x += side * s * 0.34) {
      const ink = mixC('#16100c', '#5a4838', 0.5 - r * 0.12);
      g.fillStyle = ink; g.beginPath(); g.arc(x, y - s * 0.72, s * 0.11, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(x - s * 0.17, y); g.quadraticCurveTo(x - s * 0.18, y - s * 0.6, x, y - s * 0.62); g.quadraticCurveTo(x + s * 0.18, y - s * 0.6, x + s * 0.17, y); g.fill();
      g.strokeStyle = 'rgba(255,210,150,0.25)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y - s * 0.72, s * 0.11, Math.PI, Math.PI * 1.6); g.stroke();
    }
  }
  vignette(g, w, h, '#0a0604');
  void sc; void T; void R;
}

// ---------- Carte de l'Europe ----------
// Le royaume des Francs (Valmorne) à l'ouest, le royaume de Prusse (Karsk) à l'est.
// share = part du terrain tenue par la Prusse : 0,42 = la frontière d'origine, 1 = toute la France prise, 0 = toute la Prusse prise.
// Le fond (mers, côtes, montagnes, fleuves, noms) est peint une fois ; le front, les flèches et les drapeaux bougent à chaque image.
const COAST = {
  europe: [[-5.6, 36], [-6.3, 36.8], [-7.4, 37.2], [-8.9, 37], [-8.8, 38.5], [-9.5, 38.8], [-9, 40], [-8.8, 41.5], [-8.9, 42.5], [-9.3, 43], [-8, 43.7], [-5.8, 43.6], [-3.8, 43.5], [-1.8, 43.4],
    [-1.4, 44.5], [-1.2, 46], [-2.2, 47.1], [-3, 47.6], [-4.5, 47.9], [-4.7, 48.4], [-3.2, 48.8], [-1.6, 48.7], [-1.9, 49.7], [-1.3, 49.7], [0.2, 49.5], [1.5, 50.1], [1.6, 50.9], [2.5, 51.1], [3.5, 51.4], [4, 51.9],
    [4.7, 52.9], [5.5, 53.4], [7, 53.6], [8, 53.6], [8.8, 54], [8.6, 55], [8.1, 55.6], [8.2, 56.6], [8.6, 57.1], [10, 57.6], [10.5, 57.4], [10.3, 56.5], [10.9, 56.3], [10.3, 55.6], [9.8, 55], [10, 54.5], [11, 54],
    [12.3, 54.3], [13.4, 54.6], [14.2, 53.9], [16, 54.3], [17.5, 54.8], [18.5, 54.7], [19.5, 54.4], [20.5, 54.9], [21.2, 55.3], [21, 56.5], [21.6, 57.3], [22.6, 57.7], [23.5, 57.1], [24.3, 57.3], [24.4, 58.3],
    [23.5, 58.8], [24, 59.4], [26, 59.5], [28, 59.5], [30, 59.9], [33, 60], [33, 46.6], [30.5, 46.5], [29.7, 45.3], [28.6, 44], [27.9, 42], [28.9, 41.2], [26.4, 40.6], [26, 40.8], [24, 40.7], [22.6, 40.5], [23.3, 39.9],
    [22.8, 39.3], [23, 38.2], [22.9, 37], [22.4, 36.5], [21.7, 36.8], [21.3, 37.8], [21.1, 38.4], [20.2, 39.5], [19.4, 40.4], [19.4, 41.8], [18.5, 42.5], [17, 43.3], [15.9, 43.6], [15, 44.6], [14.5, 45.3], [13.7, 45.6],
    [12.4, 45.4], [12.3, 44.6], [13.6, 43.5], [14.2, 42.4], [16.1, 41.4], [18.5, 40.1], [18.4, 39.8], [17, 40.5], [16.5, 39.6], [17.1, 39], [16, 38], [15.6, 38.2], [15.7, 40], [14.5, 40.6], [13, 41.3], [11.2, 42.4],
    [10.5, 43], [10.2, 43.9], [8.8, 44.4], [7.5, 43.8], [6.2, 43.1], [4.8, 43.4], [3.2, 43.1], [3.2, 42], [2, 41.2], [0.8, 41], [0, 39.8], [-0.3, 39], [0.2, 38.7], [-0.7, 37.6], [-1.6, 37], [-2.2, 36.7], [-4.4, 36.7]],
  scandinavie: [[4.9, 62], [4.9, 60], [5.5, 59.2], [5.6, 58.6], [6.6, 58.1], [8, 58.1], [9.5, 58.9], [10.6, 59.8], [10.8, 59], [11.2, 58.9], [11.8, 58.3], [11.9, 57.6], [12.6, 56.5], [12.9, 55.6], [14.2, 55.4],
    [14.5, 56.1], [15.9, 56.1], [16.5, 57], [16.7, 58.6], [18, 59], [18.9, 59.9], [18, 61], [18, 62]],
  finlande: [[21.3, 62], [21.5, 60.6], [22.5, 60.1], [24.5, 60.1], [27, 60.5], [30, 60.8], [33, 61.5], [33, 62]],
  bretagne: [[-5.7, 50], [-4.2, 50.4], [-3, 50.7], [-1, 50.8], [1.3, 51.1], [1.5, 51.4], [0.8, 51.6], [1.7, 52.5], [1.6, 52.9], [0.3, 53], [-0.1, 53.6], [-0.6, 54.5], [-1.3, 54.9], [-1.6, 55.6], [-2.6, 56],
    [-2.6, 56.5], [-1.8, 57.5], [-2, 57.7], [-3.5, 57.7], [-4, 58.6], [-5, 58.6], [-5.6, 57.5], [-6, 56.5], [-5.5, 55.5], [-4.8, 54.8], [-3.4, 54.9], [-3.2, 54], [-3, 53.4], [-4.5, 53.4], [-4.2, 52.9],
    [-4.1, 52.3], [-5.2, 51.8], [-3.2, 51.5], [-4.2, 51.2]],
  irlande: [[-6, 52.2], [-6.2, 53.3], [-6, 54], [-5.6, 54.6], [-6.2, 55.2], [-7.3, 55.3], [-8.3, 55.1], [-8.5, 54.3], [-10, 54.2], [-9.6, 53.4], [-10.2, 52.1], [-9.5, 51.6], [-8.2, 51.8]],
  corse: [[9.4, 43], [9.6, 42.2], [9.2, 41.4], [8.7, 41.9], [8.6, 42.6]],
  sardaigne: [[9.2, 41.2], [9.8, 40.5], [9.6, 39.2], [9, 39], [8.4, 39], [8.4, 40.6], [8.2, 40.9]],
  sicile: [[12.4, 37.8], [13.3, 38.2], [15.6, 38.3], [15.1, 37.4], [15.1, 36.7], [14.3, 37], [12.6, 37.6]],
  seeland: [[11, 55.5], [12.1, 56.1], [12.6, 55.7], [12.2, 55.2], [11.2, 55.2]],
  fionie: [[9.8, 55.5], [10.7, 55.5], [10.6, 55], [9.9, 55.2]],
  afrique: [[-12, 34], [-12, 35.6], [-6, 35.8], [-5.3, 35.9], [-2, 35.1], [1, 36.5], [3, 36.8], [6.5, 37], [9.8, 37.3], [10.3, 36.7], [11.1, 36.9], [10.5, 35.5], [11, 34]],
};
// Frontière d'origine, du sud au nord (les points gardent leur latitude quand le front se déplace).
const BORDER = [[8, 38], [8, 47.4], [7.6, 47.6], [8.2, 48.97], [6.7, 49.15], [6.1, 49.5], [6.4, 50.3], [6.1, 51], [6, 51.8], [7, 52.4], [7.2, 53.2], [8, 53.6], [8, 60]];
const FRANCS = [[-1.8, 43.4], [-1.4, 44.5], [-1.2, 46], [-2.2, 47.1], [-3, 47.6], [-4.5, 47.9], [-4.7, 48.4], [-3.2, 48.8], [-1.6, 48.7], [-1.9, 49.7], [-1.3, 49.7], [0.2, 49.5], [1.5, 50.1], [1.6, 50.9],
  [2.5, 51.1], [3.5, 51.4], [4, 51.9], [4.7, 52.9], [5.5, 53.4], [7, 53.6], [7.2, 53.2], [7, 52.4], [6, 51.8], [6.1, 51], [6.4, 50.3], [6.1, 49.5], [6.7, 49.15], [8.2, 48.97], [7.6, 47.6], [7, 47.5], [6, 46.3],
  [6.8, 45.9], [7, 45], [6.9, 44.2], [7.5, 43.8], [6.2, 43.1], [4.8, 43.4], [3.2, 43.1], [3.2, 42.5], [1.5, 42.5], [0, 42.7]];
const PRUSSE = [[7.2, 53.2], [7, 53.6], [8, 53.6], [8.8, 54], [8.6, 54.9], [9.6, 54.9], [10, 54.5], [11, 54], [12.3, 54.3], [13.4, 54.6], [14.2, 53.9], [16, 54.3], [17.5, 54.8], [18.5, 54.7], [19.5, 54.4],
  [20.5, 54.9], [21.2, 55.3], [21.1, 55.7], [22.6, 55], [22.8, 54.4], [22.6, 53.9], [21.5, 53.5], [20.5, 53.2], [19.5, 53.2], [18.8, 52.7], [17.9, 52.3], [18.6, 51.2], [18.9, 51], [18.8, 50.2], [18, 50], [17, 50.4],
  [16.4, 50.4], [16, 50.6], [15, 51], [14.3, 51], [13, 50.5], [12.1, 50.3], [12.5, 49.5], [13.8, 48.7], [13, 48.3], [13, 47.5], [12.2, 47.6], [10.5, 47.5], [9.6, 47.5], [8.6, 47.6], [7.6, 47.6], [8.2, 48.97],
  [6.7, 49.15], [6.1, 49.5], [6.4, 50.3], [6.1, 51], [6, 51.8], [7, 52.4]];
const MOUNTAINS = [[[-1.5, 43], [0, 42.75], [1.5, 42.6], [2.8, 42.5]], [[6.3, 44.6], [6.8, 45.4], [7.5, 46], [8.5, 46.5], [10, 46.6], [11.5, 47], [13, 47.1], [14.5, 47.2]],
  [[9, 44.4], [11, 43.9], [12.8, 42.7], [14.5, 41.6], [15.8, 40.5]], [[18.5, 49.4], [20, 49.3], [22, 49], [24, 48], [25, 47], [25.8, 46]], [[2.6, 45.1], [3, 45.7]], [[6.5, 61], [8, 60.6], [9.5, 61.3]],
  [[-4.5, 40.6], [-3, 40.9], [-6, 40.3]], [[20.5, 41.5], [21.5, 42.6], [23, 42.6], [24.5, 42.4]]];
const RIVERS = [[[4.1, 51.9], [5.9, 51.85], [6.75, 51.4], [6.95, 50.95], [7.6, 50.35], [8.25, 50], [8.45, 49.5], [7.8, 48.6], [7.6, 47.55], [8.6, 47.6], [9.4, 47.6]],
  [[0.1, 49.45], [1.1, 49.4], [2.35, 48.85], [3.3, 48.4], [4.1, 48.2], [4.7, 47.8]], [[-2.2, 47.25], [-0.5, 47.4], [0.7, 47.4], [1.9, 47.9], [2.9, 47.2], [4, 46.4], [4.1, 45.2]],
  [[4.8, 43.4], [4.8, 44.9], [4.84, 45.76], [5.9, 46.15], [6.6, 46.4]], [[8.8, 53.9], [10, 53.5], [11.6, 52.9], [12.2, 51.9], [13.7, 51.05], [14.3, 50.6]],
  [[14.3, 53.9], [14.6, 52.6], [15.6, 51.6], [17, 51.1], [18.2, 50.1]], [[18.9, 54.3], [18.6, 53], [19.6, 52.3], [21, 52.2], [21.6, 51], [21.7, 50.3]],
  [[8.2, 48], [10, 48.4], [12.1, 49], [13.4, 48.6], [16.4, 48.2], [17.1, 48.1], [19, 47.6], [18.9, 45.9], [20.4, 44.8], [22.5, 44.6], [25, 43.7], [28, 44.2], [29.6, 45.2]]];
const NAMES = [['Angleterre', -1.8, 52.6, 0.9], ['Espagne', -4.2, 40.2, 1], ['Italie', 12.2, 43, 0.9], ['Autriche', 14.8, 47.8, 0.8], ['Pologne', 20.4, 51.6, 0.85], ['Suède', 14.5, 58.2, 0.8],
  ['Danemark', 9.2, 56.4, 0.65], ['Hongrie', 19.8, 47, 0.75], ['Irlande', -8, 53.2, 0.65], ['Suisse', 7.9, 46.75, 0.55]];
const SEAS = [['Océan Atlantique', -8.5, 46.5], ['Mer du Nord', 3.6, 55.6], ['Mer Baltique', 17.5, 56.4], ['Mer Méditerranée', 5.5, 39.5]];
const CITIES = [['Valmorne', 2.35, 48.85, 0], ['Karsk', 20.5, 54.7, 1]];
const BURN = [[2.35, 48.85], [4.03, 49.26], [3.06, 50.63], [6.18, 49.12], [5.04, 47.32], [4.84, 45.76], [1.9, 47.9], [1.1, 49.44], [5.9, 48.7], [2.3, 49.9], [0.7, 47.4]];

const KX = Math.cos(48 * Math.PI / 180);
function view(w, h) {
  const S = Math.max(w / (31 * KX), h / 21.5);         // la carte couvre tout l'écran
  return { S, x: w / 2, y: h * 0.47, lon0: 8.5, lat0: 50 };
}
const P = (V, lon, lat) => [V.x + (lon - V.lon0) * KX * V.S, V.y - (lat - V.lat0) * V.S];
function path(g, V, pts, close = true) { g.beginPath(); pts.forEach(([lo, la], i) => { const [x, y] = P(V, lo, la); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); if (close) g.closePath(); }

// Longitude du front à la latitude du point i, pour une part donnée.
function frontPts(share) {
  const k = share >= 0.42 ? (share - 0.42) / 0.58 : (0.42 - share) / 0.42, to = share >= 0.42 ? -6 : 24;
  return BORDER.map(([lo, la]) => [lo + (to - lo) * k + k * (1 - k) * 4.5 * Math.sin(la * 1.9 + share * 3), la]);
}
function frontAt(F, lat) {
  for (let i = 1; i < F.length; i++) if (lat <= F[i][1]) { const a = F[i - 1], b = F[i], u = (lat - a[1]) / (b[1] - a[1] || 1); return a[0] + (b[0] - a[0]) * u; }
  return F[F.length - 1][0];
}
const inZone = (lo, la) => pointIn(FRANCS, lo, la) || pointIn(PRUSSE, lo, la);
function pointIn(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

let europeBase = null;
function europe(w, h) {
  if (europeBase && europeBase.w === w && europeBase.h === h) return europeBase.c;
  const dpr = Math.min(2, window.devicePixelRatio || 1), k = Math.min(dpr, 1400 / w, 1000 / h);
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(k, 0, 0, k, 0, 0);
  const V = view(w, h), R = rng(1789);
  // mer
  const sg = g.createLinearGradient(0, 0, w, h); sg.addColorStop(0, '#a9c2bc'); sg.addColorStop(1, '#7f9e9e');
  g.fillStyle = sg; g.fillRect(0, 0, w, h);
  const lands = Object.values(COAST);
  // vaguelettes le long des côtes
  for (const [wd, a] of [[26, 0.06], [16, 0.08], [8, 0.12]]) { g.strokeStyle = `rgba(40,70,80,${a})`; g.lineWidth = wd * V.S / 40; g.lineJoin = 'round'; for (const L of lands) { path(g, V, L); g.stroke(); } }
  g.strokeStyle = 'rgba(40,70,80,0.18)'; g.lineWidth = 1;
  for (let i = 0; i < 160; i++) { const x = R() * w, y = R() * h, l = 6 + R() * 10; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); g.stroke(); }
  // terres
  const lg = g.createLinearGradient(0, 0, 0, h); lg.addColorStop(0, '#eadcb4'); lg.addColorStop(1, '#d9c08a');
  g.fillStyle = lg; for (const L of lands) { path(g, V, L); g.fill(); }
  g.strokeStyle = '#5a4222'; g.lineWidth = Math.max(1, V.S / 30); for (const L of lands) { path(g, V, L); g.stroke(); }
  // fleuves
  g.strokeStyle = 'rgba(70,110,140,0.7)'; g.lineWidth = Math.max(1, V.S / 34); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const r of RIVERS) { path(g, V, r, false); g.stroke(); }
  // montagnes : petits sommets éclairés à gauche
  for (const chain of MOUNTAINS) for (let i = 0; i < chain.length - 1; i++) for (let u = 0; u < 1; u += 0.22) {
    const lo = chain[i][0] + (chain[i + 1][0] - chain[i][0]) * u + (R() - 0.5) * 0.5, la = chain[i][1] + (chain[i + 1][1] - chain[i][1]) * u + (R() - 0.5) * 0.4;
    const [x, y] = P(V, lo, la), s = V.S * (0.28 + R() * 0.18);
    g.fillStyle = '#b89a66'; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x, y - s * 1.2); g.lineTo(x + s, y); g.fill();
    g.fillStyle = '#8a6c40'; g.beginPath(); g.moveTo(x, y - s * 1.2); g.lineTo(x + s, y); g.lineTo(x + s * 0.2, y); g.fill();
    g.fillStyle = '#f4ecd8'; g.beginPath(); g.moveTo(x - s * 0.3, y - s * 0.84); g.lineTo(x, y - s * 1.2); g.lineTo(x + s * 0.3, y - s * 0.84); g.fill();
  }
  // noms des pays voisins et des mers
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [n, lo, la, sz] of NAMES) { const [x, y] = P(V, lo, la); g.font = `italic ${Math.round(V.S * 0.55 * sz)}px Georgia, serif`; g.fillStyle = 'rgba(80,58,30,0.75)'; g.fillText(n, x, y); }
  for (const [n, lo, la] of SEAS) { const [x, y] = P(V, lo, la); g.font = `italic ${Math.round(V.S * 0.5)}px Georgia, serif`; g.fillStyle = 'rgba(30,60,70,0.6)'; g.fillText(n, x, y); }
  // vieillissement du parchemin
  for (let i = 0; i < 30; i++) { const x = R() * w, y = R() * h, r = 30 + R() * 140, gd = g.createRadialGradient(x, y, 0, x, y, r); gd.addColorStop(0, `rgba(110,70,20,${0.03 + R() * 0.06})`); gd.addColorStop(1, 'rgba(110,70,20,0)'); g.fillStyle = gd; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(50,25,5,0)'); vg.addColorStop(1, 'rgba(50,25,5,0.5)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
  // rose des vents
  const rx = w * 0.07, ry = h * 0.2, rr = Math.min(w, h) * 0.06;
  g.fillStyle = 'rgba(70,45,20,0.8)';
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, l = i % 2 ? rr * 0.55 : rr; g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx + Math.cos(a + 0.25) * l * 0.25, ry + Math.sin(a + 0.25) * l * 0.25); g.lineTo(rx + Math.cos(a) * l, ry + Math.sin(a) * l); g.lineTo(rx + Math.cos(a - 0.25) * l * 0.25, ry + Math.sin(a - 0.25) * l * 0.25); g.closePath(); g.fill(); }
  g.strokeStyle = 'rgba(70,45,20,0.6)'; g.lineWidth = 1.5; g.beginPath(); g.arc(rx, ry, rr * 0.7, 0, Math.PI * 2); g.stroke();
  g.font = `bold ${Math.round(rr * 0.45)}px Georgia, serif`; g.fillText('N', rx, ry - rr * 1.25);
  g.setTransform(1, 0, 0, 1, 0, 0);
  brushTexture(g, c.width, c.height, 'europe', Math.round(c.width * c.height / 80), Math.max(1, c.width / 700));
  painterly(c, 2, 0.3);
  europeBase = { w, h, c };
  return c;
}

// Drapeau qui flotte : les Francs (bleu, fleurs de lys d'or) ou la Prusse (blanc, aigle noir).
function flag(g, x, y, s, prussia, t, ph, alpha = 1) {
  g.save(); g.globalAlpha = alpha;
  g.strokeStyle = '#2a1a0c'; g.lineWidth = Math.max(1.2, s * 0.07); g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - s * 1.7); g.stroke();
  g.fillStyle = '#d9a83a'; g.beginPath(); g.arc(x, y - s * 1.72, s * 0.08, 0, Math.PI * 2); g.fill();
  const fw = s * 1.15, fh = s * 0.75, top = y - s * 1.65, n = 8, wave = i => Math.sin(t * 5 + ph - i * 0.8) * s * 0.07 * i / n;
  g.beginPath(); g.moveTo(x, top);
  for (let i = 1; i <= n; i++) g.lineTo(x + fw * i / n, top + wave(i));
  for (let i = n; i >= 0; i--) g.lineTo(x + fw * i / n, top + fh + wave(i));
  g.closePath();
  g.fillStyle = prussia ? '#f2efe6' : '#2a52a8'; g.fill();
  g.strokeStyle = 'rgba(20,12,6,0.7)'; g.lineWidth = Math.max(0.8, s * 0.04); g.stroke();
  const cx = x + fw * 0.5, cy = top + fh * 0.5 + wave(4);
  if (prussia) {
    g.fillStyle = '#111';
    g.fillRect(x, top + wave(4) * 0.5, fw, fh * 0.1); g.fillRect(x, top + fh * 0.9 + wave(4) * 0.5, fw, fh * 0.1);
    const e = fh * 0.3;                         // aigle : corps, ailes déployées, tête
    g.beginPath(); g.ellipse(cx, cy + e * 0.15, e * 0.25, e * 0.55, 0, 0, Math.PI * 2); g.fill();
    for (const d of [-1, 1]) { g.beginPath(); g.moveTo(cx, cy - e * 0.1); g.lineTo(cx + d * e * 1.1, cy - e * 0.7); g.lineTo(cx + d * e * 0.95, cy - e * 0.1); g.lineTo(cx + d * e * 1.05, cy + e * 0.2); g.lineTo(cx + d * e * 0.25, cy + e * 0.35); g.fill(); }
    g.beginPath(); g.arc(cx + e * 0.08, cy - e * 0.62, e * 0.2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(cx - e * 0.3, cy + e * 0.6); g.lineTo(cx, cy + e * 0.95); g.lineTo(cx + e * 0.3, cy + e * 0.6); g.fill();
  } else {
    g.fillStyle = '#f0c850';
    const lis = (lx, ly, r) => {      // fleur de lys
      g.beginPath(); g.moveTo(lx, ly - r); g.quadraticCurveTo(lx + r * 0.4, ly - r * 0.2, lx, ly + r * 0.3); g.quadraticCurveTo(lx - r * 0.4, ly - r * 0.2, lx, ly - r); g.fill();
      for (const d of [-1, 1]) { g.beginPath(); g.moveTo(lx, ly + r * 0.1); g.quadraticCurveTo(lx + d * r * 0.9, ly - r * 0.6, lx + d * r * 0.7, ly + r * 0.2); g.quadraticCurveTo(lx + d * r * 0.4, ly, lx, ly + r * 0.3); g.fill(); }
      g.fillRect(lx - r * 0.45, ly + r * 0.25, r * 0.9, r * 0.14); g.beginPath(); g.moveTo(lx - r * 0.2, ly + r * 0.4); g.lineTo(lx, ly + r * 0.9); g.lineTo(lx + r * 0.2, ly + r * 0.4); g.fill();
    };
    lis(cx - fw * 0.22, cy - fh * 0.12, fh * 0.2); lis(cx + fw * 0.22, cy - fh * 0.12, fh * 0.2); lis(cx, cy + fh * 0.18, fh * 0.2);
  }
  g.restore();
}
// Grosse flèche de carte d'état-major, avec des tirets qui défilent dans le sens de la marche.
function arrow(g, a, b, wd, col, t) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
  if (L < wd * 1.5) return;
  const ux = dx / L, uy = dy / L, mx = (a[0] + b[0]) / 2 - uy * L * 0.12, my = (a[1] + b[1]) / 2 + ux * L * 0.12;
  const hb = [b[0] - ux * wd * 1.6, b[1] - uy * wd * 1.6];
  g.save(); g.lineCap = 'round';
  g.strokeStyle = 'rgba(20,10,5,0.55)'; g.lineWidth = wd + 4; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(mx, my, hb[0], hb[1]); g.stroke();
  g.strokeStyle = col; g.lineWidth = wd; g.stroke();
  g.strokeStyle = 'rgba(255,240,210,0.55)'; g.lineWidth = wd * 0.25; g.setLineDash([wd * 0.8, wd * 0.9]); g.lineDashOffset = -t * wd * 3; g.stroke();
  g.setLineDash([]);
  const hx = b[0], hy = b[1], px = -uy, py = ux;
  g.fillStyle = col; g.strokeStyle = 'rgba(20,10,5,0.7)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(hx, hy); g.lineTo(hb[0] + px * wd * 1.3, hb[1] + py * wd * 1.3); g.lineTo(hb[0] - px * wd * 1.3, hb[1] - py * wd * 1.3); g.closePath(); g.fill(); g.stroke();
  g.restore();
  return (u) => { const v = 1 - u; return [v * v * a[0] + 2 * v * u * mx + u * u * hb[0], v * v * a[1] + 2 * v * u * my + u * u * hb[1]]; };
}

export function paintMapFrame(g, w, h, share, t, from = share, fire = false) {
  const V = view(w, h), S = V.S;
  g.drawImage(europe(w, h), 0, 0, w, h);
  const F = frontPts(share), F0 = frontPts(from);
  // territoires : bleu pour les Francs, rouge pour la Prusse, à l'aquarelle sur le parchemin
  g.save();
  g.beginPath(); for (const Z of [FRANCS, PRUSSE]) { Z.forEach(([lo, la], i) => { const [x, y] = P(V, lo, la); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); }
  g.clip();
  g.fillStyle = 'rgba(60,105,210,0.42)'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(205,60,40,0.5)'; path(g, V, [...F, [40, 60], [40, 38]]); g.fill();
  // terres conquises : hachures de la couleur du vainqueur
  g.save(); if (share >= 0.42) { g.clip(); path(g, V, FRANCS); g.clip(); } else { path(g, V, [...F, [-20, 60], [-20, 38]]); g.clip(); path(g, V, PRUSSE); g.clip(); }
  g.strokeStyle = share >= 0.42 ? 'rgba(120,20,10,0.35)' : 'rgba(20,40,120,0.35)'; g.lineWidth = 1.5;
  for (let x = -h; x < w; x += S * 0.35) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }
  g.restore();
  // ligne de front : trait sombre en dents de scie
  g.strokeStyle = 'rgba(60,10,10,0.85)'; g.lineWidth = Math.max(2, S * 0.08); g.setLineDash([S * 0.25, S * 0.12]); g.lineDashOffset = -t * S * 0.3;
  path(g, V, F, false); g.stroke(); g.setLineDash([]);
  g.restore();
  // contour des deux royaumes
  g.strokeStyle = 'rgba(40,20,10,0.8)'; g.lineWidth = Math.max(1.5, S * 0.06); g.lineJoin = 'round';
  path(g, V, FRANCS); g.stroke(); path(g, V, PRUSSE); g.stroke();
  // grands noms des royaumes
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [n, lo, la, col] of [['R O Y A U M E   D E S   F R A N C S', 1.6, 47.4, '#1d3570'], ['R O Y A U M E   D E   P R U S S E', 13.2, 52.9, '#6a1810']]) {
    const [x, y] = P(V, lo, la); g.font = `bold ${Math.round(S * 0.42)}px Georgia, serif`;
    g.lineWidth = 4; g.strokeStyle = 'rgba(245,235,210,0.85)'; g.strokeText(n, x, y); g.fillStyle = col; g.fillText(n, x, y);
  }
  // villes en flammes (prises depuis le début de la scène)
  if (fire) for (const [lo, la] of BURN) {
    if (!(lo > frontAt(F, la) && lo <= frontAt(F0, la))) continue;
    const [x, y] = P(V, lo, la), s = S * 0.32 * (1 + 0.2 * Math.sin(t * 9 + lo * 7));
    const gl = g.createRadialGradient(x, y, 0, x, y, s * 3); gl.addColorStop(0, 'rgba(255,120,30,0.55)'); gl.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = gl; g.fillRect(x - s * 3, y - s * 3, s * 6, s * 6);
    flame(g, x, y, s, () => 0.5 + 0.5 * Math.sin(t * 7 + lo * 13));
    for (let k = 0; k < 3; k++) { const u = (t * 0.4 + k / 3) % 1; g.fillStyle = `rgba(50,40,40,${0.35 * (1 - u)})`; g.beginPath(); g.arc(x + u * s * 2, y - s * 2 - u * s * 4, s * (0.4 + u), 0, Math.PI * 2); g.fill(); }
  }
  // capitales
  for (const [n, lo, la, side] of CITIES) {
    const [x, y] = P(V, lo, la), taken = side ? lo < frontAt(F, la) : lo > frontAt(F, la);
    castle(g, x, y + S * 0.15, S * 0.45, '#2a1c10');
    g.font = `bold ${Math.round(S * 0.42)}px Georgia, serif`; g.lineWidth = 4; g.strokeStyle = 'rgba(245,235,210,0.9)';
    g.strokeText(n, x, y + S * 0.6); g.fillStyle = taken ? '#7a1e14' : side ? '#6a1810' : '#1d3570'; g.fillText(n, x, y + S * 0.6);
  }
  // les armées : drapeaux sur le front, flèches d'attaque, colonnes qui avancent
  const dir = Math.sign(share - from);              // +1 : la Prusse avance vers l'ouest ; -1 : les Francs avancent vers l'est
  if (!dir) {
    for (const [, lo, la, side] of CITIES) { const [x, y] = P(V, lo + (side ? -1.2 : 1.2), la + 0.6); flag(g, x, y, S * 0.7, !!side, t, lo); }
    return;
  }
  const atk = dir > 0, wd = S * 0.32;
  // trois axes d'attaque, choisis là où le front traverse vraiment les deux royaumes
  const ok = []; for (let la = 45.5; la <= 55; la += 0.5) { const c = frontAt(F, la); if (inZone(c + 0.5, la) && inZone(c - 0.5, la)) ok.push(la); }
  const axes = ok.length <= 3 ? ok : [ok[Math.round(ok.length * 0.15)], ok[Math.round(ok.length * 0.5)], ok[Math.round(ok.length * 0.85) - 1]];
  for (let i = 0; i < axes.length; i++) {
    const la = axes[i], cur = frontAt(F, la), st = frontAt(F0, la), home = atk ? 1 : -1;
    const tail = P(V, Math.min(Math.max(st + home * 1.6, -6), 26), la - 0.25), head = P(V, cur - home * 1.1, la + 0.15);
    const along = arrow(g, tail, head, wd, atk ? '#9a2418' : '#2a58b8', t);
    // le défenseur recule juste devant le front
    if (inZone(cur - home * 0.6, la)) { const [x, y] = P(V, cur - home * 0.7, la + 0.35); flag(g, x + Math.sin(t * 3 + i) * S * 0.05, y, S * 0.5, !atk, t, i + 3, 0.9); }
    // colonnes de l'attaquant le long de la flèche
    if (along) for (let k = 0; k < 3; k++) { const u = (t * 0.22 + k / 3 + i * 0.13) % 1, [x, y] = along(u); flag(g, x, y + S * 0.1, S * 0.38, atk, t, i + k, Math.min(1, u * 4, (1 - u) * 4)); }
    const [fx, fy] = P(V, cur + home * 0.35, la - 0.1);
    flag(g, fx, fy, S * 0.7, atk, t, i);
  }
}

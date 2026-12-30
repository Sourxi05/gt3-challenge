// sprites.js — Dessin des troupes (figurines vectorielles), une fois par type et par couleur, puis réutilisées.
// Chaque figurine est dessinée tournée vers la droite, dans une boîte de 128 × 128 (160 de haut pour la tour),
// les pieds au point (64, 112).

export const SPR = 128;
export const FEET = 112;
const C = {
  skin: '#f0c39a', skinD: '#d49c74', steel: '#cfd6df', steelD: '#8c96a3', steelK: '#5d6672', wood: '#93602f', woodD: '#5f3b19',
  leather: '#6f4426', dark: '#2a2e35', cloth: '#3b3f47', horse: '#8a5634', horseD: '#5f3a22', grey: '#d9d4c8', greyD: '#a7a091',
  robe: '#ece3cf', robeD: '#c9bd9f', stone: '#a9a49a', stoneD: '#7d786f', stoneK: '#5f5a52', gold: '#e8c04a',
};

export function shade(hex, f) {
  const [r, g, b] = rgbOf(hex);
  const m = v => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}
function fillPath(g, color, pts) { g.fillStyle = color; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); }
function circle(g, color, x, y, r) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
function line(g, color, w, x1, y1, x2, y2) { g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
function outline(g) { g.strokeStyle = 'rgba(20,16,12,0.55)'; g.lineWidth = 2; g.stroke(); }

// ---------- Silhouette humaine ----------

function legs(g, trousers = C.cloth) {
  rr(g, 53, 86, 9, 24, 3); g.fillStyle = trousers; g.fill(); outline(g);
  rr(g, 66, 86, 9, 24, 3); g.fillStyle = shade(trousers, 0.12); g.fill(); outline(g);
  rr(g, 51, 106, 12, 6, 2); g.fillStyle = C.leather; g.fill();
  rr(g, 65, 106, 13, 6, 2); g.fillStyle = C.leather; g.fill();
}
function torso(g, col, colD, trim) {
  rr(g, 47, 56, 34, 36, 9); g.fillStyle = col; g.fill(); outline(g);
  g.fillStyle = colD; rr(g, 47, 78, 34, 14, 6); g.fill();
  if (trim) { g.fillStyle = trim; g.fillRect(62, 58, 4, 32); }
  g.fillStyle = C.leather; g.fillRect(48, 78, 32, 5);
  circle(g, C.gold, 64, 80.5, 2.5);
}
function head(g) {
  circle(g, C.skin, 64, 45, 11); g.beginPath(); g.arc(64, 45, 11, 0, Math.PI * 2); outline(g);
  circle(g, C.dark, 69, 44, 1.6);
}
function helmetNasal(g) {
  g.fillStyle = C.steel; g.beginPath(); g.arc(64, 43, 12, Math.PI, 0); g.lineTo(76, 45); g.lineTo(52, 45); g.closePath(); g.fill(); outline(g);
  g.fillStyle = C.steelD; g.fillRect(70, 43, 3, 9);
  g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(60, 37, 4, 0, Math.PI * 2); g.fill();
}
function kettleHat(g) {
  g.fillStyle = C.steel; g.beginPath(); g.ellipse(64, 40, 19, 5, 0, 0, Math.PI * 2); g.fill(); outline(g);
  g.beginPath(); g.arc(64, 39, 11, Math.PI, 0); g.closePath(); g.fill(); outline(g);
}
function hood(g, col) {
  g.fillStyle = col; g.beginPath(); g.arc(63, 44, 14, Math.PI * 0.75, Math.PI * 2.15); g.lineTo(54, 62); g.closePath(); g.fill(); outline(g);
  circle(g, C.skin, 67, 46, 8); circle(g, C.dark, 71, 45, 1.5);
}
function arm(g, col, x1, y1, x2, y2) {
  line(g, 'rgba(20,16,12,0.55)', 11, x1, y1, x2, y2); line(g, col, 8, x1, y1, x2, y2); circle(g, C.skin, x2, y2, 4.5);
}

// ---------- Troupes ----------

const DRAW = {
  goku(g, col, colD) {
    // Moine guerrier : tunique sans manches aux couleurs du camp, large ceinture, bandes aux poignets, cheveux noirs dressés.
    legs(g, colD);
    rr(g, 46, 56, 36, 34, 9); g.fillStyle = col; g.fill(); outline(g);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(58, 57); g.lineTo(64, 72); g.lineTo(70, 57); g.closePath(); g.fill();
    g.fillStyle = C.dark; g.fillRect(46, 78, 36, 6); fillPath(g, C.dark, [76, 82, 86, 96, 80, 97, 72, 84]);
    line(g, C.skin, 8, 50, 62, 40, 76); line(g, C.skin, 8, 78, 62, 92, 70);
    circle(g, colD, 40, 78, 5); circle(g, colD, 93, 71, 5);
    head(g);
    g.fillStyle = '#16120e';
    g.beginPath(); g.moveTo(50, 46); g.lineTo(44, 30); g.lineTo(54, 36); g.lineTo(52, 20); g.lineTo(61, 31); g.lineTo(64, 15);
    g.lineTo(69, 30); g.lineTo(79, 21); g.lineTo(75, 35); g.lineTo(85, 33); g.lineTo(77, 44); g.lineTo(72, 38); g.lineTo(58, 37); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.moveTo(56, 34); g.lineTo(62, 22); g.lineTo(63, 33); g.closePath(); g.fill();
  },
  fantassin(g, col, colD) {
    circle(g, colD, 46, 72, 12); g.beginPath(); g.arc(46, 72, 12, 0, Math.PI * 2); outline(g); circle(g, C.steelD, 46, 72, 4);
    legs(g); torso(g, col, colD); head(g); helmetNasal(g);
    line(g, C.steelK, 6, 84, 70, 102, 36); line(g, C.steel, 4, 84, 70, 102, 36); line(g, C.woodD, 5, 78, 74, 88, 68);
    arm(g, col, 74, 62, 82, 72);
  },
  piquier(g, col, colD) {
    legs(g); torso(g, col, colD, colD); head(g); kettleHat(g);
    line(g, C.woodD, 5, 78, 108, 96, 6); line(g, C.wood, 3, 78, 108, 96, 6);
    fillPath(g, C.steel, [96, 6, 92, 18, 100, 17]);
    arm(g, col, 72, 62, 85, 66);
  },
  bouclier(g, col, colD) {
    legs(g); torso(g, colD, shade(colD, -0.2)); head(g); helmetNasal(g);
    line(g, C.woodD, 4, 70, 100, 84, 22); fillPath(g, C.steel, [84, 22, 81, 32, 88, 31]);
    rr(g, 64, 50, 34, 58, 12); g.fillStyle = col; g.fill(); g.strokeStyle = C.steelD; g.lineWidth = 4; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(78, 58, 6, 42); g.fillRect(68, 72, 26, 6);
    g.fillStyle = 'rgba(255,255,255,0.25)'; rr(g, 67, 53, 8, 50, 4); g.fill();
  },
  archer(g, col, colD) {
    rr(g, 38, 52, 10, 30, 3); g.fillStyle = C.leather; g.fill(); outline(g);
    for (let i = 0; i < 3; i++) fillPath(g, '#f4f0e6', [39 + i * 3, 52, 41 + i * 3, 44, 43 + i * 3, 52]);
    legs(g, C.leather); torso(g, col, colD); hood(g, colD);
    g.strokeStyle = C.woodD; g.lineWidth = 5; g.beginPath(); g.arc(70, 64, 32, -1.05, 1.05); g.stroke();
    g.strokeStyle = C.wood; g.lineWidth = 3; g.beginPath(); g.arc(70, 64, 32, -1.05, 1.05); g.stroke();
    line(g, '#efe9dc', 1.5, 86, 36, 86, 92);
    arm(g, col, 72, 62, 96, 64);
  },
  arbaletrier(g, col, colD) {
    legs(g); torso(g, col, colD);
    g.strokeStyle = colD; g.lineWidth = 2; for (let y = 62; y < 78; y += 6) { g.beginPath(); g.moveTo(48, y); g.lineTo(80, y); g.stroke(); }
    head(g);
    g.fillStyle = C.steel; g.beginPath(); g.arc(64, 42, 12, Math.PI, 0); g.closePath(); g.fill(); outline(g);
    rr(g, 62, 64, 44, 7, 2); g.fillStyle = C.wood; g.fill(); outline(g);
    g.strokeStyle = C.steelK; g.lineWidth = 4; g.beginPath(); g.arc(112, 67, 16, 2.3, 3.98); g.stroke();
    line(g, '#efe9dc', 1.5, 101, 55, 101, 79);
    arm(g, col, 72, 62, 80, 68);
  },
  cavalier(g, col, colD) {
    horse(g, C.horse, C.horseD);
    rr(g, 44, 58, 30, 14, 5); g.fillStyle = col; g.fill(); outline(g);
    rider(g, col, colD, false);
    line(g, C.steelK, 5, 70, 46, 98, 26); line(g, C.steel, 3, 70, 46, 98, 26);
  },
  chevalier(g, col, colD) {
    horse(g, C.grey, C.greyD);
    g.fillStyle = col; g.beginPath(); g.moveTo(30, 60); g.lineTo(84, 58); g.lineTo(90, 76);
    for (let x = 88; x >= 28; x -= 10) g.quadraticCurveTo(x - 5, 92, x - 10, 84);
    g.closePath(); g.fill(); outline(g);
    g.fillStyle = C.gold; for (let x = 40; x < 84; x += 14) circle(g, C.gold, x, 70, 3);
    rider(g, C.steel, C.steelD, true, col);
    line(g, C.woodD, 6, 52, 60, 126, 30); line(g, C.wood, 4, 52, 60, 126, 30);
    fillPath(g, col, [96, 42, 108, 37, 104, 46]);
  },
  soigneur(g, col, colD) {
    g.fillStyle = C.robe; g.beginPath(); g.moveTo(50, 58); g.lineTo(78, 58); g.lineTo(84, 110); g.lineTo(44, 110); g.closePath(); g.fill(); outline(g);
    g.fillStyle = C.robeD; g.fillRect(46, 100, 36, 10);
    g.fillStyle = col; g.fillRect(58, 58, 8, 50);
    hood(g, C.robeD);
    line(g, C.woodD, 5, 86, 110, 90, 30); line(g, C.wood, 3, 86, 110, 90, 30);
    const glow = g.createRadialGradient(90, 26, 1, 90, 26, 14); glow.addColorStop(0, 'rgba(180,255,170,0.95)'); glow.addColorStop(1, 'rgba(120,230,120,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(90, 26, 14, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2fae4a'; g.fillRect(88, 18, 4, 16); g.fillRect(82, 24, 16, 4);
    arm(g, C.robe, 72, 64, 87, 70);
  },
  roi(g, col, colD) {
    // Cape (couleur du camp, foncée) derrière, longue robe bordée d'hermine, couronne d'or et épée.
    g.fillStyle = colD; g.beginPath(); g.moveTo(48, 56); g.lineTo(80, 56); g.lineTo(90, 110); g.lineTo(36, 110); g.closePath(); g.fill(); outline(g);
    legs(g, C.cloth);
    g.fillStyle = col; g.beginPath(); g.moveTo(49, 58); g.lineTo(79, 58); g.lineTo(84, 104); g.lineTo(44, 104); g.closePath(); g.fill(); outline(g);
    g.fillStyle = '#f6f2ea'; g.fillRect(44, 98, 40, 7); g.fillRect(60, 58, 8, 44);
    g.fillStyle = C.dark; for (const [x, y] of [[49, 101], [57, 101], [65, 101], [73, 101], [81, 101], [64, 66], [64, 78], [64, 90]]) g.fillRect(x - 1, y - 1, 2, 3);
    g.fillStyle = '#f6f2ea'; rr(g, 46, 54, 36, 9, 4); g.fill(); outline(g);
    g.fillStyle = C.gold; g.fillRect(48, 80, 32, 4);
    head(g);
    g.fillStyle = '#8a5a2b'; g.beginPath(); g.arc(64, 52, 9, 0.1, Math.PI - 0.1); g.fill();   // barbe
    g.fillStyle = C.gold; g.beginPath(); g.moveTo(52, 38); g.lineTo(52, 26); g.lineTo(57, 32); g.lineTo(60, 22); g.lineTo(64, 30); g.lineTo(68, 22); g.lineTo(71, 32); g.lineTo(76, 26); g.lineTo(76, 38); g.closePath(); g.fill(); outline(g);
    circle(g, '#d23b3b', 64, 34, 2.2); circle(g, '#3b7bd2', 56, 35, 1.6); circle(g, '#3b7bd2', 72, 35, 1.6);
    line(g, C.steelK, 6, 84, 74, 104, 34); line(g, C.steel, 4, 84, 74, 104, 34); line(g, C.gold, 5, 79, 77, 89, 71);
    arm(g, col, 74, 62, 84, 72);
  },
  medecin(g, col, colD) {
    // Médecin royal : robe blanche à bandes d'or, coiffe à la couleur du camp, bâton à croix dorée.
    g.fillStyle = C.robe; g.beginPath(); g.moveTo(50, 58); g.lineTo(78, 58); g.lineTo(84, 110); g.lineTo(44, 110); g.closePath(); g.fill(); outline(g);
    g.fillStyle = C.gold; g.fillRect(46, 100, 36, 6); g.fillRect(60, 58, 8, 44);
    hood(g, col);
    line(g, C.woodD, 5, 86, 110, 90, 30); line(g, C.gold, 3, 86, 110, 90, 30);
    const glow = g.createRadialGradient(90, 26, 1, 90, 26, 14); glow.addColorStop(0, 'rgba(255,240,170,0.95)'); glow.addColorStop(1, 'rgba(255,220,120,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(90, 26, 14, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c8961e'; g.fillRect(88, 18, 4, 16); g.fillRect(82, 24, 16, 4);
    arm(g, C.robe, 72, 64, 87, 70);
  },
  // Murs (défense du royaume) : ils remplissent toute la case pour se raccorder à leurs voisins.
  barricade(g, col, colD) {
    for (const [x0, x1] of [[6, 46], [46, 6], [44, 84], [84, 44], [82, 122], [122, 82]]) {
      line(g, 'rgba(20,16,12,0.55)', 9, x0, 110, x1, 64); line(g, C.wood, 6, x0, 110, x1, 64);
      fillPath(g, '#e8dcc0', [x1 - 3, 66, x1, 58, x1 + 3, 66]);
    }
    rr(g, 0, 84, 128, 11, 5); g.fillStyle = C.woodD; g.fill(); outline(g);
    g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(2, 86, 124, 3);
    g.fillStyle = col; g.fillRect(58, 80, 12, 8);
  },
  palissade(g, col, colD) {
    for (let x = 0; x < 128; x += 16) {
      const top = 34 + ((x * 7) % 9);
      g.fillStyle = x % 32 ? C.wood : shade(C.wood, -0.12);
      g.beginPath(); g.moveTo(x + 1, 112); g.lineTo(x + 1, top + 8); g.lineTo(x + 8, top); g.lineTo(x + 15, top + 8); g.lineTo(x + 15, 112); g.closePath(); g.fill(); outline(g);
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 3, top + 10, 3, 98 - top);
    }
    rr(g, 0, 58, 128, 8, 3); g.fillStyle = C.woodD; g.fill(); outline(g);
    rr(g, 0, 90, 128, 8, 3); g.fillStyle = C.woodD; g.fill(); outline(g);
    g.fillStyle = col; g.fillRect(56, 66, 16, 24); g.fillStyle = colD; g.fillRect(56, 84, 16, 6);
  },
  muraille(g, col, colD) {
    g.fillStyle = C.stone; g.fillRect(0, 40, 128, 72); g.strokeStyle = 'rgba(20,16,12,0.6)'; g.lineWidth = 2; g.strokeRect(0, 40, 128, 72);
    g.fillStyle = C.stoneD; g.fillRect(0, 96, 128, 16);
    g.strokeStyle = 'rgba(60,55,48,0.5)'; g.lineWidth = 1.5;
    for (let y = 52, r = 0; y < 112; y += 12, r++) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke();
      for (let x = (r % 2) * 12; x < 128; x += 24) { g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x, y); g.stroke(); }
    }
    g.fillStyle = C.stone;
    for (let x = 2; x < 128; x += 26) { g.fillRect(x, 24, 16, 18); g.strokeStyle = 'rgba(20,16,12,0.6)'; g.lineWidth = 2; g.strokeRect(x, 24, 16, 18); }
    g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(2, 42, 124, 4);
    g.fillStyle = col; g.fillRect(58, 62, 12, 18); g.fillStyle = colD; g.fillRect(58, 76, 12, 4);
  },
  catapulte(g, col, colD) {
    rr(g, 26, 84, 78, 12, 3); g.fillStyle = C.wood; g.fill(); outline(g);
    fillPath(g, C.woodD, [44, 86, 60, 46, 66, 46, 58, 86]);
    fillPath(g, C.woodD, [80, 86, 66, 46, 72, 46, 88, 86]);
    line(g, C.woodD, 8, 40, 82, 104, 30); line(g, C.wood, 5, 40, 82, 104, 30);
    g.fillStyle = C.leather; g.beginPath(); g.ellipse(106, 28, 10, 6, -0.6, 0, Math.PI * 2); g.fill(); outline(g);
    circle(g, C.stoneD, 106, 23, 6);
    for (const x of [38, 92]) {
      circle(g, C.woodD, x, 100, 12); g.beginPath(); g.arc(x, 100, 12, 0, Math.PI * 2); outline(g);
      circle(g, C.wood, x, 100, 8); circle(g, C.steelK, x, 100, 3);
    }
    line(g, C.woodD, 3, 28, 84, 28, 50); fillPath(g, col, [28, 50, 46, 55, 28, 62]);
  },
  tour(g, col, colD) {
    // Boîte de 128 × 160, pieds à y = 150.
    g.fillStyle = C.stone; g.fillRect(30, 46, 68, 104); g.strokeStyle = 'rgba(20,16,12,0.6)'; g.lineWidth = 2; g.strokeRect(30, 46, 68, 104);
    g.fillStyle = C.stoneD; g.fillRect(76, 46, 22, 104);
    g.strokeStyle = 'rgba(60,55,48,0.45)'; g.lineWidth = 1.5;
    for (let y = 58, r = 0; y < 150; y += 12, r++) {
      g.beginPath(); g.moveTo(30, y); g.lineTo(98, y); g.stroke();
      for (let x = 30 + (r % 2) * 10; x < 98; x += 20) { g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x, y); g.stroke(); }
    }
    g.fillStyle = C.stone; for (let x = 26; x < 100; x += 16) { g.fillRect(x, 30, 11, 16); g.strokeStyle = 'rgba(20,16,12,0.6)'; g.strokeRect(x, 30, 11, 16); }
    g.fillStyle = C.stoneD; g.fillRect(24, 42, 80, 8);
    g.fillStyle = '#1c1a18'; rr(g, 58, 64, 10, 22, 5); g.fill();
    g.beginPath(); g.moveTo(52, 150); g.lineTo(52, 128); g.arc(64, 128, 12, Math.PI, 0); g.lineTo(76, 150); g.closePath(); g.fillStyle = C.woodD; g.fill();
    g.fillStyle = col; g.beginPath(); g.moveTo(36, 92); g.lineTo(52, 92); g.lineTo(52, 120); g.lineTo(44, 113); g.lineTo(36, 120); g.closePath(); g.fill(); outline(g);
    // (plus de drapeau : un archer se tient au sommet, voir sprite())
  },
};

function horse(g, body, bodyD) {
  for (const [x, c] of [[40, bodyD], [80, bodyD], [48, body], [88, body]]) { rr(g, x - 4, 78, 8, 34, 3); g.fillStyle = c; g.fill(); outline(g); circle(g, C.dark, x, 110, 4.5); }
  g.fillStyle = bodyD; g.beginPath(); g.moveTo(28, 66); g.quadraticCurveTo(14, 78, 20, 96); g.quadraticCurveTo(26, 82, 32, 72); g.closePath(); g.fill();
  g.fillStyle = body; g.beginPath(); g.ellipse(62, 72, 34, 16, 0, 0, Math.PI * 2); g.fill(); outline(g);
  g.beginPath(); g.moveTo(84, 66); g.lineTo(98, 36); g.lineTo(112, 44); g.lineTo(114, 54); g.lineTo(104, 56); g.lineTo(94, 76); g.closePath(); g.fill(); outline(g);
  g.fillStyle = bodyD; g.beginPath(); g.moveTo(86, 62); g.lineTo(97, 36); g.lineTo(92, 34); g.lineTo(82, 58); g.closePath(); g.fill();
  circle(g, C.dark, 104, 44, 1.8);
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.ellipse(58, 64, 22, 5, 0, 0, Math.PI * 2); g.fill();
}

function rider(g, col, colD, armored, plume) {
  rr(g, 56, 52, 9, 22, 3); g.fillStyle = armored ? C.steelD : C.cloth; g.fill(); outline(g);
  rr(g, 48, 26, 28, 30, 8); g.fillStyle = col; g.fill(); outline(g);
  g.fillStyle = colD; g.fillRect(48, 46, 28, 8);
  if (armored) {
    rr(g, 52, 4, 22, 24, 5); g.fillStyle = C.steel; g.fill(); outline(g);
    g.fillStyle = C.steelK; g.fillRect(64, 13, 10, 3);
    if (plume) { g.fillStyle = plume; g.beginPath(); g.moveTo(60, 6); g.quadraticCurveTo(48, -2, 42, 14); g.quadraticCurveTo(52, 6, 62, 10); g.closePath(); g.fill(); }
  } else {
    circle(g, C.skin, 63, 17, 10); g.beginPath(); g.arc(63, 17, 10, 0, Math.PI * 2); outline(g);
    circle(g, C.dark, 68, 16, 1.5);
    g.fillStyle = C.steel; g.beginPath(); g.arc(63, 15, 11, Math.PI, 0); g.closePath(); g.fill(); outline(g);
  }
}

// Le château (défense du royaume) : donjon, deux tours, courtine crénelée, porte, bannières aux couleurs du camp,
// et trois archers sur les remparts. Image de CW × CH, pieds (bas de la muraille) à CH − 14.
const CW = 330, CH = 330;
function drawCastle(g, col, colD) {
  const base = CH - 14, wall = (x, y, w, h, light) => {
    g.fillStyle = light ? C.stone : C.stoneD; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(20,16,12,0.6)'; g.lineWidth = 2.5; g.strokeRect(x, y, w, h);
    g.strokeStyle = 'rgba(60,55,48,0.45)'; g.lineWidth = 1.5;
    for (let yy = y + 14, r = 0; yy < y + h; yy += 14, r++) {
      g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke();
      for (let xx = x + (r % 2) * 12; xx < x + w; xx += 24) { g.beginPath(); g.moveTo(xx, yy - 14); g.lineTo(xx, yy); g.stroke(); }
    }
  };
  const merlons = (x, y, w) => { g.fillStyle = C.stone; for (let xx = x; xx < x + w - 6; xx += 18) { g.fillRect(xx, y - 14, 12, 14); g.strokeStyle = 'rgba(20,16,12,0.6)'; g.lineWidth = 2; g.strokeRect(xx, y - 14, 12, 14); } };
  // donjon (derrière)
  wall(110, 40, 110, base - 150, true); merlons(110, 40, 110);
  g.fillStyle = '#1c1a18'; rr(g, 156, 70, 18, 34, 9); g.fill();
  // drapeau du donjon
  line(g, C.woodD, 4, 165, 26, 165, -2); fillPath(g, col, [167, 0, 205, 8, 167, 18]);
  // courtine
  wall(40, base - 120, 250, 120, true); merlons(40, base - 120, 250);
  g.fillStyle = C.stoneD; g.fillRect(40, base - 22, 250, 22);
  // tours latérales
  for (const x of [14, 256]) {
    wall(x, base - 168, 60, 168, x < 100); merlons(x, base - 168, 60);
    g.fillStyle = '#1c1a18'; rr(g, x + 24, base - 140, 12, 26, 6); g.fill();
    g.fillStyle = colD; g.beginPath(); g.moveTo(x - 4, base - 182); g.lineTo(x + 30, base - 236); g.lineTo(x + 64, base - 182); g.closePath(); g.fill(); outline(g);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(x + 4, base - 184); g.lineTo(x + 30, base - 228); g.lineTo(x + 24, base - 184); g.closePath(); g.fill();
  }
  // porte et herse
  g.beginPath(); g.moveTo(140, base); g.lineTo(140, base - 52); g.arc(165, base - 52, 25, Math.PI, 0); g.lineTo(190, base); g.closePath();
  g.fillStyle = '#2a1c10'; g.fill(); g.strokeStyle = 'rgba(20,16,12,0.7)'; g.lineWidth = 3; g.stroke();
  g.strokeStyle = '#4b4238'; g.lineWidth = 3;
  for (let x = 146; x <= 184; x += 9) { g.beginPath(); g.moveTo(x, base - 70); g.lineTo(x, base); g.stroke(); }
  for (let y = base - 60; y < base; y += 12) { g.beginPath(); g.moveTo(141, y); g.lineTo(189, y); g.stroke(); }
  // bannières
  for (const x of [80, 236]) {
    g.fillStyle = col; g.beginPath(); g.moveTo(x, base - 100); g.lineTo(x + 26, base - 100); g.lineTo(x + 26, base - 52); g.lineTo(x + 13, base - 62); g.lineTo(x, base - 52); g.closePath(); g.fill(); outline(g);
    g.fillStyle = C.gold; circle(g, C.gold, x + 13, base - 82, 5);
  }
}


// ---------- Royaumes combattants (campagne de Qin) ----------
// Inspirés des guerriers de terre cuite du Premier Empereur : armure de lamelles laquées cousues de cordons de couleur,
// chignon noué sur le côté, ji (hallebarde-poignard), arbalète à gâchette de bronze, char à deux chevaux.
const LAQ = '#34302c', LAQD = '#221f1c';
function cnHair(g) {
  g.fillStyle = '#1e1a18'; g.beginPath(); g.arc(64, 42, 11.5, Math.PI * 1.02, Math.PI * 1.98); g.closePath(); g.fill();
  g.beginPath(); g.arc(57, 33, 5, 0, Math.PI * 2); g.fill(); outline(g);
  g.fillStyle = '#b8402a'; g.fillRect(55, 36, 6, 2);
}
function cnCap(g, col) {   // bonnet d'officier ou de cavalier
  g.fillStyle = col || '#2a2622'; g.beginPath(); g.moveTo(53, 40); g.quadraticCurveTo(56, 26, 70, 28); g.lineTo(74, 40); g.closePath(); g.fill(); outline(g);
  line(g, '#1a1612', 1.5, 66, 40, 64, 54);
}
function lamellar(g, col, x0 = 47, y0 = 58, w = 34, h = 28) {
  rr(g, x0, y0, w, h + 6, 8); g.fillStyle = LAQ; g.fill(); outline(g);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
    const x = x0 + 2 + c * (w - 4) / 6, y = y0 + 3 + r * h / 4;
    g.fillStyle = (r + c) % 2 ? '#4a4540' : '#3e3a35'; g.fillRect(x, y, (w - 4) / 6 - 1, h / 4 - 1.5);
    g.fillStyle = col; g.fillRect(x + (w - 4) / 12 - 1, y + h / 8 - 1, 2, 2);
  }
  g.fillStyle = col; g.fillRect(x0, y0 + h + 2, w, 3);
}
function cnBody(g, col, colD) {
  legs(g, '#4a463f');
  g.fillStyle = colD; rr(g, 46, 74, 36, 18, 6); g.fill(); outline(g);     // jupe de tunique, couleur du camp
  lamellar(g, col);
  head(g); cnHair(g);
}
function ji(g, x0, y0, x1, y1) {
  line(g, C.woodD, 5, x0, y0, x1, y1); line(g, '#8a5a2a', 3, x0, y0, x1, y1);
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, px = -uy, py = ux;
  fillPath(g, C.steel, [x1, y1, x1 + ux * 12, y1 + uy * 12, x1 + px * 3, y1 + py * 3]);                       // pointe
  const bx = x1 - ux * 6, by = y1 - uy * 6;                                                                    // lame ge, de côté
  fillPath(g, C.steel, [bx, by, bx - px * 16 + ux * 2, by - py * 16 + uy * 2, bx - px * 15 - ux * 4, by - py * 15 - uy * 4, bx - ux * 6, by - uy * 6]);
  g.strokeStyle = 'rgba(20,16,12,0.55)'; g.lineWidth = 1; g.stroke();
}
function cnCrossbow(g, x, y) {
  rr(g, x - 6, y - 3, 40, 6, 2); g.fillStyle = '#7a4a22'; g.fill(); outline(g);                              // fût
  g.strokeStyle = '#2a1a10'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 32, y - 20); g.quadraticCurveTo(x + 40, y, x + 32, y + 20); g.stroke();
  line(g, '#efe9dc', 1.2, x + 32, y - 20, x + 22, y); line(g, '#efe9dc', 1.2, x + 32, y + 20, x + 22, y);
  rr(g, x + 4, y + 2, 6, 8, 1); g.fillStyle = '#b8903a'; g.fill();                                            // gâchette de bronze
}
const DRAW_CN = {
  fantassin(g, col, colD) { cnBody(g, col, colD); ji(g, 80, 108, 96, 12); arm(g, LAQ, 74, 62, 86, 66); },
  piquier(g, col, colD) { cnBody(g, col, colD); line(g, C.woodD, 5, 78, 110, 98, 2); line(g, '#8a5a2a', 3, 78, 110, 98, 2); fillPath(g, C.steel, [98, 2, 93, 16, 102, 15]); arm(g, LAQ, 72, 62, 86, 64); },
  bouclier(g, col, colD) {
    legs(g, '#4a463f'); lamellar(g, col, 45, 56, 38, 32); head(g);
    g.fillStyle = '#3a3530'; g.beginPath(); g.arc(64, 44, 13, Math.PI * 0.95, Math.PI * 2.05); g.lineTo(76, 54); g.lineTo(52, 54); g.closePath(); g.fill(); outline(g);  // capuche de lamelles
    line(g, C.woodD, 4, 70, 100, 84, 22); fillPath(g, C.steel, [84, 22, 81, 32, 88, 31]);
    rr(g, 64, 46, 34, 62, 4); g.fillStyle = '#5a2a1c'; g.fill(); g.strokeStyle = '#1a1210'; g.lineWidth = 3; g.stroke();   // bouclier laqué
    g.fillStyle = col; rr(g, 68, 50, 26, 54, 3); g.fill();
    // masque taotie stylisé : cornes en volutes, yeux en amande, motif de nuages (comme sur les bronzes)
    g.strokeStyle = '#e8d8a8'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(81, 60); g.lineTo(81, 96); g.stroke();
    for (const sd of [-1, 1]) {
      g.beginPath(); g.moveTo(81 + sd * 2, 58); g.quadraticCurveTo(81 + sd * 12, 52, 81 + sd * 10, 62); g.stroke();
      g.fillStyle = '#e8d8a8'; g.beginPath(); g.ellipse(81 + sd * 7, 68, 4.5, 2.4, sd * 0.25, 0, Math.PI * 2); g.fill();
      circle(g, '#1a1210', 81 + sd * 7, 68, 1.5);
      g.beginPath(); g.arc(81 + sd * 7, 82, 4, 0, Math.PI * 1.5 * sd, sd < 0); g.stroke();
    }
    g.fillStyle = '#e8d8a8'; g.fillRect(70, 92, 22, 2);
  },
  archer(g, col, colD) {
    legs(g, '#4a463f'); g.fillStyle = colD; rr(g, 46, 56, 36, 36, 8); g.fill(); outline(g); g.fillStyle = col; g.fillRect(47, 78, 34, 4);
    head(g); cnHair(g);
    g.strokeStyle = C.woodD; g.lineWidth = 5; g.beginPath(); g.arc(70, 64, 32, -1.05, 1.05); g.stroke();
    g.strokeStyle = '#a0602a'; g.lineWidth = 3; g.beginPath(); g.arc(70, 64, 32, -1.05, 1.05); g.stroke();
    line(g, '#efe9dc', 1.5, 86, 36, 86, 92); arm(g, colD, 72, 62, 96, 64);
  },
  arbaletrier(g, col, colD) {
    // l'arbalétrier à genou de l'armée de terre cuite
    rr(g, 52, 96, 12, 14, 3); g.fillStyle = '#4a463f'; g.fill(); outline(g);
    rr(g, 62, 88, 26, 10, 4); g.fillStyle = '#4a463f'; g.fill(); outline(g);
    rr(g, 76, 94, 10, 16, 3); g.fillStyle = '#4a463f'; g.fill(); outline(g);
    g.save(); g.translate(0, 14); g.fillStyle = colD; rr(g, 46, 70, 36, 14, 6); g.fill(); lamellar(g, col, 47, 50, 34, 24);
    g.restore();
    g.save(); g.translate(0, 12); head(g); cnHair(g); g.restore();
    cnCrossbow(g, 70, 74); arm(g, LAQ, 70, 74, 80, 76);
  },
  cavalier(g, col, colD) {
    horse(g, C.horse, C.horseD);
    rr(g, 44, 58, 30, 14, 5); g.fillStyle = col; g.fill(); outline(g);
    rr(g, 56, 52, 9, 22, 3); g.fillStyle = '#4a463f'; g.fill(); outline(g);
    lamellar(g, col, 48, 26, 28, 22);
    circle(g, C.skin, 63, 17, 10); g.beginPath(); g.arc(63, 17, 10, 0, Math.PI * 2); outline(g); circle(g, C.dark, 68, 16, 1.5);
    g.save(); g.translate(-1, -26); cnCap(g, '#3a2e26'); g.restore();
    g.strokeStyle = C.woodD; g.lineWidth = 4; g.beginPath(); g.arc(80, 34, 20, -1.1, 1.1); g.stroke();   // arc du cavalier
    line(g, '#efe9dc', 1.2, 89, 16, 89, 52);
  },
  chevalier(g, col, colD) {
    // Char de guerre : deux chevaux attelés, caisse sur un grand essieu, un cocher et un hallebardier.
    for (const [dx, dy, a] of [[40, 8, 0.62], [32, 14, 0.66]]) { g.save(); g.translate(dx, dy); g.scale(a, a); horse(g, dx > 35 ? C.horseD : C.horse, C.horseD); g.restore(); }
    line(g, '#5a3a1a', 4, 30, 76, 74, 70);                                                                    // timon
    rr(g, 6, 60, 36, 24, 3); g.fillStyle = '#6a3a1e'; g.fill(); outline(g);                                  // caisse
    g.fillStyle = col; g.fillRect(8, 64, 32, 6);
    for (const [x, sc] of [[16, 0.55], [32, 0.55]]) {                                                         // équipage
      g.save(); g.translate(x - 64 * sc, 62 - 92 * sc); g.scale(sc, sc); lamellar(g, col); head(g); x < 20 ? cnCap(g, '#2a2622') : cnHair(g); g.restore();
    }
    ji(g, 30, 64, 44, 4);
    g.save(); g.translate(22, 96);                                                                             // roue à rayons
    g.strokeStyle = '#3a2412'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 20, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 1.6; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 19, Math.sin(a) * 19); g.stroke(); }
    circle(g, '#b8903a', 0, 0, 4); g.restore();
    line(g, '#3a2a1a', 2, 10, 60, 10, 30); fillPath(g, col, [10, 30, 30, 34, 10, 42]);                       // fanion
  },
  catapulte(g, col, colD) {
    // Trébuchet à traction : une poutre sur un portique, des cordes tirées par l'équipe.
    rr(g, 30, 100, 70, 8, 2); g.fillStyle = C.woodD; g.fill(); outline(g);
    fillPath(g, C.wood, [50, 102, 62, 50, 68, 50, 58, 102]); fillPath(g, C.woodD, [80, 102, 66, 50, 72, 50, 88, 102]);
    circle(g, '#3a2a1a', 66, 50, 4);
    line(g, C.woodD, 7, 30, 74, 110, 24); line(g, C.wood, 4, 30, 74, 110, 24);
    g.fillStyle = C.leather; g.beginPath(); g.ellipse(112, 22, 8, 5, -0.6, 0, Math.PI * 2); g.fill(); outline(g); circle(g, C.stoneD, 112, 18, 5);
    for (let i = 0; i < 4; i++) line(g, '#c8b080', 1.4, 32, 74, 22 + i * 7, 108);                            // cordes
    for (let i = 0; i < 3; i++) { g.save(); g.translate(8 + i * 10 - 64 * 0.32, 112 - 112 * 0.32); g.scale(0.32, 0.32); cnBody(g, col, colD); g.restore(); }
  },
  tour(g, col, colD) {
    // Tour de guet de bois, toit aux coins relevés (boîte de 128 × 160, pieds à y = 150).
    for (const x of [34, 92]) { line(g, '#4a2e16', 7, x, 150, x + (x < 60 ? 4 : -4), 52); line(g, '#7a4e26', 4, x, 150, x + (x < 60 ? 4 : -4), 52); }
    for (const y of [80, 110, 140]) line(g, '#5a3a1a', 3, 36, y, 90, y + 4);
    line(g, '#5a3a1a', 3, 36, 84, 90, 140); line(g, '#5a3a1a', 3, 90, 84, 36, 140);
    rr(g, 24, 42, 80, 10, 2); g.fillStyle = '#6a4220'; g.fill(); outline(g);
    g.fillStyle = '#7a5030'; g.fillRect(26, 30, 76, 14); g.strokeStyle = 'rgba(20,16,12,0.6)'; g.lineWidth = 2; g.strokeRect(26, 30, 76, 14);
    g.fillStyle = col; g.fillRect(26, 40, 76, 3);
    g.fillStyle = '#2a2622'; g.beginPath(); g.moveTo(14, 12); g.quadraticCurveTo(30, 18, 40, 4); g.lineTo(88, 4); g.quadraticCurveTo(98, 18, 114, 12); g.lineTo(100, 20); g.lineTo(28, 20); g.closePath(); g.fill(); outline(g);
    line(g, '#3a2a1a', 2, 64, 4, 64, -10);
  },
};
let SKIN = '';
export function setSpriteSkin(k) { SKIN = k === 'qin' ? 'qin' : ''; }
export const spriteSkin = () => SKIN;

// Crée (ou retrouve) l'image d'une troupe pour une couleur donnée.
const cache = new Map();
export function sprite(type, color) {
  const key = type + color + SKIN;
  const DR = SKIN === 'qin' ? { ...DRAW, ...DRAW_CN } : DRAW;
  let c = cache.get(key);
  if (c) return c;
  const w = type === 'chateau' ? CW : SPR, h = type === 'tour' ? TOWER_H : type === 'chateau' ? CH : SPR;
  const mk = () => { const k = document.createElement('canvas'); k.width = w; k.height = h; return k; };
  const base = mk();
  if (type === 'tour') {
    // La tour, et un archer posté au sommet, derrière les créneaux (il tombe avec elle).
    const bg = base.getContext('2d');
    const arch = document.createElement('canvas'); arch.width = arch.height = SPR;
    (SKIN === 'qin' ? DR.arbaletrier : DR.archer)(arch.getContext('2d'), color, shade(color, -0.3));
    bg.save(); bg.translate(0, TOWER_H - 160); DR.tour(bg, color, shade(color, -0.3)); bg.restore();
    const k = 0.62, top = TOWER_H - 160 + 44;               // pieds de l'archer sur le chemin de ronde
    bg.drawImage(arch, 64 - SPR * k / 2 + 2, top - FEET * k, SPR * k, SPR * k);
    // créneaux redessinés devant ses jambes
    bg.save(); bg.translate(0, TOWER_H - 160);
    if (SKIN === 'qin') { bg.fillStyle = '#7a5030'; bg.fillRect(26, 34, 76, 12); bg.fillStyle = color; bg.fillRect(26, 40, 76, 3); bg.fillStyle = '#6a4220'; bg.fillRect(24, 42, 80, 8); }
    else {
    bg.fillStyle = C.stone; for (let x = 26; x < 100; x += 16) { bg.fillRect(x, 34, 11, 12); bg.strokeStyle = 'rgba(20,16,12,0.6)'; bg.lineWidth = 2; bg.strokeRect(x, 34, 11, 12); }
    bg.fillStyle = C.stoneD; bg.fillRect(24, 42, 80, 8); }
    bg.restore();
  } else if (type === 'chateau') {
    const bg = base.getContext('2d');
    drawCastle(bg, color, shade(color, -0.3));
    // trois archers sur la courtine, derrière les créneaux
    const arch = document.createElement('canvas'); arch.width = arch.height = SPR;
    DRAW.archer(arch.getContext('2d'), color, shade(color, -0.3));
    const k = 0.62, top = CH - 14 - 120;
    for (const x of [92, 165, 238]) bg.drawImage(arch, x - SPR * k / 2, top - FEET * k + 4, SPR * k, SPR * k);
    bg.fillStyle = C.stone;
    for (let xx = 40; xx < 284; xx += 18) { bg.fillRect(xx, top - 8, 12, 8); }
  } else DR[type](base.getContext('2d'), color, shade(color, -0.3));
  // Finition : contour sombre autour de la silhouette (lisible sur l'herbe), modelé de lumière (haut-gauche)
  // et reflet sur le bord éclairé.
  const sil = mk(), sg = sil.getContext('2d');
  sg.drawImage(base, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = '#1b130c'; sg.fillRect(0, 0, w, h);
  c = mk();
  const g = c.getContext('2d');
  for (let a = 0; a < 8; a++) g.drawImage(sil, Math.round(Math.cos(a * Math.PI / 4) * 3), Math.round(Math.sin(a * Math.PI / 4) * 3));
  g.drawImage(base, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  const lg = g.createLinearGradient(20, 0, w - 10, h);
  lg.addColorStop(0, 'rgba(255,250,225,0.22)'); lg.addColorStop(0.45, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(10,10,40,0.28)');
  g.fillStyle = lg; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.2; g.drawImage(sil, 3, 3);            // ombre propre sur le côté droit-bas (sur la figurine seulement)
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  cache.set(key, c);
  return c;
}
const TOWER_H = 196;
export const spriteFeet = type => (type === 'tour' ? TOWER_H - 10 : type === 'chateau' ? CH - 14 : FEET);

// ---------- Portraits des personnages de la campagne : bustes peints, façon tableau (360 × 440) ----------
// Tout est dessiné par le programme (dégradés, ombres douces, mèches, reflets) : aucune image n'est téléchargée.
// look : { skin, hair, style: short|long|tail|tonsure, beard, head: helmet|greathelm|crown|circlet|hood|veil|scar|none, cloth, trim }

export const PW = 360, PH = 440;
const portraitCache = new Map();
export function portrait(key, look) {
  if (portraitCache.has(key)) return portraitCache.get(key);
  const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
  const g = cv.getContext('2d');
  paintBackground(g, look, key);
  if (!look) drawScroll(g); else { paintBust(g, look, key); brushTexture(g, PW, PH, key); painterly(cv, 2, 0.45); }
  paintFrame(g);
  portraitCache.set(key, cv);
  return cv;
}

// Le même personnage sans fond ni cadre, pour les cinématiques (posé sur un décor).
const bustCache = new Map();
export function bust(key, look) {
  if (bustCache.has(key)) return bustCache.get(key);
  // peint deux fois plus grand : il occupe presque toute la hauteur de l'écran
  const cv = document.createElement('canvas'); cv.width = PW * 2; cv.height = PH * 2;
  const g = cv.getContext('2d'); g.scale(2, 2);
  paintBust(g, look, key);
  brushTexture(g, PW, PH, key);
  painterly(cv, 3, 0.5);
  bustCache.set(key, cv);
  return cv;
}

// Petit générateur pseudo-aléatoire, fixe pour un personnage (le même portrait à chaque fois).
function rng(key) {
  let s = 7; for (const ch of key) s = Math.imul(s ^ ch.charCodeAt(0), 2654435761) >>> 0;
  return () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296;
}
// Couleur « #rrggbb » ou « rgb(r,g,b) » (ce que renvoie shade) en trois nombres.
const rgbOf = c => {
  if (c[0] === '#') { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  return c.slice(c.indexOf('(') + 1, c.indexOf(')')).split(',').map(Number);
};
const rgba = (hex, a) => { const [r, gg, b] = rgbOf(hex); return `rgba(${r},${gg},${b},${a})`; };
// Tache floue (ombre ou lumière douce) : la forme est dessinée hors champ, seule son ombre floue tombe sur le tableau.
function soft(g, color, blur, draw) {
  g.save();
  const k = g.getTransform().a;            // l'ombre ignore l'échelle du dessin : on la corrige
  g.shadowColor = color; g.shadowBlur = blur * k; g.shadowOffsetX = 2000 * k;
  g.translate(-2000, 0); g.fillStyle = '#000'; g.beginPath(); draw(); g.fill();
  g.restore();
}
const ell = (g, x, y, rx, ry, a = 0) => g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2);

function paintBackground(g, look, key) {
  const R = rng(key + 'bg');
  const base = look ? shade(look.cloth, -0.62) : '#3a2c1a';
  const bg = g.createLinearGradient(0, 0, PW, PH);
  bg.addColorStop(0, shade(base, 0.25)); bg.addColorStop(1, shade(base, -0.45));
  g.fillStyle = bg; g.fillRect(0, 0, PW, PH);
  // touches de peinture floues, comme un fond d'atelier
  for (let i = 0; i < 9; i++) soft(g, rgba(i % 3 ? '#d8b98a' : look ? look.trim : '#8a6a3a', 0.09 + R() * 0.07), 40 + R() * 40, () => ell(g, R() * PW, R() * PH, 30 + R() * 60, 30 + R() * 60));
  soft(g, 'rgba(255,225,170,0.22)', 70, () => ell(g, 110, 140, 90, 110));     // halo derrière la tête
}

function paintFrame(g) {
  // Vignettage, grain de toile, puis cadre doré
  const v = g.createRadialGradient(PW / 2, PH * 0.42, PH * 0.25, PW / 2, PH / 2, PH * 0.72);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,5,0,0.6)');
  g.fillStyle = v; g.fillRect(0, 0, PW, PH);
  const R = rng('toile');
  for (let i = 0; i < 2200; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,240,210,0.035)' : 'rgba(0,0,0,0.05)'; g.fillRect(R() * PW, R() * PH, 1.5, 1.5); }
  const f = 14;
  const fr = g.createLinearGradient(0, 0, PW, PH);
  fr.addColorStop(0, '#f3d47a'); fr.addColorStop(0.35, '#a8792a'); fr.addColorStop(0.6, '#e6c060'); fr.addColorStop(1, '#7a531a');
  g.strokeStyle = fr; g.lineWidth = f; g.strokeRect(f / 2, f / 2, PW - f, PH - f);
  g.strokeStyle = 'rgba(40,24,6,0.7)'; g.lineWidth = 2; g.strokeRect(f, f, PW - 2 * f, PH - 2 * f); g.strokeRect(1, 1, PW - 2, PH - 2);
  g.strokeStyle = 'rgba(255,240,190,0.5)'; g.lineWidth = 1; g.strokeRect(4, 4, PW - 8, PH - 8);
}

function drawScroll(g) {
  // Parchemin du chroniqueur, plume et encrier
  g.save(); g.translate(PW / 2, PH / 2); g.rotate(-0.08);
  const pg = g.createLinearGradient(-110, -140, 110, 140);
  pg.addColorStop(0, '#f6ead0'); pg.addColorStop(1, '#d9c495');
  g.fillStyle = pg; g.beginPath(); g.moveTo(-100, -130); g.quadraticCurveTo(0, -145, 100, -130); g.lineTo(100, 130); g.quadraticCurveTo(0, 145, -100, 130); g.closePath(); g.fill();
  soft(g, 'rgba(120,80,30,0.35)', 30, () => { g.rect(-100, -130, 200, 260); });
  for (const y of [-138, 134]) {
    const rg = g.createLinearGradient(0, y - 12, 0, y + 12); rg.addColorStop(0, '#e6d3a8'); rg.addColorStop(0.5, '#fff6e0'); rg.addColorStop(1, '#a8915e');
    g.fillStyle = rg; g.beginPath(); g.ellipse(0, y, 112, 13, 0, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = 'rgba(70,50,25,0.75)'; g.lineWidth = 2.2; g.lineCap = 'round';
  const R = rng('scroll');
  for (let i = 0; i < 11; i++) { const y = -100 + i * 20, w = i === 10 ? 80 : 150 - R() * 20; g.beginPath(); g.moveTo(-75, y); for (let x = -75; x < -75 + w; x += 6) g.lineTo(x, y + Math.sin(x * 0.7 + i) * 1.4); g.stroke(); }
  g.restore();
  g.save(); g.translate(250, 120); g.rotate(0.6);
  const qg = g.createLinearGradient(-10, -90, 10, 60); qg.addColorStop(0, '#ffffff'); qg.addColorStop(1, '#bfb7a6');
  g.fillStyle = qg; g.beginPath(); g.moveTo(0, 70); g.quadraticCurveTo(-26, -20, -4, -90); g.quadraticCurveTo(22, -20, 0, 70); g.fill();
  g.strokeStyle = 'rgba(60,50,40,0.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 70); g.lineTo(-4, -80); g.stroke();
  g.restore();
}

// ---------- Le peintre de portraits ----------
// Le visage est construit comme un peintre le ferait : une forme de base, puis des couches d'ombre et de lumière
// très floues (lumière venant d'en haut à gauche), les traits par-dessus, puis les cheveux mèche par mèche.
// À la fin, painterly() fond le tout en touches de peinture (filtre de Kuwahara) et ajoute un léger trait d'encre.

const P2 = Math.PI * 2;
const mix = (a, b, t) => { const A = rgbOf(a), B = rgbOf(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
const lerp = (a, b, t) => a + (b - a) * t;

function paintBust(g, L, key) {
  const R = rng(key);
  const cx = 180;
  const [hr, hg, hb] = rgbOf(L.hair);
  const old = Math.abs(hr - hg) < 16 && Math.abs(hg - hb) < 16 && hr > 90;
  const woman = !L.beard && (L.style === 'long' || L.style === 'tail');
  const mood = L.mood || (woman ? 'smile' : 'calm');
  const helm = L.head === 'helmet', great = L.head === 'greathelm', hood = L.head === 'hood';
  const F = woman
    ? { top: 116, chinY: 290, cheek: 56, jaw: 35, chinW: 13, eyeY: 192, eyeDx: 26, eyeW: 14.5, eyeH: 5.2, noseY: 236, noseW: 10, mouthY: 260, mouthW: 18, neck: 25 }
    : { top: 112, chinY: 300, cheek: 63, jaw: 47, chinW: 20, eyeY: 190, eyeDx: 27, eyeW: 13.5, eyeH: 4.6, noseY: 241, noseW: 12.5, mouthY: 266, mouthW: 21, neck: 36 };
  const skin = L.skin, skinL = mix(skin, '#fff4ea', 0.35), skinD = mix(skin, '#7a3a2a', 0.32), skinDD = mix(skin, '#3a1a18', 0.55);
  const iris = L.eyes || ['#4d7aa8', '#5e7a4a', '#6b4a2a', '#6e8796', '#4a3320'][Math.floor(R() * 5)];
  const kind = helm || great ? 'armor' : L.style === 'tonsure' ? 'monk' : hood ? 'hood' : woman ? 'gown' : L.head === 'crown' ? 'royal' : 'tunic';
  const ctx = { kind, g, L, R, cx, fx: cx - (L.turn ?? 6), F, woman, old, mood, skin, skinL, skinD, skinDD, iris };

  const face = () => {
    const { top, chinY, cheek, jaw, chinW, eyeY } = F;
    g.moveTo(cx, top - 8);
    g.bezierCurveTo(cx + cheek * 0.72, top - 8, cx + cheek + 3, top + 26, cx + cheek + 1, eyeY - 6);
    g.bezierCurveTo(cx + cheek, eyeY + 34, cx + jaw + 8, chinY - 52, cx + jaw - 2, chinY - 30);
    g.bezierCurveTo(cx + jaw - 12, chinY - 12, cx + chinW + 4, chinY, cx, chinY);
    g.bezierCurveTo(cx - chinW - 4, chinY, cx - jaw + 12, chinY - 12, cx - jaw + 2, chinY - 30);
    g.bezierCurveTo(cx - jaw - 8, chinY - 52, cx - cheek, eyeY + 34, cx - cheek - 1, eyeY - 6);
    g.bezierCurveTo(cx - cheek - 3, top + 26, cx - cheek * 0.72, top - 8, cx, top - 8);
    g.closePath();
  };
  ctx.face = face;

  // 1. Ce qui est derrière : cheveux longs, voile, capuche
  if (L.style === 'long' && !hood) hairBack(ctx);
  if (L.head === 'veil') veilBack(ctx);
  if (hood) hoodBack(ctx);
  if (L.style === 'tonsure') tonsureSkull(ctx);
  if (L.style === 'tail' && !hood && !helm) tail(ctx, false);

  // 2. Cou et épaules, puis les vêtements
  neck(ctx);
  body(ctx);

  if (great) { greatHelm(ctx); finishLight(g); return; }
  if (helm) coifBack(ctx);

  // 3. Le visage
  ears(ctx);
  g.save();
  g.shadowColor = rgba(skinDD, 0.5); g.shadowBlur = 10; g.shadowOffsetX = 3;       // le visage se détache doucement du cou
  const fg = g.createRadialGradient(cx - 30, F.eyeY - 24, 8, cx - 6, F.eyeY + 6, 112);
  fg.addColorStop(0, skinL); fg.addColorStop(0.35, skin); fg.addColorStop(0.7, mix(skin, skinD, 0.55)); fg.addColorStop(1, skinDD);
  g.fillStyle = fg; g.beginPath(); face(); g.fill();
  g.restore();
  g.save(); g.beginPath(); face(); g.clip();
  modelFace(ctx);
  g.restore();
  for (const s of [-1, 1]) eye(ctx, s);
  for (const s of [-1, 1]) brow(ctx, s);
  nose(ctx);
  mouth(ctx);
  if (old) wrinkles(ctx);
  if (L.head === 'scar') scar(ctx);
  if (!woman && !L.beard) stubble(ctx);
  if (L.beard) beard(ctx);

  // 4. Cheveux et coiffes
  if (helm) { coifFront(ctx); helmet(ctx); }
  else if (hood) hoodFront(ctx);
  else hairFront(ctx);
  if (L.style === 'long' && !hood && !helm) hairLocks(ctx);
  if (L.head === 'crown') crown(ctx);
  if (L.head === 'circlet') circlet(ctx);
  if (L.head === 'veil') veilFront(ctx);
  if (woman && !hood && !helm) earrings(ctx);
  finishLight(g);
}

function finishLight(g) {
  // Lumière d'ensemble : chaude à gauche, plus fraîche dans l'ombre à droite (seulement sur le personnage)
  g.save(); g.globalCompositeOperation = 'source-atop';
  const lt = g.createLinearGradient(0, 0, PW, PH * 0.4);
  lt.addColorStop(0, 'rgba(255,214,160,0.12)'); lt.addColorStop(0.5, 'rgba(0,0,0,0)'); lt.addColorStop(1, 'rgba(30,30,70,0.2)');
  g.fillStyle = lt; g.fillRect(0, 0, PW, PH);
  g.restore();
}

// ---------- Visage ----------
function modelFace({ g, cx, F, woman, old, mood, skinL, skinD, skinDD }) {
  const { eyeY, cheek, chinY, top, jaw } = F;
  soft(g, rgba(skinDD, 0.8), 30, () => ell(g, cx + cheek + 2, eyeY + 20, 26, 100));           // côté droit dans l'ombre
  soft(g, rgba(skinD, 0.4), 26, () => ell(g, cx + cheek * 0.62, eyeY + 34, 14, 70));          // passage lumière / ombre
  soft(g, rgba(skinD, 0.35), 24, () => ell(g, cx, top - 4, cheek, 14));                        // ombre des cheveux sur le front
  soft(g, rgba(skinD, 0.25), 30, () => ell(g, cx - cheek - 10, eyeY + 20, 12, 90));           // bord gauche
  soft(g, rgba(skinD, 0.6), 14, () => { ell(g, cx - F.eyeDx + 1, eyeY - 5, 18, 11); ell(g, cx + F.eyeDx + 1, eyeY - 4, 19, 12); });   // orbites
  soft(g, rgba(skinDD, 0.3), 8, () => { ell(g, cx - F.eyeDx - 4, eyeY - 9, 12, 4); ell(g, cx + F.eyeDx + 4, eyeY - 8, 13, 5); });
  soft(g, rgba(skinD, 0.3), 12, () => ell(g, cx + 2, eyeY - 2, 7, 12));                        // racine du nez
  soft(g, rgba(skinD, woman ? 0.2 : 0.34), 20, () => { ell(g, cx - cheek + 14, eyeY + 50, 10, 22); ell(g, cx + cheek - 12, eyeY + 48, 12, 26); });   // sous les pommettes
  soft(g, rgba(skinDD, 0.3), 18, () => ell(g, cx + 6, chinY + 4, jaw + 4, 14));               // dessous de la mâchoire
  soft(g, woman ? 'rgba(232,110,110,0.30)' : 'rgba(205,100,90,0.16)', 22, () => { ell(g, cx - 34, eyeY + 38, 17, 11); ell(g, cx + 36, eyeY + 38, 15, 10); });
  if (mood === 'smile') soft(g, rgba(skinL, 0.35), 14, () => { ell(g, cx - 34, eyeY + 30, 12, 7); });
  soft(g, rgba(skinL, 0.62), 22, () => ell(g, cx - 16, top + 26, 30, 15));                    // front
  soft(g, rgba(skinL, 0.5), 12, () => ell(g, cx - 38, eyeY + 22, 12, 7, -0.3));               // pommette éclairée
  soft(g, rgba(skinL, 0.45), 10, () => ell(g, cx - 4, chinY - 14, 11, 6));                    // menton
  soft(g, rgba(skinL, 0.3), 10, () => ell(g, cx + F.eyeDx + 14, eyeY + 18, 6, 4));             // petit reflet côté ombre
  if (old) soft(g, rgba(skinD, 0.25), 12, () => { ell(g, cx - F.eyeDx, eyeY + 12, 13, 5); ell(g, cx + F.eyeDx, eyeY + 12, 13, 5); });   // cernes
}

function ears({ g, cx, F, skin, skinD, skinDD, woman, L }) {
  if (woman && L.style === 'long') return;
  for (const s of [-1, 1]) {
    const ex = cx + s * (F.cheek + 3), ey = F.eyeY + 12;
    const eg = g.createRadialGradient(ex - 2, ey - 6, 2, ex, ey, 18);
    eg.addColorStop(0, s < 0 ? skin : skinD); eg.addColorStop(1, skinDD);
    g.fillStyle = eg; g.beginPath(); g.moveTo(ex - s * 4, ey - 20);
    g.bezierCurveTo(ex + s * 12, ey - 24, ex + s * 12, ey + 6, ex + s * 4, ey + 20); g.quadraticCurveTo(ex - s * 2, ey + 22, ex - s * 4, ey + 14); g.closePath(); g.fill();
    soft(g, 'rgba(200,80,70,0.25)', 5, () => ell(g, ex + s * 3, ey - 2, 3, 9));
    g.strokeStyle = rgba(skinDD, 0.5); g.lineWidth = 1.4; g.beginPath(); g.moveTo(ex, ey - 16); g.bezierCurveTo(ex + s * 8, ey - 14, ex + s * 7, ey + 4, ex + s * 2, ey + 10); g.stroke();
  }
}

function eye({ g, fx: cx, F, woman, iris, skinL, skinD, skinDD, mood, old }, s) {
  const far = s < 0 ? 0.93 : 1, ex = cx + s * F.eyeDx * (s < 0 ? 0.95 : 1), ey = F.eyeY, w = F.eyeW * far, h = F.eyeH;
  const ix = ex - s * w, iy = ey + 1.2, ox = ex + s * w, oy = ey - (woman ? 1.8 : 0.6);
  const lidDrop = mood === 'stern' ? 1.6 : old ? 1 : 0;
  const upper = () => { g.moveTo(ix, iy); g.bezierCurveTo(ex - s * w * 0.45, ey - h * 2.05 + lidDrop, ex + s * w * 0.5, ey - h * 1.95 + lidDrop, ox, oy); };
  const lower = () => { g.bezierCurveTo(ex + s * w * 0.4, ey + h * 1.2, ex - s * w * 0.55, ey + h * 1.25, ix, iy); };
  // globe de l'œil
  g.save(); g.beginPath(); upper(); lower(); g.closePath();
  const wg = g.createRadialGradient(ex - s * 2, ey, 1, ex, ey, w * 1.1);
  wg.addColorStop(0, '#f2ebe4'); wg.addColorStop(0.7, '#e2d4cc'); wg.addColorStop(1, '#c49a90');
  g.fillStyle = wg; g.fill(); g.clip();
  const ir = woman ? 7.6 : 7, icx = ex + s * 0.4 - 0.6, icy = ey + 0.9;
  const ig = g.createRadialGradient(icx, icy + 1.5, 0.5, icx, icy, ir);
  ig.addColorStop(0, mix(iris, '#ffffff', 0.25)); ig.addColorStop(0.55, iris); ig.addColorStop(0.85, mix(iris, '#000000', 0.35)); ig.addColorStop(1, mix(iris, '#000000', 0.7));
  g.fillStyle = ig; g.beginPath(); g.arc(icx, icy, ir, 0, P2); g.fill();
  g.strokeStyle = rgba(mix(iris, '#ffffff', 0.5), 0.35); g.lineWidth = 0.7;          // stries de l'iris
  for (let a = 0; a < 18; a++) { const t = a / 18 * P2; g.beginPath(); g.moveTo(icx + Math.cos(t) * 2.8, icy + Math.sin(t) * 2.8); g.lineTo(icx + Math.cos(t) * ir * 0.8, icy + Math.sin(t) * ir * 0.8); g.stroke(); }
  g.fillStyle = '#0e0806'; g.beginPath(); g.arc(icx, icy, 2.7, 0, P2); g.fill();
  const lg = g.createLinearGradient(0, ey - h * 1.8, 0, ey + 1);                       // ombre de la paupière sur l'œil
  lg.addColorStop(0, 'rgba(50,25,18,0.75)'); lg.addColorStop(1, 'rgba(50,25,18,0)');
  g.fillStyle = lg; g.fillRect(ex - w - 2, ey - h * 2.2, w * 2 + 4, h * 2.3);
  g.restore();
  // reflets
  g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.arc(icx - 2.4, icy - 2.2, 1.7, 0, P2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(icx + 2.2, icy + 2.4, 0.9, 0, P2); g.fill();
  // paupière supérieure : un trait qui s'épaissit vers l'extérieur
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(32,16,10,0.95)'; g.lineWidth = woman ? 2.8 : 2.2; g.beginPath(); upper(); g.stroke();
  if (woman) {
    g.fillStyle = 'rgba(30,14,10,0.92)'; g.beginPath();
    g.moveTo(ex, ey - h * 1.9); g.bezierCurveTo(ex + s * w * 0.6, ey - h * 1.8, ox + s * 1, oy - 1, ox + s * 5, oy - 4.5);
    g.bezierCurveTo(ox, oy + 0.6, ex + s * w * 0.45, ey - h * 1.3, ex, ey - h * 1.6); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(30,14,10,0.8)'; g.lineWidth = 1;                              // cils
    for (let k = 0; k < 7; k++) {
      const t = 0.35 + k * 0.1, px = lerp(ix, ox, t), py = ey - h * 1.75 * Math.sin(Math.PI * Math.min(1, t * 1.02)) + (t > 0.9 ? 1 : 0);
      g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + s * 1.5, py - 3, px + s * (2.5 + k * 0.4), py - 4.5 - k * 0.2); g.stroke();
    }
  }
  g.strokeStyle = rgba(skinDD, 0.45); g.lineWidth = 1.3;                                // pli de la paupière
  g.beginPath(); g.moveTo(ix + s * 2, iy - h * 1.3); g.bezierCurveTo(ex - s * w * 0.4, ey - h * 3.3 + lidDrop, ex + s * w * 0.5, ey - h * 3.1 + lidDrop, ox - s * 0.5, oy - h * 1.2); g.stroke();
  soft(g, rgba(skinL, woman ? 0.4 : 0.25), 5, () => ell(g, ex - s * 1, ey - h * 2.9, w * 0.6, 2));
  g.strokeStyle = rgba(skinD, 0.5); g.lineWidth = 1;                                   // paupière inférieure
  g.beginPath(); g.moveTo(ix + s * 3, iy + 1); g.bezierCurveTo(ex - s * w * 0.5, ey + h * 1.5, ex + s * w * 0.4, ey + h * 1.45, ox - s * 1, oy + 1.5); g.stroke();
  g.strokeStyle = rgba(skinL, 0.45); g.beginPath(); g.moveTo(ix + s * 5, iy + 3.4); g.quadraticCurveTo(ex, ey + h * 1.9, ox - s * 3, oy + 3.4); g.stroke();
  soft(g, 'rgba(190,90,80,0.35)', 3, () => ell(g, ix + s * 1.5, iy, 2, 1.6));          // coin de l'œil
}

function brow({ g, fx: cx, F, woman, mood, L, old, R }, s) {
  const col = mix(L.hair, '#1a0f0a', old ? 0.15 : 0.35);
  const x0 = cx + s * (F.eyeDx - F.eyeW + 1), x1 = cx + s * (F.eyeDx + F.eyeW + 4);
  const by = F.eyeY - (woman ? 18 : 15);
  const yIn = by + (mood === 'stern' ? 5 : 1.5), yPk = by - (woman ? 5 : 2.5) + (mood === 'stern' ? 1 : 0), yOut = by + (woman ? 2 : 3);
  const tIn = woman ? 3.4 : 5.2, tOut = woman ? 1 : 2;
  const px = lerp(x0, x1, 0.62);
  const shape = () => {
    g.moveTo(x0, yIn + tIn * 0.5); g.quadraticCurveTo(x0 + s * 2, yIn - tIn * 0.6, lerp(x0, px, 0.5), lerp(yIn, yPk, 0.6) - tIn * 0.55);
    g.quadraticCurveTo(px, yPk - tIn * 0.35, x1, yOut - tOut * 0.2);
    g.quadraticCurveTo(px, yPk + tIn * 0.45, lerp(x0, px, 0.5), lerp(yIn, yPk, 0.6) + tIn * 0.55);
    g.quadraticCurveTo(x0, yIn + tIn, x0, yIn + tIn * 0.5); g.closePath();
  };
  soft(g, rgba(col, 0.55), 4, shape);
  g.fillStyle = rgba(col, 0.6); g.beginPath(); shape(); g.fill();
  g.strokeStyle = rgba(col, 0.7); g.lineWidth = woman ? 0.8 : 1.1; g.lineCap = 'round';
  for (let i = 0; i < (woman ? 18 : 30); i++) {
    const t = R(), bx = lerp(x0, x1, t), byy = (t < 0.62 ? lerp(yIn, yPk, t / 0.62) : lerp(yPk, yOut, (t - 0.62) / 0.38)) + (R() - 0.5) * (t < 0.5 ? tIn : tOut) * 0.8;
    g.beginPath(); g.moveTo(bx, byy + 1.5); g.lineTo(bx + s * (3 + R() * 2), byy - 1.2 + t * 1.5); g.stroke();
  }
}

function nose({ g, fx: cx, F, skinL, skinD, skinDD, woman }) {
  const { eyeY, noseY, noseW } = F;
  soft(g, rgba(skinDD, 0.65), 8, () => { g.moveTo(cx + 5, eyeY + 2); g.bezierCurveTo(cx + 8, eyeY + 24, cx + noseW - 2, noseY - 16, cx + noseW + 1, noseY - 2); g.lineTo(cx + noseW - 4, noseY - 2); g.bezierCurveTo(cx + 5, noseY - 18, cx + 3, eyeY + 20, cx + 1, eyeY + 2); });
  soft(g, rgba(skinL, 0.6), 6, () => { g.moveTo(cx - 4, eyeY + 6); g.lineTo(cx - 1, eyeY + 6); g.lineTo(cx - 1, noseY - 12); g.lineTo(cx - 5, noseY - 12); });
  soft(g, rgba(skinL, 0.7), 5, () => ell(g, cx - 2, noseY - 6, woman ? 5 : 6, 4.5));
  soft(g, rgba(skinD, 0.45), 5, () => { ell(g, cx - noseW + 2, noseY - 1, 4, 5); ell(g, cx + noseW - 1, noseY - 1, 5, 6); });
  soft(g, 'rgba(70,28,22,0.75)', 2.5, () => { ell(g, cx - noseW * 0.42, noseY + 2.5, 3.6, 1.7, 0.35); ell(g, cx + noseW * 0.45, noseY + 2.5, 3.4, 1.6, -0.35); });
  soft(g, rgba(skinDD, 0.6), 6, () => ell(g, cx + 4, noseY + 7, noseW, 3.4));
  soft(g, 'rgba(210,110,100,0.18)', 6, () => ell(g, cx, noseY - 3, 7, 5));
}

function mouth({ g, fx: cx, F, woman, mood, skin, skinL, skinD, skinDD, L }) {
  const my = F.mouthY, mw = F.mouthW, up = mood === 'smile' ? 2.4 : mood === 'stern' ? -1.6 : 0.4;
  const lip = woman ? mix(skin, '#b8303f', 0.72) : mix(skin, '#9a4a44', 0.32);
  const lipD = mix(lip, '#3a1010', 0.3), lipL = mix(lip, '#ffe0d8', 0.3);
  // philtrum
  soft(g, rgba(skinD, 0.3), 4, () => { g.moveTo(cx - 4, F.noseY + 6); g.lineTo(cx - 5, my - 6); g.lineTo(cx - 3, my - 6); g.lineTo(cx - 2, F.noseY + 6); });
  soft(g, rgba(skinL, 0.35), 4, () => ell(g, cx - 1, my - 10, 2.5, 5));
  const lo = woman ? 9.5 : 6.5, upH = woman ? 5.8 : 4;
  // lèvre inférieure
  const lgd = g.createLinearGradient(0, my, 0, my + lo); lgd.addColorStop(0, lipD); lgd.addColorStop(0.5, lip); lgd.addColorStop(1, mix(lip, skin, 0.4));
  g.fillStyle = lgd; g.beginPath(); g.moveTo(cx - mw, my - up); g.bezierCurveTo(cx - mw * 0.6, my + lo * 0.95, cx + mw * 0.6, my + lo * 0.95, cx + mw, my - up);
  g.quadraticCurveTo(cx, my + 1.5, cx - mw, my - up); g.fill();
  soft(g, rgba(lipL, woman ? 0.6 : 0.3), 3, () => ell(g, cx - 3, my + lo * 0.45, mw * 0.32, 1.8));
  // lèvre supérieure (arc de Cupidon)
  const ugd = g.createLinearGradient(0, my - upH, 0, my); ugd.addColorStop(0, mix(lip, skin, 0.25)); ugd.addColorStop(1, lipD);
  g.fillStyle = ugd; g.beginPath(); g.moveTo(cx - mw, my - up);
  g.bezierCurveTo(cx - mw * 0.6, my - upH * 0.5, cx - 8, my - upH * 1.15, cx - 4.5, my - upH);
  g.quadraticCurveTo(cx, my - upH * 0.7, cx + 4.5, my - upH);
  g.bezierCurveTo(cx + 8, my - upH * 1.15, cx + mw * 0.6, my - upH * 0.5, cx + mw, my - up);
  g.quadraticCurveTo(cx + mw * 0.5, my + 0.5, cx, my + 1); g.quadraticCurveTo(cx - mw * 0.5, my + 0.5, cx - mw, my - up); g.fill();
  if (woman) soft(g, rgba(lipL, 0.35), 2, () => { ell(g, cx - 7, my - upH * 0.75, 3, 0.9, -0.3); ell(g, cx + 7, my - upH * 0.75, 3, 0.9, 0.3); });
  // ligne de la bouche et commissures
  g.strokeStyle = 'rgba(70,22,18,0.75)'; g.lineWidth = 1.4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx - mw + 1, my - up + 0.4); g.quadraticCurveTo(cx - mw * 0.5, my + 0.8, cx, my + 0.8); g.quadraticCurveTo(cx + mw * 0.5, my + 0.8, cx + mw - 1, my - up + 0.4); g.stroke();
  soft(g, rgba(skinDD, 0.45), 3, () => { ell(g, cx - mw - 1, my - up, 2.4, 2); ell(g, cx + mw + 1, my - up, 2.4, 2); });
  if (mood === 'smile') soft(g, rgba(skinD, 0.35), 4, () => { ell(g, cx - mw - 4, my - up - 3, 1.6, 5, 0.4); ell(g, cx + mw + 4, my - up - 3, 1.6, 5, -0.4); });
  soft(g, rgba(skinDD, 0.4), 6, () => ell(g, cx + 1, my + lo + 4, mw * 0.5, 3));     // ombre sous la lèvre
  void L;
}

function wrinkles({ g, fx: cx, F, skinDD, skinL }) {
  const { eyeY, mouthY, mouthW, noseY, noseW, top } = F;
  g.lineCap = 'round';
  const line = (a, w, f) => { g.strokeStyle = rgba(skinDD, a); g.lineWidth = w; g.beginPath(); f(); g.stroke(); };
  for (let i = 0; i < 3; i++) line(0.18, 1.3, () => { g.moveTo(cx - 30 + i * 3, top + 22 + i * 9); g.quadraticCurveTo(cx, top + 18 + i * 9, cx + 28 - i * 3, top + 22 + i * 9); });
  for (const s of [-1, 1]) {
    line(0.3, 1.6, () => { g.moveTo(cx + s * (noseW + 3), noseY - 4); g.bezierCurveTo(cx + s * (noseW + 12), noseY + 6, cx + s * (mouthW + 6), mouthY - 6, cx + s * (mouthW + 5), mouthY + 10); });
    soft(g, rgba(skinL, 0.3), 3, () => ell(g, cx + s * (noseW + 9), noseY + 8, 2, 8, s * 0.4));
    for (let k = 0; k < 3; k++) line(0.22, 1.1, () => { g.moveTo(cx + s * (F.eyeDx + F.eyeW + 2), eyeY + k * 4 - 2); g.lineTo(cx + s * (F.eyeDx + F.eyeW + 10), eyeY - 4 + k * 6); });
    line(0.2, 1.1, () => { g.moveTo(cx + s * (F.eyeDx - 8), eyeY + 10); g.quadraticCurveTo(cx + s * F.eyeDx, eyeY + 15, cx + s * (F.eyeDx + 10), eyeY + 10); });
  }
  line(0.22, 1.4, () => { g.moveTo(cx - 3, eyeY - 18); g.lineTo(cx - 2, eyeY - 8); g.moveTo(cx + 4, eyeY - 18); g.lineTo(cx + 3, eyeY - 8); });
}

function scar({ g, fx: cx, F }) {
  const x0 = cx + F.eyeDx - 6, y0 = F.eyeY - 34, x1 = cx + F.eyeDx + 14, y1 = F.eyeY + 44;
  g.lineCap = 'round';
  soft(g, 'rgba(150,60,55,0.5)', 4, () => { g.moveTo(x0 - 2, y0); g.quadraticCurveTo(x0 + 14, F.eyeY, x1 - 2, y1); g.lineTo(x1 + 2, y1); g.quadraticCurveTo(x0 + 18, F.eyeY, x0 + 2, y0); });
  g.strokeStyle = 'rgba(235,190,175,0.7)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + 16, F.eyeY, x1, y1); g.stroke();
  g.strokeStyle = 'rgba(130,50,45,0.6)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x0 + 1.5, y0); g.quadraticCurveTo(x0 + 17.5, F.eyeY, x1 + 1.5, y1); g.stroke();
}

function stubble({ g, cx, F, R, L }) {
  if (L.style === 'tonsure') return;
  const col = mix(L.hair, '#2a2a3a', 0.4);
  soft(g, rgba(col, 0.14), 10, () => { g.moveTo(cx - F.jaw - 6, F.eyeY + 40); g.quadraticCurveTo(cx - F.jaw, F.chinY - 6, cx, F.chinY + 2); g.quadraticCurveTo(cx + F.jaw, F.chinY - 6, cx + F.jaw + 6, F.eyeY + 40); g.lineTo(cx + F.mouthW, F.mouthY + 8); g.lineTo(cx - F.mouthW, F.mouthY + 8); });
  soft(g, rgba(col, 0.12), 6, () => ell(g, cx, F.mouthY - 9, F.mouthW, 4));
  g.fillStyle = rgba(col, 0.25);
  for (let i = 0; i < 260; i++) { const a = R() * Math.PI, rr = 0.6 + R() * 0.4, x = cx + Math.cos(a) * F.jaw * rr, y = F.mouthY + 4 + Math.sin(a) * (F.chinY - F.mouthY) * rr; g.fillRect(x, y, 0.9, 0.9); }
}

// ---------- Barbe ----------
function beard(ctx) {
  const { g, cx, F, L, R, old } = ctx;
  const full = !!L.beardLong, len = full ? 48 : L.beard && old ? 18 : 22;
  const col = L.beard, colD = mix(col, '#0a0606', 0.45), colL = mix(col, '#fff8e8', 0.35);
  const by = F.chinY + len;
  const path = () => {
    g.moveTo(cx - F.cheek + 1, F.eyeY + 4);
    g.bezierCurveTo(cx - F.cheek + 2, F.eyeY + 50, cx - F.jaw - 6, F.chinY - 30, cx - F.jaw + 6, F.chinY - 2);
    g.bezierCurveTo(cx - 30, by - 4, cx - 12, by, cx, by + 2);
    g.bezierCurveTo(cx + 12, by, cx + 30, by - 4, cx + F.jaw - 6, F.chinY - 2);
    g.bezierCurveTo(cx + F.jaw + 6, F.chinY - 30, cx + F.cheek - 2, F.eyeY + 50, cx + F.cheek - 1, F.eyeY + 4);
    g.lineTo(cx + F.cheek - 6, F.eyeY + 4);
    g.bezierCurveTo(cx + F.cheek - 10, F.eyeY + 40, cx + 40, F.eyeY + 54, cx + F.mouthW + 8, F.mouthY - 4);
    g.bezierCurveTo(cx + F.mouthW + 4, F.mouthY + 12, cx + 10, F.mouthY + 14, cx, F.mouthY + 13);
    g.bezierCurveTo(cx - 10, F.mouthY + 14, cx - F.mouthW - 4, F.mouthY + 12, cx - F.mouthW - 8, F.mouthY - 4);
    g.bezierCurveTo(cx - 40, F.eyeY + 54, cx - F.cheek + 10, F.eyeY + 40, cx - F.cheek + 6, F.eyeY + 4);
    g.closePath();
  };
  g.save();
  g.shadowColor = rgba(col, 0.6); g.shadowBlur = 5;
  const bg = g.createLinearGradient(0, F.eyeY, 0, by); bg.addColorStop(0, mix(col, colD, 0.2)); bg.addColorStop(0.6, col); bg.addColorStop(1, colD);
  g.fillStyle = bg; g.beginPath(); path(); g.fill();
  g.restore();
  g.save(); g.beginPath(); path(); g.clip();
  soft(g, rgba(colD, 0.6), 20, () => ell(g, cx + F.jaw, F.chinY, 26, 60));
  soft(g, rgba(colL, 0.35), 16, () => ell(g, cx - 26, F.mouthY + 20, 14, 18));
  g.lineCap = 'round';
  for (let i = 0; i < 900; i++) {
    const x = cx + (R() - 0.5) * F.cheek * 2.1, y = F.eyeY + 10 + R() * (by - F.eyeY), l = 4 + R() * (full ? 14 : 7), dx = (x - cx) * 0.018 + (R() - 0.5) * 0.3;
    const t = R(); g.strokeStyle = t < 0.45 ? rgba(colL, 0.3) : t < 0.85 ? rgba(colD, 0.35) : rgba(col, 0.6); g.lineWidth = 0.6 + R() * 0.8;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + dx * l * 0.5, y + l * 0.6, x + dx * l * 1.2, y + l); g.stroke();
  }
  g.restore();
  // moustache
  const mm = () => {
    g.moveTo(cx, F.noseY + 7); g.bezierCurveTo(cx - 10, F.noseY + 4, cx - F.mouthW - 4, F.mouthY - 12, cx - F.mouthW - 7, F.mouthY + 2);
    g.quadraticCurveTo(cx - F.mouthW * 0.6, F.mouthY - 5, cx, F.mouthY - 4);
    g.quadraticCurveTo(cx + F.mouthW * 0.6, F.mouthY - 5, cx + F.mouthW + 7, F.mouthY + 2);
    g.bezierCurveTo(cx + F.mouthW + 4, F.mouthY - 12, cx + 10, F.noseY + 4, cx, F.noseY + 7); g.closePath();
  };
  g.save(); g.shadowColor = rgba(colD, 0.6); g.shadowBlur = 4; g.shadowOffsetY = 2;
  g.fillStyle = mix(col, colD, 0.4); g.beginPath(); mm(); g.fill(); g.restore();
  g.save(); g.beginPath(); mm(); g.clip();
  for (let i = 0; i < 260; i++) {
    const s = R() < 0.5 ? -1 : 1, t = R(), x = cx + s * t * 4, y = F.noseY + 7 + t * 2;
    g.strokeStyle = R() < 0.45 ? rgba(colL, 0.5) : rgba(colD, 0.5); g.lineWidth = 0.6 + R() * 0.6;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 10, y + 2, cx + s * (8 + R() * (F.mouthW - 2)), F.mouthY - 2 + R() * 5); g.stroke();
  }
  g.restore();
}

// ---------- Cheveux ----------
// Une masse (forme douce + dégradé), puis des centaines de mèches fines tracées le long de courbes guides,
// découpées dans la masse, avec une bande de reflet brillant.
function strands(g, R, n, guide, cols, wMin, wMax, clip, locks = true) {
  g.save(); if (clip) { g.beginPath(); clip(); g.clip(); }
  g.lineCap = 'round';
  if (locks) {
    // d'abord de larges mèches très transparentes (le volume des boucles), alternant ombre et lumière
    const D = cols[0].replace(/[\d.]+\)$/, '0.28)'), Lt = cols[2].replace(/[\d.]+\)$/, '0.22)');
    for (let i = 0; i < Math.max(8, n / 14); i++) {
      const u = R(), [a, b, c, d] = guide(u, R);
      g.strokeStyle = i % 2 ? D : Lt; g.lineWidth = 5 + R() * 8;
      g.beginPath(); g.moveTo(a[0], a[1]); g.bezierCurveTo(b[0], b[1], c[0], c[1], d[0], d[1]); g.stroke();
    }
  }
  for (let i = 0; i < n; i++) {
    const u = R(), [a, b, c, d] = guide(u, R), k = R();
    g.strokeStyle = cols[k < 0.4 ? 0 : k < 0.8 ? 1 : 2]; g.lineWidth = (wMin + R() * (wMax - wMin)) * 0.75;
    g.beginPath(); g.moveTo(a[0], a[1]); g.bezierCurveTo(b[0], b[1], c[0], c[1], d[0], d[1]); g.stroke();
  }
  g.restore();
}
function hairCols(L) {
  const h = L.hair, D = mix(h, '#0c0604', 0.5), Lt = mix(h, '#fff6dc', 0.42);
  return { h, D, Lt, cols: [rgba(D, 0.32), rgba(h, 0.4), rgba(Lt, 0.26)], sheen: [rgba(Lt, 0.3), rgba(mix(Lt, '#ffffff', 0.25), 0.22), rgba(h, 0.3)] };
}
function mass(g, path, h, D, Lt, x0, y0, y1, blur = 6) {
  g.save(); g.shadowColor = rgba(h, 0.7); g.shadowBlur = blur;
  const gd = g.createLinearGradient(x0 - 70, y0, x0 + 50, y1);
  gd.addColorStop(0, mix(h, Lt, 0.45)); gd.addColorStop(0.35, h); gd.addColorStop(0.75, mix(h, D, 0.6)); gd.addColorStop(1, D);
  g.fillStyle = gd; g.beginPath(); path(); g.fill(); g.restore();
}

function hairBack({ g, cx, R, L, F }) {
  const { h, D, Lt, cols } = hairCols(L);
  const wave = (y, s, ph) => Math.sin(y * 0.035 + ph) * 12 * Math.min(1, (y - 150) / 120);
  const path = () => {
    g.moveTo(cx - 60, 120);
    for (let y = 140; y <= 440; y += 10) g.lineTo(cx - 72 - (y - 140) * 0.22 + wave(y, -1, 0), y);
    for (let y = 440; y >= 140; y -= 10) g.lineTo(cx + 72 + (y - 140) * 0.22 + wave(y, 1, 1.4), y);
    g.lineTo(cx + 60, 120); g.quadraticCurveTo(cx, 70, cx - 60, 120); g.closePath();
  };
  mass(g, path, mix(h, D, 0.3), D, Lt, cx, 120, 440, 10);
  soft(g, rgba(D, 0.6), 30, () => ell(g, cx, 330, 80, 120));
  strands(g, R, 900, (u, r) => {
    const s = u < 0.5 ? -1 : 1, k = s < 0 ? u * 2 : (u - 0.5) * 2, x0 = cx + s * (40 + k * 30), ph = r() * 6;
    const y1 = 330 + r() * 110, x1 = cx + s * (60 + k * 70) + Math.sin(ph) * 10;
    return [[x0, 130 + k * 30], [x0 + s * 30, 200], [x1 - s * 20 + Math.sin(ph + 1) * 14, y1 - 90], [x1, y1]];
  }, cols, 0.8, 2.2, path);
}

function hairLocks({ g, cx, R, L, F }) {
  // deux mèches longues qui encadrent le visage et tombent devant les épaules
  const { h, D, Lt, cols, sheen } = hairCols(L);
  for (const s of [-1, 1]) {
    const ph = s < 0 ? 0 : 2;
    const outer = y => cx + s * (66 + (y - 150) * 0.2 + Math.sin(y * 0.045 + ph) * 11 * Math.min(1, (y - 150) / 100));
    const inner = y => cx + s * (50 + (y - 150) * 0.12 + Math.sin(y * 0.045 + ph + 0.5) * 10 * Math.max(0, Math.min(1, (y - 180) / 80)));
    const end = 400 + (s < 0 ? 10 : -4);
    const path = () => {
      g.moveTo(cx + s * 52, 128);
      g.quadraticCurveTo(cx + s * 68, 130, outer(150), 150);
      for (let y = 160; y <= end; y += 8) g.lineTo(outer(y), y);
      g.quadraticCurveTo(lerp(outer(end), inner(end), 0.5) + s * 6, end + 26, inner(end), end);
      for (let y = end; y >= 200; y -= 8) g.lineTo(s > 0 ? Math.max(cx + F.cheek * 0.9, inner(y)) : Math.min(cx - F.cheek * 0.9, inner(y)), y);
      g.bezierCurveTo(cx + s * (F.cheek - 2), 170, cx + s * 54, 146, cx + s * 52, 136); g.closePath();
    };
    g.save(); g.shadowColor = 'rgba(30,15,10,0.45)'; g.shadowBlur = 12; g.shadowOffsetX = s * 3; g.shadowOffsetY = 4;
    mass(g, path, h, D, Lt, cx + s * 70, 150, 420, 0);
    g.restore();
    soft(g, rgba(D, 0.45), 14, () => ell(g, cx + s * 70, 300, 14, 90));
    // mèches ondulées : chaque brin suit l'onde de la mèche, par petits morceaux
    g.save(); g.beginPath(); path(); g.clip(); g.lineCap = 'round';
    for (let i = 0; i < 520; i++) {
      const u = R(), k = R(), y0 = 150 + R() * 60, y1 = Math.min(end + 10, y0 + 120 + R() * 200);
      g.strokeStyle = i < 40 ? (i % 2 ? rgba(D, 0.3) : rgba(Lt, 0.24)) : cols[k < 0.4 ? 0 : k < 0.8 ? 1 : 2];
      g.lineWidth = i < 40 ? 5 + R() * 7 : 0.5 + R() * 1.1;
      g.beginPath();
      for (let y = y0; y <= y1; y += 6) { const x = lerp(inner(y), outer(y), u) + Math.sin(y * 0.09 + u * 4) * 1.5; if (y === y0) g.moveTo(x, y); else g.lineTo(x, y); }
      g.stroke();
    }
    g.restore();
    // reflets
    // reflets sur le haut de chaque vague
    g.save(); g.beginPath(); path(); g.clip();
    for (let y = 190; y < end; y += 70) soft(g, rgba(Lt, 0.5), 8, () => ell(g, lerp(inner(y), outer(y), 0.45), y, 8, 16, s * 0.3));
    g.restore();
    void sheen;
    soft(g, rgba(Lt, 0.25), 10, () => ell(g, outer(240) - s * 12, 240, 6, 26));
  }
}

function hairFront(ctx) {
  const { g, cx, R, L, F, woman, old } = ctx;
  const { h, D, Lt, cols, sheen } = hairCols(L);
  if (L.style === 'tonsure') return tonsure(ctx);
  const long = L.style === 'long', tailS = L.style === 'tail';
  const part = long ? cx - 2 : cx - 18;
  const hl = F.top;                                     // ligne des cheveux sur le front
  const recede = old ? 8 : 0;
  // forme : calotte + tempes ; pour les hommes, des pattes devant les oreilles
  const path = () => {
    const side = long || tailS ? F.eyeY - 10 : F.eyeY + (woman ? 0 : 16);
    g.moveTo(cx - F.cheek - 7, side);
    g.bezierCurveTo(cx - F.cheek - 14, 120, cx - 52, 74, cx, 72);
    g.bezierCurveTo(cx + 52, 74, cx + F.cheek + 14, 120, cx + F.cheek + 7, side);
    g.lineTo(cx + F.cheek - 2, side);
    g.bezierCurveTo(cx + F.cheek - 2, 160, cx + 50, hl + 8 + recede, cx + 30, hl + 2 + recede * 0.6);
    if (long) { g.quadraticCurveTo(cx + 10, hl - 6, part + 2, hl - 4); g.quadraticCurveTo(cx - 14, hl - 6, cx - 30, hl + 2); }
    else if (tailS) g.quadraticCurveTo(cx, hl - 8, cx - 30, hl + 2);
    else {   // mèche qui tombe sur le front
      g.quadraticCurveTo(cx + 14, hl + 4, cx + 6, hl + (old ? 2 : 14)); g.quadraticCurveTo(cx - 6, hl + (old ? -2 : 4), cx - 18, hl + (old ? 0 : 10));
      g.quadraticCurveTo(cx - 24, hl + 2, cx - 32, hl + 4 + recede * 0.6);
    }
    g.bezierCurveTo(cx - 50, hl + 8 + recede, cx - F.cheek + 2, 160, cx - F.cheek + 2, side);
    g.closePath();
  };
  mass(g, path, h, D, Lt, cx, 70, F.eyeY);
  soft(g, rgba(D, 0.5), 16, () => { ell(g, cx + F.cheek, F.eyeY - 20, 10, 40); ell(g, cx, hl + 6, 50, 6); });
  // mèches : de la raie vers les côtés et le front
  strands(g, R, long ? 700 : 600, (u, r) => {
    const s = u < 0.45 ? -1 : 1, k = s < 0 ? u / 0.45 : (u - 0.45) / 0.55;
    const x0 = part + (r() - 0.5) * 6, y0 = 78 + r() * 8;
    if (!long && !tailS && s > 0 && k < 0.45) {        // mèches de la frange
      const ex = cx - 10 + k * 70 + r() * 10;
      return [[x0, y0], [x0 + 30, 74], [ex + 10, hl - 18], [ex - 4, hl + 6 + r() * 10]];
    }
    const ex = cx + s * (F.cheek + 6 - k * 4), ey = lerp(hl + 10, F.eyeY + (long ? -6 : 10), k);
    return [[x0, y0], [x0 + s * 40, 76 + k * 8], [cx + s * (F.cheek + 14), lerp(100, 140, k)], [ex, ey]];
  }, cols, 0.7, 1.8, path);
  // reflet brillant sur le haut du crâne
  g.save(); g.beginPath(); path(); g.clip();
  g.beginPath(); ell(g, cx - 18, 102, 40, 11, -0.18); g.clip();
  strands(g, R, 220, (u, r) => {
    const s = u < 0.5 ? -1 : 1, x0 = part + (r() - 0.5) * 4;
    return [[x0, 80], [x0 + s * 30, 78], [cx + s * 60, 100 + r() * 20], [cx + s * 70, 140]];
  }, sheen, 0.6, 1.4);
  g.restore();
  soft(g, rgba(Lt, 0.16), 18, () => ell(g, cx - 20, 100, 32, 9, -0.2));
  // quelques cheveux qui s'échappent (bord moins net)
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const a = Math.PI * (1.05 + R() * 0.9), x = cx + Math.cos(a) * (F.cheek + 10), y = 128 + Math.sin(a) * 58;
    g.strokeStyle = rgba(R() < 0.5 ? Lt : h, 0.35); g.lineWidth = 0.6;
    g.beginPath(); g.moveTo(x, y + 6); g.quadraticCurveTo(x + (R() - 0.5) * 12, y - 6, x + (R() - 0.5) * 20, y - 2 - R() * 8); g.stroke();
  }
}

function tonsureSkull({ g, cx, F, skin }) {
  const sk = g.createRadialGradient(cx - 18, 92, 4, cx, 110, 70);
  sk.addColorStop(0, mix(skin, '#fff4ea', 0.4)); sk.addColorStop(0.6, skin); sk.addColorStop(1, mix(skin, '#7a3a2a', 0.3));
  g.fillStyle = sk; g.beginPath(); g.moveTo(cx - F.cheek, F.eyeY - 20); g.bezierCurveTo(cx - F.cheek - 6, 100, cx - 40, 76, cx, 76); g.bezierCurveTo(cx + 40, 76, cx + F.cheek + 6, 100, cx + F.cheek, F.eyeY - 20); g.closePath(); g.fill();
  soft(g, 'rgba(255,250,240,0.45)', 10, () => ell(g, cx - 18, 92, 16, 7, -0.3));
}
function tonsure({ g, cx, R, L, F }) {
  // couronne de cheveux courts autour du crâne rasé
  const { h, D, Lt, cols } = hairCols(L);
  for (const s of [-1, 1]) {
    const path = () => { g.moveTo(cx + s * (F.cheek - 4), F.eyeY + 4); g.bezierCurveTo(cx + s * (F.cheek + 14), F.eyeY - 4, cx + s * (F.cheek + 18), 112, cx + s * 22, 94);
      g.quadraticCurveTo(cx + s * 26, 108, cx + s * 34, 112); g.bezierCurveTo(cx + s * 50, 116, cx + s * (F.cheek - 6), 132, cx + s * (F.cheek - 8), 156); g.closePath(); };
    mass(g, path, h, D, Lt, cx, 100, F.eyeY, 5);
    strands(g, R, 220, (u, r) => [[cx + s * (30 + u * 14), 102 + u * 10], [cx + s * (60 + u * 4), 112], [cx + s * (F.cheek + 10), 140 + u * 20], [cx + s * (F.cheek + 2), F.eyeY - 10 + r() * 14]], cols, 0.6, 1.4, path);
  }
}

function tail(ctx, front) {
  // une longue tresse ou queue de cheval qui passe devant l'épaule droite
  const { g, cx, R, L } = ctx;
  const { h, D, Lt, cols, sheen } = hairCols(L);
  const pts = [[cx + 54, 150], [cx + 92, 210], [cx + 78, 300], [cx + 104, 400]];
  const path = () => {
    g.moveTo(pts[0][0] - 10, pts[0][1]);
    g.bezierCurveTo(pts[1][0] - 14, pts[1][1], pts[2][0] - 16, pts[2][1], pts[3][0] - 6, pts[3][1]);
    g.quadraticCurveTo(pts[3][0] + 4, pts[3][1] + 24, pts[3][0] + 12, pts[3][1]);
    g.bezierCurveTo(pts[2][0] + 16, pts[2][1], pts[1][0] + 16, pts[1][1], pts[0][0] + 12, pts[0][1] - 4); g.closePath();
  };
  g.save(); g.shadowColor = 'rgba(20,10,5,0.45)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
  mass(g, path, h, D, Lt, pts[1][0], 150, 420, 0); g.restore();
  strands(g, R, 360, (u, r) => { const o = (u - 0.5) * 22; return [[pts[0][0] + o * 0.5, pts[0][1]], [pts[1][0] + o, pts[1][1]], [pts[2][0] + o, pts[2][1]], [pts[3][0] + o * 0.6 + (r() - 0.5) * 6, pts[3][1] + r() * 18]]; }, cols, 0.7, 1.8, path);
  strands(g, R, 90, (u, r) => { const o = (u - 0.6) * 10; return [[pts[0][0] + o, pts[0][1] + 20], [pts[1][0] + o - 6, pts[1][1]], [pts[2][0] + o - 8, pts[2][1] - 30], [pts[2][0] + o - 4, pts[2][1] + 20]]; }, sheen, 0.6, 1.3, path);
  const bg = g.createLinearGradient(0, 168, 0, 180); bg.addColorStop(0, '#8a5a2a'); bg.addColorStop(1, '#3a2410');
  g.fillStyle = bg; g.beginPath(); g.ellipse(cx + 70, 176, 13, 5, 0.7, 0, P2); g.fill();
  void front;
}

// ---------- Corps et vêtements ----------
function neck({ kind, g, cx, F, skin, skinL, skinD, skinDD, woman }) {
  const n = F.neck, gown = kind === 'gown';
  const path = gown
    ? () => { g.moveTo(cx - n, F.eyeY + 40); g.bezierCurveTo(cx - n + 2, F.chinY + 10, cx - n - 2, 316, cx - n - 26, 330); g.bezierCurveTo(cx - 100, 338, cx - 126, 350, cx - 140, 380); g.lineTo(cx - 140, 440); g.lineTo(cx + 140, 440); g.lineTo(cx + 140, 380);
        g.bezierCurveTo(cx + 126, 350, cx + 100, 338, cx + n + 26, 330); g.bezierCurveTo(cx + n + 2, 316, cx + n - 2, F.chinY + 10, cx + n, F.eyeY + 40); g.closePath(); }
    : () => { g.moveTo(cx - n, F.eyeY + 40); g.bezierCurveTo(cx - n + 2, F.chinY + 10, cx - n - 4, 330, cx - n - 22, 352); g.lineTo(cx + n + 22, 352); g.bezierCurveTo(cx + n + 4, 330, cx + n - 2, F.chinY + 10, cx + n, F.eyeY + 40); g.closePath(); };
  const ng = g.createLinearGradient(cx - (gown ? 120 : n), 0, cx + (gown ? 120 : n), 0);
  ng.addColorStop(0, mix(skin, skinD, 0.2)); ng.addColorStop(0.4, mix(skin, skinL, 0.3)); ng.addColorStop(0.62, skin); ng.addColorStop(1, skinDD);
  g.fillStyle = ng; g.beginPath(); path(); g.fill();
  g.save(); g.beginPath(); path(); g.clip();
  soft(g, rgba(skinDD, 0.75), 16, () => ell(g, cx + 6, F.chinY + 8, F.jaw + 6, 20));              // ombre portée du menton
  if (!woman) soft(g, rgba(skinD, 0.35), 8, () => { g.moveTo(cx - n + 6, F.chinY - 20); g.lineTo(cx - 8, 340); g.lineTo(cx - 3, 340); g.lineTo(cx - n + 10, F.chinY - 20); });
  soft(g, rgba(skinL, 0.3), 10, () => ell(g, cx - n * 0.5, 320, 6, 20));
  if (gown) {
    soft(g, rgba(skinDD, 0.4), 18, () => ell(g, cx + 96, 390, 30, 60));
    for (const s of [-1, 1]) soft(g, rgba(skinL, 0.55), 5, () => { g.moveTo(cx + s * 12, 350); g.quadraticCurveTo(cx + s * 50, 340, cx + s * 86, 348); g.lineTo(cx + s * 86, 351); g.quadraticCurveTo(cx + s * 50, 344, cx + s * 12, 354); });   // clavicules
    for (const s of [-1, 1]) soft(g, rgba(skinD, 0.35), 5, () => { g.moveTo(cx + s * 14, 356); g.quadraticCurveTo(cx + s * 50, 348, cx + s * 84, 355); g.lineTo(cx + s * 84, 358); g.quadraticCurveTo(cx + s * 50, 352, cx + s * 14, 360); });
    soft(g, rgba(skinD, 0.4), 6, () => ell(g, cx, 349, 7, 4));
    soft(g, rgba(skinD, 0.3), 14, () => ell(g, cx, 412, 26, 10));
  }
  g.restore();
}

function body(ctx) {
  const { kind, g, cx, L, R, F, woman, skin, skinL, skinD, skinDD } = ctx;
  const cloth = L.cloth, trim = L.trim, clothD = mix(cloth, '#05050a', 0.55), clothL = mix(cloth, '#fffaf0', 0.3);
  const sh = woman ? 128 : 150;                                         // demi-largeur des épaules
  const shoulders = () => {
    g.moveTo(-20, 440); g.lineTo(-20, 420);
    g.bezierCurveTo(cx - sh - 20, 372, cx - sh + 10, 348, cx - F.neck - 30, 336);
    g.quadraticCurveTo(cx, 326, cx + F.neck + 30, 336);
    g.bezierCurveTo(cx + sh - 10, 348, cx + sh + 20, 372, PW + 20, 420); g.lineTo(PW + 20, 440); g.closePath();
  };
  const gown = () => {
    // robe à encolure carrée, manches sur les épaules
    g.moveTo(-20, 440); g.lineTo(-20, 420);
    g.bezierCurveTo(cx - sh - 20, 372, cx - sh + 6, 350, cx - 92, 344);
    g.quadraticCurveTo(cx - 96, 380, cx - 84, 404); g.quadraticCurveTo(cx, 412, cx + 84, 404); g.quadraticCurveTo(cx + 96, 380, cx + 92, 344);
    g.bezierCurveTo(cx + sh - 6, 350, cx + sh + 20, 372, PW + 20, 420); g.lineTo(PW + 20, 440); g.closePath();
  };
  const shape = kind === 'gown' ? gown : shoulders;
  g.save(); g.shadowColor = 'rgba(10,6,4,0.5)'; g.shadowBlur = 8; g.shadowOffsetY = 3;
  const cg = g.createLinearGradient(30, 330, 330, 440);
  cg.addColorStop(0, clothL); cg.addColorStop(0.45, cloth); cg.addColorStop(1, clothD);
  g.fillStyle = cg; g.beginPath(); shape(); g.fill(); g.restore();
  g.save(); g.beginPath(); shape(); g.clip();
  // plis et modelé du tissu
  soft(g, rgba(clothD, 0.6), 30, () => ell(g, cx + sh, 410, 60, 70));
  soft(g, rgba(clothL, 0.35), 24, () => ell(g, cx - sh + 30, 380, 40, 20, -0.3));
  for (let i = 0; i < 9; i++) {
    const x = 20 + i * 40 + R() * 20, top = 360 + R() * 30;
    soft(g, rgba(clothD, 0.45), 7, () => { g.moveTo(x, 440); g.quadraticCurveTo(x + 6, top + 30, x + 14 - (x - cx) * 0.05, top); g.lineTo(x + 18 - (x - cx) * 0.05, top + 2); g.quadraticCurveTo(x + 12, top + 34, x + 10, 440); });
    soft(g, rgba(clothL, 0.22), 6, () => { g.moveTo(x + 12, 440); g.quadraticCurveTo(x + 18, top + 34, x + 22 - (x - cx) * 0.05, top + 6); g.lineTo(x + 25 - (x - cx) * 0.05, top + 8); g.quadraticCurveTo(x + 22, top + 36, x + 20, 440); });
  }
  if (kind === 'armor') chainmail(g, 0, 330, PW, 440, 'rgba(200,206,216,0.32)', 'rgba(20,22,30,0.45)');
  g.restore();
  const gold = goldGrad(g, cx - 100, 330, cx + 100, 420);
  if (kind === 'gown') {
    // broderie d'or le long de l'encolure, collier et pendentif
    g.strokeStyle = gold; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - 92, 344); g.quadraticCurveTo(cx - 96, 380, cx - 84, 404); g.quadraticCurveTo(cx, 412, cx + 84, 404); g.quadraticCurveTo(cx + 96, 380, cx + 92, 344); g.stroke();
    g.strokeStyle = rgba(trim, 0.85); g.lineWidth = 1.5;
    for (let i = 0; i < 22; i++) { const t = i / 21, x = lerp(cx - 84, cx + 84, t), y = 404 + Math.sin(t * Math.PI) * 8 + 6; g.beginPath(); g.arc(x, y, 3, 0, P2); g.stroke(); }
    g.strokeStyle = gold; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx - 32, 330); g.quadraticCurveTo(cx, 372, cx + 32, 330); g.stroke();
    for (let i = 0; i < 13; i++) { const t = i / 12, x = lerp(cx - 30, cx + 30, t), y = 331 + Math.sin(t * Math.PI) * 20; g.fillStyle = '#fff8ec'; g.beginPath(); g.arc(x, y, 2.1, 0, P2); g.fill(); g.fillStyle = 'rgba(120,100,80,0.5)'; g.beginPath(); g.arc(x + 0.6, y + 0.8, 1.2, 0, P2); g.fill(); }
    gem(g, cx, 360, 6.5, L.gem || '#2a6ac4');
  }
  if (kind === 'royal' || (woman && L.head === 'crown')) {
    // manteau royal à col d'hermine
    for (const s of [-1, 1]) {
      const fur = () => { g.moveTo(cx + s * 30, 334); g.bezierCurveTo(cx + s * 70, 326, cx + s * sh, 340, cx + s * (sh + 26), 380); g.lineTo(cx + s * (sh + 28), 412); g.bezierCurveTo(cx + s * (sh - 10), 378, cx + s * 80, 372, cx + s * 58, 440); g.lineTo(cx + s * 34, 440); g.bezierCurveTo(cx + s * 50, 390, cx + s * 40, 350, cx + s * 30, 334); g.closePath(); };
      g.save(); g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 8;
      const fg = g.createLinearGradient(cx - 120, 330, cx + 120, 440); fg.addColorStop(0, '#fbf8f2'); fg.addColorStop(0.6, '#dcd6cc'); fg.addColorStop(1, '#9a958c');
      g.fillStyle = fg; g.beginPath(); fur(); g.fill(); g.restore();
      g.save(); g.beginPath(); fur(); g.clip();
      g.strokeStyle = 'rgba(150,140,130,0.35)'; g.lineWidth = 0.8;
      for (let i = 0; i < 260; i++) { const x = cx + s * (30 + R() * (sh)), y = 330 + R() * 110; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 4, y + 4); g.stroke(); }
      g.fillStyle = '#16120e'; for (let i = 0; i < 7; i++) { const x = cx + s * (48 + R() * (sh - 30)), y = 350 + R() * 70; g.beginPath(); g.moveTo(x, y - 4); g.quadraticCurveTo(x + 2, y + 2, x, y + 5); g.quadraticCurveTo(x - 2, y + 2, x, y - 4); g.fill(); }
      soft(g, 'rgba(60,50,60,0.3)', 12, () => ell(g, cx + s * 70, 420, 30, 30));
      g.restore();
    }
    g.strokeStyle = gold; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 60, 350); g.quadraticCurveTo(cx, 404, cx + 60, 350); g.stroke();
    for (let i = 0; i < 9; i++) { const t = i / 8; g.fillStyle = gold; g.beginPath(); g.arc(lerp(cx - 58, cx + 58, t), 351 + Math.sin(t * Math.PI) * 26, 3.4, 0, P2); g.fill(); }
    if (!woman) gem(g, cx, 380, 8, '#b8243a');
  }
  if (kind === 'tunic') {
    // tunique matelassée, cape agrafée sur l'épaule
    g.strokeStyle = rgba(trim, 0.9); g.lineWidth = 6; g.beginPath(); g.moveTo(cx - 44, 336); g.quadraticCurveTo(cx, 376, cx + 44, 336); g.stroke();
    g.strokeStyle = rgba(clothD, 0.4); g.lineWidth = 1.2;
    for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(cx + i * 24, 372 + Math.abs(i) * 2); g.lineTo(cx + i * 30, 440); g.stroke(); }
    const cape = mix(cloth, '#101018', 0.5);
    for (const s of [-1, 1]) {
      const cp = () => { g.moveTo(cx + s * 48, 334); g.bezierCurveTo(cx + s * 110, 332, cx + s * (sh + 14), 356, cx + s * (sh + 34), 400); g.lineTo(cx + s * (sh + 40), 440); g.lineTo(cx + s * (sh - 30), 440); g.bezierCurveTo(cx + s * (sh - 40), 400, cx + s * 100, 360, cx + s * 48, 334); g.closePath(); };
      g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 8; g.shadowOffsetX = -s * 2;
      const cg2 = g.createLinearGradient(cx + s * 40, 330, cx + s * (sh + 30), 440); cg2.addColorStop(0, mix(cape, '#ffffff', 0.12)); cg2.addColorStop(1, mix(cape, '#000000', 0.4));
      g.fillStyle = cg2; g.beginPath(); cp(); g.fill(); g.restore();
    }
    if (L.pauldron) pauldron(g, cx + 128, 374, 1, L);
    for (const s of [-1, 1]) brooch(g, cx + s * 56, 344, 9, trim);
  }
  if (kind === 'monk') {
    g.fillStyle = mix(cloth, '#000000', 0.35);
    g.beginPath(); g.moveTo(cx - 70, 340); g.quadraticCurveTo(cx, 300, cx + 70, 340); g.quadraticCurveTo(cx + 40, 380, cx, 390); g.quadraticCurveTo(cx - 40, 380, cx - 70, 340); g.fill();   // capuche rabattue
    g.strokeStyle = '#d8c79a'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 10, 380); g.quadraticCurveTo(cx - 14, 410, cx - 8, 440); g.stroke();
    g.fillStyle = '#6b4a24'; g.fillRect(cx - 14, 414, 12, 14);                           // croix de bois
    g.fillRect(cx - 19, 418, 22, 4);
  }
  if (kind === 'armor') {
    for (const s of [-1, 1]) pauldron(g, cx + s * (sh - 26), 378, s, L);
    // surcot aux couleurs du personnage
    const sc = () => { g.moveTo(cx - 70, 440); g.lineTo(cx - 64, 372); g.quadraticCurveTo(cx, 386, cx + 64, 372); g.lineTo(cx + 70, 440); g.closePath(); };
    const sg = g.createLinearGradient(cx - 70, 370, cx + 70, 440); sg.addColorStop(0, clothL); sg.addColorStop(0.5, cloth); sg.addColorStop(1, clothD);
    g.save(); g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 6; g.fillStyle = sg; g.beginPath(); sc(); g.fill(); g.restore();
    g.fillStyle = rgba(trim, 0.85); g.fillRect(cx - 6, 392, 12, 48); g.fillRect(cx - 22, 404, 44, 10);
  }
  if (kind === 'hood') {
    g.fillStyle = mix(cloth, '#000', 0.2);
    g.strokeStyle = '#5a3a1e'; g.lineWidth = 7; g.beginPath(); g.moveTo(cx - 120, 360); g.lineTo(cx + 90, 440); g.stroke();     // baudrier du carquois
    g.strokeStyle = 'rgba(255,220,170,0.2)'; g.lineWidth = 1.5; g.stroke();
  }
  void F; void skinDD;
}

function chainmail(g, x0, y0, x1, y1, light, dark) {
  g.lineWidth = 1.3;
  for (let y = y0; y < y1; y += 5) for (let x = x0 + ((y / 5) % 2) * 3.5; x < x1; x += 7) {
    g.strokeStyle = dark; g.beginPath(); g.arc(x + 0.6, y + 0.8, 2.9, 0.1, Math.PI - 0.1); g.stroke();
    g.strokeStyle = light; g.beginPath(); g.arc(x, y, 2.9, 0.2, Math.PI - 0.2); g.stroke();
  }
}
function goldGrad(g, x0, y0, x1, y1) {
  const gd = g.createLinearGradient(x0, y0, x1, y1);
  gd.addColorStop(0, '#fff2b8'); gd.addColorStop(0.3, '#d6a23a'); gd.addColorStop(0.55, '#8a5c14'); gd.addColorStop(0.75, '#f0cc6a'); gd.addColorStop(1, '#6a4410');
  return gd;
}
function gem(g, x, y, r, c) {
  g.fillStyle = goldGrad(g, x - r, y - r, x + r, y + r); g.beginPath(); g.arc(x, y, r + 2.5, 0, P2); g.fill();
  const gg = g.createRadialGradient(x - r * 0.35, y - r * 0.35, 0.5, x, y, r);
  gg.addColorStop(0, '#ffffff'); gg.addColorStop(0.25, mix(c, '#ffffff', 0.4)); gg.addColorStop(0.7, c); gg.addColorStop(1, mix(c, '#000000', 0.6));
  g.fillStyle = gg; g.beginPath(); g.arc(x, y, r, 0, P2); g.fill();
}
function brooch(g, x, y, r, trim) {
  g.fillStyle = goldGrad(g, x - r, y - r, x + r, y + r); g.beginPath(); g.arc(x, y, r, 0, P2); g.fill();
  g.strokeStyle = 'rgba(60,35,5,0.7)'; g.lineWidth = 1.2; g.stroke();
  g.fillStyle = rgba(trim, 0.6); g.beginPath(); g.arc(x, y, r * 0.45, 0, P2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 0.2, 0, P2); g.fill();
}
function steel(g, x0, y0, x1, y1, tint) {
  const m = g.createLinearGradient(x0, y0, x1, y1);
  m.addColorStop(0, '#f4f6f9'); m.addColorStop(0.2, '#b8c0ca'); m.addColorStop(0.5, '#5e6670'); m.addColorStop(0.72, '#aab3be'); m.addColorStop(1, '#2e343c');
  void tint; return m;
}
function pauldron(g, x, y, s, L) {
  for (let k = 2; k >= 0; k--) {
    const yy = y + k * 16, w = 66 - k * 6;
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 6; g.shadowOffsetY = 3;
    g.fillStyle = steel(g, x - w, yy - 40, x + w, yy + 30);
    g.beginPath(); g.ellipse(x, yy, w, 34, s * 0.32, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(x + s * 10, yy + 14, x - w * Math.cos(s * 0.32), yy + 6); g.closePath(); g.fill(); g.restore();
    g.strokeStyle = L.pauldron ? '#b08a3a' : 'rgba(20,22,28,0.55)'; g.lineWidth = L.pauldron ? 2.5 : 1.5; g.stroke();
  }
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x - s * 8, y - 6, 44, 22, s * 0.32, Math.PI * 1.15, Math.PI * 1.5); g.stroke();
}

// ---------- Coiffes ----------
function coifBack({ g, cx, F }) {
  // camail de mailles autour du visage et sur les épaules
  const path = () => { g.moveTo(cx - F.cheek - 22, 150); g.bezierCurveTo(cx - F.cheek - 28, 260, cx - 100, 330, cx - 120, 360); g.quadraticCurveTo(cx, 400, cx + 120, 360); g.bezierCurveTo(cx + 100, 330, cx + F.cheek + 28, 260, cx + F.cheek + 22, 150); g.closePath(); };
  g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 8; g.shadowOffsetY = 3;
  g.fillStyle = steel(g, cx - 100, 150, cx + 100, 380); g.beginPath(); path(); g.fill(); g.restore();
  g.save(); g.beginPath(); path(); g.clip();
  g.fillStyle = 'rgba(40,44,52,0.55)'; g.fillRect(0, 0, PW, PH);
  chainmail(g, cx - 140, 140, cx + 140, 400, 'rgba(220,226,236,0.55)', 'rgba(10,12,16,0.6)');
  soft(g, 'rgba(0,0,0,0.5)', 20, () => ell(g, cx + 80, 300, 30, 60));
  soft(g, 'rgba(255,255,255,0.25)', 20, () => ell(g, cx - 80, 250, 20, 40));
  g.restore();
}
function coifFront({ g, cx, F }) {
  // le bord du camail recouvre le haut du front et les joues
  const path = () => {
    g.moveTo(cx - F.cheek - 18, 140); g.lineTo(cx + F.cheek + 18, 140); g.lineTo(cx + F.cheek + 18, F.chinY - 10);
    g.bezierCurveTo(cx + F.cheek + 6, F.chinY + 20, cx + 40, F.chinY + 34, cx, F.chinY + 36);
    g.bezierCurveTo(cx - 40, F.chinY + 34, cx - F.cheek - 6, F.chinY + 20, cx - F.cheek - 18, F.chinY - 10); g.closePath();
    // ouverture du visage
    g.moveTo(cx - F.cheek + 4, 150); g.bezierCurveTo(cx - F.cheek + 2, 230, cx - 40, F.chinY + 2, cx, F.chinY + 6);
    g.bezierCurveTo(cx + 40, F.chinY + 2, cx + F.cheek - 2, 230, cx + F.cheek - 4, 150); g.closePath();
  };
  g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 8;
  g.fillStyle = '#5a616c'; g.beginPath(); path(); g.fill('evenodd'); g.restore();
  g.save(); g.beginPath(); path(); g.clip('evenodd');
  chainmail(g, cx - 120, 140, cx + 120, 360, 'rgba(225,230,240,0.6)', 'rgba(10,12,16,0.65)');
  soft(g, 'rgba(0,0,0,0.55)', 18, () => ell(g, cx + 70, 240, 20, 70));
  g.restore();
}
function helmet({ g, cx, F }) {
  const top = 66, rim = 158;
  const dome = () => { g.moveTo(cx - F.cheek - 16, rim + 8); g.bezierCurveTo(cx - F.cheek - 20, 100, cx - 46, top, cx, top - 2); g.bezierCurveTo(cx + 46, top, cx + F.cheek + 20, 100, cx + F.cheek + 16, rim + 8); g.quadraticCurveTo(cx, rim - 10, cx - F.cheek - 16, rim + 8); g.closePath(); };
  g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
  g.fillStyle = steel(g, cx - 80, top, cx + 80, rim); g.beginPath(); dome(); g.fill(); g.restore();
  g.save(); g.beginPath(); dome(); g.clip();
  soft(g, 'rgba(255,255,255,0.7)', 14, () => ell(g, cx - 34, 98, 10, 26, 0.5));
  soft(g, 'rgba(0,0,0,0.5)', 18, () => ell(g, cx + 66, 130, 20, 40));
  g.strokeStyle = 'rgba(30,32,40,0.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, top); g.lineTo(cx, rim); g.stroke();
  g.restore();
  // bandeau rivé et nasal
  const band = () => { g.moveTo(cx - F.cheek - 17, rim + 10); g.quadraticCurveTo(cx, rim - 12, cx + F.cheek + 17, rim + 10); g.lineTo(cx + F.cheek + 17, rim - 4); g.quadraticCurveTo(cx, rim - 26, cx - F.cheek - 17, rim - 4); g.closePath(); };
  g.fillStyle = steel(g, cx - 80, rim - 20, cx + 80, rim + 10); g.beginPath(); band(); g.fill();
  g.strokeStyle = 'rgba(20,22,28,0.6)'; g.lineWidth = 1.2; g.stroke();
  for (let i = -3; i <= 3; i++) { const x = cx + i * 22, y = rim - 6 - (3 - Math.abs(i)) * 2.6; g.fillStyle = '#2a2e36'; g.beginPath(); g.arc(x + 0.6, y + 0.6, 2.6, 0, P2); g.fill(); g.fillStyle = '#e6ebf2'; g.beginPath(); g.arc(x, y, 2.2, 0, P2); g.fill(); }
  g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 6; g.shadowOffsetX = 3;
  g.fillStyle = steel(g, cx - 8, 0, cx + 8, 0); g.beginPath(); g.moveTo(cx - 5, rim - 14); g.lineTo(cx + 5, rim - 14); g.lineTo(cx + 4.5, F.noseY - 4); g.quadraticCurveTo(cx, F.noseY + 2, cx - 4.5, F.noseY - 4); g.closePath(); g.fill(); g.restore();
}
function greatHelm({ g, cx, L }) {
  const sh = () => { g.moveTo(cx - 68, 300); g.lineTo(cx - 72, 128); g.bezierCurveTo(cx - 68, 78, cx - 32, 64, cx, 64); g.bezierCurveTo(cx + 32, 64, cx + 68, 78, cx + 72, 128); g.lineTo(cx + 68, 300); g.quadraticCurveTo(cx, 316, cx - 68, 300); g.closePath(); };
  g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
  g.fillStyle = steel(g, cx - 90, 70, cx + 90, 300); g.beginPath(); sh(); g.fill(); g.restore();
  g.save(); g.beginPath(); sh(); g.clip();
  soft(g, 'rgba(255,255,255,0.65)', 18, () => ell(g, cx - 44, 170, 9, 90));
  soft(g, 'rgba(0,0,0,0.55)', 24, () => ell(g, cx + 70, 200, 24, 120));
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(cx - 2, 60, 4, 260);
  g.restore();
  g.fillStyle = '#0a0b0e'; g.beginPath(); g.moveTo(cx - 60, 184); g.lineTo(cx - 4, 186); g.lineTo(cx - 4, 196); g.lineTo(cx - 58, 194); g.closePath(); g.moveTo(cx + 60, 184); g.lineTo(cx + 4, 186); g.lineTo(cx + 4, 196); g.lineTo(cx + 58, 194); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx - 60, 198); g.lineTo(cx - 4, 199); g.stroke();
  g.fillStyle = steel(g, cx - 10, 0, cx + 10, 0); g.fillRect(cx - 6, 110, 12, 196);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { g.fillStyle = '#0a0b0e'; g.beginPath(); g.arc(cx + s * (18 + i * 11), 224 + r * 13, 2.4, 0, P2); g.fill(); }
  g.fillStyle = rgba(L.trim, 0.9); g.fillRect(cx - 40, 238, 8, 44); g.fillRect(cx - 48, 250, 24, 7);
  // plumet
  const pg = g.createLinearGradient(cx, 10, cx + 90, 80); pg.addColorStop(0, '#e04848'); pg.addColorStop(1, '#5a0e0e');
  g.save(); g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 8;
  g.fillStyle = pg; g.beginPath(); g.moveTo(cx - 8, 68); g.bezierCurveTo(cx - 44, 14, cx + 30, -6, cx + 96, 30); g.bezierCurveTo(cx + 50, 22, cx + 16, 40, cx + 10, 68); g.closePath(); g.fill(); g.restore();
  g.strokeStyle = 'rgba(255,190,180,0.35)'; g.lineWidth = 1;
  for (let i = 0; i < 30; i++) { g.beginPath(); g.moveTo(cx, 66); g.quadraticCurveTo(cx + i * 1.5, 18 + i * 0.6, cx + 14 + i * 2.6, 16 + i * 0.9); g.stroke(); }
}
function crown({ g, cx, F, L }) {
  const base = F.top - 10, woman = L.style === 'long';
  const w = woman ? 50 : 66, hgt = woman ? 30 : 44;
  const gold = goldGrad(g, cx - w, base - hgt, cx + w, base + 10);
  const path = () => {
    g.moveTo(cx - w, base + 6);
    const n = woman ? 5 : 4;
    for (let i = 0; i <= n * 2; i++) {
      const t = i / (n * 2), x = lerp(cx - w, cx + w, t), up = i % 2 === 0;
      const yy = base - (up ? hgt : hgt * 0.45) - Math.sin(t * Math.PI) * (woman ? 6 : 4);
      if (up && woman) { g.quadraticCurveTo(x - w / n * 0.5, yy + hgt * 0.4, x, yy); } else g.lineTo(x, yy);
    }
    g.lineTo(cx + w, base + 6); g.quadraticCurveTo(cx, base - 8, cx - w, base + 6); g.closePath();
  };
  g.save(); g.shadowColor = 'rgba(30,15,0,0.55)'; g.shadowBlur = 8; g.shadowOffsetY = 3;
  g.fillStyle = gold; g.beginPath(); path(); g.fill(); g.restore();
  g.strokeStyle = 'rgba(70,40,5,0.75)'; g.lineWidth = 1.4; g.beginPath(); path(); g.stroke();
  const n = woman ? 5 : 4;
  for (let i = 0; i <= n * 2; i += 2) { const t = i / (n * 2), x = lerp(cx - w, cx + w, t), yy = base - hgt - Math.sin(t * Math.PI) * (woman ? 6 : 4); g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(x, yy - 2, woman ? 3.4 : 4.4, 0, P2); g.fill(); }
  g.fillStyle = goldGrad(g, cx - w, base - 6, cx + w, base + 8);
  g.beginPath(); g.moveTo(cx - w, base + 7); g.quadraticCurveTo(cx, base - 8, cx + w, base + 7); g.lineTo(cx + w, base - 3); g.quadraticCurveTo(cx, base - 18, cx - w, base - 3); g.closePath(); g.fill();
  for (const [dx, c] of [[-w * 0.6, '#b8243a'], [0, '#2a6ac4'], [w * 0.6, '#1f8a4a']]) gem(g, cx + dx, base - 6 - (dx ? 0 : 3) + Math.abs(dx) * 0.06, woman ? 3.8 : 5, c);
}
function circlet({ g, cx, F, L }) {
  const y = F.top + 6, w = F.cheek + 2;
  g.strokeStyle = goldGrad(g, cx - w, y - 10, cx + w, y + 10); g.lineWidth = 3.2;
  g.beginPath(); g.moveTo(cx - w, y + 18); g.quadraticCurveTo(cx, y - 14, cx + w, y + 18); g.stroke();
  g.strokeStyle = 'rgba(80,50,10,0.5)'; g.lineWidth = 1; g.stroke();
  g.fillStyle = goldGrad(g, cx - 10, y - 14, cx + 10, y + 6);
  g.beginPath(); g.moveTo(cx, y - 16); g.quadraticCurveTo(cx + 9, y - 6, cx, y + 6); g.quadraticCurveTo(cx - 9, y - 6, cx, y - 16); g.fill();
  gem(g, cx, y - 3, 3.6, L.gem || '#3a8ad4');
  for (const s of [-1, 1]) { g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(cx + s * 22, y - 1 + 0.5, 2, 0, P2); g.fill(); g.beginPath(); g.arc(cx + s * 40, y + 5, 1.8, 0, P2); g.fill(); }
}
function earrings({ g, cx, F }) {
  for (const s of [-1, 1]) {
    const x = cx + s * (F.cheek + 1), y = F.eyeY + 34;
    if (s > 0) continue;            // l'autre oreille est cachée par les cheveux
    g.strokeStyle = '#c8962e'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x, y + 2); g.stroke();
    g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(x, y + 6, 3.4, 0, P2); g.fill();
    g.fillStyle = 'rgba(150,130,110,0.6)'; g.beginPath(); g.arc(x + 0.8, y + 7, 2, 0, P2); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x - 1, y + 5, 1, 0, P2); g.fill();
  }
}
function veilBack({ g, cx, L }) {
  const vg = g.createLinearGradient(cx - 130, 0, cx + 130, 0);
  vg.addColorStop(0, mix(L.trim, '#ffffff', 0.55)); vg.addColorStop(0.5, mix(L.trim, '#ffffff', 0.8)); vg.addColorStop(1, mix(L.trim, '#404040', 0.3));
  g.save(); g.globalAlpha = 0.92; g.fillStyle = vg; g.beginPath(); g.moveTo(cx - 70, 120); g.bezierCurveTo(cx - 130, 250, cx - 140, 380, cx - 132, 440); g.lineTo(cx + 132, 440); g.bezierCurveTo(cx + 140, 380, cx + 130, 250, cx + 70, 120); g.closePath(); g.fill(); g.restore();
  g.strokeStyle = rgba(L.trim, 0.25); g.lineWidth = 2;
  for (let i = 0; i < 8; i++) { const x = cx - 110 + i * 31; g.beginPath(); g.moveTo(lerp(cx, x, 0.5), 170); g.quadraticCurveTo(x, 320, x * 1.04 - cx * 0.04, 440); g.stroke(); }
}
function veilFront({ g, cx, F, L }) {
  const vg = g.createLinearGradient(cx - 80, 80, cx + 80, 170);
  vg.addColorStop(0, mix(L.trim, '#ffffff', 0.85)); vg.addColorStop(1, mix(L.trim, '#ffffff', 0.45));
  g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 8;
  g.fillStyle = vg; g.beginPath(); g.moveTo(cx - F.cheek - 14, 190); g.bezierCurveTo(cx - F.cheek - 18, 100, cx - 30, 80, cx, 80); g.bezierCurveTo(cx + 30, 80, cx + F.cheek + 18, 100, cx + F.cheek + 14, 190);
  g.bezierCurveTo(cx + F.cheek, 140, cx + 40, 104, cx, 104); g.bezierCurveTo(cx - 40, 104, cx - F.cheek, 140, cx - F.cheek - 14, 190); g.fill(); g.restore();
  g.strokeStyle = goldGrad(g, cx - 60, 100, cx + 60, 120); g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 58, 122); g.quadraticCurveTo(cx, 96, cx + 58, 122); g.stroke();
  for (let i = 0; i < 5; i++) { const x = cx - 36 + i * 18, y = 108 + Math.abs(i - 2) * 3.5; if (i % 2) gem(g, x, y, 2.6, '#7a1f3a'); else { g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(x, y, 2.6, 0, P2); g.fill(); } }
}
function hoodBack({ g, cx, L }) {
  const hd = g.createRadialGradient(cx - 40, 110, 20, cx, 230, 200);
  hd.addColorStop(0, mix(L.trim, '#ffffff', 0.2)); hd.addColorStop(1, mix(L.trim, '#000000', 0.5));
  g.save(); g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 10;
  g.fillStyle = hd; g.beginPath(); g.moveTo(cx - 128, 440); g.bezierCurveTo(cx - 136, 200, cx - 104, 62, cx, 58); g.bezierCurveTo(cx + 104, 62, cx + 136, 200, cx + 128, 440); g.closePath(); g.fill(); g.restore();
  g.fillStyle = mix(L.trim, '#000000', 0.7); g.beginPath(); ell(g, cx, 210, 84, 116); g.fill();
}
function hoodFront(ctx) {
  const { g, cx, L, R, F } = ctx;
  const { h, D, Lt, cols } = hairCols(L);
  // mèches qui dépassent sur le front
  const path = () => { g.moveTo(cx - F.cheek, 200); g.bezierCurveTo(cx - F.cheek - 4, 120, cx - 30, 96, cx, 96); g.bezierCurveTo(cx + 30, 96, cx + F.cheek + 4, 120, cx + F.cheek, 200); g.lineTo(cx + F.cheek - 6, 200); g.bezierCurveTo(cx + F.cheek - 8, 150, cx + 30, F.top + 6, cx, F.top + 2); g.bezierCurveTo(cx - 30, F.top + 6, cx - F.cheek + 8, 150, cx - F.cheek + 6, 200); g.closePath(); };
  mass(g, path, h, D, Lt, cx, 96, 200, 4);
  strands(g, R, 300, (u, r) => { const s = u < 0.5 ? -1 : 1, k = s < 0 ? u * 2 : (u - 0.5) * 2; return [[cx - 6 + r() * 12, 98], [cx + s * 40, 100], [cx + s * (F.cheek + 6), 130 + k * 20], [cx + s * (F.cheek - 2), 160 + k * 40]]; }, cols, 0.6, 1.6, path);
  const hb = g.createLinearGradient(0, 70, 0, 180); hb.addColorStop(0, mix(L.trim, '#ffffff', 0.15)); hb.addColorStop(1, mix(L.trim, '#000000', 0.35));
  g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
  g.fillStyle = hb; g.beginPath(); g.moveTo(cx - 96, 250); g.bezierCurveTo(cx - 100, 120, cx - 54, 74, cx, 74); g.bezierCurveTo(cx + 54, 74, cx + 100, 120, cx + 96, 250);
  g.bezierCurveTo(cx + 84, 150, cx + 44, 104, cx, 104); g.bezierCurveTo(cx - 44, 104, cx - 84, 150, cx - 96, 250); g.fill(); g.restore();
  soft(g, 'rgba(0,0,0,0.35)', 22, () => ell(g, cx, 120, 60, 14));
  g.strokeStyle = rgba(mix(L.trim, '#ffffff', 0.4), 0.4); g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - 90, 230); g.bezierCurveTo(cx - 80, 140, cx - 44, 106, cx, 106); g.stroke();
}

// Petites touches de pinceau un peu plus claires ou plus sombres, posées seulement sur le dessin :
// le filtre de Kuwahara les transforme ensuite en vraie matière de peinture.
export function brushTexture(g, w, h, key, n = 6000, size = 1) {
  const R = rng(key + 'brush');
  g.save(); g.globalCompositeOperation = 'source-atop'; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = R() * w, y = R() * h, l = (3 + R() * 5) * size, a = -0.9 + (R() - 0.5) * 0.8;
    g.strokeStyle = R() < 0.5 ? `rgba(255,248,235,${0.025 + R() * 0.03})` : `rgba(20,10,30,${0.025 + R() * 0.035})`;
    g.lineWidth = (0.8 + R() * 1.4) * size;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  g.restore();
}

// ---------- Filtre « peinture » ----------
// Filtre de Kuwahara : chaque point prend la couleur moyenne du plus calme de ses quatre voisinages.
// Les aplats deviennent des touches de pinceau, les bords restent nets. ink > 0 ajoute un trait d'encre sur les contours.
export function painterly(cv, r = 2, ink = 0) {
  const w = cv.width, h = cv.height, N = w * h;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const im = g.getImageData(0, 0, w, h), d = im.data;
  const C = [0, 1, 2, 3, 4, 5].map(() => new Float32Array(N));
  for (let p = 0, q = 0; p < N; p++, q += 4) {
    const a = d[q + 3] / 255, R = d[q] * a, G = d[q + 1] * a, B = d[q + 2] * a, Lm = R * 0.3 + G * 0.59 + B * 0.11 + d[q + 3] * 0.25;
    C[0][p] = R; C[1][p] = G; C[2][p] = B; C[3][p] = d[q + 3]; C[4][p] = Lm; C[5][p] = Lm * Lm;
  }
  const tmp = new Float32Array(N), k = r + 1, inv = 1 / (k * k);
  // moyenne sur la fenêtre [x, x+r] × [y, y+r] (bords répétés)
  for (const A of C) {
    for (let y = 0; y < h; y++) {
      const o = y * w; let s = 0;
      for (let i = 0; i < k; i++) s += A[o + Math.min(w - 1, i)];
      for (let x = 0; x < w; x++) { tmp[o + x] = s; s += A[o + Math.min(w - 1, x + k)] - A[o + x]; }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let i = 0; i < k; i++) s += tmp[Math.min(h - 1, i) * w + x];
      for (let y = 0; y < h; y++) { A[y * w + x] = s * inv; s += tmp[Math.min(h - 1, y + k) * w + x] - tmp[y * w + x]; }
    }
  }
  const out = new Uint8ClampedArray(d.length), lum = ink ? new Float32Array(N) : null;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r);
    let best = -1, bv = 1e30;
    for (const [qx, qy] of [[x0, y0], [x, y0], [x0, y], [x, y]]) {
      const p = qy * w + qx, v = C[5][p] - C[4][p] * C[4][p];
      if (v < bv) { bv = v; best = p; }
    }
    const a = C[3][best], q = (y * w + x) * 4, ia = a > 0.5 ? 1 / (a / 255) : 0;
    out[q] = C[0][best] * ia; out[q + 1] = C[1][best] * ia; out[q + 2] = C[2][best] * ia; out[q + 3] = a;
    if (lum) lum[y * w + x] = (C[0][best] * 0.3 + C[1][best] * 0.59 + C[2][best] * 0.11) + a * 0.4;
  }
  if (ink) {
    // trait d'encre : là où la lumière change brusquement (Sobel)
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const gx = lum[p - w + 1] + 2 * lum[p + 1] + lum[p + w + 1] - lum[p - w - 1] - 2 * lum[p - 1] - lum[p + w - 1];
      const gy = lum[p + w - 1] + 2 * lum[p + w] + lum[p + w + 1] - lum[p - w - 1] - 2 * lum[p - w] - lum[p - w + 1];
      const m = Math.sqrt(gx * gx + gy * gy), f = Math.min(1, Math.max(0, (m - 60) / 160)) * ink;
      if (f > 0) { const q = p * 4; out[q] = out[q] * (1 - f) + 34 * f; out[q + 1] = out[q + 1] * (1 - f) + 22 * f; out[q + 2] = out[q + 2] * (1 - f) + 16 * f; if (out[q + 3] < 200) out[q + 3] = Math.max(out[q + 3], 200 * f); }
    }
  }
  im.data.set(out); g.putImageData(im, 0, 0);
  return cv;
}

// Vue conducteur : habitacle de GT3, volant, tableau de bord, mains du pilote et retroviseurs.
// Repere de l'habitacle : l'oeil du pilote est en (0, EYE, 0), x vers la droite, y vers le haut, z vers l'arriere. Metres.
import * as T from '../vendor/three.module.js';
import { canvas, tex } from './textures.js';
export const EYE = 1.045;
const V = (x, y, z) => new T.Vector3(x, y, z), lin = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; }, cl = (x, a, b) => Math.min(b, Math.max(a, x));
// matieres : le meme programme dessine tout, chaque sommet porte la sienne
const K = { PLA: 0, CARB: 1, SUEDE: 2, METAL: 3, PAINT: 4, RUB: 5, LED: 6, FAB: 7, SUIT: 8 };
const BLK = [.012, .012, .013], DK = [.022, .022, .024], GR = [.055, .057, .062], ALU = [.52, .53, .55];
// ---- accumulateur : une seule geometrie par piece mobile ----
class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.u = []; this.i = []; }
  add(g, m = null, c = DK, k = 0, uv = null) {
    if (m) g.applyMatrix4(m); const P = g.attributes.position, N = g.attributes.normal, o = this.p.length / 3; for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), d = P.getZ(i); this.p.push(a, b, d); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.c.push(...c); this.k.push(k); const t = uv ? uv(a, b, d, N.getX(i), N.getY(i), N.getZ(i), i) : null; this.u.push(t ? t[0] : -1, t ? t[1] : -1); }
    if (g.index) for (const q of g.index.array) this.i.push(o + q); else for (let q = 0; q < P.count; q++) this.i.push(o + q); g.dispose(); return this;
  }
  build() { const g = new T.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new T.Float32BufferAttribute(a, s)); f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('aK', this.k, 1); f('uv', this.u, 2); g.setIndex(this.i); return g; }
}
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
const round = (P, r) => { const s = new T.Shape(), n = P.length; P.forEach((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], R = p[2] ?? r, e = q => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(R, l * .48) / l; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; }, A = e(a), B = e(b); s[i ? 'lineTo' : 'moveTo'](...A); s.quadraticCurveTo(p[0], p[1], ...B); }); s.closePath(); return s; };
const slab = (sh, d, b = .0015, holes = [], seg = 2) => { sh.holes.push(...holes); const g = new T.ExtrudeGeometry(sh, { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: seg, curveSegments: 5 }); g.translate(0, 0, -d / 2 + b); return g; };
const box = (w, h, d, r = .004, b = .002) => slab(round([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r), d, b);
const turn = (P, n = 20) => { const g = new T.LatheGeometry(P.map(p => new T.Vector2(p[0], p[1])), n); g.rotateX(Math.PI / 2); return g; };
// tube a section variable le long d'une courbe ; sec(t, a) rend [rayon le long de n, rayon le long de b]
function tube(pts, sec, n = 48, m = 12, cap = true) {
  const c = pts.getPointAt ? pts : new T.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal'), F = c.computeFrenetFrames(n), P = [], I = [], A = V(0, 0, 0), Z = V(0, 0, 1);
  for (let i = 0; i <= n; i++) { const t = i / n, q = c.getPointAt(t), tg = F.tangents[i], b = Math.abs(tg.z) < .9 ? Z.clone().addScaledVector(tg, -tg.z).normalize() : V(1, 0, 0), nn = V(0, 0, 0).crossVectors(b, tg); for (let j = 0; j < m; j++) { const a = j / m * 6.28319, r = typeof sec === 'number' ? [sec, sec] : sec(t, a); A.copy(q).addScaledVector(nn, Math.cos(a) * r[0]).addScaledVector(b, Math.sin(a) * r[1]); P.push(A.x, A.y, A.z); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; I.push(a, b, a + m, b, b + m, a + m); }
  if (cap) for (const [i, s] of [[0, 1], [n, -1]]) { const q = c.getPointAt(i / n), k = P.length / 3; P.push(q.x, q.y, q.z); for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; s > 0 ? I.push(k, b, a) : I.push(k, a, b); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

// ---- etiquettes gravees : volant (haut de la planche) et panneau d'interrupteurs (bas) ----
const WB = [-.16, -.12, .32, .20]; // cadre du volant dans la planche
const BTN = [ // x, y, rayon, couleur, texte
  [-.118, .041, .0078, '#e8b400', 'PHARES'], [-.090, .046, .0072, '#1d6fd1', 'RADIO'], [-.074, .021, .0072, '#e7e7e2', 'TC +'], [-.074, -.005, .0072, '#e7e7e2', 'TC −'], [-.074, -.031, .0072, '#17a34a', 'BOISSON'],
  [.118, .041, .0078, '#d3201a', 'STANDS'], [.090, .046, .0072, '#17a34a', 'OK'], [.074, .021, .0072, '#e7e7e2', 'ABS +'], [.074, -.005, .0072, '#e7e7e2', 'ABS −'], [.074, -.031, .0072, '#e8671a', 'PLUIE'],
  [-.046, .035, .0062, '#15171a', 'N'], [.046, .035, .0062, '#15171a', 'PAGE']];
const KNOB = [[-.043, -.056, .0125, 'TC', '#e8b400'], [0, -.062, .0145, 'MOTEUR', '#e7e7e2'], [.043, -.056, .0125, 'ABS', '#2f8bf0']];
const SW = [[-.105, 'CONTACT'], [-.075, 'POMPE 1'], [-.045, 'POMPE 2'], [-.015, 'PHARES'], [.015, 'PLUIE'], [.045, 'VENTIL.'], [.075, 'DÉSEMB.'], [.105, 'RADIO']];
function labels() {
  const c = canvas(1024, 1024), x = c.getContext('2d'), F = (s, w = 700) => `${w} ${s}px "Saira Condensed","Arial Narrow",Arial`, k = 1024 / WB[2], X = a => (a - WB[0]) * k, Y = b => 640 - (b - WB[1]) * k; x.clearRect(0, 0, 1024, 1024); x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const [a, b, r, col, t] of BTN) { x.strokeStyle = col === '#15171a' ? '#c9ccd0' : col; x.lineWidth = 3; x.beginPath(); x.arc(X(a), Y(b), r * k + 9, 0, 7); x.stroke(); x.fillStyle = '#f1f1ec'; x.font = F(20); x.fillText(t, X(a), Y(b) - (r * k + 21)); }
  for (const [a, b, r, t, col] of KNOB) { x.font = F(19); for (let i = 0; i < 12; i++) { const g = -2.35 + i * .427, R = r * k + 10; x.strokeStyle = x.fillStyle = i > 9 ? '#ff5a4a' : '#f1f1ec'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(X(a) + Math.sin(g) * R, Y(b) - Math.cos(g) * R); x.lineTo(X(a) + Math.sin(g) * (R + 7), Y(b) - Math.cos(g) * (R + 7)); x.stroke(); } x.fillStyle = col; x.font = F(23, 800); x.fillText(t, X(a), Y(b) - r * k - 30); }
  x.save(); x.translate(X(0), Y(.004)); x.fillStyle = '#f4f4f0'; x.font = 'italic 800 34px "Saira Condensed","Arial Narrow",Arial'; x.fillText('VOLTIS', 0, 88); x.fillStyle = '#c3121a'; x.fillRect(-44, 106, 88, 4); x.restore();
  // panneau : 0,28 x 0,17 m sur 1024 x 384
  const q = 1024 / .28, U = a => 512 + a * q; x.save(); x.translate(0, 640); x.fillStyle = '#eceff1'; x.font = F(23, 600); for (const [a, t] of SW) x.fillText(t, U(a), 40); x.strokeStyle = '#8c9298'; x.lineWidth = 2; for (const [a, b, w, h] of [[14, 16, 996, 176], [14, 206, 330, 166], [356, 206, 654, 166]]) { x.strokeRect(a, b, w, h); }
  x.fillStyle = '#ff4a3a'; x.font = F(25, 800); x.fillText('COUPE-CIRCUIT', 178, 226); x.fillStyle = '#eceff1'; x.font = F(23, 600); ['DÉMARREUR', 'EXTINCTEUR', 'RÉPARTITION'].forEach((t, i) => x.fillText(t, 462 + i * 220, 226)); x.restore();
  return c;
}
const labUV = (a, b) => [(a - WB[0]) / WB[2], 1 - (640 - (b - WB[1]) * 1024 / WB[2]) / 1024];

// ---- volant ----
const GRIP = [[-.124, .098, .004], [-.139, .078, .002], [-.149, .040, 0], [-.151, 0, 0], [-.146, -.040, 0], [-.130, -.076, 0], [-.098, -.100, 0], [-.05, -.107, 0], [0, -.108, 0], [.05, -.107, 0], [.098, -.100, 0], [.130, -.076, 0], [.146, -.040, 0], [.151, 0, 0], [.149, .040, 0], [.139, .078, .002], [.124, .098, .004]];
function wheelGeo() {
  const G = new Kit(), half = [[0, .054], [.050, .058], [.104, .063], [.146, .056], [.150, .027], [.112, .026], [.096, .012], [.094, -.046], [.112, -.070], [.108, -.098], [.055, -.088]], P = [...half, [0, -.090], ...half.slice(1).reverse().map(p => [-p[0], p[1]])];
  G.add(slab(round(P.slice().reverse(), .011), .011, .002), null, DK, K.CARB, (x, y, z, a, b, n) => n > .5 ? labUV(x, y) : null);
  // platine arriere en aluminium
  G.add(slab(round([[-.060, -.050], [.060, -.050], [.066, .030], [-.066, .030]], .014), .014, .002), at(0, 0, -.012), [.03, .03, .033], K.METAL);
  // poignees gainees, plus epaisses sous la paume, amincies en bas
  const sec = (t, a) => { const u = Math.abs(t - .5) * 2, g = Math.exp(-(((u - .62) / .20) ** 2)), e = Math.min(1, (1 - u) / .035), k = Math.sqrt(1 - (1 - e) ** 2) * .94 + .06, lo = u < .34 ? .74 : 1, r = (.0142 + .0030 * g) * k * lo, w = .0004 * Math.cos((u * 190)) * g; return [r + w + .0012 * Math.max(0, -Math.cos(a)) * g, r * 1.16 + w]; };
  G.add(tube(GRIP, sec, 150, 18), null, [.017, .017, .018], K.SUEDE);
  // coutures en fil de couleur, cote interieur
  { const c = new T.CatmullRomCurve3(GRIP.map(p => V(...p)), false, 'centripetal'), n = 150; for (let i = 6; i < n - 5; i++) { const u = Math.abs(i / n - .5) * 2; if (u < .36 || u > .95) continue; const q = c.getPointAt(i / n), t = c.getTangentAt(i / n), s = q.x < 0 ? 1 : -1, r = sec(i / n, 0)[0], nx = -t.y * (q.x < 0 ? -1 : 1), a = Math.atan2(t.y, t.x), N = V(-t.y, t.x, 0); if (N.x * s < 0) N.negate(); const g = new T.CapsuleGeometry(.00055, .0042, 2, 5); g.rotateZ(Math.PI / 2); G.add(g, at(q.x + N.x * r * .80, q.y + N.y * r * .80, q.z + .0112, 0, 0, a + (i % 2 ? .55 : -.55)), [.42, .02, .018], K.FAB); } }
  // embouts des poignees
  for (const s of [-1, 1]) { G.add(new T.SphereGeometry(.0098, 14, 10), at(s * .1235, .0985, .004, 0, 0, s * .5), [.03, .03, .032], K.RUB); }
  // boutons : bague, capuchon bombe
  for (const [x, y, r, col] of BTN) { G.add(turn([[r + .0024, 0], [r + .0024, .0030], [r + .0016, .0040], [r + .0004, .0040], [r + .0003, .0016]], 22), at(x, y, .0052), [.10, .10, .11], K.METAL); G.add(turn([[0, .0072], [r * .45, .0070], [r * .80, .0063], [r * .96, .0052], [r, .0036], [r, 0]].reverse(), 20), at(x, y, .0052), lin(col), K.RUB); }
  // molettes crantees
  for (const [x, y, r, , col] of KNOB) { const s = new T.Shape(), n = 80; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, q = r * (.93 + .07 * Math.sign(Math.sin(a * 20)) * Math.min(1, Math.abs(Math.sin(a * 20)) * 2)); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } G.add(slab(s, .0105, .0012), at(x, y, .0110), [.035, .035, .038], K.METAL); G.add(turn([[0, .0014], [r * .66, .0014], [r * .74, 0]].reverse(), 20), at(x, y, .0160), [.06, .06, .065], K.PLA); const a = x * 14 + .5; G.add(box(.0016, r * .75, .0012, .0004, .0003), at(x + Math.sin(a) * r * .42, y + Math.cos(a) * r * .42, .0177, 0, 0, -a), lin(col), K.RUB); }
  // moyeu et ecusson central
  G.add(turn([[.0265, 0], [.0265, .0035], [.0245, .0055], [.0215, .0055], [.0205, .0035], [0, .0035]], 40), at(0, .010, .005), [.045, .045, .05], K.METAL); G.add(turn([[0, .0052], [.012, .0048], [.0185, .0030], [.0195, 0]].reverse(), 32), at(0, .010, .0085), [.30, .010, .012], K.PAINT); G.add(box(.020, .0030, .0014, .0012, .0004), at(0, .013, .0135, 0, 0, .35), [.8, .8, .78], K.METAL); G.add(box(.020, .0030, .0014, .0012, .0004), at(0, .007, .0135, 0, 0, .35), [.8, .8, .78], K.METAL);
  // vis
  for (const [x, y] of [[-.131, .042], [.131, .042], [-.101, -.082], [.101, -.082], [-.058, -.030], [.058, -.030], [-.033, .012], [.033, .012]]) { G.add(turn([[0, .0010], [.0014, .0010], [.0015, .0020], [.0026, .0020], [.0030, .0004], [.0030, 0]].reverse(), 12), at(x, y, .0053), ALU, K.METAL); }
  // colonne et declencheur rapide
  G.add(turn([[.034, -.030], [.036, -.026], [.036, -.021], [.028, -.018]].reverse(), 28), null, [.55, .40, .06], K.METAL); G.add(turn([[.024, -.30], [.024, -.03]].reverse(), 20), null, DK, K.METAL);
  return G.build();
}
// palettes en carbone derriere le volant ; origine sur leur axe
function paddleGeo(s) { const G = new Kit(); G.add(slab(round(s > 0 ? [[.018, -.020], [.076, -.024], [.118, .002], [.122, .034], [.092, .040], [.018, .020]] : [[-.018, -.020], [-.018, .020], [-.092, .040], [-.122, .034], [-.118, .002], [-.076, -.024]], .009), .0030, .0008), at(0, 0, 0), DK, K.CARB); G.add(box(.026, .030, .010, .003), at(s * .026, 0, .004), GR, K.METAL); return G.build(); }

// ---- habitacle fixe ----
const DISP = { x: 0, y: .842, z: -.80, rx: -.20, w: .196, h: .098, k: 1.16 }, PAN = { x: .405, y: .782, z: -.80, rx: -.42, ry: -.36 }, HDR = -.44, ROOF = 1.262, L = -.43, RR = 1.15;
const PIL = [[[L + .03, .79, -1.16], [L + .10, ROOF, HDR + .06]], [[RR - .03, .79, -1.16], [RR - .10, ROOF, HDR + .06]]];
function cabinGeo() {
  const G = new Kit();
  // planche de bord : profil balaye sur la largeur, casquette relevee devant le pilote
  { const prof = [[-1.62, .770], [-1.40, .790], [-1.16, .806], [-1.02, .812], [-.965, .806], [-.945, .790], [-.945, .764], [-.955, .72], [-.985, .64], [-1.03, .54], [-1.10, .40]], n = 64, m = prof.length, P = [], I = []; for (let i = 0; i <= n; i++) { const x = L + (RR - L) * i / n, b = Math.exp(-((x / .20) ** 4)), e = Math.max(0, Math.abs(x - (L + RR) / 2) / ((RR - L) / 2) - .8) / .2; for (let k = 0; k < m; k++) { const u = k / (m - 1), t = Math.exp(-(((k - 4) / 2.2) ** 2)); P.push(x, prof[k][1] + b * .006 * t - e * e * .02 * t, prof[k][0] + b * .02 * t * (k > 2 ? 1 : 0) + (x > .2 && x < .62 ? .03 * Math.sin((x - .2) / .42 * Math.PI) * (k > 4 ? 1 : 0) : 0) - e * .05 * (k > 3 ? 1 : 0)); } } for (let i = 0; i < n; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k, b = a + m; I.push(a, a + 1, b, b, a + 1, b + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); G.add(g, null, [.026, .026, .028], K.SUEDE); }
  // couture le long de la planche
  for (let i = 0; i < 100; i++) { const x = L + .05 + i * .0148; if (Math.abs(x) < .15) continue; const g = new T.CapsuleGeometry(.0008, .006, 2, 5); g.rotateZ(Math.PI / 2); G.add(g, at(x, .8085 + .006 * Math.exp(-((x / .2) ** 4)), -.985), [.32, .02, .018], K.FAB); }
  // ecran : boitier usine, visiere, rangee de diodes
  const D = at(DISP.x, DISP.y, DISP.z, DISP.rx).scale(V(DISP.k, DISP.k, DISP.k)), on = (x, y, z, rx = 0, ry = 0, rz = 0) => D.clone().multiply(at(x, y, z, rx, ry, rz));
  G.add(slab(round([[-.118, -.060], [.118, -.060], [.122, .052], [.104, .072], [-.104, .072], [-.122, .052]], .008), .026, .003), on(0, 0, -.017), DK, K.PLA); G.add(slab(round([[-.112, -.056], [.112, -.056], [.114, .050], [.100, .068], [-.100, .068], [-.114, .050]], .006), .004, .001, [round([[-.099, -.050], [-.099, .050], [.099, .050], [.099, -.050]], .003)]), on(0, 0, -.002), DK, K.CARB);
  G.add(slab(round([[-.108, 0], [.108, 0], [.100, .034], [-.100, .034]], .008), .003, .001), on(0, .0735, -.018, Math.PI / 2), [.016, .016, .017], K.SUEDE);
  for (let i = 0; i < 16; i++) { const x = -.0825 + i * .011; G.add(turn([[.0044, 0], [.0044, .0014], [.0036, .0018]], 14), on(x, .0590, -.0008), GR, K.METAL); G.add(turn([[0, .0022], [.0020, .0019], [.0034, .0008], [.0035, 0]].reverse(), 14), on(x, .0590, -.0006), [1, 1, 1], K.LED, () => [i / 16, 0]); }
  for (const s of [-1, 1]) for (const y of [-.054, .044]) G.add(turn([[0, .0008], [.0012, .0008], [.0013, .0018], [.0024, .0018], [.0027, 0]].reverse(), 10), on(s * .1065, y, 0), ALU, K.METAL);
  G.add(box(.05, .06, .10, .008), at(0, .80, -.89), DK, K.METAL);
  // panneau d'interrupteurs, tourne vers le pilote
  const Q = at(PAN.x, PAN.y, PAN.z, PAN.rx, PAN.ry), q = (x, y, z, rx = 0, ry = 0, rz = 0) => Q.clone().multiply(at(x, y, z, rx, ry, rz)), pU = (a, b) => [.5 + a / .28, 1 - (640 + 192 - b * 1024 / .28) / 1024]; { const g = box(.290, .114, .006, .008, .0015), o = g.attributes.position, u = []; for (let i = 0; i < o.count; i++) u.push(pU(o.getX(i), o.getY(i))); G.add(g, Q, DK, K.CARB, (x, y, z, a, b, c, i) => u[i]); }
  G.add(box(.30, .124, .05, .010), q(0, 0, -.030), [.016, .016, .017], K.PLA);
  SW.forEach(([x], i) => { const y = .018, up = i % 3 !== 1; G.add(turn([[.0062, 0], [.0062, .002], [.0046, .003], [.0040, .005]], 6), q(x, y, .003), ALU, K.METAL); const g = new T.CapsuleGeometry(.0021, .014, 4, 10); g.rotateX(Math.PI / 2); g.translate(0, 0, .011); G.add(g, q(x, y, .004, up ? -.45 : .45), ALU, K.METAL); if (i < 1) for (const s of [-1, 1]) G.add(slab(round([[0, 0], [.022, 0], [.018, .016], [.004, .018]], .004), .0016, .0004), q(x + s * .0085, y + .011, .003, 0, Math.PI / 2, -Math.PI / 2).multiply(at(0, 0, 0)), [.45, .012, .012], K.PAINT); G.add(turn([[0, .0020], [.0018, .0016], [.0022, 0]].reverse(), 10), q(x, y - .022, .003), up ? [.05, .9, .2] : [.9, .25, .02], K.LED, () => [2, up ? 1 : .15]); });
  G.add(turn([[.0125, 0], [.0125, .004], [.0105, .006]], 28), q(-.0915, -.032, .003), [.55, .42, .02], K.PAINT); G.add(turn([[0, .017], [.0085, .017], [.0105, .0155], [.0108, .010], [.0068, .008], [.0065, 0]].reverse(), 26), q(-.0915, -.032, .004), [.55, .012, .012], K.PAINT);
  G.add(turn([[0, .0070], [.006, .0068], [.0085, .0055], [.0090, 0]].reverse(), 24), q(-.0135, -.032, .003), [.04, .40, .10], K.RUB); G.add(turn([[.0118, 0], [.0118, .003], [.0098, .004]], 24), q(-.0135, -.032, .003), ALU, K.METAL); { const g = new T.TorusGeometry(.0085, .0018, 8, 22); G.add(g, q(.0465, -.036, .010, .5), [.60, .02, .02], K.PAINT); G.add(turn([[.004, 0], [.004, .009], [0, .009]], 12), q(.0465, -.030, .003), ALU, K.METAL); }
  { const s = new T.Shape(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.2832, r = .0125 * (.94 + .06 * Math.sign(Math.sin(a * 15))); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } G.add(slab(s, .013, .0012), q(.1065, -.032, .0095), [.04, .04, .043], K.METAL); G.add(box(.0016, .009, .001, .0004, .0003), q(.1065, -.0265, .0163), [.8, .8, .8], K.RUB); }
  // aerateurs orientables
  for (const [x, y, z, ry] of [[-.275, .775, -.945, .28], [.70, .772, -.955, -.2], [.92, .772, -.965, -.3]]) { const M = at(x, y, z, -.12, ry), e = (a, b, c, r = 0) => M.clone().multiply(at(a, b, c, r)); G.add(turn([[.036, -.01], [.040, .004], [.038, .010], [.033, .010], [.030, 0], [.030, -.03]], 36), M, [.03, .03, .033], K.METAL); G.add(turn([[0, -.028], [.031, -.028]].reverse(), 24), M, [.003, .003, .003], K.PLA); for (let i = -2; i <= 2; i++) G.add(box(Math.sqrt(.030 ** 2 - (i * .0105) ** 2) * 2, .0014, .016, .0006, .0003), e(0, i * .0105, -.004, .3), [.02, .02, .022], K.PLA); G.add(turn([[0, .008], [.005, .007], [.006, 0]].reverse(), 14), M, ALU, K.METAL); }
  // montants, traverse, toit et arceau
  const cage = [.10, .102, .108], bar = (a, b, r, c = cage, k = K.PLA, n = 2) => G.add(tube(new T.LineCurve3(V(...a), V(...b)), r, n, 14), null, c, k);
  for (const [i, s] of [[0, 1], [1, -1]]) { const [a, b] = PIL[i]; G.add(tube(new T.LineCurve3(V(...a), V(...b)), (t, an) => [.030, .040], 6, 14), null, [.016, .016, .017], K.SUEDE); bar([a[0] + s * .035, .60, a[2] + .10], [b[0] + s * .030, b[1] - .020, b[2] + .045], .0165); const w = i ? RR : L; bar([w - s * .01, .795, -1.16], [w - s * .01, .80, .5], .022, [.015, .015, .016], K.SUEDE); bar([w + s * .02, .60, -1.05], [w + s * .025, .735, .4], .0165); bar([w + s * .02, .74, -1.02], [w + s * .025, .56, .4], .0165); bar([b[0] - s * .01, ROOF, HDR + .06], [w + s * .06, ROOF - .01, .6], .034, [.016, .016, .017], K.SUEDE);
    G.add(box(1.8, .52, .012, .02), at(w - s * .02, .545, -.35, 0, Math.PI / 2), DK, K.CARB); }
  bar([L + .08, ROOF - .004, HDR + .05], [RR - .08, ROOF - .004, HDR + .05], .030, [.016, .016, .017], K.SUEDE); bar([L + .1, ROOF - .03, HDR + .10], [RR - .1, ROOF - .03, HDR + .10], .0165); { const g = new T.PlaneGeometry(RR - L, 1.2); g.rotateX(Math.PI / 2); G.add(g, at((L + RR) / 2, ROOF + .015, HDR + .65), [.014, .014, .015], K.SUEDE); }
  // plancher et tunnel : fond sombre sous le volant
  G.add(box(RR - L, 1.5, .02), at((L + RR) / 2, .36, -.5, -Math.PI / 2), [.008, .008, .009], K.PLA); G.add(box(.20, .20, .9, .02), at(.36, .42, -.55), DK, K.CARB);
  // retroviseur central : coque et pied
  const R = at(MIR.x, MIR.y, MIR.z, MIR.rx, MIR.ry), r = (x, y, z, a = 0, b = 0, c = 0) => R.clone().multiply(at(x, y, z, a, b, c)); G.add(slab(round([[-MIR.w / 2 - .006, -MIR.h / 2 - .006], [MIR.w / 2 + .006, -MIR.h / 2 - .006], [MIR.w / 2 + .006, MIR.h / 2 + .006], [-MIR.w / 2 - .006, MIR.h / 2 + .006]], .013), .024, .005, [], 4), r(0, 0, -.0125), DK, K.CARB); bar([MIR.x + .02, MIR.y + .02, MIR.z - .03], [MIR.x + .02, ROOF, HDR + .02], .007, GR, K.METAL);
  // retroviseurs exterieurs
  for (const s of [-1, 1]) { const m = SIDE[s < 0 ? 0 : 1], A = at(m.x, m.y, m.z, 0, m.ry); G.add(slab(round([[-.078, -.046], [.078, -.046], [.082, .046], [-.082, .046]], .020), .05, .012, [], 4), A.clone().multiply(at(0, 0, -.0265)), [.02, .02, .022], K.CARB); bar([m.x - s * .06, m.y - .02, m.z - .02], [s < 0 ? L - .02 : RR + .02, .80, m.z - .08], .010, DK, K.PLA); }
  return G.build();
}
const MIR = { x: .075, y: 1.206, z: -.52, w: .212, h: .054, rx: .30, ry: -.12 }, SIDE = [{ x: -.62, y: .925, z: -.93, ry: .42 }, { x: 1.36, y: .925, z: -.93, ry: -.75 }];

// ---- mains : pose calculee sur le squelette, une fois au chargement ----
let HAND = null;
export function loadHand(j) {
  if (HAND) return HAND; const s = atob(j.bin), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); const n = j.n, b = u.buffer; let o = 0; const q = new Int16Array(b, 0, n * 3); o = n * 6; const bi = new Uint8Array(b, o, n * 4), bw = new Uint8Array(b, o + n * 4, n * 4), ix = new Uint16Array(b, o + n * 8, j.t), P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = q[i] / j.scale; return HAND = { P, bi, bw, ix, n, J: j.joints };
}
const FING = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
// flexions en degres : [base, milieu, bout, ecart] ; pouce : rotations successives autour de x, y, z du modele
export const POSE = { fin: [[50, 72, 46, -3], [60, 76, 48, 0], [64, 78, 48, 3], [66, 76, 46, 7]], th: [[4, 14, 0], [14, 30, 0], [14, 14, 0]] };
function poseHand(pose, pull) {
  const H = HAND, M = Array.from({ length: 25 }, () => new T.Matrix4()), d = Math.PI / 180, j = n => { const a = H.J[n]; return [a[0], V(a[1], a[2], a[3])]; }, about = (p, q) => new T.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new T.Matrix4().makeRotationFromQuaternion(q)).multiply(new T.Matrix4().makeTranslation(-p.x, -p.y, -p.z)), Q = (ax, a) => new T.Quaternion().setFromAxisAngle(ax, a * d);
  FING.forEach((f, k) => { let A = pose.fin[k]; if (!k && pull) A = [A[0] - 14, A[1] + 22, A[2] + 8, A[3]]; let m = new T.Matrix4(); const a = j(f + '-phalanx-proximal')[1], b = j(f + '-phalanx-intermediate')[1], dir = b.clone().sub(a).normalize(), ax = dir.clone().cross(V(-1, 0, 0)).normalize(); ['proximal', 'intermediate', 'distal'].forEach((s, i) => { const [id, p] = j(`${f}-phalanx-${s}`), r = Q(ax, A[i]); if (!i) r.premultiply(Q(V(1, 0, 0), A[3])); m = m.clone().multiply(about(p, r)); M[id].copy(m); }); M[j(f + '-tip')[0]].copy(m); });
  let m = new T.Matrix4(); ['metacarpal', 'phalanx-proximal', 'phalanx-distal'].forEach((s, i) => { const [id, p] = j('thumb-' + s), e = pose.th[i]; m = m.clone().multiply(about(p, new T.Quaternion().setFromEuler(new T.Euler(e[0] * d, e[1] * d, e[2] * d)))); M[id].copy(m); }); M[j('thumb-tip')[0]].copy(m);
  const O = new Float32Array(H.n * 3), v = V(0, 0, 0), w = V(0, 0, 0); for (let i = 0; i < H.n; i++) { w.set(0, 0, 0); for (let k = 0; k < 4; k++) { const g = H.bw[i * 4 + k] / 255; if (g) w.addScaledVector(v.fromArray(H.P, i * 3).applyMatrix4(M[H.bi[i * 4 + k]]), g); } w.toArray(O, i * 3); } return O;
}
// main droite dans le repere du volant ; la gauche est son reflet
export const HOLD = { c: [.002, -.047, .012], g: [.151, -.014, .002], yaw: 24, pitch: 16, roll: 4, k: .97, inf: .0010 };
function handGeo(side) {
  const H = HAND, d = Math.PI / 180, B = new T.Matrix4().set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1); // paume -x -> -X, doigts -y -> -Z, pouce -z -> +Y
  B.makeBasis(V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)); const E = new T.Matrix4().makeRotationFromEuler(new T.Euler(HOLD.pitch * d, HOLD.yaw * d, HOLD.roll * d, 'YXZ')), M = new T.Matrix4().makeTranslation(...HOLD.g).multiply(E).multiply(B).multiply(new T.Matrix4().makeScale(HOLD.k, HOLD.k, HOLD.k)).multiply(new T.Matrix4().makeTranslation(...HOLD.c.map(x => -x))); if (side < 0) M.premultiply(new T.Matrix4().makeScale(-1, 1, 1));
  const mk = pull => { const g = new T.BufferGeometry(), P = poseHand(POSE, pull); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setIndex(new T.BufferAttribute(H.ix, 1)); g.computeVertexNormals(); const N = g.attributes.normal.array; for (let i = 0; i < P.length; i++) P[i] += N[i] * HOLD.inf; return g; }, a = mk(0), b = mk(1); b.applyMatrix4(M); a.applyMatrix4(M);
  a.setAttribute('aP2', b.attributes.position); a.setAttribute('aR', new T.BufferAttribute(H.P, 3)); const pad = new Float32Array(H.n), v = V(0, 0, 0), kn = []; for (const f of FING) for (const [p, q, r] of [['metacarpal', .93, .0125], ['phalanx-proximal', .48, .0105], ['phalanx-intermediate', .5, .0075]]) { const A = H.J[`${f}-${p}`].slice(1), nx = { metacarpal: 'phalanx-proximal', 'phalanx-proximal': 'phalanx-intermediate', 'phalanx-intermediate': 'phalanx-distal' }[p], C = H.J[`${f}-${nx}`].slice(1); kn.push([V(...A).lerp(V(...C), q), r]); }
  for (let i = 0; i < H.n; i++) { v.fromArray(H.P, i * 3); let m = 9; for (const [p, r] of kn) { const dy = (v.y - p.y) / (r * 1.25), dz = (v.z - p.z) / r; m = Math.min(m, Math.hypot(dy, dz)); } pad[i] = m; } a.setAttribute('aQ', new T.BufferAttribute(pad, 1)); if (side < 0) { const I = new Uint16Array(H.ix); for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } a.setIndex(new T.BufferAttribute(I, 1)); } a.computeVertexNormals(); b.dispose();
  const w = V(...H.J.wrist.slice(1)).applyMatrix4(M), f = V(.036, -.03, .01).applyMatrix4(M); a.userData = { wrist: w, dir: w.clone().sub(f).normalize() }; return a;
}
// manche : du poignet (z = 0) au coude (z = 1 en longueur)
function sleeveGeo(r0, r1, len, folds, sd) { const n = 46, m = 28, P = [], I = [], U = []; for (let i = 0; i <= n; i++) { const t = i / n, z = t * len, r = r0 + (r1 - r0) * Math.min(1, t * 1.25), ed = i < 2 ? (i ? .0014 : -.003) : 0; for (let j = 0; j <= m; j++) { const a = j / m * 6.28319, w = folds * (Math.sin(z * 150 + Math.sin(a * 2 + sd) * 2.2) * .5 + Math.sin(z * 83 + a * 3 + sd * 2) * .5 + Math.sin(z * 240 - a * 2) * .25) * Math.min(1, t * 9) * (.35 + .65 * Math.exp(-t * 3)); P.push(Math.cos(a) * (r + w + ed), Math.sin(a) * (r * 1.06 + w + ed), z); U.push(-1, -1); } } const W = m + 1; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * W + j; I.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }

// ---- matiere ----
const NOI = 'float k3(vec3 p){ p=fract(p*vec3(.1031,.1103,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); } float m3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(k3(i),k3(i+vec3(1.,0.,0.)),f.x),mix(k3(i+vec3(0.,1.,0.)),k3(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(k3(i+vec3(0.,0.,1.)),k3(i+vec3(1.,0.,1.)),f.x),mix(k3(i+vec3(0.,1.,1.)),k3(i+vec3(1.,1.,1.)),f.x),f.y),f.z); }\n';
const f3 = v => v.map(x => x.toFixed(4)).join(',');
const SUN = `uniform mat4 uVC; uniform vec3 uSl,uScr,uA,uB; uniform float uNi,uRev,uRf,uDay; uniform sampler2D uLab; varying vec3 vL,vLn; varying float vK; varying vec2 vU;
 float seg(vec3 p,vec3 d,vec3 a,vec3 b){ vec3 u=b-a,w=a-p; float uu=dot(u,u),ud=dot(u,d),uw=dot(u,w),dw=dot(d,w),D=uu-ud*ud; float s=clamp(D>1e-5?(ud*dw-uw)/D:0.,0.,1.); vec3 q=a+u*s; float t=max(0.,dot(q-p,d)); return t>0.?length(q-p-d*t):9.; }
 float sunIn(vec3 p){ vec3 d=uSl; if(d.y<-.02) return 0.; float t=(${ROOF.toFixed(3)}-p.y)/max(d.y,.001), xs=d.x<0.?${L.toFixed(3)}:${RR.toFixed(3)}, ts=abs(d.x)>1e-4?(xs-p.x)/d.x:1e4, r; if(ts<t){ vec3 q=p+d*ts; r=smoothstep(.80,.83,q.y)*smoothstep(.02,-.02,q.z)*(1.-smoothstep(1.20,1.25,q.y)); } else { vec3 q=p+d*t; r=smoothstep(${HDR.toFixed(3)},${(HDR - .03).toFixed(3)},q.z); }
  r*=smoothstep(.030,.044,seg(p,d,vec3(${f3(PIL[0][0])}),vec3(${f3(PIL[0][1])}))); r*=smoothstep(.030,.044,seg(p,d,vec3(${f3(PIL[1][0])}),vec3(${f3(PIL[1][1])}))); return r; }\n`;
const SURF = `
 float kd=floor(vK+.5), cR=.6, cM=0., cH=0., cSh=0., cE=0.; vec3 cc=diffuseColor.rgb, cEm=vec3(0.); vec3 an=abs(vLn); vec2 tp=an.x>an.y&&an.x>an.z?vL.zy:an.y>an.z?vL.xz:vL.xy; if(vU.x>=0.&&(kd<5.5||kd>6.5)) tp=vU*.32; float px=max(length(fwidth(vL)),1e-6);
 if(kd<.5){ float g=m3(vL*900.); cH=(g-.5)*.00016*clamp(1.4-px*900.,0.,1.); cR=.62+.1*g; }
 else if(kd<1.5){ vec2 w=tp/.0019; float q=mod(floor(w.x)+floor(w.y),4.), fd=clamp(1.35-px/.0009,0.,1.); vec2 f=fract(w)-.5; float up=step(q,1.5); cH=(up>.5?(.25-f.x*f.x):(.25-f.y*f.y))*.0007*fd; cc*=mix(1.,up>.5?1.55:.62,fd); cR=.30; cM=.30; }
 else if(kd<2.5){ float g=m3(vL*1400.), g2=m3(vL*vec3(160.,120.,140.)); float fd=clamp(1.6-px*1100.,0.,1.); cc*=.82+.36*g2; cc*=mix(1.,.7+.6*g,fd); cH=(g-.5)*.0004*fd; cR=.96; cSh=1.; }
 else if(kd<3.5){ cR=.34+.08*m3(vL*vec3(80.,2500.,80.)); cM=.88; }
 else if(kd<4.5){ cR=.20; }
 else if(kd<5.5){ cR=.46; cEm=cc*uNi*.28; }
 else if(kd<6.5){ float n=vU.x; vec3 k=n>1.5?cc*vU.y:n<.32?vec3(.05,1.,.12):n<.66?vec3(1.,.62,.02):n<.94?vec3(1.,.05,.02):vec3(.12,.25,1.); float o=n>1.5?.55:uRf>.5?uRf-1.+step(.5,uRf):step(n+.03,uRev); if(n<1.5&&uRf>.5) k=vec3(.10,.22,1.); cEm=k*o*(n>1.5?1.2:uDay); cc=n>1.5?cc*.2:mix(vec3(.10),k*.3,.4); cR=.18; }
 else if(kd<7.5){ vec2 w=tp/.0011; float fd=clamp(1.5-px/.0008,0.,1.); float g=m3(vL*vec3(1300.,1300.,700.)); cH=(g-.5)*.00028*fd; cc*=.85+.3*g; cR=.90; cSh=.6; }
 else if(kd<8.5){ float a=abs(atan(vL.y,vL.x)-1.5708), aw=max(fwidth(a),.004), g=m3(vL*vec3(1300.,1300.,700.)), fd=clamp(1.5-px/.0008,0.,1.); vec3 b0=vec3(.040,.042,.047); cc=mix(uA,mix(vec3(.62,.62,.60),b0,smoothstep(.46-aw,.46+aw,a)),smoothstep(.38-aw,.38+aw,a)); float sd=abs(a-1.35); cH=(g-.5)*.00030*fd-.0006*(1.-smoothstep(.02,.06,sd)); cc*=(.84+.32*g)*(1.-.4*(1.-smoothstep(.02,.05,sd))); if(vL.z<.022){ cc=b0*.6; cH+=.0004*sin(vL.z*2400.); } cR=.90; cSh=.6; }
 #ifdef GANT
 { vec3 r=vRs; float bk=smoothstep(-.25,.35,vRn.x), seam=0.; float fd=clamp(1.6-px*900.,0.,1.); vec3 pal=vec3(.046,.047,.051), top=vec3(.060,.062,.067);
   cc=mix(pal,top,bk); cR=.84; cSh=.5; float g=m3(r*1500.); cH=(g-.5)*.00022*fd; vec2 w=r.yz/.0010; if(bk>.5){ cH+=sin(w.x*6.283)*sin(w.y*6.283)*.00010*fd; }
   // dos de la main : empiecement de couleur, lisere clair
   float e=length((r.yz-vec2(.004,.017))*vec2(1.,1.10)), sh=.0315+.004*sin(atan(r.z-.017,r.y-.004)*3.+.6), in_=1.-smoothstep(sh-.0006,sh+.0006,e), lp=(1.-smoothstep(.0008,.0015,abs(e-sh-.0012)))*bk; cc=mix(cc,uA,in_*bk*.96); cc=mix(cc,vec3(.62,.62,.60),lp); cH+=lp*.0004;
   float st=smoothstep(.0012,.0006,abs(e-sh+.0030))*step(.5,fract(atan(r.z-.017,r.y-.004)*9.5))*bk; cc=mix(cc,vec3(.55),st*fd*.8);
   // protections souples sur les phalanges
   float pd=(1.-smoothstep(.72,.82,vQ))*bk; float rb=smoothstep(.0,.35,abs(fract(r.y/.0034)-.5)*2.); cc=mix(cc,mix(uB,vec3(.05),.0)*(.55+.45*rb),pd); cR=mix(cR,.42,pd); cSh*=1.-pd; cH=mix(cH,.0011*(1.-smoothstep(.55,.82,vQ))*(.7+.3*rb),pd);
   // pouce : empiecement de couleur a la base, protection claire sur la phalange
   vec3 ta=vec3(.0200,.0198,-.0189), tb=vec3(.0048,-.0034,-.0358), tv=tb-ta; float tt=dot(r-ta,tv)/dot(tv,tv), td=length(r-ta-tv*clamp(tt,0.,1.)); float tz=smoothstep(.10,.13,tt)*(1.-smoothstep(1.02,1.05,tt))*(1.-smoothstep(.0205,.0212,td))*step(r.z,-.016+.0*tt), te=max(tz*(1.-smoothstep(.0194,.0200,td)),0.); cc=mix(cc,vec3(.62,.62,.60),max(0.,tz-te*smoothstep(.12,.15,tt)*(1.-smoothstep(.98,1.0,tt)))); cc=mix(cc,uA,te*smoothstep(.12,.15,tt)*(1.-smoothstep(.98,1.0,tt)));
   // couture entre paume et dos
   float sm_=abs(vRn.x-.05); seam=(1.-smoothstep(.05,.16,sm_))*step(r.y,.040); cH-=seam*.0004; cc*=1.-.45*seam;
   // poignet : bande elastique et patte de serrage
   float cf=smoothstep(.0405,.0412,r.y); cc=mix(cc,vec3(.016),cf); cH+=cf*(.0006+.0003*sin(r.y*2600.)); float vt=smoothstep(.052,.0526,r.y)*(1.-smoothstep(.066,.0666,r.y)); cc=mix(cc,uA,vt*bk*.96); cR=mix(cR,.7,cf); float ps=smoothstep(-.35,-.6,vRn.x); cH+=ps*(1.-cf)*sin(r.y*1900.)*sin(r.z*1900.)*.00016*fd; }
 #endif
 if(vU.x>=0.&&(kd<5.5||kd>6.5)){ vec4 lb=texture2D(uLab,vU); cc=mix(cc,lb.rgb*.80,lb.a); cR=mix(cR,.55,lb.a); cM*=1.-lb.a; cH*=1.-lb.a; cEm+=lb.rgb*lb.a*uNi*.42; }
 diffuseColor.rgb=cc;`;
const BUMP = `{ vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); vec3 gg=sign(dt)*(dFdx(cH)*r1+dFdy(cH)*r2); float lm=length(gg)/max(abs(dt),1e-12); if(lm>1.6) gg*=1.6/lm; normal=normalize(abs(dt)*normal-gg); }`;
const LIGHT = `{ vec3 cp=(uVC*vec4(-vViewPosition,1.)).xyz, cn=normalize((uVC*vec4(normal,0.)).xyz); float s=sunIn(cp), low=smoothstep(.52,.93,cp.y), ao=mix(.24,1.,low)*mix(.55,1.,smoothstep(-.6,.5,cn.y))*mix(1.,.62,smoothstep(-.55,-.1,cp.z)*step(1.0,cp.y));
  if(cp.x<${(L - .04).toFixed(3)}||cp.x>${(RR + .04).toFixed(3)}){ s=1.; ao=1.; }
  reflectedLight.directDiffuse*=s; reflectedLight.directSpecular*=s; reflectedLight.indirectDiffuse*=ao*1.9; reflectedLight.indirectSpecular*=ao*.95; float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.); reflectedLight.indirectDiffuse*=1.+cSh*fr*1.6;
  vec3 l=vec3(${DISP.x.toFixed(3)},${DISP.y.toFixed(3)},${(DISP.z + .02).toFixed(3)})-cp; float d2=dot(l,l); vec3 ln=l/sqrt(d2); float f=max(0.,dot(cn,ln)*.8+.2)*smoothstep(-.05,.3,-ln.z*1.0)/(.010+d2)*.010; reflectedLight.directDiffuse+=diffuseColor.rgb*uScr*f; reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.55,.62,.75)*uNi*.17*(.45+.55*cn.y); diffuseColor.rgb*=cp.x<${(L - .04).toFixed(3)}?1.:.50*low; }\n`;
function mat(U, hand) {
  const m = new T.MeshStandardMaterial({ vertexColors: !hand, roughness: 1, metalness: 0, envMapIntensity: 1, side: T.DoubleSide }); if (hand) m.defines = { ...m.defines, GANT: 1 }; m.P = { value: 0 };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { uP: m.P });
    s.vertexShader = (hand ? 'attribute vec3 aP2,aR; attribute float aQ; uniform float uP; varying vec3 vRs,vRn; varying float vQ;\n' : 'attribute float aK;\n') + 'uniform vec3 uOff; varying vec3 vL,vLn; varying float vK; varying vec2 vU;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vL=position; vLn=normal; ${hand ? 'transformed=mix(position,aP2,uP); vK=9.; vU=vec2(-1.); vRs=aR; vRn=aN; vQ=aQ;' : 'vK=aK; vU=uv;'}`).replace('#include <shadowmap_vertex>', '#ifdef USE_SHADOWMAP\n worldPosition.xyz+=uOff;\n#endif\n#include <shadowmap_vertex>'); if (hand) s.vertexShader = 'attribute vec3 aN;\n' + s.vertexShader;
    s.fragmentShader = (hand ? 'varying vec3 vRs,vRn; varying float vQ;\n' : '') + NOI + SUN + s.fragmentShader.replace('#include <map_fragment>', '').replace('#include <color_fragment>', '#include <color_fragment>\n' + SURF).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=cR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=cM;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=cEm;').replace('#include <lights_fragment_end>', LIGHT + '#include <lights_fragment_end>'); }; m.customProgramCacheKey = () => 'habitacle' + (hand ? 1 : 0); return m;
}
const fmt = t => t > 0 ? `${t / 60 | 0}:${(t % 60).toFixed(3).padStart(6, '0')}` : '-:--.---';

export class Cockpit {
  constructor(world, xc, skin, q) {
    this.w = world; this.q = q; const g = this.o = new T.Group(); g.userData.dyn = true; g.rotation.y = -Math.PI / 2; g.position.set(xc - 1.33, 0, -.36); this.eye = [xc - 1.33, EYE, -.36]; this.junk = [];
    this.lab = tex(labels(), { rep: false, aniso: 8 }); const U = this.U = { uVC: { value: new T.Matrix4() }, uSl: { value: V(0, 1, 0) }, uOff: { value: V(0, 0, 0) }, uScr: { value: V(0, 0, 0) }, uA: { value: V(.5, .02, .02) }, uB: { value: V(.5, .5, .5) }, uNi: { value: 0 }, uRev: { value: 0 }, uRf: { value: 0 }, uDay: { value: q.post ? 4.6 : 1.3 }, uLab: { value: this.lab } };
    const m = this.m = mat(U, false), add = (p, G, mt) => { const o = new T.Mesh(G, mt); o.userData.dyn = true; o.receiveShadow = true; o.frustumCulled = false; p.add(o); this.junk.push(G); return o; }; this.mats = [m]; add(g, cabinGeo(), m);
    // volant sur sa colonne inclinee
    const col = this.col = new T.Group(); col.position.set(0, .792, -.585); col.rotation.x = -.34; g.add(col); const sp = this.sw = new T.Group(); col.add(sp); add(sp, wheelGeo(), m); this.pad = [-1, 1].map(s => { const o = add(sp, paddleGeo(s), m); o.position.set(0, .004, -.026); return o; });
    this.hm = [-1, 1].map(() => mat(U, true)); this.mats.push(...this.hm); this.hand = [-1, 1].map((s, i) => { const G = handGeo(s), R = HAND, tmp = new T.BufferGeometry(); tmp.setAttribute('position', new T.BufferAttribute(R.P, 3)); tmp.setIndex(new T.BufferAttribute(R.ix, 1)); tmp.computeVertexNormals(); G.setAttribute('aN', tmp.attributes.normal); return add(sp, G, this.hm[i]); });
    // avant-bras et bras de combinaison
    const sl = (a, b, l, f, sd) => { const G = new Kit(); G.add(sleeveGeo(a, b, l, f, sd), null, [1, 1, 1], K.SUIT); return G.build(); }; this.fore = [-1, 1].map((s, i) => { const o = add(g, sl(.0290, .041, .27, .0034, i * 2), m); return o; }); this.arm = [-1, 1].map((s, i) => { const o = add(g, sl(.040, .054, .30, .004, 3 + i), m); return o; });
    // ecran
    const c = this.c = canvas(768, 384); this.t = tex(c, { rep: false, aniso: 4 }); const sm = this.sm = new T.MeshStandardMaterial({ color: '#020203', roughness: .16, metalness: 0, emissive: '#ffffff', emissiveMap: this.t, envMapIntensity: .30 }); this.mats.push(sm); const sc = add(g, new T.PlaneGeometry(DISP.w, DISP.h), sm); sc.position.set(DISP.x, DISP.y, DISP.z); sc.rotation.x = DISP.rx; sc.scale.setScalar(DISP.k); sc.translateZ(-.0029); sc.receiveShadow = false;
    // retroviseurs : une seule image de l'arriere, decoupee
    this.rt = new T.WebGLRenderTarget(q.coat ? 768 : 512, q.coat ? 192 : 128, { type: T.HalfFloatType, samples: q.msaa ? 2 : 0 }); this.rt.texture.minFilter = T.LinearFilter; this.rc = new T.PerspectiveCamera(17, 4, .3, 500); const gm = this.gm = new T.MeshBasicMaterial({ map: this.rt.texture, color: '#dfe6ea' }); this.mats.push(gm); this.n = 0; this.on = true;
    const glass = (w, h, u0, u1, v0, v1, r) => { const s = new T.ShapeGeometry(round([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r), 6), P = s.attributes.position, uv = s.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, u1 + (u0 - u1) * (P.getX(i) / w + .5), v0 + (v1 - v0) * (P.getY(i) / h + .5)); return s; };
    const a = add(g, glass(MIR.w, MIR.h, .02, .98, .02, .98, .010), gm); a.position.set(MIR.x, MIR.y, MIR.z); a.rotation.set(MIR.rx, MIR.ry, 0, 'YXZ'); a.translateZ(.0004); a.receiveShadow = false; SIDE.forEach((s, i) => { const b = add(g, glass(.142, .076, i ? .0 : .52, i ? .48 : 1, .0, 1, .014), gm); b.position.set(s.x, s.y, s.z); b.rotation.set(0, s.ry, 0, 'YXZ'); b.translateZ(-.0005); b.receiveShadow = false; });
    this.v = V(0, 0, 0); this.M = new T.Matrix4(); this.st = 0; this.gear = 1; this.sh = [0, 0]; this.lastD = 0; this.dress(skin); world.night.wrap(g);
  }
  dress(s) {
    this.U.uA.value.set(...lin(s.a)); this.U.uB.value.set(...lin(s.b));
  }
  // volant, mains, bras, diodes : chaque image
  update(dt, c, cam) {
    const tg = Math.sign(c.steer) * 1.75 * (Math.min(1, Math.abs(c.steer) / .5)) ** .72; this.st += (tg - this.st) * Math.min(1, dt ? dt * 20 : 0); const sh = this.sw; sh.rotation.z = -this.st;
    if (c.gear !== this.gear) { const u = c.gear > this.gear ? 1 : 0; this.gear = c.gear; this.sh[u] = 1; } for (const i of [0, 1]) { this.sh[i] = Math.max(0, this.sh[i] - dt * 4.2); const e = Math.sin(Math.min(1, this.sh[i] * 1.25) * Math.PI) * .9; this.pad[i].rotation.y = (i ? 1 : -1) * -.12 * e; this.hm[i].P.value = Math.max(0, e); }
    this.col.updateMatrix(); sh.updateMatrix(); this.M.multiplyMatrices(this.col.matrix, sh.matrix); for (const i of [0, 1]) this.limb(i);
    const g = this.o, U = this.U; g.updateWorldMatrix(true, false); U.uVC.value.copy(g.matrixWorld).invert(); const s = this.w.light.position, t = this.w.light.target.position; this.v.set(s.x - t.x, s.y - t.y, s.z - t.z).normalize(); U.uOff.value.copy(this.v).multiplyScalar(4); U.uSl.value.copy(this.v).transformDirection(U.uVC.value); U.uVC.value.multiply(cam.matrixWorld);
    const nt = this.w.nt; U.uNi.value = nt; const r = cl((c.rpm - 3600) / 4000, 0, 1), fl = c.rpm > 7750; U.uRev.value = r * 1.02; U.uRf.value = fl && (performance.now() / 70 | 0) % 2 ? 1 : 0; this.sm.emissiveIntensity = .95 - .55 * nt; const k = .16 + 1.3 * nt; U.uScr.value.set(k * .75 + (fl ? .1 : r > .7 ? .25 : 0) * nt, k * .9, k + (U.uRf.value ? .8 * nt : 0));
  }
  limb(i) {
    const s = i ? 1 : -1, u = this.hand[i].geometry.userData, w = this.v.copy(u.wrist).applyMatrix4(this.M), W = this.W ||= V(0, 0, 0), S = this.S ||= V(0, 0, 0), E = this.E ||= V(0, 0, 0), D = this.D ||= V(0, 0, 0); W.copy(w); D.copy(u.dir).transformDirection(this.M); W.addScaledVector(D, -.012); S.set(s * .20, .86, .06); const a = .285, b = .27, L_ = Math.min(a + b - .004, W.distanceTo(S)), x = (b * b - a * a + L_ * L_) / (2 * L_), h = Math.sqrt(Math.max(0, b * b - x * x)); D.subVectors(S, W).normalize(); E.set(s * .55, -1, .15); E.addScaledVector(D, -E.dot(D)).normalize().multiplyScalar(h).addScaledVector(D, x).add(W);
    const f = this.fore[i], r = this.arm[i]; f.position.copy(W); f.up.set(0, 1, 0); this.aim(f, E); r.position.copy(E); this.aim(r, S);
  }
  aim(o, p) { const m = this.am ||= new T.Matrix4(); m.lookAt(p, o.position, o.up); o.quaternion.setFromRotationMatrix(m); }
  // ecran : vingt fois par seconde au plus. i : informations de course
  screen(c, i, now) {
    if (now - this.lastD < 50) return; this.lastD = now; const x = this.c.getContext('2d'), F = (s, w = 700) => `${w} ${s}px "Saira Condensed","Arial Narrow",Arial`, tx = (t, a, b, s, col = '#fff', al = 'left', w = 700) => { x.font = F(s, w); x.fillStyle = col; x.textAlign = al; x.fillText(t, a, b); }; x.textBaseline = 'alphabetic'; x.fillStyle = '#04060a'; x.fillRect(0, 0, 768, 384);
    // compte-tours
    const r = cl(c.rpm / 8500, 0, 1), n = 60; for (let k = 0; k < n; k++) { const u = k / n, on = u < r; x.fillStyle = on ? u > .90 ? '#ff2a1c' : u > .78 ? '#ffb400' : '#e9edf0' : '#1a2028'; x.fillRect(16 + k * 12.3, 14, 9.5, 34 - 10 * (1 - u)); } for (let k = 1; k <= 8; k++) tx(k, 16 + k / 8.5 * 738, 68, 18, k > 6 ? '#ff6a55' : '#8f9aa5', 'center', 600);
    // rapport au centre, vitesse a gauche
    x.fillStyle = c.rpm > 7750 ? '#d3170f' : '#0d1218'; x.beginPath(); x.roundRect(300, 84, 168, 206, 12); x.fill(); x.strokeStyle = '#38424d'; x.lineWidth = 2; x.stroke(); tx(c.gear < 0 ? 'R' : c.gear, 384, 262, 210, '#fff', 'center', 700); tx(String(Math.abs(c.vx * 3.6) | 0), 284, 184, 128, '#fff', 'right'); tx('km/h', 284, 214, 28, '#8f9aa5', 'right', 600);
    // gaz et frein
    for (const [a, v, col] of [[24, c.thr, '#22c55e'], [48, c.brk, '#ef2b1f']]) { x.fillStyle = '#1a2028'; x.fillRect(a, 96, 16, 112); x.fillStyle = col; const h = 112 * cl(v || 0, 0, 1); x.fillRect(a, 208 - h, 16, h); }
    // chronos a droite
    const g = i.gap; for (const [k, t, v, z, col] of [[0, 'TOUR', fmt(c.lap < 0 ? 0 : c.lapT), 52, c.valid === false ? '#ff6a55' : '#ffd23c'], [1, 'DERN.', fmt(c.last), 44, '#fff'], [2, 'MEIL.', fmt(c.best), 44, '#c58bff'], [3, 'ÉCART', g === null ? '--.--' : (g > 0 ? '+' : '−') + Math.abs(g).toFixed(2), 48, g === null ? '#5b6570' : g > 0 ? '#ff6a55' : '#35d873']]) { const y = 122 + k * 52; tx(t, 486, y - 4, 24, '#8f9aa5', 'left', 600); tx(v, 754, y, z, col, 'right'); }
    // bandeau bas
    const B = [[16, 118, i.pos ? 'POSITION' : 'SÉANCE', i.pos || 'ESSAI', '#fff'], [142, 150, i.lapN[0], i.lapN[1], '#fff'], [484, 130, 'CARBURANT', i.fuel, i.low ? '#ff6a55' : '#fff'], [622, 130, 'AIDE', i.aid, '#5cc8ff']]; for (const [a, w, t, v, col] of B) { x.fillStyle = '#10161d'; x.beginPath(); x.roundRect(a, 304, w, 68, 8); x.fill(); tx(t, a + w / 2, 325, 18, '#8f9aa5', 'center', 600); tx(v, a + w / 2, 364, 42, col, 'center'); }
    // pneus
    const d = c.dmg, col = w => { const t = d?.tyre?.[w]; return t > 1 ? '#5b1010' : t === 1 ? '#ff2a1c' : '#2fbf5f'; }; for (const [w, a, b] of [[0, 346, 304], [1, 402, 304], [2, 346, 341], [3, 402, 341]]) { x.fillStyle = col(w); x.beginPath(); x.roundRect(a, b, 20, 31, 4); x.fill(); } x.fillStyle = '#26303a'; x.fillRect(374, 308, 20, 60);
    const wr = i.warn; if (wr) { x.fillStyle = wr[1]; x.fillRect(0, 74, 768, 6); x.fillRect(0, 294, 768, 5); x.beginPath(); x.roundRect(16, 222, 270, 62, 8); x.fill(); tx(wr[0], 151, 263, 34, wr[2] || '#fff', 'center'); } this.t.needsUpdate = true;
  }
  // image de l'arriere ; every : une image sur combien
  mirror(R, scene, car, every, hide) {
    if (!this.on) return; if (this.n++ % every) return; const rc = this.rc, v = this.v; if (rc.coordinateSystem !== R.coordinateSystem) { rc.coordinateSystem = R.coordinateSystem; } car.updateWorldMatrix(true, false); rc.position.copy(v.set(-2.30, 1.18, 0).applyMatrix4(car.matrixWorld)); rc.up.set(0, 1, 0).transformDirection(car.matrixWorld); rc.lookAt(v.set(-40, .1, 0).applyMatrix4(car.matrixWorld)); rc.updateMatrixWorld();
    const was = hide.map(o => o.visible); hide.forEach(o => o.visible = false); const tm = R.toneMapping, sa = R.shadowMap.autoUpdate, rt = R.getRenderTarget(); R.toneMapping = T.NoToneMapping; R.shadowMap.autoUpdate = false; R.setRenderTarget(this.rt); R.render(scene, rc); R.setRenderTarget(rt); R.toneMapping = tm; R.shadowMap.autoUpdate = sa; hide.forEach((o, i) => o.visible = was[i]);
  }
  dispose() { this.junk.forEach(g => g.dispose()); this.mats.forEach(m => m.dispose()); this.lab.dispose(); this.t.dispose(); this.rt.dispose(); }
}

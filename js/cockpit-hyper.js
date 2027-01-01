// Habitacle de l'hypercar : position presque couchee, parois en carbone, volant rectangulaire avec l'ecran au milieu, ecran de camera arriere.
// Meme repere que cockpit.js : oeil du pilote en (0, EYE, 0), x vers la droite, y vers le haut, z vers l'arriere. Metres.
import * as T from '../vendor/three.module.js';
import { Kit, K, V, at, round, slab, box, turn, tube, panel, labUV, BLK } from './cockpit.js';
const DK = [.020, .020, .022], GR = [.055, .057, .062], ALU = [.52, .53, .55], CX = .21, L = -.33, RR = .75, lin = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
const SCR = { x: 0, y: .012, w: .132, h: .066 };
const BTN = [ // x, y, rayon, couleur, texte
  [-.089, .050, .0058, '#e8b400', 'STANDS'], [-.089, .0265, .0058, '#1d6fd1', 'RADIO'], [-.089, .003, .0058, '#e7e7e2', 'TC +'], [-.089, -.0205, .0058, '#e7e7e2', 'TC −'], [-.089, -.044, .0058, '#17a34a', 'BOISSON'],
  [.089, .050, .0058, '#d3201a', 'NEUTRE'], [.089, .0265, .0058, '#e7e7e2', 'APPEL'], [.089, .003, .0058, '#e8671a', 'RÉCUP +'], [.089, -.0205, .0058, '#e8671a', 'RÉCUP −'], [.089, -.044, .0058, '#1d9fd1', 'PLUIE'],
  [-.030, -.036, .0055, '#15171a', 'PAGE'], [.030, -.036, .0055, '#15171a', 'OK']];
const KNOB = [[-.058, -.057, .0120, 'HYBRIDE', '#2fd0ff'], [0, -.064, .0130, 'MOTEUR', '#e7e7e2'], [.058, -.057, .0120, 'FREINS', '#ff6a4a']];
const PIL = [[[-.33, .77, -.46], [-.115, 1.03, -.17]], [[.75, .77, -.46], [.535, 1.03, -.17]]];
export const HY = { EYE: .905, L, RR, ROOF: 1.045, HDR: -.17, PIL, BELT: .775, CUT: .44, low: [.42, .78], BTN, KNOB, LOGO: .050, LAB: [17, 18],
  DISP: { x: 0, y: .715, z: -.50, rx: -.28, w: SCR.w, h: SCR.h, k: 1 }, MIR: { x: .275, y: .793, z: -.60, w: .190, h: .0475, rx: -.10, ry: -.42 }, SIDE: [{ x: -.565, y: .805, z: -.80, ry: .42 }, { x: .985, y: .805, z: -.80, ry: -.80 }],
  col: [0, .703, -.50, -.28], turn: 1.5, grip: [.141, -.010, .002], pad: [0, .004, -.030], sh: [.19, .73, .07], rc: [-2.52, .95], cabin: () => cabinHyper(), wheel: () => wheelHyper(), paddle: s => paddleHyper(s) };
// bas du pare-brise, vu de dessus
const cz = x => -(.44 + .62 * Math.max(0, 1 - Math.abs((x - CX) / .545) ** 2.6) ** .55), zi = x => Math.max(-.60, cz(x) + .03);
function sheetGeo(n, m, f) { const P = [], I = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) P.push(...f(i / n, j / m)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
const poly = (Q, t) => { const u = t * (Q.length - 1), k = Math.min(Q.length - 2, u | 0), f = u - k; return Q[k].map((v, i) => v + (Q[k + 1][i] - v) * f); };

export function wheelHyper() {
  const G = new Kit(), half = [[0, .084], [.070, .084], [.118, .080], [.131, .066], [.120, .050], [.104, .044], [.101, .030], [.101, -.034], [.104, -.048], [.120, -.056], [.128, -.072], [.112, -.084], [.060, -.090]], P = [...half, [0, -.090], ...half.slice(1).reverse().map(p => [-p[0], p[1]])];
  // facade en carbone, percee pour l'ecran
  G.add(slab(round(P.slice().reverse(), .007), .010, .0016, [round([[-SCR.w / 2 - .001, SCR.y - SCR.h / 2 - .001], [-SCR.w / 2 - .001, SCR.y + SCR.h / 2 + .001], [SCR.w / 2 + .001, SCR.y + SCR.h / 2 + .001], [SCR.w / 2 + .001, SCR.y - SCR.h / 2 - .001]], .003)]), null, DK, K.CARB, (x, y, z, a, b, n) => n > .5 ? labUV(x, y) : null);
  // boitier electronique et cadre de l'ecran
  G.add(slab(round([[-.094, -.074], [.094, -.074], [.098, .070], [-.098, .070]], .012), .030, .004), at(0, 0, -.021), [.018, .018, .020], K.PLA); { const a = SCR.w / 2 + .0055, b = SCR.h / 2 + .0050, c = SCR.w / 2, d = SCR.h / 2, y = SCR.y; G.add(slab(round([[-a, y - b], [a, y - b], [a, y + b], [-a, y + b]], .005), .0042, .0010, [round([[-c, y - d], [-c, y + d], [c, y + d], [c, y - d]], .002)]), at(0, 0, .0062), [.05, .05, .055], K.METAL); }
  for (const s of [-1, 1]) for (const y of [-.060, .058]) G.add(turn([[0, .0010], [.0013, .0010], [.0014, .0019], [.0025, .0019], [.0028, 0]].reverse(), 10), at(s * .106, y, .0052), ALU, K.METAL);
  // rampe de diodes au-dessus, deux colonnes de temoins sur les cotes
  G.add(slab(round([[-.066, .0545], [.066, .0545], [.064, .0665], [-.064, .0665]], .004), .0050, .0012), at(0, 0, .0062), [.010, .010, .011], K.PLA); for (let i = 0; i < 16; i++) { const x = -.0563 + i * .0075; G.add(turn([[0, .0018], [.0016, .0016], [.0027, .0007], [.0028, 0]].reverse(), 12), at(x, .0605, .0087), [1, 1, 1], K.LED, () => [i / 16, 0]); } for (const s of [-1, 1]) for (let i = 0; i < 3; i++) G.add(box(.0042, .0090, .0016, .0012, .0005), at(s * .0755, .030 - i * .018, .0060), i === 1 ? [.05, .35, 1] : [.05, .9, .25], K.LED, () => [2, i === 1 ? .9 : .35]);
  // poignees fermees, gainees, avec creux pour le pouce
  const grip = s => [[.112, .078, -.002], [.128, .070, 0], [.1385, .048, .002], [.1425, .018, .002], [.1425, -.016, .002], [.1375, -.046, .002], [.126, -.068, 0], [.110, -.080, -.002]].map(([x, y, z]) => [x * s, y, z]), sec = (t, a) => { const u = Math.abs(t - .5) * 2, g = 1 - .30 * u ** 3, c = .0006 * Math.cos(t * 260) * (u < .7 ? 1 : 0), r = (.0158 + .0016 * Math.cos(t * 12.57)) * g; return [r + c, r * 1.16 + c]; };
  for (const s of [-1, 1]) { G.add(tube(grip(s), sec, 70, 18), null, [.016, .016, .017], K.RUB); const c = new T.CatmullRomCurve3(grip(s).map(p => V(...p)), false, 'centripetal'); for (let i = 12; i < 59; i++) { const q = c.getPointAt(i / 70), t = c.getTangentAt(i / 70), a = Math.atan2(t.y, t.x), g = new T.CapsuleGeometry(.00055, .0036, 2, 5); g.rotateZ(Math.PI / 2); G.add(g, at(q.x - s * .0112, q.y, q.z + .0122, 0, 0, a + (i % 2 ? .55 : -.55)), [.05, .30, .42], K.FAB); } }
  // boutons avec garde
  for (const [x, y, r, col] of BTN) { G.add(turn([[r + .0028, 0], [r + .0028, .0036], [r + .0018, .0048], [r + .0004, .0048], [r + .0003, .0016]], 20), at(x, y, .0046), [.07, .07, .075], K.METAL); G.add(turn([[0, .0064], [r * .5, .0062], [r * .88, .0056], [r, .0038], [r, 0]].reverse(), 18), at(x, y, .0046), lin(col), K.RUB); }
  // molettes de facade, puis molettes de pouce sur la tranche
  for (const [x, y, r, , col] of KNOB) { const s = new T.Shape(), n = 72; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, q = r * (i % 6 < 3 ? 1 : .90); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } G.add(slab(s, .0120, .0010), at(x, y, .0112), [.035, .035, .038], K.METAL); G.add(turn([[0, .0014], [r * .62, .0014], [r * .70, 0]].reverse(), 20), at(x, y, .0168), lin(col).map(v => v * .55), K.PAINT); const a = x * 11 + .4; G.add(box(.0018, r * .8, .0012, .0004, .0003), at(x + Math.sin(a) * r * .40, y + Math.cos(a) * r * .40, .0186, 0, 0, -a), [.85, .85, .83], K.RUB); }
  for (const s of [-1, 1]) for (const [y, c] of [[.071, [.55, .40, .02]], [-.075, [.02, .30, .45]]]) { const g = new T.CylinderGeometry(.0075, .0075, .0075, 22); G.add(g, at(s * .096, y, .0055), c, K.RUB); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28; G.add(box(.0011, .0078, .0011, .0003, .0002), at(s * .096 + Math.cos(a) * .0075, y, .0055 + Math.sin(a) * .0075), [.02, .02, .02], K.RUB); } }
  // colonne et declencheur rapide
  G.add(turn([[.036, -.052], [.038, -.048], [.038, -.041], [.030, -.037]].reverse(), 28), null, [.05, .22, .42], K.METAL); G.add(turn([[.026, -.34], [.026, -.05]].reverse(), 20), null, DK, K.CARB); return G.build();
}
// deux palettes de chaque cote : rapports en haut, embrayage et puissance electrique en bas
export function paddleHyper(s) {
  const G = new Kit(), m = P => s > 0 ? P : P.map(([x, y]) => [-x, y]).reverse(); G.add(slab(round(m([[.030, -.006], [.090, -.012], [.124, .006], [.130, .042], [.104, .050], [.030, .030]]), .008), .0030, .0008), null, DK, K.CARB); G.add(slab(round(m([[.030, -.044], [.096, -.058], [.122, -.050], [.120, -.022], [.090, -.018], [.030, -.014]]), .008), .0030, .0008), at(0, 0, -.006), [.06, .10, .12], K.CARB); G.add(box(.022, .060, .012, .003), at(s * .034, 0, .004), GR, K.METAL); return G.build();
}

export function cabinHyper() {
  const G = new Kit(), { MIR, SIDE, ROOF, HDR } = HY, n = 72, X = u => L + (RR - L) * u, bar = (a, b, r, c = [.016, .016, .017], k = K.SUEDE, q = 2) => G.add(tube(new T.LineCurve3(V(...a), V(...b)), r, q, 12), null, c, k);
  // tablette sous le pare-brise, mate pour eviter les reflets, puis facade en carbone
  const hump = x => .012 * Math.exp(-((x / .17) ** 4)); G.add(sheetGeo(n, 7, (u, v) => { const x = X(u), a = cz(x), b = zi(x), t = Math.min(1, v * 7 / 6), z = a + (b - a) * t, y = .728 + .020 * Math.sin(Math.min(1, t * 1.15) * 1.5708) + hump(x) * t * t; return v > .9 ? [x, y - .006, z + .010] : [x, y, z]; }), null, [.018, .018, .019], K.SUEDE);
  G.add(sheetGeo(n, 8, (u, v) => { const x = X(u), b = zi(x), [y, z] = poly([[.742, .010], [.728, .014], [.690, .008], [.60, -.035], [.46, -.10]], v); return [x, y + hump(x) * (1 - v), b + z]; }), null, DK, K.CARB);
  for (let i = 0; i < 76; i++) { const x = L + .04 + i * .0135; if (x > RR - .03) break; const g = new T.CapsuleGeometry(.0007, .0055, 2, 5); g.rotateZ(Math.PI / 2); G.add(g, at(x, .7495 + hump(x), zi(x) - .008), [.05, .30, .42], K.FAB); }
  // ecran de la camera arriere : il n'y a pas de lunette
  const R = at(MIR.x, MIR.y, MIR.z, MIR.rx, MIR.ry); { const a = MIR.w / 2 + .008, b = MIR.h / 2 + .007; G.add(slab(round([[-a, -b], [a, -b], [a, b], [-a, b]], .006), .018, .003), R.clone().multiply(at(0, 0, -.0095)), [.016, .016, .017], K.PLA); for (const s of [-1, 1]) for (const t of [-1, 1]) G.add(turn([[0, .0006], [.0016, .0006], [.0020, 0]].reverse(), 8), R.clone().multiply(at(s * (a - .004), t * (b - .0035), 0)), ALU, K.METAL); bar([MIR.x, MIR.y - .02, MIR.z - .012], [MIR.x + .01, .735, MIR.z - .03], .009, GR, K.METAL); }
  // panneau des drapeaux, a gauche
  { const A = at(-.165, .785, -.60, -.10, .34); G.add(box(.074, .026, .016, .004), A.clone().multiply(at(0, 0, -.009)), [.014, .014, .015], K.PLA); [[.05, .9, .2], [.95, .62, .02], [.05, .25, 1]].forEach((c, i) => G.add(box(.018, .014, .002, .002, .0006), A.clone().multiply(at(-.0225 + i * .0225, 0, .0006)), c, K.LED, () => [2, i ? .08 : .8])); bar([-.165, .775, -.61], [-.165, .735, -.63], .006, GR, K.METAL); }
  // tunnel central et panneau d'interrupteurs incline vers le pilote
  G.add(slab(round([[-.9, -.16], [.55, -.16], [.55, .02], [-.30, .04], [-.62, .02], [-.9, 0]], .02), .26, .008), at(.335, .585, 0, 0, -Math.PI / 2), DK, K.CARB); panel(G, { x: .325, y: .668, z: -.455, rx: -.98, ry: -.30 });
  // montants fins du pare-brise, bords de toit, traverse
  for (const [i, s] of [[0, 1], [1, -1]]) { const [a, b] = PIL[i], w = i ? RR : L; G.add(tube([[a[0] - s * .004, .70, a[2] - .03], a, [(a[0] + b[0]) / 2 - s * .018, (a[1] + b[1]) / 2 + .006, (a[2] + b[2]) / 2], b, [b[0] + s * .01, b[1] + .004, b[2] + .10]], () => [.012, .020], 24, 14), null, DK, K.CARB); bar([b[0] - s * .004, b[1] - .006, b[2] + .04], [b[0] - s * .010, b[1] - .012, .62], [.022, .022, .022] && .024, DK, K.CARB);
    // porte : panneau en carbone, garniture, sangle, poignee de secours, filet
    G.add(slab(round([[-.62, .34], [.56, .34], [.56, .785], [-.44, .775], [-.62, .735]], .02), .014, .003), at(w - s * .012, 0, 0, 0, -Math.PI / 2), DK, K.CARB); bar([w - s * .004, .783, -.45], [w - s * .004, .790, .55], .017); G.add(slab(round([[-.30, .50], [.30, .50], [.34, .66], [-.26, .68]], .03), .030, .010, [], 3), at(w + s * .006, 0, 0, 0, -Math.PI / 2), [.020, .020, .021], K.SUEDE);
    G.add(tube([[w + s * .012, .735, -.36], [w + s * .040, .728, -.31], [w + s * .040, .722, -.20], [w + s * .012, .716, -.15]], () => [.0022, .011], 24, 10), null, [.42, .012, .012], K.FAB); for (const z of [-.37, -.14]) G.add(turn([[0, .003], [.006, .003], [.008, 0]].reverse(), 12), at(w + s * .004, .725, z, 0, s * Math.PI / 2), ALU, K.METAL);
    // aerateur a rotule au pied du montant
    const x = w + s * .085, M = at(x, .705, zi(x) + .022, -.05, s * .5); G.add(turn([[.026, -.01], [.030, .002], [.028, .007], [.024, .007], [.022, 0], [.022, -.02]], 30), M, [.03, .03, .033], K.METAL); G.add(turn([[0, -.018], [.023, -.018]].reverse(), 20), M, [.003, .003, .003], K.PLA); for (let k = -1; k <= 1; k++) G.add(box(Math.sqrt(.022 ** 2 - (k * .0115) ** 2) * 2, .0013, .012, .0005, .0003), M.clone().multiply(at(0, k * .0115, -.002, .3)), [.02, .02, .022], K.PLA); }
  bar([PIL[0][1][0], ROOF - .006, HDR + .03], [PIL[1][1][0], ROOF - .006, HDR + .03], .020, DK, K.CARB);
  G.add(sheetGeo(18, 10, (u, v) => { const x = -.20 + .82 * u, e = (x - CX) / .41; return [x, ROOF + .012 - .050 * e * e, HDR + .01 + v * .85]; }), null, [.018, .018, .020], K.CARB); for (const z of [.02, .22]) bar([-.10, ROOF - .012, HDR + z + .1], [.52, ROOF - .012, HDR + z + .1], .010, DK, K.CARB);
  // commandes de secours a gauche : extincteur et coupe-circuit
  { const M = at(L + .050, .690, -.455, -.2, .75); G.add(box(.062, .050, .006, .005), M, DK, K.CARB); G.add(new T.TorusGeometry(.0100, .0020, 8, 22), M.clone().multiply(at(-.013, 0, .012, .5)), [.60, .02, .02], K.PAINT); G.add(turn([[.0045, 0], [.0045, .010], [0, .010]], 12), M.clone().multiply(at(-.013, .008, .003)), ALU, K.METAL); G.add(turn([[0, .014], [.0075, .014], [.0092, .0125], [.0095, .008], [.006, .006], [.006, 0]].reverse(), 22), M.clone().multiply(at(.016, 0, .003)), [.55, .42, .02], K.PAINT); }
  // jambes presque a l'horizontale, genoux sous le volant, plancher sombre
  for (const s of [-1, 1]) G.add(tube([[s * .10, .50, .02], [s * .115, .57, -.22], [s * .115, .585, -.42], [s * .10, .52, -.66], [s * .09, .44, -.92]], t => { const r = .078 - .030 * t; return [r, r]; }, 30, 16), null, [.035, .036, .041], K.FAB);
  G.add(box(RR - L + .1, 1.7, .02), at((L + RR) / 2, .36, -.45, -Math.PI / 2), BLK, K.PLA);
  // essuie-glace, au repos au milieu du pare-brise
  G.add(tube([[.25, .735, -1.075], [.215, .825, -.90], [.18, .925, -.66], [.16, .985, -.50]], t => { const r = .008 - .004 * t; return [r, r * .7]; }, 24, 8), null, [.012, .012, .012], K.PLA);
  // retroviseurs exterieurs
  for (const s of [-1, 1]) { const m = SIDE[s < 0 ? 0 : 1], A = at(m.x, m.y, m.z, 0, m.ry); G.add(slab(round([[-.078, -.042], [.078, -.042], [.082, .042], [-.082, .042]], .020), .05, .012, [], 4), A.clone().multiply(at(0, 0, -.0265)), [.02, .02, .022], K.CARB); bar([m.x - s * .01, m.y - .03, m.z - .02], [m.x - s * .07, .58, m.z - .05], .011, DK, K.CARB); }
  return G.build();
}

// navsim.js — Mode « Batailles navales » : carte, simulation et intelligence des flottes. Aucun dessin ici.
// La simulation avance par pas fixes (20 par seconde) avec un générateur aléatoire à graine : même graine et mêmes
// placements = même bataille.

import { TICK_RATE, DT, CELL, D_LAND, D_SHOAL, D_MID, D_DEEP, TROOPS, WEAPONS, SHIPS, SZ, simDef, CIVS, ROSTERS, DOCTRINES, ERAS, LEVELS, NAV_DIFF, CREW_SUB,
  stanceOf, melee, ranged, troopCount, makeRng } from './navdata.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
export const needDepth = d => (d.draft === 0 ? D_SHOAL : d.draft === 1 ? D_MID : D_DEEP);
export const MAPK = 0.72;
// Civilisations chinoises (stratagèmes de l'adaptation, flèches incendiaires).
const CN = ['wu', 'chine', 'qin', 'hann', 'zhao', 'wei', 'yan', 'chu', 'qi'];
// Améliorations de l'arbre de campagne (en %), pour les navires d'origine du joueur seulement.
const U = (B, s, k) => (s.origTeam === 0 && B.params.up ? (B.params.up[k] || 0) / 100 : 0);   // réduction des cartes (voir buildMap)

// =================================================================================================================
// CARTE
// =================================================================================================================
function noise2(seed) {
  const R = makeRng(seed), P = new Float32Array(512);
  for (let i = 0; i < 512; i++) P[i] = R();
  const h = (x, y) => P[((x * 73856093) ^ (y * 19349663)) & 511];
  const sm = t => t * t * (3 - 2 * t);
  const v = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; };
  return (x, y, oct = 4) => { let s = 0, amp = 1, f = 1, n = 0; for (let o = 0; o < oct; o++) { s += v(x * f, y * f) * amp; n += amp; amp *= 0.5; f *= 2; } return s / n; };
}

// Construit la carte d'une bataille : profondeurs, roseaux, forts, chaînes.
export function buildMap(cfg) {
  const w = cfg.w, h = cfg.h, gw = Math.ceil(w / CELL), gh = Math.ceil(h / CELL), seed = cfg.seed || 1;
  const R = makeRng(seed * 7 + 3), N = noise2(seed);
  const land = new Float32Array(gw * gh);   // > 0 = terre
  const kind = cfg.kind || 'mer';
  const blobs = [];
  const addBlob = (x, y, r, k = 1) => blobs.push({ x, y, r, k });
  const zoneW = w * 0.26;
  const freeX = x => x > zoneW + 40 && x < w - zoneW - 40;
  // Îles et rochers placés au hasard hors des zones de départ.
  const islands = (n, rmin, rmax, margin = 80) => { for (let i = 0; i < n; i++) { let tries = 0; while (tries++ < 40) {
    const x = zoneW + 60 + R() * (w - 2 * zoneW - 120), y = margin + R() * (h - 2 * margin), r = rmin + R() * (rmax - rmin);
    if (blobs.every(b => Math.hypot(b.x - x, b.y - y) > b.r + r + 70)) { addBlob(x, y, r); break; } } } };
  const rocks = n => { for (let i = 0; i < n; i++) { const x = zoneW + 30 + R() * (w - 2 * zoneW - 60), y = 50 + R() * (h - 100); addBlob(x, y, 6 + R() * 9, 1.4); } };
  let bankTop = null, bankBot = null;      // rives (fleuves) : fonction x → y
  const shoalPatches = [];
  const reeds = [];
  switch (kind) {
    case 'nil': case 'riviere': case 'fleuve': case 'cataracte': {
      const half = kind === 'riviere' ? h * 0.36 : kind === 'fleuve' ? h * 0.42 : h * 0.4;
      bankTop = x => h / 2 - half + (N(x / 260, 1.3) - 0.5) * h * 0.18;
      bankBot = x => h / 2 + half + (N(x / 260, 7.7) - 0.5) * h * 0.18;
      if (kind === 'cataracte') rocks(22);
      else if (kind !== 'fleuve') { islands(R() < 0.5 ? 1 : 2, 20, 38, h * 0.3); rocks(4); }
      else { islands(2, 26, 50, h * 0.28); rocks(3); }
      if (cfg.reeds || kind === 'nil') for (let i = 0; i < 6; i++) reeds.push({ x: zoneW + R() * (w - 2 * zoneW), y: R() < 0.5 ? 0.18 : 0.82, r: 50 + R() * 50 });
      break;
    }
    case 'delta': {
      bankTop = x => (x < w * 0.55 ? h * 0.2 + (N(x / 200, 2) - 0.5) * 60 : h * 0.2 - (x - w * 0.55) * 0.55 + (N(x / 200, 2) - 0.5) * 60);
      bankBot = x => (x < w * 0.55 ? h * 0.8 + (N(x / 200, 5) - 0.5) * 60 : h * 0.8 + (x - w * 0.55) * 0.55 + (N(x / 200, 5) - 0.5) * 60);
      shoalPatches.push({ x: w * 0.55, y: h * 0.22, r: 70 }, { x: w * 0.55, y: h * 0.78, r: 70 });
      rocks(3);
      for (let i = 0; i < 5; i++) reeds.push({ x: w * 0.1 + R() * w * 0.4, y: R() < 0.5 ? 0.25 : 0.75, r: 50 + R() * 40 });
      break;
    }
    case 'detroit': {   // Salamine, Bosphore : deux masses de terre resserrent le passage au centre
      addBlob(w * 0.5, -h * 0.05, h * 0.38); addBlob(w * 0.5, h * 1.05, h * 0.38);
      addBlob(w * 0.36, -h * 0.02, h * 0.22); addBlob(w * 0.64, h * 1.02, h * 0.22);
      islands(1, 30, 45, h * 0.42); rocks(5);
      break;
    }
    case 'golfe': { bankTop = x => h * 0.1 + (N(x / 300, 3) - 0.5) * 90; bankBot = x => h * 0.9 + (N(x / 300, 9) - 0.5) * 90; islands(1, 25, 40); rocks(4); break; }
    case 'port': {
      addBlob(w * 0.5, -h * 0.25, h * 0.4); addBlob(w * 0.5, h * 1.25, h * 0.4);
      addBlob(w * 0.08, h * 0.08, h * 0.2); addBlob(w * 0.08, h * 0.92, h * 0.2);
      addBlob(w * 0.92, h * 0.12, h * 0.25); addBlob(w * 0.92, h * 0.88, h * 0.25);
      islands(1, 30, 50, h * 0.35); rocks(4);
      break;
    }
    case 'baie': { bankTop = x => h * 0.06 + (N(x / 300, 3) - 0.5) * 70; islands(cfg.islands || 2, 25, 55); rocks(6); break; }
    case 'cote': { bankTop = x => h * 0.12 + (N(x / 260, 3) - 0.5) * 120; islands(cfg.islands || 3, 18, 40); rocks(8); break; }
    case 'fjord': {
      bankTop = x => h * 0.16 + (N(x / 160, 3) - 0.5) * h * 0.3;
      bankBot = x => h * 0.84 + (N(x / 160, 8) - 0.5) * h * 0.3;
      islands(2, 20, 40, h * 0.3); rocks(7);
      break;
    }
    case 'estuaire': { bankTop = x => h * 0.08 + (N(x / 260, 3) - 0.5) * 80 + Math.max(0, (w * 0.4 - x)) * 0.35; bankBot = x => h * 0.92 + (N(x / 260, 4) - 0.5) * 80 - Math.max(0, (w * 0.4 - x)) * 0.35; rocks(3); break; }
    case 'archipel': { islands(cfg.islands || 9, 25, 60, 70); rocks(10); break; }
    default: { islands(cfg.islands || 2, 25, 60); rocks(5); }
  }
  for (let i = 0; i < (cfg.shoals || 0); i++) shoalPatches.push({ x: zoneW + 80 + R() * (w - 2 * zoneW - 160), y: 90 + R() * (h - 180), r: 50 + R() * 60 });
  // Rasterisation : terre
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    const x = (gx + 0.5) * CELL, y = (gy + 0.5) * CELL;
    let v = -1;
    if (bankTop && y < bankTop(x)) v = Math.max(v, (bankTop(x) - y) / 20);
    if (bankBot && y > bankBot(x)) v = Math.max(v, (y - bankBot(x)) / 20);
    for (const b of blobs) {
      const n = (N(x / 55 + b.x, y / 55 + b.y, 3) - 0.5) * b.r * 0.7 * b.k;
      const d = Math.hypot(x - b.x, y - b.y) - b.r - n;
      if (d < 0) v = Math.max(v, -d / 20);
    }
    land[gy * gw + gx] = v;
  }
  // Les zones de départ restent navigables (on écarte la terre trop proche du milieu de chaque zone).
  const depth = new Uint8Array(gw * gh);
  const isLand = i => land[i] > 0;
  // Distance à la terre (en cases), parcours en largeur.
  const dist = new Int16Array(gw * gh).fill(999);
  const q = [];
  for (let i = 0; i < gw * gh; i++) if (isLand(i)) { dist[i] = 0; q.push(i); }
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi], x = i % gw, y = (i / gw) | 0, d = dist[i] + 1;
    if (x > 0 && dist[i - 1] > d) { dist[i - 1] = d; q.push(i - 1); }
    if (x < gw - 1 && dist[i + 1] > d) { dist[i + 1] = d; q.push(i + 1); }
    if (y > 0 && dist[i - gw] > d) { dist[i - gw] = d; q.push(i - gw); }
    if (y < gh - 1 && dist[i + gw] > d) { dist[i + gw] = d; q.push(i + gw); }
  }
  for (let i = 0; i < gw * gh; i++) {
    const d = dist[i];
    depth[i] = d === 0 ? D_LAND : d <= 2 ? D_SHOAL : d <= 4 ? D_MID : D_DEEP;
  }
  for (const s of shoalPatches) {
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
      const x = (gx + 0.5) * CELL, y = (gy + 0.5) * CELL, i = gy * gw + gx;
      const n = (N(x / 40 + 9, y / 40 + s.x, 2) - 0.5) * s.r * 0.6;
      const d = Math.hypot(x - s.x, y - s.y) - s.r - n;
      if (depth[i] > D_LAND) { if (d < 0) depth[i] = D_SHOAL; else if (d < 30 && depth[i] > D_MID) depth[i] = D_MID; }
    }
  }
  const reed = new Uint8Array(gw * gh);
  for (const r of reeds) {
    const cy = r.y * h;
    // les roseaux bordent la rive la plus proche
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
      const x = (gx + 0.5) * CELL, y = (gy + 0.5) * CELL, i = gy * gw + gx;
      if (depth[i] === D_LAND || dist[i] > 6) continue;
      if (Math.abs(x - r.x) < r.r * 1.6 && Math.abs(y - cy) < h * 0.3) reed[i] = 1;
    }
  }
  let map = { w, h, gw, gh, kind, seed, depth, reed, land, cliffs: !!cfg.cliffs, sea: cfg.sea || 'egee', forts: [], chains: [], k: 1 };
  // Carte resserrée : on la dessine à sa taille d'origine puis on la réduit (×MAPK), pour que les navires y paraissent plus grands
  // et que les flottes se rencontrent plus vite (demande de Grégory : « la moitié de la carte ne sert à rien »).
  const K = cfg.scale || MAPK;
  if (K !== 1) {
    const w2 = Math.round(w * K), h2 = Math.round(h * K), gw2 = Math.ceil(w2 / CELL), gh2 = Math.ceil(h2 / CELL);
    const d2 = new Uint8Array(gw2 * gh2), r2 = new Uint8Array(gw2 * gh2), l2 = new Float32Array(gw2 * gh2);
    for (let y = 0; y < gh2; y++) for (let x = 0; x < gw2; x++) {
      const ox = Math.min(gw - 1, Math.floor((x + 0.5) / K)), oy = Math.min(gh - 1, Math.floor((y + 0.5) / K)), i = oy * gw + ox, j = y * gw2 + x;
      d2[j] = depth[i]; r2[j] = reed[i]; l2[j] = land[i];
    }
    map = { ...map, w: w2, h: h2, gw: gw2, gh: gh2, depth: d2, reed: r2, land: l2, k: K };
  }
  // Chaînes de fer en travers du fleuve (Wu, 280).
  if (cfg.chains) for (const fx of [0.45, 0.6]) {
    const x = map.w * fx; let y0 = 0, y1 = map.h;
    while (y0 < map.h && depthAt(map, x, y0) === D_LAND) y0 += 5;
    while (y1 > 0 && depthAt(map, x, y1) === D_LAND) y1 -= 5;
    map.chains.push({ x, y0, y1, hp: 600, hpMax: 600 });
  }
  return map;
}
export function depthAt(map, x, y) {
  const gx = (x / CELL) | 0, gy = (y / CELL) | 0;
  if (x < 0 || y < 0 || gx >= map.gw || gy >= map.gh) return D_DEEP;   // hors carte : eau libre (les bords sont bloqués ailleurs)
  return map.depth[gy * map.gw + gx];
}
const reedAt = (map, x, y) => { const gx = (x / CELL) | 0, gy = (y / CELL) | 0; return gx >= 0 && gy >= 0 && gx < map.gw && gy < map.gh && map.reed[gy * map.gw + gx] === 1; };

// Ligne de vue : la terre (îles, rives) arrête les flèches et les boulets.
function lineClear(map, x0, y0, x1, y1, need = 1) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / (CELL * 0.9));
  for (let i = 1; i < n; i++) { const t = i / n; if (depthAt(map, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t) < need) return false; }
  return true;
}

// Recherche de chemin (A*) sur une grille grossière de 30 m, pour contourner îles et hauts-fonds.
const PC = 30;
function coarse(map, need) {
  map._coarse = map._coarse || {};
  if (map._coarse[need]) return map._coarse[need];
  const cw = Math.ceil(map.w / PC), ch = Math.ceil(map.h / PC), g = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    let ok = 1;
    for (let sy = 0; sy < 3 && ok; sy++) for (let sx = 0; sx < 3 && ok; sx++) if (depthAt(map, x * PC + sx * 10 + 5, y * PC + sy * 10 + 5) < need) ok = 0;
    g[y * cw + x] = ok;
  }
  return (map._coarse[need] = { cw, ch, g });
}
function findPath(map, need, x0, y0, x1, y1) {
  const { cw, ch, g } = coarse(map, need);
  const cx = v => clamp((v / PC) | 0, 0, cw - 1), cy = v => clamp((v / PC) | 0, 0, ch - 1);
  let s = cy(y0) * cw + cx(x0), e = cy(y1) * cw + cx(x1);
  if (!g[e]) { // cible dans la terre : case navigable la plus proche
    let best = -1, bd = 1e9; const ex = e % cw, ey = (e / cw) | 0;
    for (let r = 1; r < 8 && best < 0; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = ex + dx, y = ey + dy; if (x < 0 || y < 0 || x >= cw || y >= ch || !g[y * cw + x]) continue;
      const dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = y * cw + x; } }
    if (best < 0) return null; e = best;
  }
  const open = [s], came = new Int32Array(cw * ch).fill(-1), gs = new Float32Array(cw * ch).fill(1e9), fs = new Float32Array(cw * ch).fill(1e9);
  const ex = e % cw, ey = (e / cw) | 0;
  gs[s] = 0; fs[s] = Math.hypot(s % cw - ex, ((s / cw) | 0) - ey);
  const closed = new Uint8Array(cw * ch);
  let it = 0;
  while (open.length && it++ < 4000) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (fs[open[i]] < fs[open[bi]]) bi = i;
    const c = open[bi]; open[bi] = open[open.length - 1]; open.pop();
    if (c === e) break;
    closed[c] = 1;
    const x = c % cw, y = (c / cw) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
      const n = ny * cw + nx; if (!g[n] || closed[n]) continue;
      if (dx && dy && (!g[y * cw + nx] || !g[ny * cw + x])) continue;
      const t = gs[c] + (dx && dy ? 1.414 : 1);
      if (t < gs[n]) { gs[n] = t; fs[n] = t + Math.hypot(nx - ex, ny - ey); came[n] = c; if (!open.includes(n)) open.push(n); }
    }
  }
  if (came[e] < 0 && e !== s) return null;
  const pts = []; let c = e;
  while (c !== s && c >= 0) { pts.push([(c % cw + 0.5) * PC, (((c / cw) | 0) + 0.5) * PC]); c = came[c]; }
  pts.reverse();
  // Lissage : on garde les points qui ne se voient pas en ligne droite.
  const out = []; let ax = x0, ay = y0;
  for (let i = 0; i < pts.length; i++) {
    const nx = i + 1 < pts.length ? pts[i + 1] : [x1, y1];
    if (!lineClear(map, ax, ay, nx[0], nx[1], need)) { out.push(pts[i]); ax = pts[i][0]; ay = pts[i][1]; }
  }
  out.push([x1, y1]);
  return out;
}

// =================================================================================================================
// VENT
// =================================================================================================================
// Rendement d'une voile selon l'angle entre le cap et la direction où souffle le vent (0 = vent arrière).
const POLARS = {
  carre:   [[0, 0.82], [45, 1], [90, 0.78], [115, 0.35], [130, 0.05], [180, 0]],
  latine:  [[0, 0.75], [45, 0.95], [90, 1], [120, 0.6], [145, 0.15], [180, 0]],
  jonque:  [[0, 0.8], [45, 0.95], [90, 0.92], [120, 0.55], [145, 0.12], [180, 0]],
  aurique: [[0, 0.7], [45, 0.9], [90, 1], [125, 0.72], [150, 0.25], [180, 0]],
};
export function sailEff(rig, rel) {
  const a = Math.abs(rel) * 180 / Math.PI, P = POLARS[rig] || POLARS.carre;
  for (let i = 1; i < P.length; i++) if (a <= P[i][0]) { const [a0, v0] = P[i - 1], [a1, v1] = P[i]; return v0 + (v1 - v0) * (a - a0) / (a1 - a0); }
  return 0;
}
const noGo = rig => ({ carre: 120, latine: 140, jonque: 138, aurique: 148 }[rig] || 120) * Math.PI / 180;

// =================================================================================================================
// CRÉATION D'UNE BATAILLE
// =================================================================================================================
// params : { era, map (cfg), wind:[deg,force], current:[vx,vy], weather, goal, time, count, playerCiv, foeCiv, doc, seed,
//            fleet0: [{type,x,y,a,stance,path,hold,escort}], fleet1 (facultatif) ou foeBudget, foeFixed, diff, forts, chain }
export function createBattle(params) {
  const map = buildMap({ ...params.map, sea: params.sea || (ERAS[params.era] ? ERAS[params.era].sea : 'egee') });
  const R = makeRng((params.seed || 1) * 2654435761);
  const wd = (params.wind ? params.wind[0] : 0) * Math.PI / 180, wf = params.wind ? params.wind[1] : 0.4;
  const B = {
    params, map, R, tick: 0, t: 0, ships: [], nextId: 1, proj: [], fx: [], log: [], pending: [],
    wind: { a: wd, f: wf, a0: wd, f0: wf }, current: params.current ? { x: params.current[0], y: params.current[1] } : { x: 0, y: 0 },
    weather: params.weather || '', vis: params.weather === 'brume' ? 170 : params.weather === 'nuit' ? 150 : 9999,
    teams: [mkTeam(0, params.playerCiv), mkTeam(1, params.foeCiv)], over: false, lastCombatT: 0, winner: -1, reason: '',
    maxT: params.goal === 'survivre' ? (params.time || 150) : params.maxT || 300, forts: [], chains: map.chains, stats: { captures: [0, 0], sunk: [0, 0] },
  };
  for (const f of params.forts || []) addFort(B, { ...f, x: f.x * map.k, y: f.y * map.k });
  return B;
}
function mkTeam(i, civ) { return { i, civ, morale: 100, borrowed: 0, ai: null, flagLost: 0, doc: null, startValue: 0, escapedValue: 0 }; }
function addFort(B, f) {
  const troops = []; for (const t in f.troops || {}) for (let k = 0; k < f.troops[t]; k++) troops.push({ t, hp: TROOPS[t].hp, team: f.team, cd: 0 });
  B.forts.push({ x: f.x, y: f.y, team: f.team, troops, guns: f.guns || 0, gcd: new Array(f.guns || 0).fill(0).map((_, i) => i * 2) });
}

// Ajoute un navire à la bataille.
export function addShip(B, type, team, x, y, a, opts = {}) {
  const d = simDef(type); if (!d) return null;
  const vet = team === 1 ? (B.params.vet != null ? B.params.vet : B.params.diff ? (NAV_DIFF[B.params.diff] || NAV_DIFF.capitaine).vet : 0) : 0;
  const up = k => (team === 0 && B.params.up ? (B.params.up[k] || 0) : 0);
  // Troupes propres à un royaume (ou gagnées dans l'arbre) : même place à bord, autre soldat.
  const sub = team === 0 ? B.params.sub || {} : CREW_SUB[opts.civ || B.teams[team].civ] || {};
  const troops = [];
  for (const t0 in d.troops) { const t = TROOPS[sub[t0]] ? sub[t0] : t0; for (let k = 0; k < d.troops[t0]; k++) troops.push({ t, hp: Math.round(TROOPS[t].hp * (100 + vet + up('crew')) / 100), team, cd: B.R() * (TROOPS[t].r ? TROOPS[t].r.cd : 1) }); }
  const hull0 = Math.round(d.hull * (1 + up('hull') / 100));
  const s = {
    id: B.nextId++, type, d, team, civ: opts.civ || B.teams[team].civ, x, y, a, v: 0, hull: hull0, hullMax: hull0,
    crew: d.crew, crewMax: d.crew, troops, wcd: d.weapons.map((_, i) => 2 + i * 1.3), gl: [], gr: [],
    stance: opts.stance || stanceOf(d), path: opts.path ? opts.path.slice() : null, hold: opts.hold || 0,
    stamina: d.stamina, fatigue: 0, oarDmg: 0, sailDmg: 0, fire: 0, leak: 0, aground: 0, embed: 0, backT: 0, ramCd: 0,
    links: [], lashed: false, state: 'ok', sinkT: 0, derelict: false, escort: !!opts.escort, escaped: false, disguised: false, ignite: 0, vet,
    goal: null, tgt: 0, shootTgt: 0, thinkT: B.R() * 0.5, pathPts: null, pathT: 0, blind: 0, oarPhase: B.R() * TAU, sailUp: d.sail > 0,
    fres: 1 - up('fire') / 100 * 0.75, lastHitBy: -1, kills: 0, value: d.cost, origTeam: team, nT0: troops.length, wantBoard: 0, capT: 0, list: 0, sinkX: 0,
  };
  const nG = d.guns || 0;
  for (let i = 0; i < nG; i++) { s.gl.push(2 + (i * 11 / Math.max(1, nG)) % 11); s.gr.push(2 + ((i + 0.5) * 11 / Math.max(1, nG)) % 11); }
  if (d.flags.includes('flag')) s.isFlag = true;
  B.ships.push(s);
  return s;
}

// Vérifie qu'un navire peut être placé là (eau assez profonde, pas de chevauchement, dans la zone).
export function canPlace(B, type, x, y, team, ignoreId = 0) {
  const d = simDef(type); if (!d) return false;
  const z = zoneOf(B, team);
  if (x < z.x0 + d.len * 0.3 || x > z.x1 - d.len * 0.3 || y < 20 || y > B.map.h - 20) return false;
  const need = needDepth(d);
  for (const [px, py] of hullPoints(x, y, team === 0 ? 0 : Math.PI, d.len, d.beam)) if (depthAt(B.map, px, py) < need) return false;
  for (const s of B.ships) if (s.id !== ignoreId && s.state === 'ok' && Math.hypot(s.x - x, s.y - y) < (s.d.len + d.len) * 0.42 + 4) return false;
  return true;
}
export function zoneOf(B, team) { const zw = B.map.w * 0.26; return team === 0 ? { x0: 0, x1: zw } : { x0: B.map.w - zw, x1: B.map.w }; }
function hullPoints(x, y, a, len, beam) {
  const c = Math.cos(a), s = Math.sin(a), pts = [];
  for (const f of [-0.5, -0.25, 0, 0.25, 0.5]) pts.push([x + c * f * len, y + s * f * len]);
  pts.push([x - s * beam * 0.5, y + c * beam * 0.5], [x + s * beam * 0.5, y - c * beam * 0.5]);
  return pts;
}

// Trouve une place libre près d'un point (formations des bots).
function placeNear(B, type, team, x, y) {
  if (canPlace(B, type, x, y, team)) return [x, y];
  for (let r = 15; r < 400; r += 15) for (let k = 0; k < 12; k++) {
    const a = k * TAU / 12 + r * 0.01, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (canPlace(B, type, px, py, team)) return [px, py];
  }
  return null;
}

// =================================================================================================================
// FLOTTE DES BOTS : choix de la doctrine, achats, formation
// =================================================================================================================
export function chooseDoctrine(B, team, allowed) {
  const civ = B.teams[team].civ;
  let list = (allowed && allowed.length ? allowed : Object.keys(DOCTRINES).filter(k => DOCTRINES[k].civ.includes(civ) && !DOCTRINES[k].fallback));
  const ok = k => { const D = DOCTRINES[k]; if (!D) return false;
    if (D.need === 'vent_favorable') return windFavors(B, team) > 0.25;
    if (D.need === 'brume') return B.weather === 'brume' || B.weather === 'nuit';
    if (D.need === 'visibilite') return B.vis < 500;
    return true; };
  const good = list.filter(ok);
  if (good.length) list = good;
  else if (allowed && allowed.length) { // la doctrine imposée n'est pas possible (vent contraire) : on en prend une autre de la civilisation
    const alt = Object.keys(DOCTRINES).filter(k => DOCTRINES[k].civ.includes(civ) && !DOCTRINES[k].fallback && ok(k));
    if (alt.length) list = alt;
  }
  return list[Math.floor(B.R() * list.length)] || 'charge';
}
// Le vent pousse-t-il ce camp vers l'ennemi ? (> 0 : vent favorable)
function windFavors(B, team) { const dir = team === 1 ? -1 : 1; return Math.cos(B.wind.a) * dir * B.wind.f / Math.max(0.01, B.wind.f) * Math.min(1, B.wind.f * 2); }

// Compose et place la flotte d'un bot selon sa doctrine.
export function buildBotFleet(B, team, budget, opts = {}) {
  const civ = B.teams[team].civ;
  const docKey = opts.doc || chooseDoctrine(B, team, opts.allowed);
  const D = DOCTRINES[docKey] || DOCTRINES.diekplous;
  B.teams[team].doc = docKey;
  const roster = (opts.roster || ROSTERS[civ] || []).filter(t => SHIPS[t]);
  const cap = opts.cap || 30;
  const picks = [...(opts.fixed || [])];
  let left = budget - picks.reduce((a, t) => a + SHIPS[t].cost, 0);
  const prefer = (D.prefer || []).filter(t => roster.includes(t));
  const has = t => picks.includes(t);
  let guard = 0;
  while (picks.length < cap && guard++ < 400) {
    const afford = roster.filter(t => SHIPS[t].cost <= left && !(SHIPS[t].flags.includes('unique') && has(t)) && !(SHIPS[t].flags.includes('colosse') && picks.some(p => SHIPS[p].flags.includes('colosse'))) && !(opts.noUnique && SHIPS[t].flags.includes('unique')));
    if (!afford.length) break;
    // préférences de la doctrine : 60 % du temps
    const pp = prefer.filter(t => afford.includes(t));
    let t;
    if (pp.length && B.R() < 0.62) t = pp[Math.floor(B.R() * pp.length)];
    else {
      // poids : les navires chers sont moins fréquents mais présents ; pas plus de 30 % de brûlots/leurres
      const w = afford.map(t => { const d = SHIPS[t]; let x = 1; if (d.flags.includes('fireship') || d.flags.includes('straw')) x = 0.25; if (d.flags.includes('unique')) x = 0.3; return x; });
      let r = B.R() * w.reduce((a, b) => a + b, 0); t = afford[0];
      for (let i = 0; i < afford.length; i++) { r -= w[i]; if (r <= 0) { t = afford[i]; break; } }
    }
    picks.push(t); left -= SHIPS[t].cost;
  }
  // Placement selon la formation
  const pos = formation(B, team, D.form, picks);
  const fleet = [];
  picks.forEach((t, i) => {
    const p = pos[i]; const q = placeNear(B, t, team, p.x, p.y); if (!q) return;
    const s = addShip(B, t, team, q[0], q[1], team === 0 ? 0 : Math.PI, { civ: opts.civOf ? opts.civOf(t) : civ });
    if (s) { s.role = p.role || ''; fleet.push(s); if (opts.fixed && opts.fixed.includes(t) && SHIPS[t].flags.includes('flag')) s.isFlag = true; }
  });
  // Un seul navire amiral : le plus cher marqué « flag », ou le plus cher de tous.
  const flags = fleet.filter(s => s.isFlag);
  if (flags.length > 1) { flags.sort((a, b) => b.d.cost - a.d.cost); flags.slice(1).forEach(s => (s.isFlag = false)); }
  if (!fleet.some(s => s.isFlag) && fleet.length) { const big = fleet.reduce((a, b) => (b.d.cost > a.d.cost ? b : a)); big.isFlag = true; }
  if (D.form === 'amarre') lashAdjacent(B, fleet.filter(s => s.role === 'amarre'));
  return { doc: docKey, fleet };
}

// Positions de départ d'une formation, dans la zone du camp (face à l'ennemi).
function formation(B, team, form, types) {
  const z = zoneOf(B, team), h = B.map.h, dir = team === 0 ? 1 : -1;
  const cx = (z.x0 + z.x1) / 2, cy = h / 2;
  // navigabilité : on centre la formation sur la colonne d'eau la plus large de la zone
  const n = types.length, out = [];
  const lens = types.map(t => simDef(t).len), beams = types.map(t => simDef(t).beam);
  const big = types.map(t => SHIPS[t].cost >= 120 || SHIPS[t].len >= 35);
  const light = types.map(t => SHIPS[t].len <= 16 || SHIPS[t].flags.includes('straw') || SHIPS[t].flags.includes('fireship'));
  const spacing = i => Math.max(beams[i] * 2.2 + 14, 26);
  const maxSpan = h * 0.8;
  const front = cx + dir * (z.x1 - z.x0) * 0.25, back = cx - dir * (z.x1 - z.x0) * 0.25;
  const line = (idx, x, yc, span = maxSpan, role = '') => {
    if (!idx.length) return;
    let tot = idx.reduce((a, i) => a + spacing(i), 0);
    const k = tot > span ? span / tot : 1;
    let y = yc - Math.min(tot, span) / 2;
    for (const i of idx) { const sp = spacing(i) * k; out[i] = { x, y: y + sp / 2, role }; y += sp; }
  };
  const rows = (idx, x0, yc, role = '') => { // plusieurs rangs si la ligne déborde
    const per = Math.max(1, Math.floor(maxSpan / 34));
    for (let r = 0; r * per < idx.length; r++) line(idx.slice(r * per, (r + 1) * per), x0 - dir * r * 60, yc, maxSpan, role);
  };
  const all = types.map((_, i) => i);
  switch (form) {
    case 'colonne': { // une ou deux colonnes vers l'ennemi
      const cols = n > 10 ? 2 : 1;
      all.forEach((i, k) => { const c = k % cols, r = Math.floor(k / cols); out[i] = { x: front - dir * r * (lens[i] + 14), y: cy + (c - (cols - 1) / 2) * 60 }; });
      // si la colonne sort de la zone, on la replie en lignes
      if (all.some(i => out[i].x < z.x0 + 10 || out[i].x > z.x1 - 10)) rows(all, front, cy);
      break;
    }
    case 'croissant': {
      const sorted = all.slice().sort((a, b) => lens[b] - lens[a]);
      sorted.forEach((i, k) => { const side = k % 2 ? 1 : -1, r = Math.ceil(k / 2); const y = cy + side * r * 40; const x = cx - dir * 20 + dir * Math.min(r, 8) * 14; out[i] = { x, y: clamp(y, 40, h - 40), role: r <= 1 ? 'centre' : side < 0 ? 'aileA' : 'aileB' }; });
      break;
    }
    case 'cercle': {
      const R0 = Math.max(60, n * 30 / TAU * 1.4);
      const outer = all.filter(i => !light[i]), inner = all.filter(i => light[i]);
      outer.forEach((i, k) => { const a = k * TAU / Math.max(1, outer.length); out[i] = { x: cx + Math.cos(a) * Math.min(R0, (z.x1 - z.x0) * 0.45), y: cy + Math.sin(a) * R0, role: 'cercle', face: a }; });
      inner.forEach((i, k) => { const a = k * TAU / Math.max(1, inner.length); out[i] = { x: cx + Math.cos(a) * 25, y: cy + Math.sin(a) * 25, role: 'cercle' }; });
      break;
    }
    case 'coin': {
      all.forEach((i, k) => { const r = Math.floor((Math.sqrt(8 * k + 1) - 1) / 2), c = k - r * (r + 1) / 2; out[i] = { x: front - dir * r * 50, y: cy + (c - r / 2) * 48 }; });
      break;
    }
    case 'double': { line(all.filter((_, k) => k % 2 === 0), front, cy); line(all.filter((_, k) => k % 2 === 1), back, cy); break; }
    case 'ailes': {
      const c = [], a = [], b = [];
      all.forEach((i, k) => { (k % 3 === 0 ? c : k % 3 === 1 ? a : b).push(i); });
      line(c, cx, cy, h * 0.3, 'centre'); line(a, front, h * 0.2, h * 0.3, 'aileA'); line(b, front, h * 0.8, h * 0.3, 'aileB');
      break;
    }
    case 'amarre': {
      const core = all.filter(i => !light[i]).slice(0, 12), rest = all.filter(i => !core.includes(i));
      // côte à côte, proues vers l'ennemi, sans espace
      let tot = core.reduce((s, i) => s + beams[i] + 3, 0), y = cy - tot / 2;
      const ord = core.slice().sort((p, q) => lens[q] - lens[p]); // le plus grand au milieu
      const mid = []; ord.forEach((i, k) => (k % 2 ? mid.push(i) : mid.unshift(i)));
      for (const i of mid) { out[i] = { x: cx, y: y + (beams[i] + 3) / 2, role: 'amarre' }; y += beams[i] + 3; }
      rows(rest, back, cy, 'reserve');
      break;
    }
    case 'ecran': {
      const l = all.filter(i => light[i]), hv = all.filter(i => !light[i]);
      rows(l, front, cy, 'ecran'); rows(hv, back, cy, 'gros');
      break;
    }
    case 'embuscade': {
      const hide = all.filter((_, k) => k % 2 === 1), bait = all.filter((_, k) => k % 2 === 0);
      rows(bait, cx, cy, 'appat');
      // cachés près des rives / îles, en arrière
      hide.forEach((i, k) => { const top = k % 2 === 0; out[i] = { x: back + dir * (k >> 1) * 20, y: top ? h * 0.18 + (k >> 1) * 30 : h * 0.82 - (k >> 1) * 30, role: 'cache' }; });
      break;
    }
    case 'essaim': {
      const R2 = makeRng(B.params.seed * 31 + team);
      all.forEach(i => { out[i] = { x: cx + (R2() - 0.5) * (z.x1 - z.x0) * 0.8, y: cy + (R2() - 0.5) * h * 0.7 }; });
      break;
    }
    case 'file': { // ligne de file, perpendiculaire au front (flanc à l'ennemi)
      let y = cy - n * 30; all.forEach(i => { out[i] = { x: cx, y: y + lens[i] / 2 }; y += lens[i] + 22; });
      if (all.some(i => out[i].y > h - 30 || out[i].y < 30)) rows(all, cx, cy);
      break;
    }
    default: { const hv = all.filter(i => big[i]), l = all.filter(i => !big[i]); rows(l, front, cy); rows(hv, back, cy); }
  }
  for (const i of all) if (!out[i]) out[i] = { x: cx, y: cy };
  return out;
}

// Amarre les navires voisins entre eux (flotte amarrée viking, navires enchaînés chinois).
export function lashAdjacent(B, ships) {
  for (const s of ships) s.lashed = true;
  for (let i = 0; i < ships.length; i++) for (let j = i + 1; j < ships.length; j++) {
    const a = ships[i], b = ships[j];
    if (Math.hypot(a.x - b.x, a.y - b.y) < (a.d.beam + b.d.beam) / 2 + 22 + Math.abs(a.d.len - b.d.len) * 0.1) link(a, b, 'lash');
  }
}
function link(a, b, kind) { if (a.links.some(l => l.id === b.id)) return; a.links.push({ id: b.id, kind }); b.links.push({ id: a.id, kind }); }
function unlink(a, b) { a.links = a.links.filter(l => l.id !== b.id); b.links = b.links.filter(l => l.id !== a.id); }
const byId = (B, id) => B.ships.find(s => s.id === id);

// =================================================================================================================
// OUTILS
// =================================================================================================================
const alive = s => s.state === 'ok';
export const active = s => s.state === 'ok' && !s.derelict && !s.escaped;
// Reste-t-il assez d'hommes pour mener ce navire au combat ? Des soldats, ou à défaut des canonniers, ou des rameurs derrière un éperon.
export function manned(s) {
  if (s.troops.length) return true;
  if (s.crew <= 0) return false;
  if (s.d.flags.includes('fireship') || s.d.flags.includes('straw')) return true;
  if (!s.nT0) return true;                                                          // il n'a jamais eu de soldats
  if (s.d.guns || s.d.weapons.length) return s.crew >= s.crewMax * 0.3;
  if (s.d.ram >= 1) return s.crew >= s.crewMax * 0.45;
  return false;
}
const teamTroops = (s, team) => s.troops.filter(t => t.team === team);
const fighters = s => s.troops.filter(t => t.team === s.team);
function maxSpeedOf(B, s) {
  const d = s.d;
  const crewF = 0.35 + 0.65 * (s.crew / Math.max(1, s.crewMax));
  let oar = d.oar * crewF * (s.oarDmg > 0 ? 0.45 : 1) * (1 - 0.3 * clamp(s.fatigue, 0, 1));
  if (d.flags.includes('paddle') && s.hull < s.hullMax * 0.5) oar *= 0.5;
  let sail = 0;
  if (d.sail) {
    const rel = angDiff(B.wind.a, s.a);
    sail = d.sail * sailEff(d.rig, rel) * clamp(0.25 + B.wind.f * 1.0, 0.2, 1.15) * (1 - s.sailDmg) * (0.5 + 0.5 * crewF);
  }
  let v = Math.max(oar, sail) + 0.15 * Math.min(oar, sail);
  if (!d.oar && v < 0.7) v = 0.7; // voile seule : on se déhale lentement même face au vent
  // voies d'eau : un navire qui s'enfonce ralentit
  const hp = s.hull / s.hullMax; if (hp < 0.4) v *= 0.55 + hp;
  if (s._far) v *= 1.4;   // loin de l'ennemi, on force l'allure : les flottes se rencontrent plus vite
  v *= 1 + U(B, s, 'speed');
  if (d.flags.includes('topheavy') && B.wind.f > 0.6) v *= 0.8;
  s.sailUp = sail > oar * 0.9 && d.sail > 0;
  return Math.max(0.3, v);
}
function turnRate(B, s) {
  let r = s.d.turn * Math.PI / 180;
  const vmax = s._vmax || 5;
  if (s.d.oar) r *= 0.55 + 0.45 * clamp(Math.abs(s.v) / (vmax * 0.6), 0, 1);   // une galère pivote sur ses rames
  else r *= 0.2 + 0.8 * clamp(Math.abs(s.v) / (vmax * 0.5), 0, 1);           // un voilier doit avoir de l'erre
  if (s.d.flags.includes('topheavy') && B.wind.f > 0.6) r *= 0.6;
  if (s.oarDmg > 0) r *= 0.6;
  return r;
}
// Précision effective d'un tireur.
function accMod(B, s) {
  const T = B.teams[s.team];
  let m = 1;
  if (T.morale < 60) m *= 0.85;
  if (s.blind > 0) m *= 0.5;
  if (B.weather === 'tempete') m *= 0.75;
  if (B.weather === 'grele' && s.team === 1 && B.t > 35 && B.t < 110) m *= 0.45;
  if (B.params.seasick && s.team === 0 && !s.lashed) m *= 0.7;
  if (s.auraT > 0) m *= 1.15;
  m *= 1 + U(B, s, 'acc');
  return m;
}
function say(B, txt, team = -1, imp = 0) { B.log.push({ t: B.t, txt, team, imp }); if (B.log.length > 60) B.log.shift(); }
const nameOf = s => s.d.n.split(' (')[0];

// =================================================================================================================
// PAS DE SIMULATION
// =================================================================================================================
export function step(B) {
  if (B.over) return;
  B.tick++; B.t = B.tick * DT;
  weatherStep(B);
  // spatial hash pour les voisinages
  const grid = new Map(), G = 80;
  for (const s of B.ships) if (s.state === 'ok' || s.state === 'sinking') { const k = ((s.x / G) | 0) * 1000 + ((s.y / G) | 0); let c = grid.get(k); if (!c) grid.set(k, (c = [])); c.push(s); }
  B._grid = grid; B._G = G;
  // auras du navire amiral
  for (const s of B.ships) s.auraT = 0;
  for (const f of B.ships) if (f.isFlag && active(f)) for (const s of near(B, f.x, f.y, 240)) if (s.team === f.team) s.auraT = 1;
  // IA (toutes les 0,25 s environ, décalées)
  for (const T of B.teams) if (T.ai) fleetThink(B, T);
  for (const T of B.teams) if (B.tick % 20 === 3 + T.i * 7) assignFleet(B, T.i);
  for (const s of B.ships) if (active(s)) { s.thinkT -= DT; if (s.thinkT <= 0) { s.thinkT = 0.25; shipThink(B, s); } }
  for (const s of B.ships) if (s.state === 'ok') move(B, s);
  collisions(B);
  for (const s of B.ships) if (s.state === 'ok') combat(B, s);
  forts(B);
  resolvePending(B);
  for (const s of B.ships) status(B, s);
  // effets visuels expirés
  if (B.tick % 10 === 0) { B.proj = B.proj.filter(p => p.t1 > B.t - 0.2); B.fx = B.fx.filter(f => f.t1 > B.t); }
  checkEnd(B);
}
function near(B, x, y, r) {
  const G = B._G, out = [], r2 = r * r;
  const x0 = Math.floor((x - r) / G), x1 = Math.floor((x + r) / G), y0 = Math.floor((y - r) / G), y1 = Math.floor((y + r) / G);
  for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) { const c = B._grid.get(gx * 1000 + gy); if (c) for (const s of c) if (dist2(s.x, s.y, x, y) <= r2) out.push(s); }
  return out;
}

function weatherStep(B) {
  const p = B.params;
  if (p.windRise && B.t >= p.windRise[0] && !B._risen) { B._risen = 1; B.wind.f = p.windRise[1]; say(B, '🌬 Le vent de l’aube se lève : la mer se creuse, les navires immobiles s’entrechoquent.', -1, 1); }
  if (B.weather === 'tempete') { B.wind.a = B.wind.a0 + Math.sin(B.t * 0.13) * 0.5; B.wind.f = clamp(B.wind.f0 + Math.sin(B.t * 0.4) * 0.08, 0, 1); }
  else if (B.tick % 40 === 0) B.wind.a = B.wind.a0 + Math.sin(B.t * 0.02) * 0.12;   // le vent tourne doucement
  if (B.weather === 'grele' && Math.abs(B.t - 35) < DT / 2) say(B, '🌨 Une tempête de grêle s’abat sur les Jomsvikings : elle leur fouette le visage.', -1, 1);
  if (B.weather === 'crue') {
    if (Math.abs(B.t - 45) < DT / 2) say(B, '🌊 Le barrage a cédé ! Un torrent dévale le fleuve.', -1, 1);
    if (B.t > 45 && B.t < 62) { B.current.x = -3.2; } else if (B.t >= 62) B.current.x = (B.params.current || [0])[0];
  }
}

// ---------- Déplacement ----------
function move(B, s) {
  const d = s.d;
  const vmax = (s._vmax = maxSpeedOf(B, s));
  let thr = 0, want = s.a;
  if (s.lashed || s.derelict || (s.links.length && s.links.some(l => l.kind === 'grip'))) { thr = 0; }
  else if (s.aground > 0) { s.aground -= DT; thr = 0; if (s.aground <= 0) s.backT = 2.5; }
  else if (s.backT > 0) { s.backT -= DT; s.v = Math.max(s.v - 2 * DT, -1.5); if (s.goal) want = s.goal.a; }   // en reculant, on tourne déjà vers où l'on veut aller
  else if (s.embed > 0) { s.embed -= DT; s.v = 0; if (s.embed <= 0) s.backT = 1.2; }
  else if (s.goal) { want = s.goal.a; thr = s.goal.thr; }
  // Virage
  if (s.embed <= 0 && !s.lashed && !s.derelict && s.aground <= 0) {
    const tr = turnRate(B, s), da = angDiff(s.a, want);
    s.a += clamp(da, -tr * DT, tr * DT);
  }
  // Vitesse : sprint pour éperonner (fatigue les rameurs)
  let target = vmax * thr;
  if (s.goal && s.goal.sprint && d.oar && s.stamina > 0) { target = vmax * 1.3; s.stamina -= DT; }
  else s.stamina = Math.min(d.stamina, s.stamina + DT * 0.4);
  if (d.oar && !d.flags.includes('paddle') && !s.sailUp) { if (thr > 0.75) s.fatigue = Math.min(1, s.fatigue + DT / 90); else s.fatigue = Math.max(0, s.fatigue - DT / 30); }
  if (s.backT <= 0) { const acc = 2.6 / (1 + d.mass * 0.12); s.v += clamp(target - s.v, -acc * 1.6 * DT, acc * DT); }
  // Dérive : courant, vent, tempête
  let dx = Math.cos(s.a) * s.v + B.current.x, dy = Math.sin(s.a) * s.v + B.current.y;
  if (s.lashed && !s.derelict) { dx = B.current.x * 0.15; dy = B.current.y * 0.15; } // ancrés
  if (s.derelict || s.state !== 'ok') { const k = s.state === 'ok' ? 1.6 : 1; dx = Math.cos(s.a) * s.v + (B.current.x * 1.4 + Math.cos(B.wind.a) * B.wind.f * 1.6) * k; dy = Math.sin(s.a) * s.v + (B.current.y * 1.4 + Math.sin(B.wind.a) * B.wind.f * 1.6) * k; s.v *= 0.985;
    if (s.state === 'ok') { const flow = Math.atan2(dy, dx); s.a += clamp(angDiff(s.a, flow + Math.PI / 2), -0.08, 0.08) * DT; } }   // il se met en travers et part avec le courant
  if (B.weather === 'tempete') { dx += Math.cos(B.wind.a) * 1.6; dy += Math.sin(B.wind.a) * 1.6; }
  if (B._risen && Math.abs(s.v) < 2 && !s.lashed) { s.a += (B.R() - 0.5) * 0.04; dx += (B.R() - 0.5) * 2; dy += (B.R() - 0.5) * 2; }
  // Navires agrippés : ils dérivent ensemble
  const nx = s.x + dx * DT, ny = s.y + dy * DT;
  // Terre et hauts-fonds : on teste la proue et les flancs
  const need = needDepth(d), c = Math.cos(s.a), sn = Math.sin(s.a);
  const bowX = nx + c * d.len * 0.48, bowY = ny + sn * d.len * 0.48;
  const dep = depthAt(B.map, bowX, bowY), depC = depthAt(B.map, nx, ny);
  if (dep === D_LAND || depC === D_LAND) {
    const hit = Math.abs(s.v);
    if (s.state === 'ok' && !s.derelict && B.tick - (s._landT || 0) > 40) { s._landT = B.tick; B.stats.land = (B.stats.land || 0) + 1; }
    if (hit > 1.5 && B.tick - (s._rockT || 0) > 20) { s._rockT = B.tick; damageHull(B, s, hit * d.mass * 2 + 4, -1, 'rocher'); if (hit > 4) say(B, `${nameOf(s)} heurte les rochers.`, s.team); }
    s.v = s.v > 0 ? -0.25 * s.v : s.v; s.backT = Math.max(s.backT, 1);
    // collé contre la rive (poussé par un autre navire, le courant…) : on s'en écarte doucement, vers l'eau libre
    const D = clearMap(B.map, D_SHOAL), here = Math.min(clearAt(B.map, D, s.x, s.y), clearAt(B.map, D, s.x + c * d.len * 0.48, s.y + sn * d.len * 0.48));
    let bx = 0, by = 0, bc = here;
    for (let k = 0; k < 8; k++) { const ux = Math.cos(k * TAU / 8), uy = Math.sin(k * TAU / 8), px = s.x + ux * 6, py = s.y + uy * 6;
      const cc = Math.min(clearAt(B.map, D, px, py), clearAt(B.map, D, px + c * d.len * 0.48, py + sn * d.len * 0.48)); if (cc > bc) { bc = cc; bx = ux; by = uy; } }
    if (bc > here) { s.x = clamp(s.x + bx * 0.3, 10, B.map.w - 10); s.y = clamp(s.y + by * 0.3, 10, B.map.h - 10); }
    return;
  }
  if (dep < need && s.state === 'ok' && !s.derelict && s.aground <= 0 && Math.abs(s.v) <= 3) {
    // simple frottement sur le fond : on s'arrête et on recule un peu, sans rester planté
    if (B.tick - (s._scrT || 0) > 40) { s._scrT = B.tick; B.stats.scrape = (B.stats.scrape || 0) + 1; }
    s.v = Math.min(s.v, -0.6); s.backT = Math.max(s.backT, 1.2); s._shy = 40;
    const bx = s.x + (Math.cos(s.a) * s.v + B.current.x * 0.3) * DT, by = s.y + (Math.sin(s.a) * s.v + B.current.y * 0.3) * DT;   // on recule par où l'on est venu
    if (depthAt(B.map, bx, by) !== D_LAND) { s.x = clamp(bx, 10, B.map.w - 10); s.y = clamp(by, 10, B.map.h - 10); }
    return;
  }
  if (dep < need && s.state === 'ok' && !s.derelict && s.aground <= 0 && Math.abs(s.v) > 3) {
    B.stats.aground = (B.stats.aground || 0) + 1;
    s.aground = 7; s.v = 0; s._shy = 40; damageHull(B, s, d.mass * 2, -1, 'echoue');
    say(B, `${nameOf(s)} s’échoue sur un haut-fond !`, s.team, 1);
    B.fx.push({ k: 'splash', x: bowX, y: bowY, t0: B.t, t1: B.t + 1.2, r: d.beam * 2 });
    return;
  }
  // Bords de la carte (sauf navires escortés qui sortent à droite)
  if (s.escort && s.team === 0 && nx > B.map.w - 8) { s.escaped = true; B.teams[0].escapedValue += s.value; say(B, `🏁 ${nameOf(s)} a franchi la ligne !`, 0, 1); return; }
  s.x = clamp(nx, 10, B.map.w - 10); s.y = clamp(ny, 10, B.map.h - 10);
  // Chaînes de fer
  for (const ch of B.chains) if (ch.hp > 0 && Math.abs(s.x - ch.x) < d.len * 0.5 && s.y > ch.y0 && s.y < ch.y1) {
    const side = Math.sign(s.x - ch.x) || 1; s.x = ch.x + side * d.len * 0.5; const hit = Math.abs(s.v);
    ch.hp -= hit * d.mass * 0.8 + (s.fire > 20 ? 25 : 0) + (d.ram ? 6 : 0); s.v *= 0.3;
    if (ch.hp <= 0) say(B, '⛓ La chaîne de fer se rompt !', s.team, 1);
  }
  if (s.ramCd > 0) s.ramCd -= DT;
  if (s.oarDmg > 0) { s.oarDmg -= DT; }
  s.oarPhase += DT * (2 + Math.abs(s.v) * 0.6);
}

// ---------- Collisions, éperon, rames brisées, grappins ----------
function segClosest(ax, ay, bx, by, px, py) { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy || 1; const t = clamp(((px - ax) * vx + (py - ay) * vy) / L, 0, 1); return [ax + vx * t, ay + vy * t, t]; }
function segSeg(s, o) {
  const c1 = Math.cos(s.a), s1 = Math.sin(s.a), c2 = Math.cos(o.a), s2 = Math.sin(o.a), h1 = (s.d.len - s.d.beam) / 2, h2 = (o.d.len - o.d.beam) / 2;
  const a0x = s.x - c1 * h1, a0y = s.y - s1 * h1, a1x = s.x + c1 * h1, a1y = s.y + s1 * h1;
  const b0x = o.x - c2 * h2, b0y = o.y - s2 * h2, b1x = o.x + c2 * h2, b1y = o.y + s2 * h2;
  let best = null;
  const test = (px, py, ax, ay, bx, by, flip, tp) => { const [qx, qy, t] = segClosest(ax, ay, bx, by, px, py); const d2 = dist2(px, py, qx, qy); if (!best || d2 < best.d2) best = { d2, px, py, qx, qy, tA: flip ? t : tp, tB: flip ? tp : t, flip }; };
  test(a0x, a0y, b0x, b0y, b1x, b1y, false, 0); test(a1x, a1y, b0x, b0y, b1x, b1y, false, 1);
  test(b0x, b0y, a0x, a0y, a1x, a1y, true, 0); test(b1x, b1y, a0x, a0y, a1x, a1y, true, 1);
  return best;
}
function collisions(B) {
  const done = new Set();
  for (const s of B.ships) {
    if (s.state !== 'ok') continue;
    for (const o of near(B, s.x, s.y, s.d.len / 2 + 70)) {
      if (o === s || o.state !== 'ok') continue;
      const key = s.id < o.id ? s.id * 100000 + o.id : o.id * 100000 + s.id; if (done.has(key)) continue; done.add(key);
      if (Math.hypot(s.x - o.x, s.y - o.y) > (s.d.len + o.d.len) / 2 + 4) continue;
      const r = segSeg(s, o); const rad = (s.d.beam + o.d.beam) / 2;
      const d = Math.sqrt(r.d2);
      // grappins : le navire qui veut aborder accroche s'il est assez proche
      tryGrapple(B, s, o, d - rad); tryGrapple(B, o, s, d - rad);
      if (d >= rad) continue;
      // points de contact sur chaque navire (0 = poupe, 1 = proue)
      const tS = r.flip ? r.tA : r.tA, tO = r.tB;
      const nxv = (r.flip ? r.qx - r.px : r.px - r.qx) / (d || 1), nyv = (r.flip ? r.qy - r.py : r.py - r.qy) / (d || 1); // de o vers s
      const pen = rad - d, ms = s.d.mass, mo = o.d.mass;
      const fixedS = s.lashed || s.links.some(l => l.kind === 'grip'), fixedO = o.lashed || o.links.some(l => l.kind === 'grip');
      const ks = fixedS && !fixedO ? 0.15 : fixedO && !fixedS ? 0.85 : mo / (ms + mo);
      s.x += nxv * pen * ks; s.y += nyv * pen * ks; o.x -= nxv * pen * (1 - ks); o.y -= nyv * pen * (1 - ks);
      // éperon
      ramCheck(B, s, o, tS, nxv, nyv); ramCheck(B, o, s, tO, -nxv, -nyv);
      // rames brisées : on frôle un navire parallèle, en sens inverse, à vive allure
      rakeCheck(B, s, o); rakeCheck(B, o, s);
      // incendie qui passe d'un navire à l'autre
      if (s.fire > 35 && o.fire < s.fire) o.fire += s.fire * 0.004 * (o.d.flags.includes('fireproof') ? 0.1 : o.d.flags.includes('straw') ? 3 : 1);
      if (o.fire > 35 && s.fire < o.fire) s.fire += o.fire * 0.004 * (s.d.flags.includes('fireproof') ? 0.1 : s.d.flags.includes('straw') ? 3 : 1);
      // brûlot au contact
      if (s.d.flags.includes('fireship') && o.team !== s.team && s.ignite > 0) igniteFrom(B, s, o);
      if (o.d.flags.includes('fireship') && s.team !== o.team && o.ignite > 0) igniteFrom(B, o, s);
      // chocs légers
      const rel = Math.abs(s.v - o.v * Math.cos(angDiff(s.a, o.a)));
      if (rel > 2.5 && !s.links.some(l => l.id === o.id)) { damageHull(B, s, rel * mo * 0.15, o.team, 'choc'); damageHull(B, o, rel * ms * 0.15, s.team, 'choc'); }
      s.v *= 0.92; o.v *= 0.92;
    }
  }
  // liens : grappins tenus, amarres
  for (const s of B.ships) {
    if (s.state !== 'ok') continue;
    for (const l of s.links.slice()) {
      const o = byId(B, l.id);
      if (!o || o.state !== 'ok') { unlink(s, o || { links: [], id: l.id }); s.links = s.links.filter(x => x.id !== l.id); continue; }
      const gap = Math.hypot(s.x - o.x, s.y - o.y) - (s.d.beam + o.d.beam) / 2;
      if (l.kind === 'grip') {
        if (gap > Math.max(s.d.len, o.d.len) * 0.6 + 12) { unlink(s, o); continue; }
        // les deux navires se rapprochent bord à bord et se mettent parallèles
        // (on tire seulement tant qu'il reste de l'eau entre les coques : jamais l'un par-dessus l'autre)
        const rr = segSeg(s, o), free = Math.sqrt(rr.d2) - (s.d.beam + o.d.beam) / 2;
        if (free > 2) { const k = Math.min(0.02, free * 0.004) * (o.d.mass / (s.d.mass + o.d.mass)), dd = Math.hypot(o.x - s.x, o.y - s.y) || 1; s.x += (o.x - s.x) / dd * Math.min(free - 1.5, dd * k * 50) * 0.05; s.y += (o.y - s.y) / dd * Math.min(free - 1.5, dd * k * 50) * 0.05; }
        if (!s.lashed && !s.derelict) { const par = Math.abs(angDiff(s.a, o.a)) < Math.PI / 2 ? o.a : o.a + Math.PI; s.a += clamp(angDiff(s.a, par), -0.004, 0.004) * (o.d.mass / (s.d.mass + o.d.mass)) * 2; }
        s.v *= 0.9;
        // lien rompu si le combat est fini et qu'aucun abordeur n'est en route
        if (s.team === o.team && !o.troops.some(t => t.team !== o.team) && !s.troops.some(t => t.team !== s.team)) { if ((l.t = (l.t || 0) + DT) > 3) unlink(s, o); }
      }
    }
  }
}
function ramCheck(B, s, o, tS, nx, ny) {
  if (!s.d.ram || s.ramCd > 0 || tS < 0.85 || s.v < 3 || s.team === o.team) return;
  // l'éperon frappe : angle entre le cap de l'attaquant et l'axe de la cible
  const sinA = Math.abs(Math.sin(angDiff(s.a, o.a)));
  const headOn = Math.cos(angDiff(s.a, o.a)) < -0.7;
  let f = 0.35 + 0.65 * sinA;
  if (headOn && s.d.flags.includes('epotides')) f = 0.95;
  const dmg = (s.d.ram * Math.sqrt(s.d.mass) * s.v * s.v * 1.1 * f + 10) * (1 + U(B, s, 'ram'));
  damageHull(B, o, dmg, s.team, 'eperon', s);
  o.leak += dmg * 0.012;
  killPeople(B, o, Math.round(dmg / 45), s.team);
  const self = headOn && o.d.ram && !s.d.flags.includes('epotides') ? 0.6 : s.d.flags.includes('epotides') ? 0.06 : 0.12;
  damageHull(B, s, dmg * self, o.team, 'contrecoup');
  s.v = 0; s.embed = 1.4; s.ramCd = 4;
  if (o.oarDmg <= 0 && sinA > 0.5) o.v *= 0.3;
  B.fx.push({ k: 'ram', x: (s.x + o.x) / 2, y: (s.y + o.y) / 2, t0: B.t, t1: B.t + 1.4, r: 10 + dmg / 20 });
  if (dmg > 60) say(B, `🐏 ${nameOf(s)} éperonne ${nameOf(o)} ${sinA > 0.7 ? 'en plein flanc' : headOn ? 'proue contre proue' : ''} !`, s.team, dmg > 150 ? 1 : 0);
}
function rakeCheck(B, s, o) {
  if (!s.d.rake || s.team === o.team || !o.d.oar || o.oarDmg > 0 || s.v < 4) return;
  const cos = Math.cos(angDiff(s.a, o.a));
  if (cos > -0.8) return;   // sens opposés, presque parallèles
  o.oarDmg = 18; killPeople(B, o, 2, s.team);
  B.fx.push({ k: 'splinters', x: o.x, y: o.y, t0: B.t, t1: B.t + 1, r: o.d.len / 2 });
  say(B, `💥 ${nameOf(s)} brise les rames de ${nameOf(o)} !`, s.team);
}
function tryGrapple(B, s, o, gap) {
  if (!s.d.grapple || s.team === o.team || gap > 7 || !s.wantBoard || s.wantBoard !== o.id) return;
  if (s.links.some(l => l.id === o.id)) return;
  if (o.state !== 'ok' || o.d.flags.includes('fireship') && o.ignite > 0) return;
  const rel = Math.abs(s.v - o.v);
  if (rel > 6) return;
  link(s, o, 'grip'); s.capT = 0;
  say(B, `🪝 ${nameOf(s)} lance ses grappins sur ${nameOf(o)} !`, s.team);
}

// ---------- Combat : tirs, armes de bord, abordage ----------
function combat(B, s) {
  const d = s.d;
  if (s.blind > 0) s.blind -= DT;
  // Cible de tir : réévaluée régulièrement
  if (B.tick % 6 === s.id % 6) s.shootTgt = pickShootTarget(B, s);
  const tgt = s.shootTgt ? byId(B, s.shootTgt) : null;
  const borrowed = B.teams[s.team].borrowed > 0;
  const am = accMod(B, s);
  // Troupes de tir sur leur propre pont
  if (!s.derelict) for (const tr of s.troops) {
    if (tr.team !== s.team) continue;
    const T = TROOPS[tr.t]; if (!T.r) continue;
    tr.cd -= DT * (borrowed ? 1.6 : 1) * (1 + U(B, s, 'reload'));
    if (tr.cd > 0) continue;
    // Abordeurs ennemis sur notre pont ? les tireurs de courte portée tirent dessus (pistolets), sinon cible extérieure
    const boarders = s.troops.some(t => t.team !== s.team);
    if (boarders && T.r.rg <= 40) { tr.cd = T.r.cd; const v = s.troops.find(t => t.team !== s.team); if (v && B.R() < T.r.acc) hitTroop(B, s, v, T.r.dmg, T.r.pierce, s.team); continue; }
    if (!tgt || tgt.state !== 'ok') { tr.cd = 0.3; continue; }
    const dd = Math.hypot(tgt.x - s.x, tgt.y - s.y) - tgt.d.len * 0.3;
    const rg = T.r.rg * (d.flags.includes('tower') ? 1.15 : 1);
    if (dd > rg) { tr.cd = 0.25; continue; }
    tr.cd = T.r.cd * (0.85 + B.R() * 0.3);
    if (borrowed && T.r.k !== 'balle') B.teams[s.team].borrowed = Math.max(0, B.teams[s.team].borrowed - 1);
    fireMissile(B, s, tgt, T, dd, am, rg);
  }
  // Armes de bord
  d.weapons.forEach((wk, i) => {
    const W = WEAPONS[wk]; s.wcd[i] -= DT * (0.5 + 0.5 * s.crew / s.crewMax) * (1 + U(B, s, 'reload'));
    if (s.wcd[i] > 0 || s.derelict) return;
    const t = wk === 'paigan' || wk === 'potfeu' || wk === 'feugrec' ? closestEnemy(B, s, W.rg + 30) : tgt;
    if (!t || t.state !== 'ok') { s.wcd[i] = 0.4; return; }
    const dd = Math.hypot(t.x - s.x, t.y - s.y) - (t.d.len + d.len) * 0.25;
    if (dd > W.rg || dd < (W.min || 0)) { s.wcd[i] = 0.4; return; }
    if (W.arc === 'avant') { const b = Math.atan2(t.y - s.y, t.x - s.x); if (Math.abs(angDiff(s.a, b)) > 0.45) { s.wcd[i] = 0.2; return; } }
    if (!lineClear(B.map, s.x, s.y, t.x, t.y)) { s.wcd[i] = 0.5; return; }
    s.wcd[i] = W.cd * (0.9 + B.R() * 0.2);
    fireWeapon(B, s, t, W, dd, am);
  });
  // Canons de bordée
  if (d.guns && !s.derelict) broadside(B, s, am);
  // Abordage : envoi des combattants vers les navires agrippés, mêlée sur le pont
  boarding(B, s);
}
function pickShootTarget(B, s) {
  let best = 0, bs = -1e9;
  const maxR = 160 * (s.d.flags.includes('tower') ? 1.15 : 1) + (s.d.guns ? 120 : 0) + (s.d.weapons.length ? 360 : 0);
  for (const o of near(B, s.x, s.y, maxR)) {
    if (o.team === s.team || o.state !== 'ok' || o.derelict) continue;
    const dd = Math.hypot(o.x - s.x, o.y - s.y);
    if (dd > B.vis && o.fire < 20) continue;
    if (o.disguised && s.team === 0 && dd > 120) continue;
    if (!lineClear(B.map, s.x, s.y, o.x, o.y)) continue;
    let sc = -dd;
    if (s.links.some(l => l.id === o.id)) sc += 300;
    if (o.id === s.tgt) sc += 120;
    if (o.troops.some(t => t.team !== o.team && t.team === s.team)) sc += 200; // nos abordeurs y combattent : on les appuie
    if (o.d.flags.includes('straw')) sc += 40;    // les bateaux de paille attirent l'œil : c'est leur but
    if (o.isFlag) sc += 30;
    if (sc > bs) { bs = sc; best = o.id; }
  }
  return best;
}
function closestEnemy(B, s, r) {
  let best = null, bd = 1e9;
  for (const o of near(B, s.x, s.y, r + 40)) { if (o.team === s.team || o.state !== 'ok' || o.derelict) continue; const dd = Math.hypot(o.x - s.x, o.y - s.y); if (dd < bd) { bd = dd; best = o; } }
  return best;
}
const SPEED = { fleche: 75, carreau: 95, pierre: 60, javelot: 45, balle: 260, boulet: 180, boulet_pierre: 70, pot_feu: 60, bombe: 55, paigan: 40, jet_feu: 50 };
function fireMissile(B, s, t, T, dd, am, rg) { s._shotT = B.t;
  const r = T.r;
  let p = r.acc * (1 - 0.45 * dd / rg) * am * (1 - (t.d.cover || 0) * (r.pierce ? 0.4 : 1));
  if (t.d.flags.includes('straw')) p = Math.max(p, 0.85);       // la paille offre une cible énorme
  if (reedAt(B.map, t.x, t.y) && t.d.len0 < 18) p *= 0.6;        // petits bateaux cachés dans les roseaux
  const hit = B.R() < p;
  const fl = SPEED[r.k] || 80, T1 = B.t + Math.max(0.15, dd / fl);
  const sx = s.x + (B.R() - 0.5) * s.d.len * 0.6, sy = s.y + (B.R() - 0.5) * s.d.beam;
  const ox = (B.R() - 0.5) * (hit ? t.d.len * 0.5 : t.d.len * 1.6 + 20), oy = (B.R() - 0.5) * (hit ? t.d.beam : t.d.beam * 3 + 14);
  const ex = t.x + ox + Math.cos(t.a) * t.v * (T1 - B.t), ey = t.y + oy + Math.sin(t.a) * t.v * (T1 - B.t);
  B.proj.push({ k: r.k, x0: sx, y0: sy, x1: ex, y1: ey, t0: B.t, t1: T1, team: s.team, fire: s.d.flags.includes('fireArrows') });
  if (hit) B.pending.push({ at: T1, kind: 'troop', tid: t.id, from: s.id, team: s.team, dmg: r.dmg * (1 + U(B, s, 'shot')), pierce: r.pierce, k: r.k, fire: (r.k === 'fleche' && (CN.includes(s.civ) || s.civ === 'japon' || s.civ === 'byzance') ? 0.05 : 0) });
}
function fireWeapon(B, s, t, W, dd, am) { s._shotT = B.t;
  let p = W.acc * am * (1 - 0.35 * dd / W.rg) * clamp(t.d.len0 / 30, 0.6, 1.5);
  const hit = B.R() < p;
  const fl = SPEED[W.k] || 70, T1 = B.t + Math.max(0.15, dd / fl);
  const ox = (B.R() - 0.5) * (hit ? t.d.len * 0.4 : 60), oy = (B.R() - 0.5) * (hit ? t.d.beam : 40);
  const ex = t.x + ox, ey = t.y + oy;
  B.proj.push({ k: W.k, x0: s.x, y0: s.y, x1: ex, y1: ey, t0: B.t, t1: T1, team: s.team, arc: W.k === 'bombe' || W.k === 'boulet_pierre' || W.k === 'pot_feu' });
  if (W.k === 'jet_feu') B.fx.push({ k: 'flame', x: s.x + Math.cos(s.a) * s.d.len / 2, y: s.y + Math.sin(s.a) * s.d.len / 2, x1: t.x, y1: t.y, t0: B.t, t1: B.t + 1.1 });
  if (W.k === 'paigan') B.fx.push({ k: 'paigan', sid: s.id, x: t.x, y: t.y, t0: B.t, t1: B.t + 0.8 });
  if (W.splash) B.pending.push({ at: T1, kind: 'splash', x: ex, y: ey, r: W.splash, from: s.id, team: s.team, W });
  else if (hit) B.pending.push({ at: T1, kind: 'hull', tid: t.id, from: s.id, team: s.team, W, mul: 1 + U(B, s, 'shot') });
  else B.pending.push({ at: T1, kind: 'miss', x: ex, y: ey });
}
function broadside(B, s, am) { s._shotT = B.t;
  const fire = (arr, side) => {
    for (let i = 0; i < arr.length; i++) {
      arr[i] -= DT * (0.4 + 0.6 * s.crew / s.crewMax) * (s.d.flags.includes('terror') && s.type === 'qar' ? 0.8 : 1) * (1 + U(B, s, 'guns'));
      if (arr[i] > 0) continue;
      // cible dans l'arc du flanc (60° à 120° de la proue)
      const t = gunTarget(B, s, side);
      if (!t) { arr[i] = 0.3; continue; }
      arr[i] = WEAPONS.canon.cd * (0.9 + B.R() * 0.25);
      const dd = Math.hypot(t.x - s.x, t.y - s.y) - t.d.len * 0.3;
      // munition : boulet rond, boulet ramé (mâture) ou mitraille (équipage)
      const capture = s.goal && s.goal.mode === 'board' || ['ramures', 'faux_pavillon', 'hauts_fonds'].includes(B.teams[s.team].doc) || s.stance === 'abordage';
      const ammo = dd < 110 ? 'mitraille' : capture && t.d.sail && t.sailDmg < 0.6 && dd < 210 ? 'rame' : 'boulet';
      const p = WEAPONS.canon.acc * am * (1 - 0.5 * dd / WEAPONS.canon.rg) * clamp(t.d.len0 / 30, 0.6, 1.5);
      const hit = B.R() < p, T1 = B.t + Math.max(0.1, dd / 180);
      const gx = s.x + Math.cos(s.a) * (i / Math.max(1, arr.length - 1) - 0.5) * s.d.len * 0.7, gy = s.y + Math.sin(s.a) * (i / Math.max(1, arr.length - 1) - 0.5) * s.d.len * 0.7;
      const ex = t.x + (B.R() - 0.5) * (hit ? t.d.len * 0.5 : 50), ey = t.y + (B.R() - 0.5) * (hit ? t.d.beam : 40);
      B.proj.push({ k: ammo === 'mitraille' ? 'mitraille' : 'boulet', x0: gx, y0: gy, x1: ex, y1: ey, t0: B.t, t1: T1, team: s.team });
      B.fx.push({ k: 'smoke', x: gx + Math.cos(s.a + side * Math.PI / 2) * s.d.beam * 0.6, y: gy + Math.sin(s.a + side * Math.PI / 2) * s.d.beam * 0.6, a: s.a + side * Math.PI / 2, t0: B.t, t1: B.t + 2.5 });
      if (hit) B.pending.push({ at: T1, kind: 'gun', tid: t.id, from: s.id, team: s.team, ammo });
      else B.pending.push({ at: T1, kind: 'miss', x: ex, y: ey });
    }
  };
  fire(s.gl, -1); fire(s.gr, 1);
}
function gunTarget(B, s, side) {
  let best = null, bd = 1e9;
  const tg = s.shootTgt ? byId(B, s.shootTgt) : null;
  const cand = tg ? [tg, ...near(B, s.x, s.y, WEAPONS.canon.rg)] : near(B, s.x, s.y, WEAPONS.canon.rg);
  for (const o of cand) {
    if (!o || o.team === s.team || o.state !== 'ok' || o.derelict) continue;
    if (o.disguised && s.team === 0 && Math.hypot(o.x - s.x, o.y - s.y) > 120) continue;
    const dd = Math.hypot(o.x - s.x, o.y - s.y); if (dd > WEAPONS.canon.rg || dd > B.vis && o.fire < 20) continue;
    const rel = angDiff(s.a, Math.atan2(o.y - s.y, o.x - s.x));
    if (Math.sign(rel) !== side || Math.abs(Math.abs(rel) - Math.PI / 2) > 0.55) continue;
    // ne pas tirer dans nos abordeurs
    if (o.troops.some(t => t.team === s.team) && o.troops.some(t => t.team === o.team)) continue;
    if (!lineClear(B.map, s.x, s.y, o.x, o.y)) continue;
    const sc = dd - (o === tg ? 80 : 0);
    if (sc < bd) { bd = sc; best = o; }
  }
  return best;
}
function resolvePending(B) {
  if (!B.pending.length) return;
  const keep = [];
  for (const p of B.pending) {
    if (p.at > B.t) { keep.push(p); continue; }
    if (p.kind === 'miss') { B.fx.push({ k: 'splash', x: p.x, y: p.y, t0: B.t, t1: B.t + 0.9, r: 4 }); continue; }
    if (p.kind === 'splash') {
      B.fx.push({ k: 'boom', x: p.x, y: p.y, t0: B.t, t1: B.t + 1.2, r: p.r });
      for (const o of near(B, p.x, p.y, p.r + 30)) if (o.state === 'ok') { const dd = Math.hypot(o.x - p.x, o.y - p.y) - o.d.beam; if (dd < p.r) { const f = 1 - Math.max(0, dd) / p.r; damageHull(B, o, p.W.dmg * f * (1 - o.d.armor), p.team, 'bombe'); killPeople(B, o, Math.round(p.W.kill * f), p.team); if (p.W.fire && B.R() < 0.4) addFire(o, p.W.fire * f); } }
      continue;
    }
    const t = byId(B, p.tid);
    if (!t || t.state !== 'ok') continue;
    if (p.kind === 'troop') {
      if (t.d.flags.includes('straw')) { // flèches « empruntées »
        if (p.k === 'fleche' || p.k === 'carreau') { B.teams[t.team].borrowed = Math.min(600, B.teams[t.team].borrowed + 1); t._straw = (t._straw || 0) + 1; if (t._straw === 40) say(B, `🌾 Les bateaux de paille de l’ennemi se hérissent de vos flèches… que ses archers vous renvoient !`, t.team, 1); }
        if (p.fire && B.R() < p.fire * 4) addFire(t, 30);
        continue;
      }
      const v = pickVictim(B, t);
      if (v === 'crew') { if (B.R() < p.dmg / 9) { t.crew = Math.max(0, t.crew - 1); } }
      else if (v) hitTroop(B, t, v, p.dmg, p.pierce, p.team);
      if (p.fire && B.R() < p.fire) addFire(t, 18);
    } else if (p.kind === 'hull') {
      const W = p.W;
      damageHull(B, t, W.dmg * (p.mul || 1) * (1 - t.d.armor * 0.7), p.team, W.k);
      killPeople(B, t, W.kill >= 1 ? W.kill : B.R() < W.kill ? 1 : 0, p.team);
      if (W.fire) addFire(t, W.fire);
      if (W.blind) t.blind = W.blind;
      B.fx.push({ k: W.fire ? 'fireburst' : 'hit', x: t.x + (B.R() - 0.5) * t.d.len * 0.4, y: t.y, t0: B.t, t1: B.t + 0.8, r: 6 });
    } else if (p.kind === 'gun') {
      if (p.ammo === 'boulet') { damageHull(B, t, WEAPONS.canon.dmg * (1 - t.d.armor * 0.5), p.team, 'boulet'); if (B.R() < 0.25) killPeople(B, t, 1, p.team); if (B.R() < 0.12) t.leak += 0.25; }
      else if (p.ammo === 'rame') { damageHull(B, t, 3, p.team, 'rame'); if (t.d.sail) t.sailDmg = Math.min(0.85, t.sailDmg + 0.035); }
      else { damageHull(B, t, 1, p.team, 'mitraille'); killPeople(B, t, B.R() < 0.6 ? 1 : 2, p.team, true); }
      B.fx.push({ k: 'hit', x: t.x + (B.R() - 0.5) * t.d.len * 0.5, y: t.y + (B.R() - 0.5) * t.d.beam, t0: B.t, t1: B.t + 0.7, r: 5 });
    }
  }
  B.pending = keep;
}
// Qui reçoit la flèche ? Les troupes sur le pont, ou parfois les marins et rameurs.
function pickVictim(B, t) {
  const n = t.troops.length;
  if (!n || B.R() < t.d.exposed * (t.crew / (t.crew + n + 1)) * 2) return t.crew > 0 ? 'crew' : (n ? t.troops[Math.floor(B.R() * n)] : null);
  return t.troops[Math.floor(B.R() * n)];
}
function hitTroop(B, ship, v, dmg, pierce, team) {
  const T = TROOPS[v.t];
  const dm = pierce ? dmg : Math.max(1, dmg - T.arm * 1.5);
  v.hp -= dm;
  if (v.hp <= 0) { ship.troops.splice(ship.troops.indexOf(v), 1); ship.lastHitBy = team; }
}
function killPeople(B, s, n, team, exposedOnly = false) {
  for (let k = 0; k < n; k++) {
    if (!s.troops.length && s.crew <= 0) return;
    if (s.troops.length && (B.R() < 0.6 || s.crew <= 0)) { s.troops.splice(Math.floor(B.R() * s.troops.length), 1); }
    else if (s.crew > 0 && !exposedOnly) s.crew--;
    else if (s.troops.length) s.troops.splice(Math.floor(B.R() * s.troops.length), 1);
  }
  s.lastHitBy = team; if (team >= 0) B.lastCombatT = B.t;
}
function damageHull(B, s, dmg, team, kind, by) {
  if (s.state !== 'ok' || dmg <= 0) return;
  s.hull -= dmg; if (team >= 0) { s.lastHitBy = team; B.lastCombatT = B.t; s._hitT = B.t; }
  if (s.hull <= 0) sink(B, s, kind, team, by);
}
function addFire(s, v) { s.fire = Math.min(100, s.fire + v * (s.fres || 1) * (s.d.flags.includes('fireproof') ? 0.12 : s.d.flags.includes('straw') ? 2.5 : 1)); }
function igniteFrom(B, f, o) { addFire(o, 85); f.hull = Math.min(f.hull, 1); if (!f._said) { f._said = 1; say(B, `🔥 Le brûlot percute ${nameOf(o)} : tout s’embrase !`, f.team, 1); } }

function sink(B, s, kind, team, by) {
  if (s.state !== 'ok') return;
  const dead = s.troops.length + s.crew;
  s.state = 'sinking'; s.sinkT = 0; s.hull = 0;
  s.sinkX = B.R() < 0.5 ? -1 : 1;
  for (const l of s.links.slice()) { const o = byId(B, l.id); if (o) unlink(s, o); }
  s.links = [];
  s.troops = []; s.crew = 0;
  B.stats.sunk[s.team]++;
  if (s.isFlag && !s.derelict) flagLost(B, s);
  B.fx.push({ k: 'sinkfoam', x: s.x, y: s.y, t0: B.t, t1: B.t + 6, r: s.d.len / 2 });
  say(B, `${s.team === 0 ? '⚓' : '☠'} ${nameOf(s)} ${kind === 'eperon' ? 'éperonné' : kind === 'feu' ? 'dévoré par les flammes' : kind === 'capsize' ? 'chavire' : 'coule'}${dead ? ` : ${dead} hommes engloutis` : ''}.`, s.team === 0 ? 1 : 0, s.d.cost > 120 ? 1 : 0);
}
function flagLost(B, s) {
  const T = B.teams[s.team]; T.morale -= 30; T.flagLost = 1;
  say(B, s.team === 0 ? `📯 Votre navire amiral est perdu ! Vos équipages vacillent.` : `📯 Le navire amiral ennemi est tombé ! Panique dans ses rangs.`, -1, 1);
}

// Abordage : traversée des combattants et mêlée sur les ponts.
// Un soldat qui saute d'un pont à l'autre (pur effet visuel, sans hasard : la simulation reste identique).
function jumpFx(B, s, o, m) { B.fx.push({ k: 'jump', x: s.x, y: s.y, sid: s.id, oid: o.id, team: m.team, melee: !TROOPS[m.t].r || TROOPS[m.t].r.rg < 60, n: B.tick % 7, t0: B.t, t1: B.t + 0.9 }); }
function boarding(B, s) {
  // mêlée sur ce pont
  const mine = s.troops.filter(t => t.team === s.team), foes = s.troops.filter(t => t.team !== s.team);
  if (foes.length) {
    if (B.tick % 10 === s.id % 10) {
      const terrorA = s.d.flags.includes('terror') ? 1 : 0;
      // les assaillants frappent : défenseurs, puis marins
      for (const a of foes) {
        const A = TROOPS[a.t];
        if (mine.length && B.R() < 0.75) { const v = mine[Math.floor(B.R() * mine.length)]; meleeHit(B, s, a, v); }
        else if (s.crew > 0 && B.R() < 0.55) { if (B.R() < A.atk / 9) s.crew--; }
      }
      // les défenseurs et les marins ripostent
      const def = s.troops.filter(t => t.team === s.team);
      const atk = s.troops.filter(t => t.team !== s.team);
      for (const a of def) { if (!atk.length) break; const v = atk[Math.floor(B.R() * atk.length)]; meleeHit(B, s, a, v, terrorA); }
      const sailors = Math.min(s.crew, atk.length);
      for (let k = 0; k < sailors; k++) { const v = atk[Math.floor(B.R() * atk.length)]; if (v && B.R() < 0.4) { v.hp -= TROOPS.marin.atk * (0.6 + B.R() * 0.8); if (v.hp <= 0) s.troops.splice(s.troops.indexOf(v), 1); } }
    }
    // navire pris ?
    const defenders = s.troops.filter(t => t.team === s.team).length;
    const attackers = s.troops.filter(t => t.team !== s.team);
    if (!defenders && s.crew <= 0 && attackers.length) capture(B, s, attackers[0].team);
  }
  // envoi d'abordeurs vers les navires agrippés ou amarrés
  for (const l of s.links) {
    const o = byId(B, l.id); if (!o || o.state !== 'ok') continue;
    if (l.kind === 'lash' && o.team === s.team) { // renforts entre navires amarrés : on va aider le voisin assailli
      const foesThere = o.troops.filter(t => t.team !== o.team).length;
      if (foesThere && B.tick % 8 === 0) { const myFoes = s.troops.some(t => t.team !== s.team); const m = s.troops.find(t => t.team === s.team && (!TROOPS[t.t].r || TROOPS[t.t].r.rg < 60)); if (m && !myFoes && s.troops.filter(t => t.team === s.team).length > 3) { s.troops.splice(s.troops.indexOf(m), 1); o.troops.push(m); jumpFx(B, s, o, m); } }
      continue;
    }
    if (o.team === s.team) continue;
    // chavirer avec les grappins (Égypte) : petit navire, agrippé depuis 5 s
    if (s.d.flags.includes('capsize') && l.kind === 'grip' && o.d.len < s.d.len * 0.95 && o.d.mass < s.d.mass) {
      s.capT += DT;
      if (s.capT > 5) { say(B, `🪝 Les grappins de ${nameOf(s)} font chavirer ${nameOf(o)} !`, s.team, 1); sink(B, o, 'capsize', s.team, s); continue; }
    }
    if (o.d.flags.includes('fireship')) continue;
    const myFoes = s.troops.some(t => t.team !== s.team);
    const gate = 1.2 + s.d.len0 / 25;   // hommes par seconde qui passent bord à bord
    if (B.R() < gate * DT && !myFoes) {
      // on garde quelques défenseurs si l'ennemi a encore des abordeurs
      const meleeHere = s.troops.filter(t => t.team === s.team && (!TROOPS[t.t].r || TROOPS[t.t].r.rg < 60));
      const theirMelee = o.troops.filter(t => t.team === o.team && (!TROOPS[t.t].r || TROOPS[t.t].r.rg < 60)).length;
      const keep = (o.d.grapple && theirMelee > 2) ? Math.min(3, meleeHere.length) : 0;
      const attacker = s.wantBoard === o.id || s.links.find(x => x.id === o.id && x.kind === 'grip' && s.wantBoard);
      const derelict = o.derelict || (!o.troops.some(t => t.team === o.team) && o.crew <= 0);
      if ((attacker || derelict || (!o.troops.some(t => t.team === o.team) && o.crew < 6)) && meleeHere.length > keep) {
        const m = meleeHere[0]; s.troops.splice(s.troops.indexOf(m), 1); o.troops.push(m); jumpFx(B, s, o, m);
      } else if ((attacker || derelict) && !meleeHere.length && derelict) {
        const any = s.troops.find(t => t.team === s.team); if (any && s.troops.filter(t => t.team === s.team).length > 1) { s.troops.splice(s.troops.indexOf(any), 1); o.troops.push(any); jumpFx(B, s, o, any); }
      }
    }
  }
}
function meleeHit(B, ship, a, v, terror = 0) {
  const A = TROOPS[a.t], V = TROOPS[v.t];
  const T = B.teams[a.team];
  let atk = A.atk * (0.6 + B.R() * 0.8) * (T.morale < 60 ? 0.85 : 1) * (A.r && A.r.rg >= 60 ? 0.6 : 1);
  if (terror && a.team === ship.team) atk *= 1.1;
  if (ship.auraT > 0 && a.team === ship.team) atk *= 1.15;
  if (a.team === 0 && B.params.up) atk *= 1 + (B.params.up.melee || 0) / 100;
  const dmg = Math.max(0.5, atk - V.def * 0.45);
  v.hp -= dmg;
  if (v.hp <= 0) ship.troops.splice(ship.troops.indexOf(v), 1);
}
function capture(B, s, team) {
  const from = s.team;
  if (s.isFlag) flagLost(B, s);
  s.isFlag = false;
  s.team = team; s.derelict = false; s.wantBoard = 0; s.goal = null; s.tgt = 0; s.stance = 'auto'; s.lashed = false;
  // une partie des vainqueurs devient l'équipage de prise
  const prize = Math.max(1, Math.min(Math.floor(s.troops.length / 2), Math.ceil(s.crewMax / 2)));
  for (let k = 0; k < prize && s.troops.length > 1; k++) s.troops.pop();
  s.crew = prize;
  for (const l of s.links.slice()) { const o = byId(B, l.id); if (o && o.team === team) unlink(s, o); }
  for (const l of s.links.slice()) { const o = byId(B, l.id); if (o && l.kind === 'lash') unlink(s, o); }
  B.stats.captures[team]++;
  say(B, `🏴 ${nameOf(s)} est pris à l’abordage par ${team === 0 ? 'vos hommes' : 'l’ennemi'} !`, team, 1);
}

// Feu, voies d'eau, naufrage progressif, navires vidés de leur équipage.
function status(B, s) {
  if (s.state === 'sinking') { s.sinkT += DT; s.v *= 0.97; if (s.sinkT > 6) s.state = 'sunk'; return; }
  if (s.state !== 'ok') return;
  if (s.fire > 0) {
    damageHull(B, s, s.fire * 0.055 * DT * (s.d.flags.includes('straw') ? 2 : 1), s.lastHitBy, 'feu');
    if (s.state !== 'ok') return;
    const fight = (1.5 + s.crew * 0.22) * (s.d.flags.includes('fireproof') ? 3 : 1);
    s.fire += (s.fire > 12 ? s.fire * 0.045 : 0) * DT - fight * DT;
    if (B.R() < s.fire / 3000) killPeople(B, s, 1, s.lastHitBy);
    s.fire = clamp(s.fire, 0, 100);
    if (s.fire > 0 && B.tick % 40 === s.id % 40 && s.fire > 50 && !s._fireSaid) { s._fireSaid = 1; say(B, `🔥 ${nameOf(s)} est en flammes !`, s.team === 0 ? 1 : 0); }
  }
  if (s.leak > 0) { damageHull(B, s, s.leak * DT, s.lastHitBy, 'voie'); s.leak = Math.max(0, s.leak - (0.01 + s.crew * 0.006) * DT); }
  if (B.weather === 'tempete' && !s.d.flags.includes('stable')) {
    let k = 0.35 * (s.d.len0 > 35 ? 2 : 1) * (s.d.flags.includes('topheavy') ? 3 : 1) * (s.lashed ? 2.5 : 1);
    damageHull(B, s, k * DT, -1, 'tempete');
  }
  // Navire sans hommes pour le diriger : il ne coule pas, mais il part à la dérive et compte comme perdu.
  if (!s.derelict && !manned(s)) {
    s._loneT = s.crew > 0 ? (s._loneT || 0) + DT : 9;
    if (s._loneT > 2.5) {
      if (s.crew > 0) B.fx.push({ k: 'abandon', sid: s.id, x: s.x, y: s.y, n: Math.min(8, s.crew), t0: B.t, t1: B.t + 5 });
      s.derelict = true; s.goal = null; s.wantBoard = 0; s.crew = 0; s.lashed = false; s.derT = B.t; B.lastCombatT = B.t;
      for (const l of s.links.slice()) { const o = byId(B, l.id); if (o && o.team === s.team) unlink(s, o); }
      if (s.isFlag) flagLost(B, s);
      say(B, `💀 ${nameOf(s)} n’a plus d’hommes pour le diriger : il part à la dérive.`, s.team === 0 ? 1 : 0, s.d.cost > 120 ? 1 : 0);
    }
  } else s._loneT = 0;
  if (s.derelict && s.troops.length) { const t = s.troops[0].team; capture(B, s, t); }
  // brûlot : son équipage l'allume puis l'abandonne
  if (s.ignite > 0) { s.ignite += DT; s.fire = Math.max(s.fire, 80); s.crew = 0; if (s.ignite > 25) damageHull(B, s, 50 * DT, -1, 'feu'); }
}

function forts(B) {
  for (const f of B.forts) {
    for (const tr of f.troops) {
      const T = TROOPS[tr.t]; if (!T.r) continue;
      tr.cd -= DT; if (tr.cd > 0) continue;
      const t = fortTarget(B, f, T.r.rg * 1.15); if (!t) { tr.cd = 0.4; continue; }
      tr.cd = T.r.cd;
      const dd = Math.hypot(t.x - f.x, t.y - f.y);
      fireMissile(B, { x: f.x, y: f.y, d: { len: 10, beam: 10, flags: [] }, team: f.team, civ: '' }, t, T, dd, 1.1, T.r.rg * 1.15);
    }
    for (let i = 0; i < f.guns; i++) {
      f.gcd[i] -= DT; if (f.gcd[i] > 0) continue;
      const t = fortTarget(B, f, 300); if (!t) { f.gcd[i] = 0.5; continue; }
      f.gcd[i] = 12;
      const dd = Math.hypot(t.x - f.x, t.y - f.y), hit = B.R() < 0.45 * (1 - 0.4 * dd / 300), T1 = B.t + dd / 180;
      B.proj.push({ k: 'boulet', x0: f.x, y0: f.y, x1: t.x, y1: t.y, t0: B.t, t1: T1, team: f.team });
      B.fx.push({ k: 'smoke', x: f.x, y: f.y, a: Math.atan2(t.y - f.y, t.x - f.x), t0: B.t, t1: B.t + 2.5 });
      if (hit) B.pending.push({ at: T1, kind: 'gun', tid: t.id, from: 0, team: f.team, ammo: 'boulet' }); else B.pending.push({ at: T1, kind: 'miss', x: t.x + 20, y: t.y });
    }
  }
}
function fortTarget(B, f, r) {
  let best = null, bd = 1e9;
  for (const o of near(B, f.x, f.y, r)) { if (o.team === f.team || o.state !== 'ok' || o.derelict) continue; const dd = Math.hypot(o.x - f.x, o.y - f.y); if (dd > B.vis && o.fire < 20) continue; if (dd < bd) { bd = dd; best = o; } }
  return best;
}

// =================================================================================================================
// FIN DE BATAILLE
// =================================================================================================================
export function fleetValue(B, team) { let v = 0; for (const s of B.ships) if (active(s) && s.team === team) v += s.value * (0.4 + 0.6 * s.hull / s.hullMax); return v; }
function checkEnd(B) {
  const p = B.params, act = [0, 0];
  // Un camp qui n'a plus que des épaves à la dérive (ou des bateaux de paille sans soldats) a perdu, tout de suite.
  for (const s of B.ships) if (active(s) && !(s.d.flags.includes('straw') && !s.troops.length)) act[s.team]++;
  const end = (w, why) => { B.over = true; B.winner = w; B.reason = why; };
  const escorts = B.ships.filter(s => s.escort);
  if (p.goal === 'escorte') {
    const safe = escorts.filter(s => s.escaped).length, lost = escorts.filter(s => !s.escaped && !active(s)).length;
    if (safe && safe + lost === escorts.length) return end(0, `${safe} navire${safe > 1 ? 's' : ''} escorté${safe > 1 ? 's' : ''} sur ${escorts.length} arrivé${safe > 1 ? 's' : ''} à bon port.`);
    if (lost === escorts.length) return end(1, 'Tous les navires escortés ont été perdus.');
  }
  if (p.goal === 'escorte' && !act[1] && escorts.some(s => s.escaped || active(s))) return end(0, 'Plus aucun ennemi : la route est libre pour le convoi.');
  if (p.goal === 'amiral') {
    const f = B.ships.find(s => s.origTeam === 1 && s.isFlagOrig);
    if (f && (!active(f) || f.team !== 1)) return end(0, f.team === 0 ? `Le navire amiral ennemi a été pris à l’abordage !` : `Le navire amiral ennemi a été coulé.`);
  }
  if (p.goal === 'capturer' && B.stats.captures[0] >= (p.count || 3)) return end(0, `${B.stats.captures[0]} navires capturés.`);
  if (!act[0] && !act[1]) return end(-1, 'Les deux flottes sont anéanties.');
  if (!act[0]) return end(1, 'Votre flotte est anéantie.');
  if (!act[1] && p.goal !== 'escorte') return end(0, p.goal === 'survivre' ? 'La flotte ennemie est anéantie avant la fin !' : 'La flotte ennemie est anéantie.');
  // Plus rien à espérer : quand un camp est réduit à presque rien et ne combat plus, il abandonne (pas d'attente inutile).
  if (B.tick % 20 === 0 && B.t > 30 && B.t - B.lastCombatT > 9 && p.goal !== 'escorte') {
    const a = fleetValue(B, 0), b = fleetValue(B, 1);
    if (b < a * 0.18) return end(0, 'Les derniers navires ennemis s’enfuient : la mer est à vous.');
    if (a < b * 0.12 && p.goal !== 'survivre') return end(1, 'Vos derniers navires sont chassés du champ de bataille.');
  }
  if (B.t >= B.maxT) {
    if (p.goal === 'survivre') return end(0, 'Vous avez tenu jusqu’au bout.');
    if (p.goal === 'escorte') return end(1, 'Les navires escortés ne sont pas arrivés à temps.');
    const a = fleetValue(B, 0), b = fleetValue(B, 1);
    return end(a > b * 1.05 ? 0 : b > a * 1.05 ? 1 : -1, 'Le temps est écoulé : la flotte la plus forte l’emporte.');
  }
}
// Étoiles : part de la flotte sauvée (les prises comptent).
export function starsOf(B) {
  if (B.winner !== 0) return 0;
  const start = B.teams[0].startValue || 1;
  const kept = fleetValue(B, 0) + B.teams[0].escapedValue;
  const r = kept / start;
  return r >= 0.7 ? 3 : r >= 0.4 ? 2 : 1;
}

// =================================================================================================================
// INTELLIGENCE : niveau de la flotte (doctrine, phases)
// =================================================================================================================
export function startBattle(B) {
  for (const T of B.teams) T.startValue = B.ships.filter(s => s.team === T.i).reduce((a, s) => a + s.value, 0);
  for (const s of B.ships) if (s.isFlag) s.isFlagOrig = true;
  // Chaque camp a un « cerveau ». Le joueur : ses navires suivent leur posture. Le bot : sa doctrine.
  B.teams[0].ai = { team: 0, plan: 'joueur', phase: 0, t: 0 };
  const doc = B.teams[1].doc ? DOCTRINES[B.teams[1].doc] : null;
  B.teams[1].ai = { team: 1, plan: doc ? doc.plan : 'charge', phase: 0, t: 0, doc: B.teams[1].doc };
  // Brûlots déguisés et faux pavillons
  const ai = B.teams[1].ai;
  if (['brulots', 'approche_cachee'].includes(ai.plan)) for (const s of B.ships) if (s.team === 1 && (ai.plan === 'approche_cachee' || s.d.flags.includes('fireship'))) s.disguised = true;
  // Mal de mer et chaînes (Chibi)
  if (B.params.chain) lashAdjacent(B, B.ships.filter(s => s.team === 0 && !s.escort && s.d.len0 >= 18));
  if (doc) say(B, `${doc.n} — ${doc.desc}`, 1, 2);
}

function centerOf(B, team) { let x = 0, y = 0, n = 0; for (const s of B.ships) if (active(s) && s.team === team) { x += s.x; y += s.y; n++; } return n ? { x: x / n, y: y / n, n } : { x: team ? B.map.w * 0.8 : B.map.w * 0.2, y: B.map.h / 2, n: 0 }; }
function minEnemyDist(B, team) { let best = 1e9; for (const s of B.ships) if (active(s) && s.team === team) for (const o of B.ships) if (active(o) && o.team !== team) { const d = dist2(s.x, s.y, o.x, o.y); if (d < best) best = d; } return Math.sqrt(best); }

function fleetThink(B, T) {
  const ai = T.ai;
  if (B.tick % 5 !== T.i) return;
  ai.t += DT * 5;
  const mine = B.ships.filter(s => active(s) && s.team === T.i);
  if (!mine.length) return;
  const foe = 1 - T.i, ec = centerOf(B, foe), mc = centerOf(B, T.i);
  const gap = B.tick % 20 === T.i ? minEnemyDist(B, T.i) : ai.gap || 9999; ai.gap = gap;
  // Adaptation : si la bataille tourne mal, certaines doctrines changent de plan.
  if (T.i === 1 && B.tick % 100 === 1) {
    const r = fleetValue(B, 1) / Math.max(1, fleetValue(B, 0));
    if (r < 0.4 && !ai.adapted) {
      ai.adapted = 1;
      if (CN.includes(T.civ)) { ai.plan = 'distance'; say(B, `${DOCTRINES.zouwei.n} — l’ennemi rompt le combat pour sauver ses navires et vous harceler de loin.`, 1, 2); }
      else if (['viking', 'danois'].includes(T.civ) && ai.plan !== 'amarre') { ai.plan = 'abordage'; say(B, 'Les Vikings jettent toutes leurs forces à l’abordage.', 1, 1); }
    }
    // Stratagème chinois : si l'ennemi a enchaîné ses navires, envoyer les brûlots dessus.
    if (CN.includes(T.civ) && B.ships.some(s => s.team === 0 && s.lashed && active(s)) && mine.some(s => s.d.flags.includes('fireship')) && ai.plan !== 'brulots' && !ai.sawChain) {
      ai.sawChain = 1; ai.plan = 'brulots'; say(B, `${DOCTRINES.huogong.n} — vos navires enchaînés sont une proie idéale pour les brûlots.`, 1, 2);
    }
  }
  if (T.i === 0) return; // le joueur : postures individuelles (shipThink)
  // Personne ne se bat depuis longtemps : la flotte du bot passe à l'attaque (pas de face-à-face sans fin).
  if (B.t > 30 && B.t - B.lastCombatT > 14 && ai.plan !== 'charge' && ai.plan !== 'escorte') {
    for (const s of mine) { for (const l of s.links.slice()) if (l.kind === 'lash') { const o = byId(B, l.id); if (o) unlink(s, o); } s.lashed = false; s.ord = null; s.hold = 0; }
    ai.plan = 'charge'; ai.phase = 0; B.lastCombatT = B.t;
    say(B, 'Las d’attendre, l’ennemi lève l’ancre et passe à l’attaque !', 1, 1);
  }
  ai.ec = ec; ai.mc = mc;
  const plan = ai.plan;
  const P = PLANS[plan] || PLANS.charge;
  P(B, T, ai, mine, ec, mc, gap);
}

// Les plans assignent à chaque navire un « ordre » (s.ord) que shipThink exécute.
const ORD = (s, o) => { s.ord = o; };
const PLANS = {
  charge(B, T, ai, mine) { for (const s of mine) ORD(s, { k: 'engage' }); },
  abordage(B, T, ai, mine) { for (const s of mine) ORD(s, { k: 'engage', mode: s.d.grapple && melee(s.d) >= 3 ? 'board' : null }); },
  distance(B, T, ai, mine) { for (const s of mine) ORD(s, { k: 'engage', mode: ranged(s.d) || s.d.guns || s.d.weapons.length ? 'shoot' : null, keep: 1 }); },
  distance_chef(B, T, ai, mine) { const f = enemyFlag(B, T.i); for (const s of mine) ORD(s, { k: 'engage', mode: 'shoot', focus: f ? f.id : 0 }); },
  volee_puis_grappins(B, T, ai, mine, ec, mc, gap) {
    if (ai.phase === 0 && (ai.t > 35 || gap < 130)) { ai.phase = 1; say(B, 'Les grappins volent : l’ennemi passe à l’abordage !', 1, 1); }
    for (const s of mine) ORD(s, ai.phase === 0 ? { k: 'engage', mode: 'shoot' } : { k: 'engage', mode: s.d.grapple ? 'board' : 'shoot' });
  },
  embuscade(B, T, ai, mine, ec, mc, gap) {
    for (const s of mine) {
      if (s.role === 'cache' && !s.sprung) {
        const close = B.ships.some(o => active(o) && o.team !== T.i && Math.hypot(o.x - s.x, o.y - s.y) < 210);
        if (close || ai.t > 42) { s.sprung = 1; if (!ai.saidSpring) { ai.saidSpring = 1; say(B, '⚠ Embuscade ! Des navires cachés surgissent sur vos flancs.', 1, 1); } }
        ORD(s, s.sprung ? { k: 'engage' } : { k: 'hold' });
      } else ORD(s, ai.t < 12 ? { k: 'hold' } : { k: 'engage', mode: ranged(s.d) ? 'shoot' : null });
    }
  },
  percee(B, T, ai, mine, ec) {
    // trouver le trou le plus large de la ligne ennemie, y foncer en colonne, puis virer
    const foes = B.ships.filter(o => active(o) && o.team !== T.i).sort((a, b) => a.y - b.y);
    if (!ai.gapY || B.tick % 40 === 0) { let best = ec.y, bw = 0; for (let i = 0; i + 1 < foes.length; i++) { const w = foes[i + 1].y - foes[i].y; if (w > bw) { bw = w; best = (foes[i].y + foes[i + 1].y) / 2; } } ai.gapY = best; }
    const dir = T.i === 1 ? -1 : 1;
    mine.forEach((s, k) => {
      if (!s.through && (s.x - ec.x) * dir > 60) { s.through = 1; if (!ai.saidThrough) { ai.saidThrough = 1; say(B, 'Diekplous : les trières ennemies ont percé votre ligne et virent pour frapper vos poupes !', 1, 1); } }
      if (s.through) ORD(s, { k: 'engage', mode: s.d.ram ? 'ram' : null, rear: 1 });
      else ORD(s, { k: 'goto', x: ec.x + dir * 120, y: ai.gapY + ((k % 3) - 1) * 18, thr: 1, engageNear: 45 });
    });
  },
  debordement(B, T, ai, mine, ec) {
    const dir = T.i === 1 ? -1 : 1;
    for (const s of mine) {
      if (s.role === 'centre' || !s.role) { ORD(s, ai.t < 20 ? { k: 'hold' } : { k: 'engage' }); continue; }
      const top = s.role === 'aileA';
      if (!s.wide) { const wy = top ? B.map.h * 0.1 : B.map.h * 0.9; ORD(s, { k: 'goto', x: ec.x + dir * 40, y: wy, thr: 1, engageNear: 80 }); if (Math.hypot(s.x - (ec.x + dir * 40), s.y - wy) < 120 || ai.t > 60) s.wide = 1; }
      else ORD(s, { k: 'engage', mode: s.d.ram ? 'ram' : null, flank: 1 });
    }
  },
  cercle(B, T, ai, mine, ec, mc, gap) {
    if (ai.phase === 0 && (gap < 130 || ai.t > 32)) { ai.phase = 1; say(B, 'Le cercle s’ouvre : les navires ennemis jaillissent proue en avant !', 1, 1); }
    for (const s of mine) ORD(s, ai.phase === 0 ? { k: 'hold', face: Math.atan2(s.y - mc.y, s.x - mc.x) } : { k: 'engage', mode: s.d.ram ? 'ram' : null });
  },
  eperon_frontal(B, T, ai, mine) { for (const s of mine) ORD(s, { k: 'engage', mode: s.d.ram ? 'ram' : null, headOn: 1 }); },
  siege(B, T, ai, mine, ec, mc, gap) {
    for (const s of mine) {
      if (s.d.weapons.includes('catapulte') || s.d.weapons.includes('trebuchet') || s.d.len0 >= 45) ORD(s, { k: 'engage', mode: 'shoot', slow: 1 });
      else ORD(s, gap < 260 ? { k: 'engage', mode: s.d.ram ? 'ram' : null, guard: 1 } : { k: 'goto', x: ec.x + (T.i ? 1 : -1) * 220, y: s.y * 0.7 + ec.y * 0.3, thr: 0.5 });
    }
  },
  brulots(B, T, ai, mine, ec) {
    // Sun Zi : « le feu se lance d'en haut du vent ». Les brûlots partent les premiers, déguisés ; la flotte suit à distance.
    const fav = windFavors(B, T.i);
    const fires = mine.filter(s => s.d.flags.includes('fireship'));
    const targets = B.ships.filter(o => active(o) && o.team !== T.i).sort((a, b) => (b.lashed ? 2 : 0) + b.d.cost / 100 - ((a.lashed ? 2 : 0) + a.d.cost / 100));
    fires.forEach((s, k) => { const t = targets[k % Math.max(1, targets.length)]; ORD(s, t ? { k: 'fireship', id: t.id } : { k: 'engage' }); });
    const burning = B.ships.some(o => o.team !== T.i && o.state === 'ok' && o.fire > 30);
    if (burning && !ai.saidFire) { ai.saidFire = 1; say(B, '🔥 « Les déserteurs » étaient des brûlots ! Le vent pousse l’incendie sur votre flotte.', 1, 1); }
    for (const s of mine) if (!s.d.flags.includes('fireship')) ORD(s, burning || ai.t > 50 || fav < 0.1 ? { k: 'engage' } : { k: 'follow', dist: 220 });
  },
  paille(B, T, ai, mine, ec, mc) {
    const straw = mine.filter(s => s.d.flags.includes('straw'));
    if (ai.phase === 0 && (T.borrowed > 80 || ai.t > 55)) { ai.phase = 1; say(B, `🏹 L’ennemi a « emprunté » ${T.borrowed} flèches… et attaque avec !`, 1, 1); }
    for (const s of straw) ORD(s, { k: 'bait' });
    for (const s of mine) if (!s.d.flags.includes('straw')) ORD(s, ai.phase === 0 ? { k: 'hold' } : { k: 'engage', mode: ranged(s.d) ? 'shoot' : null });
  },
  attente(B, T, ai, mine, ec, mc, gap) {
    if (ai.phase === 0 && (gap < 200 || ai.t > 38)) { ai.phase = 1; say(B, 'Rameurs reposés, l’ennemi contre-attaque vos équipages fatigués !', 1, 1); }
    for (const s of mine) ORD(s, ai.phase === 0 ? { k: 'hold' } : { k: 'engage' });
  },
  feinte(B, T, ai, mine, ec, mc) {
    const dir = T.i === 1 ? -1 : 1;
    if (ai.phase === 0 && ai.t > 28) { ai.phase = 1; say(B, 'Bruit à l’est, attaque à l’ouest : le gros de la flotte ennemie frappe votre autre flanc !', 1, 1); }
    mine.forEach((s, k) => {
      const decoy = s.role === 'aileA';
      if (decoy) ORD(s, { k: 'goto', x: ec.x - dir * 60, y: B.map.h * 0.15, thr: 0.9, engageNear: 140 });
      else if (ai.phase === 0) ORD(s, { k: 'goto', x: mc.x + dir * 60, y: B.map.h * 0.72, thr: 0.4 });
      else ORD(s, { k: 'engage', flank: 1 });
    });
  },
  tenaille(B, T, ai, mine, ec, mc, gap) {
    // Baekgang : le centre tient, puis les deux ailes se referment derrière l'ennemi.
    if (ai.phase === 0 && (gap < 190 || ai.t > 32)) ai.phase = 1;
    if (ai.phase === 1 && !ai.said) { ai.said = 1; say(B, '關門 · Les ailes ennemies se referment derrière vous : la porte est fermée !', 1, 1); }
    const dir = T.i === 1 ? -1 : 1;
    for (const s of mine) {
      if (s.role === 'centre' || !s.role) ORD(s, ai.phase === 0 ? { k: 'hold' } : { k: 'engage', mode: 'shoot' });
      else { const top = s.role === 'aileA'; const behind = { x: ec.x - dir * 160, y: top ? ec.y - 160 : ec.y + 160 };
        if (ai.phase === 0) ORD(s, { k: 'hold' });
        else if (!s.closed) { ORD(s, { k: 'goto', x: behind.x, y: clamp(behind.y, 40, B.map.h - 40), thr: 1, engageNear: 60 }); if (Math.hypot(s.x - behind.x, s.y - behind.y) < 110 || ai.t > 100) s.closed = 1; }
        else ORD(s, { k: 'engage', rear: 1 }); }
    }
  },
  chef(B, T, ai, mine) { const f = enemyFlag(B, T.i) || bigEnemy(B, T.i); for (const s of mine) ORD(s, { k: 'engage', focus: f ? f.id : 0 }); },
  retraite_feinte(B, T, ai, mine, ec, mc) {
    const dir = T.i === 1 ? -1 : 1;
    if (!ai.lure) { // point de repli : haut-fond ou île près de notre zone
      const z = zoneOf(B, T.i); ai.lure = { x: (z.x0 + z.x1) / 2 + dir * 40, y: B.map.h / 2 };
      // chercher un haut-fond (les gros poursuivants s'y échouent)
      let best = null; for (let y = 40; y < B.map.h; y += 30) for (let x = z.x0 + 20; x < z.x1; x += 30) if (depthAt(B.map, x, y) === D_SHOAL) { best = { x, y }; break; }
      if (best && mine.every(s => s.d.draft === 0)) ai.lure = best;
    }
    if (ai.phase === 0 && ai.t > 14) { ai.phase = 1; say(B, 'L’ennemi recule en désordre… ou fait-il semblant ?', 1, 1); }
    const pursuers = B.ships.filter(o => active(o) && o.team !== T.i && Math.hypot(o.x - ai.lure.x, o.y - ai.lure.y) < 260).length;
    if (ai.phase === 1 && (pursuers >= 2 || ai.t > 70)) { ai.phase = 2; say(B, 'Volte-face ! La « fuite » était un piège.', 1, 1); }
    for (const s of mine) {
      if (s.role === 'cache' && ai.phase < 2) { ORD(s, { k: 'hold' }); continue; }
      if (ai.phase === 0) ORD(s, { k: 'engage', mode: ranged(s.d) ? 'shoot' : null });
      else if (ai.phase === 1) ORD(s, { k: 'goto', x: ai.lure.x + (s.id % 5 - 2) * 25, y: ai.lure.y + (s.id % 7 - 3) * 25, thr: 0.85 });
      else ORD(s, { k: 'engage' });
    }
  },
  amarre(B, T, ai, mine) {
    for (const s of mine) {
      if (s.lashed) ORD(s, { k: 'hold' });
      else ORD(s, { k: 'engage', guard: 1 });
    }
  },
  approche_cachee(B, T, ai, mine, ec, mc, gap) {
    if (ai.phase === 0 && gap < 110) { ai.phase = 1; for (const s of mine) s.disguised = false; say(B, B.vis < 500 ? '⚠ Des navires surgissent du néant, à bout portant !' : '🏴‍☠️ Le pavillon ami tombe : le pavillon noir est hissé !', 1, 1); }
    for (const s of mine) ORD(s, ai.phase === 0 ? { k: 'engage', holdFire: 1, mode: 'board' } : { k: 'engage', mode: s.d.grapple && melee(s.d) > 4 ? 'board' : null });
  },
  leurres(B, T, ai, mine, ec, mc) {
    const dir = T.i === 1 ? -1 : 1;
    for (const s of mine) {
      if (s.role === 'ecran') ORD(s, { k: 'bait' });
      else ORD(s, ai.t < 30 ? { k: 'goto', x: mc.x, y: B.map.h * 0.8, thr: 0.6 } : { k: 'engage', flank: 1 });
    }
  },
  raid(B, T, ai, mine) {
    // Attaques éclair : petits groupes sur le navire ennemi le plus isolé, puis repli.
    const foes = B.ships.filter(o => active(o) && o.team !== T.i);
    if (!foes.length) return;
    const iso = foes.map(o => ({ o, d: Math.min(...foes.filter(p => p !== o).map(p => Math.hypot(p.x - o.x, p.y - o.y)), 9999) - o.d.cost * 0.3 })).sort((a, b) => b.d - a.d);
    mine.forEach((s, k) => {
      s.raidT = (s.raidT || 0) - DT * 5;
      if (s.raidT > 0) { ORD(s, { k: 'flee' }); return; }
      const t = iso[k % Math.min(3, iso.length)].o;
      if (s.hull < s.hullMax * 0.45 && !s.fled) { s.fled = 1; s.raidT = 12; }
      ORD(s, { k: 'engage', focus: t.id, mode: s.d.flags.includes('fireship') ? null : s.d.grapple ? 'board' : null });
    });
    for (const s of mine) if (s.d.flags.includes('fireship')) { const t = iso[0].o; ORD(s, { k: 'fireship', id: t.id }); }
  },
  vagues(B, T, ai, mine) {
    const n = Math.min(3, 1 + Math.floor(ai.t / 18));
    if (n !== ai.wave) { ai.wave = n; if (n > 1) say(B, `⚔ Nouvelle vague d’assaut ennemie (${n}/3) !`, 1, 1); }
    mine.forEach((s, k) => ORD(s, k % 3 < n ? { k: 'engage', mode: s.d.grapple ? 'board' : null } : { k: 'hold' }));
  },
  un_par_un(B, T, ai, mine) {
    let t = ai.cur ? byId(B, ai.cur) : null;
    if (!t || !active(t) || t.team === T.i) {
      const foes = B.ships.filter(o => active(o) && o.team !== T.i);
      if (!foes.length) return;
      // le bout de la ligne : le navire le plus excentré
      const c = centerOf(B, 1 - T.i);
      foes.sort((a, b) => Math.abs(b.y - c.y) - Math.abs(a.y - c.y));
      t = foes[0]; ai.cur = t.id; if (ai.n++) say(B, `L’ennemi s’attaque au navire suivant : ${nameOf(t)}.`, 1); else ai.n = 1;
    }
    for (const s of mine) ORD(s, { k: 'engage', focus: t.id, mode: s.d.grapple ? 'board' : null });
  },
  feu(B, T, ai, mine) { for (const s of mine) ORD(s, { k: 'engage', mode: s.d.weapons.includes('feugrec') ? 'close' : 'shoot' }); },
  demater_aborder(B, T, ai, mine) { for (const s of mine) ORD(s, { k: 'engage', mode: s.d.guns && s.troops.length < 18 ? 'shoot' : 'board', prize: 1 }); },
  bordees(B, T, ai, mine) { const lead = mine[0]; mine.forEach((s, k) => ORD(s, { k: 'engage', mode: 'broadside', lead: k ? mine[k - 1].id : 0 })); },
  escorte(B, T, ai, mine) {
    for (const s of mine) {
      if (!s.d.guns && !ranged(s.d) && s.troops.length < 8 || s.type === 'fluyt') ORD(s, { k: 'flee', slow: 1 });
      else ORD(s, { k: 'engage', guard: 1, mode: 'shoot' });
    }
  },
  joueur() {},
};
function enemyFlag(B, team) { return B.ships.find(o => active(o) && o.team !== team && o.isFlag) || null; }
function bigEnemy(B, team) { let b = null; for (const o of B.ships) if (active(o) && o.team !== team && (!b || o.d.cost > b.d.cost)) b = o; return b; }

// =================================================================================================================
// INTELLIGENCE : niveau du navire (cible, manœuvre)
// =================================================================================================================
function shipThink(B, s) {
  s._far = !s.links.length && B.vis > 500 && !closestEnemy(B, s, 300);
  if (!reflex(B, s)) shipThink0(B, s);
  if (!(B.params.oldAI && B.params.oldAI[s.team])) dodgeHulls(B, s); safety(B, s);
}
const isMelee = t => !TROOPS[t.t].r || TROOPS[t.t].r.rg < 60;
// Force au corps à corps des hommes d'un camp sur un pont.
function meleePow(s, team) { let p = 0; for (const t of s.troops) if (t.team === team) p += (TROOPS[t.t].atk + TROOPS[t.t].def * 0.5) * (isMelee(t) ? 1 : 0.55) * Math.sqrt(t.hp / 12); return p; }
const sideF = s => (s.auraT > 0 ? 1.12 : 1);
// Rapport de force si s aborde e (en comptant ceux, des deux camps, déjà accrochés à la cible).
function boardOdds(B, s, e) {
  let a = meleePow(s, s.team) * sideF(s), d = meleePow(e, e.team) * sideF(e) + e.crew * 0.9;
  for (const l of e.links) { const o = byId(B, l.id); if (!o || o === s || o.state !== 'ok' || o.derelict) continue;
    if (o.team === s.team) a += meleePow(o, s.team) * 0.8; else if (l.kind === 'lash') d += meleePow(o, o.team) * 0.5; }
  a += meleePow(e, s.team);
  return a / (a + d + 0.01);
}
function shootPow(s) {
  let p = 0; for (const t of s.troops) if (t.team === s.team && TROOPS[t.t].r && TROOPS[t.t].r.rg >= 60) p += TROOPS[t.t].r.dmg * TROOPS[t.t].r.acc / TROOPS[t.t].r.cd * (TROOPS[t.t].r.pierce ? 1.25 : 1);
  return p;   // points de vie par seconde
}
function hullPow(s) { let p = s.d.guns * WEAPONS.canon.dmg * 0.35 / WEAPONS.canon.cd * 1.6; for (const w of s.d.weapons) if (WEAPONS[w].rg > 100) p += (WEAPONS[w].dmg + (WEAPONS[w].fire || 0) * 1.6) * WEAPONS[w].acc / WEAPONS[w].cd; return p; }
function peopleHp(s) { let p = s.crew * 6; for (const t of s.troops) if (t.team === s.team) p += t.hp + TROOPS[t.t].arm * 4; return p + 1; }
function ramGain(s, e, sinA) { const v = Math.max(4, (s._vmax || 6) * 1.15); return Math.min(1.1, (s.d.ram * Math.sqrt(s.d.mass) * v * v * 1.1 * (0.35 + 0.65 * sinA) + 10) / Math.max(20, e.hull)); }

// Un capitaine compare, pour une cible donnée, ce qu'il gagnerait à l'aborder, l'éperonner ou la cribler de loin.
function weigh(B, s, e, only) {
  const dd = Math.hypot(e.x - s.x, e.y - s.y), vs = Math.max(2, s._vmax || s.d.oar || s.d.sail || 4), ve = e._vmax || 4;
  const busy = e.links.length > 0 || e.aground > 0 || e.embed > 0 || e.oarDmg > 0 || e.lashed;
  const val = e.value * (0.55 + 0.45 * e.hull / e.hullMax) + (e.isFlag ? 35 : 0), me = s.value * (0.5 + 0.5 * s.hull / s.hullMax);
  const claws = e.d.weapons.includes('paigan') || e.d.weapons.includes('feugrec') ? me * 0.6 : 0;   // mieux vaut ne pas serrer de près un navire à bras écraseurs
  let mode = null, best = -1e9;
  const put = (m, u) => { if (u > best) { best = u; mode = m; } };
  if (s.d.grapple && (!only || only === 'board') && s.troops.some(isMelee)) {
    const o = boardOdds(B, s, e), catchable = busy ? 1 : vs > ve * 0.95 ? 0.9 : 0.6;
    put('board', (val * 0.85 * o * o * catchable - me * (1 - o) * 1.1 - claws) * (e.fire > 25 ? 0.2 : 1));
  }
  if (s.d.ram >= 1 && (!only || only === 'ram')) {
    const sinA = Math.abs(Math.sin(angDiff(s.a, e.a))), g = ramGain(s, e, busy ? 0.95 : Math.max(0.7, sinA));
    const nimble = clamp(1.05 - (e.d.turn - s.d.turn * 0.6) / 110, 0.35, 0.95), back = e.d.grapple ? 1 - boardOdds(B, s, e) : 0;
    put('ram', val * g * (busy ? 1 : nimble) - me * (0.08 + (g > 0.9 ? 0.05 : 0.3) * back) - claws * 0.7);
  }
  const near2 = s.d.weapons.includes('paigan') || s.d.weapons.includes('feugrec') || s.d.weapons.includes('potfeu');
  if (near2 && (!only || only === 'close')) put('close', val * (s.d.weapons.includes('potfeu') ? 0.7 : 1.1) - me * 0.1);
  const sp = shootPow(s), hp = hullPow(s);
  if ((sp > 0 || hp > 0) && (!only || only === 'shoot' || only === 'broadside')) {
    const kill = Math.min(0.75, sp * (1 - (e.d.cover || 0) * 0.7) * 22 / peopleHp(e) + hp * 30 / Math.max(30, e.hull));
    const back = Math.min(0.6, shootPow(e) * (1 - (s.d.cover || 0) * 0.7) * 22 / peopleHp(s) + hullPow(e) * 30 / Math.max(30, s.hull));
    const kite = 1.6 * (vs > ve * 1.08 && e.d.grapple ? 1.2 : 1);
    put(s.d.guns >= 4 ? 'broadside' : 'shoot', val * kill * kite - me * back * 0.35);
  }
  return { u: best / (me + val * 0.5), mode };   // gain rapporté à ce qu'on engage : environ de -1 à 1,5
}
// Conseil de guerre (une fois par seconde et par camp) : on répartit les cibles pour concentrer les forces là où l'on gagne,
// au lieu d'un duel par navire. Chaque capitaine garde sa cible si elle reste presque aussi bonne (pas d'hésitation).
function assignFleet(B, team) {
  if (B.params.oldAI && B.params.oldAI[team]) return;
  const mine = [], foes = [];
  for (const s of B.ships) if (active(s)) { if (s.team === team) { if (!s.lashed && !s.d.flags.includes('fireship')) mine.push(s); } else if (!(s.disguised && team === 0)) foes.push(s); }
  if (!foes.length) return;
  const cand = [];
  for (const s of mine) {
    const only = s.ord && team === 1 ? s.ord.mode : { abordage: 'board', eperon: 'ram', tir: s.d.guns >= 4 ? 'broadside' : 'shoot' }[s.stance];
    for (const e of foes) {
      const dd = Math.hypot(e.x - s.x, e.y - s.y);
      if (dd > B.vis + 80 && e.fire < 20 && B.vis < 500) continue;
      let w = weigh(B, s, e, only || null); if (!w.mode) w = weigh(B, s, e, null); if (!w.mode) continue;
      let u = w.u * 110 - dd + (1 - e.hull / e.hullMax) * 60;
      if (s.asg && s.asg.id === e.id) u += 30;
      if (depthAt(B.map, e.x, e.y) < needDepth(s.d)) u -= 60;
      if (e.d.flags.includes('straw')) u -= 25;
      cand.push({ s, e, u, g: w.u, mode: w.mode, dd });
    }
  }
  cand.sort((a, b) => b.u - a.u || a.s.id - b.s.id);
  const load = new Map(), done = new Set();
  // 1er tour : la meilleure affaire d'abord ; une cible reçoit assez de navires pour être submergée, pas davantage.
  for (const pass of [1.6, 2.6, 99]) for (const c of cand) {
    if (done.has(c.s.id)) continue;
    const l = load.get(c.e.id) || 0, need = Math.max(20, c.e.value) * pass;
    if (l >= need) continue;
    load.set(c.e.id, l + c.s.value * (c.mode === 'shoot' || c.mode === 'broadside' ? 0.7 : 1)); done.add(c.s.id);
    c.s.asg = { id: c.e.id, mode: c.mode, g: c.g };
  }
}

// Réflexes de survie : ils passent avant les ordres (rendent vrai si le navire est occupé à se sauver).
function reflex(B, s) {
  if (B.params.oldAI && B.params.oldAI[s.team]) return false;
  if (s.lashed || s.derelict || s.aground > 0 || s.embed > 0 || s.escort) return false;
  const oar = s.d.oar > 0;
  // Abordage perdu d'avance : on tranche les grappins à la hache et on s'éloigne.
  const grips = s.links.filter(l => l.kind === 'grip');
  if (grips.length) {
    const foes = grips.map(l => byId(B, l.id)).filter(o => o && o.team !== s.team && !o.derelict);
    if (!foes.length) return false;
    const inv = meleePow(s, 1 - s.team), my = meleePow(s, s.team) + s.crew * 0.9;
    let th = inv; for (const o of foes) th += meleePow(o, o.team);
    if (!inv && my < th * 0.4 && s.stance !== 'abordage' && s.d.oar && (s._cutT = (s._cutT || 0) + 0.25) > 3) {
      s._cutT = 0;
      if (B.R() < 0.55) { for (const o of foes) unlink(s, o); s.backT = 0; s._fleeT = B.t + 7; B.fx.push({ k: 'splinters', x: s.x, y: s.y, t0: B.t, t1: B.t + 0.8, r: s.d.beam }); say(B, `🪓 ${nameOf(s)} tranche les grappins et s’échappe !`, s.team); }
    }
    return false;
  }
  if (s.d.flags.includes('fireship')) return false;
  // Brûlot en feu, ou navire en flammes trop proche : on s'écarte, en travers de sa route.
  for (const o of near(B, s.x, s.y, 130 + s.d.len / 2)) {
    if (o === s || o.state !== 'ok') continue;
    const danger = o.team !== s.team && o.d.flags.includes('fireship') && !o.disguised ? 1 : o.fire > 45 ? 0.6 : 0;
    if (!danger) continue;
    const dd = Math.hypot(o.x - s.x, o.y - s.y); if (dd > (danger === 1 ? 130 : 45) + (s.d.len + o.d.len) / 2) continue;
    const away = Math.atan2(s.y - o.y, s.x - o.x);
    s.wantBoard = 0; s.goal = { a: avoid(B, s, away + clamp(angDiff(away, s.a), -0.7, 0.7)), thr: 1, sprint: oar }; return true;
  }
  if (s._fleeT > B.t) { const e = closestEnemy(B, s, 200); if (e) { s.wantBoard = 0; steerHeading(B, s, Math.atan2(s.y - e.y, s.x - e.x), 1); s.goal.sprint = true; return true; } }
  // Un éperon nous arrive dans le flanc : on lui présente la proue, ou on file hors de sa route.
  if (s.d.turn > 14) for (const o of near(B, s.x, s.y, 120)) {
    if (o.team === s.team || !active(o) || !(o.d.ram >= 1) || o.v < 4 || o.ramCd > 0) continue;
    const dx = s.x - o.x, dy = s.y - o.y, dd = Math.hypot(dx, dy) || 1, aim = Math.abs(angDiff(o.a, Math.atan2(dy, dx)));
    if (aim > 0.45) continue;
    const tHit = (dd - s.d.len * 0.3) / Math.max(3, o.v); if (tHit > 6 || tHit < 0.6) continue;
    const back = Math.atan2(-dy, -dx), turnTo = Math.abs(angDiff(s.a, back)), tr = turnRate(B, s);
    s.wantBoard = s.wantBoard && turnTo < 0.5 ? s.wantBoard : 0;
    if (turnTo / tr < tHit * 0.9) s.goal = { a: back, thr: s.d.ram ? 1 : 0.5, sprint: !!s.d.ram && turnTo < 0.4 };
    else { const side = angDiff(o.a, s.a) >= 0 ? 1 : -1; s.goal = { a: avoid(B, s, o.a + side * 1.35), thr: 1, sprint: oar }; }   // on accélère pour qu'il passe derrière la poupe
    return true;
  }
  return false;
}
// On contourne les épaves, les alliés et les navires en flammes (tout ce qui n'est pas la cible).
function dodgeHulls(B, s) {
  const g = s.goal; if (!g || g.thr <= 0.05 || s.lashed || s.links.length) return;
  const tgtId = s.wantBoard || s.tgt, look = s.d.len * 0.7 + Math.abs(s.v) * 4 + 12;
  let push = 0, worst = 1e9;
  for (const o of near(B, s.x + Math.cos(g.a) * look * 0.5, s.y + Math.sin(g.a) * look * 0.5, look * 0.5 + 45)) {
    if (o === s || o.state !== 'ok' && o.state !== 'sinking') continue;
    if (o.id === tgtId && active(o)) continue;
    if (o.team !== s.team && active(o) && s.d.ram >= 1) continue;
    const dx = o.x + Math.cos(o.a) * o.v * 1.5 - s.x, dy = o.y + Math.sin(o.a) * o.v * 1.5 - s.y, f = dx * Math.cos(g.a) + dy * Math.sin(g.a), l = -dx * Math.sin(g.a) + dy * Math.cos(g.a);
    const cr = Math.abs(Math.sin(angDiff(g.a, o.a))), w = s.d.beam * 0.6 + o.d.beam * 0.5 * (1 - cr) + o.d.len * 0.5 * cr + 5;
    if (f < -4 || f > look + w || Math.abs(l) > w) continue;
    if (f < worst) { worst = f; push = (l > 0 ? -1 : 1) * clamp((w - Math.abs(l) + 4) / Math.max(12, f), 0.12, 1.1); }
  }
  if (push) { g.a += push; if (worst < s.d.len * 0.6) g.thr = Math.min(g.thr, 0.55); if (worst < 60) g.sprint = false; }
}
// ---------- Pilote de sécurité : ne jamais se jeter sur une rive ou un haut-fond ----------
// Carte des distances (en m) jusqu'à l'eau trop basse pour ce tirant d'eau (ou le bord de la carte), calculée une fois.
function clearMap(map, need) {
  map._clr = map._clr || {};
  if (map._clr[need]) return map._clr[need];
  const { gw, gh } = map, D = new Float32Array(gw * gh), INF = 1e6, R2 = Math.SQRT2 * CELL;
  for (let i = 0; i < gw * gh; i++) { const x = i % gw, y = (i / gw) | 0; D[i] = map.depth[i] < need ? 0 : (x === 0 || y === 0 || x === gw - 1 || y === gh - 1) ? CELL : INF; }
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x; let v = D[i];
    if (x > 0) v = Math.min(v, D[i - 1] + CELL); if (y > 0) { v = Math.min(v, D[i - gw] + CELL); if (x > 0) v = Math.min(v, D[i - gw - 1] + R2); if (x < gw - 1) v = Math.min(v, D[i - gw + 1] + R2); } D[i] = v; }
  for (let y = gh - 1; y >= 0; y--) for (let x = gw - 1; x >= 0; x--) { const i = y * gw + x; let v = D[i];
    if (x < gw - 1) v = Math.min(v, D[i + 1] + CELL); if (y < gh - 1) { v = Math.min(v, D[i + gw] + CELL); if (x < gw - 1) v = Math.min(v, D[i + gw + 1] + R2); if (x > 0) v = Math.min(v, D[i + gw - 1] + R2); } D[i] = v; }
  return (map._clr[need] = D);
}
function clearAt(map, D, x, y) {
  if (x < 10 || y < 10 || x > map.w - 10 || y > map.h - 10) return 0;
  const gx = (x / CELL) | 0, gy = (y / CELL) | 0;
  return D[gy * map.gw + gx] - CELL * 0.5;
}
// Simule quelques secondes sur un cap (avec le vrai rayon de virage) et renvoie l'espace libre le plus faible rencontré.
function headingClear(B, s, D, h, v) {
  const tr = turnRate(B, s); let a = s.a, x = s.x, y = s.y, m = 1e6;
  for (let t = 0.5; t <= 5; t += 0.5) {
    a += clamp(angDiff(a, h), -tr * 0.5, tr * 0.5);
    x += Math.cos(a) * v * 0.5 + B.current.x * 0.5; y += Math.sin(a) * v * 0.5 + B.current.y * 0.5;
    const bx = x + Math.cos(a) * s.d.len * 0.5, by = y + Math.sin(a) * s.d.len * 0.5;
    m = Math.min(m, clearAt(B.map, D, x, y), clearAt(B.map, D, bx, by) + 2);
  }
  return m;
}
function safety(B, s) {
  const g = s.goal; if (!g || g.thr <= 0.05 || s.state !== 'ok' || s.derelict || s.lashed || s.aground > 0) return;
  const d = s.d, D = clearMap(B.map, needDepth(d));
  const margin = d.beam * 0.5 + 6;
  const v = Math.max(Math.abs(s.v), (s._vmax || 3) * g.thr, 1.5);
  const sailOnly = d.sail && !(d.oar && d.oar >= d.sail * 0.6) && B.wind.f > 0.08, ng = sailOnly ? noGo(d.rig) : 0;
  const ok = h => !sailOnly || Math.abs(angDiff(B.wind.a, h)) >= ng - 0.02;
  const c0 = headingClear(B, s, D, g.a, v);
  if (c0 >= margin + 4) return;
  let best = g.a, bestSc = -1e9, bestC = c0;
  for (const k of [0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.3, -1.3, 1.8, -1.8, 2.4, -2.4, Math.PI]) {
    const h = g.a + k; if (!ok(h)) continue;
    const c = headingClear(B, s, D, h, v), sc = Math.min(c, margin + 25) - Math.abs(k) * 6;
    if (sc > bestSc) { bestSc = sc; best = h; bestC = c; }
  }
  if (bestC > c0) g.a = best;
  // pas de cap vraiment sûr : on lève le pied pour virer plus court
  if (Math.max(bestC, c0) < margin) { g.thr = Math.min(g.thr, 0.3); g.sprint = false; }
  if (clearAt(B.map, D, s.x + Math.cos(s.a) * d.len * 0.5, s.y + Math.sin(s.a) * d.len * 0.5) < 3) g.thr = Math.min(g.thr, 0.15);
}
function shipThink0(B, s) {
  const d = s.d;
  if (s.lashed) { s.goal = { a: s.a, thr: 0 }; return; }
  // Navire qui veut avancer mais n'avance plus (vent debout, coincé contre un allié ou une rive) : il se dégage.
  if (s._unstickT > B.t) { s.goal = { a: avoid(B, s, s._unstickA), thr: 1 }; return; }
  const wantsMove = s.goal && s.goal.thr > 0.3 && !s.links.length && s.aground <= 0 && s.embed <= 0;
  s._slowT = wantsMove && Math.abs(s.v) < 0.8 ? (s._slowT || 0) + 0.25 : 0;
  if (s._slowT > 4) {
    s._slowT = 0; s._unstickT = B.t + 5;
    const e = closestEnemy(B, s, 3000), b = e ? Math.atan2(e.y - s.y, e.x - s.x) : s.a;
    if (d.sail && !(d.oar >= d.sail * 0.6) && B.wind.f > 0.08) { const a1 = B.wind.a + 1.3, a2 = B.wind.a - 1.3; s._unstickA = Math.abs(angDiff(a1, b)) < Math.abs(angDiff(a2, b)) ? a1 : a2; }   // largue : le meilleur allure
    else s._unstickA = s.a + (B.R() < 0.5 ? 1 : -1) * (0.8 + B.R());
    s.goal = { a: avoid(B, s, s._unstickA), thr: 1 }; return;
  }
  // ordre venant du plan (bot) ou de la posture (joueur)
  let ord = s.ord;
  if (s.team === 0) ord = playerOrder(B, s);
  if (!ord) ord = { k: 'engage' };
  // morale basse : les navires amochés fuient
  const T = B.teams[s.team];
  if (T.morale < 45 && s.hull < s.hullMax * 0.35 && !d.flags.includes('fireship') && s.team === 1) ord = { k: 'flee' };
  // Brûlot
  if (d.flags.includes('fireship')) return fireshipThink(B, s, ord);
  switch (ord.k) {
    case 'hold': { s.wantBoard = 0; holdPos(B, s, ord.face); s.tgt = 0; break; }
    case 'goto': {
      const e = closestEnemy(B, s, ord.engageNear || 0);
      if (e && ord.engageNear) { engage(B, s, e, null, ord); break; }
      steerTo(B, s, ord.x, ord.y, ord.thr || 0.8); s.wantBoard = 0; break;
    }
    case 'follow': { const c = centerOf(B, s.team), e = B.teams[s.team].ai.ec || centerOf(B, 1 - s.team); const dir = s.team ? -1 : 1;
      steerTo(B, s, c.x + dir * 20, s.y, 0.45); break; }
    case 'bait': { // bateaux de paille / leurres : se présenter de flanc à portée de tir
      const e = closestEnemy(B, s, 2000);
      if (!e) { s.goal = { a: s.a, thr: 0 }; break; }
      const dd = Math.hypot(e.x - s.x, e.y - s.y), b = Math.atan2(e.y - s.y, e.x - s.x);
      if (dd > 105) steerTo(B, s, e.x, e.y, 0.7);
      else s.goal = { a: b + Math.PI / 2, thr: 0.2 };
      break;
    }
    case 'flee': {
      const z = zoneOf(B, s.team), x = (z.x0 + z.x1) / 2 + (s.team ? 1 : -1) * 60;
      steerTo(B, s, x, clamp(s.y, 60, B.map.h - 60), ord.slow ? 0.5 : 1); s.wantBoard = 0; break;
    }
    default: {
      const e = pickTarget(B, s, ord);
      if (!e) { const c = centerOf(B, 1 - s.team); steerTo(B, s, c.x, c.y, 0.6); s.wantBoard = 0; break; }
      engage(B, s, e, ord.mode, ord);
    }
  }
}
function playerOrder(B, s) {
  if (s.escort) return { k: 'goto', x: B.map.w + 40, y: s.y * 0.9 + B.map.h * 0.05, thr: 0.9 };
  if (s.hold > 0) { s.hold -= 0.25; return { k: 'hold' }; }
  if (s.path && s.path.length) {
    const p = s.path[0];
    if (Math.hypot(p[0] - s.x, p[1] - s.y) < Math.max(30, s.d.len)) s.path.shift();
    if (s.path.length) return { k: 'goto', x: s.path[0][0], y: s.path[0][1], thr: 1, engageNear: 0 };
  }
  if (s.focusId) { // cible désignée par le joueur
    const fo = byId(B, s.focusId);
    if (fo && active(fo) && fo.team !== s.team) return { k: 'engage', focus: fo.id, mode: s.stance === 'tir' ? 'shoot' : s.stance === 'abordage' && s.d.grapple ? 'board' : s.stance === 'eperon' && s.d.ram ? 'ram' : null };
    s.focusId = 0;
  }
  switch (s.stance) {
    case 'tenir': return { k: 'hold' };
    case 'tir': return { k: 'engage', mode: 'shoot' };
    case 'abordage': return { k: 'engage', mode: s.d.grapple ? 'board' : null };
    case 'eperon': return { k: 'engage', mode: s.d.ram ? 'ram' : null };
    case 'escorte': {
      const f = B.ships.find(o => active(o) && o.team === 0 && (o.escort || o.isFlag) && o !== s);
      if (!f) return { k: 'engage' };
      const e = closestEnemy(B, f, 220);
      if (e) return { k: 'engage', focus: e.id };
      return { k: 'goto', x: f.x - 50, y: f.y + ((s.id % 3) - 1) * 50, thr: 0.8 };
    }
    default: return { k: 'engage' };
  }
}
// Choix d'une cible : distance, faiblesse, adéquation au navire, cibles déjà prises par les alliés.
function pickTarget(B, s, ord) {
  if (ord.focus) { const f = byId(B, ord.focus); if (f && active(f) && f.team !== s.team) return f; }
  if (s.asg && !s.links.length && !(B.params.oldAI && B.params.oldAI[s.team])) { const a = byId(B, s.asg.id); if (a && active(a) && a.team !== s.team) { s.tgt = a.id; return a; } }
  const grip = s.links.find(l => l.kind === 'grip'); if (grip) { const o = byId(B, grip.id); if (o && o.state === 'ok' && (o.team !== s.team || o.troops.some(t => t.team !== o.team))) return o; }
  const cur = s.tgt ? byId(B, s.tgt) : null;
  if (cur && active(cur) && cur.team !== s.team && B.R() < 0.85 && Math.hypot(cur.x - s.x, cur.y - s.y) < 500) return cur;
  let best = null, bs = -1e9;
  const mode = ord.mode || autoMode(s);
  const need = needDepth(s.d);
  for (const o of B.ships) {
    if (!active(o) || o.team === s.team) continue;
    const dd = Math.hypot(o.x - s.x, o.y - s.y);
    if (o.disguised && s.team === 0 && dd > 120) continue;
    if (dd > B.vis + 80 && o.fire < 20 && s.team === 1 && B.vis < 500) continue;
    let sc = -dd;
    if (mode === 'board') sc += (30 - fighters(o).length) * 6 + (o.d.len < s.d.len ? 40 : 0);
    if (mode === 'ram') sc += (o.d.ram ? 0 : 40) + (o.d.turn < 30 ? 60 : 0) + (o.aground > 0 ? 80 : 0);
    if (mode === 'shoot') sc += (o.d.cover < 0.3 ? 30 : 0);
    sc += (1 - o.hull / o.hullMax) * 80;
    if (o.lashed && s.d.flags.includes('fireship')) sc += 300;
    if (o.isFlag && ord.chef) sc += 300;
    if (ord.rear) sc += 40;
    // ne pas tous viser le même
    let n = 0; for (const a of B.ships) if (a !== s && a.team === s.team && a.tgt === o.id) n++;
    sc -= n * (o.d.len0 > 40 ? 15 : 45);
    // trop profond pour le suivre ? (il est sur un haut-fond)
    if (depthAt(B.map, o.x, o.y) < need) sc -= 150;
    if (sc > bs) { bs = sc; best = o; }
  }
  if (best) s.tgt = best.id;
  return best;
}
function autoMode(s) {
  const d = s.d;
  if (d.weapons.includes('mortier') || d.weapons.includes('catapulte') || d.weapons.includes('trebuchet')) return 'shoot';
  if (d.weapons.includes('paigan') || d.weapons.includes('feugrec') || d.weapons.includes('potfeu')) return 'close';
  if (d.guns >= 4 && melee(d) < 14) return 'broadside';
  const m = melee(d) + (d.troops.abordeur || 0), r = ranged(d);
  if (d.ram >= 1 && m < 16) return 'ram';
  if (d.grapple && m >= r && m >= 4) return 'board';
  if (r > 0) return 'shoot';
  if (d.ram) return 'ram';
  return 'board';
}
// Manœuvre d'engagement selon le mode.
function engage(B, s, e, mode, ord = {}) {
  if (s.asg && s.asg.id === e.id && (!mode || s.stance === 'auto' && s.team === 1 && s.asg.g > 0)) mode = s.asg.mode;
  mode = mode || autoMode(s);
  if (mode === 'board' && !s.d.grapple) mode = ranged(s.d) ? 'shoot' : 'ram';
  if (mode === 'board' && !s.troops.some(t => t.team === s.team && (!TROOPS[t.t].r || TROOPS[t.t].r.rg < 60)) && !e.derelict) mode = ranged(s.d) || s.d.guns ? 'shoot' : 'close';
  s.tgt = e.id;
  const dx = e.x - s.x, dy = e.y - s.y, dd = Math.hypot(dx, dy), b = Math.atan2(dy, dx);
  const lead = Math.min(3, dd / 10);
  const lx = e.x + Math.cos(e.a) * e.v * lead, ly = e.y + Math.sin(e.a) * e.v * lead;
  s.wantBoard = 0;
  if (ord.holdFire && dd > 110) { steerTo(B, s, lx, ly, 0.8); return; }
  switch (mode) {
    case 'board': {
      s.wantBoard = e.id;
      if (s.links.some(l => l.id === e.id)) { s.goal = { a: s.a, thr: 0 }; return; }
      // approcher bord à bord : viser un point sur le flanc de la cible, puis s'aligner
      if (dd < (s.d.len + e.d.len) * 0.5 + 10) { const par = Math.abs(angDiff(s.a, e.a)) < Math.PI / 2 ? e.a : e.a + Math.PI; s.goal = { a: b * 0.5 + par * 0.5 + (angDiff(b, par) > 0 ? 0 : 0), thr: 0.45 }; s.goal.a = s.a + angDiff(s.a, b) * 0.7; }
      else steerTo(B, s, lx, ly, 1);
      return;
    }
    case 'ram': {
      // venir par le flanc : viser un point latéral loin de la cible, puis foncer
      if (s.embed > 0) return;
      let tx = lx, ty = ly;
      if (!(B.params.oldAI && B.params.oldAI[s.team])) {
        // Interception : où sera la cible quand on l'atteindra ? Si l'angle est mauvais, on prend d'abord du champ sur son flanc.
        const vv = Math.max(4, (s._vmax || 6) * 1.2), tt = Math.min(8, Math.max(0, dd - s.d.len * 0.5) / vv);
        tx = e.x + Math.cos(e.a) * e.v * tt; ty = e.y + Math.sin(e.a) * e.v * tt;
        const h = Math.atan2(ty - s.y, tx - s.x), sn = Math.abs(Math.sin(angDiff(h, e.a))), stuck = e.links.length || e.aground > 0 || Math.abs(e.v) < 1.5;
        const good = sn > 0.55 || ord.headOn || dd < s.d.len * 1.1 && sn > 0.3;
        if (!good && dd > 35) {
          const sd = Math.sin(angDiff(e.a, b + Math.PI)) >= 0 ? 1 : -1, off = Math.min(110, 45 + e.d.len);
          const px = e.x + Math.cos(e.a) * e.v * tt * 0.6 + Math.cos(e.a + sd * Math.PI / 2) * off, py = e.y + Math.sin(e.a) * e.v * tt * 0.6 + Math.sin(e.a + sd * Math.PI / 2) * off;
          if (Math.hypot(px - s.x, py - s.y) > 28) { steerTo(B, s, clamp(px, 25, B.map.w - 25), clamp(py, 25, B.map.h - 25), 1); return; }
        }
        steerTo(B, s, tx, ty, 1, dd < 150 && Math.abs(angDiff(s.a, h)) < 0.4 || stuck && dd < 110);
        return;
      }
      const side = Math.sin(angDiff(e.a, b + Math.PI)) >= 0 ? 1 : -1;   // de quel côté de la cible sommes-nous ?
      if (ord.headOn) { tx = lx; ty = ly; }
      else if (dd > 140) { tx = e.x + Math.cos(e.a + side * Math.PI / 2) * 90; ty = e.y + Math.sin(e.a + side * Math.PI / 2) * 90; }
      if (ord.rear && dd > 90) { tx = e.x - Math.cos(e.a) * 80; ty = e.y - Math.sin(e.a) * 80; }
      steerTo(B, s, tx, ty, 1, dd < 130 && Math.abs(angDiff(s.a, b)) < 0.5);
      return;
    }
    case 'broadside': {
      // présenter le flanc à ~170 m : cap perpendiculaire à la cible
      const want = 175, side = angDiff(b, s.a) > 0 ? 1 : -1;
      let a = b - side * Math.PI / 2;
      if (dd > want + 50) a = b - side * 0.6;
      else if (dd < want - 60) a = b - side * 2.2;
      // ligne de bataille : suivre le chef de file
      if (ord.lead) { const L = byId(B, ord.lead); if (L && active(L) && Math.hypot(L.x - s.x, L.y - s.y) > 70) { steerTo(B, s, L.x - Math.cos(L.a) * (L.d.len + 25), L.y - Math.sin(L.a) * (L.d.len + 25), 0.9); return; } }
      steerHeading(B, s, a, 0.7);
      return;
    }
    case 'close': { steerTo(B, s, lx, ly, 1); if (dd < 30) s.goal.thr = 0.3; return; }
    default: { // shoot : rester à bonne distance
      const rg = shootRange(s);
      const keep = rg * 0.75;
      if (dd > rg * 0.95) steerTo(B, s, lx, ly, ord.slow ? 0.55 : 0.85);
      else if (dd < keep * 0.6 || (ord.keep && dd < keep)) steerHeading(B, s, b + Math.PI + (s.id % 2 ? 0.6 : -0.6), 0.8);   // trop près : on s'écarte
      else { // on tourne autour, du côté où l'on va déjà, sans se laisser enfermer contre un bord
        const sd = angDiff(b, s.a) >= 0 ? 1 : -1, a = b + sd * (dd < keep ? 1.9 : 1.45), px = s.x + Math.cos(a) * 70, py = s.y + Math.sin(a) * 70;
        const wall = px < 30 || py < 30 || px > B.map.w - 30 || py > B.map.h - 30;
        steerHeading(B, s, wall ? b - sd * 1.45 : a, 0.55);
      }
    }
  }
}
function shootRange(s) {
  let r = 0;
  for (const t in s.d.troops) if (TROOPS[t].r && TROOPS[t].r.rg >= 60) r = Math.max(r, TROOPS[t].r.rg);
  for (const w of s.d.weapons) r = Math.max(r, WEAPONS[w].rg * 0.8);
  if (s.d.guns) r = Math.max(r, 200);
  return (r || 110) * (s.d.flags.includes('tower') ? 1.1 : 1);
}
function holdPos(B, s, face) {
  if (!s.home) s.home = { x: s.x, y: s.y, a: face != null ? face : s.a };
  const dd = Math.hypot(s.home.x - s.x, s.home.y - s.y);
  if (dd > 25) steerTo(B, s, s.home.x, s.home.y, 0.4);
  else s.goal = { a: face != null ? face : s.home.a, thr: 0 };
}
function steerHeading(B, s, a, thr) {
  // éviter la terre devant
  a = avoid(B, s, a);
  s.goal = { a: sailAdjust(B, s, a), thr };
}
function steerTo(B, s, x, y, thr, sprint = false) {
  const need = needDepth(s.d);
  let tx = x, ty = y;
  // chemin direct bloqué ? A* (recalculé toutes les 2 s)
  if (!lineClear(B.map, s.x, s.y, x, y, need)) {
    s.pathT -= 0.25;
    if (!s.pathPts || s.pathT <= 0 || Math.hypot(s.pathGoal[0] - x, s.pathGoal[1] - y) > 80) { s.pathPts = findPath(B.map, need, s.x, s.y, x, y); s.pathT = 2; s.pathGoal = [x, y]; }
    if (s.pathPts && s.pathPts.length) { while (s.pathPts.length > 1 && Math.hypot(s.pathPts[0][0] - s.x, s.pathPts[0][1] - s.y) < 30) s.pathPts.shift(); [tx, ty] = s.pathPts[0]; }
  } else s.pathPts = null;
  let a = Math.atan2(ty - s.y, tx - s.x);
  a = avoid(B, s, a);
  // éviter les alliés devant (ne pas se percuter)
  for (const o of near(B, s.x + Math.cos(s.a) * s.d.len, s.y + Math.sin(s.a) * s.d.len, s.d.len * 0.8 + 10)) {
    if (o === s || o.team !== s.team || o.state !== 'ok') continue;
    const rel = angDiff(s.a, Math.atan2(o.y - s.y, o.x - s.x));
    if (Math.abs(rel) < 0.6) { a += rel > 0 ? -0.5 : 0.5; break; }
  }
  const dd = Math.hypot(tx - s.x, ty - s.y);
  s.goal = { a: sailAdjust(B, s, a), thr: dd < 20 ? 0.2 : thr, sprint };
}
// Évite la terre et les hauts-fonds devant le navire.
function avoid(B, s, a) {
  const need = needDepth(s.d), look = s.d.len * 0.6 + Math.abs(s.v) * 4 + 25 + (s._shy || 0);
  const free = ang => { for (const f of [0.35, 0.7, 1]) { const x = s.x + Math.cos(ang) * look * f, y = s.y + Math.sin(ang) * look * f; if (depthAt(B.map, x, y) < need) return false; if (x < 15 || y < 15 || x > B.map.w - 15 || y > B.map.h - 15) return false; } return true; };
  if (free(a)) return a;
  for (const k of [0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3]) if (free(a + k)) return a + k;
  return a + Math.PI;
}
// Voilier : impossible de remonter dans le lit du vent ; il tire des bords.
function sailAdjust(B, s, a) {
  const d = s.d;
  if (!d.sail || (d.oar && d.oar >= d.sail * 0.6)) return a;
  const ng = noGo(d.rig);
  const rel = angDiff(B.wind.a, a);
  if (Math.abs(rel) < ng) return a;
  if (B.wind.f < 0.08) return a;
  // tirer un bord : choisir le côté et le garder un moment
  if (!s.tack || B.t > s.tackT) { s.tack = rel > 0 ? 1 : -1; s.tackT = B.t + 9 + (s.id % 5); }
  return B.wind.a + s.tack * (ng - 0.05);
}
function fireshipThink(B, s, ord) {
  if (s.ignite > 0) { s.goal = { a: s.a, thr: 0 }; s.v = Math.max(s.v * 0.995, 2.5); return; } // il file sur son erre, poussé par le vent
  const t = ord.k === 'fireship' && ord.id ? byId(B, ord.id) : pickTarget(B, s, { mode: 'close' });
  if (!t || !active(t)) { const c = centerOf(B, 1 - s.team); steerTo(B, s, c.x, c.y, 0.8); return; }
  const dd = Math.hypot(t.x - s.x, t.y - s.y);
  steerTo(B, s, t.x + Math.cos(t.a) * t.v * 3, t.y + Math.sin(t.a) * t.v * 3, 1);
  if (dd < (t.d.len + s.d.len) / 2 + 38) {
    s.ignite = 0.01; s.disguised = false; s.fire = 85;
    say(B, `🔥 Un brûlot s’embrase et fonce sur ${nameOf(t)} !`, s.team, 1);
  }
}

// =================================================================================================================
// CAMPAGNE : création d'une bataille à partir d'un niveau
// =================================================================================================================
export function levelBattle(li, diff = 'capitaine', seedBump = 0) {
  const L = LEVELS[li], era = ERAS[L.era];
  const foeCiv = L.foeCiv || L.foe;
  const params = { era: L.era, map: L.map, wind: L.wind, current: L.current, weather: L.weather, goal: L.goal, time: L.time, count: L.count,
    playerCiv: era.civ, foeCiv, seed: L.map.seed * 101 + seedBump, forts: L.forts, diff, seasick: L.seasick, windRise: L.windRise, level: li };
  return params;
}
// Prépare la flotte ennemie (et les navires à escorter) d'une bataille de campagne.
export function setupLevel(B, li, diff) {
  const L = LEVELS[li];
  const foeCiv = L.foeCiv || L.foe;
  const budget = Math.round(L.foeBudget * (NAV_DIFF[diff] || NAV_DIFF.capitaine).foe / 100);
  const roster = ROSTERS[foeCiv];
  const cap = Math.round((L.cap || 12) * (L.era === 3 ? 1.6 : 1.3));
  const res = buildBotFleet(B, 1, budget, { allowed: L.doc, fixed: L.foeFixed || [], roster, cap, noUnique: L.noUnique });
  if (L.escort) {
    let k = 0;
    for (const t of L.escort) { const q = placeNear(B, t, 0, 70, B.map.h / 2 + (k++ - (L.escort.length - 1) / 2) * 60); if (q) addShip(B, t, 0, q[0], q[1], 0, { escort: true, stance: 'auto' }); }
  }
  return res;
}
// Bataille d'une campagne par époque (navcamp.js). L : niveau construit, cd : difficulté (CAMP_DIFF),
// eff : effets de l'arbre { up, sub }.
export function campBattle(L, cd, eff = {}, seedBump = 0) {
  return { era: L.era, sea: L.sea, map: L.map, wind: L.wind, current: L.current, weather: L.weather, goal: L.goal, time: L.time, count: L.count,
    playerCiv: L.civ, foeCiv: L.foeCiv, seed: L.map.seed * 101 + seedBump, forts: L.forts, vet: cd.vet || 0, up: eff.up || {}, sub: eff.sub || {},
    seasick: L.seasick, windRise: L.windRise, level: -1, camp: L.camp, maxT: L.era === 4 ? 420 : 300 };
}
export function setupCamp(B, L, cd) {
  const budget = Math.round(L.foeBudget * cd.foe / 100);
  const roster = L.roster || ROSTERS[L.foeCiv];
  const cap = Math.round((L.cap || 12) * 1.35);
  const res = buildBotFleet(B, 1, budget, { allowed: L.doc, fixed: L.foeFixed || [], roster, cap, noUnique: L.noUnique });
  if (L.escort) {
    let k = 0;
    for (const t of L.escort) { const q = placeNear(B, t, 0, 70, B.map.h / 2 + (k++ - (L.escort.length - 1) / 2) * 60); if (q) addShip(B, t, 0, q[0], q[1], 0, { escort: true, stance: 'auto' }); }
  }
  return res;
}
export { maxSpeedOf, turnRate, shootRange, autoMode, windFavors };

// Dynamique des voitures : modele a deux essieux, pneus a saturation, cercle de friction, appui aero.
// Le joueur ET les 22 bots utilisent exactement cette fonction et ces memes constantes.
import { fly, jump, clear } from './envol.js';
export const G = 9.81;
// Une fiche par categorie. Toute la partie lit CAR, qui recopie la fiche choisie : les voitures d'une course sont donc toujours identiques.
export const CARS = {
  gt3: {
    cls: 'gt3', m: 1350, iz: 1950, a: 1.38, b: 1.27, L: 2.65, hcg: .43,
    mu: 1.56, muF: .985, muR: 1.06, kl: 2.9, aeroF: .465, kd: .79, roll: 190,
    power: 412000, pEff: .93, brakeEff: .93, brakeMax: 27500, fmax: 15500, hyb: 0, vhyb: 0, turn: 3.4,
    gears: [0, 26.5, 36.5, 47.5, 58.5, 69, 82], rpmMax: 8300, vcap: 90, len: 4.6, wid: 2.0,
    // reperes de la carrosserie : essieux et voies du modele, zone de l'aileron et de la lame, feux, cadrage de la livree, oeil du pilote
    fa: 1.42, ra: -1.36, fz: .86, rz: .87, wx: -1.55, wy: 1.06, sx: 1.93, sy: .19, hx: 2.12, tx: -2.13, hy: .60, ty: .60, hz: .66, tz: .66, lx: -2.35, ll: 4.7, eye: .36
  },
  // Reglement FIA Hypercar : 1030 kg a vide, 500 kW, moteur electrique avant de 200 kW au-dessus de 190 km/h, sept rapports,
  // empattement jusqu'a 3,15 m, moins de trainee et plus d'appui par kilo. Poids compte avec pilote et energie.
  hyper: {
    cls: 'hyper', m: 1150, iz: 1620, a: 1.60, b: 1.49, L: 3.09, hcg: .34,
    mu: 1.68, muF: 1.03, muR: 1.07, kl: 3.45, aeroF: .475, kd: .565, roll: 170,
    power: 500000, pEff: .93, brakeEff: .94, brakeMax: 38000, fmax: 15800, hyb: 200000, vhyb: 52.8, turn: 4.4,
    gears: [0, 25, 34.5, 45, 56, 68, 81, 98], rpmMax: 8600, vcap: 104, len: 4.96, wid: 2.0,
    fa: 1.60, ra: -1.49, fz: .835, rz: .83, wx: -1.965, wy: .865, sx: 2.01, sy: .225, hx: 2.40, tx: -2.44, hy: .47, ty: .585, hz: .80, tz: .78, lx: -2.45, ll: 5.05, eye: .21
  }
};
export const CAR = { ...CARS.gt3 };
export const setClass = k => { Object.assign(CAR, CARS[k] || CARS.gt3); return CAR.cls; };
// adherence et trainee par surface : piste, vibreur, bitume de degagement, herbe, gravier
const GRIP = [1, .97, .95, .5, .46], DRAG = [0, .1, .15, 1.7, 5.5];
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const B = 11.5, C = 1.45;
const pac = a => Math.sin(C * Math.atan(B * a));
export const PEAK = Math.tan(Math.PI / 2 / C) / B; // angle de derive au pic d'adherence

// effets des degats sur la voiture : adherence avant et arriere, appui, trainee, puissance, direction faussee, frottement
export const OK = { f: 1, r: 1, df: 1, bal: 0, drag: 1, pw: 1, toe: 0, rub: 0, pace: 1, vmax: 99 };
export function makeCar(id) {
  return { id, x: 0, z: 0, yaw: 0, vx: 0, vy: 0, r: 0, y: 0, pitch: 0, roll: 0, steer: 0, thr: 0, brk: 0, gear: 1, rpm: 2000, shift: 0,
    i: 0, f: 0, d: 0, s: 0, surf: 0, slip: 0, ax: 0, ay: 0, slipR: 0, draft: 0, spin: 0, wallHit: 0, hit: 0, assist: .6, manual: false, alt: 0, lift: 0, off: 0, tcs: 0, abs: 0, loose: 0, k: OK, imp: null };
}

// steer : angle de roue (rad), thr et brk : 0..1
export function step(c, trk, dt) {
  if (c.fly) return fly(c, trk, dt); // en l'air ou sur le toit : js/envol.js
  const m = CAR.m, k = c.k, i = c.i, f = c.f, v = Math.hypot(c.vx, c.vy), av = Math.abs(c.vx);
  const slopeT = c.inPit ? 0 : trk.lerp(trk.slope, i, f), tx = trk.tx[i], tz = trk.tz[i], cy = Math.cos(c.yaw), sy = Math.sin(c.yaw);
  const al = cy * tx + sy * tz;
  // surfaces sous les roues gauche et droite
  const dw = .8, pit = c.onPit || c.inPit, sl = pit ? 0 : trk.surface(i, f, c.d - dw), sr = pit ? 0 : trk.surface(i, f, c.d + dw); c.surf = Math.max(sl, sr); c.surfMin = Math.min(sl, sr); c.sl = sl; c.sr = sr;
  const grip = (GRIP[sl] + GRIP[sr]) / 2, sd = (DRAG[sl] + DRAG[sr]) / 2;
  const v2 = v * v, df = CAR.kl * k.df * v2 * (1 - .10 * c.draft), aF = CAR.aeroF + k.bal, vert = clamp(1 + v2 * trk.vcurv[i] / G, .35, 1.7);
  const W = m * G * vert, lt = c.ax * m * CAR.hcg / CAR.L * .62;
  let Fzf = Math.max(400, W * CAR.b / CAR.L + df * aF - lt), Fzr = Math.max(400, W * CAR.a / CAR.L + df * (1 - aF) + lt);
  // `loose` : voiture desequilibree par un choc, l'arriere decroche et les aides ne la rattrapent plus tout de suite
  const lo = c.loose > 0 ? Math.min(1, c.loose) : 0; if (lo) c.loose = Math.max(0, c.loose - dt * .8);
  const mf = CAR.mu * CAR.muF * k.f * grip * Fzf, mr = CAR.mu * CAR.muR * k.r * grip * Fzr * (1 - .46 * lo); // pneus arriere plus larges
  // boite
  const g = CAR.gears; let gr = c.gear;
  if (c.shift > 0) c.shift -= dt;
  else if (!c.manual) {
    if (gr < g.length - 1 && av > g[gr] * .985) { c.gear++; c.shift = .07; }
    else if (gr > 1 && av < g[gr - 1] * .80) { c.gear--; c.shift = .05; }
  }
  gr = Math.max(1, c.gear);
  const ratio = av / g[gr], rpmT = c.gear < 0 ? 2500 + av * 500 : Math.max(1500 + c.thr * 2600 * (av < 9 ? 1 : 0), ratio * CAR.rpmMax);
  c.rpm += (rpmT - c.rpm) * Math.min(1, dt * 22);
  // moteur
  let Fx = 0; const rn = clamp(ratio, .12, 1.02), curve = rn > 1 ? 0 : rn > .62 ? 1 - .10 * ((rn - .84) / .22) ** 2 : rn / .62 * .985;
  if (c.gear > 0 && c.shift <= 0) Fx = c.thr * Math.min(CAR.power * CAR.pEff * k.pw * curve / Math.max(av, 5), CAR.fmax);
  if (c.gear < 0) Fx = -c.thr * 5000 * (c.vx > -9 ? 1 : 0);
  if (c.thr < .05 && c.gear > 0) Fx -= 900 * Math.min(1, av / 12);
  const bias = clamp(mf / (mf + mr) + .035, .5, .82); let bk = c.brk * CAR.brakeMax, Fxf = -bk * bias, Fxr = -bk * (1 - bias);
  if (av < .6 && c.brk > 0) { Fxf *= av / .6; Fxr *= av / .6; }
  if (c.vx < 0) { Fxf = -Fxf; Fxr = -Fxr; }
  // antipatinage et ABS : limitent la force longitudinale, jamais l'adherence
  const vxs = Math.max(av, 3), st = c.steer + k.toe, af = st - Math.atan2(c.vy + CAR.a * c.r, vxs), ar = -Math.atan2(c.vy - CAR.b * c.r, vxs);
  const keep = clamp(Math.abs(ar) / PEAK, 0, 1), limT = mr * Math.sqrt(1 - .72 * keep * keep) * (.985 + .1 * (1 - c.assist));
  c.tcs = 0; if (Fx > limT) { Fx = limT; c.tcs = 1; }
  const keepF = clamp(Math.abs(af) / PEAK, 0, 1), lf = mf * CAR.brakeEff * Math.sqrt(1 - .55 * keepF * keepF), lr = mr * CAR.brakeEff * Math.sqrt(1 - .97 * keep * keep);
  c.abs = 0; if (Math.abs(Fxf) > lf) { Fxf = Math.sign(Fxf) * lf; c.abs = 1; } if (Math.abs(Fxr) > lr) Fxr = Math.sign(Fxr) * lr;
  // hypercar : au-dela de 190 km/h, une part de la meme puissance passe par le moteur electrique avant
  if (CAR.hyb && Fx > 0 && av > CAR.vhyb) { const e = Math.min(Fx * .4, CAR.hyb * k.pw / av, mf * .5) * Math.min(1, (av - CAR.vhyb) / 3); Fxf += e; Fx -= e; }
  Fxr = clamp(Fxr + Fx, -mr, mr);
  // pneus
  const Fyf = mf * Math.sqrt(Math.max(.05, 1 - (Fxf / mf) ** 2)) * pac(af), Fyr = mr * Math.sqrt(Math.max(.05, 1 - (Fxr / mr) ** 2)) * pac(ar);
  const drag = CAR.kd * k.drag * v * (1 - .56 * c.draft), rl = av > .3 ? CAR.roll + (sd + k.rub * Math.min(1.6, .5 + v / 40)) * m * Math.min(1, av / 6) : 0;
  const gc = !c.inPit && Math.abs(c.d) < 9 ? m * G * trk.lerp(trk.cam, i, f) * Math.min(1, v / 6) : 0; // devers
  const cs = Math.cos(st), ss = Math.sin(st), sg = Math.sign(c.vx);
  const FX = Fxr + Fxf * cs - Fyf * ss - drag * c.vx - rl * sg - m * G * slopeT * al + gc * (cy * trk.nx[i] + sy * trk.nz[i]), FY = Fyr + Fyf * cs + Fxf * ss - drag * c.vy + gc * al;
  const ax = FX / m, ay = FY / m;
  let rd = (CAR.a * (Fyf * cs + Fxf * ss) - CAR.b * Fyr) / CAR.iz;
  // stabilite : amortit seulement le lacet excessif (glisse de l'arriere)
  const ex = Math.max(0, Math.abs(ar) - PEAK * .75); if (c.assist > 0) rd -= c.r * ex * (40 * c.assist * (1 - lo) + 55 * (c.esc || 0) * (1 - .8 * lo)) * clamp(v / 12, 0, 1); // esc : anti tete-a-queue de l'aide a la conduite
  rd -= c.r * .35;
  c.vx += (ax + c.vy * c.r) * dt; c.vy += (ay - c.vx * c.r) * dt; c.r += rd * dt;
  if (av < 5) { const k = 1 - av / 5, q = 1 - Math.exp(-dt * 14 * k), rk = c.vx * Math.tan(c.steer) / CAR.L; c.r += (rk - c.r) * q; c.vy += (rk * CAR.b - c.vy) * q; }
  if (c.gear > 0 && c.thr < .02 && c.brk > .1 && Math.abs(c.vx) < .15) c.vx = 0;
  c.r = clamp(c.r, -3.2, 3.2);
  c.ax += (ax - c.ax) * Math.min(1, dt * 14); c.ay += (ay - c.ay) * Math.min(1, dt * 14);
  c.slip = Math.max(Math.abs(af) * (v > 5 ? 1 : 0), Math.abs(ar) * (v > 5 ? 1 : 0)) / PEAK; c.slipR = Math.abs(ar) / PEAK;
  c.yaw += c.r * dt; const c1 = Math.cos(c.yaw), s1 = Math.sin(c.yaw);
  c.x += (c1 * c.vx - s1 * c.vy) * dt; c.z += (s1 * c.vx + c1 * c.vy) * dt; c.spin += c.vx * dt / .345;
  if (trk.pit) trk.pit.follow(c); else trk.locate(c, c.x, c.z); walls(c, trk);
}

// note un choc (position dans le repere de la voiture, vitesse d'impact) pour le calcul des degats
export const note = (c, lx, ly, v, w) => { if (v > .5) (c.imp ||= []).push(lx, ly, v, w); };
export function walls(c, trk) {
  c.wallHit *= .94; const P = trk.pit, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw);
  const ext = (nx, nz) => { const ln = Math.abs(cy * nx + sy * nz); return ln * (CAR.len / 2 - .1) + Math.sqrt(1 - Math.min(1, ln * ln)) * .98; };
  if (P && c.inPit) { // muret et facade des stands
    const u = Math.min(P.n - 1, Math.max(0, c.pu)), k = Math.round(u), nx = P.lerp(P.nx, u), nz = P.lerp(P.nz, u), side = c.pe > (P.lerp(P.hr, u) - P.hl) / 2 ? 1 : -1; if (!P.W[k * 2 + (side > 0 ? 1 : 0)]) return;
    const pen = side * c.pe + ext(nx, nz) - (side > 0 ? P.lerp(P.hr, u) - .12 : P.hl); if (pen > 0) { c.pe -= side * pen; bounce(c, nx, nz, side, pen, P.tx[k], P.tz[k], cy, sy); } return;
  }
  const R = trk.lerp(trk.wr, c.i, c.f) + trk.lerp(trk.br, c.i, c.f), L = trk.lerp(trk.wl, c.i, c.f) + trk.lerp(trk.bl, c.i, c.f);
  const nx = trk.nx[c.i], nz = trk.nz[c.i], side = c.d > 0 ? 1 : -1, e = ext(nx, nz), pen = side * c.d + e - (side > 0 ? R : L);
  if (pen <= 0) return;
  if (P && side === P.sd && !c.noPit && (c.onPit || trk.pit.gap[c.i] && c.pu !== undefined && P.within(P.locate(tmp, c.x + nx * e, c.z + nz * e, true), 1))) return; // ouverture vers les stands
  c.d -= side * pen; bounce(c, nx, nz, side, pen, trk.tx[c.i], trk.tz[c.i], cy, sy);
}
const tmp = {};
function bounce(c, nx, nz, side, pen, tx, tz, cy, sy) {
  c.x -= nx * side * pen; c.z -= nz * side * pen;
  let wx = cy * c.vx - sy * c.vy, wz = sy * c.vx + cy * c.vy; const vn = (wx * nx + wz * nz) * side;
  if (vn > 0) {
    const vt = wx * tx + wz * tz, fr = Math.min(Math.abs(vt), vn * .35 + .12), vt2 = vt - Math.sign(vt) * fr, vn2 = -vn * .18;
    const fw = (cy * nx + sy * nz) * side, lt = (-sy * nx + cy * nz) * side; note(c, Math.abs(fw) < .06 ? 0 : 2.2 * Math.sign(fw), .95 * Math.sign(lt) * Math.min(1, Math.abs(lt) * 3), vn, 1);
    wx = tx * vt2 + nx * side * vn2; wz = tz * vt2 + nz * side * vn2;
    c.vx = cy * wx + sy * wz; c.vy = -sy * wx + cy * wz; c.wallHit = Math.max(c.wallHit, vn);
    // redresse la voiture le long du mur
    const al = cy * tx + sy * tz, cr = cy * tz - sy * tx; c.r = c.r * .6 + (al > 0 ? cr : -cr) * Math.min(1.6, vn * .25 + .3);
  }
}

// contact entre deux voitures (boites orientees)
export function collide(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > CAR.len * CAR.len + 4 || (a.fly || b.fly) && clear(a, b)) return 0;
  const hl = CAR.len / 2, hw = CAR.wid / 2, ca = Math.cos(a.yaw), sa = Math.sin(a.yaw), cb = Math.cos(b.yaw), sb = Math.sin(b.yaw);
  let best = 1e9, nx = 0, nz = 0;
  for (const [ux, uz] of [[ca, sa], [-sa, ca], [cb, sb], [-sb, cb]]) {
    const ra = hl * Math.abs(ca * ux + sa * uz) + hw * Math.abs(-sa * ux + ca * uz), rb = hl * Math.abs(cb * ux + sb * uz) + hw * Math.abs(-sb * ux + cb * uz);
    const p = dx * ux + dz * uz, o = ra + rb - Math.abs(p); if (o <= 0) return 0;
    if (o < best) { best = o; const s = p < 0 ? -1 : 1; nx = ux * s; nz = uz * s; }
  }
  a.x -= nx * best / 2; a.z -= nz * best / 2; b.x += nx * best / 2; b.z += nz * best / 2;
  const ax = ca * a.vx - sa * a.vy, az = sa * a.vx + ca * a.vy, bx = cb * b.vx - sb * b.vy, bz = sb * b.vx + cb * b.vy;
  // point de contact : coins d'une voiture entres dans l'autre
  let px = 0, pz = 0, pn = 0; for (let q = 0; q < 8; q++) { const A = q < 4, o = A ? a : b, w = A ? b : a, co = A ? ca : cb, so = A ? sa : sb, cw = A ? cb : ca, sw = A ? sb : sa, l = q & 1 ? hl : -hl, h = q & 2 ? hw : -hw, X = o.x + co * l - so * h, Z = o.z + so * l + co * h, ex = X - w.x, ez = Z - w.z; if (Math.abs(cw * ex + sw * ez) < hl + .06 && Math.abs(-sw * ex + cw * ez) < hw + .06) { px += X; pz += Z; pn++; } }
  if (pn) { px /= pn; pz /= pn; } else { px = (a.x + b.x) / 2; pz = (a.z + b.z) / 2; }
  const rax = px - a.x, raz = pz - a.z, rbx = px - b.x, rbz = pz - b.z;
  const vx = (bx - b.r * rbz) - (ax - a.r * raz), vz = (bz + b.r * rbx) - (az + a.r * rax), vn = vx * nx + vz * nz; if (vn >= 0) return .01;
  // choc de deux masses en rotation : touchee devant ou derriere son centre de gravite, une voiture pivote
  const la = rax * nz - raz * nx, lb = rbx * nz - rbz * nx, J = -1.15 * vn / (2 / CAR.m + (la * la + lb * lb) / CAR.iz), tx = -nz, tz = nx, vt = vx * tx + vz * tz, Jt = -Math.sign(vt) * Math.min(.16 * J, Math.abs(vt) * CAR.m * .12);
  const Px = nx * J + tx * Jt, Pz = nz * J + tz * Jt;
  for (const [o, k, rx, rz, co, so, wx, wz] of [[a, -1, rax, raz, ca, sa, ax, az], [b, 1, rbx, rbz, cb, sb, bx, bz]]) {
    const X = wx + k * Px / CAR.m, Z = wz + k * Pz / CAR.m, dr = k * (rx * Pz - rz * Px) / CAR.iz, v = Math.hypot(X, Z); o.vx = co * X + so * Z; o.vy = -so * X + co * Z; o.r = clamp(o.r + dr, -3.2, 3.2);
    o.loose = Math.max(o.loose, clamp((Math.abs(dr) - .42) * 1.7, 0, 1.25) * clamp((v - 16) / 24, 0, 1)); o.hit = Math.max(o.hit, -vn); note(o, co * rx + so * rz, -so * rx + co * rz, -vn, 0);
  }
  jump(a, b, -vn, Math.abs(vt), [ca * rax + sa * raz, -sa * rax + ca * raz], [cb * rbx + sb * rbz, -sb * rbx + cb * rbz]);
  return -vn;
}

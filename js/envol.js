// Voiture en l'air : vol, tonneaux et retombees. Commun au joueur, aux adversaires et aux joueurs en ligne.
//
// En temps normal la voiture roule a plat (js/physics.js). Un choc tres fort peut donner une vitesse verticale au point touche :
// la voiture devient alors un solide libre en trois dimensions, soumis a la pesanteur, a l'air et aux appuis au sol
// de ses roues et de sa carrosserie, jusqu'a ce qu'elle repose sur ses quatre roues.
// Repere de calcul : X vers l'avant de la voiture, Y vers le haut, Z vers sa droite ; `q` est l'inclinaison par rapport a une voiture a plat.
import { CAR, G, walls, note } from './physics.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
// v tourne par q ; s = -1 pour la rotation inverse
const rot = (q, v, s = 1) => { const x = q[0] * s, y = q[1] * s, z = q[2] * s, w = q[3], a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
const spin = (q, w, dt) => { const [x, y, z, s] = q, a = w[0] * dt / 2, b = w[1] * dt / 2, c = w[2] * dt / 2; q[0] += a * s + b * z - c * y; q[1] += b * s + c * x - a * z; q[2] += c * s + a * y - b * x; q[3] += -a * x - b * y - c * z; const n = Math.hypot(...q) || 1; for (let i = 0; i < 4; i++) q[i] /= n; };
const inert = () => [CAR.iz * .34, CAR.iz, CAR.iz * .93]; // roulis, lacet, tangage
const turn = (q, t) => { const b = rot(q, t, -1), I = inert(); return rot(q, [b[0] / I[0], b[1] / I[1], b[2] / I[2]]); };
const X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// appuis : quatre roues, puis nez, queue, toit et aileron, hauteurs comptees depuis le centre de gravite
const POINTS = {}; const points = () => POINTS[CAR.cls] ||= (() => { const h = -CAR.hcg, l = CAR.len / 2, hy = CAR.cls === 'hyper', T = hy ? 1.04 : 1.24; const P = []; for (const s of [-1, 1]) P.push([CAR.a, h, .82 * s, 1], [-CAR.b, h, .82 * s, 1], [l - .1, h + .16, .88 * s, 0], [l - .15, h + .55, .85 * s, 0], [-l + .1, h + .28, .9 * s, 0], [-l + .1, h + (hy ? .9 : 1.1), .8 * s, 0], [.45, h + T, .5 * s, 0], [-.75, h + T, .46 * s, 0]); return P; })();

// donne au point touche (repere voiture) une vitesse vers le haut `ve` ; renvoie vrai si la voiture quitte le sol
export function launch(c, lx, ly, ve) {
  if (ve < 1.5 && !c.fly) return false; if (c.inPit || c.stop) return false; ve = Math.min(ve, 21);
  const F = c.fly || (c.fly = { h: 0, vy: 0, q: [0, 0, 0, 1], wx: 0, wz: 0, t: 0, up: 0, still: 0, top: 0, turn: 0 });
  const r = [lx, .1, ly], k = 1 / CAR.m, a = turn(F.q, X(r, [0, 1, 0])), e = X(a, r)[1], J = ve / (k + e);
  F.vy = Math.min(7.5, F.vy + J * k + ve * .06); F.wx = clamp(F.wx + a[0] * J, -9, 9); F.wz = clamp(F.wz + a[2] * J, -8, 8); F.still = 0; return true;
}
// Un choc peut soulever une voiture de deux facons : le nez de l'une passe sous l'autre (choc rapide par l'avant ou l'arriere, ou de plein flanc),
// ou une roue grimpe sur la roue de l'autre (frottement de cote a vitesses tres differentes).
// vn : vitesse de rapprochement ; vt : vitesse de glissement le long du choc ; fa, fb : point touche dans chaque voiture ; qa, qb : part de chacune
export function jump(a, b, vn, vt, fa, fb) {
  let ea = 0, eb = 0; const s = vn - 10.5; if (s > 0) { ea = s * .80; eb = s * .88; }
  const wheel = f => Math.abs(f[1]) > .55 && Math.min(Math.abs(f[0] - CAR.a), Math.abs(f[0] + CAR.b)) < .75; if (vt > 13 && vn > 2.4 && (wheel(fa) || wheel(fb))) { const e = (vt - 10) * .30 * Math.min(1, vn / 5), A = Math.hypot(a.vx, a.vy) > Math.hypot(b.vx, b.vy); ea = Math.max(ea, e * (A ? 1 : .35)); eb = Math.max(eb, e * (A ? .35 : 1)); }
  const A = launch(a, clamp(fa[0], -2.2, 2.2), clamp(fa[1], -.95, .95), ea), B = launch(b, clamp(fb[0], -2.2, 2.2), clamp(fb[1], -.95, .95), eb); return A || B;
}
// hauteur du dessous de la voiture, pour savoir si deux voitures se croisent l'une au-dessus de l'autre
export const clear = (a, b) => Math.abs((a.fly?.h || 0) - (b.fly?.h || 0)) > 1.15;

// un pas de vol ; les vitesses a plat restent dans c.vx, c.vy et c.r, comme sur la route
export function fly(c, trk, dt) {
  const F = c.fly, m = CAR.m, q = F.q, H = CAR.hcg; F.t += dt; let V = [c.vx, F.vy, c.vy], W = [F.wx, -c.r, F.wz]; const up = rot(q, [0, 1, 0]);
  // air : une voiture qui cabre ou se couche prend le vent comme une planche ; plus d'appui une fois decollee
  const sp = Math.hypot(...V), vu = V[0] * up[0] + V[1] * up[1] + V[2] * up[2], f = -4.6 * sp * vu, d = -CAR.kd * sp; V = [V[0] + (up[0] * f + d * V[0]) / m * dt, V[1] + (up[1] * f / m - G) * dt, V[2] + (up[2] * f + d * V[2]) / m * dt];
  const tq = turn(q, X(rot(q, [.22, 0, 0]), [up[0] * f, up[1] * f, up[2] * f])), k = Math.exp(-dt * .35); W = W.map((w, i) => clamp((w + tq[i] * dt) * k, -10, 10));
  // appuis au sol
  let deep = 0, wheels = 0, body = 0; const surf = c.surf >= 3 ? 1.25 : 1; const fw = rot(q, [1, 0, 0]);
  for (let it = 0; it < 2; it++) for (const p of points()) {
    const r = rot(q, p), y = F.h + H + r[1]; if (y > .004) continue; if (!it) { deep = Math.max(deep, -y); if (p[3]) wheels++; else body++; }
    const wr = X(W, r), v = [V[0] + wr[0], V[1] + wr[1], V[2] + wr[2]]; if (v[1] >= 0) continue;
    const K = n => { const a = turn(q, X(r, n)), e = X(a, r); return { a, e: 1 / m + e[0] * n[0] + e[1] * n[1] + e[2] * n[2] }; };
    const n = [0, 1, 0], kn = K(n), J = -v[1] * (1 + (v[1] < -1.2 ? p[3] ? .30 : .22 : 0)) / kn.e; if (!it && !p[3] && v[1] < -2.2) note(c, p[0], p[2], Math.min(13, -v[1] * 1.1), 1);
    // frottement : une roue debout roule librement dans son sens, la tole racle
    const roll = p[3] && up[1] > .6; let tx = v[0], tz = v[2]; if (roll) { const l = Math.hypot(fw[0], fw[2]) || 1, a = fw[0] / l, b = fw[2] / l, s = tx * a + tz * b; tx -= s * a * .97; tz -= s * b * .97; }
    const s = Math.hypot(tx, tz); let t = [0, 0, 0], Jt = 0, kt; if (s > .01) { t = [-tx / s, 0, -tz / s]; kt = K(t); Jt = Math.min((roll ? 1.05 : .5 * surf) * J, s / kt.e); }
    for (let i = 0; i < 3; i++) { V[i] += (n[i] * J + t[i] * Jt) / m; W[i] += kn.a[i] * J + (kt ? kt.a[i] * Jt : 0); }
  }
  if (deep > .004) F.h += (deep - .004) * .35; if (wheels + body > 1) { const e = Math.exp(-dt * 1.6); W[0] *= e; W[2] *= e; }
  // sur la tranche ou en equilibre sur un aileron, rien ne tient : la voiture finit par basculer
  const u1 = up[1]; F.wx = W[0]; F.wz = W[2]; F.vy = V[1]; c.vx = V[0]; c.vy = V[2]; c.r = clamp(-W[1], -5, 5);
  F.h += F.vy * dt; spin(q, [F.wx, 0, F.wz], dt); { const a = c.r * dt, C = Math.cos(a), S = Math.sin(a), x = F.wx; F.wx = C * x + S * F.wz; F.wz = -S * x + C * F.wz; const vx = c.vx; c.vx = C * vx + S * c.vy; c.vy = -S * vx + C * c.vy; const o = q[0]; q[0] = C * o + S * q[2]; q[2] = -S * o + C * q[2]; }
  c.yaw += c.r * dt; const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw); c.x += (cy * c.vx - sy * c.vy) * dt; c.z += (sy * c.vx + cy * c.vy) * dt;
  c.ax += (0 - c.ax) * Math.min(1, dt * 8); c.ay += (0 - c.ay) * Math.min(1, dt * 8); c.slip = c.slipR = 0; c.abs = c.tcs = 0; c.shift = Math.max(0, c.shift - dt); c.scrape = body && Math.hypot(c.vx, c.vy) > 3 ? 1 : 0;
  c.rpm += ((1800 + c.thr * (CAR.rpmMax - 2200)) - c.rpm) * Math.min(1, dt * 5); // roues dans le vide : le moteur s'emballe
  F.top = Math.max(F.top, F.h); F.up += wheels + body ? 0 : dt; if (u1 < .2) F.turn = Math.max(F.turn, 1); if (u1 < -.6) F.turn = 2;
  const w = trk.surface ? Math.max(trk.surface(c.i, c.f, c.d - .8), trk.surface(c.i, c.f, c.d + .8)) : 0; c.surf = w;
  if (trk.pit) trk.pit.follow(c); else trk.locate(c, c.x, c.z); walls(c, trk);
  // de nouveau sur ses roues : la route reprend la main, voiture encore desequilibree
  if (u1 > .985 && wheels > 2 && F.h < .05 && Math.abs(F.vy) < .5 && Math.abs(F.wx) + Math.abs(F.wz) < .8) { const g = rot(q, [1, 0, 0]), y = Math.atan2(g[2], g[0]), C = Math.cos(y), S = Math.sin(y), x = c.vx; c.yaw += y; c.vx = C * x + S * c.vy; c.vy = -S * x + C * c.vy; c.r = clamp(c.r, -3, 3); c.loose = Math.max(c.loose, Math.min(1, .35 + F.top * .5) * clamp((Math.hypot(c.vx, c.vy) - 10) / 24, 0, 1)); const h = y / 2, a = Math.sin(h), b = Math.cos(h); c.tilt = { h: F.h, q: [b * q[0] + a * q[2], b * q[1] + a * q[3], b * q[2] - a * q[0], b * q[3] - a * q[1]] }; c.landed = { top: F.top, up: F.up, turn: F.turn }; if (c.tilt.q[3] < 0) c.tilt.q = c.tilt.q.map(v => -v); c.fly = null; return; }
  // couchee ou sur le toit, immobile : les commissaires la remettent en piste (js/race.js)
  if (F.h < .9 && Math.hypot(c.vx, c.vy) < 3.5 && Math.abs(F.vy) < .6 && Math.abs(F.wx) + Math.abs(F.wz) < .7) F.still += dt; else if (F.still < 1) F.still = Math.max(0, F.still - dt); if (F.t > 14) F.still = 9;
}
// prolonge un vol vu par le reseau, sans choc au sol precis
export function glide(F, dt) { F.vy -= G * dt; F.h += F.vy * dt; spin(F.q, [F.wx, 0, F.wz], dt); const u = rot(F.q, [0, 1, 0])[1], lo = u > .5 ? 0 : u > -.3 ? .45 : .25; if (F.h < lo && F.vy < 0) { F.h = lo; F.vy *= -.2; F.wx *= .8; F.wz *= .8; } }

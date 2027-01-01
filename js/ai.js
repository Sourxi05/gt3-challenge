// Pilotes adverses. Ils pilotent la MEME voiture que le joueur, avec volant et pedales.
// La difficulte ne change que la conduite : precision de trajectoire, points de freinage,
// anticipation, choix des depassements et defense de position.
import { CAR, G, PEAK } from './physics.js';

export const LEVELS = {
  facile: { label: 'Facile', use: .80, mix: .62, noise: .42, spread: .035, horizon: .75, attack: .25, defend: 0, gap: 7.5, margin: 1.7, late: 0 },
  normal: { label: 'Normal', use: .875, mix: .80, noise: .22, spread: .025, horizon: 1.1, attack: .55, defend: .3, gap: 5.5, margin: 1.4, late: .25 },
  difficile: { label: 'Difficile', use: .935, mix: .93, noise: .08, spread: .016, horizon: 1.6, attack: .85, defend: .7, gap: 3.6, margin: 1.15, late: .6 },
  impossible: { label: 'Impossible', use: 1.0, mix: 1, noise: 0, spread: .006, horizon: 2.2, attack: 1, defend: 1, gap: 2.4, margin: 1.0, late: 1 }
};
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
// vitesse laterale du changement de ligne
const shift = (e, ov, v, quick, dt) => { const A = quick ? 6.5 : 3.4, vm = clamp(v * .058, .9, quick ? 4.4 : 3.1), w = Math.sign(e) * Math.min(vm, Math.sqrt(2 * A * .7 * Math.abs(e)), Math.abs(e) * 2.6); return ov + clamp(w - ov, -A * dt, A * dt); };
const PO = new Float64Array(80);
const LANES = [-.82, -.41, 0, .41, .82];

export class Brain {
  constructor(trk, level, rnd = Math.random) {
    this.trk = trk; this.L = LEVELS[level]; const N = trk.n, L = this.L;
    this.base = new Float32Array(N); for (let i = 0; i < N; i++) this.base[i] = this.lim(i, trk.line[i] * L.mix, .2);
    this.main = trk.profile(this.base, L.use);
    this.lanes = LANES.map(q => trk.profile(Float32Array.from({ length: N }, (_, i) => q > 0 ? q * trk.wr[i] : q * trk.wl[i]), L.use));
    // cote interieur du prochain gros freinage, pour attaquer et defendre
    this.brakeIn = new Float32Array(N); this.inside = new Int8Array(N); this.zone = new Int32Array(N); let dist = 999, side = 0, zn = 0;
    for (let q = 2 * N - 1; q >= 0; q--) {
      const i = q % N, j = trk.w(i + 1); dist += trk.ds;
      if (this.main.v[j] < this.main.v[i] - .12 && this.main.v[j] < 62) { let k = i, n = 0; while (this.main.v[trk.w(k + 1)] < this.main.v[k] && n++ < 120) k = trk.w(k + 1); if (dist > 40) zn = i; dist = 0; side = this.main.K[k] > 0 ? 1 : -1; }
      this.brakeIn[i] = dist; this.inside[i] = side; this.zone[i] = zn;
    }
  }
  lim(i, d, m) { return clamp(d, -(this.trk.wl[i] - m), this.trk.wr[i] - m); }
  driver(car, rnd = Math.random) {
    return { car, skill: 1 + (rnd() * 2 - 1) * this.L.spread, ph: rnd() * 6.28, ph2: rnd() * 6.28, off: null, tgt: 0, stuck: 0, think: rnd() * .1, plan: 0, defT: 0, commit: 0, vT: 0, rev: 0, react: .15 + rnd() * .5, mist: 5 + rnd() * 40, err: 0, offv: 0, hold: 0, side: new Set(), def: null, rival: null, fight: 0, rage: null };
  }
  laneV(i, d) {
    const W = d > 0 ? this.trk.wr[i] : this.trk.wl[i], q = clamp(d / W, -.82, .82), u = (q + .82) / .41, k = Math.min(3, u | 0), t = u - k;
    return this.lanes[k].lim[i] * (1 - t) + this.lanes[k + 1].lim[i] * t;
  }
  drive(D, cars, dt, time, go) {
    const c = D.car, trk = this.trk, L = this.L, N = trk.n, ds = trk.ds;
    if (!go) { c.thr = 0; c.brk = 1; c.steer = 0; return; }
    if (D.react > 0) { D.react -= dt; c.thr = 0; return; }
    const v = Math.max(0, c.vx), i = c.i;
    D.think -= dt;
    if (D.think <= 0) { D.think += .1; this.plan(D, cars, time); this.path(D, v); }
    // decalage lateral progressif
    if (D.off === null) D.off = c.d - this.base[i];
    { // changement de ligne en une seule courbe reguliere : acceleration et vitesse laterales bornees
      D.offv = shift(D.tgt - D.off, D.offv, v, D.quick, dt); D.off += D.offv * dt; const er = c.d - this.base[i] - D.off; if (Math.abs(er) > 1.6) D.off += (er - Math.sign(er) * 1.6) * Math.min(1, dt * 1.2); D.er = er; }
    // erreurs de pilotage occasionnelles
    D.mist -= dt; if (D.mist < 0) { D.mist = 14 + ((D.ph * 1e3 + time) % 30); D.err = 1.6; } if (D.err > 0) D.err -= dt;
    const wob = L.noise * (Math.sin(c.s * .011 + D.ph) + .6 * Math.sin(c.s * .027 + D.ph2));
    // poursuite de trajectoire
    const Ld = clamp(4.2 + v * .34, 6, 32), u = c.i + c.f + Ld / ds, j = trk.w(Math.floor(u)), f = u - Math.floor(u);
    let td = D.wide ? trk.lerp(this.base, j, f) + D.off : this.lim(j, trk.lerp(this.base, j, f) + D.off + wob, L.margin * (Math.abs(D.off) > .5 ? 1 : .8));
    if (D.lo !== undefined) td = this.lim(j, clamp(td, D.lo, Math.max(D.lo, D.hi)), .5);
    if (D.near) for (const o of D.near) { if (D.rage?.act && o === D.rage.o) continue; const g = o.s - c.s, dl = o.d - c.d; const ll = CAR.len - 4.6; if (g > -5.4 - ll && g < 5.8 + ll && Math.abs(dl) < 3.4) { const lim = o.d - Math.sign(dl) * 2.5; td = this.lim(j, dl > 0 ? Math.min(td, lim) : Math.max(td, lim), .35); } } // roue contre roue : garder l'intervalle
    const px = trk.lerp(trk.x, j, f) + trk.lerp(trk.nx, j, f) * td, pz = trk.lerp(trk.z, j, f) + trk.lerp(trk.nz, j, f) * td;
    const dx = px - c.x, dz = pz - c.z, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), lx = cy * dx + sy * dz, ly = -sy * dx + cy * dz, D2 = lx * lx + ly * ly;
    const kd = 2 * ly / Math.max(9, D2), rdes = clamp(kd * v, -2, 2), beta = v > 6 ? Math.atan2(c.vy, v) : 0;
    const pv = trk.w(Math.floor(c.i + c.f + v * .10 / ds)), kff = this.main.K[pv], onLine = 1 - clamp(Math.abs(c.d - this.base[i]) / 2.5, 0, 1), kk = kd * (1 - .45 * onLine) + (kff + (kd - this.main.K[trk.w(Math.floor(c.i + Ld * .5 / ds))]) * .8) * .45 * onLine;
    const cap = CAR.mu * (G + CAR.kl * v * v / CAR.m), use = clamp(Math.max(Math.abs(kk) * v * v, Math.abs(c.ay)) / cap, 0, 1);
    const xe = clamp(td - (c.d + (trk.lerp(this.base, j, f) - trk.lerp(this.base, i, c.f))), -2, 2);
    let st = Math.atan(kk * CAR.L) + xe * .011 * clamp(1.6 - c.slipR, 0, 1) + .16 * (rdes - c.r) * clamp(v / 15, .3, 1) + (v > 6 ? clamp(rdes * v / (CAR.mu * (G + CAR.kl * v * v / CAR.m)), -1, 1) * .035 : 0) + beta * .25;
    const sm = .52; const aMax = Math.atan2(c.vy + CAR.a * c.r, Math.max(v, 3));
    st = clamp(st, aMax - PEAK * 1.05 - (v < 8 ? .4 : 0), aMax + PEAK * 1.05 + (v < 8 ? .4 : 0)); st = clamp(st, -sm, sm);
    const sr = CAR.turn * .94 * (1 - .8 * Math.min(1, c.loose)); c.steer += clamp(st - c.steer, -sr * dt, sr * dt); // surpris par un choc, le pilote corrige trop tard
    // vitesse cible au point ou la voiture sera dans un instant
    const la = v * .06 + 1, q = c.i + c.f + la / ds, a = trk.w(Math.floor(q)), af = q - Math.floor(q);
    const dev = clamp((Math.abs(c.d - trk.lerp(this.base, i, c.f)) - 1.5) / 2.2, 0, 1);
    // limite reelle : adherence en virage et point de freinage ; en ligne droite rien ne retient la voiture, gaz a fond
    let vt = trk.lerp(this.main.lim, a, af); if (D.pv) { const x = (((a - D.pi + N) % N) + af) / D.ph0, k = x | 0; if (k < D.pn - 2) vt = Math.min(vt, (D.pv[k] * (1 - x + k) + D.pv[k + 1] * (x - k)) * (D.side.size ? .94 : .965)); } else if (dev > 0) vt = Math.min(vt * (1 + .02), vt * (1 - dev) + Math.min(vt, this.laneV(a, c.d)) * dev);
    if (Math.abs(this.main.K[i]) > .003 && D.er * this.main.K[i] < 0) vt *= 1 - .05 * clamp((Math.abs(D.er) - .7) / 2, 0, 1); // elargit : il soulage
    vt *= c.k.pace < .97 ? c.k.pace * .97 : c.k.pace; vt = Math.min(vt, c.k.vmax); if (D.cap) vt = Math.min(vt, D.cap);
    vt *= D.skill * (D.err > 0 && !(D.fight > 0) ? .955 : 1) * (D.fight > 0 ? 1 + (1 - L.use) * .16 : 1); if (D.commit > 0 && L.late) vt *= 1 + .012 * L.late; if (D.rage?.act) vt = Math.max(vt, trk.lerp(this.main.lim, a, af) * Math.min(1.02 / Math.sqrt(L.use), 1.06) * c.k.pace);
    if (c.surf >= 3) vt = Math.min(vt, Math.max(14, vt * .72));
    const vf = D.vT; if (vf > 0) vt = Math.min(vt, vf);
    const e = vt - v, ahead = trk.lerp(this.main.lim, trk.w(a + 3), 0) < trk.lerp(this.main.lim, a, 0) - .05;
    if (e < -.25 || (ahead && e < .1)) { const ff = ahead ? .45 : 0; c.brk = Math.min(clamp(ff - e * .42, 0, 1), cap * CAR.m / CAR.brakeMax * Math.sqrt(1 - .93 * use * use) + .03) * clamp(2 - c.slipR * 1.25, .1, 1); c.thr = 0; }
    else { c.brk = 0; c.thr = clamp(e * .55 + .32, 0, 1) * (Math.abs(c.slipR) > 1.15 ? .55 : 1); }
    if (c.loose > .3) { c.thr = 0; if (c.slipR > 1.6) c.brk = Math.max(c.brk, .5); }
    // sortie d'un tete-a-queue ou d'un blocage
    const al = cy * trk.tx[i] + sy * trk.tz[i];
    if (Math.abs(c.vx) < 1.6 || al < .2) { D.lost = (D.lost || 0) + dt; if (D.lost > 8) D.stuck = 99; } else D.lost = 0; if (Math.abs(c.vx) < 1.6 || al < .2) D.stuck += dt; else D.stuck = Math.max(0, D.stuck - dt * 2);
    if (D.rev > 0) { D.rev -= dt; c.gear = -1; c.thr = .8; c.brk = 0; c.steer = -Math.sign(ly || 1) * .45; if (D.rev <= 0) { c.gear = 1; D.stuck = 0; } }
    else if (D.stuck > 1.8 && D.stuck < 90) { if (Math.abs(Math.atan2(ly, lx)) > .7) { D.rev = 1.4; D.stuck = 0; } }
  }
  // hors de la ligne ideale, la vitesse se calcule sur le chemin que la voiture va vraiment suivre
  path(D, v) {
    const c = D.car, trk = this.trk; if (D.off === null || Math.abs(D.off) < .5 && Math.abs(D.tgt) < .5 && D.lo === undefined && Math.abs(c.d - this.base[c.i]) < 1.2 || v < 9) { D.pv = null; return; }
    const h = Math.max(1, Math.round(6 / trk.ds)), st = h * trk.ds, n = Math.min(78, Math.ceil((v * v / 26 + 45) / st) + 2); if (!D.pb) D.pb = new Float32Array(80);
    let o = D.off, ov = D.offv, er = c.d - this.base[c.i] - D.off; const T = st / Math.max(12, v) / 2;
    for (let k = 0; k < n; k++) { const i = trk.w(c.i + k * h); let d = this.lim(i, this.base[i] + o, this.L.margin); if (D.lo !== undefined) d = clamp(d, D.lo, Math.max(D.lo, D.hi)); PO[k] = d + er - this.base[i]; er *= Math.exp(-st / clamp(4.2 + v * .34, 6, 32) * .9); for (let q = 0; q < 2; q++) { ov = shift(D.tgt - o, ov, v, D.quick, T); o += ov * T; } }
    for (let p = 0; p < 3; p++) { let l = PO[0]; for (let k = 1; k < n - 1; k++) { const m = PO[k]; PO[k] = (l + 2 * m + PO[k + 1]) / 4; l = m; } } // la voiture arrondit
    trk.pathSpeed(c.i, h, this.main.K, PO, n, this.L.use, D.pb); D.pv = D.pb; D.pi = c.i; D.ph0 = h; D.pn = n;
  }
  // Decision, dix fois par seconde. Principe : la ligne ideale par defaut, un seul mouvement a la fois, tenu jusqu'au bout.
  plan(D, cars, time) {
    const c = D.car, trk = this.trk, L = this.L, v = Math.max(6, c.vx), i = c.i, len = trk.length, base = this.base[i];
    const ll = CAR.len - 4.6, mR = trk.wr[i] - L.margin, mL = -(trk.wl[i] - L.margin); D.vT = 0; D.quick = false; D.lo = D.hi = undefined;
    if (D.commit > 0) D.commit -= .1; if (D.hold > 0) D.hold -= .1; if (D.fight > 0) D.fight -= .1;
    const E = c.lap < 0 ? 1 : c.lap === 0 && c.laps === 0 ? clamp(1.3 - c.s / 3400, 0, 1) : 0, sm = 2.75 + .25 * E; // depart : chacun laisse plus de place
    const near = [];
    for (const o of cars) {
      if (o === c || o.ghost || o.inPit) continue; let g = o.s - c.s; if (g > len / 2) g -= len; else if (g < -len / 2) g += len;
      if (g > -20 && g < 16 + v * L.horizon * 1.15) near.push([g, o]);
    }
    if (D.force !== undefined) { D.near = null; D.tgt = D.force - base; D.side.clear(); return; }
    if (D.rage && this.revenge(D, near, base, mL, mR)) return;
    D.near = near.filter(n => n[0] > -9 && n[0] < 11).map(n => n[1]);
    if (D.rival) { D.rival.t -= .1; const o = D.rival.o; if (D.rival.t <= 0 || o.inPit || o.fin || c.prog > o.prog + 12) D.rival = null; else if (o.prog - c.prog < 90) D.fight = Math.max(D.fight, 1); }
    // sorti de la piste : il attend un trou avant de revenir, sans couper la route des autres
    if (c.surf >= 3 && c.vx < 32 && Math.abs(c.d) > (c.d > 0 ? trk.wr[i] : trk.wl[i]) - .5 && near.some(n => n[0] < -3 && n[1].vx > c.vx + 3 && n[1].surf < 3)) { const s = Math.sign(c.d); D.tgt = s * ((s > 0 ? trk.wr[i] : trk.wl[i]) + 1.4) - base; D.side.clear(); D.wide = true; D.near = null; return; } D.wide = false;
    // voiture blessee : elle s'ecarte de la trajectoire en ligne droite et laisse passer
    if (c.k.vmax < 70 && Math.abs(this.main.K[i]) < .004 && this.brakeIn[i] > 25 && !near.some(n => Math.abs(n[0]) < 5.6 && (n[1].d - c.d) * (this.inside[i] || 1) > -1)) { const s = this.inside[i] || 1; D.tgt = s * ((s > 0 ? trk.wr[i] : trk.wl[i]) - 2.3) - base; D.side.clear(); D.def = null; for (const [g, o] of near) if (g > 0 && g < 14 && Math.abs(o.d - c.d) < 2.4) D.vT = Math.max(5, o.vx + (g - 8) * .8); return; }
    if (!near.length) { D.tgt = 0; D.side.clear(); D.def = null; return; }
    // cote a cote : chacun garde sa moitie de piste, dans les virages comme en ligne droite, sans jamais lever le pied
    let lo = mL, hi = mR, duel = 0; for (const [g, o] of near) {
      const was = D.side.has(o), dl = o.d - c.d; if (Math.abs(g) > (was ? 6.6 : 5.2) + ll || Math.abs(dl) < 1.2 && Math.abs(g) > 4.3 + ll) { D.side.delete(o); continue; } D.side.add(o); duel = 1; const p = o.d + clamp(o.vy, -1.5, 1.5) * .25;
      if (dl > 0) hi = Math.min(hi, p - sm, mR - 2.55); else lo = Math.max(lo, p + sm, mL + 2.55);
    }
    for (const o of D.side) if (!near.some(n => n[1] === o)) D.side.delete(o);
    if (duel) { D.fight = Math.max(D.fight, 3); if (lo > hi) { const m = (lo + hi) / 2; lo = clamp(m, mL, mR); hi = lo; } D.lo = lo; D.hi = hi; D.quick = c.d < lo - .5 || c.d > hi + .5; }
    const ahead = near.filter(n => n[0] > 4.3 + ll && !D.side.has(n[1])), bi = this.brakeIn[i], ins = this.inside[i], K = Math.abs(this.main.K[i]), straight = K < .004;
    const riv = D.rival?.o, att = Math.min(1, L.attack + (riv ? .4 : 0)) * (1 - .55 * E), cur = clamp(base + D.tgt, lo, hi), tb = bi / v;
    // la voiture qui gene vraiment
    let front = null, fg = 1e9; for (const [g, o] of ahead) if (g < fg && Math.abs(o.d - c.d) < 3.2 || g < fg && c.vx - o.vx > 8 && Math.abs(o.d - base) < 2.6 && g < 90) { front = o; fg = g; }
    const gap = fg - 4.7 - ll, cl = front ? c.vx - front.vx : 0, out = 4.5 + Math.max(0, cl) * 2.4 + 3 * E, cost = d => {
      let q = Math.abs(d - base) * .34; if (!straight || bi < 60) q += Math.abs(d - base) * .22;
      for (const [g, o] of near) {
        if (D.side.has(o)) continue; const od = o.d + clamp(o.vy, -2, 2) * .3, lat = Math.abs(od - d);
        if (Math.abs(g) < 5.2 + ll) { if (lat < sm) q += 6 + (sm - lat) * 4; }
        else if (g > 0) { const kl = c.vx - o.vx, G = g - 4.7 - ll, stop = kl > 6 ? kl * 4.5 + 12 : out; if (G < stop && lat < sm) q += (sm - lat) * (kl > 6 ? 3 : .5 + 1.9 * att) * clamp(1.35 - G / stop, 0, 1); }
        else if (g > -11 && o.vx > c.vx - 1 && lat < 2.2 && Math.abs(d - c.d) > 1) q += (2.2 - lat) * 1.2; // on ne coupe pas la route de celui qui arrive
      }
      // aspiration : rester dans le sillage tant que la place n'est pas a portee
      if (front && straight && gap > out && gap < 45 && bi > 110) q += (Math.abs(front.d - d) - 1) * .16 * att;
      // attaque au freinage : seulement si on peut etre a cote avant le virage
      if (front && bi < 190 && bi > 12 && gap - Math.max(0, cl) * tb < 1.5 + 4.5 * att && d * ins > front.d * ins + sm - .3) q -= 1.5 * att;
      return q;
    };
    const cc = cost(cur), solo = !front && !duel; let best = 1e9, bd = base; const lines = [clamp(base, lo, hi)]; for (let d = lo; d <= hi + .01; d += .9) lines.push(d);
    for (const d of lines) { const q = cost(d) + Math.abs(d - cur) * .10; if (q < best) { best = q; bd = d; } }
    // stabilite : on garde sa ligne sauf gain net ; l'urgence passe avant
    if (duel) bd = clamp(base, lo, hi); else if (!solo && best > cc - (D.hold > 0 && cc < 4 ? 1.6 : .45) && cost(cur) < 6) bd = cur; else if (Math.abs(bd - cur) > .8) D.hold = 1.6;
    if (solo && best < .01 + cost(clamp(base, lo, hi)) + .3) bd = clamp(base, lo, hi);
    if (front && cl > 9 && gap < cl * 1.6) D.quick = true;
    // defense : un seul changement de ligne par ligne droite, vers l'interieur, avant le freinage, puis on tient
    const z = this.zone[i]; if (D.def && (D.def.z !== z || bi < 10)) D.def = null;
    if (!D.def && D.defZ !== z && L.defend > 0 && !duel && !front && straight && bi > 110 && bi < 260) for (const [g, o] of near) if (g < -5.2 - ll && g > -15 && o.vx > c.vx - 1 && Math.abs(o.d - c.d) < 4) { D.defZ = z; if (Math.sin(D.ph * 37 + z) * .5 + .5 < L.defend && !(o.d * ins > c.d * ins + 1.6 && g > -8)) D.def = { z, d: clamp(ins * Math.min(trk.wr[i], trk.wl[i]) * .5, mL, mR) }; break; }
    if (D.def && !front && !duel) bd = D.def.d * ins > base * ins ? D.def.d : base;
    if (front && Math.abs(bd - front.d) > 2.2 && gap < 12) D.commit = 1.2;
    D.tgt = bd - base;
    // suivi : ne pas percuter la voiture de devant ; jamais applique a une voiture qui roule a cote
    for (const [g, o] of ahead) {
      const lat = Math.abs(o.d - c.d), gp = g - 4.7 - ll, sl = c.vx - o.vx > 8; if (lat > (sl ? 3.0 : c.vx > o.vx + .5 ? 2.35 : 2.1) && (g < 7 || Math.abs(o.d - clamp(base + D.tgt, mL, mR)) > 2.2) || lat > 4.5) continue;
      const sg = L.gap * (.25 + v * .010) * (1 + .5 * E) * (1 - (bi > 90 && straight ? .45 : .1) * att) + (o.surf >= 3 || o.loose > .3 ? 4 : 0), lim = o.vx + (gp - sg) * (gp > sg ? .9 : 1.6) + (gp > 1.5 ? 1.4 * att : 0), slow = o.vx < this.main.lim[o.i] * .7 && o.vx < 45 || o.surf >= 3 || o.loose > .3, lim2 = o.brk > .15 || slow ? Math.sqrt(Math.max(0, o.vx * o.vx + 2 * (slow ? 14 : 19) * Math.max(0, gp - (slow ? 2 : .8)))) : o.vx + Math.sqrt((bi > 90 && straight ? 14 : 5) * Math.max(0, gp - .8)), w = Math.max(2, Math.min(Math.max(lim, o.vx - 3), lim2)); D.vT = D.vT ? Math.min(D.vT, w) : w;
    }
  }
  // Vengeance : le pilote vise la voiture du fautif. Meme voiture et memes limites ; il ignore seulement la prudence.
  revenge(D, near, base, mL, mR) {
    const R = D.rage, c = D.car, o = R.o, n = near.find(n => n[1] === o); let g = n ? n[0] : o.prog - c.prog; R.act = false; R.cool = Math.max(0, (R.cool || 0) - .1);
    if (o.inPit || o.onPit || c.surf >= 3 || g > 75 || g < -260) return false;
    if (g < -4.8) { // devant : il ralentit sur le cote pour se laisser rattraper, puis se rabattra
      if (R.wait > 18) return false; const jam = g < -14 && near.some(n => n[1] !== o && n[0] < 4 && n[0] > -40); if (g < -12) R.wait += .1; R.act = g > -60; D.side.clear(); D.near = near.filter(n => Math.abs(n[0]) < 9).map(n => n[1]); if (!R.s || g < -14) R.s = Math.abs(c.d - o.d) > 1 ? Math.sign(c.d - o.d) : o.d > 0 ? -1 : 1;
      R.st = g > -10 ? (R.st || 0) + .1 : 0; if (R.st > 2.2 && !(R.cool > 0)) { if (R.st > 4) R.st = 0; D.quick = true; D.near = D.near.filter(n => n !== o); D.tgt = clamp(o.d, mL, mR) - base; D.vT = Math.max(4, o.vx - 9); return true; } // l'autre ne passe pas : il se met devant et freine
      D.tgt = (jam || g < -60 ? (R.s > 0 ? mR : mL) : clamp(o.d + R.s * 3.1, mL, mR)) - base; D.vT = Math.max(g < -30 ? 16 : 8, o.vx - clamp(-g * .45, 4, 12)); for (const [q, n] of near) if (n !== o && q > 0 && q < 14 && Math.abs(n.d - c.d) < 2.4) D.vT = Math.min(D.vT, Math.max(5, n.vx + (q - 8) * .8)); return true; }
    if (near.some(n => n[1] !== o && n[0] > 0 && n[0] < Math.min(g, 14) && Math.abs(n[1].d - c.d) < 2.6) || R.cool > 0 && g > 5) return false;
    R.act = true; D.side.clear(); D.near = near.filter(n => Math.abs(n[0]) < 9 && n[1] !== o).map(n => n[1]); const s = Math.sign(c.d - o.d) || 1, al = Math.abs(g) < 4.6;
    D.quick = true; if (R.cool > 0) { D.tgt = clamp(o.d + s * 3, mL, mR) - base; return true; }
    // a cote : il se rabat dessus ; derriere : il pousse, avec un ecart de vitesse limite
    D.tgt = clamp(o.d + (al ? -s * .6 : 0), mL + .2, mR - .2) - base; if (g > 4.6) D.vT = o.vx + Math.min(7, 3 + g * .35); return true;
  }
}

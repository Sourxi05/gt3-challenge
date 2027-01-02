// Deroulement d'une seance : essais libres, qualification, course.
import { makeCar, step, collide, CAR } from './physics.js';
import { Brain, LEVELS } from './ai.js';
import { newDamage, impact, wear, effects, total, flats } from './damage.js';
import { Stops, toEntry, limp } from './pitstop.js';
import { Tape } from './ghost.js';

// Bareme GT World Challenge Europe, manche Endurance de 3 h (saison 2026) : 10 premiers, 1 point pour la pole
export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
export const POLE_POINT = 1;
export const BOTS = 22;
export const DT = 1 / 120;

export const DRIVERS = [
  ['L. Vautrin', 'BEL'], ['M. Keller', 'ALL'], ['J. Ashworth', 'GBR'], ['T. Moreau', 'FRA'], ['R. Bellandi', 'ITA'], ['K. Van Hove', 'BEL'], ['D. Lindqvist', 'SUE'], ['P. Santoro', 'ITA'], ['A. Ferreira', 'POR'], ['N. Brandt', 'ALL'], ['O. Whitfield', 'GBR'],
  ['C. Delmas', 'FRA'], ['S. Haverkamp', 'PBS'], ['E. Rosales', 'ESP'], ['F. Zeller', 'AUT'], ['I. Kovar', 'TCH'], ['H. Tanabe', 'JPN'], ['G. Maes', 'BEL'], ['V. Lambert', 'SUI'], ['B. Carrick', 'IRL'], ['Y. Dubreuil', 'CAN'], ['W. Osei', 'GBR']
];
export const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export class Session {
  // mode : 'libre' | 'qualif' | 'course' ; order : indices des pilotes (0 = joueur) dans l'ordre de grille
  constructor(trk, o) {
    this.trk = trk; this.mode = o.mode; this.laps = o.laps || 5; this.level = o.level || 'normal'; this.dur = o.duration || 600; this.events = [];
    const rnd = this.rnd = mulberry(o.seed ?? (Math.random() * 1e9 | 0)); this.time = 0; this.clock = 0; this.done = false; this.acc = 0; this.tick = 0; this.dmgMode = o.damage || 'non';
    this.brain = o.mode === 'libre' && !o.auto ? null : new Brain(trk, this.level); this.auto = !!o.auto;
    const n = o.net ? o.net.length : o.mode === 'libre' ? 1 : BOTS + 1; this.cars = []; this.net = o.net || null; // en ligne : 0 = joueur de cet appareil, les autres viennent du reseau (js/enligne.js)
    for (let id = 0; id < n; id++) {
      const c = makeCar(id), P = o.net?.[id]; c.assist = id ? .75 : (o.assist ?? .75); c.manual = id ? false : !!o.manual; c.name = P ? P.nom : id ? DRIVERS[id - 1][0] : (o.playerName || 'Vous'); c.nat = id && !P ? DRIVERS[id - 1][1] : ''; if (P) { c.uid = P.uid; c.look = P.look; c.net = id > 0; }
      Object.assign(c, { lap: 0, prog: 0, best: 0, last: 0, lapT: 0, laps: 0, fin: 0, pen: 0, warn: 0, valid: true, offT: 0, ghost: false, sect: [0, 0, 0], bestAt: 0, pos: id + 1 }); this.pitInit(c); if (this.dmgMode !== 'non') c.dmg = newDamage();
      this.cars.push(c);
    }
    this.D = this.cars.map(c => this.brain && !c.net ? this.brain.driver(c, rnd) : null);
    if (o.skills && this.brain) o.skills.forEach((q, i) => { if (this.D[i]) this.D[i].skill = 1 + q * LEVELS[this.level].spread; });
    this.skills = this.D.map(d => d ? (d.skill - 1) / LEVELS[this.level].spread : 0);
    if (this.mode === 'course') {
      const ord = o.order || this.defaultOrder(o.start || 22); this.grid = ord;
      ord.forEach((id, p) => this.put(this.cars[id], trk.length - 14 - p * 8, p % 2 ? 2.9 : -2.9, 0));
      this.cars.forEach(c => { c.lap = -1; }); this.phase = 'grille'; this.lights = 0; this.hold = .7 + rnd() * 2.3; this.wait = this.hold + 4.8 + rnd() * .8; /* extinction imprevisible */
    } else if (this.mode === 'qualif') {
      const slot = this.cars.map((c, i) => i).filter(i => i); for (let i = slot.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0;[slot[i], slot[j]] = [slot[j], slot[i]]; }
      slot.splice(3, 0, 0); // le joueur s'elance parmi les premiers
      slot.forEach((id, p) => { const s = trk.length - 380 - p * Math.min(105, (trk.length - 900) / 23); this.put(this.cars[id], s, trk.at(trk.line, s) * .6, Math.min(38, this.brain.main.v[Math.floor(s / trk.ds) % trk.n] * .8)); this.cars[id].lap = -1; });
      this.phase = 'piste';
    } else { this.put(this.cars[0], trk.length - 380, 0, 30); this.cars[0].lap = -1; this.phase = 'piste'; }
    this.cars.forEach(c => { c.prog = c.lap * trk.length + c.s; }); this.order = this.cars.slice(); this.rank();
  }
  defaultOrder(start) { const r = this.rnd, a = this.cars.map(c => c.id).filter(i => i).sort((x, y) => (this.skills[y] - this.skills[x]) * .6 + (r() - .5) * .9); a.splice(start - 1, 0, 0); return a; }
  put(c, s, d, v) {
    const p = this.trk.pos(s, d); Object.assign(c, { x: p.x, z: p.z, yaw: p.yaw, vx: v, vy: 0, r: 0, steer: 0, i: p.i, f: p.f, d, thr: 0, brk: 0, gear: 1, ax: 0, ay: 0, inPit: false, onPit: false, pu: undefined, stop: null, fly: null, tilt: null });
    while (c.gear < CAR.gears.length - 1 && v > CAR.gears[c.gear] * .95) c.gear++; this.trk.locate(c, c.x, c.z); c.ls = c.s;
  }
  // changement du reglage en cours de seance
  setDamage(m) { if (m === this.dmgMode) return; this.dmgMode = m; for (const c of this.cars) { c.dmg = m === 'non' && !c.dm ? null : c.dmg || newDamage(); effects(c, this.dmgOf(c)); } }
  dmgOf(c) { return c.dm || this.dmgMode; } // un pilote enrage prend des degats complets, quel que soit le reglage
  relocate(c) { if (this.trk.pit) this.trk.pit.follow(c); else this.trk.locate(c, c.x, c.z); }
  reset(c) { c.fly = c.tilt = null; if (c.inPit) { const P = this.trk.pit, p = P.pos(c.pu, 0), u = c.pu; Object.assign(c, { x: p.x, z: p.z, yaw: p.yaw, vx: 0, vy: 0, r: 0, steer: 0, pe: 0, pu: u, gear: 1, stop: null, ghostT: 2 }); const D = this.D[c.id]; if (D) D.stuck = 0; return; } // remise en piste : arret complet, donc jamais un avantage
    this.put(c, c.s, Math.max(-this.trk.wl[c.i] * .5, Math.min(this.trk.wr[c.i] * .5, c.d)), 0); c.ghostT = 2.5; const D = this.D[c.id]; if (D) { D.off = null; D.stuck = 0; D.rev = 0; D.lost = 0; c.loose = 0; }
  }
  update(dt, input) { this.acc = Math.min(this.acc + dt, .12); while (this.acc >= DT) { this.acc -= DT; this.sub(input); } }
  sub(input) {
    const trk = this.trk, cars = this.cars, dt = DT; this.time += dt; this.tick++;
    if (this.phase === 'grille') {
      this.wait -= dt; const T0 = this.hold + 3.6, l = this.wait < T0 ? Math.min(5, Math.floor((T0 - this.wait) / .9) + 1) : 0; if (l !== this.lights) { this.lights = l; this.events.push({ t: 'feu', n: l }); }
      if (this.wait <= 0) { this.phase = 'course'; this.lights = -1; this.events.push({ t: 'depart' }); const P = cars[0]; if (!this.auto) { P.wait0 = true; if (P.gas > .3) { P.lock = .85; P.bog = 1.5; this.events.push({ t: 'anticipe' }); } } }
    } else this.clock += dt;
    const go = this.phase !== 'grille';
    if (this.tick % 12 === 0) this.drafts();
    for (const c of cars) {
      if (c.net) { this.remote(c, dt, go); continue; }
      const D = this.D[c.id], bot = c.id > 0 || this.auto || c.autop;
      if (bot && D) { if (!go || !this.botPit(c, D, cars, dt)) this.brain.drive(D, cars, dt, this.time, go); if (D.stuck > 7) this.reset(c); }
      else if (input) { input(c, dt, go); if (this.aidOn && go && !c.wait0) this.assistDrive(c, cars, dt);
        if (this.mode === 'course' && go) { // il faut appuyer quand les feux s'eteignent ; gaz deja enfonces : embrayage qui patine
          if (c.wait0) { c.thr = 0; c.brk = 0; if (c.lock > 0) { c.lock -= dt; if (c.lock <= 0) c.wait0 = false; } else if (c.gas > .3) { c.wait0 = false; this.events.push({ t: 'reaction', v: this.clock }); } }
          else if (c.bog > 0) { c.bog -= dt; c.thr = Math.min(c.thr, .34); } }
        if (!go) { c.thr = c.gas || 0; c.brk = 1; c.gear = 1; } }
      if (!go) { const t = c.thr; c.brk = 1; c.thr = 0; c.vx = c.vy = c.r = 0; c.thr = t; c.rpm += ((1500 + t * 5500) - c.rpm) * .05; continue; }
      if (c.ghostT > 0) c.ghostT -= dt; c.hit *= .93;
      if (c.fly?.still > 1.1) { const t = c.fly.turn; this.reset(c); if (!c.id) this.events.push({ t: 'redresse' }); continue; } this.burn(c, dt); if (c.dmg && this.dmgOf(c) === 'complet') wear(c, dt, 'complet'); this.pitControls(c); step(c, trk, dt); this.pitStep(c, dt); this.track(c, dt); if (c.imp) { if (c.dmg && !c.stop && !c.fin) for (let k = 0; k < c.imp.length; k += 4) impact(c, c.imp[k], c.imp[k + 1], c.imp[k + 2], c.imp[k + 3], this.time, this.dmgOf(c), this.rnd); c.imp = null; }
    }
    if (go && this.touch !== false) for (let a = 0; a < (this.net ? 1 : cars.length); a++) for (let b = a + 1; b < cars.length; b++) {
      const A = cars[a], B = cars[b]; if (Math.abs(A.x - B.x) > CAR.len + .45 || Math.abs(A.z - B.z) > CAR.len + .45 || A.ghostT > 0 || B.ghostT > 0 || this.net && this.deep(A, B)) continue;
      const im = collide(A, B); if (im) { if (this.net) { this.bump(B, im); this.choc(B, im); } else if (im > 1.6 && !A.id && this.mode === 'course' && !A.autop && !this.auto) { this.bumped = { c: B, t: this.time, v: B.vx, d: B.d, im }; this.offence(B, im); } this.relocate(A); this.relocate(B); }
    }
    if (this.bumped) this.grudge(); if (this.crash || this.mad) this.vendetta(dt);
    if (this.tick % 12 === 0) this.rank();
    if (this.mode === 'qualif' && this.phase === 'piste' && this.clock >= this.dur) { this.phase = 'damier'; this.events.push({ t: 'damier' }); cars.forEach(c => c.lastLap = c.lap >= 0 && !c.out); }
    if (this.phase === 'damier' && cars.every(c => c.fin || !c.lastLap) && !this.done) { this.done = true; this.events.push({ t: 'fin' }); }
  }
  track(c, dt) {
    const L = this.trk.length; let g = c.s - c.ls; if (g < -L / 2) { this.cross(c, (L - c.ls) / Math.max(.01, g + L)); } else if (g > L / 2) { c.lap--; c.valid = false; c.tape = null; } c.ls = c.s; // ligne repassee en marche arriere : le tour ne compte plus
    c.prog = c.lap * L + c.s; if (c.lap >= 0) c.lapT += dt;
    if (!c.id) { if (c.tape === 0) c.tape = c.autop || c.fin ? null : new Tape(c.lapT); c.tape?.tick(c); }
    // limites de piste : quatre roues au-dela du vibreur
    const W = c.d > 0 ? this.trk.wr[c.i] : this.trk.wl[c.i];
    if (Math.abs(c.d) > W + 2.1 && !c.inPit && !c.onPit) { c.offT += dt; if (c.offT > .25 && !c.offD) { c.offD = true; if (c.valid && c.lap >= 0) { c.valid = false; if (!c.id) this.events.push({ t: 'invalide' }); } if (this.mode === 'course' && !c.id && !c.autop && c.vx > 22 && c.surf <= 2 && c.hit < .5) { c.warn++; if (c.warn > 3) c.pen += 5; this.events.push({ t: 'limites', n: c.warn }); } } } else { c.offT = 0; c.offD = false; }
  }
  cross(c, f) {
    f = Math.min(1, Math.max(0, f)); c.lap++; const t = c.lapT + f * DT; c.lapT = -f * DT; // passage interpole entre deux pas
    if (c.lap > 0 && !c.fin && !c.out) {
      c.laps = c.lap; c.last = t; c.lastValid = c.valid; if (!c.id && c.valid && c.tape && !c.autop) this.events.push({ t: 'trace', v: t, tape: c.tape }); if (c.valid && (!c.best || t < c.best)) { c.best = t; c.bestAt = this.time; if (!c.id) this.events.push({ t: 'record', v: t }); } else if (!c.id) this.events.push({ t: 'tour', v: t });
      const lead = this.mode === 'course' && c.lap >= this.laps;
      if (this.mode === 'course' && (lead || this.flag)) { this.flag = true; c.fin = this.clock - (1 - f) * DT + c.pen; c.finLaps = c.lap; this.end(c); }
      if (this.phase === 'damier' && c.lastLap) { c.fin = this.clock; if (!c.id) this.events.push({ t: 'arrivee' }); }
      if (this.mode === 'course' && !c.id && !c.fin && c.lap === this.laps - 1) this.events.push({ t: 'dernier' });
    }
    c.valid = true; if (!c.id) c.tape = 0;
  }
  end(c) { if (!c.id) this.events.push({ t: 'arrivee' }); if (this.cars.every(x => x.fin)) { this.done = true; this.phase = 'fini'; this.rank(); this.events.push({ t: 'fin' }); } }
  rank() {
    if (this.mode === 'course') this.order.sort((a, b) => (a.fin && b.fin) ? (b.finLaps - a.finLaps || a.fin - b.fin) : a.fin ? -1 : b.fin ? 1 : b.prog - a.prog);
    else this.order.sort((a, b) => (a.best || 1e6 + a.id) - (b.best || 1e6 + b.id));
    // place perdue de peu : le pilote garde ce rival en tete et cherche a la reprendre
    this.order.forEach((c, i) => { const D = this.D[c.id], q = c.pos; if (D && i + 1 > q && this.mode === 'course' && this.clock > 6 && !c.inPit) { const o = this.order[i - 1]; if (o && o.pos > q && !o.inPit && o.prog - c.prog < 25) { D.rival = { o, t: 75 }; D.fight = 8; } } });
    this.order.forEach((c, i) => c.pos = i + 1);
  }
  // ---- aide a la conduite du joueur, niveaux 0 a 5 : jamais de vitesse en plus, seulement de la conduite ----
  setAid(a, pilot) { const c = this.cars[0]; this.aid = a; this.aidOn = a > 0; c.assist = Math.max(pilot, [0, .7, .85, 1, 1, 1][a]); c.esc = [0, .25, .5, .8, 1, 1][a]; if (a && !this.helper) { this.helper = new Brain(this.trk, 'difficile'); this.H = this.helper.driver(c, () => .5); this.H.react = 0; this.H.mist = 1e9; this.H.skill = 1; this.hs = 0; } if (this.H) this.H.off = null; }
  assistDrive(c, cars, dt) {
    const a = this.aid, B = this.helper, H = this.H, trk = this.trk, uS = c.steer, uT = c.thr, uB = c.brk, gr = c.gear, v = Math.max(0, c.vx), kS = [0, 0, .10, .32, .62, .94][a]; c.aidB = Math.max(0, (c.aidB || 0) - dt * 3);
    if (gr < 0) return; const P = trk.pit; if (c.inPit && c.served) c.leave = 1; else if (c.leave && !c.inPit) { P.locate(c, c.x, c.z); if (c.pu > P.n - 3 || Math.abs(c.pe) > 14) { c.leave = 0; c.pu = undefined; } } if (P && (c.inPit || c.wantPit || c.leave)) { const g = toEntry(trk, c); if (c.inPit || c.leave || c.onPit && c.wantPit || c.wantPit && g < 7) { if (a > 3) { if (!c.inPit) P.locate(c, c.x, c.z, c.pu === undefined); const st = P.steer(c, c.served || c.leave ? undefined : c.box); this.hs += Math.max(-2.6 * dt, Math.min(2.6 * dt, st - this.hs)); const k = kS * (1 - .5 * Math.min(1, Math.abs(c.hand || 0))); c.steer = uS + (this.hs - uS) * k; const e = P.speed(c.pu, c.served || c.leave ? undefined : P.ub[c.box], v) * limp(c) - v; if (e < -.3) { c.thr = 0; c.brk = Math.max(c.brk, Math.min(1, -e * .5)); } else if (a > 4 && uB < .1) c.thr = Math.min(.8, Math.max(0, e * .5)); } return; } H.force = a > 3 && g < 330 ? P.dm[0] : undefined; const q = P.speed(0, undefined, 60) * limp(c); H.cap = g < 330 && a > 3 ? Math.sqrt(q * q + 15 * g) : 0; } else { H.force = undefined; H.cap = 0; } H.stuck = H.rev = 0; H.mist = 1e9; H.err = 0; const al = Math.cos(c.yaw) * trk.tx[c.i] + Math.sin(c.yaw) * trk.tz[c.i]; if (al < .5) { this.hs = uS; return; }
    c.steer = this.hs; if (a < 5 && Math.abs(H.tgt || 0) > 6) H.tgt = 0; B.drive(H, cars, dt, this.time, true); this.hs = c.steer; const hT = c.thr, hB = c.brk; c.gear = gr;
    const push = Math.min(1, Math.abs(c.hand || 0)), k = kS * (1 - (a > 4 ? .45 : .30) * push) * Math.min(1, v / 8); c.steer = uS + (this.hs - uS) * k; let thr = uT, brk = uB;
    // freinage de secours : si le joueur arrive trop vite pour le virage qui vient
    const m = [0, .13, .085, .045, .015, 0][a], u = trk.w(Math.floor(c.i + (v * .11 + 2) / trk.ds)), e = v - B.main.v[u] * (1 + m), cap = CAR.mu * (9.81 + CAR.kl * v * v / CAR.m);
    if (e > 0 && v > 12) { const b = Math.min(1, e * .34) * Math.sqrt(1 - .85 * Math.min(1, Math.abs(c.ay) / cap) ** 2); if (b > .04) { brk = Math.max(brk, b); thr = 0; if (uB < .1) c.aidB = 1; } }
    if (a >= 2 && c.slipR > 1) thr *= a >= 3 ? .35 : .6; if (a === 4 && c.surf < 3) thr = Math.min(thr, hT + .3);
    if (a === 5 && uB < .1) { thr = hT; brk = Math.max(brk, hB); }
    c.thr = thr; c.brk = brk;
  }
  // ---- vengeance : apres un choc tres dangereux, le pilote touche peut s'en prendre au joueur pendant un court moment ----
  offence(c, im) {
    const M = this.mad; if (M) { if (M.c === c && M.R.act && !(M.R.cool > 0) && im > 1.2) { M.R.hits++; M.R.cool = 2.6; M.next = Math.min(M.next, .5); } return; }
    if (this.clock < 8 || c.fin || c.inPit || c.onPit || this.time < (this.calm || 0)) return;
    const k = this.crash; if (k && k.c === c) k.im = Math.max(k.im, im); else if (!k || im > k.im) this.crash = { c, t: this.time, v: Math.max(c.vx, 1), im };
  }
  vendetta(dt) {
    const k = this.crash, P = this.cars[0];
    if (k && !this.mad) {
      const c = k.c, e = this.time - k.t, ruin = c.surf >= 3 || c.wallHit > 2 || c.loose > .5 || c.vx < k.v * .6 && k.v > 15 || c.k.pace < .9;
      if (k.im > 6 || k.im > 2.6 && ruin) { this.crash = null; if (Math.random() < (this.rageP ?? .6) && !P.fin && !P.out) this.enrage(c); else this.calm = this.time + 40; } else if (e > 3) this.crash = null;
    }
    const M = this.mad; if (!M) return; const c = M.c, R = M.R, g = Math.abs(P.prog - c.prog); M.t += dt; if (R.act && g < 28) M.live += dt; M.next -= dt;
    if (M.next <= 0 && M.t > .6) { M.next = R.act || M.t < 9 ? 1.9 + Math.random() * 1.9 : 7 + Math.random() * 6; if (g < 300) this.events.push({ t: 'insulte', id: c.id, rage: true }); }
    if (M.live > M.max || R.hits >= 3 || M.t > 90 || P.fin || P.out || c.fin || c.inPit || P.inPit || M.live > 3 && c.k.pace < .8) {
      this.D[c.id].rage = null; this.mad = null; this.calm = this.time + 170; this.quiet = this.time + 12; if (R.hits && !c.fin) { c.pen += 10; this.events.push({ t: 'sanction', id: c.id }); }
    }
  }
  enrage(c) {
    const D = this.D[c.id], R = D.rage = { o: this.cars[0], hits: 0, cool: 1.2, wait: 0, act: false }; this.mad = { c, R, t: 0, live: 0, next: .8, max: 20 + Math.random() * 10 }; this.quiet = this.time + 30; D.fight = 20;
    c.dm = 'complet'; c.dmg = c.dmg || newDamage(); effects(c, 'complet'); this.events.push({ t: 'rage', id: c.id });
  }
  // un pilote gene par un contact du joueur proteste parfois : jamais a chaque touchette
  grudge() {
    const b = this.bumped, c = b.c, e = this.time - b.t; const upset = b.im > 4.5 || c.surf >= 3 || c.wallHit > 1.5 || c.slip > 1.35 || (e > .4 && c.vx < b.v - 7);
    if (upset) { this.bumped = null; if (this.time > (this.quiet || 0) && !this.mad) { const ok = Math.random() < .5; this.quiet = this.time + (ok ? 22 : 5); if (ok) this.events.push({ t: 'insulte', id: c.id }); } } else if (e > 1.6) this.bumped = null;
  }
  drafts() {
    const L = this.trk.length;
    for (const c of this.cars) {
      let m = 0; if (c.vx > 25) for (const o of this.cars) { if (o === c) continue; let g = o.s - c.s; if (g < -L / 2) g += L; const w = 1.7 + g * .012, l = Math.abs(o.d - c.d); if (g > 4 && g < 80 && l < w && o.vx > 20) m = Math.max(m, (1 - (g - 4) / 76) ** 1.1 * (1 - l / w * .6)); }
      c.draft += (m - c.draft) * .35;
    }
  }
  retire() { const c = this.cars[0]; c.out = true; c.autop = true; c.fin = c.fin || 1; c.ghost = true; c.ghostT = 1e9; }
  // termine la seance en accelere, avec la meme simulation ; renvoie true quand c'est fini
  fast(ms) { const t0 = performance.now(); while (!this.done && performance.now() - t0 < ms) for (let k = 0; k < 40 && !this.done; k++) this.sub(null); return this.done; }
  gap(a, b) { const d = b.prog - a.prog; return d / Math.max(12, a.vx); }
  results() {
    this.rank(); const o = this.order, l = o[0];
    return o.map((c, i) => ({ id: c.id, name: c.name, pos: i + 1, best: c.best, laps: c.finLaps ?? c.laps, time: c.fin, pen: c.pen, gap: this.mode === 'course' ? (i ? (c.finLaps < l.finLaps ? `+${l.finLaps - c.finLaps} tour${l.finLaps - c.finLaps > 1 ? 's' : ''}` : c.fin ? '+' + (c.fin - l.fin).toFixed(3) : '—') : '') : (i ? (c.best && l.best ? '+' + (c.best - l.best).toFixed(3) : '—') : '') }));
  }
}
Object.assign(Session.prototype, Stops);

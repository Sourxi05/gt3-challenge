// Course en ligne : jusqu'a six joueurs, chacun simule SA voiture ; les autres arrivent par le reseau.
//
// Fluidite : chaque appareil envoie 30 fois par seconde l'etat de sa voiture (position, vitesse, volant...) date a l'heure
// commune du salon. Les autres prolongent ce mouvement jusqu'a l'instant present, puis absorbent la petite erreur en douceur
// quand l'etat suivant arrive : la voiture adverse avance donc a chaque image, au bon endroit, sans saccade ni retard visible.
// Reseau trop lent ou coupe : la voiture devient un fantome (sans contact), jamais un obstacle invisible, et continue de suivre
// la piste (`follow`) au lieu de s'arreter puis de sauter. Apres un accroc de cet appareil, son temps repart de l'endroit ou il
// s'est arrete et rattrape l'heure commune en douceur : ni sa voiture ni celles des autres ne sautent.
import { Session, DT, mulberry } from './race.js';
import { newDamage, effects } from './damage.js';
import { glide, launch } from './envol.js';
import { note, CAR } from './physics.js';
import { Referee } from './arbitre.js';

const HZ = 30, LAG = 1.3, clamp = (x, a, b) => x < a ? a : x > b ? b : x, ang = a => Math.atan2(Math.sin(a), Math.cos(a)), I = (x, k) => Math.round(x * k) || 0;
// un emplacement au stand par place dans le salon, le meme sur tous les ecrans
const BOX = [5, 3, 7, 1, 9, 10];

export class NetRace extends Session {
  // o.net : [{ uid, nom, place, look }], le joueur de cet appareil en premier ; o.grid : uid dans l'ordre de la grille
  constructor(trk, o, salon) {
    super(trk, { ...o, mode: 'course', order: o.net.map((_, i) => i) });
    this.salon = salon; this.touch = o.contacts !== false; this.t0 = null; this.seq = 0; this.sent = 0; this.fini1 = 0; this.ref = new Referee(this); this.seen_ = new Set(); const r = mulberry(o.seed);
    this.hold = .7 + r() * 2.3; this.wait = this.hold + 4.8 + r() * .8; // memes feux pour tous
    this.cars.forEach((c, i) => { c.box = BOX[o.net[i].place % 6]; const p = Math.max(0, o.grid.indexOf(c.uid)); this.put(c, trk.length - 14 - p * 8, p % 2 ? 2.9 : -2.9, 0); c.lap = -1; c.prog = c.s - trk.length; c.pos0 = p; if (c.net) { c.assist = 0; c.age = 0; c.ex = c.ez = c.ea = 0; c.raw = { x: c.x, z: c.z, yaw: c.yaw, vx: 0, vy: 0, r: 0 }; c.noPit = false; } });
    this.cars.forEach((c, i) => c.rang = o.net[i].place);
    this.order.sort((a, b) => a.pos0 - b.pos0).forEach((c, i) => c.pos = i + 1);
    this.off = [salon.on('message', (uid, k, d) => this.recv(uid, k, d)), salon.on('statut', (uid, st) => { const c = this.of(uid); if (!c || !c.net) return; if (st === 'left') this.leave(c); else c.away = st === 'offline' ? performance.now() : 0; })];
  }
  of(uid) { return this.cars.find(c => c.uid === uid); }
  close() { this.off.splice(0).forEach(f => f()); globalThis.window?.compte?.repos(false); }
  get me() { return this.cars[0]; }
  // abandon volontaire : les autres continuent
  quit() { if (!this.done && !this.me.fin) this.salon.tous('abandon', 1); this.close(); }
  leave(c) { if (c.gone) return; if (c.fin) { c.parti = true; c.ghostT = 1e9; if (!this.done) c.gone = true; } else { c.gone = true; c.dnf = true; c.ghostT = 1e9; this.events.push({ t: 'parti', nom: c.name }); } this.check(); }
  check() { if (this.me.fin && !this.done && !this.wait_() && this.cars.every(c => c.fin || c.gone)) { this.done = true; this.phase = 'fini'; this.rank(); this.events.push({ t: 'fin' }); } }
  end(c) { if (!c.id) { this.events.push({ t: 'arrivee' }); globalThis.window?.compte?.repos(false); } this.check(); }

  // ---------- arbitrage des contacts (js/arbitre.js) ----------
  // chacun juge les contacts ou il a la plus petite place ; l'autre lui signale le choc, au cas ou il ne l'aurait pas vu
  choc(B, im) { const A = this.me; if (this.judge(B)) this.ref.hit(A, B, im); if (im > 1.5) { this.calm_ = this.time; if (this.time > (B.said || 0) || im > B.saidV * 1.5) { B.said = this.time + 1; B.saidV = im; const q = B.choc_ || {}, n = B.imp?.length || 0, F = B.fly; this.salon.envoyer(B.uid, 'choc', { i: I(im, 10), x: I(q.x || 0, 100), z: I(q.z || 0, 100), r: I(q.r || 0, 100), l: n ? I(B.imp[n - 4], 100) : 0, c: n ? I(B.imp[n - 3], 100) : 0, f: F ? [I(F.vy, 100), I(F.wx, 100), I(F.wz, 100)] : 0 }); } }
    if (im > (B.felt?.v || 0) || this.time - B.felt.t > .7) B.felt = { t: this.time, v: im }; }
  // l'autre a ressenti un choc violent que le decalage du reseau m'a epargne (ou presque) : je l'encaisse aussi, sinon un seul des deux serait accidente
  shock(B, d) {
    const c = this.me, im = d.i / 10; if (this.judge(B)) this.ref.hit(c, B, im); if (im < 5 || B.felt && this.time - B.felt.t < .7 && B.felt.v > im * .55 || c.ghostT > 0 || c.inPit || this.phase === 'grille' || Math.hypot(B.x - c.x, B.z - c.z) > 16) return; B.felt = { t: this.time, v: im }; this.calm_ = this.time;
    const m = clamp(60 / (Math.hypot(d.x, d.z) / 100 || 1), 0, 1) / 100, x = d.x * m, z = d.z * m, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw); c.vx += cy * x + sy * z; c.vy += -sy * x + cy * z; c.r = clamp(c.r + d.r / 100, -3.2, 3.2); c.loose = Math.max(c.loose, .7); c.hit = Math.max(c.hit, im); note(c, d.l / 100, d.c / 100, im, 0);
    if (d.f) { const F = c.fly || (launch(c, 0, 0, 2), c.fly); if (F) { F.vy = clamp(d.f[0] / 100, 0, 9); F.wx = clamp(d.f[1] / 100, -9, 9); F.wz = clamp(d.f[2] / 100, -8, 8); } }
  }
  judge(B) { return this.me.rang < B.rang; }
  // un contact recent attend encore sa decision : le classement definitif patiente un peu
  wait_() { return this.ref.busy || this.time - (this.calm_ ?? -99) < 6; }
  verdict(v) { this.salon.tous('penalite', v); this.punish(v, this.me.uid); }
  punish(v, by) {
    const id = by + v.k; if (this.seen_.has(id)) return; this.seen_.add(id); const c = this.of(v.f), o = this.of(v.v), s = [5, 10, 15, 20].includes(v.s) ? v.s : 0; if (!c || !o || !s) return; if (!c.net || c.gone) { c.pen += s; if (c.fin) c.fin += s; } // le total des autres arrive avec leur message « tour »
    this.events.push({ t: 'penalite', c, o, s, m: v.m }); if (!c.id) this.tour(); this.rank(); this.check();
  }

  // ---------- horloge commune ----------
  start(t0) { this.t0 = t0; }
  update(dt, input) {
    if (this.t0 === null) { this.share(); return; } const T = (this.salon.heure() - this.t0) / 1000; if (T <= 0) { this.share(); return; }
    let e = T - (this.time + this.acc + dt);
    if (e > LAG) { // onglet cache ou tres long arret : on rattrape l'heure sans simuler ; sa propre voiture est restee sur place
      this.time += e; if (this.phase === 'grille') { this.wait -= e; if (this.wait < 0) this.clock += -this.wait; } else { this.clock += e; if (this.me.lap >= 0 && !this.me.fin) { this.me.lapT += e; this.me.tape = null; } } e = 0; }
    super.update(Math.max(0, dt + (e > .05 ? Math.min(dt * .22, e * .2) : e < -.1 ? -dt * .15 : clamp(e * .08, -.002, .002))), input); this.ref.note(); if (this.me.fin && !this.done) this.check(); this.share();
  }

  // ---------- envoi ----------
  share() {
    const c = this.me, now = performance.now(), fx = c.fxq; if (fx?.length && fx !== this.seen) { this.fxOut = [...this.fxOut || [], ...fx.filter(e => !e.vu).map(e => { e.vu = 1; const { vu, ...r } = e; if (r.lx !== undefined) { r.lx = I(r.lx, 100) / 100; r.ly = I(r.ly, 100) / 100; r.v = I(r.v, 10) / 10; } return r; })].slice(-24); }
    if (now - this.sent < 1000 / HZ - 3) return; this.sent = now; const s = c.stop;
    const f = (c.ghostT > 0 ? 1 : 0) | (c.inPit ? 2 : 0) | (c.served ? 4 : 0) | (c.abs ? 8 : 0) | (c.tcs ? 16 : 0) | (c.onPit ? 32 : 0);
    const F = c.fly, air = F ? [I(F.h, 100), I(F.vy, 100), ...F.q.map(v => I(v, 1000)), I(F.wx, 100), I(F.wz, 100), F.turn] : [];
    this.salon.tous('v', [++this.seq, I(this.time, 1000), I(c.x, 100), I(c.z, 100), I(c.yaw, 1000), I(c.vx, 100), I(c.vy, 100), I(c.r, 1000), I(c.ax, 10), I(c.steer, 1000), I(c.thr, 100), I(c.brk, 100), c.gear, I(c.rpm, .1), c.lap, I(c.s, 10), I(c.slip, 100), I(c.slipR, 100), f, s ? I(s.t, 100) : 0, s ? I(s.d, 100) : 0, ...air], true);
    // etat de la carrosserie : seulement quand il change, au plus quatre fois par seconde
    const d = c.dmg; if (d && (d.ver !== this.dv || this.fxOut?.length) && now - (this.ds || 0) > 250) { this.ds = now; this.dv = d.ver; this.salon.tous('degats', { z: Array.from(d.z, v => I(v, 100)), w: I(d.wing, 100), s: I(d.split, 100), e: I(d.eng, 100), t: d.tyre, f: this.fxOut?.splice(0) || [] }); }
  }
  cross(c, f) { super.cross(c, f); if (!c.id) this.tour(); }
  tour() { const c = this.me; this.salon.tous('tour', { n: c.laps, b: c.best, l: c.last, p: c.pen, f: c.fin, k: c.finLaps ?? 0 }); }

  // ---------- reception ----------
  recv(uid, k, d) {
    const c = this.of(uid); if (!c || !c.net) return;
    if (k === 'v') this.snap(c, d);
    else if (k === 'degats') { if (this.dmgMode === 'non') return; const g = c.dmg ||= newDamage(); d.z.forEach((v, i) => g.z[i] = v / 100); g.wing = d.w / 100; g.split = d.s / 100; g.so = g.split >= 1 ? 1 : 0; g.eng = d.e / 100; g.tyre = d.t; g.ver++; effects(c, this.dmgMode); if (d.f?.length) (c.fxq ||= []).push(...d.f); }
    else if (k === 'tour') { c.laps = d.n; c.best = d.b; c.last = d.l; c.pen = Math.max(c.pen, d.p); if (d.f > c.fin && c.fin) { c.fin = d.f; this.rank(); } if (d.f && !c.fin) { c.fin = d.f; c.finLaps = d.k; this.flag = true; this.rank(); this.events.push({ t: 'fini', nom: c.name }); this.check(); } }
    else if (k === 'choc') { if (d && ['i', 'x', 'z', 'r', 'l', 'c'].every(n => Number.isFinite(d[n])) && (!d.f || d.f.length === 3 && d.f.every(Number.isFinite))) this.shock(c, { ...d, i: clamp(d.i, 0, 900) }); } else if (k === 'penalite') { if (d && typeof d === 'object' && (d.f === uid || d.v === uid)) this.punish(d, uid); }
    else if (k === 'abandon') this.leave(c);
  }
  snap(c, a) {
    if (a[0] <= (c.sq || 0) || c.dnf) return; c.sq = a[0]; c.hu = performance.now(); c.away = 0;
    const s = { t: a[1] / 1000, x: a[2] / 100, z: a[3] / 100, yaw: a[4] / 1000, vx: a[5] / 100, vy: a[6] / 100, r: a[7] / 1000, ax: a[8] / 10, steer: a[9] / 1000, thr: a[10] / 100, brk: a[11] / 100, gear: a[12], rpm: a[13] * 10, lap: a[14], s: a[15] / 10, slip: a[16] / 100, slipR: a[17] / 100, f: a[18], st: a[19] / 100, sd: a[20] / 100, air: a.length > 29 ? { h: a[21] / 100, vy: a[22] / 100, q: [a[23] / 1000, a[24] / 1000, a[25] / 1000, a[26] / 1000], wx: a[27] / 100, wz: a[28] / 100, turn: a[29], t: 0, still: 0 } : null };
    if (!Number.isFinite(s.x + s.z + s.yaw + s.vx + s.t)) return; const was = c.snap, H = c.hist ||= []; c.snap = s; H.push(s); if (H.length > 45) H.shift(); this.air(c, s); if (c.kick && s.t > c.kick.t + .05) c.kick = null;
    const p = this.guess(c, this.time, c.nx ||= {}), dx = c.x - p.x, dz = c.z - p.z, far = Math.hypot(dx, dz);
    if (!was || far > 45) { c.ex = c.ez = c.ea = 0; c.x = p.x; c.z = p.z; c.yaw = p.yaw; if (was) c.ghostT = 1; if (!was || far > 60) this.find(c); } else { c.ex = dx; c.ez = dz; c.ea = ang(c.yaw - p.yaw); }
  }
  // voiture d'un autre joueur en l'air : on suit ce qu'il envoie ; juste apres un choc, on montre notre estimation en attendant ses nouvelles
  air(c, s) {
    if (!s.air) { if (c.fly && !(this.time - (c.flew ?? -9) < .3)) { const q = c.fly.q, k = Math.sign(q[3]) || 1; c.tilt = { h: c.fly.h, q: q.map(v => v * k) }; c.fly = null; } return; }
    const F = s.air, a = clamp(this.time - s.t, 0, .25); for (let i = 0; i < 4 && a > 0; i++) glide(F, a / 4); if (c.fly) { const o = c.fly, d = o.q.reduce((n, v, i) => n + v * F.q[i], 0) < 0 ? -1 : 1, k = Math.abs(o.h - F.h) > 2 ? 1 : .35; F.h = o.h + (F.h - o.h) * k; F.q = F.q.map((v, i) => o.q[i] * d * (1 - k) + v * k); const n = Math.hypot(...F.q) || 1; F.q = F.q.map(v => v / n); } c.fly = F; c.tilt = null;
  }
  find(c) { const o = this.trk.find(c.x, c.z); c.i = o.i; c.f = o.f; c.d = o.d; c.s = c.ls = o.s; c.pu = undefined; c.inPit = c.onPit = false; }
  // ou est la voiture a l'heure t, d'apres le dernier etat recu
  guess(c, t, o) {
    let s = c.snap; if (t < s.t && c.hist?.length > 1) { const H = c.hist; let k = H.length - 1; while (k > 0 && H[k].t > t) k--; if (H[k].t <= t || k === 0) s = H[k]; } // cet appareil est en retard : on montre la voiture telle qu'elle etait
    const a = clamp(t - s.t, -.1, 5), h = a < .4 ? a : .4 + .3 * (1 - Math.exp(-(a - .4) / .3)), g = clamp(h, 0, .35); c.age = a;
    let v = s.vx + s.ax * g * (s.vx > 0 ? 1 : 0); if (s.vx > 0 && v < 0) v = 0; const m = (s.vx + v) / 2, y = s.yaw + s.r * h, w = s.yaw + s.r * h / 2, cy = Math.cos(w), sy = Math.sin(w);
    o.x = s.x + (cy * m - sy * s.vy) * h; o.z = s.z + (sy * m + cy * s.vy) * h; o.yaw = y; const k = a < .4 ? 1 : Math.exp(-(a - .4) / .3); o.vx = v * k; o.vy = s.vy * k; o.r = s.r * k; if (a > .2 && s === c.snap) this.follow(c, s, a, o);
    const q = c.kick; if (q) { const e = clamp(t - q.t, 0, .35); o.x += q.x * e; o.z += q.z * e; const Y = o.yaw += q.r * e * .6, C = Math.cos(Y), S = Math.sin(Y); o.vx += C * q.x + S * q.z; o.vy += -S * q.x + C * q.z; o.r += q.r; } return o;
  }
  // plus de nouvelles depuis .2 s : la voiture continue le long de la piste, a une vitesse plausible, pendant quatre secondes au plus
  follow(c, s, a, o) {
    const t = this.trk; let D = c.dr; if (!D || D.k !== s || D.a > a + .001) {
      const h = .2, w = s.yaw + s.r * h / 2, x = s.x + (Math.cos(w) * s.vx - Math.sin(w) * s.vy) * h, z = s.z + (Math.sin(w) * s.vx + Math.cos(w) * s.vy) * h, q = t.find(x, z), W = q.d > 0 ? t.wr[q.i] : t.wl[q.i];
      D = c.dr = { k: s, a: h, s: q.s, d: q.d, v: clamp(s.vx + s.ax * h, 0, 120), y: ang(s.yaw + s.r * h - t.pos(q.s, q.d).yaw), ok: s.vx > 9 && !s.air && !(s.f & 2) && Math.abs(q.d) < W + 4 }; if (Math.abs(D.y) > 1) D.ok = false; }
    if (!D.ok) return; const V = (this.pace_ ||= t.profile(t.line, .95)).v;
    while (D.a < a) { const e = Math.min(.03, a - D.a); D.a += e; const i = Math.floor(D.s / t.ds) % t.n, m = V[i]; if (D.a > 3) D.v *= Math.exp(-e * 2); else if (D.v > m) D.v = Math.max(m, D.v - 24 * e); else if (s.thr > .3) D.v = Math.min(m, D.v + 300 / Math.max(25, D.v) * e); D.s = (D.s + D.v * e) % t.length; D.d += (t.line[i] - D.d) * Math.min(1, e * .9); D.y *= Math.exp(-e * 4); }
    const u = clamp((a - .2) / .25, 0, 1), k = u * u * (3 - 2 * u), p = t.pos(D.s, D.d); o.x += (p.x - o.x) * k; o.z += (p.z - o.z) * k; o.yaw += ang(p.yaw + D.y - o.yaw) * k; o.vx += (D.v - o.vx) * k; o.vy *= 1 - k; o.r *= 1 - k;
  }
  // deux voitures nettement l'une dans l'autre : c'est le reseau, pas un choc. On les laisse se degager sans contact
  deep(A, B) {
    const hl = CAR.len / 2, hw = CAR.wid / 2, ca = Math.cos(A.yaw), sa = Math.sin(A.yaw), cb = Math.cos(B.yaw), sb = Math.sin(B.yaw), dx = B.x - A.x, dz = B.z - A.z; let m = 1e9;
    for (const [x, z] of [[ca, sa], [-sa, ca], [cb, sb], [-sb, cb]]) m = Math.min(m, hl * Math.abs(ca * x + sa * z) + hw * Math.abs(-sa * x + ca * z) + hl * Math.abs(cb * x + sb * z) + hw * Math.abs(-sb * x + cb * z) - Math.abs(dx * x + dz * z));
    const vx = ca * A.vx - sa * A.vy - cb * B.vx + sb * B.vy, vz = sa * A.vx + ca * A.vy - sb * B.vx - cb * B.vy; if (m < .5 + Math.hypot(vx, vz) * DT * 1.3) return false; B.ghostT = 1; return true;
  }
  // un pas de la voiture d'un autre joueur
  remote(c, dt, go) {
    if (c.gone) return; if (c.away && performance.now() - c.away > 30000) { this.leave(c); return; } c.hit *= .93; c.wallHit *= .94; c.imp = null; const s = c.snap; if (!s) return; if (!go) { c.rpm += (s.rpm - c.rpm) * .1; c.thr = s.thr; c.brk = 1; return; }
    const E = Math.hypot(c.ex, c.ez), p = this.guess(c, this.time, c.nx), k = Math.exp(-dt * (E < 1.2 ? 7 : 7 - 4.6 * Math.min(1, (E - 1.2) / 3))), e = Math.min(1, dt * 22); c.ex *= k; c.ez *= k; c.ea *= k;
    c.x = p.x + c.ex; c.z = p.z + c.ez; c.yaw = p.yaw + c.ea; c.vx = p.vx; c.vy = p.vy; c.r = p.r; c.ax += (s.ax - c.ax) * e; c.ay += (clamp(p.r * p.vx, -30, 30) - c.ay) * e; c.steer += (s.steer - c.steer) * e; c.thr = s.thr; c.brk = s.brk; c.gear = s.gear; c.rpm += (s.rpm - c.rpm) * e; c.slip += (s.slip - c.slip) * e; c.slipR += (s.slipR - c.slipR) * e; c.abs = s.f & 8 ? 1 : 0; c.tcs = s.f & 16 ? 1 : 0; c.spin += c.vx * dt / .345;
    if (c.fly) glide(c.fly, dt); this.relocate(c); const t = this.trk, pit = c.onPit || c.inPit; c.sl = pit ? 0 : t.surface(c.i, c.f, c.d - .8); c.sr = pit ? 0 : t.surface(c.i, c.f, c.d + .8); c.surf = Math.max(c.sl, c.sr); c.surfMin = Math.min(c.sl, c.sr);
    c.served = !!(s.f & 4); c.stop = s.sd ? { t: Math.min(s.sd, s.st + clamp(c.age, 0, .4)), d: s.sd, f0: 1 } : null;
    // liaison durablement mauvaise : on le dit une fois par minute, pour que le joueur comprenne
    if (c.age > .5 || this.salon.retard(c.uid) > 380) { if ((c.mal = (c.mal || 0) + dt) > 4 && this.time > (c.dit_ || 0) && !c.fin && !c.away) { c.dit_ = this.time + 60; this.events.push({ t: 'liaison', nom: c.name }); } } else c.mal = 0;
    const L = t.length, g = c.s - s.s; c.lap = s.lap + (g < -L / 2 ? 1 : g > L / 2 ? -1 : 0); c.prog = c.lap * L + c.s; c.ls = c.s;
    // sans nouvelles, ou reseau trop lent : pas de contact. Au retour, on attend que les voitures ne se chevauchent plus.
    const soft = c.fin || s.f & 1 || c.age > .5 || E > 2.5 || this.salon.retard(c.uid) > (c.ghostT > 0 ? 300 : 380); if (soft) c.ghostT = 1; else if (c.ghostT > 0 && Math.hypot(c.x - this.me.x, c.z - this.me.z) > 5.2) c.ghostT = 0;
  }
  // choc avec un autre joueur : chacun encaisse le sien ; ici on montre tout de suite l'effet sur l'autre, en attendant de ses nouvelles
  bump(B) {
    if (B.fly) B.flew = this.time; const p = B.nx; if (!p) return; const cy = Math.cos(B.yaw), sy = Math.sin(B.yaw), q = B.kick || { x: 0, z: 0, r: 0 }, wx = cy * B.vx - sy * B.vy, wz = sy * B.vx + cy * B.vy, C = Math.cos(p.yaw), S = Math.sin(p.yaw), ux = C * p.vx - S * p.vy, uz = S * p.vx + C * p.vy, dx = wx - ux, dz = wz - uz; B.choc_ = { x: dx, z: dz, r: B.r - p.r };
    if (Math.abs(dx) + Math.abs(dz) > .05) { const e = B.kick ? clamp(this.time - q.t, 0, .35) : 0; B.ex += q.x * e; B.ez += q.z * e; B.ea += q.r * e * .6; B.kick = { x: q.x + dx, z: q.z + dz, r: clamp(q.r + B.r - p.r, -3, 3), t: this.time }; }
    const w = this.guess(B, this.time, {}); B.ex = B.x - w.x; B.ez = B.z - w.z; B.ea = ang(B.yaw - w.yaw); p.x = w.x; p.z = w.z;
  }
  rank() { super.rank(); if (this.salon) { this.order = [...this.order.filter(c => !c.dnf), ...this.order.filter(c => c.dnf)]; this.order.forEach((c, i) => c.pos = i + 1); } }
  reset(c) { super.reset(c); }
  // classement affiche pendant que les derniers terminent
  board() {
    this.rank(); const l = this.order[0]; return this.order.map((c, i) => ({ id: c.id, name: c.name, pos: i + 1, best: c.best, pen: c.pen, time: c.fin, dnf: c.dnf, txt: c.dnf ? 'Abandon' : !c.fin ? `En course, tour ${clamp(c.lap + 1, 1, this.laps)} sur ${this.laps}` : c === l ? null : c.finLaps < l.finLaps ? `+${l.finLaps - c.finLaps} tour${l.finLaps - c.finLaps > 1 ? 's' : ''}` : '+' + (c.fin - l.fin).toFixed(3) }));
  }
}

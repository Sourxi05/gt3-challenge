// Course en ligne : jusqu'a six joueurs, chacun simule SA voiture ; les autres arrivent par le reseau.
//
// Fluidite : chaque appareil envoie 30 fois par seconde l'etat de sa voiture (position, vitesse, volant...) date a l'heure
// commune du salon. Les autres prolongent ce mouvement jusqu'a l'instant present, puis absorbent la petite erreur en douceur
// quand l'etat suivant arrive : la voiture adverse avance donc a chaque image, au bon endroit, sans saccade ni retard visible.
// Reseau trop lent ou coupe : la voiture devient un fantome (sans contact), jamais un obstacle invisible.
import { Session, DT, mulberry } from './race.js';
import { newDamage, effects } from './damage.js';

const HZ = 30, clamp = (x, a, b) => x < a ? a : x > b ? b : x, ang = a => Math.atan2(Math.sin(a), Math.cos(a)), I = (x, k) => Math.round(x * k) || 0;
// un emplacement au stand par place dans le salon, le meme sur tous les ecrans
const BOX = [5, 3, 7, 1, 9, 10];

export class NetRace extends Session {
  // o.net : [{ uid, nom, place, look }], le joueur de cet appareil en premier ; o.grid : uid dans l'ordre de la grille
  constructor(trk, o, salon) {
    super(trk, { ...o, mode: 'course', order: o.net.map((_, i) => i) });
    this.salon = salon; this.touch = o.contacts !== false; this.t0 = null; this.seq = 0; this.sent = 0; this.fini1 = 0; const r = mulberry(o.seed);
    this.hold = .7 + r() * 2.3; this.wait = this.hold + 4.8 + r() * .8; // memes feux pour tous
    this.cars.forEach((c, i) => { c.box = BOX[o.net[i].place % 6]; const p = Math.max(0, o.grid.indexOf(c.uid)); this.put(c, trk.length - 14 - p * 8, p % 2 ? 2.9 : -2.9, 0); c.lap = -1; c.prog = c.s - trk.length; c.pos0 = p; if (c.net) { c.assist = 0; c.age = 0; c.ex = c.ez = c.ea = 0; c.raw = { x: c.x, z: c.z, yaw: c.yaw, vx: 0, vy: 0, r: 0 }; c.noPit = false; } });
    this.order.sort((a, b) => a.pos0 - b.pos0).forEach((c, i) => c.pos = i + 1);
    this.off = [salon.on('message', (uid, k, d) => this.recv(uid, k, d)), salon.on('statut', (uid, st) => { const c = this.of(uid); if (!c || !c.net) return; if (st === 'left') this.leave(c); else c.away = st === 'offline' ? performance.now() : 0; })];
  }
  of(uid) { return this.cars.find(c => c.uid === uid); }
  close() { this.off.splice(0).forEach(f => f()); }
  get me() { return this.cars[0]; }
  // abandon volontaire : les autres continuent
  quit() { if (!this.done && !this.me.fin) this.salon.tous('abandon', 1); this.close(); }
  leave(c) { if (c.gone) return; if (c.fin) { c.parti = true; c.ghostT = 1e9; if (!this.done) c.gone = true; } else { c.gone = true; c.dnf = true; c.ghostT = 1e9; this.events.push({ t: 'parti', nom: c.name }); } this.check(); }
  check() { if (this.me.fin && !this.done && this.cars.every(c => c.fin || c.gone)) { this.done = true; this.phase = 'fini'; this.rank(); this.events.push({ t: 'fin' }); } }
  end(c) { if (!c.id) this.events.push({ t: 'arrivee' }); this.check(); }

  // ---------- horloge commune ----------
  start(t0) { this.t0 = t0; }
  update(dt, input) {
    if (this.t0 === null) { this.share(); return; } const T = (this.salon.heure() - this.t0) / 1000; if (T <= 0) { this.share(); return; }
    let e = T - (this.time + this.acc + dt);
    if (e > .3) { // onglet cache ou chargement plus long : on rattrape l'heure sans simuler ; sa propre voiture est restee sur place
      this.time += e; if (this.phase === 'grille') { this.wait -= e; if (this.wait < 0) this.clock += -this.wait; } else { this.clock += e; if (this.me.lap >= 0 && !this.me.fin) { this.me.lapT += e; this.me.tape = null; } } e = 0; }
    super.update(Math.max(0, dt + clamp(e * .08, -.002, .002)), input); this.share();
  }

  // ---------- envoi ----------
  share() {
    const c = this.me, now = performance.now(), fx = c.fxq; if (fx?.length && fx !== this.seen) { this.fxOut = [...this.fxOut || [], ...fx.filter(e => !e.vu).map(e => { e.vu = 1; const { vu, ...r } = e; if (r.lx !== undefined) { r.lx = I(r.lx, 100) / 100; r.ly = I(r.ly, 100) / 100; r.v = I(r.v, 10) / 10; } return r; })].slice(-24); }
    if (now - this.sent < 1000 / HZ - 3) return; this.sent = now; const s = c.stop;
    const f = (c.ghostT > 0 ? 1 : 0) | (c.inPit ? 2 : 0) | (c.served ? 4 : 0) | (c.abs ? 8 : 0) | (c.tcs ? 16 : 0) | (c.onPit ? 32 : 0);
    this.salon.tous('v', [++this.seq, I(this.time, 1000), I(c.x, 100), I(c.z, 100), I(c.yaw, 1000), I(c.vx, 100), I(c.vy, 100), I(c.r, 1000), I(c.ax, 10), I(c.steer, 1000), I(c.thr, 100), I(c.brk, 100), c.gear, I(c.rpm, .1), c.lap, I(c.s, 10), I(c.slip, 100), I(c.slipR, 100), f, s ? I(s.t, 100) : 0, s ? I(s.d, 100) : 0], true);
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
    else if (k === 'tour') { c.laps = d.n; c.best = d.b; c.last = d.l; c.pen = d.p; if (d.f && !c.fin) { c.fin = d.f; c.finLaps = d.k; this.flag = true; this.rank(); this.events.push({ t: 'fini', nom: c.name }); this.check(); } }
    else if (k === 'abandon') this.leave(c);
  }
  snap(c, a) {
    if (a[0] <= (c.sq || 0) || c.dnf) return; c.sq = a[0]; c.hu = performance.now(); c.away = 0;
    const s = { t: a[1] / 1000, x: a[2] / 100, z: a[3] / 100, yaw: a[4] / 1000, vx: a[5] / 100, vy: a[6] / 100, r: a[7] / 1000, ax: a[8] / 10, steer: a[9] / 1000, thr: a[10] / 100, brk: a[11] / 100, gear: a[12], rpm: a[13] * 10, lap: a[14], s: a[15] / 10, slip: a[16] / 100, slipR: a[17] / 100, f: a[18], st: a[19] / 100, sd: a[20] / 100 };
    if (!Number.isFinite(s.x + s.z + s.yaw + s.vx + s.t)) return; const was = c.snap; c.snap = s; if (c.kick && s.t > c.kick.t + .05) c.kick = null;
    const p = this.guess(c, this.time, c.nx ||= {}), dx = c.x - p.x, dz = c.z - p.z, far = Math.hypot(dx, dz);
    if (!was || far > 14) { c.ex = c.ez = c.ea = 0; c.x = p.x; c.z = p.z; c.yaw = p.yaw; if (far > 60) this.find(c); } else { c.ex = dx; c.ez = dz; c.ea = ang(c.yaw - p.yaw); }
  }
  find(c) { const o = this.trk.find(c.x, c.z); c.i = o.i; c.f = o.f; c.d = o.d; c.s = c.ls = o.s; c.pu = undefined; c.inPit = c.onPit = false; }
  // ou est la voiture a l'heure t, d'apres le dernier etat recu
  guess(c, t, o) {
    const s = c.snap, a = clamp(t - s.t, -.1, 5), h = a < .4 ? a : .4 + .3 * (1 - Math.exp(-(a - .4) / .3)), g = clamp(h, 0, .35); c.age = a;
    let v = s.vx + s.ax * g * (s.vx > 0 ? 1 : 0); if (s.vx > 0 && v < 0) v = 0; const m = (s.vx + v) / 2, y = s.yaw + s.r * h, w = s.yaw + s.r * h / 2, cy = Math.cos(w), sy = Math.sin(w);
    o.x = s.x + (cy * m - sy * s.vy) * h; o.z = s.z + (sy * m + cy * s.vy) * h; o.yaw = y; const k = a < .4 ? 1 : Math.exp(-(a - .4) / .3); o.vx = v * k; o.vy = s.vy * k; o.r = s.r * k;
    const q = c.kick; if (q) { const e = clamp(t - q.t, 0, .35); o.x += q.x * e; o.z += q.z * e; const Y = o.yaw += q.r * e * .6, C = Math.cos(Y), S = Math.sin(Y); o.vx += C * q.x + S * q.z; o.vy += -S * q.x + C * q.z; o.r += q.r; } return o;
  }
  // un pas de la voiture d'un autre joueur
  remote(c, dt, go) {
    if (c.gone) return; if (c.away && performance.now() - c.away > 30000) { this.leave(c); return; } c.hit *= .93; c.wallHit *= .94; c.imp = null; const s = c.snap; if (!s) return; if (!go) { c.rpm += (s.rpm - c.rpm) * .1; c.thr = s.thr; c.brk = 1; return; }
    const p = this.guess(c, this.time, c.nx), k = Math.exp(-dt * 7), e = Math.min(1, dt * 22); c.ex *= k; c.ez *= k; c.ea *= k;
    c.x = p.x + c.ex; c.z = p.z + c.ez; c.yaw = p.yaw + c.ea; c.vx = p.vx; c.vy = p.vy; c.r = p.r; c.ax += (s.ax - c.ax) * e; c.ay += (clamp(p.r * p.vx, -30, 30) - c.ay) * e; c.steer += (s.steer - c.steer) * e; c.thr = s.thr; c.brk = s.brk; c.gear = s.gear; c.rpm += (s.rpm - c.rpm) * e; c.slip += (s.slip - c.slip) * e; c.slipR += (s.slipR - c.slipR) * e; c.abs = s.f & 8 ? 1 : 0; c.tcs = s.f & 16 ? 1 : 0; c.spin += c.vx * dt / .345;
    this.relocate(c); const t = this.trk, pit = c.onPit || c.inPit; c.sl = pit ? 0 : t.surface(c.i, c.f, c.d - .8); c.sr = pit ? 0 : t.surface(c.i, c.f, c.d + .8); c.surf = Math.max(c.sl, c.sr); c.surfMin = Math.min(c.sl, c.sr);
    c.served = !!(s.f & 4); c.stop = s.sd ? { t: Math.min(s.sd, s.st + clamp(c.age, 0, .4)), d: s.sd, f0: 1 } : null;
    const L = t.length, g = c.s - s.s; c.lap = s.lap + (g < -L / 2 ? 1 : g > L / 2 ? -1 : 0); c.prog = c.lap * L + c.s; c.ls = c.s;
    // sans nouvelles, ou reseau trop lent : pas de contact. Au retour, on attend que les voitures ne se chevauchent plus.
    const soft = c.fin || s.f & 1 || c.age > .45 || this.salon.retard(c.uid) > 380; if (soft) c.ghostT = 1; else if (c.ghostT > 0 && Math.hypot(c.x - this.me.x, c.z - this.me.z) > 5.2) c.ghostT = 0;
  }
  // choc avec un autre joueur : chacun encaisse le sien ; ici on montre tout de suite l'effet sur l'autre, en attendant de ses nouvelles
  bump(B) {
    const p = B.nx; if (!p) return; const cy = Math.cos(B.yaw), sy = Math.sin(B.yaw), q = B.kick || { x: 0, z: 0, r: 0 }, wx = cy * B.vx - sy * B.vy, wz = sy * B.vx + cy * B.vy, C = Math.cos(p.yaw), S = Math.sin(p.yaw), ux = C * p.vx - S * p.vy, uz = S * p.vx + C * p.vy, dx = wx - ux, dz = wz - uz;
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

// Arbitre des courses en ligne : apres chaque contact entre deux joueurs, decide qui est en faute et de combien.
//
// Un seul appareil juge chaque contact (celui du joueur qui a la plus petite place dans le salon), pour que tout le monde voie la meme decision.
// 1) Responsable : d'apres la position et la trajectoire des deux voitures juste avant le choc.
// 2) Gravite : quatre secondes plus tard, d'apres ce que la victime a reellement subi.
import { total } from './damage.js';
import { CAR } from './physics.js';
const sgn = Math.sign, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const MOTIF = { arriere: 'contact par l’arrière', coupe: 'a coupé la trajectoire', cote: 's’est rabattu sur une voiture à sa hauteur' };
const bad = c => c.dmg ? c.dmg.tyre.filter(t => t > 1).length : 0, flat = c => c.dmg ? c.dmg.tyre.filter(Boolean).length : 0;

export class Referee {
  constructor(race) { this.r = race; this.H = new Map(); this.open = new Map(); this.free = new Map(); this.k = 0; }
  // memoire des dernieres secondes : place sur la piste, vitesse, angle
  note() {
    const r = this.r, t = r.time; if (t - (this.t || -1) < .05) return; this.t = t; const trk = r.trk;
    for (const c of r.cars) { let h = this.H.get(c); if (!h) this.H.set(c, h = []); const yaw = Math.atan2(Math.sin(c.yaw - Math.atan2(trk.tz[c.i], trk.tx[c.i])), Math.cos(c.yaw - Math.atan2(trk.tz[c.i], trk.tx[c.i]))); h.push({ t, s: c.s, d: c.d, v: Math.hypot(c.vx, c.vy), w: c.vx * Math.sin(yaw) + c.vy * Math.cos(yaw), yaw, out: !!c.fly || c.loose > .3 || c.surf >= 3, d0: total(c.dmg), w0: bad(c), f0: flat(c) }); if (h.length > 40) h.shift(); }
    for (const [k, q] of this.open) this.follow(k, q);
  }
  at(c, t) { const h = this.H.get(c) || []; let o = h[0]; for (const e of h) if (e.t <= t) o = e; return o; }
  // un contact vient d'avoir lieu entre a et b, a la vitesse de rapprochement im
  hit(a, b, im) {
    const r = this.r, t = r.time, key = [a.uid, b.uid].sort().join(' '), q = this.open.get(key); if (r.phase === 'grille') return; if (q) { q.im = Math.max(q.im, im); return; }
    if (im < (r.clock < 6 ? 2.4 : 1.5) || t < (this.free.get(key) || 0) || a.fin && b.fin) return; const v = this.blame(a, b, t); this.free.set(key, t + 2); if (!v) return;
    const { d0, w0, f0 } = this.at(v.v, t - .3); this.open.set(key, { ...v, im, t, d0, w0, f0, top: 0, turn: 0, wall: 0 });
  }
  // renvoie { f : fautif, v : victime, m : motif } ou rien quand c'est un simple fait de course
  blame(a, b, t) {
    const L = this.r.trk.length, A = this.at(a, t - .06), B = this.at(b, t - .06), A1 = this.at(a, t - .75), B1 = this.at(b, t - .75); if (!A || !B || !A1 || !B1) return null; const wr = x => x > L / 2 ? x - L : x < -L / 2 ? x + L : x;
    // deja hors de controle avant ce choc (pousse par un autre, sortie de piste) : on ne lui reproche pas
    const ds = wr(A.s - B.s), [R, F, r, f, r1, f1] = ds < 0 ? [a, b, A, B, A1, B1] : [b, a, B, A, B1, A1], gap = Math.abs(ds), gap1 = wr(f1.s - r1.s), len = CAR.len, side = sgn(f.d - r.d) || 1, lat1 = Math.abs(f1.d - r1.d), lat = Math.abs(f.d - r.d);
    const res = (x, y, m) => (x === R ? r : f).out && (x === R ? r1 : f1).out ? null : { f: x, v: y, m };
    const moveF = (f1.d - f.d) * side, moveR = (r.d - r1.d) * side; // deplacement de chacun vers l'autre pendant les trois derniers quarts de seconde
    if (gap > len * .62) { // l'un derriere l'autre
      // il etait dans une autre file et s'est jete devant : il coupe la ligne
      if (lat1 > CAR.wid * .8 && moveF > 1.1 && moveF > moveR * 1.6 && gap1 < 14) return res(F, R, 'coupe');
      if (f.v < 5 && r.v > 12 && Math.abs(f.yaw) > .7 || f1.out && f.v < r.v * .5) return null; // voiture en travers ou en perdition devant lui : inevitable
      return res(R, F, 'arriere');
    }
    // cote a cote : celui qui va vers l'autre
    const mf = Math.max(moveF, -f.w * side * .5), mr = Math.max(moveR, r.w * side * .5); if (Math.max(mf, mr) < .55 || Math.abs(mf - mr) < .35) return null;
    return mf > mr ? res(F, R, gap > len * .3 && lat1 > CAR.wid * .8 ? 'coupe' : 'cote') : res(R, F, 'cote');
  }
  follow(k, q) {
    const V = q.v, e = this.r.time - q.t; if (V.fly) { q.top = Math.max(q.top, V.fly.h); q.turn = Math.max(q.turn, V.fly.turn || 0); } q.wall = Math.max(q.wall, V.wallHit || 0);
    if (e < 4.2 || e < 7 && (V.fly || flat(V) > bad(V)) && !V.gone) return; this.open.delete(k); this.free.set(k, this.r.time + 2); const s = this.grade(q); this.r.verdict({ f: q.f.uid, v: V.uid, s, m: q.m, k: ++this.k });
  }
  grade(q) {
    const V = q.v, lost = bad(V) - q.w0, flats = flat(V) - q.f0, d = total(V.dmg) - q.d0, roll = q.turn > 1;
    if (lost > 1 || roll && (lost > 0 || d > .5) || lost > 0 && d > .8) return 20;
    if (lost > 0 || roll || d > .6) return 15;
    if (flats > 0 || d > .3 || q.top > .5 || q.im > 9 || q.wall > 7) return 10;
    return 5;
  }
  get busy() { return this.open.size > 0; }
}

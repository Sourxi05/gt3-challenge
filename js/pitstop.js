// Arrets aux stands et carburant : strategie des adversaires, conduite dans la voie, arret, reparation.
import { CAR } from './physics.js';
import { BOXES, LIMIT } from './pit.js';
import { repair, flats, total } from './damage.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const RANGE = 205000, STOP = 2.5, MYBOX = 5; // un plein : 205 km, soit 29 tours de Spa
// une ecurie = deux voitures et un emplacement ; le joueur dispose du sien
export const boxOf = id => { if (!id) return MYBOX; const k = (id - 1) >> 1; return k < MYBOX ? k : k + 1; };
// voiture abimee : elle entre plus lentement dans la voie
export const limp = c => c.k && c.k.pace < .9 ? .74 : 1;
const wrap = (g, L) => g < -L / 2 ? g + L : g > L / 2 ? g - L : g;
export const toEntry = (trk, c) => { let g = trk.pit.s0 - c.s; if (g < -30) g += trk.length; return g; };
export const Stops = {
  pitInit(c) { c.fuel = 1; c.box = boxOf(c.id); c.stop = null; c.served = false; c.stops = 0; },
  burn(c, dt) { c.fuel = Math.max(0, c.fuel - Math.abs(c.vx) * dt / RANGE); if (c.fuel <= 0) { if (!c.dry) { c.dry = true; if (!c.id) this.events.push({ t: 'panne' }); } if (c.vx > 14) c.thr = 0; else c.thr = Math.min(c.thr, .16); } },
  // un adversaire decide a l'approche des stands s'il s'arrete
  strategy(c, D) {
    const trk = this.trk, g = toEntry(trk, c); if (g > 620) { D.asked = false; return; } if (D.asked || c.inPit || c.fin || c.lap < 0) return; D.asked = true;
    const left = this.mode === 'course' ? this.laps - c.lap - 1 : 9; if (left < 1 || (this.flag && this.mode === 'course')) { D.want = false; return; }
    const lap = trk.length / RANGE, low = c.fuel < Math.min(left + .15, 1.35 + (c.id % 4) * Math.min(1, .05 / lap) * .8) * lap, fl = flats(c.dmg), slow = (1 - c.k.pace) * left * trk.length / 55 > 22 + trk.pit.len / 40;
    const busy = this.cars.some(o => o !== c && o.box === c.box && (o.inPit || this.D[o.id]?.want)); D.want = fl > 0 || low || slow; if (D.want && busy && !fl && c.fuel > 1.1 * lap) D.want = false;
  },
  pitDrive(c, D, cars, dt) {
    const trk = this.trk, P = trk.pit, v = Math.max(0, c.vx), box = c.served ? undefined : c.box, u = c.pu ?? 0; let vt = P.speed(u, box === undefined ? undefined : P.ub[box], v) * limp(c);
    for (const o of cars) { if (o === c || !o.inPit && !o.onPit || o.pu === undefined) continue; const du = (o.pu - u) * P.ds; if (du > 0 && du < 40 && Math.abs(o.pe - c.pe) < 2.3) vt = Math.min(vt, Math.sqrt(Math.max(0, o.vx * Math.abs(o.vx) + 11 * (du - 6.2)))); if (c.served && c.vx < 3 && c.pe > P.eb - 1.2 && du < 2 && du > -26 && o.pe < 2 && o.vx > 4) vt = 0; }
    c.steer += clamp(P.steer(c, box) - c.steer, -2.6 * dt, 2.6 * dt); const e = vt - v; if (e < -.15) { c.brk = clamp(-e * .5, .05, 1); c.thr = 0; } else { c.brk = vt < .1 ? 1 : 0; c.thr = clamp(e * .5, 0, .8); }
    if (v < .4 && !c.stop && vt > 1) D.stuck += dt; else D.stuck = 0;
  },
  // renvoie vrai si la voiture est geree par la voie des stands
  botPit(c, D, cars, dt) {
    const trk = this.trk, P = trk.pit; if (!P) return false; if (this.tick % 24 === c.id) this.strategy(c, D); c.noPit = !D.want && !c.inPit && !D.go;
    if (c.inPit || D.go) { if (!c.inPit) { P.locate(c, c.x, c.z); if (c.served && c.pu > P.n - 3 || c.pu > P.n - 2 || Math.abs(c.pe) > 14) { D.go = false; D.want = false; D.off = null; c.boxOut = undefined; return false; } } else D.go = true; this.pitDrive(c, D, cars, dt); return true; }
    D.force = undefined; D.cap = 0; if (!D.want) return false; const g = toEntry(trk, c); if (g > 330) return false; if (g < 7) { D.go = true; P.locate(c, c.x, c.z, true); this.pitDrive(c, D, cars, dt); return true; }
    D.force = clamp(P.dm[0] * P.sd, -trk.wl[c.i] + 1.4, trk.wr[c.i] - 1.4); const a = P.speed(0, undefined, 60) * limp(c); D.cap = Math.sqrt(a * a + 15 * g); return false;
  },
  // limiteur et freinage automatique dans l'emplacement
  pitControls(c) {
    const P = this.trk.pit; if (!P || !c.inPit) return; const v = c.vx;
    if (c.stop) { c.thr = 0; c.brk = 1; return; } if (P.limited(c)) { if (v > LIMIT + .2) { c.thr = 0; c.brk = Math.max(c.brk, Math.min(.8, (v - LIMIT) * .22)); } else if (v > LIMIT - .8) c.thr = Math.min(c.thr, .22); }
    if (!c.id && !this.auto && !c.served && c.gear > 0) { const du = (P.ub[c.box] - c.pu) * P.ds, de = Math.abs(c.pe - P.eb); if (de < 1.9 && du > -.9 && du < v * v / 13 + .5) { c.thr = 0; c.brk = du < .25 ? 1 : Math.max(c.brk, clamp(v * v / (2 * du) * CAR.m / CAR.brakeMax * 1.05, 0, 1)); } }
  },
  pitStep(c, dt) {
    const P = this.trk.pit; if (!P) return; if (!c.inPit) { if (c.served && !c.onPit) { c.served = false; c.boxOut = undefined; } c.stop = null; return; }
    if (c.stop) {
      const s = c.stop; c.vx = c.vy = c.r = 0; c.ax = c.ay = 0; s.t += dt; const x = Math.min(1, s.t / s.d); repair(c, Math.min(.999, x), this.dmgOf(c)); c.fuel = Math.max(c.fuel, s.f0 + (1 - s.f0) * x);
      const k = 1 - Math.exp(-dt * 5), p = P.pos(P.ub[c.box], P.eb), dy = Math.atan2(Math.sin(p.yaw - c.yaw), Math.cos(p.yaw - c.yaw)); c.x += (p.x - c.x) * k; c.z += (p.z - c.z) * k; c.yaw += dy * k;
      if (x >= 1) { repair(c, 1, this.dmgOf(c)); if (c.dm && !this.D[c.id]?.rage) { c.dm = null; if (this.dmgMode === 'non') c.dmg = null; } c.fuel = 1; c.dry = false; c.stop = null; c.served = true; c.boxOut = c.box; c.stops++; c.crewHit = 0; const D = this.D[c.id]; if (D) { D.want = false; D.stuck = 0; } if (!c.id) { c.wantPit = false; this.events.push({ t: 'repare' }); } }
    } else if (!c.served && Math.abs(c.vx) < .6) { const du = Math.abs(c.pu - P.ub[c.box]) * P.ds, de = Math.abs(c.pe - P.eb), p = P.pos(c.pu, 0), al = Math.cos(c.yaw - p.yaw); if (du < 2.2 && de < 1.5 && al > .9) { c.stop = { t: 0, d: STOP + (c.crewHit ? 2 : 0), f0: c.fuel }; if (!c.id) this.events.push({ t: 'arret' }); } }
  }
};

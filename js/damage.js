// Degats : chaque choc deforme la zone touchee, peut arracher l'aileron ou une roue, et change le comportement de la voiture.
// Les memes regles valent pour le joueur et pour les adversaires.
import { OK } from './physics.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
// zones autour de la voiture, tous les 45 degres depuis l'avant : avant, avant droit, droite, arriere droit, arriere, arriere gauche, gauche, avant gauche
export const newDamage = () => ({ z: new Float32Array(8), wing: 0, split: 0, eng: 0, sus: 0, tyre: [0, 0, 0, 0], tt: [0, 0, 0, 0], t: -9, v: 0, ver: 0 });
export const WHEELS = [[1.42, -.86], [1.42, .86], [-1.36, -.87], [-1.36, .87]]; // avant gauche, avant droit, arriere gauche, arriere droit
export const wheelName = ['avant gauche', 'avant droite', 'arrière gauche', 'arrière droite'];
// mode : 'visuel' (aspect seulement) ou 'complet'
export function impact(c, lx, ly, v, wall, time, mode, rnd = Math.random) {
  const d = c.dmg; if (!d || v < .8) return; if (time - d.t < .22 && v < d.v * 1.35) return; d.t = time; d.v = v; d.ver++;
  const a = Math.atan2(ly / .95, lx / 2.2) / (Math.PI / 4), i = Math.floor(a), f = a - i, k = wall ? .85 : 1, amt = v < 1.4 ? .022 : Math.min(.42, .035 + (v - 1.4) * .030) * k, q = j => (j % 8 + 8) % 8;
  d.z[q(i)] = Math.min(1, d.z[q(i)] + amt * (1 - f)); d.z[q(i + 1)] = Math.min(1, d.z[q(i + 1)] + amt * f);
  const fx = c.fxq ||= []; if (fx.length < 24) fx.push({ t: 'bris', lx, ly, v });
  const front = Math.abs(a) < 1.2, back = Math.abs(a) > 2.7;
  if (front && v > 3) { d.split = Math.min(1, d.split + (v - 2) * .09); if (d.split >= 1 && !d.so) { d.so = 1; fx.push({ t: 'lame' }); } d.eng = Math.min(1, d.eng + Math.max(0, v - 5) * .05); }
  if (back && v > 3.4 && d.wing < 1) { d.wing += (v - 3) * .095 + rnd() * .08; if (d.wing >= 1) { d.wing = 1; fx.push({ t: 'aile' }); } }
  if (mode === 'complet' && Math.abs(lx) > .6 && Math.abs(ly) > .45) { // coin de la voiture : suspension et pneu
    d.sus = clamp(d.sus + Math.max(0, v - 4) * .0011 * Math.sign(ly) * (lx > 0 ? 1 : .4), -.012, .012); const w = (lx > 0 ? 0 : 2) + (ly > 0 ? 1 : 0);
    if (!d.tyre[w] && flats(d) < 2 && rnd() < clamp((v - (wall ? 7 : 5.5)) / 13, 0, .75)) { d.tyre[w] = 1; d.tt[w] = 0; fx.push({ t: 'pneu', w }); }
  }
  effects(c, mode);
}
// pneu creve : il se dechire en roulant, puis la roue se detache et la voiture continue sur trois roues
export function wear(c, dt, mode) {
  const d = c.dmg; for (let w = 0; w < 4; w++) if (d.tyre[w] === 1 && (d.tt[w] += dt * Math.min(1, Math.abs(c.vx) / 20)) > 3.2) { d.tyre[w] = 2; d.ver++; (c.fxq ||= []).push({ t: 'roue', w }); effects(c, mode); }
}
export function effects(c, mode) {
  const d = c.dmg; if (!d || mode !== 'complet') { c.k = OK; return; } const z = d.z, F = Math.min(1, z[0] * .8 + (z[1] + z[7]) * .5), S = Math.min(1, (z[2] + z[6]) * .5), w = d.wing >= 1 ? 1 : d.wing * .45, k = c.k = { ...OK };
  k.df = 1 - .24 * w - .10 * F - .06 * (d.split >= 1 ? 1 : 0); k.bal = .085 * w - .04 * F; k.drag = 1 + .30 * F + .10 * S - .07 * (d.wing >= 1 ? 1 : 0); k.pw = 1 - .20 * d.eng - .06 * F; k.toe = d.sus;
  d.tyre.forEach((t, i) => { if (!t) return; if (i < 2) k.f *= t > 1 ? .60 : .68; else k.r *= t > 1 ? .66 : .72; k.toe += (i % 2 ? 1 : -1) * (i < 2 ? .010 : .005); k.rub += t > 1 ? .85 : .55; k.vmax = Math.min(k.vmax, t > 1 ? 41 : 47); });
  k.pace = Math.sqrt(Math.min(k.f, k.r) * (.70 + .30 * k.df)) * (1 - Math.min(.02, Math.abs(d.sus)));
}
export const flats = d => d ? d.tyre.filter(Boolean).length : 0;
export const total = d => d ? Math.min(1, d.z.reduce((a, b) => a + b, 0) * .28 + (d.wing >= 1 ? .3 : d.wing * .15) + flats(d) * .35 + d.eng * .2) : 0;
// remise a neuf progressive pendant l'arret ; x va de 0 a 1
export function repair(c, x, mode) { const d = c.dmg; if (!d) return; d.ver++; if (x >= 1) { c.dmg = newDamage(); c.dmg.ver = d.ver + 1; c.k = OK; return; } const s = d.s0 ||= { z: d.z.slice(), wing: d.wing }; for (let i = 0; i < 8; i++) d.z[i] = s.z[i] * (1 - x) ** 1.3; if (x > .5) { d.wing = 0; d.split = 0; d.so = 0; } if (x > .62) d.tyre = [0, 0, 0, 0]; }

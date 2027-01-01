// Commandes : tactile (volant glissant ou boutons), clavier et manette.
import { CAR, G, PEAK } from './physics.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export class Input {
  constructor(root, set) {
    this.set = set; this.k = {}; this.st = 0; this.th = 0; this.br = 0; this.x = 0; this.touch = { steer: 0, l: 0, r: 0, thr: 0, brk: 0, rear: 0 }; this.one = {}; this.last = 'touch';
    const $ = q => root.querySelector(q); this.wheel = $('#wheel'); this.zone = $('#zone');
    addEventListener('keydown', e => { if (e.repeat || /INPUT|SELECT/.test(e.target.tagName)) return; this.k[e.code] = 1; this.last = 'clavier'; if (/Arrow|Space/.test(e.code)) e.preventDefault(); this.on?.(e.code); }); addEventListener('keyup', e => { this.k[e.code] = 0; });
    addEventListener('blur', () => { this.k = {}; });
    // tactile : a chaque evenement, l'etat est recalcule depuis la liste des doigts reellement poses.
    // Un « doigt leve » perdu par iPadOS (geste au bord de l'ecran) ne peut donc plus bloquer une commande.
    const z = this.zone, keys = { left: 'l', right: 'r', gas: 'thr', brake: 'brk', rear: 'rear' }, B = Object.keys(keys).map(q => [$('#' + q), keys[q]]), mouse = {}; let id = null, x0 = 0;
    const turn = x => { const w = 92 / (this.set.sens || 1), l = Math.min(w, Math.max(34, x0 - 10)); let d = (x - x0) / (x < x0 ? l : w); if (d > 1.15) x0 = x - 1.15 * w; if (d < -1.15 && l === w) x0 = x + 1.15 * w; d = clamp(d, -1, 1); this.touch.steer = Math.sign(d) * Math.abs(d) ** 1.25; };
    const show = () => { for (const [b, k] of B) b.classList.toggle('on', !!this.touch[k]); };
    const sync = e => { const L = [...e.touches].filter(t => t.target.isConnected), on = L.length > 0; if (on) this.last = 'touch'; for (const [b, k] of B) this.touch[k] = mouse[k] || L.some(t => b.contains(t.target)) ? 1 : 0; const Z = L.filter(t => z.contains(t.target)); let t = Z.find(t => t.identifier === id); if (!t) { t = Z[Z.length - 1]; if (t) { id = t.identifier; x0 = t.clientX; } else id = null; } if (t) turn(t.clientX); else if (!mouse.steer) this.touch.steer = 0; show(); if (e.type === 'touchstart' && e.cancelable && (z.contains(e.target) || B.some(([b]) => b.contains(e.target)))) e.preventDefault(); };
    for (const t of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) addEventListener(t, sync, { passive: false, capture: true });
    this.free = () => { id = null; for (const k in mouse) mouse[k] = 0; Object.assign(this.touch, { steer: 0, l: 0, r: 0, thr: 0, brk: 0, rear: 0 }); show(); };
    for (const t of ['blur', 'pagehide', 'resize', 'orientationchange']) addEventListener(t, this.free); document.addEventListener('visibilitychange', this.free);
    // souris et stylet : un seul pointeur
    const touchy = e => e.pointerType === 'touch'; z.addEventListener('pointerdown', e => { if (touchy(e)) return; mouse.steer = 1; x0 = e.clientX; }); for (const [b, k] of B) b.addEventListener('pointerdown', e => { if (touchy(e)) return; mouse[k] = this.touch[k] = 1; show(); });
    addEventListener('pointermove', e => { if (touchy(e) || !mouse.steer) return; if (!e.buttons) this.free(); else turn(e.clientX); }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (!touchy(e)) this.free(); });
    root.addEventListener('contextmenu', e => e.preventDefault());
  }
  clear() { this.free(); this.st = this.th = this.br = 0; this.k = {}; }
  // appele une fois par image : lit les peripheriques
  poll() {
    const k = this.k, t = this.touch; let s = 0, a = 0, b = 0; this.analog = false; this.padRear = false;
    if (k.ArrowLeft || k.KeyA || k.KeyQ) s--; if (k.ArrowRight || k.KeyD) s++; if (k.ArrowUp || k.KeyW || k.KeyZ) a = 1; if (k.ArrowDown || k.KeyS || k.Space) b = 1;
    if (t.l) s--; if (t.r) s++; if (t.steer) { s = t.steer; this.analog = true; } a = Math.max(a, t.thr); b = Math.max(b, t.brk);
    try { for (const g of navigator.getGamepads?.() || []) if (g && g.axes.length) { const x = Math.abs(g.axes[0]) > .08 ? g.axes[0] : 0; if (x) { s = Math.sign(x) * Math.abs(x) ** 1.5; this.analog = true; } a = Math.max(a, g.buttons[7]?.value || 0); b = Math.max(b, g.buttons[6]?.value || 0); const pb = (i, n) => { const p = g.buttons[i]?.pressed; if (p && !this.one[n]) this.on?.(n); this.one[n] = p; }; pb(4, 'KeyF'); pb(5, 'KeyE'); pb(3, 'KeyC'); pb(9, 'Escape'); pb(8, 'KeyR'); if (g.buttons[2]?.pressed || g.buttons[11]?.pressed) this.padRear = true; } } catch { }
    this.raw = a; if (this.set.autoThr && !b) a = 1; this.s = clamp(s, -1, 1); this.a = a; this.b = b;
  }
  // applique aux commandes de la voiture, a chaque pas de physique
  apply(c, dt, go, trk, prof) {
    c.gas = this.raw || 0; c.hand = this.s;
    const v = Math.max(0, c.vx), sp = this.analog ? 9 : (this.s === 0 || this.s * this.st < 0 ? 6 : 3.1); this.st += clamp(this.s - this.st, -sp * dt, sp * dt);
    this.th += clamp(this.a - this.th, -9 * dt, 5.5 * dt); this.br += clamp(this.b - this.br, -10 * dt, 6 * dt); let thr = this.th, brk = this.br;
    const cap = CAR.mu * (G + CAR.kl * v * v / CAR.m), as = c.assist, lim = Math.min(.50, Math.atan(CAR.L * cap / Math.max(20, v * v)) + PEAK * (.80 + .35 * (1 - as)));
    const beta = v > 6 ? Math.atan2(c.vy, v) : 0; let st = this.st * lim + beta * (.35 + .55 * as) * (Math.abs(c.slipR) > .5 ? 1 : .3);
    const f0 = Math.atan2(c.vy + CAR.a * c.r, Math.max(v, 3)), mx = PEAK * (1.02 + .5 * (1 - as)) + (v < 10 ? .35 : 0); st = clamp(clamp(st, f0 - mx, f0 + mx), -.52, .52); c.steer += clamp(st - c.steer, -CAR.turn * dt, CAR.turn * dt);
    // marche arriere : frein maintenu a l'arret
    if (go) { if (c.gear > 0 && v < .4 && this.b > .5 && this.a < .5) { this.revT = (this.revT || 0) + dt; if (this.revT > .35) c.gear = -1; } else if (c.gear > 0) this.revT = 0; if (c.gear < 0) { if (this.a > .3 && this.b < .5) { if (c.vx > -.6) { c.gear = 1; } else { brk = 1; thr = 0; } } else { thr = this.br; brk = 0; } } }
    c.thr = thr; c.brk = brk;
  }
}

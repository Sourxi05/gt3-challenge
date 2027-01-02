// Son : V12 de synthese (GT3), V8 enregistre (hypercar), adversaires proches, pneus, vent, bips, musique, feux d'artifice.
import { v12, RPMS } from './v12.js';
import { CAR } from './physics.js';
// hypercar : boucles tirees de vrais enregistrements de V8 (tools/son-hyper.py), 16 bits a 32 kHz, [tours par minute, nombre d'echantillons]
const V8 = [[1700, 31624], [2900, 31779], [4400, 31418], [6100, 31475], [7900, 27220]], V8SR = 32000; let v8 = null, v8w = null;
const loadV8 = () => v8w ||= fetch('data/moteur-hyper.bin').then(r => { if (!r.ok) throw new Error('moteur ' + r.status); return r.arrayBuffer(); }).then(b => {
  const d = new DataView(b); let o = 0; v8 = V8.map(([rpm, n]) => {
    const on = new Float32Array(n), off = new Float32Array(n); for (let i = 0; i < n; i++) on[i] = d.getInt16((o + i) * 2, true) / 32768; o += n;
    // pied leve : meme moteur, papillon ferme, donc sourd et plus grave ; filtre deux fois pour rester en boucle parfaite
    const k = 1 - Math.exp(-2 * Math.PI * (480 + rpm * .07) / V8SR); let a = 0, c = 0, e = 0; for (let q = 0; q < 2; q++) for (let i = 0; i < n; i++) { a += (on[i] - a) * k; c += (a - c) * k; off[i] = c + .06 * on[i]; } for (let i = 0; i < n; i++) e += off[i] * off[i]; e = .30 / Math.sqrt(e / n); for (let i = 0; i < n; i++) off[i] *= e; return { rpm, l: [on, off] };
  });
}).catch(e => { v8w = null; console.warn('moteur', e); });
const TAU = Math.PI / 2;
const COURSE = ['envol', 'maree', 'zenith']; // trois musiques de course jouees a la suite, la premiere change a chaque course
export class Sound {
  constructor() { this.vol = .8; this.want = null; this.data = {}; this.mv = .5; }
  start() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { this.ac = new A(); } catch { return; } const ac = this.ac;
    this.out = ac.createGain(); this.out.gain.value = 0; this.fxg = ac.createGain(); this.fxg.gain.value = this.vol; this.mg = ac.createGain(); this.mg.gain.value = this.mv; const cp = ac.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; this.out.connect(cp); this.fxg.connect(cp); this.mg.connect(cp); cp.connect(ac.destination);
    const n = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nb = n;
    this.engines(); this.sq = this.noise('bandpass', 1150, 5); this.sq2 = this.noise('bandpass', 2100, 9); this.wind = this.noise('lowpass', 700, .4); this.rum = this.noise('lowpass', 160, 1); this.hitN = this.noise('lowpass', 420, .8);
    this.whine = ac.createOscillator(); this.whine.type = 'sawtooth'; const wf = ac.createBiquadFilter(); wf.type = 'bandpass'; wf.Q.value = 2.2; this.whg = ac.createGain(); this.whg.gain.value = 0; this.whf = wf; this.whine.connect(wf); wf.connect(this.whg); this.whg.connect(this.out); this.whine.start(); this.growl = this.noise('bandpass', 180, 1.1);
    ac.resume(); this.playMusic();
  }
  // moteurs de la categorie en cours ; refaits quand on passe de la GT3 a l'hypercar
  engines() {
    const ac = this.ac, hy = this.cls === 'hyper'; if (this.me) for (const e of [this.me, ...this.op]) { e.L.flat().forEach(o => { try { o.s.stop(); } catch { } o.s.disconnect(); o.h.disconnect(); }); e.f.disconnect(); e.g.disconnect(); e.p.disconnect(); }
    if (hy && !v8) loadV8().then(() => { if (v8 && this.cls === 'hyper') this.engines(); });
    this.bank = hy && v8 ? v8.map(v => v.l.map(d => { const b = ac.createBuffer(1, d.length, V8SR); b.getChannelData(0).set(d); return { b, rpm: v.rpm }; })) : RPMS.map(r => [1, 0].map(l => { const v = v12(ac.sampleRate, r, l, hy ? 8 : 12), b = ac.createBuffer(1, v.d.length, ac.sampleRate); b.getChannelData(0).set(v.d); return { b, rpm: v.rpm }; }));
    this.me = this.engine([0, 1, 2, 3, 4], true); this.op = [this.engine([1, 3]), this.engine([1, 3]), this.engine([1, 3])];
  }
  setClass(c) { if (c === this.cls) return; this.cls = c; if (this.ac) this.engines(); }
  // un moteur : une boucle par regime de reference, en charge et pied leve
  engine(ix, full) { const ac = this.ac, f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); f.type = 'lowpass'; f.Q.value = .5; f.connect(g); g.connect(p); p.connect(this.out); g.gain.value = 0; const L = ix.map(k => (full ? [0, 1] : [0]).map(l => { const s = ac.createBufferSource(), h = ac.createGain(), q = this.bank[k][l]; s.buffer = q.b; s.loop = true; h.gain.value = 0; s.connect(h); h.connect(f); s.start(0, Math.random() * q.b.duration); return { s, h, rpm: q.rpm }; })); return { L, f, g, p, rpm: ix.map(k => RPMS[k]) }; }
  noise(t, f, q) { const ac = this.ac, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = this.nb; s.loop = true; b.type = t; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(this.out); s.start(); return { b, g }; }
  set(p, v, t = .04) { p.setTargetAtTime(v, this.ac.currentTime, t); }
  // dec : retenue moteur au freinage (0 a 1), echappement grave et ouvert meme pied leve
  eng(e, rpm, thr, vol, pan, dop = 1, dec = 0) {
    rpm = Math.max(900, rpm); const R = e.rpm; let k = 0; while (k < R.length - 2 && rpm > R[k + 1]) k++; const f = Math.min(1, Math.max(0, Math.log(rpm / R[k]) / Math.log(R[k + 1] / R[k]))), on = Math.sin(Math.min(1, thr * 1.15) * TAU), off = Math.cos(Math.min(1, thr * 1.15) * TAU);
    e.L.forEach((q, j) => { const w = j === k ? Math.cos(f * TAU) : j === k + 1 ? Math.sin(f * TAU) : 0; q.forEach((o, l) => { this.set(o.h.gain, w * (q.length > 1 ? (l ? off * (.62 + .48 * dec) : on) : .35 + .65 * on), .03); if (w) this.set(o.s.playbackRate, rpm / o.rpm * dop, .018); }); });
    this.set(e.f.frequency, Math.min(15000, 1400 + Math.max(thr, dec * .62) * 6500 + rpm * .9), .05); this.set(e.g.gain, vol * (.62 + .38 * Math.max(thr, dec * .95)) * (.72 + rpm / CAR.rpmMax * .42), .04); if (e.p.pan) this.set(e.p.pan, pan, .05);
  }
  update(c, cars, on) {
    if (!this.ac) return; this.set(this.out.gain, on ? this.vol : 0, .06); this.fxg.gain.value = this.vol; if (!on) return; const v = Math.abs(c.vx), thr = c.shift > 0 ? .05 : c.thr;
    // freinage : a chaque rapport descendu, coup de gaz qui fait bondir le regime, puis l'echappement crepite jusqu'au rapport suivant
    const now = this.ac.currentTime, dtA = Math.min(.1, now - (this.tA ?? now)), slowG = c.brk > .15 && v > 6 && c.gear > 0; this.tA = now; if (this.g0 > c.gear && c.gear > 0 && v > 8) { this.blip = 1; this.bang = .07; this.nb_ = (this.nb_ || 0) + 1; } this.g0 = c.gear; this.blip = Math.max(0, (this.blip || 0) - dtA * 4.6);
    this.dec = (this.dec || 0) + ((slowG ? Math.min(1, .45 + c.brk * .6) : 0) - (this.dec || 0)) * Math.min(1, dtA * 9); if (this.bang > 0 && (this.bang -= dtA) <= 0) this.brap(3 + Math.random() * 3 | 0, 1);
    // debut du freinage : la soupape de turbo souffle en « tou-tou-tou », puis l'echappement mitraille en cadence avec le regime
    if (slowG && c.brk > .5 && v > 26 && !this.fl) { this.fl = 1; this.flutter(Math.min(1, v / 60)); } if (!slowG && thr > .5) this.fl = 0;
    if (slowG && c.rpm > 3000 && c.brk > .3) { this.rt = (this.rt ?? .12) - dtA; if (this.rt <= 0) { this.rt = (.05 + 260 / c.rpm) * (Math.random() < .22 ? 2.4 : .85 + Math.random() * .4); this.brap(1, .34 + Math.random() * .34); } } else this.rt = .12; const bl = Math.sin(Math.min(1, this.blip) * Math.PI) ** .7 || 0;
    this.eng(this.me, c.rpm * (1 + .24 * bl), Math.max(thr, bl), .62, 0, 1, this.dec); this.set(this.whine.frequency, 120 + v * 21 + c.rpm * .06, .03); this.set(this.whf.frequency, 300 + v * 34, .03); this.set(this.whg.gain, this.dec * Math.min(1, v / 40) * (this.cls === 'hyper' ? .035 : .10), .05); this.set(this.growl.b.frequency, 70 + c.rpm * .028, .04); this.set(this.growl.g.gain, this.dec * Math.min(1, c.rpm / 6500) * .26, .05); if (this.lt > .7 && thr < .15 && c.rpm > 5200 && c.shift <= 0) this.pops(2 + Math.random() * 4 | 0); this.lt = this.lt === undefined ? thr : this.lt + (thr - this.lt) * .35;
    const near = cars.filter(o => o !== c).map(o => [Math.hypot(o.x - c.x, o.z - c.z), o]).sort((a, b) => a[0] - b[0]).slice(0, 3); const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw);
    this.op.forEach((e, i) => { const q = near[i]; if (!q || q[0] > 110) { this.set(e.g.gain, 0); return; } const [d, o] = q, dx = o.x - c.x, dz = o.z - c.z, rx = -sy * dx + cy * dz, rel = ((Math.cos(o.yaw) * o.vx - cy * c.vx) * dx + (Math.sin(o.yaw) * o.vx - sy * c.vx) * dz) / Math.max(1, d); this.eng(e, o.rpm * (.96 + (o.id % 7) * .013), o.thr, .40 / (1 + (d / 9) ** 1.5), Math.max(-1, Math.min(1, rx / 9)), 340 / (340 + rel), o.brk > .15 ? .8 : 0); });
    const sl = Math.max(0, Math.min(1, (c.slip - .85) * 1.4)) * Math.min(1, v / 14) * (c.surf <= 2 ? 1 : 0); this.set(this.sq.g.gain, sl * .20); this.set(this.sq2.g.gain, sl * .07); this.set(this.sq.b.frequency, 950 + v * 6); this.set(this.wind.g.gain, Math.min(.20, v * v / 28000) * (1 - .55 * (c.draft || 0))); this.set(this.wind.b.frequency, 350 + v * 11);
    this.set(this.rum.g.gain, c.surf === 1 || c.surfMin === 1 ? Math.min(.8, v / 45) : c.surf >= 3 ? Math.min(1, v / 25) : 0, .03); if (c.hit > 1.2 || c.wallHit > 1.5) { this.hitN.g.gain.setTargetAtTime(Math.min(1.2, (c.hit + c.wallHit) * .09), this.ac.currentTime, .005); this.hitN.g.gain.setTargetAtTime(0, this.ac.currentTime + .05, .09); }
  }
  // bouffee de bruit filtre, base des petarades, des feux d'artifice et de la foule
  burst(t, type, f, q, v, a, d, to = this.fxg) { const ac = this.ac, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), n = ac.currentTime + t; s.buffer = this.nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + a); g.gain.exponentialRampToValueAtTime(.0008, n + a + d); s.connect(b); b.connect(g); g.connect(to); s.start(n, Math.random()); s.stop(n + a + d + .02); }
  pops(n, k = 1) { let t = .04; for (let i = 0; i < n; i++) { this.burst(t, 'bandpass', 260 + Math.random() * 420, .9, (.5 + Math.random() * .4) * k, .002, .05, this.out); t += .05 + Math.random() * .11; } }
  // petarade ronde : un « pan » grave qui descend, plus le claquement de l'echappement
  brap(n, k) { const ac = this.ac; let t = .005; for (let i = 0; i < n; i++) { const at = ac.currentTime + t, o = ac.createOscillator(), g = ac.createGain(), f = 150 + Math.random() * 90, v = (.52 + Math.random() * .26) * k; o.type = 'triangle'; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * .36, at + .085); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .003); g.gain.exponentialRampToValueAtTime(.001, at + .11); o.connect(g); g.connect(this.out); o.start(at); o.stop(at + .12); this.burst(t, 'bandpass', 480 + Math.random() * 700, .8, v * .85, .002, .045, this.out); t += n > 1 ? .062 + i * .012 + Math.random() * .012 : 0; } }
  flutter(k) { let t = .03; for (let i = 0; i < 9; i++) { this.burst(t, 'bandpass', 2300 - i * 130, 2.6, .34 * k * (1 - i * .085), .006, .038, this.out); t += .046 + i * .0055; } }
  gun() { if (!this.ac) return; const ac = this.ac, n = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), m = ac.createOscillator(), h = ac.createGain(), d = .22 + Math.random() * .22; o.type = 'sawtooth'; o.frequency.setValueAtTime(260, n); o.frequency.linearRampToValueAtTime(720, n + .09); o.frequency.linearRampToValueAtTime(430, n + d); m.type = 'square'; m.frequency.value = 34; h.gain.value = .05; m.connect(h); h.connect(g.gain); g.gain.setValueAtTime(.06, n); g.gain.setValueAtTime(.06, n + d - .03); g.gain.linearRampToValueAtTime(0, n + d); o.connect(g); g.connect(this.fxg); o.start(n); m.start(n); o.stop(n + d); m.stop(n + d); this.burst(0, 'bandpass', 2600, 1.2, .16, .01, d); }
  crash(v) { if (!this.ac) return; const k = Math.min(1, v / 12); this.burst(0, 'lowpass', 300, .8, .4 + .7 * k, .003, .20 + k * .2); this.burst(.01, 'bandpass', 1500, .9, .16 + .4 * k, .002, .12 + k * .2); for (let i = 0; i < 2 + k * 5; i++) this.burst(.06 + Math.random() * (.2 + k * .5), 'bandpass', 2400 + Math.random() * 3200, 6, .05 + .14 * k * Math.random(), .001, .05); }
  bang_() { if (!this.ac) return; this.burst(0, 'lowpass', 900, .6, 1, .001, .10); this.burst(.02, 'highpass', 2400, .5, .22, .01, .7); }
  thud() { if (!this.ac) return; this.burst(0, 'lowpass', 170, .8, .8, .004, .16); }
  boom(d = 0) { if (!this.ac) return; const v = .9 / (1 + d / 90); this.burst(d / 340, 'lowpass', 190, .7, v, .004, .9); this.burst(d / 340 + .25, 'highpass', 3200, .5, v * .10, .12, 1.1); }
  whistle() { if (!this.ac) return; const ac = this.ac, o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime; o.frequency.setValueAtTime(700, n); o.frequency.exponentialRampToValueAtTime(1900, n + .8); g.gain.setValueAtTime(.012, n); g.gain.linearRampToValueAtTime(0, n + .85); o.connect(g); g.connect(this.fxg); o.start(); o.stop(n + .9); }
  crowd(t = 6) { if (!this.ac) return; this.burst(0, 'bandpass', 950, .5, .30, .9, t); this.burst(0, 'bandpass', 1900, .8, .12, 1.4, t); }
  beep(f, t = .14, v = .22) { if (!this.ac) return; const o = this.ac.createOscillator(), g = this.ac.createGain(), n = this.ac.currentTime; o.frequency.value = f; o.type = 'triangle'; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + t); o.connect(g); g.connect(this.fxg); o.start(); o.stop(n + t); }
  // musique : sections mp3 enchainees sans coupure, deux decodees a la fois au plus
  music(k, v) { this.mv = v; if (this.mg) this.set(this.mg.gain, k ? v : 0, .5); if (k === this.want) return; this.want = k; this.playMusic(); }
  async playMusic() {
    const k = this.want, ac = this.ac, tok = this.mt = (this.mt || 0) + 1; if (!ac) return; const old = this.cur; this.cur = null; if (old) { old.g.gain.setTargetAtTime(0, ac.currentTime, .5); old.src.forEach(s => { try { s.stop(ac.currentTime + 2.5); } catch { } }); } if (!k) return;
    const list = k === 'course' ? COURSE : [k], g = ac.createGain(); g.connect(this.mg); const cur = this.cur = { g, src: [] }, get = q => this.data[q] ||= fetch(`data/musique-${q}.json`).then(r => { if (!r.ok) throw new Error('musique ' + r.status); return r.json(); }); let at = 0, bad = 0, m = 0;
    if (list.length > 1) { let p = -1; try { p = +(localStorage.getItem('gt3.piste') ?? -1); } catch { } m = p < 0 ? Math.random() * list.length | 0 : (p + 1) % list.length; }
    while (tok === this.mt && bad < list.length) try {
      const q = list[m % list.length], j = await get(q); if (tok !== this.mt) return; if (list.length > 1) try { localStorage.setItem('gt3.piste', m % list.length); } catch { }
      for (const p of j.parts) {
        const s = atob(p), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); const b = await new Promise((r, x) => ac.decodeAudioData(u.buffer, r, x)); if (tok !== this.mt) return;
        const F = .03; if (at < ac.currentTime + .05) at = ac.currentTime + .08; const n = ac.createBufferSource(), h = ac.createGain(); n.buffer = b; h.gain.setValueAtTime(0, at); h.gain.linearRampToValueAtTime(1, at + F); h.gain.setValueAtTime(1, at + j.t); h.gain.linearRampToValueAtTime(0, at + j.t + F); n.connect(h); h.connect(g); n.start(at, j.pad); n.stop(at + j.t + F + .02); cur.src = cur.src.slice(-1); cur.src.push(n); at += j.t; this.now = q;
        while (tok === this.mt && ac.currentTime < at - 8) await new Promise(r => setTimeout(r, 700));
      }
      bad = 0; m++; if (list.length > 1) delete this.data[q];
    } catch (e) { console.warn('musique', e); delete this.data[list[m % list.length]]; bad++; m++; }
  }
}

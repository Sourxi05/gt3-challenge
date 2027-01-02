// Fin de course sur le podium : ralenti du passage de la ligne, feux d'artifice, confettis.
import * as T from '../vendor/three.module.js';
const KEYS = ['x', 'z', 'yaw', 'vx', 'vy', 'r', 'steer', 'i', 'f', 's', 'd', 'ax', 'ay', 'brk', 'thr', 'rpm', 'gear', 'surf', 'surfMin', 'slip', 'slipR'];
export class Recorder { // garde les dernieres secondes de toutes les voitures
  constructor(cars, len = 9) { this.cars = cars; this.R = []; this.len = len; this.t = -1; }
  tick(time) { if (time - this.t < 1 / 30) return; this.t = time; this.R.push({ t: time, c: this.cars.map(c => [...KEYS.map(k => c[k] || 0), c.fly ? [c.fly.h, ...c.fly.q] : 0]) }); while (this.R.length > this.len * 30) this.R.shift(); }
  apply(time) { const R = this.R; let k = 0; while (k < R.length - 2 && R[k + 1].t < time) k++; const a = R[k], b = R[Math.min(k + 1, R.length - 1)], f = Math.min(1, Math.max(0, (time - a.t) / Math.max(.001, b.t - a.t))); this.cars.forEach((c, j) => { const p = a.c[j], q = b.c[j]; KEYS.forEach((n, i) => { let v = p[i] + (q[i] - p[i]) * f; if (n === 'yaw') { const d = q[i] - p[i]; v = p[i] + Math.atan2(Math.sin(d), Math.cos(d)) * f; } if (n === 'i' || n === 'f' || n === 's' || n === 'd' || n === 'gear' || n === 'surf' || n === 'surfMin') v = p[i]; c[n] = v; }); const F = p[KEYS.length]; c.tilt = null; c.fly = F ? { h: F[0], q: F.slice(1), vy: 0, wx: 0, wz: 0 } : null; }); }
}
const COL = [[1, .34, .12], [.25, .55, 1], [1, .82, .30], [.35, 1, .45], [1, .25, .55], [.75, .45, 1], [1, .95, .85]];
export class Podium {
  constructor(world, snd, rec, tc, day) {
    this.w = world; this.snd = snd; this.rec = rec; this.tc = tc; this.t = 0; this.next = .3; this.k = 0; this.day = day; const N = this.N = 6500, P = this.P = new Float32Array(N * 3).fill(-9999), C = this.C = new Float32Array(N * 4); this.V = new Float32Array(N * 3); this.L = new Float32Array(N * 3); const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('aC', new T.BufferAttribute(C, 4));
    this.m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { h: { value: 800 } }, vertexShader: 'attribute vec4 aC; varying vec4 v; uniform float h; void main(){ v=aC; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=clamp(h*2.3/max(1.,-p.z),2.5,34.); }', fragmentShader: 'varying vec4 v; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(v.rgb*v.a*(pow(max(0.,1.-d),2.)+(1.-smoothstep(.1,.45,d))*2.2),1.); }' }); this.o = new T.Points(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 6; world.scene.add(this.o);
    const cn = 420, q = new T.PlaneGeometry(.13, .08); this.cf = new T.InstancedMesh(q, new T.MeshBasicMaterial({ side: T.DoubleSide, fog: false }), cn); this.cf.frustumCulled = false; const c = new T.Color(); this.cd = Array.from({ length: cn }, (_, i) => { c.setRGB(...COL[i % COL.length]).multiplyScalar(world.nt > .5 ? .45 : .9); this.cf.setColorAt(i, c); return { t: Math.random() * 6, a: Math.random() * 6, u: Math.random() * 2 - 1, v: Math.random(), w: 1 + Math.random() * 2 }; }); world.scene.add(this.cf); this.M = new T.Matrix4(); this.Q = new T.Quaternion(); this.E = new T.Euler(); this.p = new T.Vector3(); this.s = new T.Vector3(1, 1, 1);
    snd.crowd(9);
  }
  emit(x, y, z, vx, vy, vz, c, b, life) { const k = this.k = (this.k + 1) % this.N; this.P.set([x, y, z], k * 3); this.V.set([vx, vy, vz], k * 3); this.C.set([c[0] * b, c[1] * b, c[2] * b, 1], k * 4); this.L.set([0, life, 0], k * 3); }
  shell() {
    const t = this.w.trk, s = this.t < 4.2 ? t.length - 70 - Math.random() * 190 : 90 + Math.random() * 220, sd = Math.random() < .5 ? -1 : 1, p = t.pos(s, sd * (24 + Math.random() * 52)), y0 = this.w.ground(p.x, p.z), y = y0 + 48 + Math.random() * 46, c = COL[Math.random() * COL.length | 0], c2 = COL[Math.random() * COL.length | 0], n = 240, ty = Math.random(), sp = 22 + Math.random() * 17;
    for (let i = 0; i < 26; i++) this.emit(p.x + (Math.random() - .5), y0 + (y - y0) * i / 26, p.z + (Math.random() - .5), 0, 3, 0, [1, .7, .35], .7 * i / 26, .5 + i / 60);
    for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), v = sp * (ty < .3 ? 1 : ty < .6 ? (i % 2 ? 1 : .55) : .4 + Math.random() * .6); this.emit(p.x, y, p.z, Math.cos(a) * r * v, u * v, Math.sin(a) * r * v, i % 2 && ty > .3 ? c2 : c, this.day ? 6 : 4.2, 1.5 + Math.random() * 1.1); }
    this.snd.boom(100 + Math.random() * 60); if (Math.random() < .4) this.snd.whistle();
  }
  // renvoie faux quand la sequence est finie
  update(dt, cam, H) {
    this.t += dt; const t = this.w.trk, D = 9.4, A = this.t < 5; const rt = this.t < 2 ? -1.5 + this.t * .6 : A ? -.3 + (this.t - 2) * .25 : .45 + (this.t - 5) * .44; this.rec.apply(this.tc + rt);
    this.next -= dt; if (this.next <= 0) { this.shell(); if (Math.random() < .45) this.shell(); this.next = .30 + Math.random() * .42; } this.m.uniforms.h.value = H;
    const P = this.P, V = this.V, C = this.C, L = this.L, e = Math.exp(-dt * 1.25); for (let i = 0; i < this.N; i++) { const l = L[i * 3 + 1]; if (!l) continue; const a = (L[i * 3] += dt) / l; if (a >= 1) { L[i * 3 + 1] = 0; P[i * 3 + 1] = -9999; continue; } V[i * 3] *= e; V[i * 3 + 1] = V[i * 3 + 1] * e - 5.2 * dt; V[i * 3 + 2] *= e; P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt; C[i * 4 + 3] = (1 - a) ** 1.4 * (a > .55 ? .55 + Math.random() * .8 : 1); } this.g.attributes.position.needsUpdate = this.g.attributes.aC.needsUpdate = true;
    const b = t.pos(4, 0), h0 = t.h[Math.round(4 / t.ds)], cs = Math.cos(b.yaw), sn = Math.sin(b.yaw); this.cd.forEach((c, i) => { c.t += dt; const y = 9 - (c.t * c.w * 1.1) % 9, l = c.v * 34 - 8, d = c.u * 9 + Math.sin(c.t * 1.7 + c.a) * .5; this.p.set(b.x + cs * l - sn * d, h0 + y, b.z + sn * l + cs * d); this.E.set(c.t * 3 * c.w, c.a + c.t * 2, 0); this.Q.setFromEuler(this.E); this.M.compose(this.p, this.Q, this.s); this.cf.setMatrixAt(i, this.M); }); this.cf.instanceMatrix.needsUpdate = true;
    const c = this.rec.cars[0], cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), y = c.visY ?? t.road(c.i, c.d); cam.up.set(0, 1, 0);
    if (A) { const q = t.pos(25, t.wr[0] - .7); cam.position.set(q.x, t.h[Math.round(25 / t.ds)] + .62, q.z); const d = Math.hypot(c.x - q.x, c.z - q.z); cam.fov = Math.max(26, Math.min(62, 24 + 900 / Math.max(12, d))); cam.lookAt(c.x, y + .5 + Math.min(4.5, d * .06), c.z); }
    else { const u = this.t - 5, a = c.yaw + Math.PI + .46 - u * .12, r = 6.4 + u * .5; cam.position.set(c.x + Math.cos(a) * r, y + 1.0 + u * .10, c.z + Math.sin(a) * r); cam.fov = 58; cam.lookAt(c.x + cy * 6, y + 3.6, c.z + sy * 6); }
    cam.updateProjectionMatrix(); return this.t < D;
  }
  dispose() { this.w.scene.remove(this.o, this.cf); this.g.dispose(); this.m.dispose(); this.cf.geometry.dispose(); this.cf.material.dispose(); this.cf.dispose(); }
}

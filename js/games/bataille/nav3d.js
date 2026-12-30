// nav3d.js — Affichage en trois dimensions des batailles navales : mer, îles, navires, équipages, projectiles, caméra.
// Lit l'état de navsim.js sans jamais le modifier. Même interface que l'ancien dessin : createNavRenderer(canvas), shipCard(type, civ).

import { SHIPS, CIVS, TROOPS, WEAPONS, CELL, D_LAND, simDef, szOf } from './navdata.js';
import { T, U, TAU, clamp, lerp, smooth, rng, angDiff, clock, makeNoise, createGfx, clearScene, Crowd, Puffs, Inst, Sky, makeWater, waveY, paintMat, aimM, Geo, M, TEAM } from './g3d.js';
import { shipObject, shipModel, trimSails, troopKit, crewKit, cultureOf } from './props3d.js';
import { prop, scatter, terrainMesh, FLORA, HOMES, SOIL } from './props3d.js';

export const PS = 2.15;           // taille d'un homme à l'écran (volontairement grande : on doit voir les soldats)
const RANGED = t => TROOPS[t] && TROOPS[t].r && TROOPS[t].r.rg >= 60;

// ---------- Relief et profondeurs tirés de la carte de la simulation ----------
function fields(map) {
  const { gw, gh, depth } = map, n = gw * gh, inl = new Float32Array(n), out = new Float32Array(n);
  const pass = (D, isZero) => { for (let i = 0; i < n; i++) D[i] = isZero(i) ? 0 : 99; const rel = (i, j, w) => { if (D[j] + w < D[i]) D[i] = D[j] + w; };
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x; if (x) rel(i, i - 1, 1); if (y) { rel(i, i - gw, 1); if (x) rel(i, i - gw - 1, 1.41); if (x < gw - 1) rel(i, i - gw + 1, 1.41); } }
    for (let y = gh - 1; y >= 0; y--) for (let x = gw - 1; x >= 0; x--) { const i = y * gw + x; if (x < gw - 1) rel(i, i + 1, 1); if (y < gh - 1) { rel(i, i + gw, 1); if (x < gw - 1) rel(i, i + gw + 1, 1.41); if (x) rel(i, i + gw - 1, 1.41); } } };
  pass(inl, i => depth[i] !== D_LAND); pass(out, i => depth[i] === D_LAND);
  const H = new Float32Array(n), W = new Float32Array(n); for (let i = 0; i < n; i++) { H[i] = depth[i] === D_LAND ? Math.min(inl[i], 14) - 0.4 : -Math.min(out[i], 4); W[i] = depth[i] === D_LAND ? 0 : Math.min(depth[i] === 1 ? 0.24 : depth[i] === 2 ? 0.46 : 1, 0.1 + out[i] * 0.16); }
  const blur = A => { const o = A.slice(); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let s = 0, k = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = clamp(x + dx, 0, gw - 1), yy = clamp(y + dy, 0, gh - 1), w = dx || dy ? 1 : 2; s += o[yy * gw + xx] * w; k += w; } A[y * gw + x] = s / k; } };
  blur(H); blur(W); blur(W);
  const at = (A, x, y) => { const fx = clamp(x / CELL - 0.5, 0, gw - 1.001), fy = clamp(y / CELL - 0.5, 0, gh - 1.001), xi = fx | 0, yi = fy | 0, a = fx - xi, b = fy - yi, i = yi * gw + xi; return lerp(lerp(A[i], A[i + 1], a), lerp(A[i + gw], A[i + gw + 1], a), b); };
  return { H, W, at };
}
export function seaScene(scene, map, sky, cam) {
  const F = fields(map), N = makeNoise(map.seed + 5), sea = map.sea || 'egee', S = SOIL[sea] || SOIL.egee, cliff = map.cliffs ? 1 : 0, R = rng(map.seed * 31 + 7), G = new T.Group();
  const steep = map.kind === 'fjord' ? 9 : cliff ? 6 : sea === 'egee' ? 5 : sea === 'nil' ? 1.6 : 3.2;
  const h = (x, z) => { const v = F.at(F.H, x, z); if (v < 0) return v * 2.2; const n = N(x / 60, z / 60, 3), e = Math.max(0, v - 0.5); return Math.min(1.1, v * 2.2) + e * steep * (0.35 + 1.1 * n) + (cliff ? smooth((v - 0.6) / 0.7) * 12 : 0) + Math.max(0, n - 0.55) * e * 7; };
  const cSand = new T.Color(S[0]), c1 = new T.Color(S[1]), c2 = new T.Color(S[2]), cr = new T.Color(S[3]), tmp = new T.Color();
  const col = (x, z, y, sl) => { if (y < 1.0) return cSand; const n = N(x / 26, z / 26, 2); tmp.copy(c1).lerp(c2, smooth((n - 0.35) / 0.3)); if (y < 2.2) tmp.lerp(cSand, 1 - (y - 1) / 1.2); tmp.lerp(cr, smooth((sl - 0.22) / 0.16)); if (map.kind === 'fjord' && y > 46) tmp.lerp(new T.Color('#f4f8fb'), smooth((y - 46) / 10)); return tmp; };
  let edge = false; for (let i = 0; i < map.gw; i++) if (map.depth[i] === D_LAND || map.depth[(map.gh - 1) * map.gw + i] === D_LAND) edge = true; for (let j = 0; j < map.gh; j++) if (map.depth[j * map.gw] === D_LAND || map.depth[j * map.gw + map.gw - 1] === D_LAND) edge = true;
  const pad = 1000, x0 = -40, x1 = map.w + 40, z0 = -40, z1 = map.h + 40, step = 6;
  const inks = []; let any = false; for (let i = 0; i < map.depth.length && !any; i++) any = map.depth[i] === D_LAND;
  if (any) { const m = terrainMesh(x0, z0, x1, z1, Math.round((x1 - x0) / step), Math.round((z1 - z0) / step), h, col, paintMat(), -1.6); G.add(m);
    if (edge) for (const [a, b, c, d] of [[-pad, -pad, map.w + pad, z0], [-pad, z1, map.w + pad, map.h + pad], [-pad, z0, x0, z1], [x1, z0, map.w + pad, z1]]) G.add(terrainMesh(a, b, c, d, Math.round((c - a) / 20), Math.max(2, Math.round((d - b) / 20)), h, col, paintMat(), -1.6));
    const trees = {}, put = (k, x, z, s) => { (trees[k] = trees[k] || []).push([x, h(x, z) - 0.2, z, R() * TAU, s]); }, fl = FLORA[sea] || FLORA.egee; let n = 0;
    for (let i = 0; i < 12000 && n < (edge ? 700 : 460); i++) { const o = edge && i % 3 === 0 ? 300 : 30, x = lerp(-o, map.w + o, R()), z = lerp(-o, map.h + o, R()), y = h(x, z); if (y < 2.4 || (map.kind === 'fjord' && y > 44)) continue; const k = N(x / 45 + 9, z / 45, 2); if (R() > smooth((k - 0.4) / 0.2) * 0.9 + 0.06) continue; put(fl[(R() * fl.length) | 0], x, z, 1.25 + R() * 0.7); n++; }
    const hm = HOMES[sea] || HOMES.egee; let vill = 0; for (let i = 0; i < 2500 && vill < 7; i++) { const x = lerp(20, map.w - 20, R()), z = lerp(10, map.h - 10, R()), v = F.at(F.H, x, z); if (v < 1 || v > 3) continue; if (cliff || map.kind === 'fjord') { if (R() < 0.5) continue; } vill++; for (let k = 0; k < 6; k++) { const xx = x + (R() - 0.5) * 34, zz = z + (R() - 0.5) * 26, y = h(xx, zz); if (y > 1.4 && y < 16) put(hm[0], xx, zz, 1.25); } if (vill % 3 === 1 && sea !== 'caraibes') { const y = h(x, z - 8); if (y > 2 && y < 18) put(hm[1], x, z - 8, sea === 'nord' ? 1.4 : 0.75); } }
    for (let i = 0; i < 40; i++) { const x = R() * map.w, z = R() * map.h, v = F.at(F.H, x, z); if (v > -0.7 && v < 0.2) put('ecueil', x, z, 0.8 + R() * 0.6); }
    for (const k in trees) { const C = {}; for (const l of trees[k]) { const q = ((l[0] / 340) | 0) + ',' + ((l[2] / 340) | 0); (C[q] = C[q] || []).push(l); } for (const q in C) { const o = scatter(prop(k), C[q]); G.add(o); for (const c of o.children) if (c.isInk) inks.push(c); } }
  }
  if (map.reed) { const l = []; for (let i = 0; i < map.reed.length; i++) if (map.reed[i]) for (let k = 0; k < 2; k++) if (R() < 0.6) l.push([(i % map.gw + R()) * CELL, -0.2, (((i / map.gw) | 0) + R()) * CELL, R() * 6, 0.9 + R() * 0.7]); if (l.length) G.add(scatter(prop('roseau'), l.slice(0, 900), { noInk: true, cast: false })); }
  // texture des profondeurs pour l'eau
  const tw = 256, th = Math.max(32, Math.round(256 * map.h / map.w)), d = new Uint8Array(tw * th * 4); for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) { const v = clamp(F.at(F.W, (i + 0.5) / tw * map.w, (j + 0.5) / th * map.h), 0, 1) * 255; d.set([v, v, v, 255], (j * tw + i) * 4); }
  const dt = new T.DataTexture(d, tw, th); dt.magFilter = dt.minFilter = T.LinearFilter; dt.needsUpdate = true;
  const storm = map._storm, water = makeWater({ w: map.w, h: map.h, sea, depth: dt, amp: storm ? 2.6 : map.kind === 'nil' || map.kind === 'riviere' || map.kind === 'fleuve' ? 0.55 : 1, sky: sky.S.hor, pad: 1300, seg: 120 }); G.add(water);
  scene.add(G); return { G, h, F, water, tex: dt, inks };
}

export const foamMat = (() => { let m; return () => m || (m = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -10, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), uT: U.uT },
  vertexShader: `varying vec2 vU; varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){ vU=uv*2.-1.; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
  fragmentShader: `uniform float uT; varying vec2 vU; varying vec3 vW;\n#include <common>\n#include <fog_pars_fragment>\nfloat h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  void main(){ float r=length(vU); float n=vn(vW.xz*.55+uT*.7)*.6+vn(vW.xz*1.4-uT*.5)*.4; float a=smoothstep(.96,.84,r+n*.34-.05)*smoothstep(.45,.6,r+n*.1); if(a<.03) discard; gl_FragColor=vec4(vec3(.96,.99,1.),a*.9);\n#include <colorspace_fragment>\n#include <fog_fragment>\n}` })); })();
const flat = (r0, r1, n = 40) => { const g = new T.RingGeometry(r0, r1, n); g.rotateX(-Math.PI / 2); g.keep = 1; return g; };
const ringMat = (c, o = 0.9) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -20, fog: false });

// Formes des projectiles
const arrowGeo = () => { const g = new Geo(); g.bar([-1.6, 0, 0], [1.3, 0, 0], 0.09, '#f0dcae', { n: 4 }); g.cone(1.6, 0, 0, 0.17, 0.6, '#e8eef4', { rz: -Math.PI / 2, n: 4 }); g.box(-1.45, 0, 0, 0.6, 0.42, 0.04, '#ffffff'); g.box(-1.45, 0, 0, 0.6, 0.04, 0.42, '#ffffff'); return g.build(); };
const ballGeo = () => { const g = new Geo(); g.ball(0, 0, 0, 1, '#22242c', { n: 8 }); return g.build(); };

// ================================================================================================================
// L'AFFICHEUR
// ================================================================================================================
export function createNavRenderer(canvas) {
  const gfx = createGfx(canvas); if (!gfx) return stub(canvas);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, 2, 4200), sky = new Sky(scene, 'jour');
  const ov = document.createElement('canvas'); ov.className = 'nv-ov'; ov.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none'; canvas.parentNode.insertBefore(ov, canvas.nextSibling); const g = ov.getContext('2d');
  let W = 1, H = 1, odpr = 1, map = null, world = null, bB = null, vis = new Map(), seen = new WeakSet(), men = new Map(), corpses = [], lastT = 0, lastDraw = 0, fortV = [];
  const crowd = new Crowd(scene), puffs = new Puffs(scene, 1800), arrows = new Inst(scene, arrowGeo(), paintMat({ inst: true }), 200, 1.0), balls = new Inst(scene, ballGeo(), paintMat({ inst: true }), 60, 1.0);
  const oarG = (() => { const q = new Geo(); q.bar([-0.12, 0, 0], [0.8, 0, 0], 0.028, '#c8965a', { n: 4 }); q.box(0.9, 0, 0, 0.24, 0.02, 0.085, '#f0d6a0'); return q.build(); })(); const oars = new Inst(scene, oarG, paintMat({ inst: true }), 400); oars.mesh.castShadow = false;
  const foam = new Inst(scene, new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), foamMat(), 64); foam.mesh.renderOrder = 1;
  const rg = flat(0.95, 1, 48), tr = [new Inst(scene, rg, ringMat(TEAM[0], 0.85), 32), new Inst(scene, rg, ringMat(TEAM[1], 0.85), 32)], selR = new T.Mesh(flat(0.9, 1, 56), ringMat('#ffe04a', 1)), rangeR = new T.Mesh(flat(0.992, 1, 96), ringMat('#fff2b0', 0.7)), tgtR = new T.Mesh(flat(0.86, 1, 40), ringMat('#ff5a3a', 1)); for (const t of tr) t.mesh.renderOrder = 2; for (const m of [selR, rangeR, tgtR]) { m.renderOrder = 3; m.visible = false; scene.add(m); }
  // sillages : rubans d'écume derrière les navires
  const WN = 9000, wg = new T.BufferGeometry(), wp = new T.BufferAttribute(new Float32Array(WN * 3), 3), wc = new T.BufferAttribute(new Float32Array(WN), 1); wp.setUsage(T.DynamicDrawUsage); wc.setUsage(T.DynamicDrawUsage); wg.setAttribute('position', wp); wg.setAttribute('al', wc); wg.boundingSphere = new T.Sphere(new T.Vector3(), 1e9);
  const wake = new T.Mesh(wg, new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), uT: U.uT }, vertexShader: 'attribute float al; varying float vA; varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){ vA=al; vW=position; vec4 mvPosition=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}', fragmentShader: foamMat().fragmentShader.replace(/varying vec2 vU;/, 'varying float vA;').replace(/void main\(\)\{[\s\S]*?if\(a<\.03\)/, 'void main(){ float n=vn(vW.xz*.5)*.6+vn(vW.xz*1.3)*.4; float a=smoothstep(1.-vA,1.05-vA*.6,n+.32)*min(1.,vA*2.); if(a<.03)') })); wake.frustumCulled = false; wake.renderOrder = 1; scene.add(wake);
  // pluie, grêle
  const rainG = new T.BufferGeometry(), RN = 500, rp = new Float32Array(RN * 6), rk = new Float32Array(RN * 2); { const R = rng(5); for (let i = 0; i < RN; i++) { const x = R() * 300 - 150, y = R() * 160, z = R() * 300 - 150; rp.set([x, y, z, x, y, z], i * 6); rk[i * 2 + 1] = 1; } } rainG.setAttribute('position', new T.BufferAttribute(rp, 3)); rainG.setAttribute('k', new T.BufferAttribute(rk, 1)); rainG.boundingSphere = new T.Sphere(new T.Vector3(), 1e9);
  const rain = new T.LineSegments(rainG, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.uT, c: { value: new T.Vector3() }, w: { value: new T.Vector2(0.3, 0.1) }, col: { value: new T.Color('#dfeaf2') }, len: { value: 5 } }, vertexShader: 'uniform float uT,len; uniform vec3 c; uniform vec2 w; attribute float k; void main(){ vec3 p=position; p.y=mod(p.y-uT*150.,160.); p.xz=mod(p.xz+w*uT*60.-c.xz+150.,300.)-150.+c.xz; p+=vec3(w.x,-1.,w.y)*k*len; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }', fragmentShader: 'uniform vec3 col; void main(){ gl_FragColor=vec4(col,.45); }' })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const zoneM = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#4a90ff', transparent: true, opacity: 0.16, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -14, fog: false })), zoneL = new T.Mesh(new T.BoxGeometry(1, 0.6, 1), new T.MeshBasicMaterial({ color: '#cfe2ff', transparent: true, opacity: 0.9, fog: false })); zoneM.visible = zoneL.visible = false; scene.add(zoneM, zoneL);
  let ghostO = null, ghostK = '';

  // ---------- Caméra ----------
  // cam.x, cam.y : point regardé ; cam.z : pixels par mètre à cet endroit ; tilt : inclinaison.
  const cam = { x: 0, y: 0, z: 1, fit: 0.6, max: 9 }, eye = { x: 0, y: 0, z: 1, t: 0.95, a: 0 }; let film = null, follow = null;
  const tilt = z => lerp(1.02, 0.6, smooth((Math.log(z / cam.fit)) / Math.log(9)));
  function place(dt) {
    const k = 1 - Math.exp(-dt * (film ? 1.6 : follow ? 1.3 : 14)); eye.x += (cam.x - eye.x) * k; eye.y += (cam.y - eye.y) * k; eye.z *= Math.pow(cam.z / eye.z, k); const tt = film ? film.t : follow ? Math.min(0.66, tilt(cam.z)) : tilt(cam.z), ta = film ? film.a : 0; eye.t += (tt - eye.t) * k; eye.a += angDiff(eye.a, ta) * k * 0.6; setCam();
  }
  function setCam() { const d = H / (2 * Math.tan(camera.fov * Math.PI / 360)) / eye.z; camera.position.set(eye.x + Math.sin(eye.a) * Math.cos(eye.t) * d, Math.sin(eye.t) * d, eye.y + Math.cos(eye.a) * Math.cos(eye.t) * d); camera.lookAt(eye.x, 2, eye.y); camera.near = Math.max(1, d * 0.05); camera.far = d + 3200; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); sky.fog(d + 260, d + 1900 * (sky.S === null ? 1 : 1)); }
  const lim = () => { if (map) { cam.x = clamp(cam.x, 0, map.w); cam.y = clamp(cam.y, 0, map.h); } cam.z = clamp(cam.z, cam.fit * 0.8, cam.max); };
  const snap = () => { eye.x = cam.x; eye.y = cam.y; eye.z = cam.z; eye.t = tilt(cam.z); eye.a = 0; setCam(); };
  const _ray = new T.Raycaster(), _pl = new T.Plane(new T.Vector3(0, 1, 0), 0), _h = new T.Vector3(), _ndc = new T.Vector2();
  function toWorld(px, py) { _ndc.set(px / W * 2 - 1, 1 - py / H * 2); _ray.setFromCamera(_ndc, camera); const r = _ray.ray.intersectPlane(_pl, _h); return r ? [r.x, r.z] : [cam.x, cam.y]; }
  const _pv = new T.Vector3(); function toScreen(x, y, h = 0) { _pv.set(x, h, y).project(camera); return [(_pv.x + 1) * W / 2, (1 - _pv.y) * H / 2, _pv.z]; }
  function resize() { const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; gfx.resize(w, h); const d = Math.min(2, window.devicePixelRatio || 1); if (w !== W || h !== H || d !== odpr) { W = w; H = h; odpr = d; ov.width = Math.round(w * d); ov.height = Math.round(h * d); camera.aspect = w / h; fit(); lim(); setCam(); } }
  function fit() { if (map) cam.fit = Math.min(W / (map.w * 1.02), H / (map.h * 0.86)); cam.max = Math.max(7, cam.fit * 10); }
  function resetView() { film = null; if (!map) return; cam.x = map.w / 2; cam.y = map.h * 0.52; cam.z = cam.fit; }
  function zoomAt(f, sx, sy) { stopFilm(); const [wx, wy] = toWorld(sx, sy); const z0 = cam.z; cam.z = clamp(cam.z * f, cam.fit * 0.8, cam.max); const k = 1 - z0 / cam.z; cam.x += (wx - cam.x) * k; cam.y += (wy - cam.y) * k; lim(); eye.x = cam.x; eye.y = cam.y; eye.z = cam.z; eye.t = tilt(cam.z); eye.a = 0; setCam(); }
  function pan(dx, dy) { stopFilm(); const [x0, y0] = toWorld(W / 2, H / 2), [x1, y1] = toWorld(W / 2 - dx, H / 2 - dy); cam.x += x1 - x0; cam.y += y1 - y0; lim(); eye.x = cam.x; eye.y = cam.y; setCam(); }
  function focus(x, y, z) { film = null; cam.x = x; cam.y = y; if (z) cam.z = z; lim(); if (!lastDraw) snap(); }
  function stopFilm() { if (follow) { follow = null; api.onFilm && api.onFilm(false); } if (film) { film = null; api.onFilm && api.onFilm(false); eye.a = 0; } }
  // Caméra de cinéma : va voir de près là où l'on se bat, et tourne doucement autour.
  // Suivi : cadre d'aussi près que possible nos navires et les ennemis qu'ils affrontent.
  function setFollow(on) { film = null; follow = on ? { t: 0 } : null; }
  function followStep(B, now) {
    if (now - follow.t < 0.4) return; follow.t = now; const A = B.ships.filter(s => s.state === 'ok' && !s.derelict), M = A.filter(s => s.team === 0), E = A.filter(s => s.team !== 0); if (!M.length) return;
    let bd = 1e9, p = M[0], q = null; for (const s of M) for (const e of E) { const d = Math.hypot(s.x - e.x, s.y - e.y); if (d < bd) { bd = d; p = s; q = e; } }
    const far = bd > 250, cx = q && !far ? (p.x + q.x) / 2 : p.x, cy = q && !far ? (p.y + q.y) / 2 : p.y, R0 = far ? 190 : Math.max(105, bd * 0.62), S = (far ? M : A).filter(s => Math.hypot(s.x - cx, s.y - cy) < R0); if (!S.includes(p)) S.push(p); if (q && !far && !S.includes(q)) S.push(q);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const s of S) { const r = s.d.len * 0.5; x0 = Math.min(x0, s.x - r); x1 = Math.max(x1, s.x + r); y0 = Math.min(y0, s.y - r); y1 = Math.max(y1, s.y + r); }
    const z = clamp(Math.min(W * 0.9 / (x1 - x0 + 24), H * 0.68 / ((y1 - y0) * 0.68 + 30)), cam.fit, far ? 3.4 : 5.5), tx = (x0 + x1) / 2 + (far && q ? Math.sign(q.x - p.x) * W * 0.1 / z : 0), ty = (y0 + y1) / 2 + 8 / z;
    if (Math.hypot(tx - cam.x, ty - cam.y) * cam.z > 26) { cam.x = tx; cam.y = ty; } if (Math.abs(Math.log(z / cam.z)) > 0.1) cam.z = z; lim();
  }
  function setFilm(on) { follow = null; if (on) film = { t: 0.5, a: 0, until: 0, id: 0 }; else { stopFilm(); cam.z = Math.max(cam.z, cam.fit); } }
  function filmStep(B, now) {
    const heat = s => { let v = s.links.some(l => l.kind === 'grip') ? 60 : 0; if (s.troops.some(t => t.team !== s.team)) v += 60; if (s.fire > 15) v += 25; if (B.t - (s._shotT || -9) < 1.5) v += 18; if (s.ramCd > 2.5) v += 90; if (B.t - (s._hitT || -9) < 2) v += 20; if (s.goal && s.goal.sprint) v += 35; if (s.state === 'sinking') v += 40; v += Math.min(30, s.d.cost / 10); if (s.id === film.last) v -= 35; return v; };
    let s = B.ships.find(o => o.id === film.id && (o.state === 'ok' && !o.derelict || o.state === 'sinking'));
    if (!s || now > film.until) { let best = null, bv = -1; for (const o of B.ships) if ((o.state === 'ok' && !o.derelict) || o.state === 'sinking') { const v = heat(o); if (v > bv) { bv = v; best = o; } } if (best) { film.last = film.id; film.id = best.id; film.until = now + 6500; film.s = Math.random() < 0.5 ? 1 : -1; s = best; } }
    if (!s) return; const e = B.ships.find(o => o.id === s.tgt), nearE = e && Math.hypot(e.x - s.x, e.y - s.y) < 130 ? 0.35 : 0; cam.x = lerp(s.x, e ? e.x : s.x, nearE); cam.y = lerp(s.y, e ? e.y : s.y, nearE); cam.z = clamp(Math.min(W, H * 1.5) / (s.d.len * 1.7 + 55), 1.6, 9); film.t = 0.42; film.a += 0.0016 * film.s;
  }

  // ---------- Carte ----------
  function setMap(m) {
    if (world) { scene.remove(world.G); clearScene(world.G); world.tex.dispose(); world = null; } for (const f of fortV) scene.remove(f); fortV = [];
    for (const v of vis.values()) scene.remove(v.o.G); vis.clear(); men.clear(); corpses = []; puffs.clear(); seen = new WeakSet(); bB = null; map = m; if (!m) return; fit(); resetView(); snap(); lastDraw = 0;
  }
  function bind(B) {
    bB = B; const w = B.weather, p = B.params, late = p.sky || (w === 'nuit' ? 'nuit' : w === 'brume' ? 'brume' : w === 'tempete' || w === 'grele' ? 'orage' : ['jour', 'jour', 'aube', 'jour', 'couchant'][(map.seed || 1) % 5]);
    sky.set(late); map._storm = w === 'tempete'; world = seaScene(scene, map, sky); puffs.mat.uniforms.uLit.value.copy(sky.lit); rain.visible = w === 'tempete' || w === 'grele'; rain.material.uniforms.len.value = w === 'grele' ? 1.4 : 6;
    for (const f of B.forts) { const G = new T.Group(), sea = map.sea, k = sea === 'asie' || sea === 'huanghe' ? 'tour_chn' : sea === 'nil' ? 'tour_guet' : sea === 'caraibes' ? 'fort' : 'tour', s = k === 'fort' ? 1 : 1.9, y = Math.max(0.5, world.h(f.x, f.y)); const m = scatter(prop(k), [[0, 0, 0, 0, s]]); G.add(m); G.position.set(f.x, y, f.y); scene.add(G); f._y = y + (k === 'fort' ? 8 : k === 'tour' ? 18 : k === 'tour_guet' ? 13.6 : 17); fortV.push(G); }
    for (const c of B.chains) { const q = new Geo(); for (let y = c.y0; y < c.y1; y += 3.2) q.torus(c.x, 1.2 + Math.sin((y - c.y0) / (c.y1 - c.y0) * Math.PI) * -0.8, y, 1.5, 0.42, '#6a6f78', { rx: 0, ry: Math.round(y / 3.2) % 2 ? 1.57 : 0, rz: 0, m: 5 }); for (const y of [c.y0, c.y1]) q.box(c.x, 3, y, 5, 8, 5, '#9a938a', { m: 6 }); const G = new T.Mesh(q.build(), paintMat()); G.castShadow = true; scene.add(G); G.chain = c; fortV.push(G); }
  }

  // ---------- Hommes : chaque soldat garde sa place, saute d'un pont à l'autre, tombe quand il meurt ----------
  const _w = new T.Vector3(), _l = new T.Vector3();
  function slotsFor(v, s) {
    const S = v.o.S, own = [], foe = []; for (const t of s.troops) (t.team === s.team ? own : foe).push(t);
    const put = (t, x, y, z, yaw, fight) => { let m = men.get(t); if (!m) { m = { t, sid: s.id, x, y, z, yaw: 0, ph: (men.size * 2.399) % TAU, shot: -9, cd: t.cd, jt: -9 }; men.set(t, m); } if (m.sid !== s.id) { const p = m.w || [s.x, 4, s.y]; m.jx = p[0]; m.jy = p[1]; m.jz = p[2]; m.jt = U.uT.value; m.sid = s.id; m.x = x; m.y = y; m.z = z; } m.tx = x; m.ty = y; m.tz = z; m.tyaw = yaw; m.fight = fight; m.seen = lastT; };
    const all = S.slots, nS = Math.max(1, all.length); const pos = (i, off) => { const p = all[i % nS], k = Math.floor(i / nS); return [p.x + off + k * 0.7, p.y, p.z + (k % 2 ? 0.7 : 0) * (k ? 1 : 0)]; };
    if (foe.length && !S.covered) { // mêlée : on se fait face deux par deux
      const n = Math.max(own.length, foe.length); own.forEach((t, i) => { const p = pos(i, 0.95); put(t, p[0], p[1], p[2], Math.PI, i < foe.length ? 1 : 2); }); foe.forEach((t, i) => { const p = pos(i % Math.max(1, Math.min(n, nS)), -0.95); put(t, p[0], p[1], p[2], 0, 1); });
    } else { let hi = 0, lo = 0; const tg = s.shootTgt ? shipById.get(s.shootTgt) : null, face = tg ? angDiff(s.a, Math.atan2(tg.y - s.y, tg.x - s.x)) : 0; for (const t of own) { const r = RANGED(t.t); if (r && hi < S.hi.length) { const p = S.hi[hi++]; put(t, p.x, p.y, p.z, face, 0); } else { const p = pos(lo++, 0); put(t, p[0], p[1], p[2], r || s.wantBoard ? face : 0, 0); } } if (S.covered) foe.forEach((t, i) => { const p = pos(i, 0); put(t, p[0], S.gyF(0.5) + 3, p[2], 0, 1); }); }
  }
  const shipById = new Map();
  function drawMen(B, s, v, near, dt) {
    const mW = v.o.inner.matrixWorld, civ = s.civ; v.men = 0;
    for (const t of s.troops) { const m = men.get(t); if (!m) continue; const dx = m.tx - m.x, dz = m.tz - m.z, dd = Math.hypot(dx, dz), sp = 7 * dt; let mode = 0, walk = false; if (dd > 0.15) { const k = Math.min(1, sp / dd); m.x += dx * k; m.z += dz * k; walk = dd > 0.5; } m.y += (m.ty - m.y) * Math.min(1, dt * 6);
      if (RANGED(t.t) && t.cd > m.cd + 0.4) m.shot = U.uT.value; m.cd = t.cd; const wantYaw = walk ? Math.atan2(dz, dx) : m.tyaw; m.yaw += angDiff(m.yaw, wantYaw) * Math.min(1, dt * 8);
      _w.set(m.x, m.y, m.z).applyMatrix4(mW); let y = _w.y, x = _w.x, z = _w.z; const j = (U.uT.value - m.jt) / 0.85; if (j < 1) { const e = smooth(j); x = lerp(m.jx, x, e); z = lerp(m.jz, z, e); y = lerp(m.jy, y, j) + Math.sin(j * Math.PI) * 5; mode = 7; } else if (walk) mode = 1; else if (m.fight === 1) mode = 3; else if (m.fight === 2) mode = 6; else if (U.uT.value - m.shot < 2.4) mode = 2; else if (s.wantBoard && !RANGED(t.t) && s.goal && nearFoe(s)) mode = 6;
      m.w = [x, y, z]; const kit = troopKit(t.t, t.team === s.origTeam ? civ : B.teams[t.team].civ); crowd.add(kit.key, kit.def, x, y, z, s._ra + m.yaw, PS * v.pk, mode, m.ph, mode === 2 ? m.shot : 0, 1, TEAM[t.team], false); v.men++; }
    // rameurs
    if (near && !v.o.S.covered && s.crew > 0 && s.state === 'ok') { const O = v.o.S.oars, k = crewKit(civ), n = Math.round(O.length * clamp(s.crew / s.crewMax, 0, 1)); for (let i = 0; i < n; i++) { const o = O[(i * 7) % O.length]; if (o.b) continue; _w.set(o.x, o.yi, o.zi).applyMatrix4(mW); crowd.add(k.key, k.def, _w.x, _w.y + 0.1, _w.z, s._ra + Math.PI, PS * v.pk * 0.94, 4, i, 0, v.row ? Math.sin(s._oar) : 0, TEAM[s.team], false); } }
  }
  function sailors(s, v, x) { if (!x || v.o.S.covered || s.state !== 'ok' || s.crew <= 0 || v.o.S.oars.length) return; const S = v.o.S, k = crewKit(s.civ), n = Math.min(26, Math.round(s.crew / Math.max(1, s.crewMax) * Math.max(6, S.guns.length + 5))); for (let i = 0; i < n; i++) { const gn = S.guns.length && i < S.guns.length ? S.guns[(i * 5) % S.guns.length] : null; let lx, lz, yaw; if (gn) { lx = (gn.x == null ? gn[0] : gn.x) + 0.7; const gz = gn.z == null ? gn[2] : gn.z; lz = gz * 0.62; yaw = gz > 0 ? Math.PI / 2 : -Math.PI / 2; } else { lx = (((i * 0.618) % 1) - 0.5) * S.L * 0.66; lz = (i % 2 ? 1 : -1) * S.B * 0.2; yaw = i; } _w.set(lx, S.deckY + 0.1, lz).applyMatrix4(v.o.inner.matrixWorld); crowd.add(k.key, k.def, _w.x, _w.y, _w.z, s._ra + yaw, PS * v.pk * 0.95, 0, i * 1.7, 0, 1, TEAM[s.team], false); } }
  const nearFoe = s => { const e = shipById.get(s.wantBoard); return e && Math.hypot(e.x - s.x, e.y - s.y) < (e.d.len + s.d.len) * 0.6 + 25; };

  // ---------- Effets nés de la simulation ----------
  function effects(B) {
    for (const f of B.fx) { if (seen.has(f)) continue; seen.add(f); if (B.t - f.t0 > 0.6) continue; const w = waveY(f.x, f.y, U.uT.value) * 0.6;
      switch (f.k) {
        case 'splash': puffs.splash(f.x, f.y, (f.r || 4) * 0.7); break;
        case 'hit': puffs.debris(f.x, 4, f.y, 1.6, '#a06a36', 6); puffs.smoke(f.x, 4, f.y, 2, '#c8b8a0', 1, 3); break;
        case 'splinters': puffs.debris(f.x, 2, f.y, 2, '#c8965a', 14); puffs.splash(f.x, f.y, 4); break;
        case 'ram': puffs.debris(f.x, 3, f.y, 2.6, '#8a5a30', 16); puffs.splash(f.x, f.y, 8); puffs.smoke(f.x, 3, f.y, 4, '#e8e0d0', 3, 3); shake = Math.max(shake, 0.8); break;
        case 'boom': puffs.burst(f.x, 4, f.y, clamp((f.r || 10) * 0.45, 4, 13)); puffs.splash(f.x, f.y, 6); shake = Math.max(shake, 0.6); break;
        case 'fireburst': puffs.burst(f.x, 5, f.y, 4); break;
        case 'smoke': { const c = Math.cos(f.a), q = Math.sin(f.a); puffs.add(6, f.x + c * 2, 4.5, f.y + q * 2, c * 6, 0, q * 6, 0.16, 5, 7, '#ffc060'); for (let i = 0; i < 3; i++) puffs.add(0, f.x + c * 2, 4.2, f.y + q * 2, c * (9 + i * 7), 1.4, q * (9 + i * 7), 2.4 + i * 0.4, 2, 8 + i, '#e6e2da'); break; }
        case 'flame': for (let i = 0; i < 22; i++) { const u = i / 22, dx = (f.x1 - f.x) * 1.1, dy = (f.y1 - f.y) * 1.1; puffs.add(1, f.x + dx * u * 0.4, 4 - u, f.y + dy * u * 0.4, dx * u, 0.6, dy * u, 0.8, 2.4 + u * 4, 4 + u * 5, '#fff', 1, u * 0.5); } break;
        case 'paigan': { const v = vis.get(f.sid); if (v) { let b = null, bd = 1e9; for (const a of v.o.arms) if (a.A.pai) { _w.set(0, 0, 0).applyMatrix4(a.matrixWorld); const d = Math.hypot(_w.x - f.x, _w.z - f.y); if (d < bd) { bd = d; b = a; } } if (b) b.hit = U.uT.value; } puffs.debris(f.x, 4, f.y, 2.6, '#8a5a30', 14); puffs.splash(f.x, f.y, 8); shake = Math.max(shake, 0.6); break; }
        case 'sinkfoam': for (let i = 0; i < 9; i++) puffs.add(5, f.x + (Math.random() - 0.5) * f.r, 0.4, f.y + (Math.random() - 0.5) * f.r, 0, 0, 0, 2.6, f.r * 0.3, f.r * 1.4, '#f4fbff', 1, i * 0.5); break;
        case 'abandon': { const v = vis.get(f.sid); if (v) for (let i = 0; i < f.n; i++) corpses.push({ k: 'swim', x: f.x + (Math.random() - 0.5) * v.L * 0.7, z: f.y + (Math.random() < 0.5 ? -1 : 1) * v.o.S.B * 0.9, a: Math.random() * TAU, t0: U.uT.value + i * 0.2, civ: v.civ, team: v.team }); break; }
      } }
  }
  let shake = 0;
  function projectiles(B, a) {
    const t = B.t + (a - 1) * 0.05, m = new T.Matrix4(); for (const p of B.proj) { const u = (t - p.t0) / (p.t1 - p.t0); if (u < 0 || u > 1.02) continue; const x = lerp(p.x0, p.x1, u), z = lerp(p.y0, p.y1, u), D = Math.hypot(p.x1 - p.x0, p.y1 - p.y0), k = p.k, ar = k === 'fleche' || k === 'carreau' || k === 'javelot', hh = p.arc ? D * 0.34 : k === 'fleche' ? D * 0.16 : k === 'carreau' ? D * 0.07 : k === 'pierre' ? D * 0.13 : k === 'javelot' ? D * 0.2 : D * 0.02, y0 = 6, y1 = 3.5, y = lerp(y0, y1, u) + hh * 4 * u * (1 - u);
      if (ar) { const vy = (y1 - y0) + hh * 4 * (1 - 2 * u); arrows.putM(aimM(m, x, y, z, p.x1 - p.x0, vy, p.y1 - p.y0, k === 'javelot' ? 1.5 : 1.15)); if (p.fire && Math.random() < 0.5) puffs.add(1, x, y, z, 0, 0, 0, 0.3, 1.3, 0.8, '#fff'); }
      else if (k === 'balle') { arrows.putM(aimM(m, x, y, z, p.x1 - p.x0, -2, p.y1 - p.y0, 0.7, 1.4)); if (!seen.has(p)) { seen.add(p); puffs.add(0, p.x0, 5.6, p.y0, (p.x1 - p.x0) / D * 5, 1, (p.y1 - p.y0) / D * 5, 1.3, 1, 4, '#ece8e0'); puffs.add(6, p.x0, 5.6, p.y0, 0, 0, 0, 0.12, 2, 3, '#ffd080'); } }
      else if (k === 'jet_feu' || k === 'paigan') continue;
      else { const r = k === 'boulet_pierre' ? 1.15 : k === 'bombe' ? 1.1 : k === 'pot_feu' ? 0.95 : k === 'mitraille' ? 0.45 : k === 'pierre' ? 0.42 : 0.72; if (k === 'mitraille') for (let i = 0; i < 4; i++) balls.put(x + Math.sin(i * 9) * 1.6 * u * 3, y + Math.cos(i * 7) * u * 2, z + Math.cos(i * 5) * 1.6 * u * 3, 0.36); else balls.put(x, y, z, r); if (k === 'pot_feu' || k === 'bombe') { puffs.add(1, x, y, z, 0, 0, 0, 0.35, 2.6, 1.4, '#fff'); if (Math.random() < 0.5) puffs.add(0, x, y, z, 0, 1, 0, 1, 1.2, 3, '#5a5450'); } } }
  }

  // ---------- Navires ----------
  const _m = new T.Matrix4(), _o = new T.Matrix4(), _e = new T.Euler(), _q = new T.Quaternion(), _s = new T.Vector3(), _p = new T.Vector3();
  let wn = 0; const wv = (x, z, a) => { if (wn >= WN) return; wp.array[wn * 3] = x; wp.array[wn * 3 + 1] = 0.55; wp.array[wn * 3 + 2] = z; wc.array[wn++] = a; };
  function drawShip(B, s, view, now, dt, a) {
    let v = vis.get(s.id); if (v && v.type !== s.type) { scene.remove(v.o.G); v = null; }
    if (!v) { const o = shipObject(s.type, s.civ, TEAM[s.team]); scene.add(o.G); v = { o, type: s.type, civ: s.civ, team: s.team, L: s.d.len, tr: [], trT: 0, roll: 0, x: s.x, y: s.y, pk: s.d.len < 24 ? 0.86 : s.d.len > 75 ? 1.12 : 1, sink: 0, list: Math.random() < 0.5 ? 1 : -1 }; vis.set(s.id, v); }
    const S = v.o.S, G = v.o.G; if (v.team !== s.team) { v.team = s.team; for (const f of v.o.flags) f.material = flagM(TEAM[s.team]); }
    if (s.state === 'sunk' || s.escaped) { G.visible = false; return; }
    let hid = false; if (view.hideFoes && s.team === 1) hid = true; else if (B.vis < 500 && s.team === 1 && s.fire < 15 && mode3 === 'battle') { hid = true; for (const o of B.ships) if (o.team === 0 && o.state === 'ok' && Math.hypot(o.x - s.x, o.y - s.y) < B.vis + 20) { hid = false; break; } } G.visible = !hid; if (hid) return;
    const x = s.x, z = s.y; const kx = Math.min(1, dt * 14); v.x += (x - v.x) * (Math.hypot(x - v.x, z - v.y) > 30 ? 1 : kx); v.y += (z - v.y) * (Math.hypot(x - v.x, z - v.y) > 30 ? 1 : kx); v.a = v.a == null ? s.a : v.a + angDiff(v.a, s.a) * kx; s._ra = v.a;
    const A = world.water.un.uA.value, t = U.uT.value, c = Math.cos(v.a), q = Math.sin(v.a), Lh = s.d.len * 0.4, Bh = s.d.beam * 0.5, w0 = waveY(v.x, v.y, t, A), wb = waveY(v.x + c * Lh, v.y + q * Lh, t, A), ws = waveY(v.x - c * Lh, v.y - q * Lh, t, A), wl = waveY(v.x - q * Bh, v.y + c * Bh, t, A), wr = waveY(v.x + q * Bh, v.y - c * Bh, t, A), damp = 12 / (12 + s.d.len * 0.12);
    const turn = angDiff(v.pa == null ? v.a : v.pa, v.a) / Math.max(dt, 0.004); v.pa = v.a; v.roll += (clamp(turn * s.v * 0.05, -0.16, 0.16) - v.roll) * Math.min(1, dt * 3); let y = w0 * 0.55, pitch = Math.atan2(wb - ws, Lh * 2) * 0.9 * damp + clamp(s.v * 0.002, 0, 0.03), roll = Math.atan2(wl - wr, Bh * 2) * 0.5 * damp + v.roll;
    if (s.derelict) roll += 0.13 * v.list; const hurt = 1 - s.hull / s.hullMax; y -= hurt * S.h * 0.22; roll += hurt * 0.07 * v.list;
    if (s.state === 'sinking') { const k = clamp(s.sinkT / 6, 0, 1), k2 = k * k; y -= k2 * (S.h * 1.6 + s.d.len * 0.26); pitch += (s.sinkX || 1) * k * 0.5; roll += v.list * k * 0.5; if (Math.random() < 0.5) puffs.add(3, v.x + (Math.random() - 0.5) * s.d.len * 0.7, 0.3, v.y + (Math.random() - 0.5) * s.d.beam, 0, 5 + Math.random() * 5, 0, 0.7, 2, 3, '#f0faff', 1); }
    G.position.set(v.x, y, v.y); G.rotation.set(roll, -v.a, pitch, 'YXZ'); G.updateMatrixWorld(true);
    // voiles
    const rel = angDiff(v.a, B.wind.a), up = s.derelict ? 0.55 : s.state !== 'ok' ? 0.8 : s.d.sail ? (s.sailUp || !s.d.oar ? 1 - s.sailDmg * 0.6 : mode3 === 'battle' ? 0.14 : 1) : mode3 === 'place' ? 0.14 : 0.14; trimSails(v.o, up, rel);
    for (const f of v.o.flags) { const yy = angDiff(v.a, B.wind.a); f.rotation.y = Math.PI - yy; f.visible = !s.derelict; }
    for (const wq of v.o.wheels) wq.rotation.z -= s.v * dt * 0.42;
    for (const ar of v.o.arms) { const A2 = ar.A; if (A2.pai) { const k = ar.hit ? clamp((t - ar.hit) / 1.6, 0, 1) : 1, d = k < 0.18 ? k / 0.18 : 1 - (k - 0.18) / 0.82; ar.rotation.x = A2.sg * (0.12 + d * 1.35); } else { const i = v.o.arms.indexOf(ar), cd = s.wcd[i % Math.max(1, s.wcd.length)], sh = v['w' + i]; if (sh != null && cd > sh + 1) ar.hit = t; v['w' + i] = cd; const k = ar.hit ? clamp((t - ar.hit) / 2.2, 0, 1) : 1; ar.rotation.z = A2.long ? (k < 0.12 ? lerp(-0.75, 2.2, k / 0.12) : lerp(2.2, -0.75, smooth((k - 0.12) / 0.88))) : (k < 0.1 ? lerp(0.35, -1.5, k / 0.1) : lerp(-1.5, 0.35, smooth((k - 0.1) / 0.9))); } }
    // rames
    const O = S.oars; v.row = false; if (O.length && s.state !== 'sunk') { const rowing = s.state === 'ok' && !s.derelict && s.crew > 0, sailOn = s.d.sail && s.sailUp && mode3 === 'battle' && s.d.sail > 0; s._oar = (s._oar || s.id) + dt * (rowing ? 1.6 + Math.abs(s.v) * 0.42 : 0) * (mode3 === 'battle' ? (Math.abs(s.v) > 0.4 ? 1 : 0.15) : 0.12); v.row = rowing && !sailOn; const n = O.length * clamp(s.crew / s.crewMax + 0.1, 0, 1), broke = s.oarDmg > 0, im = v.o.inner.matrixWorld; if (rowing || s.state === 'ok') for (let i = 0; i < O.length; i++) { const o = O[i]; let sw, dip; const base = Math.asin(clamp((o.y + 0.9) / o.len, 0.1, 0.95)); if (!rowing || (i * 7) % O.length >= n) { sw = Math.sin(i * 5.3) * 0.7; dip = base * 0.96; if (s.derelict && i % 3 === 0) continue; } else if (sailOn) { sw = 0.95; dip = base * 0.35; } else if (broke && i % 2) continue; else { const ph = s._oar + (o.b ? 0.35 : 0) + o.x * 0.012; sw = Math.sin(ph) * 0.46; dip = base * (0.86 - 0.24 * Math.cos(ph)); if (Math.cos(ph) < -0.92 && s.v > 3 && Math.random() < 0.035) { const zz = o.z + o.sg * o.len * 0.82; _w.set(o.x, 0, zz).applyMatrix4(im); puffs.add(3, _w.x, 0.4, _w.z, 0, 2.6, 0, 0.45, 0.8, 1.5, '#f2fbff', 0.6); } }
          _e.set(0, o.sg > 0 ? -Math.PI / 2 + sw : Math.PI / 2 - sw, -dip, 'YXZ'); _q.setFromEuler(_e); _o.compose(_p.set(o.x, o.y, o.z), _q, _s.set(o.len, o.len, o.len)); oars.putM(_m.multiplyMatrices(im, _o)); } }
    // écume autour de la coque, marque du camp
    const fs = s.state === 'sinking' ? 1 + s.sinkT * 0.12 : 1; _q.setFromAxisAngle(_s.set(0, 1, 0), -v.a); _p.set(v.x, 0.5, v.y); foam.putM(_m.compose(_p, _q, _s.set(s.d.len * 0.56 * fs, 1, (S.twin ? 1 : 0.86) * s.d.beam * fs + 1.4))); if (s.state === 'ok' && !s.derelict) { _p.y = 0.75; tr[s.team].putM(_m.compose(_p, _q, _s.set(s.d.len * 0.66 + 2, 1, s.d.beam * 1.05 + 4.5))); }
    // sillage
    v.trT -= dt; if (v.trT <= 0 && s.state === 'ok') { v.trT = 0.16; v.tr.unshift([v.x - c * s.d.len * 0.42, v.y - q * s.d.len * 0.42, v.a, t, clamp((Math.abs(s.v) - 0.8) / 6, 0, 1)]); if (v.tr.length > 22) v.tr.pop(); }
    const T0 = v.tr; for (let i = 0; i + 1 < T0.length; i++) { const a0 = T0[i], a1 = T0[i + 1], ag0 = (t - a0[3]) / 3.6, ag1 = (t - a1[3]) / 3.6; if (ag1 > 1) break; const wd = s.d.beam * 0.36, f0 = (1 - ag0) * a0[4], f1 = (1 - ag1) * a1[4]; if (f0 < 0.05) continue; for (const sg of [-1, 1]) { const o0 = wd + ag0 * (5 + s.d.beam * 0.9), o1 = wd + ag1 * (5 + s.d.beam * 0.9), t0 = 0.7 + ag0 * 2.6, t1 = 0.7 + ag1 * 2.6, s0 = -Math.sin(a0[2]) * sg, c0 = Math.cos(a0[2]) * sg, s1 = -Math.sin(a1[2]) * sg, c1 = Math.cos(a1[2]) * sg; const P = [[a0[0] + s0 * (o0 - t0), a0[1] + c0 * (o0 - t0), f0], [a0[0] + s0 * (o0 + t0), a0[1] + c0 * (o0 + t0), f0], [a1[0] + s1 * (o1 - t1), a1[1] + c1 * (o1 - t1), f1], [a1[0] + s1 * (o1 + t1), a1[1] + c1 * (o1 + t1), f1]]; for (const k of [0, 1, 2, 1, 3, 2]) wv(P[k][0], P[k][1], P[k][2] * 0.9); } }
    if (s.v > 5 && Math.random() < 0.25) { const bx = v.x + c * s.d.len * 0.5, bz = v.y + q * s.d.len * 0.5; for (const sg of [-1, 1]) puffs.add(3, bx, 0.4, bz, -q * sg * 3, 3, c * sg * 3, 0.5, 1, 2.2, '#f4fbff', 0.8); }
    // incendie
    if (s.fire > 6) { v.fT = (v.fT || 0) - dt; if (v.fT <= 0) { v.fT = 0.07; const n = s.fire > 60 ? 3 : s.fire > 25 ? 2 : 1; for (let i = 0; i < n; i++) { _w.set((Math.random() - 0.5) * s.d.len * (0.3 + s.fire * 0.006), S.deckY + 0.5, (Math.random() - 0.5) * s.d.beam * 0.6).applyMatrix4(v.o.inner.matrixWorld); puffs.fire(_w.x, _w.y, _w.z, 1.6 + s.fire * 0.035); if (Math.random() < 0.45) puffs.smoke(_w.x, _w.y + 3, _w.z, 2.5 + s.fire * 0.03, '#3a3634', 1, 7); } } }
    else if (hurt > 0.6 && Math.random() < 0.03) puffs.smoke(v.x, S.h + 1, v.y, 2.2, '#8a8480', 1, 4);
    for (const f of S.fire) if (!f[4] && s.state === 'ok' && !s.derelict && Math.random() < 0.22) { _w.set(f[0], f[1], f[2]).applyMatrix4(v.o.inner.matrixWorld); puffs.add(1, _w.x, _w.y + 0.6, _w.z, 0, 1, 0, 0.4, f[3], f[3] * 0.6, '#fff'); }
    if (sky.S.stars && s.state === 'ok' && Math.random() < 0.08) { _w.set(-s.d.len * 0.46, S.h * 1.6 + 1, 0).applyMatrix4(v.o.inner.matrixWorld); puffs.add(6, _w.x, _w.y, _w.z, 0, 0, 0, 0.8, 5, 5, '#ffb84a'); }
    slotsFor(v, s);
  }
  const FM = {}; const flagM = c => FM[c] || (FM[c] = (() => { for (const v of vis.values()) for (const f of v.o.flags) if (f.material.color.getHexString() === new T.Color(c).getHexString()) return f.material; return shipObject('faering', 'viking', c).flags[0].material; })());
  let mode3 = 'place';
  // Un navire impossible à dessiner ne doit jamais bloquer la carte, la caméra et les autres navires.
  const faults = new Set(); function safe(s, f) { try { f(); } catch (e) { if (!faults.has(s.type)) { faults.add(s.type); console.error('Dessin impossible : ' + s.type, e); } } }

  function draw(view) {
    const B = view.B; if (!B || !map) return; resize(); clock(); const now = performance.now() / 1000, dt = clamp(now - (lastDraw || now - 0.016), 0.001, 0.1); lastDraw = now; if (bB !== B) bind(B); lastT = now; mode3 = view.zone ? 'place' : 'battle';
    U.uWind.value.set(Math.cos(B.wind.a) * B.wind.f * 2, Math.sin(B.wind.a) * B.wind.f * 2); shipById.clear(); for (const s of B.ships) shipById.set(s.id, s);
    if (mode3 === 'battle') { if (film) filmStep(B, now); else if (follow) followStep(B, now); } place(dt); if (shake > 0.01) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; shake *= Math.exp(-dt * 7); camera.updateMatrixWorld(); }
    const farInk = eye.z > 1.25; for (const k of world.inks) k.visible = farInk && gfx.q > 0; const viewR = W / eye.z; sky.aim(eye.x, eye.y, clamp(viewR * 0.62, 60, 620)); rain.material.uniforms.c.value.set(eye.x, 0, eye.y);
    crowd.det = eye.z > 4.2 ? 0.8 : 0.55; crowd.begin(); wn = 0; const nearCam = eye.z > 1.5;
    effects(B); for (const s of B.ships) safe(s, () => drawShip(B, s, view, now, dt, view.alpha || 0));
    for (const s of B.ships) { const v = vis.get(s.id); if (v && v.o.G.visible && s.state === 'ok') safe(s, () => { const [sx, sy] = toScreen(v.x, v.y); drawMen(B, s, v, nearCam && sx > -80 && sx < W + 80 && sy > -60 && sy < H + 120, dt); sailors(s, v, nearCam); }); }
    // morts : tombent sur le pont ou à la mer
    for (const [t, m] of men) if (m.seen !== now) { men.delete(t); if (m.w && corpses.length < 90) { const sh = shipById.get(m.sid), k = troopKit(t.t, sh ? sh.civ : 'grece'); const v = sh && vis.get(sh.id); corpses.push({ k: 'dead', kit: k, sid: v && sh.state === 'ok' ? m.sid : 0, lx: m.x, ly: m.y, lz: m.z, x: m.w[0], y: m.w[1], z: m.w[2], a: m.yaw, t0: U.uT.value, team: t.team, ph: m.ph, pk: v ? v.pk : 1 }); } }
    corpses = corpses.filter(c => U.uT.value - c.t0 < (c.k === 'swim' ? 6 : 3.2)); for (const c of corpses) { const ag = U.uT.value - c.t0; if (ag < 0) continue; if (c.k === 'swim') { const k = crewKit(c.civ); crowd.add(k.key, k.def, c.x + Math.cos(c.a) * ag * 2.5, -1.9 + Math.sin(ag * 3) * 0.25 - Math.max(0, ag - 4.5) * 2, c.z + Math.sin(c.a) * ag * 2.5, c.a, PS * 0.9, 6, c.a, 0, 1, TEAM[c.team], false); if (ag < 0.2) puffs.splash(c.x, c.z, 2); continue; } const v = c.sid ? vis.get(c.sid) : null; let x = c.x, y = c.y, z = c.z, a = c.a; if (v && v.o.G.visible) { _w.set(c.lx, c.ly, c.lz).applyMatrix4(v.o.inner.matrixWorld); x = _w.x; y = _w.y; z = _w.z; a += v.a; } else y = Math.max(-3, y - ag * 5); crowd.add(c.kit.key, c.kit.def, x, y, z, a, PS * c.pk * (ag > 2.6 ? 1 - (ag - 2.6) / 0.6 : 1), 5, c.ph, c.t0, 1, TEAM[c.team], false); }
    for (const f of B.forts) f.troops.slice(0, 10).forEach((t, i) => { const k = troopKit(t.t, B.teams[f.team].civ), a = i / Math.min(10, f.troops.length) * TAU; crowd.add(k.key, k.def, f.x + Math.cos(a) * 3.2, f._y || 10, f.y + Math.sin(a) * 3.2, a, PS, t.cd > 1.2 ? 2 : 0, i, U.uT.value - 0.5, 1, TEAM[f.team], false); });
    for (const G of fortV) if (G.chain) G.visible = G.chain.hp > 0;
    projectiles(B, view.alpha || 0);
    crowd.end(); arrows.flush(); balls.flush(); oars.flush(); foam.flush(); tr[0].flush(); tr[1].flush(); puffs.flush(); for (const b of [wp, wc]) { b.clearUpdateRanges(); b.addUpdateRange(0, wn * b.itemSize); b.needsUpdate = true; } wg.setDrawRange(0, wn);
    // sélection, zone, navire à placer
    const s = view.sel ? shipById.get(view.sel) : null; selR.visible = !!s && s.state === 'ok'; rangeR.visible = selR.visible; tgtR.visible = false; if (selR.visible) { const v = vis.get(s.id), k = 1 + 0.03 * Math.sin(now * 5); selR.position.set(v.x, 1, v.y); selR.rotation.y = -v.a; selR.scale.set((s.d.len * 0.72 + 3) * k, 1, (s.d.beam * 1.2 + 6) * k); let r = 0; for (const t in s.d.troops) if (RANGED(t)) r = Math.max(r, TROOPS[t].r.rg); for (const w of s.d.weapons) r = Math.max(r, WEAPONS[w].rg); if (s.d.guns) r = Math.max(r, WEAPONS.canon.rg); rangeR.visible = r > 40; rangeR.position.set(v.x, 1.2, v.y); rangeR.scale.set(r, 1, r); const e = shipById.get(s.focusId || (mode3 === 'battle' ? s.tgt : 0)); if (e && e.state === 'ok' && !e.derelict) { const ve = vis.get(e.id); if (ve) { tgtR.visible = true; tgtR.position.set(ve.x, 1.1, ve.y); tgtR.rotation.y = -ve.a; tgtR.scale.set(e.d.len * 0.7 + 3, 1, e.d.beam * 1.2 + 6); } } }
    zoneM.visible = zoneL.visible = !!view.zone; if (view.zone) { const zw = map.w * 0.26; zoneM.position.set(zw / 2, 0.9, map.h / 2); zoneM.scale.set(zw, 1, map.h); zoneL.position.set(zw, 1.1, map.h / 2); zoneL.scale.set(1.6, 1, map.h); }
    const gh = view.ghost, gk = gh ? gh.type + gh.civ : ''; if (gk !== ghostK) { if (ghostO) scene.remove(ghostO.G); ghostO = gh ? shipObject(gh.type, gh.civ, TEAM[0]) : null; if (ghostO) { scene.add(ghostO.G); ghostO.ring = new T.Mesh(rg, ringMat('#4cff7a', 1)); ghostO.G.add(ghostO.ring); ghostO.ring.position.y = 1; const d = simDef(gh.type); ghostO.ring.scale.set(d.len * 0.7 + 3, 1, d.beam * 1.1 + 6); } ghostK = gk; } if (ghostO) { ghostO.G.position.set(gh.x, waveY(gh.x, gh.y, U.uT.value) * 0.5 + 0.4, gh.y); ghostO.ring.material.color.set(gh.ok ? '#4cff7a' : '#ff4a3a'); trimSails(ghostO, 1, B.wind.a); }
    gfx.render(scene, camera); overlay(view, now);
  }

  // ---------- Surcouche : jauges, trajets, repères (dessin 2D léger) ----------
  function bar(x, y, w, h, k, c) { g.fillStyle = 'rgba(8,10,16,.78)'; g.fillRect(x - 1.2, y - 1.2, w + 2.4, h + 2.4); g.fillStyle = c; g.fillRect(x, y, w * clamp(k, 0, 1), h); }
  function overlay(view, now) {
    const B = view.B; g.setTransform(odpr, 0, 0, odpr, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round';
    const line = (pts, c, w, dash) => { g.strokeStyle = 'rgba(10,14,22,.6)'; g.lineWidth = w + 3; g.setLineDash([]); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash || []); g.lineDashOffset = -now * 26; g.stroke(); g.setLineDash([]); };
    for (const p of view.paths || []) { const pts = (p.pts || p).map(q => toScreen(q[0], q[1])); if (pts.length > 1) line(pts, p.col || '#ffe04a', 3, [10, 9]); const e = pts[pts.length - 1]; if (e) { g.fillStyle = p.col || '#ffe04a'; g.beginPath(); g.arc(e[0], e[1], 6, 0, TAU); g.fill(); } }
    for (const m of view.marks || []) { const u = (performance.now() - m.t) / 900; if (u > 1 || u < 0) continue; const [x, y] = toScreen(m.x, m.y); g.strokeStyle = m.col || '#ffe04a'; g.globalAlpha = 1 - u; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y, 12 + u * 34, (12 + u * 34) * 0.6, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    for (const s of B.ships) {
      const v = vis.get(s.id); if (!v || !v.o.G.visible || s.state !== 'ok') continue; const [x, y0] = toScreen(v.x, v.y, Math.min(v.o.S.top, v.o.S.h + 15) + 3); if (x < -40 || x > W + 40) continue; const w = clamp(s.d.len * eye.z * 0.5, 24, 74), y = Math.max(54, y0 - 8);
      if (s.derelict) { g.font = '700 12px system-ui'; g.textAlign = 'center'; const tx = '☠ à la dérive', tw = g.measureText(tx).width + 12; g.fillStyle = 'rgba(16,18,24,.8)'; g.fillRect(x - tw / 2, y - 9, tw, 18); g.fillStyle = '#c8ccd2'; g.fillText(tx, x, y + 4); continue; }
      const men0 = s.crewMax + (s.nT0 || 0), mn = s.crew + s.troops.filter(t => t.team === s.team).length, hk = s.hull / s.hullMax; bar(x - w / 2, y - 6, w, 4.5, hk, hk > 0.55 ? '#58d068' : hk > 0.28 ? '#ffc23a' : '#ff4f3a'); bar(x - w / 2, y + 1, w, 3.5, men0 ? mn / men0 : 0, s.team ? '#ff9a7a' : '#8cc4ff');
      g.fillStyle = TEAM[s.team]; g.beginPath(); g.arc(x - w / 2 - 6, y - 1, 4.4, 0, TAU); g.fill(); g.strokeStyle = '#0a0e16'; g.lineWidth = 1.4; g.stroke(); if (s.isFlag) star(x, y - 15, 7, '#ffd83a'); if (s.escort) { g.font = '700 13px system-ui'; g.textAlign = 'center'; g.fillText('⛨', x, y - 11); } if (s.fire > 20) { g.font = '13px system-ui'; g.textAlign = 'center'; g.fillText('🔥', x + w / 2 + 10, y + 3); }
    }
    // direction du vent
    { const cx = W - 40, cy = 92; g.save(); g.translate(cx, cy); g.fillStyle = 'rgba(8,14,22,.62)'; g.beginPath(); g.arc(0, 0, 24, 0, TAU); g.fill(); g.strokeStyle = 'rgba(240,210,130,.7)'; g.lineWidth = 1.5; g.stroke(); const [x0, y0] = toScreen(eye.x, eye.y), [x1, y1] = toScreen(eye.x + Math.cos(B.wind.a) * 20, eye.y + Math.sin(B.wind.a) * 20); g.rotate(Math.atan2(y1 - y0, x1 - x0)); const l = 8 + B.wind.f * 10; g.fillStyle = '#fff4d0'; g.beginPath(); g.moveTo(l, 0); g.lineTo(-l * 0.7, -6); g.lineTo(-l * 0.35, 0); g.lineTo(-l * 0.7, 6); g.fill(); g.restore(); g.fillStyle = '#f3e2b0'; g.font = '600 10px system-ui'; g.textAlign = 'center'; g.fillText('vent', cx, cy + 37); }
  }
  function star(x, y, r, c) { g.fillStyle = c; g.strokeStyle = '#3a2400'; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke(); }
  function pick(B, sx, sy, team = -1) { const [wx, wy] = toWorld(sx, sy); let best = null, bd = 1e9; for (const s of B.ships) { if (s.state !== 'ok' || (team >= 0 && s.team !== team)) continue; const c = Math.cos(s.a), q = Math.sin(s.a), hl = s.d.len * 0.45, t = clamp((wx - s.x) * c + (wy - s.y) * q, -hl, hl), d = Math.hypot(s.x + c * t - wx, s.y + q * t - wy) - s.d.beam * 0.5, [px, py] = toScreen(s.x, s.y, 6), d2 = (Math.hypot(px - sx, py - sy) - 16) / cam.z, k = Math.min(d, d2); if (k < bd && k < 20 / cam.z + 4) { bd = k; best = s; } } return best; }
  function dispose() { setMap(null); crowd.dispose(); gfx.dispose(); ov.remove(); }
  const api = { resize, setMap, resetView, zoomAt, pan, focus, draw, toWorld, toScreen, pick, cam, setFilm, setFollow, get follow() { return !!follow; }, get film() { return !!film; }, onFilm: null, show(on) { ov.style.display = canvas.style.display = on ? '' : 'none'; }, clear() { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, ov.width, ov.height); }, dispose, gfx, scene, camera, get map() { return map; } };
  return api;
}
function stub(canvas) { const d = document.createElement('div'); d.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font:18px system-ui;text-align:center;padding:30px'; d.textContent = 'Cet appareil ne permet pas l’affichage 3D (WebGL). Essayez avec un navigateur à jour.'; canvas.parentNode.insertBefore(d, canvas.nextSibling); const no = () => {}; return { resize: no, setMap: no, resetView: no, zoomAt: no, pan: no, focus: no, draw: no, toWorld: () => [0, 0], toScreen: () => [0, 0], pick: () => null, cam: { x: 0, y: 0, z: 1, fit: 1 }, setFilm: no, setFollow: no, follow: false, film: false, show: no, clear: no, dispose: no, map: null }; }

// ================================================================================================================
// VIGNETTES : images des navires et des soldats pour les menus (un petit rendu 3D gardé en mémoire).
// ================================================================================================================
let TH = null; const CARDS = new Map();
export function thumb(key, w, h, build, opt = {}) {
  let c = CARDS.get(key); if (c) return c; c = document.createElement('canvas'); c.width = w; c.height = h; CARDS.set(key, c);
  if (!TH) { const cv = document.createElement('canvas'), gfx = createGfx(cv, { alpha: true, auto: false, q: 1, keep: true }); if (!gfx) return c; TH = { gfx, scene: new T.Scene(), cam: new T.PerspectiveCamera(24, 1, 0.5, 900) }; TH.sky = new Sky(TH.scene, 'jour', { shadow: 512 }); TH.sky.mesh.visible = false; TH.sky.fog(5000, 9000); TH.gfx.r.setClearColor(0, 0); TH.crowd = new Crowd(TH.scene); }
  const S = TH; clock(); S.gfx.r.setPixelRatio(1); S.gfx.W = w; S.gfx.H = h; S.gfx.dpr = 1; S.gfx.r.setSize(w, h, false); S.crowd.begin(); const G = new T.Group(); S.scene.add(G); const v = build(G, S.crowd, S); S.crowd.end(); S.crowd.sh.mesh.visible = false; S.cam.fov = v.fov || 24; S.cam.position.set(...v.eye); S.cam.up.set(0, 1, 0); S.cam.lookAt(...v.at); S.cam.aspect = w / h; S.cam.updateProjectionMatrix(); S.sky.aim(v.at[0], v.at[2], v.r || 60); S.gfx.render(S.scene, S.cam); S.scene.remove(G); c.getContext('2d').drawImage(S.gfx.r.domElement, 0, 0); return c;
}
export function shipCard(type, civ, w = 120, h = 80) {
  return thumb(`${type}|${civ}|${w}`, w * 2, h * 2, G => { const o = shipObject(type, civ, TEAM[0]); trimSails(o, 1, 0.9); for (let i = 0; i < 90; i++) trimSails(o, 1, 0.9); G.add(o.G); o.G.rotation.y = 0.5; const S = o.S, hh = S.top + 3, L = S.L, d = Math.max(L * 1.12 / (w / h) * 1.05, hh * 1.05) / (2 * Math.tan(12 * Math.PI / 180)) + L * 0.4;
    // rames au repos
    const q = new Geo(); for (const r of S.oars) q.bar([r.x, r.y, r.z], [r.x - 0.6, -0.4, r.z + r.sg * r.len * 0.8], 0.16, '#e0b678', { n: 4 }); if (S.oars.length) { const m = new T.Mesh(q.build(), paintMat()); o.inner.add(m); }
    return { eye: [d * 0.12, d * 0.34 + hh * 0.35, d * 0.94], at: [0, hh * 0.4, 0], r: L }; });
}

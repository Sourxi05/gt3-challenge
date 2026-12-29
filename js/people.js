// Mecaniciens : corps et mouvements captes (Microsoft Rocketbox, licence MIT), animes par le processeur graphique.
// Toutes les personnes d'un meme niveau de detail sont dessinees en une seule fois ; les os sont lus dans une texture.
import * as T from '../vendor/three.module.js';
let KIT = null;
export function loadPeople(j) {
  if (KIT) return KIT; const s = atob(j.bin), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); const b = u.buffer, nb = j.bones, nf = j.frames, F = new Int16Array(b, j.off.f, nb * nf * 7), D = new Float32Array(nb * 2 * nf * 4);
  for (let i = 0; i < nb * nf; i++) { for (let k = 0; k < 4; k++) D[i * 8 + k] = F[i * 7 + k] / 32767; for (let k = 0; k < 3; k++) D[i * 8 + 4 + k] = F[i * 7 + 4 + k] / 5000; }
  const tx = new T.DataTexture(D, nb * 2, nf, T.RGBAFormat, T.FloatType); tx.needsUpdate = true;
  const geo = j.lod.map(([n, m], l) => { const P = new Int16Array(b, j.off['p' + l], n * 3), N = new Int8Array(b, j.off['n' + l], n * 4), U = new Uint16Array(b, j.off['u' + l], n * 2), p = new Float32Array(n * 3), q = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = P[i] / 15000; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) q[i * 3 + k] = N[i * 4 + k] / 127;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2, true)); g.setAttribute('aB', new T.BufferAttribute(new Uint8Array(b, j.off['b' + l], n * 4), 4)); g.setAttribute('aW', new T.BufferAttribute(new Uint8Array(b, j.off['w' + l], n * 4), 4, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(b, j.off['i' + l], m), 1)); return g; });
  const im = new Image(), map = new T.Texture(im); map.colorSpace = T.SRGBColorSpace; map.flipY = false; map.premultiplyAlpha = false; map.anisotropy = 4; im.onload = () => { map.needsUpdate = true; }; im.src = j.tex; return KIT = { j, D, nb, tx, geo, map };
}
const VS = `attribute vec4 aB,aW; attribute vec4 iF; attribute vec3 iC,iD; attribute float iS; uniform sampler2D uBo; uniform float uNb; varying vec3 vC1,vC2; varying float vS,vY;
vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void sk(float f,vec3 p,vec3 n,inout vec3 P,inout vec3 N,float k){ for(int i=0;i<4;i++){ float w=aW[i]; if(w<.004) continue; int b=int(aB[i]+.5); vec4 q=texelFetch(uBo,ivec2(b*2,int(f)),0); vec3 t=texelFetch(uBo,ivec2(b*2+1,int(f)),0).xyz; P+=(qr(q,p)+t)*w*k; N+=qr(q,n)*w*k; } }
`, SK = `vec3 pp=vec3(0.),nn=vec3(0.); { float k=iF.z; if(k<.999) sk(iF.x,position,normal,pp,nn,1.-k); if(k>.001) sk(iF.y,position,normal,pp,nn,k); }`;
export class People {
  constructor(world, n) {
    const K = this.K = KIT; this.w = world; this.n = n; this.L = []; const mk = (dep) => { const m = dep ? new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }) : new T.MeshStandardMaterial({ map: K.map, roughness: .78, envMapIntensity: .9 }); m.onBeforeCompile = s => { s.uniforms.uBo = { value: K.tx }; s.uniforms.uNb = { value: K.nb }; s.vertexShader = VS + s.vertexShader.replace('#include <begin_vertex>', (dep ? SK : '') + 'vec3 transformed=pp; vC1=iC; vC2=iD; vS=iS; vY=position.z;').replace('#include <beginnormal_vertex>', dep ? '#include <beginnormal_vertex>' : SK + 'vec3 objectNormal=normalize(nn);');
      if (!dep) s.fragmentShader = 'varying vec3 vC1,vC2; varying float vS,vY;\n' + s.fragmentShader.replace('#include <map_fragment>', `vec4 tc=texture2D(map,vMapUv); float tk=clamp((1.-tc.a)*2.,0.,1.); vec3 cl=vMapUv.x>.5?mix(vC1,vec3(.85),.0):(vY>1.02?vC1:vC2); float bnd=step(.5,1.-vMapUv.x)*(1.-smoothstep(.0,.012,abs(vY-1.24)-.022)); cl=mix(cl,vC2*.2+vec3(.72),bnd*tk); float lum=dot(tc.rgb,vec3(.33)); tc.rgb=mix(tc.rgb,cl*lum*2.6,tk); if(vMapUv.x>.5&&tk<.1) tc.rgb*=mix(vec3(1.),vec3(.40,.30,.25),vS); diffuseColor.rgb=tc.rgb;`); }; m.customProgramCacheKey = () => 'gens' + dep; return m; };
    this.m = mk(false); this.dm = mk(true); K.geo.forEach((g, l) => { const G = g.clone(), M = new T.InstancedMesh(G, this.m, n), a = { iF: 4, iC: 3, iD: 3, iS: 1 }; for (const k in a) G.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(n * a[k]), a[k])); M.userData.dyn = true; M.frustumCulled = false; M.castShadow = l < 2 && world.q.shadow > 0; M.receiveShadow = true; M.customDepthMaterial = this.dm; M.count = 0; world.scene.add(M); this.L.push(M); }); world.night.wrap(this.L[0]);
    this.M = new T.Matrix4(); this.V = new T.Vector3(); this.Q = new T.Quaternion(); this.E = new T.Euler(); this.S = new T.Vector3(1, 1, 1); this.q = new T.Quaternion(); this.p = new T.Vector3();
  }
  // image courante d'un mouvement : aller-retour pour les attentes, boucle pour la marche
  frame(p) { const [o, n, fps, lp] = this.K.j.clips[p.clip]; let f = p.t * fps; if (lp === 1) { f = ((f % n) + n) % n; const a = f | 0; return [o + a, o + (a + 1) % n, f - a]; } if (lp === 2) { const m = 2 * (n - 1); f = ((f % m) + m) % m; if (f > n - 1) f = m - f; } else f = Math.min(n - 1, Math.max(0, f)); const a = Math.min(n - 1, f | 0); return [o + a, o + Math.min(n - 1, a + 1), f - a]; }
  matrix(p, M = this.M) { this.E.set(p.pitch || 0, Math.PI / 2 - p.yaw, 0, 'YXZ'); this.Q.setFromEuler(this.E); this.V.set(p.x, p.y + (p.up || 0), p.z); this.S.setScalar(p.sc || 1); return M.compose(this.V, this.Q, this.S); }
  // position d'une main dans le monde, pour les outils
  hand(p, n = 'Bip01_R_Hand', out = new T.Vector3(), ox = 0, oy = 0, oz = 0) { const [b, x, y, z] = this.K.j.rest[n], f = this.frame(p)[0], o = (f * this.K.nb + b) * 8, D = this.K.D; this.q.set(D[o], D[o + 1], D[o + 2], D[o + 3]); out.set(x, -z, y).applyQuaternion(this.q); out.x += D[o + 4] + ox; out.y += D[o + 5] + oy; out.z += D[o + 6] + oz; return out.applyMatrix4(this.matrix(p)); }
  draw(list, cam) {
    const c = [0, 0, 0]; for (const p of list) { const d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z); if (d > 260 || d < 1.5 && Math.abs(p.y + 1.2 - cam.position.y) < 1.6) continue; const l = d < 13 ? 0 : d < 42 ? 1 : 2, M = this.L[l], i = c[l]++; M.setMatrixAt(i, this.matrix(p)); const g = M.geometry.attributes, f = this.frame(p); g.iF.setXYZW(i, f[0], f[1], f[2], 0); g.iC.setXYZ(i, ...p.c1); g.iD.setXYZ(i, ...p.c2); g.iS.setX(i, p.skin || 0); }
    this.L.forEach((M, l) => { M.count = c[l]; M.visible = c[l] > 0; if (!c[l]) return; M.instanceMatrix.needsUpdate = true; for (const k of ['iF', 'iC', 'iD', 'iS']) M.geometry.attributes[k].needsUpdate = true; });
  }
  dispose() { for (const M of this.L) { this.w.scene.remove(M); M.geometry.dispose(); M.dispose(); } this.m.dispose(); this.dm.dispose(); }
}

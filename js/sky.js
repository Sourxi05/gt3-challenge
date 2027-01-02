// Ciel vivant : course du soleil un jour de solstice d'ete, crepuscules, lune, vraies etoiles et Voie lactee.
// Le decor lourd (degrades, nuages, galaxie) est peint dans une cube-map, une face par image, puis fondu avec la precedente ;
// soleil, lune et etoiles sont dessines directement et restent nets.
import * as T from '../vendor/three.module.js';
import { SAFE, guard, patchPMREM } from './safe.js';
const D = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const DAY_SECONDS = 1800; // un jour complet dure trente minutes
const NOON = 13.5, LAT = { spa: 50.44, silverstone: 52.07, nordschleife: 50.34, lemans: 47.94, ricard: 43.25, magnycours: 46.86, monza: 45.62 };
// hauteur du soleil en degres ; la colonne 0 est la nuit et change selon le type de nuit
const E = [-18, -10, -5, -1.5, 1, 5, 12, 25, 60];
const TB = {
  zen: [0, [.007, .014, .045], [.025, .05, .15], [.05, .10, .27], [.065, .13, .33], [.07, .165, .42], [.07, .19, .49], [.075, .205, .52], [.065, .20, .55]],
  hzA: [0, [.013, .018, .042], [.075, .085, .18], [.22, .20, .32], [.36, .31, .43], [.46, .45, .57], [.50, .57, .71], [.50, .62, .78], [.54, .68, .86]],
  hzS: [0, [.085, .032, .026], [.74, .22, .05], [1.35, .40, .055], [1.75, .60, .075], [1.62, .74, .17], [1.42, .90, .42], [1.08, .90, .68], [.80, .84, .90]],
  mid: [0, [.035, .022, .052], [.33, .125, .185], [.86, .29, .19], [1.05, .42, .19], [.92, .52, .28], [.6, .55, .5], [.5, .55, .6], [.5, .6, .7]],
  glow: [0, [0, 0, 0], [.30, .08, .015], [1.2, .40, .07], [1.9, .75, .17], [1.6, .80, .30], [1.05, .74, .42], [1, .80, .54], [1, .90, .72]],
  lit: [0, [.03, .022, .035], [.44, .15, .12], [1.65, .50, .17], [2.3, .84, .24], [1.9, 1.0, .46], [1.6, 1.2, .86], [1.55, 1.38, 1.16], [1.55, 1.48, 1.38]],
  dark: [0, [.012, .013, .028], [.070, .055, .105], [.20, .125, .20], [.30, .20, .27], [.36, .30, .38], [.40, .42, .52], [.40, .45, .55], [.46, .50, .58]],
  tint: [0, [1, .2, .05], [1, .22, .06], [1, .30, .08], [1, .40, .12], [1, .55, .24], [1, .70, .42], [1, .84, .64], [1, .93, .82]],
  hemi: [0, [.35, .42, .8], [.52, .50, .82], [.74, .60, .74], [.80, .66, .74], [.76, .72, .84], [.68, .74, .92], [.62, .76, 1], [.64, .79, 1]],
  num: [0, [0, .3, .06], [0, .75, .22], [.12, .95, .50], [1.5, .9, .72], [3.3, .6, .86], [4.6, .18, .98], [5.3, 0, 1.05], [6.0, 0, 1.2]] // force du soleil, bande coloree, lumiere d'ambiance
};
// trois familles de nuits, tirees au sort chaque soir
export const NIGHTS = {
  claire: { zen: [.017, .030, .072], hzA: [.034, .048, .092], lit: [.105, .125, .17], dark: [.018, .023, .036], hemi: [.55, .68, 1], amb: .55, fill: .09, aur: .12, moon: 2.3, stars: 2.2, mw: .30, cover: -.16, lamp: 1, fog: 1500, phase: 1, dec: 4, at: 1.5 },
  etoilee: { zen: [.0036, .0085, .0200], hzA: [.014, .036, .046], lit: [.012, .017, .023], dark: [.004, .006, .009], hemi: [.50, .84, .95], amb: .20, fill: .17, aur: 1, moon: 0, stars: 3.4, mw: 1, cover: -.26, lamp: 1, fog: 1300, phase: .16, dec: 12, at: 16.4 },
  noire: { zen: [.0004, .0005, .0009], hzA: [.0008, .0009, .0014], lit: [.0009, .0010, .0014], dark: [.0003, .0004, .0006], hemi: [.55, .68, 1], amb: .0035, fill: .12, aur: 0, moon: 0, stars: 0, mw: 0, cover: .5, lamp: .34, fog: 520, phase: 0, dec: -20, at: 13 }
};
const KINDS = ['etoilee', 'claire', 'noire'], hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

const FS = SAFE + `varying vec3 vD; uniform vec3 uSun,uMoon,uZen,uHA,uHS,uMid,uGl,uLi,uDa; uniform vec4 uK; uniform vec3 uM; uniform float uG; uniform vec2 uW; uniform vec2 uAu;
 float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
 float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
 float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
 vec3 aur(vec3 d){ vec3 s=vec3(0.); float t=uAu.y, j=h(gl_FragCoord.xy)*.9; for(int i=0;i<30;i++){ float k=(float(i)+j)/30., e=k*k*.55+k*.45; vec2 p=d.xz*((1.+.95*e)/(d.y+.10)); p=mat2(.956,.292,-.292,.956)*p;
   float w=n(vec2(p.x*.42+t*.13,t*.09+3.))*2.6+n(vec2(p.x*1.15-t*.21,p.y*.25+t*.05+9.))*.95+n(vec2(p.x*3.1+t*.3,p.y*.4))*.22, q=p.y+w, r=n(vec2(p.x*5.5+w*2.,t*.5))*.55+n(vec2(p.x*17.+w*5.,t*.9+5.))*.45;
   float a=(q+.55)/.17, b=(q+2.55)/.26, f=(q-1.35)/.22, g=exp(-a*a)*1.05+exp(-b*b)*.85*smoothstep(.25,.7,n(vec2(p.x*.5+20.,t*.1)))+exp(-f*f)*.40*smoothstep(.35,.75,n(vec2(p.x*.6+40.,t*.12)));
   g*=(.28+1.1*r*r+.25*r)*smoothstep(.10,.62,n(vec2(p.x*.33-t*.08+60.,2.))+.25)*smoothstep(0.,.06,e); vec3 col=vec3(.09,1.,.42)*exp(-e*4.6)+vec3(.55,.16,.80)*.55*smoothstep(.10,.55,e)*exp(-e*2.1)+vec3(.95,.20,.42)*.30*(1.-smoothstep(.0,.10,e)); s+=g*col; }
  return s/30.*3.6; }
 void main(){ vec3 d=normalize(vD); float y=max(d.y,1e-5), sd=max(dot(d,uSun),0.), az=clamp(dot(normalize(d.xz+.0001),normalize(uSun.xz+.0001))*.5+.5,1e-5,1.), low=(1.-smoothstep(.0,.45,abs(uSun.y)));
  // degrade : horizon cote soleil et cote oppose, bande orangee puis rose, zenith
  vec3 hz=mix(uHA,uHS,pow(az,mix(3.,1.7,low))*mix(.75,.95,low)), c=mix(hz,uZen,pow(y,mix(.46,.60,low*az))); float q0=y-.17*az, bd=exp(-q0*q0/.022)*(.22+.78*az*az)+exp(-(y-.09)*(y-.09)/.006)*.30*(1.-az); c=mix(c,uMid,bd*uK.x*.62); c=mix(c,uZen*.72,smoothstep(.35,1.,y)*.8);
  c+=uGl*(pow(sd,5.)*.17+pow(sd,38.)*.32+pow(sd,400.)*.95);
  float star=1.-smoothstep(.0,.05,dot(c,vec3(.3333))*(1.-uK.y*.75));
  // aurores boreales : rideaux verticaux suivis en profondeur, verts a la base, roses puis violets en hauteur
  if(uAu.x>.001&&d.y>.015) c+=aur(d)*uAu.x*smoothstep(.015,.14,d.y)*star;
  float cl=0.; if(d.y>.012){ vec2 q=d.xz/(d.y+.14)*1.35+uW; float b=fb(q+vec2(3.1,1.7)), e=fb(q*3.3+7.), cv=smoothstep(.50-uK.z,.70-uK.z,b+.16*(e-.5)); vec2 sh=mix(uMoon.xz,uSun.xz,step(-.05,uSun.y)); float lit=fb(q+sh*.20+vec2(3.1,1.7)), th=clamp(.62+(b-lit)*4.6+(e-.5)*.5,0.,1.);
   vec3 li=mix(uLi*.62+uDa*.3,uLi*1.12,mix(1.,.25+.9*az,low)); vec3 cc=mix(uDa,li,th)+uGl*(pow(sd,9.)*1.35)*(1.-cv*.8)+vec3(.75,.88,1.1)*pow(max(dot(d,uMoon),0.),22.)*(1.-cv*.7)*uM.y*.34; float A=smoothstep(.012,.13,d.y); cl=cv*.94*A; c=mix(c,cc,cl);
   float ci=fb(vec2(q.x*.35+q.y*.1,q.y*2.1)+11.), ck=smoothstep(.50,.84,ci)*(1.-cv)*smoothstep(.05,.40,d.y)*(1.-uK.w); c=mix(c,uLi*mix(1.,.45+.75*az,low),ck*.32); cl=max(cl,ck*.35); }
  float md=max(dot(d,uMoon),0.); c+=vec3(.55,.68,1.)*(pow(md,10.)*.030+pow(md,90.)*.085+pow(md,900.)*.35)*uM.y*(1.-cl*.55);
  float hh=exp(-y*22.); c=mix(c,mix(uHA*1.10,uHS*mix(1.03,.92,low),pow(az,mix(4.,2.2,low))),hh*.50);
  c+=vec3(.0010,.0022,.0014)*uM.x*exp(-y*3.); if(uG>.5&&d.y<0.) c=mix(uHA*.8,uM.z*vec3(.080,.090,.057),(1.-smoothstep(-.10,0.,d.y)));
  float sa=clamp(star*(1.-cl),0.,1.); if(any(equal(floatBitsToUint(vec2(sa))&uvec2(0x7f800000u),uvec2(0x7f800000u)))) sa=0.;
  gl_FragColor=vec4(clamp(safe_(c,mix(uHA,uZen,y)),0.,60.),sa); }`;
const DOME = `varying vec3 vD; uniform samplerCube uA,uB; uniform float uF,uMd; uniform vec3 uSun,uSC,uMoon,uMx,uMy; uniform vec3 uPh; uniform sampler2D uVL; uniform vec3 uGP,uGC; uniform float uVG;
 float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
 void main(){ vec3 d=normalize(vD); vec4 s=mix(textureCube(uA,d),textureCube(uB,d),uF); vec3 c=s.rgb; float sd=dot(d,uSun);
  // vraie photographie de la Voie lactee, projetee en coordonnees galactiques ; textureLod : pas de couture la ou la longitude fait le tour
  if(uVG>.002&&d.y>-.02&&s.a>.01){ float b=asin(clamp(dot(d,uGP),-1.,1.)); if(abs(b)<.785){ float l=atan(dot(d,cross(uGP,uGC)),dot(d,uGC)); vec3 p=textureLod(uVL,vec2(.5-l*.1591549,.5+b*.6366198),0.).rgb; float m=dot(p,vec3(.3,.5,.2)); p=mix(vec3(m),p,1.35)*smoothstep(.002,.05,m); c+=max(p,vec3(0.))*uVG*s.a*(1.-smoothstep(.56,.775,abs(b)))*smoothstep(-.01,.20,d.y); } }
  if(sd>.999){ float r=acos(min(1.,sd)); c+=uSC*(1.-smoothstep(.94,1.06,r/uPh.z))*(.25+.75*s.a)*smoothstep(-.012,.006,d.y); }
  float md=dot(d,uMoon); if(uMd>.002&&md>.9993){ vec2 p=vec2(dot(d,uMx),dot(d,uMy))/.0135; float r=length(p); if(r<1.05){ float z=sqrt(max(0.,1.-r*r)), lt=clamp(dot(vec3(p,z),vec3(uPh.x,0.,uPh.y))*4.+.1,0.,1.); vec2 q=p*1.7+4.; float m=smoothstep(.42,.66,n(q)*.6+n(q*2.3)*.3+n(q*5.)*.1), cr=n(p*13.)*.5+n(p*27.)*.5; float a=(1.-smoothstep(.97,1.03,r)); vec3 mc=vec3(1.,.97,.90)*(1.-.42*m)*(.86+.24*cr)*(.72+.28*z); c=mix(c,mc*2.1*lt+c*.2,a*uMd*max(s.a,.12)); } }
  c+=(h(gl_FragCoord.xy)-.5)*.0009; ${guard('c')} gl_FragColor=vec4(clamp(c,0.,60.),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;
const DVS = 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position.z=gl_Position.w*.99999; }';

let STARS = null, PHOTO = null; export const loadStars = j => STARS ||= j;
// panorama de la Voie lactee : ESO/S. Brunier (eso0932a), CC BY 4.0, recadre a 45 degres de part et d'autre du plan galactique
export const loadPhoto = img => { if (PHOTO) return; const t = PHOTO = new T.Texture(img); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; };
export class Sky {
  constructor(world, R, q) {
    this.w = world; this.R = R; this.q = q; this.lat = (LAT[world.trk.id] ?? 48) * D; this.clock = 13; this.speed = 1; this.want = 'variees'; this.sun = world.sun = new T.Vector3(0, 1, 0); this.moon = new T.Vector3(0, -1, 0); this.lightDir = new T.Vector3(0, 1, 0); this.seed = Math.random() * 100;
    const V = () => ({ value: new T.Vector3() }), u = this.u = { uSun: V(), uMoon: V(), uZen: V(), uHA: V(), uHS: V(), uMid: V(), uGl: V(), uLi: V(), uDa: V(), uK: { value: new T.Vector4() }, uM: V(), uG: { value: 0 }, uW: { value: new T.Vector2() }, uAu: { value: new T.Vector2() } };
    this.m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false, uniforms: u, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: FS });
    this.sc = new T.Scene(); this.ball = new T.Mesh(new T.SphereGeometry(50, 32, 24), this.m); this.sc.add(this.ball);
    const cube = (n, o) => { const rt = new T.WebGLCubeRenderTarget(n, { type: T.HalfFloatType, generateMipmaps: false, depthBuffer: false, ...o }), c = new T.CubeCamera(.1, 100, rt); c.coordinateSystem = R.coordinateSystem; c.updateCoordinateSystem(); c.updateMatrixWorld(true); return { rt, c }; };
    this.C = [cube(q.sky), cube(q.sky)]; this.ec = cube(64); this.pm = new T.PMREMGenerator(R); this.er = [null, null]; this.ek = 0; this.ck = 0;
    const du = this.du = { uA: { value: this.C[0].rt.texture }, uB: { value: this.C[1].rt.texture }, uF: { value: 0 }, uMd: { value: 0 }, uSun: { value: this.sun }, uSC: V(), uMoon: { value: this.moon }, uMx: V(), uMy: V(), uPh: { value: new T.Vector3(0, 1, .0075) }, uVL: { value: PHOTO }, uGP: V(), uGC: V(), uVG: { value: 0 } }; if (PHOTO) R.initTexture(PHOTO);
    this.dome = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: du, vertexShader: DVS, fragmentShader: DOME })); this.dome.frustumCulled = false; this.dome.renderOrder = 3; this.dome.userData.dyn = true; world.scene.add(this.dome); world.scene.background = null; this.stars();
    const S = world.scene; S.fog = new T.FogExp2(0xffffff, 1 / 4600); this.fA = new T.Color(); this.fS = new T.Color(); world.horizon = S.fog.color;
    const L = world.light = this.L = new T.DirectionalLight(0xffffff, 1); L.castShadow = q.shadow > 0; if (L.castShadow) { L.shadow.mapSize.set(q.shadow, q.shadow); const c = L.shadow.camera, r = q.shadowR; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 420; L.shadow.bias = -.0005; L.shadow.normalBias = .06; L.shadow.radius = 1.6; } S.add(L, L.target); this.H = new T.HemisphereLight(0xffffff, 0xffffff, 1); S.add(this.H);
    this.v = new T.Vector3(); this.job = null; this.fade = 1; this.wait = 0;
  }
  // etoiles reelles (catalogue Hipparcos), placees selon l'heure et la latitude du circuit
  stars() {
    if (!STARS) return; const b = Uint8Array.from(atob(STARS.d), c => c.charCodeAt(0)), d = new DataView(b.buffer), n0 = STARS.n, n = n0 + (PHOTO ? 1200 : 6500), P = new Float32Array(n * 3), A = new Float32Array(n * 4); const col = v => v < .0 ? [.62, .74, 1] : v < .4 ? [.82, .89, 1] : v < .8 ? [1, .97, .90] : v < 1.3 ? [1, .85, .62] : [1, .66, .40];
    for (let i = 0; i < n0; i++) { const o = i * 6, ra = d.getUint16(o, true) / 65535 * 6.28318, de = d.getInt16(o + 2, true) / 32767 * Math.PI / 2, mg = b[o + 4] / 30 - 2, c = col(b[o + 5] / 100 - .4); P.set([Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)], i * 3); A.set([...c, mg], i * 4); }
    // poussiere d'etoiles : astres faibles inventes, serres le long de la Voie lactee
    const gp = new T.Vector3(Math.cos(27.13 * D) * Math.cos(192.86 * D), Math.cos(27.13 * D) * Math.sin(192.86 * D), Math.sin(27.13 * D)), gc = new T.Vector3(Math.cos(28.94 * D) * Math.cos(266.4 * D), Math.cos(28.94 * D) * Math.sin(266.4 * D), -Math.sin(28.94 * D)), g2 = gp.clone().cross(gc), q = new T.Vector3(); let sd = 1; const r = () => hash(sd++ * .37);
    for (let i = n0; i < n; i++) { const l = r() * 6.28318, w = i % 3 ? .13 : .6, z = (r() + r() + r() - 1.5) * w * 1.3; q.set(0, 0, 0).addScaledVector(gc, Math.cos(l)).addScaledVector(g2, Math.sin(l)).addScaledVector(gp, z).normalize(); P.set([q.x, q.y, q.z], i * 3); A.set([...col(r() * 1.3 - .2), 5.2 + r() * 1.7], i * 4); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('aM', new T.BufferAttribute(A, 4)); this.su = { uA: this.du.uA, uB: this.du.uB, uF: this.du.uF, uS: { value: 0 }, uP: { value: 1 }, uT: { value: 0 }, uR: { value: new T.Matrix3() } };
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, toneMapped: false, uniforms: this.su, vertexShader: 'attribute vec4 aM; varying vec3 vC; varying float vB; uniform mat3 uR; uniform float uS,uP,uT,uF; uniform samplerCube uA,uB; void main(){ vec3 d=uR*position; float k=mix(texture(uA,d).a,texture(uB,d).a,uF)*smoothstep(-.005,.12,d.y); float f=pow(2.512,-aM.w*.47)*uS*k; f*=1.+.32*(1.-d.y)*sin(uT*(3.+fract(position.x*91.)*6.)+position.y*400.); gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*d,1.); gl_Position.z=gl_Position.w*.99998; if(f<.004) gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=uP*clamp(1.6+2.7*sqrt(f),1.9,10.); vC=aM.rgb*min(f*2.4,8.); vB=step(1.2,f); }', fragmentShader: 'varying vec3 vC; varying float vB; void main(){ vec2 p=(gl_PointCoord-.5)*2.; float r=length(p), a=exp(-r*r*5.)+vB*.35*exp(-abs(p.x*p.y)*60.)*exp(-r*2.5); gl_FragColor=vec4(vC*a*(1.-smoothstep(.7,1.,r)),1.); }' });
    const p = this.pts = new T.Points(g, m); p.frustumCulled = false; p.renderOrder = -5; p.userData.dyn = true; this.w.scene.add(p);
  }
  // heure -> direction dans le ciel (x est, y haut, -z nord)
  dir(ha, dec, o) { const s = Math.sin(this.lat), c = Math.cos(this.lat), cd = Math.cos(dec), sd = Math.sin(dec), n = sd * c - cd * Math.cos(ha) * s; return o.set(-cd * Math.sin(ha), sd * s + cd * Math.cos(ha) * c, -n); }
  kindAt(t) { return NIGHTS[this.want] ? this.want : KINDS[(Math.floor((t - 12) / 24) + (hash(this.seed) * 3 | 0) + 300) % 3]; }
  // valeurs de lumiere a l'instant t (heures cumulees)
  at(t) {
    const h = ((t % 24) + 24) % 24, N = NIGHTS[this.kindAt(t)], o = { t, h, N, sun: this.dir((h - NOON) * 15 * D, 23.44 * D, new T.Vector3()), moon: this.dir((h - N.at) * 15 * D, N.dec * D, new T.Vector3()) }, e = o.e = Math.asin(clamp(o.sun.y, -1, 1)) / D; let i = 0; while (i < E.length - 2 && E[i + 1] < e) i++; const f = clamp((e - E[i]) / (E[i + 1] - E[i])), g = f * f * (3 - 2 * f) * .4 + f * .6;
    const n0 = { zen: N.zen, hzA: N.hzA, hzS: N.hzA, mid: N.hzA, glow: [0, 0, 0], lit: N.lit, dark: N.dark, tint: [1, .2, .05], hemi: N.hemi, num: [0, 0, N.amb] }; for (const k in TB) { const A = i ? TB[k][i] : n0[k], B = TB[k][i + 1]; o[k] = A.map((a, j) => a + (B[j] - a) * g); }
    o.night = ss(-4, -13, e); o.nt = ss(3, -5, e); o.up = ss(-1, 9, Math.asin(clamp(o.moon.y, -1, 1)) / D); o.cover = N.cover * ss(1, -10, e) + (hash(Math.floor((t + 4) / 8) + this.seed) - .5) * .10 * (1 - o.night); return o;
  }
  get hour() { return ((this.clock % 24) + 24) % 24; }
  // valeurs du peintre de ciel
  paint(o) {
    const u = this.u, s = (k, a) => u[k].value.set(a[0], a[1], a[2]); u.uSun.value.copy(o.sun); u.uMoon.value.copy(o.moon); s('uZen', o.zen); s('uHA', o.hzA); s('uHS', o.hzS); s('uMid', o.mid); s('uGl', o.glow); s('uLi', o.lit); s('uDa', o.dark); u.uK.value.set(o.num[1], o.night, o.cover, o.night); u.uM.value.set(o.N.mw * o.night, o.N.phase * o.up * ss(4, -6, o.e) * (o.N.moon ? 1 : .25), o.num[2]); u.uW.value.set(o.t * .16 + this.seed, o.t * .05); u.uAu.value.set((o.N.aur || 0) * o.night, this.seed + o.t * 5.5);
    this.pO = o;
  }
  rot(o) { const th = (18 + (o.h - 1.5)) * 15 * D, c = Math.cos(th), s = Math.sin(th), S = Math.sin(this.lat), C = Math.cos(this.lat); return (this.M3 ||= new T.Matrix3()).set(-s, c, 0, c * C, s * C, S, c * S, s * S, -C); }
  // part : numero de bande sur n ; en course, une face du ciel est peinte en plusieurs bandes, une par image, pour ne jamais faire sauter une image
  face(C, k, g, part = 0, n = 1) { const N = C.rt.width; C.rt.scissorTest = n > 1; C.rt.scissor.set(0, Math.floor(N * part / n), N, Math.ceil(N / n)); const R = this.R, tm = R.toneMapping, rt = R.getRenderTarget(), sh = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.toneMapping = T.NoToneMapping; this.u.uG.value = g; R.setRenderTarget(C.rt, k); R.render(this.sc, C.c.children[k]); R.setRenderTarget(rt); R.toneMapping = tm; R.shadowMap.autoUpdate = sh; }
  env() { const k = this.ek ^= 1; for (let i = 0; i < 6; i++) this.face(this.ec, i, 1); this.er[k] = this.pm.fromCubemap(this.ec.rt.texture, this.er[k]); if (patchPMREM(this.pm)) this.er[k] = this.pm.fromCubemap(this.ec.rt.texture, this.er[k]); this.w.scene.environment = this.er[k].texture; this.eA = this.pO.num[2]; }
  // mise a l'heure immediate (chargement, depart)
  set(hour, o = {}) { if (o.night) this.want = o.night; if (o.speed !== undefined) this.speed = o.speed; if (o.reseed) this.seed = o.seed ?? Math.random() * 100; this.clock = hour; this.paint(this.at(this.clock)); for (let k = 0; k < 6; k++) this.face(this.C[0], k, 0); this.R.initRenderTarget(this.C[1].rt); this.ck = 0; this.fade = 1; this.wait = 0; this.job = null; this.env(); this.apply(true); this.w.castMap?.(this.lightDir); this.lb = this.lightDir.clone(); }
  apply(first) {
    const o = this.o = this.at(this.clock), w = this.w, v = this.v; this.sun.copy(o.sun); this.moon.copy(o.moon); w.nt = o.nt; w.day = 1 - o.nt; const moonOn = o.e < -2.5, dir = moonOn ? o.moon : o.sun; const jump = this.moonOn !== moonOn; this.moonOn = moonOn;
    if (first || jump || this.lightDir.angleTo(dir) > .0045) { this.lightDir.copy(dir); if (this.lightDir.y < .035) { this.lightDir.y = .035; this.lightDir.normalize(); } } if (jump) this.lb = null; // au passage du soleil a la lune la lumiere est nulle : les ombres du relief sont refaites ensuite, par le travail de fond
    const I = moonOn ? o.N.moon * o.up * ss(-2.5, -9, o.e) : o.num[0], L = this.L; L.intensity = I; w.lum = I; moonOn ? L.color.setRGB(.60, .73, 1) : L.color.setRGB(...o.tint); this.H.intensity = o.num[2]; this.H.color.setRGB(...o.hemi); const gd = o.nt; this.H.groundColor.setRGB(.26 + .06 * o.num[1] * (1 - gd), .26, .19 + .06 * gd);
    w.scene.environmentIntensity = (.80 + .2 * o.night) * clamp(o.num[2] / Math.max(1e-4, this.eA || 1), .4, 2.5);
    this.fA.setRGB(...o.hzA); this.fS.setRGB(...o.hzS.map((x, i) => x * .62 + o.mid[i] * .12 * o.num[1])); w.scene.fog.density = 1 / (4600 + (o.N.fog - 4600) * o.night) * (1 + .35 * o.num[1]);
    const du = this.du, r = 1 + .9 * ss(14, 0, o.e); du.uPh.value.z = .0075 * r; const k = ss(-1.6, .4, o.e); du.uSC.value.set(30 * k, 30 * k * o.tint[1] * .95, 30 * k * o.tint[2] * .8); const ph = Math.acos(1 - 2 * o.N.phase); du.uPh.value.x = Math.sin(ph) * (o.N.at > 12 ? 1 : -1); du.uPh.value.y = -Math.cos(ph); du.uMd.value = o.N.phase > .01 && o.moon.y > -.03 ? ss(6, -4, o.e) : 0; v.set(0, 1, 0).cross(o.moon).normalize(); du.uMx.value.copy(v); du.uMy.value.copy(o.moon).cross(v).normalize();
    if (this.pts) { const s = this.su; s.uS.value = o.N.stars * ss(-3, -11, o.e); this.pts.visible = s.uS.value > .01; s.uR.value.copy(this.rot(o)); }
    { const M = this.rot(o), eq = (q, ra, de) => q.value.set(Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)).applyMatrix3(M); eq(du.uGP, 192.86 * D, 27.13 * D); eq(du.uGC, 266.4 * D, -28.94 * D); du.uVG.value = PHOTO ? o.N.mw * ss(-7, -14, o.e) * 1.15 : 0; w.carFill = (o.N.fill || 0) * ss(3, -7, o.e); }
    const n = w.night; if (n) { n.U.uNt.value = ss(2, -5, o.e); n.hl = ss(7, -2, o.e) * (1 + (o.N.lamp - 1) * o.night); n.U.uRg.value = 1 + (o.N.lamp - 1) * o.night * .85; } if (w.dayU) w.dayU.value = clamp(I / 5) * (moonOn ? 0 : 1); const q = Math.round(o.nt * 60); if (q !== this.nq || first) { this.nq = q; for (const f of w.live) f(o.nt, o); }
  }
  // couleur de brume selon la direction du regard ; dt : temps de jeu ecoule
  step(dt, cam, busy = 0) {
    this.clock += dt * this.speed * 24 / DAY_SECONDS; this.apply(false); const o = this.o; cam.getWorldDirection(this.v); const l = Math.hypot(this.v.x, this.v.z) * Math.hypot(o.sun.x, o.sun.z) || 1, a = (this.v.x * o.sun.x + this.v.z * o.sun.z) / l * .5 + .5; this.w.scene.fog.color.lerpColors(this.fA, this.fS, a ** 2.4 * .8); if (this.su) { this.su.uT.value = (this.su.uT.value + dt) % 600; this.su.uP.value = Math.max(1, this.R.getDrawingBufferSize(this.sz ||= new T.Vector2()).y / 900) * (this.pk || 1); }
    // travaux du ciel : jamais plus d'une petite tache par image
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / this.span); this.du.uF.value = this.ck ? this.fade : 1 - this.fade; if (this.fade >= 1) this.wait = 0; } else if (this.job === null) { this.wait += dt; const low = Math.abs(o.e) < 14; if (this.speed && this.wait > (low ? .3 : 3) * (1 + busy)) { this.span = low ? 4 : 7; this.paint(this.at(this.clock + (this.span + 1.6) * this.speed * 24 / DAY_SECONDS)); this.job = 0; this.bn = (this.q.bands || 12) * (this.u.uAu.value.x > .001 ? 3 : 1); } }
    else { // 5 faces en bandes (celle du dessous reste cachee par le sol), puis les reflets, puis les ombres du relief
      const n = this.bn, j = this.job++, f = Math.floor(j / n); if (f < 5) this.face(this.C[this.ck ^ 1], [0, 1, 2, 4, 5][f], 0, j % n, n); else if (j === n * 5) { const a = this.pO.num[2]; if (!this.eA || Math.abs(a - this.eA) > .025 * this.eA || Math.abs(this.pO.e - (this.ee ?? 99)) > 1.2) { this.env(); this.ee = this.pO.e; } } else if (j === n * 5 + 2) { if (this.w.castMap && this.w.lum > .02 && (!this.lb || this.lb.angleTo(this.lightDir) > .02)) { this.w.castMap(this.lightDir); this.lb = this.lightDir.clone(); } this.ck ^= 1; this.fade = 0; this.job = null; } }
  }
  dispose() { this.C.forEach(c => c.rt.dispose()); this.ec.rt.dispose(); this.er.forEach(r => r?.dispose()); this.pm.dispose(); this.m.dispose(); this.ball.geometry.dispose(); }
}

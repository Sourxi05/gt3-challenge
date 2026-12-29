// Image finale : rendu en haute dynamique, halo lumineux, reflets d'objectif du soleil, flou de vitesse, courbe photo,
// puis lissage des contours et agrandissement propre. La finesse du rendu 3D (`scale`) varie sans jamais toucher a la
// taille de l'image affichee : une baisse de regime adoucit l'image au lieu de faire apparaitre des carres.
import * as T from '../vendor/three.module.js';
import { SAFE } from './safe.js';
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mk = (fs, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + SAFE + fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
export class Post {
  constructor(R, q) {
    this.R = R; this.q = q; this.scale = 1; this.lite = false; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); this.m = new T.Mesh(g); this.m.frustumCulled = false; this.sc = new T.Scene(); this.sc.add(this.m);
    const o = { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false };
    this.rt = new T.WebGLRenderTarget(4, 4, { ...o, depthBuffer: true, samples: q.msaa ? 4 : 0 }); this.L = Array.from({ length: 5 }, () => new T.WebGLRenderTarget(2, 2, o));
    this.ldr = new T.WebGLRenderTarget(4, 4, { ...o, type: T.UnsignedByteType });
    this.down = mk('uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c=safe_(texture2D(t,vUv+o*px).rgb,vec3(0.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.85,2.2,l); c=min(c,vec3(14.)); c/=1.+dot(c,vec3(.2126,.7152,.0722))*.12; } return c; } void main(){ gl_FragColor=vec4((s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.2+s(vec2(0.))*.2,1.); }', { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } });
    this.up = mk('uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); c+=texture2D(t,vUv+px*vec2(-1.,-1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px*vec2(1.,1.)).rgb; c+=2.*(texture2D(t,vUv+px*vec2(1.,0.)).rgb+texture2D(t,vUv+px*vec2(-1.,0.)).rgb+texture2D(t,vUv+px*vec2(0.,1.)).rgb+texture2D(t,vUv+px*vec2(0.,-1.)).rgb)+4.*texture2D(t,vUv).rgb; gl_FragColor=vec4(c/16.,.72); }', { t: { value: null }, px: { value: new T.Vector2() } }); this.up.transparent = true; this.up.blending = T.CustomBlending; this.up.blendSrc = T.OneFactor; this.up.blendDst = T.SrcAlphaFactor; this.up.blendEquation = T.AddEquation;
    this.fin = mk(`uniform sampler2D t,b; uniform vec3 uS; uniform float asp,blur,time,expo; uniform vec3 sc;
      vec3 aces(vec3 x){ const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=A*x; vec3 a=x*(x+.0245786)-.000090537,c=x*(.983729*x+.4329510)+.238081; return clamp(B*(a/c),0.,1.); }
      float bl(vec2 p,float r,float s){ return 1.-smoothstep(r*s,r,length(p)); }
      void main(){ vec2 c=vUv-.5; vec3 h=clamp(safe_(texture2D(t,vUv).rgb,vec3(.05)),0.,40.);
        if(blur>.002){ vec2 q=vUv-vec2(.5,.56); float w=smoothstep(.16,.62,length(q*vec2(1.,.92)))*(1.-.75*(1.-smoothstep(.0,.30,abs(q.x)))*step(q.y,0.)); if(w>.01){ vec3 a=h; for(int i=1;i<6;i++) a+=clamp(safe_(texture2D(t,vUv-q*blur*w*float(i)*.2).rgb,h),0.,12.); h=a/6.; } }
        vec3 g=safe_(texture2D(b,vUv).rgb,vec3(0.)); h+=clamp(g,0.,60.)*.16;
        if(uS.z>0.){ float v=0.; for(int i=0;i<9;i++){ vec2 o=vec2(float(i-(i/3)*3)-1.,float(i/3)-1.)*vec2(.006,.006*asp); v+=smoothstep(5.,9.,texture2D(t,uS.xy+o).r); } v*=uS.z/9.*(1.-smoothstep(.40,.62,abs(uS.x-.5)))*(1.-smoothstep(.40,.62,abs(uS.y-.5)));
          if(v>.003){ vec2 A=vec2(1.,1./asp), d=(vUv-uS.xy)*A, m=(vec2(.5)-uS.xy)*A; float r=length(d); vec3 f=sc*(.16*exp(-r*3.4)+.30*exp(-r*11.)); float an=atan(d.y,d.x); f+=sc*.11*exp(-r*5.)*pow(abs(cos(an*3.+.4)),24.);
            for(int i=0;i<5;i++){ float k=.55+float(i)*.42; vec2 p=d-m*k*1.25; float R=.020+.022*fract(float(i)*2.37); f+=vec3(.9-.12*float(i),.55+.1*float(i),.35+.14*float(i))*.030*(bl(p,R,.82)*.6+bl(p,R,.0)*.4); } h+=f*v; } }
        h*=expo; h=aces(h); float l=dot(h,vec3(.2126,.7152,.0722)); h=mix(vec3(l),h,1.10); h=mix(h,h*h*(3.-2.*h),.18); h*=1.-dot(c,c)*.42;
        h=mix(h*12.92,1.055*pow(max(h,vec3(0.0031308)),vec3(1./2.4))-.055,step(.0031308,h)); h+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)*.012; gl_FragColor=vec4(h,1.); }`,
      { t: { value: null }, b: { value: null }, uS: { value: new T.Vector3() }, sc: { value: new T.Color(1, .80, .55) }, asp: { value: 1 }, blur: { value: 0 }, time: { value: 0 }, expo: { value: 1.14 } });
    this.aa = mk(`uniform sampler2D t; uniform vec2 px; float lu(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
      void main(){ vec3 M=texture2D(t,vUv).rgb, A=texture2D(t,vUv+px*vec2(-.5,-.5)).rgb, B=texture2D(t,vUv+px*vec2(.5,-.5)).rgb, C=texture2D(t,vUv+px*vec2(-.5,.5)).rgb, D=texture2D(t,vUv+px*vec2(.5,.5)).rgb;
        float m=lu(M),a=lu(A),b=lu(B),c=lu(C),d=lu(D), lo=min(m,min(min(a,b),min(c,d))), hi=max(m,max(max(a,b),max(c,d))), rg=hi-lo; vec3 o=M;
        if(rg>max(.028,hi*.09)){ vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); g/=min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.004); g=clamp(g,-7.,7.)*px;
          vec3 n=.5*(texture2D(t,vUv-g*.1667).rgb+texture2D(t,vUv+g*.1667).rgb), w=n*.5+.25*(texture2D(t,vUv-g*.5).rgb+texture2D(t,vUv+g*.5).rgb); float l=lu(w); o=l<lo||l>hi?n:w; }
        else o=clamp(M+(M-(A+B+C+D)*.25)*.55,min(min(A,B),min(C,D))-.01,max(max(A,B),max(C,D))+.01);
        gl_FragColor=vec4(o,1.); }`, { t: { value: null }, px: { value: new T.Vector2() } });
    this.v = new T.Vector3(); this.sz = new T.Vector2();
  }
  // anticrenelage 4 ou 2 points
  samples(n) { if (!this.q.msaa || this.rt.samples === n) return; this.rt.dispose(); this.rt.samples = n; }
  size() { this.R.getDrawingBufferSize(this.sz); const k = Math.min(1, this.scale), w = Math.round(this.sz.x * k), h = Math.round(this.sz.y * k); if (this.w === w && this.h === h) return; this.w = w; this.h = h; this.rt.setSize(w, h); this.ldr.setSize(w, h); this.L.forEach((t, i) => t.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1))); }
  pass(m, to) { this.m.material = m; this.R.setRenderTarget(to); this.R.render(this.sc, this.cam); }
  render(scene, cam, sun, blur = 0, sky = null) {
    const R = this.R, L = this.L; this.size(); R.setRenderTarget(this.rt); R.render(scene, cam); const ac = R.autoClear; R.autoClear = false; const sh = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
    let src = this.rt; for (let i = 0; i < L.length; i++) { const u = this.down.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1; this.pass(this.down, L[i]); src = L[i]; }
    for (let i = L.length - 1; i > 0; i--) { const u = this.up.uniforms; u.t.value = L[i].texture; u.px.value.set(1 / L[i].width, 1 / L[i].height); this.pass(this.up, L[i - 1]); }
    const f = this.fin.uniforms, v = this.v.copy(sun).multiplyScalar(1000).add(cam.position).project(cam); const vis = v.z < 1 && Math.abs(v.x) < 1.25 && Math.abs(v.y) < 1.25; f.uS.value.set(v.x * .5 + .5, v.y * .5 + .5, vis && !(sky && sky.moonOn) ? 1 : 0); if (sky) f.sc.value.setRGB(1, sky.o.tint[1] * .95, sky.o.tint[2] * .85); f.t.value = this.rt.texture; f.b.value = L[0].texture; f.asp.value = this.w / this.h; f.blur.value = blur; f.time.value = (f.time.value + 1.7) % 97; this.pass(this.fin, this.ldr); this.aa.uniforms.t.value = this.ldr.texture; this.aa.uniforms.px.value.set(1 / this.w, 1 / this.h); this.pass(this.aa, null); R.autoClear = ac; R.shadowMap.autoUpdate = sh;
  }
  dispose() { this.rt.dispose(); this.ldr.dispose(); this.L.forEach(t => t.dispose()); this.g.dispose(); for (const m of [this.down, this.up, this.fin, this.aa]) m.dispose(); }
}

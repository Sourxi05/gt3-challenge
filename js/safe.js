// Garde-fous de rendu. Un seul calcul invalide (NaN ou infini) dans le ciel se propage aux reflets, puis au halo, et blanchit toute
// l'image ou noircit les voitures sur certaines puces. On le teste au niveau des bits : min(), max() et isnan() ne sont pas fiables partout.
import * as T from '../vendor/three.module.js';
const M = 'uvec3(0x7f800000u)', test = c => `any(equal(floatBitsToUint(${c})&${M},${M}))`;
export const SAFE = `vec3 safe_(vec3 c,vec3 d){ return ${test('c')}?d:c; }\n`, guard = (v, d = 'vec3(0.)') => `if(${test(v)}) ${v}=${d};`;
// eclats de lumiere bornes : au-dela, l'anticrenelage ne peut plus adoucir le bord des objets en plein soleil
T.ShaderChunk.opaque_fragment += `\n if(${test('gl_FragColor.rgb')}) gl_FragColor.rgb=${test('diffuseColor.rgb')}?vec3(.04):diffuseColor.rgb*.25; gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(7.));`;
T.ShaderChunk.envmap_physical_pars_fragment = T.ShaderChunk.envmap_physical_pars_fragment.replace(/return (PI \* )?envMapColor\.rgb \* envMapIntensity;/g, (m) => `${guard('envMapColor.rgb', 'vec3(.35)')} envMapColor.rgb=clamp(envMapColor.rgb,0.,60.); ${m}`);
// filtre des reflets du ciel fourni par Three.js : meme protection a la sortie de chaque passe
export function patchPMREM(pm) { let n = 0; for (const k of ['_cubemapMaterial', '_ggxMaterial', '_blurMaterial']) { const m = pm[k]; if (!m || m.userData.sur) continue; const s = m.fragmentShader, i = s.lastIndexOf('}'); m.fragmentShader = s.slice(0, i) + ` ${guard('gl_FragColor.rgb', 'vec3(.2)')} gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,60.); ` + s.slice(i); m.userData.sur = true; m.needsUpdate = true; n++; } return n; }

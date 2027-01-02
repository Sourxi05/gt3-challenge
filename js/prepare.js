// Preparation d'une seance derriere l'ecran de chargement : tout ce que la course pourra montrer (decor complet, voitures a toutes
// les distances, mecaniciens, debris, effets) est compile puis reellement dessine une fois. Sans cela, la carte graphique ne le fait
// qu'a la premiere apparition de chaque objet, au milieu de la course, et l'image se fige a chaque fois.
import * as T from '../vendor/three.module.js';
// un objet est dessinable pour la carte graphique des qu'il a une geometrie et un materiau
const solid = o => (o.isMesh || o.isPoints || o.isLine) && o.material && o.geometry;
export async function prepare({ R, world, fleet, post, cam, frame, prog }) {
  const sc = world.scene, was = new Map(), extra = [], tick = async (t, k) => { prog(t, k); await frame(); };
  const keep = o => { if (!was.has(o)) was.set(o, [o.visible, o.frustumCulled]); };
  // toutes les carrosseries, celles des autres joueurs comprises (`g3`) : de pres, de loin ; elles ne sont pas encore dans la scene
  const seen = new Set(); fleet.v.forEach((v, i) => { for (const [L, m] of [[v.g3 || v.G.body, v.m], [v.G.glass, v.glass.material]]) for (const g of L) if (!seen.has(g) || !i) { seen.add(g); const o = new T.Mesh(g, m); o.userData.dyn = true; o.position.copy(v.o.position); sc.add(o); extra.push(o); } });
  const all = []; sc.traverse(o => { keep(o); if (solid(o)) all.push(o); });
  const target = post ? post.rt : null, sh = R.shadowMap.autoUpdate, old = R.getRenderTarget(); post?.size();
  const back = () => { for (const [o, [v, f]] of was) { o.visible = v; o.frustumCulled = f; } for (const o of extra) sc.remove(o); extra.length = 0; R.setRenderTarget(old); R.shadowMap.autoUpdate = sh; };
  try {
    // 1. les programmes, compiles pour l'image intermediaire et non pour l'ecran : ce sont deux versions differentes
    for (const o of was.keys()) o.visible = true;
    await tick('Préparation des matières et des lumières', .80); R.setRenderTarget(target);
    await Promise.race([R.compileAsync(sc, cam), new Promise(r => setTimeout(r, 20000))]);
    // 2. le dessin reel, par lots, dans un coin de l'image : seule la preparation compte, pas les points colores
    const N = Math.max(4, Math.ceil(all.length / 45)), v = new T.Vector4(), vp = target ? target.viewport : null; if (vp) { v.copy(vp); vp.set(0, 0, 16, 16); }
    try {
      for (let k = 0; k < N; k++) {
        all.forEach((o, i) => { const on = i % N === k; o.frustumCulled = !on && was.get(o)[1]; o.layers.mask = on ? 1 : 0; }); R.shadowMap.autoUpdate = true; R.setRenderTarget(target); R.render(sc, cam);
        if (k % 2) await tick(`Chargement du circuit : ${Math.round((k + 1) / N * 100)} %`, .84 + .11 * k / N);
      }
    } finally { all.forEach(o => o.layers.mask = 1); if (vp) vp.copy(v); }
  } finally { back(); }
}
// dernieres images, comme en course, jusqu'a ce que la cadence soit reguliere (trois secondes au plus)
export async function settle(draw, cad, prog) {
  let p = 0, ok = 0; const t0 = performance.now(); prog('Moteurs en marche', .98);
  await new Promise(done => { const f = t => { const d = t - p; ok = p && d < cad * 1.5 ? ok + 1 : 0; p = t; draw(); ok > 10 || t - t0 > 3000 ? done() : requestAnimationFrame(f); }; requestAnimationFrame(f); });
}

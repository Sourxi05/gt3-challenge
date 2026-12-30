// Lance Champ de bataille sur le site : seul, avec sauvegarde dans le navigateur et dans le compte, ou en ligne dans un salon.
// Le jeu ne connaît que l'objet ctx ; ici on branche ctx.send et ctx.onMessage sur le salon du site (compte/salon.js).
const $ = id => document.getElementById(id), cle = k => 'bataille.' + k;
let compte = null, Panneau = null, P = null, jeu = null, partie = null, enSalon = null, perime = false, tour = 0;
try { [{ compte }, { Panneau }] = await Promise.all([import('../compte/compte.js'), import('../compte/panneau.js')]); await compte.pret(2500); } catch (e) { console.warn('compte', e); compte = null; }

const lire = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); compte?.touche(k); } catch {} };
const fermer = () => { const p = partie; partie = null; if (p) try { p.destroy(); } catch (e) { console.warn(e); } $('jeu').replaceChildren(); };

async function lancer(ctx) {
  const n = ++tour; fermer(); const p = await jeu.start(ctx); if (n !== tour) { p.destroy(); return; } partie = p; $('attente').hidden = true; $('attente').style.display = 'none';
}
// ---------- Seul ----------
const seul = () => {
  const moi = { fp: 'solo', name: compte?.moi?.nom || 'Joueur' }; perime = false; enSalon = null;
  return lancer({ me: moi, players: [moi], isHost: true, mode: 'duel', gid: 'site', resume: false, horsLigne: true, mount: $('jeu'),
    enLigne: P ? o => P.ouvrir(o) : null, compte: () => compte?.moi?.nom || '',
    send() {}, onMessage() {}, onPlayerStatus() {}, toast() {}, save: (k, v) => ecrire(cle(k), v), load: async k => lire(cle(k)),
    leave() { fermer(); location.href = './'; } });
};
// ---------- En ligne ----------
// Étoile : l'hôte fait autorité, les autres ne parlent qu'à lui. Tout passe par la voie sûre du salon (arrivée garantie, dans l'ordre).
async function enLigne(salon, d) {
  const fps = (d.g || []).filter(u => salon.joueur(u)), players = fps.map(u => ({ fp: u, name: salon.joueur(u).nom })); if (!fps.includes(salon.moi) || fps[0] !== salon.hote) return;
  const M = [], S = [], tot = [], arrets = [], n = d.n; enSalon = salon;
  arrets.push(salon.on('message', (u, k, x) => { if (k !== 'b' || x[0] !== n) return; if (!M.length) { tot.push([u, x[1], x[2]]); if (tot.length > 40) tot.shift(); return; } for (const f of M) f(u, x[1], x[2]); }));
  arrets.push(salon.on('statut', (u, st) => { if (fps.includes(u)) for (const f of S) f(u, st); }), salon.on('message', (u, k, x) => { if (k === 'adieu' && x === n) for (const f of S) f(u, 'left'); }));
  let fini = false; const fin = () => { if (fini) return; fini = true; arrets.forEach(f => f()); if (!salon.ferme) { salon.tous('adieu', n); if (salon.suisHote) salon.changer('attente')?.catch(() => {}); } };
  quitter = fin;
  await lancer({ me: { fp: salon.moi, name: compte.moi.nom }, players, isHost: salon.suisHote, mode: d.r?.mode === 'duel' ? 'duel' : 'coop', direct: d.r?.mode === 'defense' ? 'defense' : 'online', gid: salon.code, resume: false, mount: $('jeu'),
    send(a, k, x) { if (fini) return; if (a === null) { for (const f of fps) if (f !== salon.moi) salon.envoyer(f, 'b', [n, k, x]); } else salon.envoyer(a, 'b', [n, k, x]); },
    onMessage(f) { M.push(f); for (const t of tot.splice(0)) f(...t); }, onPlayerStatus(f) { S.push(f); }, toast() {},
    // la partie en ligne a sa propre sauvegarde : elle n'efface pas la partie en solo
    save(k, v) { try { localStorage.setItem('compte.ligne.' + k, JSON.stringify(v)); } catch {} }, load: async k => lire('compte.ligne.' + k),
    leave() { fin(); seul().then(() => P.salon && P.ouvrir('ligne')); } });
}
let quitter = () => {};
const REGLAGES = () => [{ k: 'mode', l: 'Type de partie', opts: [['duel', 'Les uns contre les autres'], ['coop', 'Alliés contre les bots'], ['defense', 'Défense du royaume, ensemble']], note: 'La taille des armées, le terrain et la difficulté se choisissent juste après, dans le jeu.' }];

try {
  if (compte) {
    P = new Panneau('bataille', { reglages: REGLAGES, defauts: () => ({ mode: 'duel' }), preparer: s => ({ g: [s.hote, ...s.joueurs.map(j => j.uid).filter(u => u !== s.hote)], n: Date.now() % 1e9, r: { ...s.reglages } }),
      depart: (s, d) => { quitter(); return enLigne(s, d); }, occupe: () => !!enSalon, arreter: async () => { quitter(); await seul(); }, relance: () => !enSalon,
      entre: () => { if (!enSalon) return seul(); }, fini: () => { if (enSalon) { quitter(); seul(); } } });
    compte.on('sauvegardes', () => { perime = true; }); let nom = compte.moi?.nom; compte.on('change', () => { if (compte.moi?.nom !== nom) { nom = compte.moi?.nom; perime = true; } });
    setInterval(() => { if (perime && partie?.accueil && !enSalon) seul(); }, 1500);
  }
  jeu = (await import('./games/bataille/index.js')).default; await seul(); perime = false; P?.adresse(); window.site = { get P() { return P; }, get partie() { return partie; }, compte };
} catch (e) { console.error(e); $('texte').textContent = 'Le jeu n’a pas pu démarrer. Rechargez la page pour réessayer.'; }

// compte.js — Comptes, sauvegardes, amis et invitations. Aucune interface ici (voir panneau.js).
//
// Les jeux lisent et écrivent toujours dans le navigateur (localStorage) : ils démarrent même sans réseau.
// Le compte n'est qu'un miroir : au chargement on récupère ce qui est plus récent ailleurs, puis chaque
// changement signalé par touche(clé) est envoyé. Une clé pas encore envoyée est notée « sale » et repart plus tard.

import { CONFIG, CONFIG_ESSAI, DOMAINE, ESSAI } from './config.js';

const SUIVIES = /^((?:gt3|hyper)\.(records|fantome\.[a-z]+|campagne|atelier|palmares)|bataille\.[\w-]+)$/;
const LS = {
  lire(k) { try { return localStorage.getItem(k); } catch { return null; } },
  json(k, d = null) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  ecrire(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  oter(k) { try { localStorage.removeItem(k); } catch {} },
  cles() { try { return Object.keys(localStorage).filter(k => SUIVIES.test(k)); } catch { return []; } },
};
const enc = k => k.replace(/\./g, '~'), dec = k => k.replace(/~/g, '.');
export const clePseudo = n => String(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const pseudoValide = n => /^[\p{L}\d_-]{3,16}$/u.test(n) && /^[a-z0-9_-]{3,20}$/.test(clePseudo(n));

// Deux versions d'une même sauvegarde. Records et fantômes : le meilleur temps gagne toujours.
function fusion(k, a, b) {
  if (a == null) return b; if (b == null) return a;
  try {
    if (/^(gt3|hyper)\.records$/.test(k)) { const x = JSON.parse(a), y = JSON.parse(b), o = { ...x }; for (const i in y) if (Number.isFinite(y[i]) && !(o[i] <= y[i])) o[i] = y[i]; return JSON.stringify(o); }
    if (/^(gt3|hyper)\.fantome\./.test(k)) return JSON.parse(b).t < JSON.parse(a).t ? b : a;
    if (/^(gt3|hyper)\.palmares$/.test(k)) { const v = new Map(); for (const e of [...JSON.parse(a), ...JSON.parse(b)]) v.set(e.t, e); return JSON.stringify([...v.values()].sort((p, q) => p.t - q.t).slice(-60)); }
  } catch {}
  return a;   // sinon la première (celle de l'appareil, si elle n'était pas encore envoyée)
}
const FUSION = /^(?:gt3|hyper)\.(records|palmares|fantome\.)/;

const MESSAGES = {
  'auth/email-already-in-use': 'Ce pseudo est déjà pris.',
  'auth/invalid-credential': 'Pseudo ou mot de passe incorrect.',
  'auth/wrong-password': 'Pseudo ou mot de passe incorrect.',
  'auth/user-not-found': 'Pseudo ou mot de passe incorrect.',
  'auth/user-disabled': 'Ce compte a été fermé.',
  'auth/weak-password': 'Mot de passe trop court : 6 caractères au minimum.',
  'auth/password-does-not-meet-requirements': 'Mot de passe trop simple.',
  'auth/too-many-requests': 'Trop d’essais. Attendez quelques minutes.',
  'auth/network-request-failed': 'Pas de connexion à Internet.',
};
export const erreur = e => new Error(e?.clair ? e.message : MESSAGES[e?.code] || 'Le service des comptes ne répond pas. Réessayez dans un instant.');
const clair = m => Object.assign(new Error(m), { clair: true });

class Compte {
  constructor() {
    this.abonnes = {}; this.moi = null; this.amis = new Map(); this.demandes = new Map(); this.invitations = new Map();
    this.noms = new Map(); this.arrets = []; this.envois = new Map(); this.enLigne = false; this.page = 'accueil';
    this.disponible = !!(CONFIG || ESSAI);
    this.pretP = this.disponible ? this.ouvrir().catch(e => { console.warn('compte', e?.code || e); }) : Promise.resolve();
  }
  on(n, f) { (this.abonnes[n] ||= new Set()).add(f); return () => this.abonnes[n].delete(f); }
  emet(n, ...a) { for (const f of this.abonnes[n] || []) try { f(...a); } catch (e) { console.error(e); } }
  // Attend que le compte soit connu et ses sauvegardes récupérées ; jamais plus de `ms`, pour jouer aussi hors ligne.
  pret(ms = 6000) { return Promise.race([this.pretP, new Promise(r => setTimeout(r, ms))]); }

  async ouvrir() {
    const [A, U, D] = await Promise.all([import('./firebase/firebase-app.js'), import('./firebase/firebase-auth.js'), import('./firebase/firebase-database.js')]);
    this.U = U; this.D = D;
    const app = A.initializeApp(CONFIG && !ESSAI ? CONFIG : CONFIG_ESSAI);
    this.auth = U.initializeAuth(app, { persistence: ESSAI && /[?&]seul\b/.test(location.search) ? U.browserSessionPersistence : [U.indexedDBLocalPersistence, U.browserLocalPersistence] });
    this.db = D.getDatabase(app);
    if (ESSAI) { U.connectAuthEmulator(this.auth, 'http://127.0.0.1:9099', { disableWarnings: true }); D.connectDatabaseEmulator(this.db, '127.0.0.1', 9000); }
    this.decalage = 0;
    D.onValue(D.ref(this.db, '.info/serverTimeOffset'), s => { this.decalage = s.val() || 0; });
    D.onValue(D.ref(this.db, '.info/connected'), s => { this.enLigne = !!s.val(); if (this.enLigne) { this.presence(); this.envoyerTout(); } this.emet('change'); });
    await this.auth.authStateReady();
    if (this.auth.currentUser) await this.entrer(this.auth.currentUser);
    else D.goOffline(this.db);   // sans compte, aucune connexion n'est gardée ouverte
    this.emet('change');
  }
  ref(p) { return this.D.ref(this.db, p); }
  // sur un réseau lent, Firebase abandonne après 3 secondes (« client offline ») : on insiste un peu
  async lire(p) { for (let i = 0; ; i++) try { return (await this.D.get(this.ref(p))).val(); } catch (e) { if (i > 5 || !/offline/i.test(e?.message || '')) throw e; } }
  heure() { return Date.now() + this.decalage; }

  // ---------- Entrer, sortir ----------
  async inscrire(nom, mdp) {
    nom = String(nom).trim().normalize('NFC');
    if (!pseudoValide(nom)) throw clair('Pseudo : de 3 à 16 lettres, chiffres, tirets ou soulignés, sans espace.');
    if (String(mdp).length < 6) throw clair(MESSAGES['auth/weak-password']);
    await this.service();
    try { const r = await this.U.createUserWithEmailAndPassword(this.auth, clePseudo(nom) + DOMAINE, mdp); await this.entrer(r.user, nom); }
    catch (e) { console.warn('inscription', e?.code || e); throw erreur(e); }
  }
  async connecter(nom, mdp) {
    nom = String(nom).trim().normalize('NFC'); if (!pseudoValide(nom)) throw clair(MESSAGES['auth/invalid-credential']);
    await this.service();
    try { const r = await this.U.signInWithEmailAndPassword(this.auth, clePseudo(nom) + DOMAINE, mdp); await this.entrer(r.user, nom); }
    catch (e) { console.warn('connexion', e?.code || e); throw erreur(e); }
  }
  async service() { if (!this.disponible) throw clair('Les comptes ne sont pas encore ouverts.'); await this.pretP; if (!this.auth) { this.pretP = this.ouvrir(); try { await this.pretP; } catch (e) { throw erreur(e); } } }
  async entrer(user, nom) {
    const D = this.D; D.goOnline(this.db);
    const cle = user.email.slice(0, -DOMAINE.length); let p = await this.lire('profils/' + user.uid);
    if (!p) { p = { nom: nom && clePseudo(nom) === cle ? nom : cle, cle, t: D.serverTimestamp() }; await D.set(this.ref('profils/' + user.uid), p); }
    if (await this.lire('pseudos/' + cle) !== user.uid) await D.set(this.ref('pseudos/' + cle), user.uid);
    this.moi = { uid: user.uid, nom: p.nom }; this.noms.set(user.uid, p.nom);
    await this.recuperer(); this.presence(); this.ecouter(); this.emet('entre'); this.emet('change');
  }
  async sortir() {
    await this.envoyerTout(true);
    if (this.sales().length) throw clair('Vos dernières parties ne sont pas encore enregistrées. Vérifiez la connexion, puis réessayez.');
    this.arrets.splice(0).forEach(f => f()); if (this.pres) await this.D.remove(this.pres).catch(() => {}); this.pres = null;
    await this.U.signOut(this.auth); this.D.goOffline(this.db);
    LS.cles().forEach(LS.oter); LS.oter('compte.proprio'); LS.oter('compte.sales');   // l'appareil est rendu vierge : tout est dans le compte
    this.moi = null; this.amis.clear(); this.demandes.clear(); this.invitations.clear(); this.emet('sorti'); this.emet('change');
  }

  // ---------- Sauvegardes ----------
  sales() { return Object.keys(LS.json('compte.sales', {})); }
  marque(k, oui) { const s = LS.json('compte.sales', {}); if (oui) s[k] = (s[k] || 0) + 1; else delete s[k]; LS.ecrire('compte.sales', JSON.stringify(s)); }
  async recuperer() {
    const uid = this.moi.uid, avant = LS.lire('compte.proprio'), loin = (await this.lire('sauvegardes/' + uid)) || {};
    // Appareil d'un autre compte : ses données ne doivent pas se mélanger. Appareil sans compte : les parties déjà jouées sont adoptées.
    if (avant && avant !== uid) { LS.cles().forEach(LS.oter); LS.oter('compte.sales'); }
    const sales = new Set(this.sales()), vues = new Set();
    for (const [e, o] of Object.entries(loin)) {
      const k = dec(e); if (!SUIVIES.test(k) || typeof o?.v !== 'string') continue; vues.add(k);
      const ici = LS.lire(k), v = FUSION.test(k) ? fusion(k, ici, o.v) : sales.has(k) && avant === uid && ici != null ? ici : o.v;
      if (v !== ici) LS.ecrire(k, v);
      this.marque(k, v !== o.v);
    }
    for (const k of LS.cles()) if (!vues.has(k)) this.marque(k, true);
    LS.ecrire('compte.proprio', uid); this.envoyerTout(); this.emet('sauvegardes');
  }
  // Appelé par les jeux après chaque écriture dans le navigateur.
  touche(k) {
    if (!SUIVIES.test(k) || !LS.lire('compte.proprio')) return;
    this.marque(k, true); if (!this.moi || this.calme || this.envois.has(k)) return; // en course en ligne, la connexion est laissée à la course
    // la partie en cours change sans cesse : elle part au plus toutes les 30 secondes
    this.envois.set(k, setTimeout(() => { this.envois.delete(k); this.envoyer(k); }, k === 'bataille.partie' ? 30000 : 1500));
  }
  async envoyer(k) {
    if (!this.moi) return; const v = LS.lire(k), n = LS.json('compte.sales', {})[k]; if (!n) return; if (v == null) { this.marque(k, false); return; } if (v.length > 590000) { this.marque(k, false); return; }
    const r = this.ref(`sauvegardes/${this.moi.uid}/${enc(k)}`), D = this.D;
    try {
      if (FUSION.test(k)) { await D.runTransaction(r, o => { const w = fusion(k, v, o?.v ?? null); return o && o.v === w ? undefined : { v: w, t: Date.now() }; }, { applyLocally: false }); }
      else await D.set(r, { v, t: D.serverTimestamp() });
      if (LS.json('compte.sales', {})[k] === n) this.marque(k, false); else this.touche(k);
    } catch (e) { console.warn('sauvegarde', k, e?.code || e); }
  }
  // pendant une course en ligne : rien n'est envoyé, tout part à la fin
  repos(oui) { if (this.calme === !!oui) return; this.calme = !!oui; if (!oui) this.envoyerTout(); }
  async envoyerTout(attendre) {
    if (this.calme && !attendre && !document.hidden) return; if (!this.moi || LS.lire('compte.proprio') !== this.moi.uid) return; for (const [k, t] of this.envois) { clearTimeout(t); this.envois.delete(k); }
    const p = Promise.all(this.sales().map(k => this.envoyer(k))); if (attendre) await Promise.race([p, new Promise(r => setTimeout(r, 6000))]);
  }

  // ---------- Présence, amis, invitations ----------
  presence(page = this.page) {
    this.page = page; if (!this.moi || !this.enLigne) return; const D = this.D;
    this.pres ||= D.push(this.ref('presence/' + this.moi.uid)); D.onDisconnect(this.pres).remove().catch(() => {}); D.set(this.pres, page).catch(() => {});
  }
  async nomDe(uid) { if (!this.noms.has(uid)) this.noms.set(uid, (await this.lire(`profils/${uid}/nom`)) || 'Joueur'); return this.noms.get(uid); }
  ecouter() {
    this.arrets.splice(0).forEach(f => f()); const D = this.D, uid = this.moi.uid, vus = new Map(), stop = f => this.arrets.push(f), rate = e => console.warn('écoute', e?.code || e);
    stop(D.onValue(this.ref('amis/' + uid), async s => {
      const L = Object.keys(s.val() || {});
      for (const [f, o] of vus) if (!L.includes(f)) { o(); vus.delete(f); this.amis.delete(f); }
      for (const f of L) if (!vus.has(f)) {
        const a = { uid: f, nom: this.noms.get(f) || '…', ou: null }; this.amis.set(f, a); this.nomDe(f).then(n => { a.nom = n; this.emet('amis'); }).catch(rate);
        vus.set(f, D.onValue(this.ref('presence/' + f), q => { const v = Object.values(q.val() || {}); a.ou = v.find(x => x !== 'accueil') || v[0] || null; this.emet('amis'); }, rate));
      }
      this.emet('amis');
    }, rate));
    stop(() => vus.forEach(o => o()));
    stop(D.onValue(this.ref('demandes/' + uid), async s => { const L = Object.keys(s.val() || {}), n = await Promise.all(L.map(f => this.nomDe(f).catch(() => 'Joueur'))); this.demandes = new Map(L.map((f, i) => [f, { uid: f, nom: n[i] }])); this.emet('amis'); }, rate));
    stop(D.onValue(this.ref('invitations/' + uid), async s => {
      const o = s.val() || {}, t = this.heure(), m = new Map(); for (const f in o) { if (t - o[f].t > 600000) { D.remove(this.ref(`invitations/${uid}/${f}`)).catch(() => {}); continue; } m.set(f, { ...o[f], uid: f, nom: await this.nomDe(f).catch(() => 'Un ami') }); }
      const neuves = [...m.values()].filter(i => this.invitations.get(i.uid)?.t !== i.t); this.invitations = m; this.emet('amis'); neuves.forEach(i => this.emet('invitation', i));
    }, rate));
  }
  async demander(nom) {
    const cle = clePseudo(String(nom).trim()); if (!pseudoValide(cle)) throw clair('Aucun joueur ne porte ce pseudo.'); if (!this.moi) throw clair('Connectez-vous d’abord.');
    try {
      const f = await this.lire('pseudos/' + cle); if (!f) throw clair('Aucun joueur ne porte ce pseudo.'); if (f === this.moi.uid) throw clair('C’est votre propre pseudo.');
      if (this.amis.has(f)) throw clair('Vous êtes déjà amis.'); if (this.demandes.has(f)) { await this.accepter(f); return 'Vous êtes maintenant amis.'; }
      await this.D.set(this.ref(`demandes/${f}/${this.moi.uid}`), this.D.serverTimestamp()); return 'Demande envoyée.';
    } catch (e) { throw erreur(e); }
  }
  async accepter(f) { const u = this.moi.uid, t = this.D.serverTimestamp(); await this.D.update(this.ref('/'), { [`amis/${u}/${f}`]: t, [`amis/${f}/${u}`]: t, [`demandes/${u}/${f}`]: null }); }
  async refuser(f) { await this.D.remove(this.ref(`demandes/${this.moi.uid}/${f}`)); }
  async retirer(f) { const u = this.moi.uid; await this.D.update(this.ref('/'), { [`amis/${u}/${f}`]: null, [`amis/${f}/${u}`]: null }); }
  async inviter(f, salon, jeu) { await this.D.set(this.ref(`invitations/${f}/${this.moi.uid}`), { salon, jeu, t: this.D.serverTimestamp() }); }
  async oublier(f) { await this.D.remove(this.ref(`invitations/${this.moi.uid}/${f}`)).catch(() => {}); }
}

export const compte = globalThis.compte = new Compte();
addEventListener('pagehide', () => compte.envoyerTout());
document.addEventListener('visibilitychange', () => { if (document.hidden) compte.envoyerTout(); });

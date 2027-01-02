// salon.js — Une partie à plusieurs : qui est là, et comment les appareils se parlent.
//
// Les messages passent directement d'un appareil à l'autre (WebRTC). Quand un réseau l'interdit (certains réseaux
// mobiles ou d'école), ils passent par Firebase, plus lentement : le jeu continue sans rien demander au joueur.
// Deux voies : « sûre » (tout arrive, dans l'ordre) et « vive » (position des voitures : seule la dernière compte).

import { compte } from './compte.js';

const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const LETTRES = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', PING = 1000, VIF_RELAIS = 110;
const codeNeuf = () => { const a = crypto.getRandomValues(new Uint32Array(5)); return Array.from(a, x => LETTRES[x % LETTRES.length]).join(''); };
const clair = m => Object.assign(new Error(m), { clair: true });
export const PLACES = { gt3: 6, bataille: 4 };

class Lien {
  constructor(s, uid) { this.s = s; this.uid = uid; this.appelle = s.moi < uid; this.rtt = 0; this.vu = performance.now(); this.dernierVif = 0; this.essais = 0; this.sommeil = 0; this.attente = []; this.ouvrir(); }
  get direct() { return this.sur?.readyState === 'open'; }
  ouvrir() {
    this.fermerPc(); if (typeof RTCPeerConnection === 'undefined' || this.s.relaisSeul) return; let pc; try { pc = this.pc = new RTCPeerConnection({ iceServers: ICE }); } catch { return; }
    this.id = null; this.glaces = [];
    pc.onicecandidate = e => { if (e.candidate && this.pc === pc) this.s.signal(this.uid, 'ice', { id: this.id, c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (this.pc !== pc) return; if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.rompu(); };
    if (!this.appelle) return;
    this.id = Math.random().toString(36).slice(2, 9); this.voie(pc.createDataChannel('sur')); this.voie(pc.createDataChannel('vif', { ordered: false, maxRetransmits: 0 }));
    pc.createOffer().then(o => pc.setLocalDescription(o)).then(() => { if (this.pc === pc) this.s.signal(this.uid, 'offre', { id: this.id, d: pc.localDescription.toJSON() }); }).catch(e => console.warn('offre', e));
    clearTimeout(this.garde); this.garde = setTimeout(() => { if (this.pc === pc && !this.direct) this.rompu(); }, 12000);
  }
  rompu() { this.fermerPc(); if (this.fini || !this.appelle || ++this.essais > 5) return; clearTimeout(this.garde); this.garde = setTimeout(() => this.ouvrir(), 2000 * this.essais); }
  voie(c) { c.binaryType = 'arraybuffer'; if (c.label === 'sur') this.sur = c; else this.vif = c; c.onmessage = e => { try { const [k, d] = JSON.parse(e.data); this.s.recu(this.uid, k, d); } catch (x) { console.warn('message', x); } }; c.onopen = () => { if (c.label === 'sur') { this.essais = 0; this.s.emet('liens'); } }; c.onclose = () => { if (this.sur === c) { this.s.emet('liens'); this.rompu(); } }; }
  async signal(k, m) {
    try {
      if (k === 'offre') { this.ouvrirReponse(m.id); const pc = this.pc; if (!pc) return; await pc.setRemoteDescription(m.d); await pc.setLocalDescription(await pc.createAnswer()); if (this.pc !== pc) return; this.s.signal(this.uid, 'reponse', { id: m.id, d: pc.localDescription.toJSON() }); await this.vider(); }
      else if (k === 'reponse' && m.id === this.id && this.pc) { await this.pc.setRemoteDescription(m.d); await this.vider(); }
      else if (k === 'ice') { if (m.id !== this.id && this.appelle) return; this.glaces ||= []; if (this.pc?.remoteDescription && m.id === this.id) await this.pc.addIceCandidate(m.c); else this.glaces.push(m); }
    } catch (e) { console.warn('liaison', k, e); }
  }
  ouvrirReponse(id) { const g = this.glaces || []; this.ouvrir(); this.glaces = g; this.id = id; if (this.pc) this.pc.ondatachannel = e => this.voie(e.channel); }
  async vider() { for (const m of this.glaces.splice(0)) if (m.id === this.id) await this.pc.addIceCandidate(m.c).catch(() => {}); }
  // Position par Firebase : jamais plus de deux envois en attente, sinon un réseau lent prend de plus en plus de retard.
  parRelais(k, d) { const t = performance.now(); if (t - this.dernierVif < VIF_RELAIS || (this.enVol || 0) > 1 && t - this.dernierVif < 2000) return; this.dernierVif = t; this.enVol = (this.enVol || 0) + 1; this.s.signal(this.uid, 'r', [k, d])?.finally(() => { this.enVol = Math.max(0, this.enVol - 1); }); }
  envoyer(k, d, vif) {
    if (vif && this.direct && performance.now() - this.vu > 1500) this.parRelais(k, d); // liaison directe muette : on double par Firebase, le plus récent l'emporte
    if (this.direct) { const c = vif && this.vif?.readyState === 'open' ? this.vif : this.sur; if (vif && c.bufferedAmount > 8000) return; try { c.send(JSON.stringify([k, d])); return; } catch {} }
    if (vif) { this.parRelais(k, d); return; }
    this.s.signal(this.uid, 'r', [k, d]);
  }
  fermerPc() { clearTimeout(this.garde); const pc = this.pc; this.pc = this.sur = this.vif = null; if (pc) { pc.onconnectionstatechange = pc.onicecandidate = null; try { pc.close(); } catch {} } }
  fermer() { this.fini = true; this.fermerPc(); }
}

export class Salon {
  // Crée une partie dont on est l'hôte.
  static async creer(jeu, reglages, voiture) {
    if (!compte.moi) throw clair('Connectez-vous d’abord.'); const D = compte.D;
    try { const v = localStorage.getItem('compte.salon'); if (v && (await compte.lire(`salons/${v}/hote`)) === compte.moi.uid) await D.remove(compte.ref('salons/' + v)); } catch {}
    for (let i = 0; i < 6; i++) {
      const code = codeNeuf(); if (await compte.lire('salons/' + code + '/hote')) continue;
      await D.set(compte.ref('salons/' + code), { hote: compte.moi.uid, jeu, etat: 'attente', partie: 0, t: D.serverTimestamp(), reglages: JSON.stringify(reglages || {}) });
      try { localStorage.setItem('compte.salon', code); } catch {}
      const s = new Salon(code); try { await s.entrer(voiture); } catch (e) { s.quitter(); throw e; } return s;
    }
    throw clair('Impossible de créer la partie. Réessayez.');
  }
  static async rejoindre(code, jeu, voiture) {
    code = String(code).trim().toUpperCase(); if (!compte.moi) throw clair('Connectez-vous d’abord.'); if (!/^[A-Z2-9]{5}$/.test(code)) throw clair('Un code compte 5 lettres ou chiffres.');
    const v = await compte.lire('salons/' + code); if (!v) throw clair('Cette partie n’existe pas ou est terminée.'); if (jeu && v.jeu !== jeu) throw Object.assign(clair('Cette partie est sur l’autre jeu.'), { jeu: v.jeu });
    const s = new Salon(code); try { await s.entrer(voiture); } catch (e) { s.fermer(); throw e; } return s;
  }
  constructor(code) { this.code = code; this.moi = compte.moi.uid; this.abonnes = {}; this.liens = new Map(); this.joueurs = []; this.etat = 'attente'; this.reglages = {}; this.arrets = []; this.statuts = new Map(); this.decal = 0; this.mesures = []; this.relaisSeul = compte.relaisSeul || /[?&]relais\b/.test(location.search); }
  on(n, f) { (this.abonnes[n] ||= new Set()).add(f); return () => this.abonnes[n].delete(f); }
  emet(n, ...a) { for (const f of [...this.abonnes[n] || []]) try { f(...a); } catch (e) { console.error(e); } }
  ref(p = '') { return compte.ref(`salons/${this.code}${p && '/' + p}`); }
  get suisHote() { return this.hote === this.moi; }
  joueur(uid) { return this.joueurs.find(j => j.uid === uid); }

  async entrer(voiture) {
    const D = compte.D, v = await compte.lire('salons/' + this.code); if (!v) throw clair('Cette partie n’existe pas ou est terminée.'); this.hote = v.hote; this.jeu = v.jeu; const n = PLACES[v.jeu];
    const occ = v.joueurs || {}; let p = Object.keys(occ).find(k => occ[k].uid === this.moi);
    const fiche = { uid: this.moi, nom: compte.moi.nom, en: true, pret: 0, ...(voiture ? { voiture } : {}) };
    if (p === undefined) {
      if (v.etat !== 'attente') throw clair('La partie est déjà lancée. Rejoignez-la à la prochaine manche.');
      for (let i = 0; i < n && p === undefined; i++) { if (occ[i]) continue; const r = await D.runTransaction(this.ref('joueurs/' + i), o => o ? undefined : fiche, { applyLocally: false }).catch(() => null); if (r?.committed && r.snapshot.val()?.uid === this.moi) p = i; }
      if (p === undefined) throw clair(`La partie est complète (${n} joueurs).`);
    } else await D.set(this.ref('joueurs/' + p), fiche);
    this.place = +p;
    const ici = () => { const r = this.ref(`joueurs/${this.place}/en`); D.onDisconnect(r).set(false).catch(() => {}); D.set(r, true).catch(() => {}); }; let debut = true;
    this.arrets.push(D.onValue(compte.ref('.info/connected'), s => { if (s.val() && !this.ferme) ici(); }));
    const boite = compte.ref(`signaux/${this.code}/${this.moi}`); await D.remove(boite).catch(() => {});
    this.arrets.push(D.onChildAdded(boite, s => { const m = s.val(); D.remove(s.ref).catch(() => {}); let d; try { d = JSON.parse(m.d); } catch { return; } if (!this.joueur(m.de)) { if (!this.liens.has(m.de)) this.tot = [...(this.tot || []).slice(-60), [m, d]]; return; } this.traite(m, d); }));
    await new Promise((ok, non) => { this.arrets.push(D.onValue(this.ref(), s => { this.maj(s.val()); if (debut) { debut = false; ok(); } }, e => { debut ? non(e) : this.emet('fini', 'La connexion à la partie est perdue.'); })); });
    this.battement = setInterval(() => this.ping(), PING);
  }
  traite(m, d) { if (m.k === 'r') this.recu(m.de, d[0], d[1]); else this.liens.get(m.de)?.signal(m.k, d); }
  maj(v) {
    if (this.ferme) return;
    if (!v) { this.fermer(); this.emet('fini', 'L’hôte a fermé la partie.'); return; }
    const avant = this.etat, pa = this.partie; this.etat = v.etat; this.partie = v.partie || 0; this.depart = v.depart || null; if (v.reglages !== this.brut) { this.brut = v.reglages; try { this.reglages = JSON.parse(v.reglages) || {}; } catch {} }
    const L = Object.entries(v.joueurs || {}).map(([p, j]) => ({ ...j, place: +p })).sort((a, b) => a.place - b.place), anciens = this.joueurs; this.joueurs = L;
    if (!L.some(j => j.uid === this.moi)) { this.fermer(); this.emet('fini', 'L’hôte vous a retiré de la partie.'); return; }
    for (const j of L) if (j.uid !== this.moi) { if (!this.liens.has(j.uid)) this.liens.set(j.uid, new Lien(this, j.uid)); this.statut(j.uid, j.en === false && !this.liens.get(j.uid).direct ? 'offline' : 'online'); }
    for (const j of anciens) if (j.uid !== this.moi && !L.some(q => q.uid === j.uid)) { this.liens.get(j.uid)?.fermer(); this.liens.delete(j.uid); this.statut(j.uid, 'left'); this.statuts.delete(j.uid); }
    if (this.tot) { const t = this.tot; this.tot = null; for (const x of t) if (this.joueur(x[0].de)) this.traite(...x); }
    this.emet('change'); if (avant !== this.etat || pa !== this.partie) this.emet('etat', this.etat, avant);
  }
  statut(uid, st) { if (this.statuts.get(uid) === st) return; const n = !this.statuts.has(uid); this.statuts.set(uid, st); if (!n || st !== 'online') this.emet('statut', uid, st); }

  // ---------- Messages ----------
  signal(uid, k, d) { if (this.ferme) return; return compte.D.set(compte.D.push(compte.ref(`signaux/${this.code}/${uid}`)), { de: this.moi, k, d: JSON.stringify(d) }).catch(e => console.warn('envoi', k, e?.code || e)); }
  envoyer(uid, k, d, vif = false) { this.liens.get(uid)?.envoyer(k, d, vif); }
  tous(k, d, vif = false) { for (const l of this.liens.values()) l.envoyer(k, d, vif); }
  recu(uid, k, d) {
    const l = this.liens.get(uid); if (!l || this.ferme) return; const t = performance.now(); l.vu = t; if (this.statuts.get(uid) !== 'online') this.statut(uid, 'online');
    if (k === 'ping') { l.envoyer('pong', [d, this.suisHote ? t : 0]); return; }
    if (k === 'pong') { const r = t - d[0]; const R = l.rtts ||= []; R.push(r); if (R.length > 7) R.shift(); l.rtt = [...R].sort((a, b) => a - b)[R.length >> 1]; /* médiane : un seul aller-retour lent ne compte pas */ if (uid === this.hote) this.cale(r, d[1] + r / 2 - t); return; }
    this.emet('message', uid, k, d);
  }
  // Heure commune : celle de l'hôte. On garde la mesure dont l'aller-retour a été le plus court.
  // Une nouvelle estimation ne fait jamais sauter l'heure : on y glisse (30 ms par seconde), sauf au tout début ou si l'écart est énorme.
  cale(r, dec) { this.mesures.push([r, dec]); if (this.mesures.length > 40) this.mesures.shift(); this.heure(); this.but = this.mesures.reduce((a, b) => b[0] < a[0] ? b : a)[1]; if (this.mesures.length < 6 || Math.abs(this.but - this.decal) > 1500) this.decal = this.but; this.calee = true; }
  heure() { const t = performance.now(); if (this.suisHote) return t; if (this.but !== undefined) { const m = Math.max(0, t - (this.vuH || t)) * .03, e = this.but - this.decal; this.decal += Math.max(-m, Math.min(m, e)); } this.vuH = t; return t + this.decal; }
  ping() { const t = performance.now(); for (const l of this.liens.values()) { l.envoyer('ping', t, false); const j = this.joueur(l.uid); if (t - l.vu > 9000) this.statut(l.uid, j?.en === false ? 'offline' : 'unstable'); } }
  retard(uid) { return this.liens.get(uid)?.rtt || 0; }

  // ---------- Actions ----------
  regler(o) { if (!this.suisHote) return; Object.assign(this.reglages, o); return compte.D.set(this.ref('reglages'), JSON.stringify(this.reglages)); }
  // L'hôte lance : chacun charge, dit qu'il est prêt, puis l'hôte donne le départ à une heure commune.
  lancer(depart) { return compte.D.update(this.ref(), { etat: 'charge', partie: (this.partie || 0) + 1, depart: JSON.stringify(depart || {}) }); }
  changer(etat) { if (this.suisHote) return compte.D.set(this.ref('etat'), etat); }
  pret(n = this.partie) { return compte.D.set(this.ref(`joueurs/${this.place}/pret`), n); }
  habiller(voiture) { return compte.D.set(this.ref(`joueurs/${this.place}/voiture`), voiture); }
  retirer(uid) { const j = this.joueur(uid); if (this.suisHote && j) return compte.D.remove(this.ref('joueurs/' + j.place)); }
  async quitter() {
    if (this.ferme) return; const D = compte.D, h = this.suisHote, p = this.place; this.fermer();
    if (p !== undefined) D.onDisconnect(this.ref(`joueurs/${p}/en`)).cancel().catch(() => {});
    try { if (h) { await D.remove(this.ref()); localStorage.removeItem('compte.salon'); } else if (p !== undefined) await D.remove(this.ref('joueurs/' + p)); await D.remove(compte.ref(`signaux/${this.code}/${this.moi}`)); } catch (e) { console.warn('quitter', e?.code || e); }
  }
  fermer() { this.ferme = true; clearInterval(this.battement); this.arrets.splice(0).forEach(f => f()); for (const l of this.liens.values()) l.fermer(); this.liens.clear(); }
}

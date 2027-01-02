// panneau.js — Fenêtre commune aux deux jeux et à l'accueil : compte, amis, partie en ligne.
import { compte } from './compte.js';
import { Salon, PLACES } from './salon.js';

const NOMS = { gt3: 'GT3 Challenge', bataille: 'Champ de bataille' }, PAGES = { gt3: 'gt3.html', bataille: 'champ-de-bataille.html' };
const PISTES = { spa: 'Spa-Francorchamps', silverstone: 'Silverstone', ricard: 'Paul Ricard', magnycours: 'Magny-Cours', monza: 'Monza', nordschleife: 'Nürburgring', lemans: 'Le Mans' };
const NAVALES = { pharaon: 'Le Pharaon du Nil', athenes: 'Athènes, maîtresse des mers', gorm: 'Le Roi du Danemark', corsaire: 'Le Corsaire du Roi' };
const OU = { gt3: 'joue à GT3 Challenge', bataille: 'joue à Champ de bataille', accueil: 'en ligne' };
const e = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const tps = t => `${t / 60 | 0}:${(t % 60).toFixed(3).padStart(6, '0')}`;
const lis = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

const CSS = `
.cp{--f:#f4f3ef;--t:#14171a;--m:#5b6167;--l:#d3d1ca;--b:#e7e5de;--a:#c92018;--at:#fff;--s:#14171a;--st:#fff;font:500 18px/1.35 "Saira Condensed","Avenir Next Condensed","Arial Narrow",sans-serif;color:var(--t);-webkit-tap-highlight-color:transparent}
.cp.bataille{--f:#241c12;--t:#f4ead6;--m:#c9b996;--l:#4b3d28;--b:#3a2e1d;--a:#e9b949;--at:#241a0c;--s:#f4ead6;--st:#241a0c;font:500 16px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.cp *{box-sizing:border-box;min-width:0}.cp [hidden]{display:none!important}
.cp button,.cp input{font:inherit;color:inherit;border:0;border-radius:0;margin:0}.cp button{cursor:pointer;touch-action:manipulation}
.cp :focus-visible{outline:3px solid var(--a);outline-offset:2px}
.cp-fond{position:fixed;inset:0;z-index:90;background:rgba(8,10,12,.62);display:flex;justify-content:flex-end}
.cp-pan{width:min(620px,100%);height:100%;background:var(--f);display:flex;flex-direction:column;user-select:none;-webkit-user-select:none}
.cp-tete{display:flex;align-items:center;gap:4px;padding:max(14px,env(safe-area-inset-top)) max(20px,env(safe-area-inset-right)) 0 20px;border-bottom:3px solid var(--t)}
.cp-tete button{background:none;min-height:50px;padding:0 16px;font-weight:700;color:var(--m)}.cp-tete .on{background:var(--s);color:var(--st)}.cp-tete .x{margin-left:auto;color:var(--t);font-size:1.05em}
.cp-corps{flex:1;overflow-y:auto;touch-action:pan-y;-webkit-overflow-scrolling:touch;padding:22px max(24px,env(safe-area-inset-right)) max(26px,env(safe-area-inset-bottom)) 24px;display:flex;flex-direction:column;gap:20px}
.cp h2{margin:0;font-size:1.75em;line-height:1.05;font-weight:700;overflow-wrap:anywhere}.cp h3{margin:0 0 7px;font-size:1.05em;font-weight:700}.cp p{margin:0}.cp .n{color:var(--m);font-size:.92em}
.cp .b{min-height:48px;padding:0 20px;background:var(--b);font-weight:700}.cp .b.g{background:var(--a);color:var(--at);min-height:56px;font-size:1.15em}.cp .b.p{min-height:44px;padding:0 14px;font-size:.94em}.cp .b:active{filter:brightness(.88)}.cp .b:disabled{opacity:.5;cursor:default}
.cp .r{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.cp .r .f{flex:1 1 130px}
.cp form{display:flex;flex-direction:column;gap:14px}.cp label{display:flex;flex-direction:column;gap:5px;font-weight:700}
.cp input{width:100%;min-height:50px;padding:0 14px;background:var(--b);border-bottom:2px solid var(--m);font-weight:500;font-size:max(17px,1em);user-select:text;-webkit-user-select:text}
.cp .err{color:#b3140d;font-weight:700}.cp.bataille .err{color:#ff9d85}.cp .err:empty{display:none}
.cp ul{list-style:none;margin:0;padding:0;border-top:1px solid var(--l)}.cp li{display:flex;gap:8px;align-items:center;min-height:56px;padding:6px 0;border-bottom:1px solid var(--l)}.cp li>div{flex:1;line-height:1.2;overflow-wrap:anywhere}.cp li b{display:block;font-weight:700}.cp li span{color:var(--m);font-size:.9em}
.cp li time{font-variant-numeric:tabular-nums;font-weight:700}
.cp i.pt{width:11px;height:11px;border-radius:50%;background:var(--l);flex:none}.cp i.pt.o{background:#2c9a4b}.cp i.pt.w{background:#d99a1c}
.cp .seg{display:flex;gap:4px;flex-wrap:wrap}.cp .seg button{flex:1 1 auto;min-height:44px;padding:0 12px;background:var(--b);font-weight:600;white-space:nowrap}.cp .seg .on{background:var(--s);color:var(--st)}
.cp .code{font-size:2.5em;font-weight:700;letter-spacing:.14em;line-height:1;font-variant-numeric:tabular-nums;user-select:text;-webkit-user-select:text}
.cp dl{display:grid;grid-template-columns:auto 1fr;gap:4px 16px;margin:0}.cp dt{color:var(--m)}.cp dd{margin:0;font-weight:700}
.cp-avis{position:fixed;z-index:95;left:50%;top:max(64px,env(safe-area-inset-top));transform:translateX(-50%);width:min(440px,calc(100% - 24px));background:var(--f);padding:14px 16px;display:flex;flex-direction:column;gap:10px;box-shadow:0 8px 30px rgba(0,0,0,.45)}
.cp-btn{display:inline-flex;align-items:center;gap:9px;min-height:44px;padding:0 16px;background:var(--s);color:var(--st)!important;font-weight:700!important;max-width:230px}.cp-btn span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cp-btn em{font-style:normal;background:var(--a);color:var(--at);min-width:22px;height:22px;line-height:22px;text-align:center;border-radius:11px;font-size:14px;padding:0 6px}
@media(max-width:480px){.cp-tete{padding-left:8px;padding-right:8px}.cp-tete button{padding:0 11px}.cp-corps{padding-left:16px;padding-right:16px}}
`;

export class Panneau {
  // jeu : 'gt3', 'bataille' ou null (accueil). o.reglages(salon) : [{ k, l, opts: [[valeur, texte]], note }] ; o.defauts ; o.voiture() ;
  // o.depart(salon, depart) : lancé chez tout le monde quand l'hôte démarre ; o.occupe() : vrai pendant une partie.
  constructor(jeu, o = {}) {
    this.jeu = jeu; this.o = o; this.onglet = 'profil'; this.mode = 'entrer'; this.salon = null; this.dit = '';
    if (!document.getElementById('cp-css')) { const s = document.createElement('style'); s.id = 'cp-css'; s.textContent = CSS; document.head.append(s); }
    this.el = document.createElement('div'); this.el.className = 'cp ' + (jeu || 'gt3'); this.el.hidden = true;
    this.el.innerHTML = `<div class="cp-fond"><div class="cp-pan" role="dialog" aria-modal="true" aria-label="Compte et jeu en ligne"><div class="cp-tete"></div><div class="cp-corps"></div></div></div>`;
    this.tete = this.el.querySelector('.cp-tete'); this.corps = this.el.querySelector('.cp-corps');
    this.el.addEventListener('click', ev => { if (ev.target.classList.contains('cp-fond')) return this.fermer(); const b = ev.target.closest('button'); if (b) this.clic(b); });
    this.el.addEventListener('submit', ev => { ev.preventDefault(); this.envoi(ev.target); });
    for (const t of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'wheel', 'touchstart', 'touchmove']) this.el.addEventListener(t, ev => { ev.stopPropagation(); if (ev.key === 'Escape' && t === 'keydown') this.fermer(); });
    this.el.addEventListener('pointerdown', () => { this.doigt = true; clearTimeout(this.lache); this.lache = setTimeout(leve, 4000); }, true); const leve = () => { if (!this.doigt) return; clearTimeout(this.lache); this.lache = setTimeout(() => { this.doigt = false; if (this.apres) { this.apres = false; this.rafraichir(); } }, 60); }; for (const t of ['pointerup', 'pointercancel']) addEventListener(t, leve, true);
    this.avis = document.createElement('div'); this.avis.className = 'cp ' + (jeu || 'gt3'); document.body.append(this.el, this.avis); compte.page = jeu || 'accueil'; compte.presence();
    for (const n of ['change', 'amis', 'sauvegardes']) compte.on(n, () => this.rafraichir());
    compte.on('sorti', () => { this.salon?.fermer(); this.salon = null; });
    compte.on('invitation', i => this.invite(i));
    for (const i of compte.invitations.values()) this.invite(i);
  }
  // Bouton à poser dans la page : pseudo du joueur, et nombre de demandes en attente.
  bouton() { const b = document.createElement('button'); b.type = 'button'; b.className = 'cp-btn'; const s = document.createElement('span'), d = document.createElement('div'); d.className = 'cp ' + (this.jeu || 'gt3'); b.append(s); d.append(b); b.onclick = () => this.ouvrir(compte.moi && compte.demandes.size ? 'amis' : 'profil'); (this.boutons ||= []).push(b); this.peindreBoutons(); return d; }
  peindreBoutons() { for (const b of this.boutons || []) { const n = compte.demandes.size + compte.invitations.size; b.firstChild.textContent = compte.moi ? compte.moi.nom : 'Se connecter'; b.querySelector('em')?.remove(); if (compte.moi && n) { const m = document.createElement('em'); m.textContent = n; m.title = 'demandes et invitations'; b.append(m); } } }
  get ouvert() { return !this.el.hidden; }
  ouvrir(onglet = this.onglet) { this.onglet = onglet; this.dit = ''; const h = document.fullscreenElement && document.fullscreenElement !== document.documentElement ? document.fullscreenElement : document.body; if (this.el.parentNode !== h) h.append(this.el); this.el.hidden = false; this.rendre(); }
  fermer() { this.el.hidden = true; document.activeElement?.blur?.(); this.o.ferme?.(); }

  // jamais de changement sous le doigt : un bouton redessiné entre l'appui et le relâchement perdrait l'appui
  rafraichir() { this.peindreBoutons(); if (!this.ouvert) return; if (this.doigt) { this.apres = true; return; } const f = document.activeElement; if (f && f.tagName === 'INPUT' && this.corps.contains(f) && !this.salon) { this.attend = true; return; } this.rendre(); }
  rendre() {
    this.attend = false; const y = this.corps.scrollTop, champs = [...this.corps.querySelectorAll('input')].map(i => [i.name, i.value]);
    const T = compte.moi ? [['profil', 'Compte'], ['amis', 'Amis' + (compte.demandes.size ? ` (${compte.demandes.size})` : '')], ['ligne', 'En ligne']] : [['profil', 'Compte'], ['ligne', 'En ligne']];
    const tete = T.map(([k, l]) => `<button data-c="onglet" data-v="${k}" class="${this.onglet === k ? 'on' : ''}">${l}</button>`).join('') + '<button class="x" data-c="fermer">Fermer</button>'; if (tete !== this.teteH) this.tete.innerHTML = this.teteH = tete;
    const corps = !compte.disponible ? '<h2>Bientôt disponible</h2><p>Les comptes et le mode en ligne ne sont pas encore ouverts sur ce site.</p>' : !compte.moi ? this.vueEntrer() : this.onglet === 'amis' ? this.vueAmis() : this.onglet === 'ligne' ? this.salon ? this.vueSalon() : this.vueLigne() : this.vueProfil();
    if (corps === this.corpsH && !champs.length) { for (const b of this.corps.querySelectorAll('button[data-fige]')) { b.disabled = false; delete b.dataset.fige; } return; } this.corpsH = corps; this.corps.innerHTML = corps;
    for (const [n, v] of champs) { const i = this.corps.querySelector(`input[name="${n}"]`); if (i && !i.value) i.value = v; } this.corps.scrollTop = y;
  }
  vueEntrer() {
    const c = this.mode === 'creer';
    return `<h2>${c ? 'Créer un compte' : 'Se connecter'}</h2><p>${this.onglet === 'ligne' ? 'Il faut un compte pour jouer avec d’autres personnes. ' : ''}Votre compte garde vos records, vos fantômes, vos voitures et vos campagnes, sur tous vos appareils.</p>
<form data-f="entrer"><label>Pseudo<input name="pseudo" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="16" required></label><label>Mot de passe<input name="mdp" type="password" autocomplete="${c ? 'new-password' : 'current-password'}" minlength="6" required></label>
<p class="err" role="alert">${e(this.dit)}</p><button class="b g" type="submit">${c ? 'Créer mon compte' : 'Me connecter'}</button></form>
${c ? '<p class="n">Notez bien votre mot de passe : sans adresse e-mail, il ne peut pas être récupéré. Choisissez-en un que vous n’utilisez nulle part ailleurs. Les parties déjà jouées sur cet appareil seront ajoutées au compte.</p>' : ''}<div><button class="b" data-c="mode">${c ? 'J’ai déjà un compte' : 'Créer un compte'}</button></div>`;
  }
  vueProfil() {
    const B = this.campagnes(), attente = compte.sales().length;
    const li = (a, b, d) => `<li><div><b>${e(a)}</b>${b ? `<span>${e(b)}</span>` : ''}</div>${d || ''}</li>`;
    return `<div class="r"><h2 class="f">${e(compte.moi.nom)}</h2><button class="b p" data-c="sortir">Se déconnecter</button></div><p class="err" role="alert">${e(this.dit)}</p><p class="n">${!compte.enLigne ? 'Hors connexion : tout sera enregistré au retour d’Internet.' : attente ? 'Enregistrement en cours…' : 'Tout est enregistré dans votre compte.'}</p>
${this.garage('gt3', 'GT3', li)}${this.garage('hyper', 'Hypercar', li)}
<section><h3>Campagnes de Champ de bataille</h3>${B.length ? `<ul>${B.map(([n, a, b]) => li(n, a === b ? 'Terminée, vous pouvez rejouer chaque bataille' : `En cours : ${a} bataille${a > 1 ? 's' : ''} gagnée${a > 1 ? 's' : ''} sur ${b}`)).join('')}</ul>` : '<p class="n">Aucune campagne commencée.</p>'}</section>`;
  }
  // records et campagnes d'une des deux voitures
  garage(v, nom, li) {
    const r = lis(v + '.records') || {}, P = lis(v + '.palmares') || [], c = lis(v + '.campagne'), pistes = Object.keys(PISTES).filter(k => r[k]), cours = c?.on && c.round < c.ids.length;
    return `<section><h3>Records en ${nom}</h3>${pistes.length ? `<ul>${pistes.map(k => li(PISTES[k], lis(`${v}.fantome.${k}`) ? 'Fantôme enregistré' : '', `<time>${tps(r[k])}</time>`)).join('')}</ul>` : '<p class="n">Aucun tour valide pour l’instant.</p>'}</section>
<section><h3>Campagnes en ${nom}</h3>${cours || P.length ? `<ul>${cours ? li('Campagne en cours', `Manche ${c.round + 1} sur ${c.ids.length}`) : ''}${P.slice().reverse().slice(0, 8).map(q => li(q.pos === 1 ? 'Terminée : champion' : `Terminée : ${q.pos}e place`, `${new Date(q.t).toLocaleDateString('fr-FR')}, difficulté ${q.niveau}, ${q.pts} points`)).join('')}</ul>` : '<p class="n">Aucune campagne commencée.</p>'}</section>`;
  }
  campagnes() { const L = [], c = lis('bataille.campagne'), n = lis('bataille.naval'), g = s => s.filter(x => x > 0).length; if (Array.isArray(c?.stars)) L.push(['Campagne terrestre', g(c.stars), c.stars.length]); for (const [k, p] of Object.entries(n?.camps || {})) if (Array.isArray(p?.stars)) L.push([NAVALES[k] || 'Campagne navale', g(p.stars), p.stars.length]); if (Array.isArray(n?.qin?.stars)) L.push(['Le Premier Empereur', g(n.qin.stars), n.qin.stars.length]); return L; }
  vueAmis() {
    const A = [...compte.amis.values()].sort((a, b) => !!b.ou - !!a.ou || a.nom.localeCompare(b.nom)), D = [...compte.demandes.values()];
    return `<form data-f="ami"><label>Ajouter un ami<div class="r"><input class="f" name="ami" placeholder="Son pseudo" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="16" required><button class="b" type="submit">Envoyer</button></div></label><p class="${this.bon ? 'n' : 'err'}" role="status">${e(this.dit)}</p></form>
${D.length ? `<section><h3>Demandes reçues</h3><ul>${D.map(d => `<li><div><b>${e(d.nom)}</b></div><button class="b p" data-c="refuser" data-v="${d.uid}">Refuser</button><button class="b p" data-c="accepter" data-v="${d.uid}">Accepter</button></li>`).join('')}</ul></section>` : ''}
${this.invitations()}<section><h3>Mes amis</h3>${A.length ? `<ul>${A.map(a => this.sur === a.uid ? `<li><div><b>Retirer ${e(a.nom)} ?</b></div><button class="b p" data-c="annuler">Annuler</button><button class="b p" data-c="retirer" data-v="${a.uid}">Retirer</button></li>` : `<li><i class="pt ${a.ou ? 'o' : ''}"></i><div><b>${e(a.nom)}</b><span>${a.ou ? OU[a.ou] || 'en ligne' : 'hors ligne'}</span></div>${this.salon ? `<button class="b p" data-c="inviter" data-v="${a.uid}">Inviter</button>` : ''}<button class="b p" data-c="sur" data-v="${a.uid}">Retirer</button></li>`).join('')}</ul>` : '<p class="n">Ajoutez un ami avec son pseudo. Il verra la demande sur le site et pourra l’accepter.</p>'}</section>`;
  }
  invitations() { const L = [...compte.invitations.values()]; return L.length ? `<section><h3>Invitations</h3><ul>${L.map(i => `<li><div><b>${e(i.nom)}</b><span>${NOMS[i.jeu]}</span></div><button class="b p" data-c="oublier" data-v="${i.uid}">Ignorer</button><button class="b p" data-c="venir" data-v="${i.uid}">Rejoindre</button></li>`).join('')}</ul></section>` : ''; }
  vueLigne() {
    const creer = this.jeu ? `<button class="b g" data-c="creer" data-v="${this.jeu}">Créer une partie</button><p class="n">${this.jeu === 'gt3' ? 'GT3 ou Hypercar, jusqu’à 6 voitures, avec les mêmes réglages pour tout le monde.' : 'Jusqu’à 4 joueurs, les uns contre les autres ou alliés contre les bots.'} Vous inviterez vos amis juste après.</p>` : `<div class="r"><button class="b g f" data-c="creer" data-v="gt3">Course automobile</button><button class="b g f" data-c="creer" data-v="bataille">Champ de bataille</button></div>`;
    return `<h2>Jouer en ligne</h2><p class="err" role="alert">${e(this.dit)}</p>${this.invitations()}<section style="display:grid;gap:8px">${creer}</section><form data-f="code"><label>Rejoindre avec un code<div class="r"><input class="f" name="code" placeholder="5 lettres ou chiffres" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="5" required><button class="b" type="submit">Rejoindre</button></div></label></form>`;
  }
  vueSalon() {
    const s = this.salon, h = s.suisHote, R = this.o.reglages?.(s) || [], A = [...compte.amis.values()].filter(a => a.ou && !s.joueur(a.uid)), n = s.joueurs.length, libre = PLACES[s.jeu] - n, att = s.etat === 'attente';
    return `<div><h3>Code de la partie</h3><div class="r"><span class="code f">${s.code}</span>${navigator.share || navigator.clipboard ? '<button class="b p" data-c="partager">Partager le lien</button>' : ''}</div></div><p class="err" role="alert">${e(this.dit)}</p>
<section><h3>Joueurs : ${n} sur ${PLACES[s.jeu]}</h3><ul>${s.joueurs.map(j => { const l = s.liens.get(j.uid), st = s.statuts.get(j.uid), lien = j.uid === s.moi ? 'vous' : st === 'offline' ? 'déconnecté' : !l?.direct ? 'connecté par le relais' : l.rtt ? `connexion directe, ${Math.max(1, Math.round(l.rtt))} ms` : 'connecté'; return `<li><i class="pt ${j.uid === s.moi || st === 'online' && l?.direct ? 'o' : st === 'offline' ? '' : 'w'}"></i><div><b>${e(j.nom)}${j.uid === s.hote ? ' (hôte)' : ''}</b><span>${lien}</span></div>${h && j.uid !== s.moi ? `<button class="b p" data-c="exclure" data-v="${j.uid}">Retirer</button>` : ''}</li>`; }).join('')}</ul></section>
${libre > 0 ? `<section><h3>Inviter un ami</h3>${A.length ? `<ul>${A.map(a => `<li><i class="pt o"></i><div><b>${e(a.nom)}</b><span>${OU[a.ou] || 'en ligne'}</span></div><button class="b p" data-c="inviter" data-v="${a.uid}" ${this.invites?.has(a.uid) ? 'disabled' : ''}>${this.invites?.has(a.uid) ? 'Invité' : 'Inviter'}</button></li>`).join('')}</ul>` : '<p class="n">Aucun ami connecté pour l’instant. Le code ou le lien ci-dessus fonctionne aussi pour quelqu’un qui n’est pas dans vos amis.</p>'}</section>` : ''}
${h ? R.map(r => `<section><h3>${r.l}</h3><div class="seg">${r.opts.map(([v, l]) => `<button data-c="regler" data-k="${r.k}" data-v="${e(JSON.stringify(v))}" class="${s.reglages[r.k] === v ? 'on' : ''}" aria-pressed="${s.reglages[r.k] === v}">${l}</button>`).join('')}</div>${r.note ? `<p class="n" style="margin-top:6px">${r.note}</p>` : ''}</section>`).join('') : `<section><h3>Réglages choisis par l’hôte</h3><dl>${R.map(r => `<dt>${r.l}</dt><dd>${(r.opts.find(x => x[0] === s.reglages[r.k]) || ['', '–'])[1]}</dd>`).join('')}</dl></section>`}
<div class="r">${h ? `<button class="b g f" data-c="lancer" ${n < 2 || !att && !this.o.relance?.() ? 'disabled' : ''}>${n < 2 ? 'En attente d’un autre joueur' : 'Lancer la partie'}</button>` : `<p class="f"><b>${att ? 'L’hôte va lancer la partie.' : 'Une manche est en cours. Vous jouerez la suivante.'}</b></p>`}<button class="b" data-c="quitter">Quitter la partie</button></div>`;
  }

  async envoi(f) {
    const v = Object.fromEntries(new FormData(f)), b = f.querySelector('[type=submit]'); if (b.disabled) return; b.disabled = true; this.dit = ''; this.bon = false; document.activeElement?.blur?.();
    try {
      if (f.dataset.f === 'entrer') { await compte[this.mode === 'creer' ? 'inscrire' : 'connecter'](v.pseudo, v.mdp); f.reset(); if (this.o.entre) await this.o.entre(); if (this.suite) { const c = this.suite; this.suite = null; await this.rejoindre(c); } }
      if (f.dataset.f === 'ami') { this.dit = await compte.demander(v.ami); this.bon = true; f.reset(); }
      if (f.dataset.f === 'code') await this.rejoindre(v.code);
    } catch (x) { this.dit = x.message; } b.disabled = false; this.rendre();
  }
  async clic(b) {
    const d = b.dataset; if (!d.c || b.disabled) return; const seul = /^(sortir|creer|venir|lancer|quitter|accepter|refuser|retirer|inviter|exclure)$/.test(d.c); if (seul) { b.disabled = true; b.dataset.fige = 1; }
    if (d.c !== 'regler') { this.dit = ''; this.bon = false; }
    try {
      switch (d.c) {
        case 'onglet': this.onglet = d.v; this.sur = null; this.corps.scrollTop = 0; break;
        case 'fermer': this.fermer(); return;
        case 'mode': this.mode = this.mode === 'creer' ? 'entrer' : 'creer'; break;
        case 'sortir': if (this.salon) await this.quitter(); await compte.sortir(); if (this.jeu) { location.reload(); return; } break;
        case 'accepter': await compte.accepter(d.v); break;
        case 'refuser': await compte.refuser(d.v); break;
        case 'sur': this.sur = d.v; break;
        case 'annuler': this.sur = null; break;
        case 'retirer': await compte.retirer(d.v); this.sur = null; break;
        case 'oublier': await compte.oublier(d.v); break;
        case 'venir': { const i = compte.invitations.get(d.v); if (i) { await compte.oublier(d.v); await this.rejoindre(i.salon, i.jeu); } break; }
        case 'creer': if (d.v !== this.jeu) { location.href = PAGES[d.v] + '?salon=nouveau'; return; } await this.creer(); break;
        case 'inviter': await compte.inviter(d.v, this.salon.code, this.jeu); (this.invites ||= new Set()).add(d.v); setTimeout(() => { this.invites.delete(d.v); this.rafraichir(); }, 20000); break;
        case 'exclure': await this.salon.retirer(d.v); break;
        case 'regler': await this.salon.regler({ [d.k]: JSON.parse(d.v) }); break;
        case 'partager': { const url = new URL(PAGES[this.jeu], location.href); url.search = '?salon=' + this.salon.code; if (navigator.share) await navigator.share({ title: NOMS[this.jeu], url: url.href }).catch(() => {}); else { await navigator.clipboard.writeText(url.href); b.textContent = 'Lien copié'; return; } break; }
        case 'lancer': await this.salon.lancer(this.o.preparer?.(this.salon)); return;
        case 'quitter': await this.quitter(); break;
      }
    } catch (x) { console.warn(x); this.dit = x.clair ? x.message : 'Cela n’a pas marché. Vérifiez la connexion, puis réessayez.'; } b.disabled = false; this.rendre();
  }
  async creer() { this.brancher(await Salon.creer(this.jeu, this.o.defauts?.() || {}, this.o.voiture?.())); this.onglet = 'ligne'; }
  async rejoindre(code, jeu) {
    code = String(code).trim().toUpperCase(); if (jeu && jeu !== this.jeu) { location.href = PAGES[jeu] + '?salon=' + code; return; } if (this.o.occupe?.()) await this.o.arreter?.(); if (this.salon) await this.quitter();
    try { this.brancher(await Salon.rejoindre(code, this.jeu || 'aucun', this.o.voiture?.())); this.onglet = 'ligne'; } catch (x) { if (x.jeu) { location.href = PAGES[x.jeu] + '?salon=' + code; return; } throw x; }
  }
  brancher(s) {
    this.salon = s; this.invites = new Set(); let faite = s.etat === 'attente' ? s.partie : -1;
    const etat = () => { if (s.etat === 'charge' && s.partie !== faite) { faite = s.partie; this.fermer(); let d = {}; try { d = JSON.parse(s.depart) || {}; } catch {} this.o.depart(s, d); } };
    s.on('change', () => this.rafraichir()); s.on('liens', () => this.rafraichir()); s.on('statut', () => this.rafraichir()); s.on('etat', etat);
    s.on('fini', m => { if (this.salon === s) this.salon = null; this.o.fini?.(m); this.dit = m; if (!this.o.occupe?.()) { this.ouvrir('ligne'); this.dit = m; this.rendre(); } });
    if (s.etat === 'charge') { faite = -1; etat(); } this.rtt = setInterval(() => { if (this.salon !== s) clearInterval(this.rtt); else if (this.ouvert && this.onglet === 'ligne') this.rafraichir(); }, 3000);
  }
  async quitter() { const s = this.salon; this.salon = null; if (s) await s.quitter(); }
  // Lien d'invitation : ?salon=CODE (ou « nouveau » depuis l'accueil)
  async adresse() {
    const u = new URL(location.href), c = u.searchParams.get('salon'); if (!c) return false; u.searchParams.delete('salon'); history.replaceState(null, '', u); if (!compte.disponible) return false;
    if (!compte.moi) { this.suite = c === 'nouveau' ? null : c; this.mode = 'creer'; this.ouvrir('ligne'); return true; }
    let m = ''; try { if (c === 'nouveau') await this.creer(); else await this.rejoindre(c); } catch (x) { m = x.clair ? x.message : 'Impossible de rejoindre la partie.'; } if (!this.o.occupe?.() || m) { this.ouvrir('ligne'); this.dit = m; this.rendre(); } return true;
  }
  invite(i) {
    if (compte.heure() - i.t > 300000 || this.salon?.code === i.salon) return; const d = document.createElement('div'); d.className = 'cp-avis'; d.setAttribute('role', 'status');
    d.innerHTML = `<p><b>${e(i.nom)}</b> vous invite sur ${NOMS[i.jeu]}.</p><div class="r"><button class="b p f">Plus tard</button><button class="b p f" style="background:var(--a);color:var(--at)">Rejoindre</button></div>`; const [non, oui] = d.querySelectorAll('button'); const h = document.fullscreenElement && document.fullscreenElement !== document.documentElement ? document.fullscreenElement : document.body; if (this.avis.parentNode !== h) h.append(this.avis);
    this.avis.replaceChildren(d); const t = setTimeout(() => d.remove(), 25000); non.onclick = () => { clearTimeout(t); d.remove(); };
    oui.onclick = async () => { clearTimeout(t); d.remove(); compte.oublier(i.uid); let m = ''; try { await this.rejoindre(i.salon, i.jeu); } catch (x) { m = x.clair ? x.message : 'Impossible de rejoindre la partie.'; } this.ouvrir('ligne'); if (m) { this.dit = m; this.rendre(); } };
  }
}

// navgame.js — Mode « Batailles navales » : écrans, chantier naval, placement, combat, cinématiques.
// Mode solo, autonome : il ne touche ni à la campagne terrestre ni au multijoueur.
// Sécurité : aucun texte venant d'un joueur n'est affiché ici ; tout passe quand même par textContent.

import { SHIPS, CIVS, TROOPS, WEAPONS, ERAS, LEVELS, ROSTERS, DOCTRINES, NAV_DIFF, STANCES, unlockedShips, isColossus } from './navdata.js';
import * as N from './navsim.js';
import { createNavRenderer, shipCard, CINES, prepareShot, drawShot } from './navart.js';
import { NAVAL_CAMPAIGNS, campaignById, CAMP_DIFF, freshProgress, cleanProgress, levelOpenIn, nodeStateIn, buyNode, resetNodes, navalEffects, recordNavalWin, BRANCH_NAMES } from './navcamp.js';
import { QIN, KINGDOMS, LAND_NODES, LAND_BRANCHES, freshQin, cleanQin, qinNavProgress, landNodeState, buyLand, resetLand, buyNav, resetNav, landEffects, landBudget, landParams, recordQinWin, qinOpen } from './qin.js';
import { strategyById } from './rules.js';

const TICK_MS = 50;
const SAVE_KEY = 'naval';
const CSS = `
.nv-root{position:absolute;inset:0;z-index:20;background:#0a1622;color:#f4ead6;overflow:hidden;font:15px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.nv-root canvas.nv-cv{position:absolute;left:0;top:0;width:100%;height:100%;touch-action:none}
.nv-top{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:6px;padding:6px 8px;box-sizing:border-box;min-height:48px;
  background:linear-gradient(rgba(6,12,20,.88),rgba(6,12,20,.4));pointer-events:none;z-index:3}
.nv-top>*{pointer-events:auto}
.nv-top.nv-nav{z-index:7}.nv-top.nv-nav~.nv-panel{padding-top:56px}
.nv-nav .nv-grow{pointer-events:none!important}
.nv-top .nv-grow{flex:1;min-width:0;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.nv-top .bt-btn{min-height:40px;padding:4px 10px}
.nv-stat{font-weight:700;white-space:nowrap;padding:0 4px}
.nv-bottom{position:absolute;left:0;right:0;bottom:0;z-index:3;background:linear-gradient(rgba(6,12,20,.6),rgba(6,12,20,.94));border-top:1px solid rgba(232,192,104,.25);padding:5px 6px;box-sizing:border-box}
.nv-cards{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.nv-cards::-webkit-scrollbar{display:none}
.nv-card{flex:0 0 auto;width:112px;border-radius:10px;background:linear-gradient(rgba(40,52,64,.95),rgba(20,28,36,.95));border:2px solid rgba(232,192,104,.18);
  padding:3px;box-sizing:border-box;cursor:pointer;text-align:center;touch-action:pan-x}
.nv-card canvas{position:static!important;display:block;width:104px;height:58px;border-radius:7px;pointer-events:none}
.nv-card .nv-nm{font-size:11.5px;line-height:1.15;height:27px;overflow:hidden;margin-top:2px}
.nv-card .nv-cost{font-size:12.5px;font-weight:700;color:#ffd866}
.nv-card.nv-sel{border-color:#ffd866;box-shadow:0 0 10px rgba(255,210,100,.5)}
.nv-card.nv-poor{opacity:.42}
.nv-info{display:flex;gap:10px;align-items:flex-start;font-size:13px;padding:2px 4px 6px;min-height:20px}
.nv-info b{color:#f3d892}
.nv-info .nv-pro{color:#a8e0a0}.nv-info .nv-con{color:#ff9c8a}
.nv-info .nv-txt{flex:1;min-width:0}
.nv-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.nv-row .bt-btn{min-height:40px;padding:4px 10px;font-size:14px}
.nv-log{position:absolute;left:8px;top:54px;max-width:min(520px,70%);z-index:2;pointer-events:none;display:flex;flex-direction:column;gap:3px}
.nv-log div{background:rgba(6,12,20,.72);border-left:3px solid #9ab;padding:3px 8px;border-radius:4px;font-size:12.5px;transition:opacity .6s}
.nv-log div.nv-t0{border-color:#4f8ff0}.nv-log div.nv-t1{border-color:#e0483a}.nv-log div.nv-imp{font-weight:700;background:rgba(40,24,8,.85);border-color:#ffd866}
.nv-panel{position:absolute;inset:0;z-index:6;display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box;background:rgba(4,8,14,.45)}
.nv-panel .bt-box{max-width:620px}
.nv-panel.nv-wide .bt-box{max-width:860px}
.nv-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px}
.nv-item{display:flex;gap:10px;align-items:center;text-align:left;border-radius:12px;border:1px solid rgba(232,192,104,.3);background:linear-gradient(rgba(60,48,34,.9),rgba(30,24,17,.9));
  padding:9px 10px;cursor:pointer;color:inherit;font:inherit;min-height:58px}
.nv-item:hover{filter:brightness(1.12)}
.nv-item[disabled]{opacity:.4;cursor:default;filter:grayscale(.6)}
.nv-item .nv-ic{font-size:26px;width:38px;text-align:center;flex:0 0 auto;font-family:Georgia,serif;color:#f3d892}
.nv-item .nv-t{font-weight:700}
.nv-item .nv-s{font-size:12px;opacity:.8}
.nv-stars{color:#ffd34a;letter-spacing:1px;font-size:13px}
.nv-cine{position:absolute;inset:0;z-index:9;background:#000}
.nv-cine canvas{position:absolute;inset:0;width:100%;height:100%}
.nv-sub{position:absolute;left:50%;bottom:9%;transform:translateX(-50%);width:min(900px,88%);text-align:center;font:italic 20px/1.45 Georgia,"Iowan Old Style",serif;
  color:#f8f0dc;text-shadow:0 2px 6px #000,0 0 2px #000;transition:opacity .9s}
.nv-ctitle{position:absolute;left:0;right:0;top:12%;text-align:center;font:700 40px Georgia,serif;color:#f3d892;letter-spacing:2px;text-shadow:0 3px 10px #000;transition:opacity 1.2s}
.nv-skip{position:absolute;right:14px;top:12px;z-index:2}
.nv-toast{position:absolute;left:50%;top:58px;transform:translateX(-50%);z-index:8;background:rgba(10,16,24,.92);border:1px solid rgba(232,192,104,.5);padding:8px 14px;border-radius:10px;pointer-events:none;transition:opacity .4s;max-width:88%;text-align:center}
.nv-brief p{white-space:pre-line}
.nv-kv{display:grid;grid-template-columns:auto 1fr;gap:3px 12px;font-size:13.5px;margin:8px 0}
.nv-kv>span:nth-child(odd){color:#e8c068}
.nv-doc{border-left:3px solid #c83a2a;padding:6px 10px;background:rgba(80,20,10,.25);border-radius:6px;font-size:13.5px;margin:8px 0}
.nv-glory{font-weight:700;color:#ffd866;margin:6px 0}
.bt-btn.nv-dim{opacity:.5}
.nv-tree{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin:6px 0}
.nv-br{display:flex;flex-direction:column;gap:5px}
.nv-brh{font-weight:700;color:#f3d892;text-align:center;padding:2px 0}
.nv-node{text-align:left;border-radius:9px;border:1px solid rgba(232,192,104,.25);background:rgba(30,26,20,.9);color:inherit;font:inherit;padding:6px 8px;cursor:pointer}
.nv-node .nv-t{font-weight:700;font-size:13.5px}.nv-node .nv-s{font-size:11.5px;opacity:.85}
.nv-node.nv-owned{background:linear-gradient(rgba(40,80,40,.9),rgba(24,50,24,.9));border-color:#7ac070}
.nv-node.nv-buyable{border:2px solid #ffd866;box-shadow:0 0 8px rgba(255,210,100,.35)}
.nv-node.nv-poor{opacity:.7}.nv-node.nv-hidden{opacity:.38}
.nv-panel.nv-wide .bt-box.nv-treebox{max-width:1100px}
.nv-res .nv-big{font:700 34px Georgia,serif;text-align:center;margin:4px 0}
@media (max-width:640px){.nv-card{width:96px}.nv-card canvas{width:88px;height:50px}.nv-sub{font-size:16px}.nv-ctitle{font-size:28px}}
`;

export function freshSave() { return { v: 1, diff: 'capitaine', stars: LEVELS.map(() => 0), seen: {}, camps: {}, qin: null }; }
export function cleanSave(s) {
  const out = freshSave();
  if (!s || typeof s !== 'object') return out;
  if (typeof s.diff === 'string' && NAV_DIFF[s.diff]) out.diff = s.diff;
  if (Array.isArray(s.stars)) for (let i = 0; i < out.stars.length; i++) { const v = Number(s.stars[i]); out.stars[i] = v >= 1 && v <= 3 ? Math.floor(v) : 0; }
  if (s.seen && typeof s.seen === 'object') for (const k of Object.keys(CINES)) if (s.seen[k] === true) out.seen[k] = true;
  if (s.camps && typeof s.camps === 'object') for (const C of NAVAL_CAMPAIGNS) if (s.camps[C.id]) out.camps[C.id] = cleanProgress(C, s.camps[C.id]);
  if (s.qin) out.qin = cleanQin(s.qin);
  return out;
}
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const btn = (label, onClick, cls = '') => { const b = el('button', 'bt-btn ' + cls, label); b.type = 'button'; b.addEventListener('click', e => { e.stopPropagation(); onClick(e); }); return b; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const starTxt = n => '★'.repeat(n) + '☆'.repeat(3 - n);

export function startNaval(host, { ctx, onExit, toggleFullscreen, playLand } = {}) {
  if (!document.getElementById('nv-css')) { const st = document.createElement('style'); st.id = 'nv-css'; st.textContent = CSS; document.head.appendChild(st); }
  const root = el('div', 'nv-root');
  host.appendChild(root);
  const canvas = el('canvas', 'nv-cv'); root.appendChild(canvas);
  const R = createNavRenderer(canvas);
  if (typeof location !== 'undefined' && /[?&]debug\b/.test(location.search)) window.__nav = { R, get B() { return B; }, camp: (id, i) => campBrief(id, i, true), play: (id, i) => setupCamp(id, i), hub: id => campHub(id), tree: id => (id === 'terre' ? landTree() : navTree(id)), get save() { return save; } };   // essais automatiques
  const top = el('div', 'nv-top'); root.appendChild(top);
  const bottom = el('div', 'nv-bottom'); root.appendChild(bottom);
  const logEl = el('div', 'nv-log'); root.appendChild(logEl);
  const toastEl = el('div', 'nv-toast'); toastEl.style.opacity = 0; root.appendChild(toastEl);
  let panelEl = null, cineEl = null;

  let save = freshSave();
  let mode = 'menu';        // menu | place | battle | result
  let B = null, game = null; // game : { li (n° de bataille, -1 = libre), avail, budget, cap, free }
  let sel = 0, selCard = null, pathMode = false, ghost = null;
  let speed = 1, paused = false, acc = 0, last = performance.now(), raf = 0, destroyed = false, hudT = 0, logSeen = 0;
  const logItems = [];
  let toastT = 0;

  function persist() { try { Promise.resolve(ctx && ctx.save && ctx.save(SAVE_KEY, save)).catch(() => {}); } catch {} }
  function toast(t, ms = 2600) { toastEl.textContent = t; toastEl.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => (toastEl.style.opacity = 0), ms); }

  // ---------- Fenêtres ----------
  function closePanel() { if (panelEl) { panelEl.remove(); panelEl = null; } }
  function panel(title, build, wide = false, cls = '') {
    closePanel();
    panelEl = el('div', 'nv-panel' + (wide ? ' nv-wide' : ''));
    const box = el('div', 'bt-box ' + cls);
    if (title) box.appendChild(el('h2', '', title));
    build(box);
    panelEl.appendChild(box);
    panelEl.addEventListener('pointerdown', e => e.stopPropagation());
    root.appendChild(panelEl);
    return box;
  }
  // Sur les menus, la barre du haut (« ← Jeu terrestre ») passe devant la fenêtre : sinon ses boutons ne répondent pas.
  function setTop(parts) { top.replaceChildren(...parts); top.classList.toggle('nv-nav', parts[0].textContent.startsWith('←')); }
  function setBottom(parts) { bottom.replaceChildren(...parts); bottom.style.display = parts.length ? '' : 'none'; }
  function fsBtn() { return btn('⛶', () => toggleFullscreen && toggleFullscreen()); }
  function layout() { R.resize(); }

  // ---------- Écran d'accueil du mode naval ----------
  let menuBg = null;
  function home() {
    mode = 'menu'; B = null; game = null; sel = 0; clearLog();
    setTop([btn('← Jeu terrestre', () => exit()), ...(ctx && ctx.horsLigne ? [btn('Changer de jeu', () => ctx.leave())] : []), el('div', 'nv-grow'), fsBtn()]);
    setBottom([]);
    if (!menuBg) menuBg = { shot: CINES.salamine.shots[1], prep: null };
    panel('⚓ Batailles navales', box => {
      box.appendChild(el('p', '', 'Trois mille ans de guerre sur l’eau : du Nil des pharaons aux pirates des Caraïbes. Choisissez vos navires, placez-les, puis regardez vos capitaines se battre.'));
      const list = el('div', 'nv-list');
      const done = save.stars.filter(s => s > 0).length;
      list.appendChild(item('👑', 'Campagnes', 'Le Pharaon du Nil, Athènes, le roi viking, le corsaire… et le Premier Empereur de Chine.', () => campaigns()));
      list.appendChild(item('📜', 'Batailles historiques', `${done} / ${LEVELS.length} batailles gagnées`, () => eras()));
      list.appendChild(item('⚔', 'Bataille libre', 'Choisissez l’époque, l’ennemi, la mer et le budget.', () => freeSetup()));
      box.appendChild(list);
      box.appendChild(el('div', 'bt-lbl', 'Difficulté'));
      const ch = el('div', 'bt-choices');
      for (const k in NAV_DIFF) { const b = btn(NAV_DIFF[k].n, () => { save.diff = k; persist(); home(); }, save.diff === k ? 'bt-on' : ''); ch.appendChild(b); }
      box.appendChild(ch);
      box.appendChild(el('p', 'nv-s', diffNote(save.diff)));
    });
  }
  const diffNote = k => ({ recrue: 'Flottes ennemies plus petites (80 %).', capitaine: 'La difficulté prévue pour chaque bataille.', amiral: 'Flottes ennemies 25 % plus grandes, équipages aguerris.', legende: 'Flottes ennemies 50 % plus grandes, vétérans redoutables.' }[k]);
  function item(icon, title, sub, onClick, disabled = false, extra = null) {
    const b = el('button', 'nv-item'); b.type = 'button'; if (disabled) b.disabled = true;
    b.appendChild(el('div', 'nv-ic', icon));
    const t = el('div'); t.appendChild(el('div', 'nv-t', title)); if (sub) t.appendChild(el('div', 'nv-s', sub)); if (extra) t.appendChild(extra);
    b.appendChild(t);
    b.addEventListener('click', e => { e.stopPropagation(); if (!disabled) onClick(); });
    return b;
  }
  const levelOpen = i => i === 0 || save.stars[i - 1] > 0;

  // =================================================================================================================
  // CAMPAGNES PAR ÉPOQUE (navcamp.js) et campagne de Qin (qin.js) : 40 batailles chacune (80 pour Qin), un arbre de
  // compétences, quatre difficultés, des cinématiques par chapitre.
  // =================================================================================================================
  const isQin = id => id === 'qin';
  const campOf = id => (isQin(id) ? QIN : campaignById(id));
  function progOf(id) {
    if (isQin(id)) { if (!save.qin) save.qin = freshQin(); return save.qin; }
    const C = campaignById(id);
    if (!save.camps[id]) save.camps[id] = freshProgress(C);
    return save.camps[id];
  }
  const navOf = id => (isQin(id) ? QIN.nav : campaignById(id));
  const navProg = id => (isQin(id) ? qinNavProgress(progOf(id)) : progOf(id));
  const openIn = (id, i) => (isQin(id) ? qinOpen(progOf(id), i) : levelOpenIn(progOf(id), i));
  const wonCount = id => { const p = save[isQin(id) ? 'qin' : 'camps']; const pp = isQin(id) ? p : p && p[id]; return pp ? pp.stars.filter(s => s > 0).length : 0; };
  const gloryText = id => { const p = progOf(id); return isQin(id) ? `⚓ Gloire de la flotte : ${p.glory.eau}   ⚔ Gloire de l’armée : ${p.glory.terre}` : `🏅 Gloire : ${p.glory}`; };
  const campState = { chap: {} };

  function campaigns() {
    panel('Campagnes', box => {
      box.appendChild(el('p', '', 'Une campagne par époque : un héros, son histoire, sa flotte à bâtir et à améliorer bataille après bataille.'));
      const list = el('div', 'nv-list');
      for (const C of NAVAL_CAMPAIGNS) list.appendChild(item(C.icon, C.n, `${C.hero} · ${C.years} · ${wonCount(C.id)}/${C.levels.length}`, () => campHub(C.id)));
      list.appendChild(item(QIN.icon, QIN.n, `${QIN.years} · flotte et armée · ${wonCount('qin')}/${QIN.levels.length}`, () => campHub('qin')));
      box.appendChild(list);
      const end = el('div', 'bt-end'); end.appendChild(btn('Retour', home)); box.appendChild(end);
    }, true);
  }
  function campHub(id) {
    mode = 'menu'; B = null; game = null; clearLog(); setBottom([]);
    setTop([btn('← Jeu terrestre', () => exit()), el('div', 'nv-grow'), fsBtn()]);
    const C = campOf(id), p = progOf(id), Ls = C.levels, chs = C.chapters;
    const per = Math.ceil(Ls.length / chs.length);
    if (campState.chap[id] == null) { let k = Ls.findIndex((L, i) => openIn(id, i) && !p.stars[i]); if (k < 0) k = Ls.length - 1; campState.chap[id] = Math.floor(k / per); }
    const ch = campState.chap[id];
    panel(`${C.icon} ${C.n}`, box => {
      box.appendChild(el('div', 'nv-s', `${C.hero} · ${C.years}`));
      box.appendChild(el('p', '', C.desc));
      box.appendChild(el('div', 'nv-glory', gloryText(id)));
      if (isQin(id) && (p.supply.eau || p.supply.terre)) box.appendChild(el('div', 'nv-s', `Ravitaillement en attente : ${p.supply.eau ? `flotte +${p.supply.eau} % de trésor` : ''}${p.supply.eau && p.supply.terre ? ' · ' : ''}${p.supply.terre ? `armée +${p.supply.terre} % de crédits` : ''} (pour la prochaine bataille).`));
      const row = el('div', 'nv-row'); row.style.margin = '6px 0';
      row.appendChild(btn(isQin(id) ? '🌳 Arbre de la flotte' : '🌳 Arbre de compétences', () => navTree(id), 'bt-primary'));
      if (isQin(id)) row.appendChild(btn('🌳 Arbre de l’armée', () => landTree(), 'bt-primary'));
      box.appendChild(row);
      // chapitres
      const tabs = el('div', 'bt-choices');
      chs.forEach((c, k) => { const open = openIn(id, k * per); tabs.appendChild(btn(`${k + 1}. ${c.n}`, () => { campState.chap[id] = k; campHub(id); }, (k === ch ? 'bt-on' : '') + (open ? '' : ' nv-dim'))); });
      box.appendChild(tabs);
      const c = chs[ch];
      box.appendChild(el('p', 'nv-s', `${c.y ? c.y + ' · ' : ''}${c.txt}`));
      const list = el('div', 'nv-list');
      for (let i = ch * per; i < Math.min(Ls.length, (ch + 1) * per); i++) {
        const L = Ls[i], open = openIn(id, i);
        const st = el('div', 'nv-stars', p.stars[i] ? starTxt(p.stars[i]) : '');
        const icon = isQin(id) ? (L.kind === 'eau' ? '⚓' : '⚔') : String(i + 1);
        list.appendChild(item(icon, `${L.boss ? '👑 ' : ''}${isQin(id) ? (i + 1) + '. ' : ''}${L.t}`, `${L.y} · ${L.place}`, () => campBrief(id, i), !open, st));
      }
      box.appendChild(list);
      box.appendChild(el('div', 'bt-lbl', 'Difficulté'));
      const dch = el('div', 'bt-choices');
      for (const k in CAMP_DIFF) dch.appendChild(btn(CAMP_DIFF[k].n, () => { p.diff = k; persist(); campHub(id); }, p.diff === k ? 'bt-on' : ''));
      box.appendChild(dch);
      box.appendChild(el('p', 'nv-s', CAMP_DIFF[p.diff].desc + (isQin(id) ? ' (Sur terre aussi : armées ennemies plus grandes et plus aguerries.)' : '')));
      const end = el('div', 'bt-end');
      end.appendChild(btn('Retour', campaigns));
      const seen = [...chs.map(x => x.cine), ...Ls.flatMap(L => [L.cine, L.cineAfter])].filter((k, j, a) => k && CINES[k] && save.seen[k] && a.indexOf(k) === j);
      if (seen.length) end.appendChild(btn('🎬 Cinématiques', () => cineList(seen, () => campHub(id))));
      box.appendChild(end);
    }, true);
  }
  function cineList(keys, back) {
    panel('Cinématiques', box => {
      const list = el('div', 'nv-list');
      for (const k of keys) list.appendChild(item('🎬', CINES[k].title, '', () => playCine(k, () => cineList(keys, back))));
      box.appendChild(list);
      const end = el('div', 'bt-end'); end.appendChild(btn('Retour', back)); box.appendChild(end);
    }, true);
  }
  // Cinématique du chapitre (au début de sa première bataille), puis celle de la bataille, puis le briefing.
  function campBrief(id, i, seenOk = false) {
    const C = campOf(id), p = progOf(id), L = C.levels[i], per = Math.ceil(C.levels.length / C.chapters.length);
    if (!seenOk) {
      const chc = i % per === 0 ? C.chapters[Math.floor(i / per)].cine : null;
      const todo = [chc, L.cine].filter((k, j, a) => k && CINES[k] && !save.seen[k] && a.indexOf(k) === j);
      if (todo.length) { playCine(todo[0], () => campBrief(id, i)); return; }
    }
    const land = isQin(id) && L.kind === 'terre';
    panel(L.t, box => {
      box.classList.add('nv-brief');
      box.appendChild(el('div', 'nv-s', `${L.y} · ${L.place} · ${C.n}${land ? ' · ⚔ bataille de l’armée' : isQin(id) ? ' · ⚓ bataille de la flotte' : ''}`));
      box.appendChild(el('p', '', L.txt));
      const kv = el('div', 'nv-kv');
      const add = (k, v) => { kv.appendChild(el('span', '', k)); kv.appendChild(el('span', '', v)); };
      if (land) {
        const e = landEffects(p), K = KINGDOMS[L.foe];
        add('Objectif', 'Anéantir l’armée ennemie sur une carte géante.');
        add('Ennemi', `${L.foe === 'rebelles' ? 'Les rebelles de Lao Ai' : 'Le royaume de ' + (K ? K.n : L.foe)}${L.chief ? ' — commandé par ' + L.chief : ''}`);
        add('Crédits', `${landBudget(p, i)} · ${e.cap} figurines au plus${p.supply.terre ? ` (dont ravitaillement +${p.supply.terre} %)` : ''}`);
        add('Une figurine', 'représente une centaine de soldats.');
        box.appendChild(kv);
        const S = strategyById(L.strat);
        if (S) { const d = el('div', 'nv-doc'); d.appendChild(el('b', '', 'Ce que vos espions rapportent : ')); d.appendChild(document.createTextNode(`l’ennemi se déploiera en ${S.name} — ${S.desc}.`)); box.appendChild(d); }
      } else {
        const NC = navOf(id), eff = navalEffects(NC, navProg(id)), supply = isQin(id) ? p.supply.eau || 0 : 0;
        const foe = CIVS[L.foeCiv || L.foe];
        add('Objectif', goalText(L));
        add('Ennemi', foe ? foe.n : '?');
        add('Trésor', `${campBudget(L, eff, supply)} ${NC.money} · ${L.cap + eff.cap} navires au plus${supply ? ` (dont ravitaillement +${supply} %)` : ''}`);
        add('Vent', windText(L.wind));
        if (L.weather) add('Temps', { brume: 'Brume épaisse : on ne voit qu’à bout portant.', nuit: 'Nuit : on ne voit que les navires en feu.', tempete: 'Tempête : la mer secoue tout le monde.', grele: 'Une grêle terrible va s’abattre.', crue: 'Le fleuve est en crue : courant violent.' }[L.weather] || L.weather);
        if (L.forts) add('Forts', L.forts.some(f => f.team === 1) ? 'L’ennemi a des forts sur la rive.' : 'Vos forts protègent la rive.');
        add('Vos navires', eff.ships.map(t => SHIPS[t].n).join(', '));
        box.appendChild(kv);
        const docs = (L.doc || []).map(k => DOCTRINES[k]).filter(Boolean);
        if (docs.length) { const d = el('div', 'nv-doc'); d.appendChild(el('b', '', 'Ce que vos espions rapportent : ')); d.appendChild(document.createTextNode(docs.map(D => `${D.n}${D.src ? ' (' + D.src + ')' : ''}`).join(' ou ') + '.')); box.appendChild(d); }
      }
      if (p.stars[i]) box.appendChild(el('div', 'nv-stars', 'Déjà gagnée : ' + starTxt(p.stars[i])));
      const end = el('div', 'bt-end');
      end.appendChild(btn('Retour', () => campHub(id)));
      end.appendChild(btn(isQin(id) ? (land ? '🌳 Armée' : '🌳 Flotte') : '🌳 Arbre', () => (land ? landTree(() => campBrief(id, i, true)) : navTree(id, () => campBrief(id, i, true)))));
      if (land && !playLand) end.appendChild(el('span', 'nv-s', 'Les batailles de l’armée se lancent depuis le jeu complet.'));
      else end.appendChild(btn(land ? 'Préparer l’armée' : 'Préparer la flotte', () => (land ? startLand(i) : setupCamp(id, i)), 'bt-primary'));
      box.appendChild(end);
    }, true);
  }
  const campBudget = (L, eff, supply = 0) => Math.round(L.budget * (100 + (eff.gold || 0) + supply) / 100);
  function setupCamp(id, i) {
    const C = campOf(id), p = progOf(id), L = C.levels[i], NC = navOf(id);
    const eff = navalEffects(NC, navProg(id)), cd = CAMP_DIFF[p.diff] || CAMP_DIFF.normal;
    B = N.createBattle(N.campBattle(L, cd, eff));
    N.setupCamp(B, L, cd);
    game = { li: -1, camp: id, ci: i, avail: eff.ships.slice(), budget: campBudget(L, eff, isQin(id) ? p.supply.eau || 0 : 0), cap: L.cap + eff.cap, era: L.era, civ: NC.civ, money: NC.money, title: L.t };
    enterPlacement();
  }
  // Bataille de l'armée de Qin : le jeu terrestre la joue (cartes géantes), puis revient ici.
  function startLand(i) {
    const p = progOf('qin');
    closePanel(); mode = 'menu';
    playLand(landParams(p, i), (won, stars) => afterLand(i, won, stars));
  }
  function afterLand(i, won, stars) {
    const p = progOf('qin'), L = QIN.levels[i];
    let res = null;
    if (won && stars > 0) { res = recordQinWin(p, i, stars); persist(); }
    mode = 'menu'; B = null; game = null;
    setTop([btn('← Jeu terrestre', () => exit()), el('div', 'nv-grow'), fsBtn()]); setBottom([]);
    const show = () => campResult('qin', i, won, stars, res, null);
    if (won && L.cineAfter && CINES[L.cineAfter] && !save.seen[L.cineAfter]) playCine(L.cineAfter, show); else show();
  }
  function campResult(id, i, won, stars, res, Bt) {
    const C = campOf(id), L = C.levels[i];
    panel(won ? 'Victoire !' : Bt && Bt.winner === -1 ? 'Match nul' : 'Défaite', box => {
      box.classList.add('nv-res');
      if (won) box.appendChild(el('div', 'nv-big nv-stars', starTxt(stars)));
      if (Bt) box.appendChild(el('p', '', Bt.reason));
      if (Bt) {
        const kv = el('div', 'nv-kv');
        const add = (k, v) => { kv.appendChild(el('span', '', k)); kv.appendChild(el('span', '', String(v))); };
        add('Navires ennemis coulés', Bt.stats.sunk[1]); add('Navires ennemis pris', Bt.stats.captures[0]); add('Vos navires coulés', Bt.stats.sunk[0]);
        if (Bt.teams[1].doc && DOCTRINES[Bt.teams[1].doc]) add('Stratégie ennemie', DOCTRINES[Bt.teams[1].doc].n);
        box.appendChild(kv);
      }
      if (res && res.glory) {
        const t = isQin(id) ? `+${res.glory} gloire pour ${res.kind === 'eau' ? 'la flotte' : 'l’armée'}${res.other ? `, +${res.other} pour ${res.kind === 'eau' ? 'l’armée' : 'la flotte'}` : ''}${res.supply ? `, et ravitaillement : ${res.kind === 'eau' ? 'l’armée' : 'la flotte'} aura +${res.supply} % pour sa prochaine bataille` : ''}.`
          : `+${res.glory} gloire à dépenser dans l’arbre de compétences.`;
        box.appendChild(el('div', 'nv-glory', '🏅 ' + t));
      } else if (won) box.appendChild(el('p', 'nv-s', 'Pas de gloire en plus : il faut faire mieux que votre meilleur score pour en gagner.'));
      if (!won) box.appendChild(el('p', 'nv-s', 'Améliorez votre ' + (isQin(id) && L.kind === 'terre' ? 'armée' : 'flotte') + ' dans l’arbre, rejouez une bataille déjà gagnée pour plus d’étoiles, ou baissez la difficulté.'));
      const end = el('div', 'bt-end');
      end.appendChild(btn('Rejouer', () => (isQin(id) && L.kind === 'terre' ? campBrief(id, i, true) : setupCamp(id, i))));
      end.appendChild(btn('Campagne', () => campHub(id)));
      end.appendChild(btn('🌳 Arbre', () => (isQin(id) && L.kind === 'terre' ? landTree(() => campHub(id)) : navTree(id, () => campHub(id)))));
      if (won && i + 1 < C.levels.length) end.appendChild(btn('Bataille suivante ▶', () => { campState.chap[id] = null; campBrief(id, i + 1); }, 'bt-primary'));
      box.appendChild(end);
    }, true);
  }
  // ---------- Arbres de compétences ----------
  function treeScreen({ title, sub, nodes, branches, state, buy, reset, back }) {
    panel(title, box => {
      box.appendChild(el('div', 'nv-glory', sub()));
      box.appendChild(el('p', 'nv-s', 'Touchez une case dorée pour l’acheter. Chaque branche se débloque dans l’ordre.'));
      const grid = el('div', 'nv-tree');
      for (const [br, [ic, nm]] of Object.entries(branches)) {
        const list = nodes.filter(n => n.br === br); if (!list.length) continue;
        const col = el('div', 'nv-br'); col.appendChild(el('div', 'nv-brh', `${ic} ${nm}`));
        for (const n of list) {
          const st = state(n.id);
          const b = el('button', 'nv-node nv-' + st); b.type = 'button';
          b.appendChild(el('div', 'nv-t', (st === 'owned' ? '✓ ' : st === 'hidden' ? '🔒 ' : '') + n.name));
          b.appendChild(el('div', 'nv-s', st === 'owned' ? n.desc : `${n.cost === 0 ? 'Offert' : n.cost + ' gloire'} · ${n.desc}`));
          b.addEventListener('click', e => { e.stopPropagation(); if (st === 'buyable' && buy(n.id)) { persist(); treeScreen({ title, sub, nodes, branches, state, buy, reset, back }); } else if (st === 'poor') toast('Pas assez de gloire : gagnez des batailles (ou plus d’étoiles).'); else if (st === 'hidden') toast('Achetez d’abord la case au-dessus.'); });
          col.appendChild(b);
        }
        grid.appendChild(col);
      }
      box.appendChild(grid);
      const end = el('div', 'bt-end');
      end.appendChild(btn('Tout rembourser', () => { reset(); persist(); treeScreen({ title, sub, nodes, branches, state, buy, reset, back }); }));
      end.appendChild(btn('Retour', back, 'bt-primary'));
      box.appendChild(end);
    }, true, 'nv-treebox');
  }
  function navTree(id, back) {
    const NC = navOf(id), p = progOf(id);
    const br = { chantier: BRANCH_NAMES.chantier };
    for (const k of Object.keys(NC.tree)) br[k] = (NC.treeNames && NC.treeNames[k]) || BRANCH_NAMES[k] || ['•', k];
    treeScreen({ title: isQin(id) ? '🌳 La flotte de Qin' : `🌳 ${NC.n}`, sub: () => isQin(id) ? `⚓ Gloire de la flotte : ${p.glory.eau}` : `🏅 Gloire : ${p.glory}`,
      nodes: NC.nodes, branches: br, state: nid => nodeStateIn(NC, navProg(id), nid),
      buy: nid => (isQin(id) ? buyNav(p, nid) : buyNode(NC, p, nid)), reset: () => (isQin(id) ? resetNav(p) : resetNodes(NC, p)), back: back || (() => campHub(id)) });
  }
  function landTree(back) {
    const p = progOf('qin');
    treeScreen({ title: '🌳 L’armée de Qin', sub: () => `⚔ Gloire de l’armée : ${p.glory.terre} · ${landEffects(p).cap} figurines au plus`, nodes: LAND_NODES, branches: LAND_BRANCHES,
      state: nid => landNodeState(p, nid), buy: nid => buyLand(p, nid), reset: () => resetLand(p), back: back || (() => campHub('qin')) });
  }

  function eras() {
    panel('Batailles historiques', box => {
      const list = el('div', 'nv-list');
      ERAS.forEach((E, e) => {
        const first = e * 10, open = levelOpen(first);
        const won = save.stars.slice(first, first + 10).filter(s => s > 0).length;
        list.appendChild(item(E.icon, E.n, open ? `${E.years} · ${won}/10` : `Gagnez d’abord « ${LEVELS[first - 1].t} »`, () => levels(e), !open));
      });
      box.appendChild(list);
      const end = el('div', 'bt-end'); end.appendChild(btn('Retour', home)); box.appendChild(end);
    }, true);
  }
  function levels(e) {
    const E = ERAS[e];
    panel(E.n, box => {
      box.appendChild(el('p', '', E.desc));
      const list = el('div', 'nv-list');
      for (let i = e * 10; i < e * 10 + 10; i++) {
        const L = LEVELS[i], open = levelOpen(i);
        const st = el('div', 'nv-stars', save.stars[i] ? starTxt(save.stars[i]) : '');
        list.appendChild(item(String(i - e * 10 + 1), L.t, `${L.y} · ${L.place}`, () => brief(i), !open, st));
      }
      box.appendChild(list);
      const end = el('div', 'bt-end');
      end.appendChild(btn('Retour', eras));
      const cines = LEVELS.slice(e * 10, e * 10 + 10).flatMap(L => [L.cine, L.cineAfter]).filter(k => k && save.seen[k]);
      for (const k of cines) end.appendChild(btn('🎬 ' + CINES[k].title, () => playCine(k, () => levels(e))));
      box.appendChild(end);
    }, true);
  }

  // ---------- Briefing ----------
  function brief(li, opts = {}) {
    const L = LEVELS[li], E = ERAS[L.era];
    if (L.cine && !save.seen[L.cine] && !opts.noCine) { playCine(L.cine, () => brief(li, { noCine: true })); return; }
    const foe = CIVS[L.foeCiv || L.foe];
    let chain = false;
    panel(L.t, box => {
      box.classList.add('nv-brief');
      box.appendChild(el('div', 'nv-s', `${L.y} · ${L.place} · ${E.short}`));
      box.appendChild(el('p', '', L.txt));
      const kv = el('div', 'nv-kv');
      const add = (k, v) => { kv.appendChild(el('span', '', k)); kv.appendChild(el('span', '', v)); };
      add('Objectif', goalText(L));
      add('Ennemi', foe ? foe.n : '?');
      add('Trésor', `${L.budget} ${E.money} · ${L.cap} navires au plus`);
      add('Vent', windText(L.wind));
      if (L.weather) add('Temps', { brume: 'Brume épaisse : on ne voit qu’à bout portant.', nuit: 'Nuit : on ne voit que les navires en feu.', tempete: 'Tempête : la mer secoue tout le monde.', grele: 'Une grêle terrible va s’abattre.', crue: 'Le fleuve est en crue : courant violent.' }[L.weather] || L.weather);
      if (L.forts) add('Forts', L.forts.some(f => f.team === 1) ? 'L’ennemi a des forts sur la côte.' : 'Vos forts protègent la côte.');
      box.appendChild(kv);
      const docs = (L.doc || []).map(k => DOCTRINES[k]).filter(Boolean);
      if (docs.length) {
        const d = el('div', 'nv-doc');
        d.appendChild(el('b', '', docs.length > 1 ? 'Ce que vos espions rapportent : ' : 'Ce que vos espions rapportent : '));
        d.appendChild(document.createTextNode(docs.map(D => `${D.n}${D.src ? ' (' + D.src + ')' : ''}`).join(' ou ') + '.'));
        box.appendChild(d);
      }
      if (L.chainOption) {
        box.appendChild(el('div', 'bt-lbl', 'Vos hommes du Nord ont le mal de mer'));
        const ch = el('div', 'bt-choices');
        const b1 = btn('Les laisser souffrir', () => { chain = false; b1.classList.add('bt-on'); b2.classList.remove('bt-on'); }, 'bt-on');
        const b2 = btn('⛓ Enchaîner les navires', () => { chain = true; b2.classList.add('bt-on'); b1.classList.remove('bt-on'); });
        ch.append(b1, b2); box.appendChild(ch);
        box.appendChild(el('p', 'nv-s', 'Enchaînés, vos grands navires deviennent des forteresses stables, sans mal de mer… mais ils ne peuvent plus se séparer. Pang Tong l’a conseillé à Cao Cao. Était-ce un piège ?'));
      }
      const end = el('div', 'bt-end');
      end.appendChild(btn('Retour', () => levels(L.era)));
      end.appendChild(btn('Préparer la flotte', () => setupCampaign(li, chain), 'bt-primary'));
      box.appendChild(end);
    });
  }
  const goalText = L => ({ aneantir: 'Détruire ou capturer toute la flotte ennemie.', amiral: 'Couler ou prendre le navire amiral ennemi (★).', survivre: `Tenir ${L.time || 150} secondes.`, escorte: 'Escorter les navires marchands jusqu’au bord droit.', capturer: `Capturer ${L.count || 3} navires à l’abordage.` }[L.goal] || '');
  function windText(w) {
    if (!w || w[1] < 0.1) return 'Calme plat : seules les rames avancent.';
    const a = ((w[0] % 360) + 360) % 360;
    const dir = a < 23 || a >= 338 ? 'souffle vers l’est (dans votre dos)' : a < 68 ? 'souffle vers le sud-est' : a < 113 ? 'souffle vers le sud' : a < 158 ? 'souffle vers le sud-ouest' : a < 203 ? 'souffle vers l’ouest (de face)' : a < 248 ? 'souffle vers le nord-ouest' : a < 293 ? 'souffle vers le nord' : 'souffle vers le nord-est';
    return `${w[1] > 0.7 ? 'Vent fort' : w[1] > 0.4 ? 'Bon vent' : 'Vent faible'}, ${dir}.`;
  }

  // ---------- Bataille libre ----------
  const FREE_MAPS = { 0: ['nil', 'delta', 'cataracte'], 1: ['detroit', 'golfe', 'archipel', 'mer'], 2: ['fleuve', 'baie', 'cote'], 3: ['fjord', 'estuaire', 'cote', 'mer'], 4: ['baie', 'archipel', 'mer', 'port'] };
  const MAP_N = { nil: 'Le Nil', delta: 'Le delta', cataracte: 'Les cataractes', detroit: 'Un détroit', golfe: 'Un golfe', archipel: 'Un archipel', mer: 'La haute mer', fleuve: 'Le grand fleuve', baie: 'Une baie', cote: 'Le long des côtes', fjord: 'Un fjord', estuaire: 'Un estuaire', port: 'Devant un port' };
  const free = { era: 0, foe: 0, map: 0, size: 1, budget: 1, weather: '' };
  function freeSetup() {
    panel('Bataille libre', box => {
      const E = ERAS[free.era];
      const row = (lbl, opts, cur, set) => { box.appendChild(el('div', 'bt-lbl', lbl)); const ch = el('div', 'bt-choices'); opts.forEach((o, i) => ch.appendChild(btn(o, () => { set(i); freeSetup(); }, i === cur ? 'bt-on' : ''))); box.appendChild(ch); };
      row('Époque', ERAS.map(e => e.short), free.era, i => { free.era = i; free.foe = 0; free.map = 0; });
      row('Ennemi', E.foes.map(f => CIVS[f].n), free.foe, i => (free.foe = i));
      row('Mer', FREE_MAPS[free.era].map(k => MAP_N[k]), free.map, i => (free.map = i));
      row('Taille', ['Petite', 'Moyenne', 'Grande'], free.size, i => (free.size = i));
      row('Trésor', ['300', '600', '1000', '1600'], free.budget, i => (free.budget = i));
      row('Temps', ['Clair', 'Brume', 'Nuit', 'Tempête'], ['', 'brume', 'nuit', 'tempete'].indexOf(free.weather), i => (free.weather = ['', 'brume', 'nuit', 'tempete'][i]));
      const end = el('div', 'bt-end');
      end.appendChild(btn('Retour', home));
      end.appendChild(btn('Préparer la flotte', setupFree, 'bt-primary'));
      box.appendChild(end);
    }, true);
  }
  function setupFree() {
    const E = ERAS[free.era], seed = 1 + Math.floor(Math.random() * 99999);
    const sizes = [[1000, 620], [1400, 860], [1800, 1100]][free.size];
    const budget = [300, 600, 1000, 1600][free.budget];
    const foeCiv = E.foes[free.foe];
    const params = { era: free.era, map: { kind: FREE_MAPS[free.era][free.map], w: sizes[0], h: sizes[1], seed, islands: free.map ? 4 : 0 },
      wind: [Math.floor(Math.random() * 360), 0.25 + Math.random() * 0.5], current: free.era === 0 ? [-0.5, 0] : null, weather: free.weather, goal: 'aneantir',
      playerCiv: E.civ, foeCiv, seed, diff: save.diff };
    B = N.createBattle(params);
    const cap = [12, 18, 24, 32][free.budget];
    N.buildBotFleet(B, 1, Math.round(budget * NAV_DIFF[save.diff].foe / 100), { roster: ROSTERS[foeCiv], cap });
    game = { li: -1, avail: ROSTERS[E.civ].filter(t => SHIPS[t]), budget, cap, era: free.era };
    enterPlacement();
  }

  // ---------- Placement ----------
  function setupCampaign(li, chain) {
    const L = LEVELS[li];
    const params = N.levelBattle(li, save.diff);
    if (chain) params.chain = true;
    B = N.createBattle(params);
    N.setupLevel(B, li, save.diff);
    game = { li, avail: unlockedShips(L), budget: L.budget, cap: L.cap, era: L.era };
    enterPlacement();
  }
  const moneyOf = () => (game && game.money) || ERAS[game.era].money;
  const quitBattle = () => (game.camp ? campHub(game.camp) : game.li >= 0 ? levels(game.era) : home());
  const myShips = () => B.ships.filter(s => s.team === 0 && !s.escort);
  const spentNow = () => myShips().reduce((a, s) => a + s.d.cost, 0);
  function enterPlacement() {
    closePanel(); mode = 'place'; sel = 0; selCard = null; pathMode = false; clearLog();
    R.setMap(B.map); speed = 1; paused = false;
    // la caméra commence sur notre zone
    const z = N.zoneOf(B, 0);
    R.focus((z.x0 + z.x1) / 2 + B.map.w * 0.12, B.map.h / 2, Math.max(R.cam.fit, Math.min(R.cam.fit * 1.6, 1.2)));
    const prefer = game.avail.find(t => SHIPS[t].cost <= game.budget);
    selCard = prefer || game.avail[0];
    placementUI();
    toast(`Touchez une carte, puis votre zone (à gauche) pour y mettre le navire. Trésor : ${game.budget} ${moneyOf()}.`, 4200);
  }
  function placementUI() {
    const left = game.budget - spentNow(), n = myShips().length;
    setTop([btn('☰', placeMenu), el('div', 'nv-stat', `💰 ${left} ${moneyOf()}`), el('div', 'nv-stat', `⛵ ${n}/${game.cap}`), el('div', 'nv-grow', game.title || (game.li >= 0 ? LEVELS[game.li].t : 'Bataille libre')),
      btn('Combattre !', startFight, 'bt-primary'), fsBtn()]);
    const parts = [];
    const s = sel ? B.ships.find(x => x.id === sel) : null;
    if (s) parts.push(shipPanel(s, true));
    else parts.push(infoLine(selCard));
    const cards = el('div', 'nv-cards');
    for (const t of game.avail) {
      const d = SHIPS[t];
      const owned = (d.flags.includes('unique') && myShips().some(x => x.type === t)) || (isColossus(t) && myShips().some(x => isColossus(x.type)));
      const c = el('div', 'nv-card' + (t === selCard && !s ? ' nv-sel' : '') + (d.cost > left || owned || n >= game.cap ? ' nv-poor' : ''));
      const cv = shipCard(t, game.civ || ERAS[game.era].civ, 104, 58); const img = document.createElement('canvas'); img.width = cv.width; img.height = cv.height; img.getContext('2d').drawImage(cv, 0, 0); c.appendChild(img);
      c.appendChild(el('div', 'nv-nm', (isColossus(t) ? '👑 ' : '') + d.n));
      c.appendChild(el('div', 'nv-cost', `${d.cost}${owned ? ' · pris' : ''}`));
      c.addEventListener('click', () => { selCard = t; sel = 0; pathMode = false; placementUI(); });
      cards.appendChild(c);
    }
    parts.push(cards);
    setBottom(parts);
  }
  function troopsText(d) { return Object.entries(d.troops).map(([t, n]) => `${n} ${TROOPS[t].n.toLowerCase()}${n > 1 && !/s$/.test(TROOPS[t].n) ? 's' : ''}`).join(', '); }
  function weaponsText(d) { const w = d.weapons.map(k => WEAPONS[k].n); if (d.guns) w.unshift(`${d.guns * 2} canons`); return w.join(', '); }
  function infoLine(t) {
    const box = el('div', 'nv-info');
    if (!t) return box;
    const d = SHIPS[t];
    const txt = el('div', 'nv-txt');
    txt.appendChild(el('b', '', `${d.n} — ${d.cost} `));
    txt.appendChild(document.createTextNode(`· coque ${d.hull} · ${d.crew} marins · ${troopsText(d) || 'aucune troupe'}${weaponsText(d) ? ' · ' + weaponsText(d) : ''} · ${d.oar ? 'rames' : ''}${d.oar && d.sail ? ' et ' : ''}${d.sail ? 'voile' : ''}`));
    txt.appendChild(el('br'));
    txt.appendChild(el('span', 'nv-pro', '＋ ' + d.pro + ' '));
    txt.appendChild(el('span', 'nv-con', '－ ' + d.con));
    box.appendChild(txt);
    return box;
  }
  // Ordre de posture : immédiat (le capitaine réfléchit tout de suite, il oublie son ancien poste).
  function setStance(list, k) { for (const s of list) { if (s.escort) continue; if (k === 'eperon' && !s.d.ram) continue; if (k === 'abordage' && !s.d.grapple) continue; s.stance = k; s.path = null; s.focusId = 0; s.home = null; s.hold = 0; s.thinkT = 0; } }
  function shipPanel(s, placing) {
    const box = el('div', 'nv-info');
    const txt = el('div', 'nv-txt');
    txt.appendChild(el('b', '', s.d.n + ' '));
    const stat = document.createTextNode(placing ? `· ${s.d.con}` : shipStat(s));
    txt.appendChild(stat); box._stat = stat; box._ship = s;
    const row = el('div', 'nv-row'); row.style.marginTop = '4px';
    if (!s.escort) for (const k in STANCES) {
      if (k === 'eperon' && !s.d.ram) continue;
      if (k === 'abordage' && !s.d.grapple) continue;
      const b = btn(`${STANCES[k].icon} ${STANCES[k].n}`, () => { setStance([s], k); toast(STANCES[k].desc); refreshUI(); }, s.stance === k ? 'bt-on' : '');
      row.appendChild(b);
    }
    if (placing && !s.escort) {
      row.appendChild(btn(pathMode ? '✔ Fin du chemin' : '🧭 Chemin', () => { pathMode = !pathMode; if (pathMode) { s.path = []; toast('Touchez la mer pour tracer le chemin du navire.'); } placementUI(); }, pathMode ? 'bt-on' : ''));
      row.appendChild(btn('🗑 Retirer', () => { B.ships = B.ships.filter(x => x !== s); sel = 0; pathMode = false; placementUI(); }, 'bt-danger'));
    }
    row.appendChild(btn('✕', () => { sel = 0; pathMode = false; refreshUI(); }));
    txt.appendChild(row);
    box.appendChild(txt);
    return box;
  }
  const shipStat = s => { const men = s.troops.filter(t => t.team === s.team).length; return `· coque ${Math.ceil(s.hull)}/${s.hullMax} · ${s.crew} marins · ${men} soldats${s.fire > 0 ? ' · 🔥 en feu' : ''}${s.aground > 0 ? ' · échoué' : ''}${s.troops.some(t => t.team !== s.team) ? ' · ⚔ abordé !' : ''}`; };
  function fleetPanel() {
    const box = el('div', 'nv-info'), txt = el('div', 'nv-txt');
    const list = B.ships.filter(s => N.active(s) && s.team === 0 && !s.escort);
    txt.appendChild(el('b', '', `Toute la flotte (${list.length} navires) `));
    txt.appendChild(document.createTextNode('· touchez la mer pour l’y envoyer en formation, ou un ennemi pour que tous l’attaquent.'));
    const row = el('div', 'nv-row'); row.style.marginTop = '4px';
    for (const k in STANCES) { if (k === 'escorte' && !B.ships.some(s => s.team === 0 && (s.escort || s.isFlag) && N.active(s))) continue;
      row.appendChild(btn(`${STANCES[k].icon} ${STANCES[k].n}`, () => { setStance(list, k); toast('Toute la flotte : ' + STANCES[k].desc); }, '')); }
    row.appendChild(btn('✕', () => { sel = 0; refreshUI(); }));
    txt.appendChild(row); box.appendChild(txt);
    return box;
  }
  function placeMenu() {
    panel('Menu', box => {
      const end = el('div', 'bt-end');
      end.appendChild(btn('Reprendre', closePanel, 'bt-primary'));
      end.appendChild(btn('Tout retirer', () => { B.ships = B.ships.filter(s => s.team !== 0 || s.escort); sel = 0; closePanel(); placementUI(); }));
      end.appendChild(btn('Abandonner', quitBattle));
      box.appendChild(end);
    });
  }
  function tryPlace(wx, wy) {
    if (!selCard) return;
    const d = SHIPS[selCard];
    const left = game.budget - spentNow();
    if (myShips().length >= game.cap) { toast(`Pas plus de ${game.cap} navires.`); return; }
    if (d.cost > left) { toast('Pas assez d’argent pour ce navire.'); return; }
    if (d.flags.includes('unique') && myShips().some(x => x.type === selCard)) { toast('Ce navire est unique.'); return; }
    if (isColossus(selCard) && myShips().some(x => isColossus(x.type))) { toast('Un seul colosse par flotte.'); return; }
    if (!N.canPlace(B, selCard, wx, wy, 0)) { toast('Impossible ici : hors de votre zone, trop près d’un autre navire ou pas assez d’eau.'); return; }
    N.addShip(B, selCard, 0, wx, wy, 0);
    placementUI();
  }
  function startFight() {
    if (!myShips().length) { toast('Placez au moins un navire.'); return; }
    for (const s of B.ships) if (s.path && !s.path.length) s.path = null;
    N.startBattle(B);
    mode = 'battle'; sel = 0; pathMode = false; logSeen = 0; acc = 0;
    battleUI();
  }

  // ---------- Combat ----------
  // Les boutons du combat sont construits une seule fois (puis à chaque changement de sélection) :
  // les reconstruire sans cesse faisait rater des touchers. Les chiffres sont mis à jour sur place.
  let hud = null;
  function battleUI() {
    const sp = [1, 2, 4].map(v => btn(`×${v}`, () => { speed = v; paused = false; battleUI(); }, speed === v && !paused ? 'bt-on' : ''));
    hud = { count: el('div', 'nv-stat'), time: el('div', 'nv-grow'), panel: null };
    setTop([btn(paused ? '▶' : '⏸', () => { paused = !paused; battleUI(); }, paused ? 'bt-on' : ''), ...sp, hud.count, hud.time, btn('☰', battleMenu), fsBtn()]);
    const s = sel > 0 ? B.ships.find(x => x.id === sel) : null;
    const all = btn('⚓ Toute la flotte', () => { sel = -1; battleUI(); }, sel === -1 ? 'bt-on' : '');
    if (sel === -1) setBottom([fleetPanel()]);
    else if (s && N.active(s) && s.team === 0) { hud.panel = shipPanel(s, false); hud.panel.querySelector('.nv-row').prepend(all); setBottom([hud.panel]); }
    else { sel = 0; const info = el('div', 'nv-info'); const t = el('div', 'nv-txt', 'Touchez un navire pour lui donner un ordre, ou commandez '); const row = el('div', 'nv-row'); row.append(t, all); info.appendChild(row); setBottom([info]); }
    updateHUD();
  }
  function updateHUD() {
    if (!hud || !B) return;
    const t = Math.floor(B.t), mt = Math.floor(B.maxT);
    const mine = B.ships.filter(s => N.active(s) && s.team === 0).length, foes = B.ships.filter(s => N.active(s) && s.team === 1).length;
    hud.count.textContent = `🔵 ${mine}  🔴 ${foes}`;
    hud.time.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} / ${Math.floor(mt / 60)}:${String(mt % 60).padStart(2, '0')}${B.params.goal === 'survivre' ? ' (tenir)' : ''}`;
    if (hud.panel) { const s = hud.panel._ship; if (!N.active(s) || s.team !== 0) { sel = 0; battleUI(); } else hud.panel._stat.textContent = shipStat(s); }
  }
  function battleMenu() {
    const was = paused; paused = true;
    panel('Pause', box => {
      const end = el('div', 'bt-end');
      end.appendChild(btn('Reprendre', () => { paused = was; closePanel(); battleUI(); }, 'bt-primary'));
      end.appendChild(btn('Recommencer', () => { closePanel(); if (game.camp) setupCamp(game.camp, game.ci); else if (game.li >= 0) setupCampaign(game.li, !!B.params.chain); else setupFree(); }));
      end.appendChild(btn('Abandonner', quitBattle));
      box.appendChild(end);
    });
  }
  function refreshUI() { if (mode === 'place') placementUI(); else if (mode === 'battle') battleUI(); }
  function clearLog() { logItems.length = 0; logEl.replaceChildren(); logSeen = 0; }
  function pumpLog(now) {
    if (!B) return;
    // B.log garde les 60 derniers messages ; on repère les nouveaux par leur objet
    const fresh = B.log.filter(m => !m._shown);
    for (const m of fresh) {
      m._shown = true;
      if (m.team === 0 && !m.imp && Math.random() < 0.5) continue; // moins de bruit
      const d = el('div', `nv-t${m.team < 0 ? 'x' : m.team}${m.imp ? ' nv-imp' : ''}`, m.txt);
      logEl.appendChild(d); logItems.push({ d, t: now + (m.imp ? 9000 : 5000) });
    }
    while (logItems.length > 5) logItems.shift().d.remove();
    for (const it of logItems) if (now > it.t) it.d.style.opacity = 0;
    while (logItems.length && now > logItems[0].t + 700) logItems.shift().d.remove();
  }
  function endBattle() {
    mode = 'result';
    const won = B.winner === 0, stars = N.starsOf(B);
    let nextCine = null;
    if (game.camp) {
      const id = game.camp, i = game.ci, C = campOf(id), L = C.levels[i], p = progOf(id);
      const res = won ? (isQin(id) ? recordQinWin(p, i, stars) : recordNavalWin(C, p, i, stars)) : null;
      persist(); setBottom([]);
      const Bt = B, show = () => campResult(id, i, won, stars, res, Bt);
      if (won && L.cineAfter && CINES[L.cineAfter] && !save.seen[L.cineAfter]) setTimeout(() => { if (!destroyed && mode === 'result') playCine(L.cineAfter, show); }, 1800);
      else setTimeout(() => { if (!destroyed && mode === 'result') show(); }, 1200);
      return;
    }
    if (game.li >= 0 && won) {
      if (stars > save.stars[game.li]) save.stars[game.li] = stars;
      const L = LEVELS[game.li];
      if (L.cineAfter && !save.seen[L.cineAfter]) nextCine = L.cineAfter;
      persist();
    }
    setBottom([]);
    const show = () => panel(won ? 'Victoire !' : B.winner === 1 ? 'Défaite' : 'Match nul', box => {
      box.classList.add('nv-res');
      if (won) box.appendChild(el('div', 'nv-big nv-stars', starTxt(stars)));
      box.appendChild(el('p', '', B.reason));
      const kv = el('div', 'nv-kv');
      const add = (k, v) => { kv.appendChild(el('span', '', k)); kv.appendChild(el('span', '', String(v))); };
      add('Navires ennemis coulés', B.stats.sunk[1]);
      add('Navires ennemis pris', B.stats.captures[0]);
      add('Vos navires coulés', B.stats.sunk[0]);
      add('Vos navires pris', B.stats.captures[1]);
      add('Durée', `${Math.floor(B.t / 60)} min ${Math.floor(B.t % 60)} s`);
      if (B.teams[1].doc && DOCTRINES[B.teams[1].doc]) add('Stratégie ennemie', DOCTRINES[B.teams[1].doc].n);
      box.appendChild(kv);
      if (won) box.appendChild(el('p', 'nv-s', 'Étoiles : la part de votre flotte encore à flot à la fin (les navires pris comptent).'));
      const end = el('div', 'bt-end');
      if (game.li >= 0) {
        end.appendChild(btn('Rejouer', () => setupCampaign(game.li, !!B.params.chain)));
        end.appendChild(btn('Batailles', () => levels(game.era)));
        if (won && game.li + 1 < LEVELS.length) end.appendChild(btn('Bataille suivante ▶', () => brief(game.li + 1), 'bt-primary'));
      } else {
        end.appendChild(btn('Rejouer', setupFree, 'bt-primary'));
        end.appendChild(btn('Menu', home));
      }
      box.appendChild(end);
    });
    if (nextCine) setTimeout(() => { if (!destroyed && mode === 'result') playCine(nextCine, show); }, 1800);
    else setTimeout(() => { if (!destroyed && mode === 'result') show(); }, 1200);
  }

  // ---------- Cinématiques ----------
  function playCine(key, done) {
    const C = CINES[key]; if (!C) { done(); return; }
    save.seen[key] = true; persist();
    closePanel();
    cineEl = el('div', 'nv-cine');
    const cv = document.createElement('canvas'); cineEl.appendChild(cv);
    const title = el('div', 'nv-ctitle', C.title); cineEl.appendChild(title);
    const sub = el('div', 'nv-sub'); sub.style.opacity = 0; cineEl.appendChild(sub);
    const skip = btn('Passer ⏭', () => finish(), 'nv-skip'); cineEl.appendChild(skip);
    root.appendChild(cineEl);
    const W = root.clientWidth || 960, H = root.clientHeight || 540;
    const scale = Math.min(1, 1280 / W);
    const w = Math.round(W * scale), h = Math.round(H * scale);
    cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const preps = [];
    let idx = 0, t0 = 0, dur = 0, rafC = 0, over = false;
    const shotDur = s => Math.max(7, 4 + s.text.length / 16);
    function prep(i) { if (!preps[i] && C.shots[i]) preps[i] = prepareShot(w, h, C.shots[i], i * 17 + key.length); return preps[i]; }
    function begin(i) {
      idx = i; prep(i); t0 = performance.now(); dur = shotDur(C.shots[i]) * 1000;
      sub.style.opacity = 0; sub.textContent = C.shots[i].text;
      setTimeout(() => { if (!over && idx === i) sub.style.opacity = 1; }, 700);
      title.style.opacity = i === 0 ? 1 : 0;
      if (i === 0) setTimeout(() => (title.style.opacity = 0), 3200);
      setTimeout(() => { if (!over) prep(i + 1); }, 300);   // peint le plan suivant pendant qu'on regarde celui-ci
    }
    function loop(now) {
      if (over || destroyed) return;
      rafC = requestAnimationFrame(loop);
      const t = (now - t0) / 1000;
      drawShot(g, w, h, C.shots[idx], preps[idx], t);
      const fade = Math.min(1, t / 0.9, (dur / 1000 - t) / 0.9);
      if (fade < 1) { g.fillStyle = `rgba(0,0,0,${1 - Math.max(0, fade)})`; g.fillRect(0, 0, w, h); }
      if (now - t0 > dur) next();
    }
    function next() { if (idx + 1 < C.shots.length) begin(idx + 1); else finish(); }
    function finish() { if (over) return; over = true; cancelAnimationFrame(rafC); cineEl.remove(); cineEl = null; done(); }
    cineEl.addEventListener('pointerdown', e => { e.stopPropagation(); });
    cineEl.addEventListener('click', e => { if (e.target === skip) return; if (performance.now() - t0 > 1200) next(); });
    // laisse le navigateur afficher le noir avant de peindre le premier plan
    setTimeout(() => { if (over) return; begin(0); rafC = requestAnimationFrame(loop); }, 50);
  }

  // Repère d'ordre : un cercle qui se resserre là où l'on a touché.
  const marks = [];
  function flash(x, y, col) { marks.push({ x, y, col, t: performance.now() }); }
  // ---------- Commandes (souris, doigt) ----------
  const pts = new Map();
  let drag = null, pinch = null;
  function local(e) { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function onDown(e) {
    if (!B || (mode !== 'place' && mode !== 'battle')) return;
    canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
    const [x, y] = local(e);
    pts.set(e.pointerId, [x, y]);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 }; drag = null; return; }
    let shipDrag = null;
    if (mode === 'place' && !pathMode) { const s = R.pick(B, x, y, 0); if (s && !s.escort) shipDrag = s; }
    drag = { id: e.pointerId, x0: x, y0: y, x, y, t: performance.now(), moved: false, ship: shipDrag };
  }
  function onMove(e) {
    const [x, y] = local(e);
    if (mode === 'place' && selCard && !sel && e.pointerType === 'mouse' && !drag) {
      const [wx, wy] = R.toWorld(x, y); ghost = { type: selCard, civ: B.teams[0].civ, x: wx, y: wy, ok: N.canPlace(B, selCard, wx, wy, 0) };
    } else if (e.pointerType !== 'mouse') ghost = null;
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [x, y]);
    if (pinch && pts.size >= 2) {
      const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
      R.zoomAt(d / Math.max(1, pinch.d), cx, cy); R.pan(cx - pinch.cx, cy - pinch.cy);
      pinch = { d, cx, cy }; return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved && Math.hypot(x - drag.x0, y - drag.y0) > 8) drag.moved = true;
    if (drag.moved) {
      if (drag.ship) {
        const [wx, wy] = R.toWorld(x, y);
        if (N.canPlace(B, drag.ship.type, wx, wy, 0, drag.ship.id)) { drag.ship.x = wx; drag.ship.y = wy; }
      } else R.pan(x - drag.x, y - drag.y);
    }
    drag.x = x; drag.y = y;
  }
  function onUp(e) {
    const had = pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (!had || !drag || drag.id !== e.pointerId) return;
    const d = drag; drag = null;
    if (d.moved) { if (d.ship) { sel = d.ship.id; refreshUI(); } return; }
    tap(d.x0, d.y0);
  }
  function tap(x, y) {
    const [wx, wy] = R.toWorld(x, y);
    if (mode === 'place') {
      const cur = sel ? B.ships.find(s => s.id === sel) : null;
      if (pathMode && cur) { cur.path = cur.path || []; if (cur.path.length < 12) cur.path.push([wx, wy]); return; }
      const s = R.pick(B, x, y, 0);
      if (s) { sel = s.id; pathMode = false; placementUI(); return; }
      if (sel) { sel = 0; placementUI(); return; }
      tryPlace(wx, wy);
      return;
    }
    if (mode === 'battle') {
      const mine = R.pick(B, x, y, 0);
      const cur = sel > 0 ? B.ships.find(s => s.id === sel) : null;
      if (mine && (!cur || mine !== cur) && sel !== -1) { if (!mine.escort) { sel = mine.id; battleUI(); } return; }
      const group = sel === -1 ? B.ships.filter(s => N.active(s) && s.team === 0 && !s.escort) : cur && N.active(cur) ? [cur] : [];
      if (group.length) {
        const foe = R.pick(B, x, y, 1);
        if (foe) { for (const s of group) { s.focusId = foe.id; s.path = null; s.home = null; s.thinkT = 0; } toast(group.length > 1 ? `Toute la flotte attaque ${foe.d.n} !` : `${cur.d.n} attaque ${foe.d.n}.`); flash(foe.x, foe.y, '#ff5040'); return; }
        // en formation : chacun garde sa place autour du centre de la flotte (resserrée)
        const cx = group.reduce((a, s) => a + s.x, 0) / group.length, cy = group.reduce((a, s) => a + s.y, 0) / group.length;
        for (const s of group) {
          const ox = group.length > 1 ? (s.x - cx) * 0.6 : 0, oy = group.length > 1 ? (s.y - cy) * 0.6 : 0;
          s.path = [[clamp(wx + ox, 20, B.map.w - 20), clamp(wy + oy, 20, B.map.h - 20)]]; s.focusId = 0; s.home = null; s.hold = 0; s.thinkT = 0;
        }
        flash(wx, wy, '#ffe14d'); toast(group.length > 1 ? 'Toute la flotte, en avant !' : 'En route !', 1000);
        return;
      }
      sel = 0; battleUI();
    }
  }
  function onWheel(e) {
    if (!B || (mode !== 'place' && mode !== 'battle' && mode !== 'result')) return;
    e.preventDefault();
    const [x, y] = local(e);
    if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) R.zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), x, y);
    else R.pan(-e.deltaX, 0);
  }
  function onKey(e) {
    if (destroyed || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return;
    if (e.key === ' ' && mode === 'battle') { paused = !paused; battleUI(); e.preventDefault(); }
    else if (e.key === '+' || e.key === '=') R.zoomAt(1.2, canvas.clientWidth / 2, canvas.clientHeight / 2);
    else if (e.key === '-') R.zoomAt(1 / 1.2, canvas.clientWidth / 2, canvas.clientHeight / 2);
    else if (e.key === '0') R.resetView();
    else if (e.key === 'Escape') { sel = 0; pathMode = false; refreshUI(); }
  }
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('pointerleave', () => { ghost = null; });
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKey);
  const ro = new ResizeObserver(() => layout());
  ro.observe(root);

  // ---------- Boucle ----------
  const lerpA = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * t; };
  function frame(now) {
    if (destroyed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(250, now - last); last = now;
    if (cineEl || hidden) return;
    if (mode === 'menu') { drawMenuBg(now); return; }
    if (!B) return;
    if (mode === 'battle' && !paused && !panelEl) {
      acc += dt * speed;
      let n = 0;
      while (acc >= TICK_MS && n++ < 16) {
        for (const s of B.ships) { s._px = s.x; s._py = s.y; s._pa = s.a; }
        N.step(B); acc -= TICK_MS;
        if (B.over) break;
      }
      if (n >= 16) acc = 0;
      if (B.over) { draw(now, 1); endBattle(); return; }
      if (now - hudT > 400) { hudT = now; updateHUD(); }
    }
    pumpLog(now);
    draw(now, mode === 'battle' ? Math.min(1, acc / TICK_MS) : 1);
  }
  function draw(now, alpha) {
    // position adoucie entre deux étapes de simulation (60 images/s pour 20 étapes/s)
    const saved = [];
    if (alpha < 1) for (const s of B.ships) if (s._px != null) { saved.push([s, s.x, s.y, s.a]); s.x = s._px + (s.x - s._px) * alpha; s.y = s._py + (s.y - s._py) * alpha; s.a = lerpA(s._pa, s.a, alpha); }
    let paths = null;
    if (mode === 'place') paths = myShips().filter(s => s.path && s.path.length).map(s => ({ pts: [[s.x, s.y], ...s.path] }));
    else if (mode === 'battle' && sel) paths = B.ships.filter(s => (sel === -1 || s.id === sel) && s.team === 0 && N.active(s) && s.path && s.path.length).map(s => ({ pts: [[s.x, s.y], ...s.path] }));
    try {
      const nowMs = performance.now(); while (marks.length && nowMs - marks[0].t > 900) marks.shift();
      R.draw({ B, now, sel, zone: mode === 'place', ghost: mode === 'place' && !sel ? ghost : null, paths, hideFoes: mode === 'place' && B.vis < 500, myTeam: 0, alpha: mode === 'battle' ? alpha : 0, marks });
    } finally { for (const [s, x, y, a] of saved) { s.x = x; s.y = y; s.a = a; } }
  }
  function drawMenuBg(now) {
    const g = canvas.getContext('2d');
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    if (!menuBg) return;
    const w = Math.round(Math.min(1280, W)), h = Math.round(w * H / W);
    if (!menuBg.prep || menuBg.w !== w || menuBg.h !== h) { menuBg.prep = prepareShot(w, h, menuBg.shot, 5); menuBg.w = w; menuBg.h = h; menuBg.cv = document.createElement('canvas'); menuBg.cv.width = w; menuBg.cv.height = h; menuBg.t0 = now; }
    drawShot(menuBg.cv.getContext('2d'), w, h, menuBg.shot, menuBg.prep, ((now - menuBg.t0) / 1000) % 40);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(menuBg.cv, 0, 0, canvas.width, canvas.height);
  }

  function exit() { destroy(); onExit && onExit(); }
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(raf);
    clearTimeout(toastT);
    ro.disconnect();
    window.removeEventListener('keydown', onKey);
    root.remove();
  }

  // ---------- Démarrage ----------
  (async () => {
    try { save = cleanSave(ctx && ctx.load ? await ctx.load(SAVE_KEY) : null); } catch { save = freshSave(); }
    if (!destroyed) home();
  })();
  layout();
  raf = requestAnimationFrame(frame);
  let hidden = false;
  return { destroy, hide() { hidden = true; root.style.display = 'none'; }, show() { hidden = false; root.style.display = ''; last = performance.now(); layout(); } };
}

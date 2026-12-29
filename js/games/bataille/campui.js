// campui.js — Écrans de la campagne : difficulté, dialogues avec portraits, carte des batailles,
// arbre de compétences en étoile, bilans. Tout le texte passe par textContent (fonctions el/btn).

import { UNITS, MAP_LABELS } from './rules.js';
import { el, btn } from './ui.js';
import { sprite, portrait, bust, PW, PH } from './sprites.js';
import { paintScene, paintMapFrame, lightOf } from './backdrop.js';
import {
  CAMPAIGN_TITLE, INTRO, EPILOGUE, INTRO2, EPILOGUE2, PARTS, PART2, CINEMAS, LEVEL_CINEMA, CHAPTERS, CHARACTERS, LEVELS, CAMP_DIFFICULTIES, BRANCHES, NODES,
  newProgress, levelOpen, nextLevel, finished, finishedAll, effects, battleBudget, foeBudget, nodeState, buy, resetTree, starText, nodeById,
} from './campaign.js';

const EFF_ICON = { acc: '👁', hp: '❤', dmg: '⚔', rng: '🎯', cd: '⏱', spd: '👟', red: '🛡', rred: '🛡', form: '🛡', regen: '✚', pierce: '➶',
  burn: '🔥', stun: '💫', thorns: '✶', taunt: '📣', gheal: '✚', aura: '✨', csplash: '💥', cstun: '💫' };
function nodeIcon(n) {
  const f = n.eff;
  if (f.order) return f.order === 1 ? '⏸' : '➶';
  if (f.cap) return '👥';
  if (f.gold) return '💰';
  if (f.all) return f.all.dmg ? '⚑' : '♥';
  if (f.up) return EFF_ICON[Object.keys(f.up)[0]] || '★';
  return '';
}

// h : { progress() → progression ou null, save(p), play(i), title(), preview(i) }
export function createCampaignScreens(ui, h) {
  const end = (box, buttons) => {
    const e = el('div', 'bt-end');
    for (const b of buttons) end1(e, b);
    box.append(e);
  };
  const end1 = (e, b) => e.append(btn(b.label, b.primary ? 'bt-primary' : '', b.onClick));
  const unitNames = list => list.map(t => UNITS[t].name).join(', ');

  // ---------- Dialogue : un personnage parle, une réplique à la fois ----------
  function dialogue(lines, done, header = '', bg = 'camp') {
    let k = 0;
    ui.setBackdrop(bg);
    const show = () => {
      const [who, text] = lines[k], C = CHARACTERS[who] || CHARACTERS.narr;
      ui.showPanel(box => {
        box.classList.add('bt-dlg');
        if (header) box.append(el('div', 'bt-ch', header));
        const row = el('div', 'bt-dlg-row');
        const pc = document.createElement('canvas'); pc.width = PW; pc.height = PH; pc.className = 'bt-portrait';
        pc.getContext('2d').drawImage(portrait(who, C.look), 0, 0);
        const right = el('div', 'bt-dlg-txt');
        right.append(el('div', 'bt-who', C.name), el('div', 'bt-role', C.title), el('p', 'bt-say', text));
        row.append(pc, right);
        box.append(row);
        const e = el('div', 'bt-end');
        if (k < lines.length - 1) end1(e, { label: 'Passer', onClick: ev => { ev.stopPropagation(); done(); } });
        end1(e, { label: k < lines.length - 1 ? 'Suite ▶' : 'Continuer ▶', primary: true, onClick: ev => { ev.stopPropagation(); next(); } });
        box.append(e, el('div', 'bt-dots', lines.map((_, j) => (j === k ? '●' : '○')).join(' ')));
        row.addEventListener('click', next);
      }, false, 'dialog');
    };
    const next = () => { if (++k < lines.length) show(); else done(); };
    show();
  }


  // ---------- Cinématiques : tableaux peints qui bougent un peu, sous-titres en bas ----------
  // Toucher l'image : sous-titre suivant. « Passer » : tout sauter.
  function cinema(key, done) {
    const C = CINEMAS[key];
    if (!C) { done(); return; }
    let closed = false, raf = 0, si = 0, li = 0, t0 = performance.now(), lineT0 = t0, fade = 0, next = () => {};
    const finish = () => { if (closed) return; closed = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey, true); done(); };
    const onKey = ev => {
      if (ev.key === 'Escape') { ev.stopPropagation(); ev.preventDefault(); finish(); }
      else if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'ArrowRight') { ev.stopPropagation(); ev.preventDefault(); next(); }
    };
    window.addEventListener('keydown', onKey, true);
    ui.setBackdrop('night');
    ui.showPanel(box => {
      const head = el('div', 'bt-thead');
      head.append(el('h2', null, '🎬 ' + C.title), btn('Passer ⏭', '', finish));
      const wrap = el('div', 'bt-cine'), cv = document.createElement('canvas'), sub = el('div', 'bt-sub'), tag = el('div', 'bt-cine-tag');
      wrap.append(cv, sub, tag);
      box.append(head, wrap);
      wrap.addEventListener('pointerup', ev => { if (ev.button === 0 || ev.pointerType !== 'mouse') next(); });
      const statics = new Map();      // décor peint de chaque scène, refait si la taille change
      let W = 0, H = 0, dpr = 1;
      const durOf = txt => Math.max(4.2, 1.6 + txt.length * 0.055);
      const scene = () => C.scenes[si];
      function showLine() {
        const sc = scene();
        sub.style.opacity = '0';
        setTimeout(() => { if (!closed) { sub.textContent = sc.text[li] || ''; sub.style.opacity = '1'; } }, fade ? 0 : 120);
        tag.textContent = `${si + 1} / ${C.scenes.length}`;
        lineT0 = performance.now();
      }
      // next : sous-titre suivant, sinon scène suivante (fondu au noir), sinon fin.
      next = () => {
        if (closed) return;
        if (li < scene().text.length - 1) { li++; showLine(); return; }
        if (si >= C.scenes.length - 1) { finish(); return; }
        fade = performance.now();
      };
      function size() {
        const w = wrap.clientWidth || 800, h = wrap.clientHeight || 500;
        dpr = Math.min(2, window.devicePixelRatio || 1);
        if (w !== W || h !== H) { W = w; H = h; statics.clear(); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
      }
      function staticOf(k) {
        let c = statics.get(k);
        if (!c) { c = document.createElement('canvas'); paintScene(c, W, H, C.scenes[k]); statics.set(k, c); }
        return c;
      }
      // Particules fixées une fois pour toutes (mêmes positions à chaque lecture).
      const R = (() => { let a = 99; return () => ((a = (Math.imul(a, 1103515245) + 12345) >>> 0) / 4294967296); })();
      const parts = Array.from({ length: 90 }, () => [R(), R(), R(), R()]);
      function frame(now) {
        if (closed || !cv.isConnected) { closed = true; window.removeEventListener('keydown', onKey, true); return; }
        size();
        const g = cv.getContext('2d'), sc = scene(), t = (now - t0) / 1000, total = sc.text.reduce((a, x) => a + durOf(x), 0);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
        if (sc.map) {
          // la seule animation vraiment continue : le front avance pendant toute la scène
          const k = Math.min(1, Math.max(0, (t - 0.6) / Math.max(3.5, total * 0.85))), e = k * k * (3 - 2 * k);
          const share = sc.map[0] + (sc.map[1] - sc.map[0]) * e;
          paintMapFrame(g, W, H, share, t, sc.map[0], !!sc.fire);
        } else {
          // lent travelling avant sur le tableau
          const z = 1.02 + 0.06 * Math.min(1, t / total), px = Math.sin(si * 2.1) * W * 0.015 * Math.min(1, t / total);
          g.save(); g.translate(W / 2 + px, H / 2); g.scale(z, z); g.drawImage(staticOf(si), -W / 2, -H / 2, W, H); g.restore();
          drawFx(g, sc, t);
          drawWho(g, sc, t, z);
        }
        // bandeau sombre sous les sous-titres
        const bg = g.createLinearGradient(0, H * 0.7, 0, H);
        bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(1, 'rgba(0,0,0,.75)');
        g.fillStyle = bg; g.fillRect(0, H * 0.7, W, H * 0.3);
        if (!sc.map) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H * 0.055); g.fillRect(0, H * 0.945, W, H * 0.06); }    // bandes de cinéma
        // fondu au noir entre deux scènes
        if (fade) {
          const f = (now - fade) / 900;
          if (f >= 0.5 && si < C.scenes.length - 1 && fade > 0 && !frame.switched) { si++; li = 0; t0 = now; frame.switched = true; showLine(); prefetch(); }
          g.fillStyle = `rgba(0,0,0,${f < 0.5 ? f * 2 : Math.max(0, 2 - f * 2)})`; g.fillRect(0, 0, W, H);
          if (f >= 1) { fade = 0; frame.switched = false; }
        } else if ((now - lineT0) / 1000 > durOf(sc.text[li] || '')) next();     // le sous-titre suivant vient tout seul
        raf = requestAnimationFrame(frame);
      }
      // Personnage éclairé par la lumière de la scène (teinte, ombre du côté opposé, bas fondu dans le décor).
      const lit = new Map();
      function litBust(who, look, sc, flip) {
        const key = who + '|' + si + '|' + flip;
        let c = lit.get(key);
        if (c) return c;
        const src = bust(who, look), L = lightOf(sc);
        c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
        const x = c.getContext('2d');
        if (flip) { x.translate(c.width, 0); x.scale(-1, 1); }
        x.drawImage(src, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0);
        x.globalCompositeOperation = 'source-atop';
        const lg = x.createLinearGradient(flip ? c.width : 0, 0, flip ? 0 : c.width, 0);
        lg.addColorStop(0, tint(L.light, 0.22)); lg.addColorStop(0.5, tint(L.light, 0.05)); lg.addColorStop(1, tint(L.shadow, 0.45));
        x.fillStyle = lg; x.fillRect(0, 0, c.width, c.height);
        x.globalCompositeOperation = 'destination-out';
        const fg = x.createLinearGradient(0, c.height * 0.8, 0, c.height);
        fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(0,0,0,0.85)');
        x.fillStyle = fg; x.fillRect(0, c.height * 0.8, c.width, c.height * 0.2);
        lit.set(key, c);
        return c;
      }
      function tint(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
      function drawWho(g, sc, t, z) {
        const list = sc.who || [], L = lightOf(sc);
        list.forEach(([who, side], i) => {
          const Ch = CHARACTERS[who]; if (!Ch || !Ch.look) return;
          // le personnage de gauche regarde vers la droite (vers le centre), celui de droite vers la gauche
          const img = litBust(who, Ch.look, sc, side === 'g'), hh = H * 0.76, ww = hh * PW / PH;
          const x = side === 'g' ? W * 0.2 : side === 'd' ? W * 0.8 : W * 0.5;
          const b = 1 + 0.01 * Math.sin(t * 1.5 + i * 2), sway = Math.sin(t * 0.5 + i) * W * 0.004, par = (z - 1) * W * (side === 'g' ? -0.4 : side === 'd' ? 0.4 : 0);
          const sh = g.createRadialGradient(x, H * 0.75, 0, x, H * 0.75, ww * 0.7);       // ombre douce derrière la silhouette
          sh.addColorStop(0, tint(L.shadow, 0.45)); sh.addColorStop(1, tint(L.shadow, 0));
          g.fillStyle = sh; g.fillRect(x - ww, H * 0.2, ww * 2, H * 0.8);
          g.save(); g.translate(x + sway + par, H + H * 0.03); g.scale(1, b);
          g.drawImage(img, -ww / 2, -hh, ww, hh); g.restore();
        });
      }
      function drawFx(g, sc, t) {
        const fx = sc.fx || [], hz = H * 0.56;
        if (fx.includes('fire')) {
          for (let i = 0; i < 14; i++) {
            const x = W * (0.32 + i * 0.026), s = H * (0.05 + 0.03 * Math.sin(t * 7 + i * 1.3)) * (1 - Math.abs(i - 7) / 12);
            const y = hz + H * 0.02;
            g.fillStyle = 'rgba(230,80,20,.8)'; g.beginPath(); g.moveTo(x - s * 0.5, y); g.quadraticCurveTo(x - s * 0.3, y - s, x + Math.sin(t * 5 + i) * s * 0.2, y - s * 2); g.quadraticCurveTo(x + s * 0.3, y - s, x + s * 0.5, y); g.fill();
            g.fillStyle = 'rgba(255,200,80,.85)'; g.beginPath(); g.arc(x, y - s * 0.4, s * 0.25, 0, Math.PI * 2); g.fill();
          }
          const gl = g.createRadialGradient(W / 2, hz, 0, W / 2, hz, W * 0.5);
          gl.addColorStop(0, `rgba(255,110,30,${0.18 + 0.06 * Math.sin(t * 6)})`); gl.addColorStop(1, 'rgba(255,80,20,0)');
          g.fillStyle = gl; g.fillRect(0, 0, W, H);
        }
        if (fx.includes('embers') || fx.includes('fire')) for (const [a, b, c] of parts.slice(0, 50)) {
          const life = (t * (0.08 + c * 0.1) + b) % 1, x = W * (0.25 + a * 0.5) + Math.sin(t * 2 + a * 9) * 12, y = hz + H * 0.05 - life * H * 0.6;
          g.fillStyle = `rgba(255,${150 + c * 80 | 0},60,${(1 - life) * 0.9})`; g.fillRect(x, y, 2.5, 2.5);
        }
        if (fx.includes('smoke')) for (const [a, b, c] of parts.slice(0, 12)) {
          const life = (t * 0.03 + b) % 1, x = W * (0.2 + a * 0.6) + life * W * 0.08, y = hz - life * H * 0.4, r = H * (0.05 + life * 0.14);
          const sg = g.createRadialGradient(x, y, 0, x, y, r); sg.addColorStop(0, `rgba(60,55,55,${0.3 * (1 - life)})`); sg.addColorStop(1, 'rgba(60,55,55,0)');
          g.fillStyle = sg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
        }
        if (fx.includes('snow')) { g.fillStyle = 'rgba(255,255,255,.85)'; for (const [a, b, c] of parts) { const y = ((t * (0.04 + c * 0.05) + b) % 1) * H, x = (a * W + Math.sin(t + c * 7) * 18) % W; g.beginPath(); g.arc(x, y, 1 + c * 2, 0, Math.PI * 2); g.fill(); } }
        if (fx.includes('stars')) for (const [a, b, c] of parts.slice(0, 25)) { g.fillStyle = `rgba(255,255,240,${0.4 + 0.6 * Math.abs(Math.sin(t * (1 + c * 2) + a * 9))})`; g.fillRect(a * W, b * hz * 0.8, 2, 2); }
        if (fx.includes('rays')) {
          g.save(); g.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 4; i++) {
            const x = W * (0.15 + i * 0.22), a = 0.06 + 0.04 * Math.sin(t * 0.8 + i * 1.7);
            const rg = g.createLinearGradient(x, 0, x + W * 0.2, H); rg.addColorStop(0, `rgba(255,230,170,${a})`); rg.addColorStop(1, 'rgba(255,230,170,0)');
            g.fillStyle = rg; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + W * 0.06, 0); g.lineTo(x + W * 0.3, H); g.lineTo(x + W * 0.16, H); g.closePath(); g.fill();
          }
          g.restore();
        }
        if (fx.includes('banners')) for (let i = 0; i < 3; i++) {     // fanions qui flottent au vent
          const x = W * (0.12 + i * 0.38), y = hz - H * 0.08, L = H * 0.09;
          g.strokeStyle = '#2a1e14'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + L); g.lineTo(x, y - L * 0.2); g.stroke();
          g.fillStyle = '#2f5fbf'; g.beginPath(); g.moveTo(x, y - L * 0.2);
          for (let k = 0; k <= 6; k++) g.lineTo(x + k * L * 0.12, y - L * 0.2 + Math.sin(t * 4 + k * 0.9 + i) * L * 0.05 * k / 6);
          for (let k = 6; k >= 0; k--) g.lineTo(x + k * L * 0.12, y + L * 0.25 + Math.sin(t * 4 + k * 0.9 + i) * L * 0.05 * k / 6);
          g.closePath(); g.fill();
        }
      }
      // le tableau suivant est peint à l'avance, pendant que celui-ci est à l'écran
      function prefetch() { const k = si + 1; setTimeout(() => { if (!closed && W && k < C.scenes.length && !C.scenes[k].map) staticOf(k); }, 1500); }
      showLine(); prefetch();
      raf = requestAnimationFrame(frame);
    }, true, 'full');
  }

  // Les cinématiques déjà vues (bataille gagnée), à revoir depuis le camp.
  function gallery() {
    const p = h.progress();
    ui.setBackdrop('night');
    ui.showPanel(box => {
      box.append(el('h2', null, '🎬 Cinématiques'));
      const list = [['prologue', true]];
      for (const [i, k] of Object.entries(LEVEL_CINEMA)) {
        list.push([k, p.stars[+i] > 0]);
        if (+i === PART2 - 1) list.push(['retour', p.stars[+i] > 0]);
      }
      const wrap = el('div', 'bt-big');
      for (const [k, open] of list) {
        const b = btn('', '', () => { if (open) cinema(k, gallery); });
        b.disabled = !open;
        const txt = el('span'); txt.append(el('b', null, open ? CINEMAS[k].title : '???'), el('small', null, open ? `${CINEMAS[k].scenes.length} tableau${CINEMAS[k].scenes.length > 1 ? 'x' : ''}` : 'Gagnez d’autres batailles pour la débloquer.'));
        b.append(el('span', 'bt-bi', open ? '🎬' : '🔒'), txt);
        wrap.append(b);
      }
      box.append(wrap);
      end(box, [{ label: '← Camp', primary: true, onClick: hub }]);
    }, true);
  }

  // ---------- Accueil : continuer, ou commencer avec une difficulté ----------
  function menu() {
    const p = h.progress();
    ui.setBackdrop('title');
    ui.showPanel(box => {
      box.append(el('h2', null, '📜 ' + CAMPAIGN_TITLE));
      box.append(el('p', null, `${LEVELS.length} batailles en ${CHAPTERS.length} chapitres, dont ${LEVELS.filter(l => l.boss).length} contre des chefs ennemis sur des terrains uniques. Vous commencez avec peu de soldats et peu d’argent ; chaque victoire remplit le trésor et rapporte de la gloire pour faire grandir votre arbre de compétences.`));
      if (p) {
        const done = p.stars.filter(Boolean).length;
        box.append(el('div', 'bt-stats', `En cours : ${CAMP_DIFFICULTIES[p.diff].label} · ${done} / ${LEVELS.length} batailles gagnées`));
        end(box, [{ label: '▶ Continuer la campagne', primary: true, onClick: hub }]);
        box.append(el('div', 'bt-lbl', 'Ou recommencer depuis le début (la progression actuelle sera effacée) :'));
      } else box.append(el('div', 'bt-lbl', 'Choisissez la difficulté :'));
      const wrap = el('div', 'bt-big');
      for (const [k, d] of Object.entries(CAMP_DIFFICULTIES)) {
        const b = btn('', p ? '' : k === 'capitaine' ? 'bt-primary' : '', () => {
          if (p && !b.dataset.sure) { b.dataset.sure = '1'; b.querySelector('small').textContent = 'Touchez encore pour confirmer : la campagne en cours sera effacée.'; return; }
          h.save(newProgress(k)); h.preview(0); cinema('prologue', () => dialogue(INTRO, hub, CAMPAIGN_TITLE, 'title'));
        });
        const txt = el('span'); txt.append(el('b', null, d.label), el('small', null, d.desc));
        b.append(el('span', 'bt-bi', k === 'recrue' ? '🌱' : k === 'capitaine' ? '⚔' : k === 'marechal' ? '💀' : '🔥'), txt);
        wrap.append(b);
      }
      box.append(wrap);
      end(box, [{ label: '← Menu', onClick: h.title }]);
    });
  }

  // ---------- Le camp : les batailles par chapitre ----------
  function hub() {
    const p = h.progress();
    if (!p) { menu(); return; }
    const e = effects(p), next = nextLevel(p);
    h.preview(next);
    ui.setBackdrop('camp');
    ui.showPanel(box => {
      box.append(el('h2', null, '⛺ Le camp — ' + CAMPAIGN_TITLE));
      box.append(el('div', 'bt-stats',
        `💰 Trésor : ${p.treasury}${e.gold ? ` (+${e.gold} % → ${battleBudget(p)})` : ''} · ✨ Gloire : ${p.glory} · 👥 Effectif : ${e.cap}`));
      box.append(el('p', 'bt-hint', 'Troupes disponibles : ' + unitNames(e.allowed) + '.'));
      const top = el('div', 'bt-end');
      end1(top, { label: '▶ Bataille ' + (next + 1) + ' : ' + LEVELS[next].title, primary: true, onClick: () => brief(next) });
      end1(top, { label: `🌳 Arbre de compétences (${p.glory} ✨)`, onClick: () => tree(hub) });
      box.append(top);
      for (let c = 0; c < CHAPTERS.length; c++) {
        const lv = LEVELS.filter(L => L.ch === c);
        const part = PARTS.findIndex((P, k) => lv[0].i >= P.from && (!PARTS[k + 1] || lv[0].i < PARTS[k + 1].from));
        if (lv[0].i === PARTS[part].from) {
          box.append(el('div', 'bt-lbl', PARTS[part].title));
          // La seconde partie reste une surprise tant que la première n'est pas finie.
          if (part > 0 && !finished(p)) { box.append(el('p', 'bt-hint', '🔒 Terminez la première partie pour découvrir la suite de l’histoire.')); break; }
        }
        const won = lv.filter(L => p.stars[L.i]).length;
        box.append(el('div', 'bt-ch', `${CHAPTERS[c]} · ${won} / ${lv.length}`));
        const grid = el('div', 'bt-lvgrid');
        for (const L of lv) {
          const open = levelOpen(p, L.i);
          const b = btn('', 'bt-lvt' + (L.boss ? ' bt-boss' : '') + (open && L.i === next && !p.stars[L.i] ? ' bt-next' : ''), () => { if (open) brief(L.i); });
          b.disabled = !open; b.title = L.title;
          b.append(el('span', 'bt-n', L.boss ? '👑' : String(L.i + 1)), el('span', 'bt-st', open ? starText(p.stars[L.i]) : '🔒'));
          grid.append(b);
        }
        box.append(grid);
      }
      const bottom = [{ label: '← Menu principal', onClick: h.title }, { label: '🎬 Cinématiques', onClick: gallery }];
      if (finished(p)) bottom.unshift({ label: '📖 Épilogue I', onClick: () => dialogue(EPILOGUE, hub, 'Épilogue de la première partie', 'dawn') });
      if (finishedAll(p)) bottom.unshift({ label: '📖 Épilogue II', onClick: () => dialogue(EPILOGUE2, hub, 'Épilogue', 'dawn') });
      end(box, bottom);
    }, true);
  }

  // ---------- Avant une bataille : dialogue, puis fiche ----------
  function brief(i) {
    const L = LEVELS[i];
    h.preview(i);
    dialogue(L.pre, () => card(i), `${CHAPTERS[L.ch]} · bataille ${i + 1}${L.boss ? ' · ⚠ chef ennemi' : ''}`, L.boss ? 'title' : 'camp');
  }

  function card(i) {
    const p = h.progress(), L = LEVELS[i], e = effects(p);
    h.preview(i);
    ui.setBackdrop(L.boss ? 'title' : 'camp');
    ui.showPanel(box => {
      box.append(el('div', 'bt-ch', `${CHAPTERS[L.ch]} · bataille ${i + 1} / ${LEVELS.length}`));
      box.append(el('h2', null, (L.boss ? '👑 ' : '') + L.title));
      const leg = el('div', 'bt-legend');
      const vet = L.foe.hp ? ` (vétérans : +${L.foe.hp} % ❤ et ⚔)` : '';
      leg.append(el('span', null, 'Terrain'), el('span', null, MAP_LABELS[L.map] + (L.boss ? ' (carte unique)' : '')),
        el('span', null, 'Ennemi'), el('span', null, `${L.foe.name}, environ ${foeBudget(p, i)} crédits${vet}`),
        el('span', null, 'Votre armée'), el('span', null, `${battleBudget(p)} crédits, ${e.cap} soldats au plus`),
        el('span', null, 'Meilleur score'), el('span', null, starText(p.stars[i])));
      box.append(leg);
      box.append(el('p', 'bt-hint', 'L’armée ennemie est visible avant le combat : adaptez votre placement. ★ victoire, ★★ si 30 % de votre armée est encore debout, ★★★ à partir de 60 %.'));
      end(box, [{ label: '← Camp', onClick: hub }, { label: '💬 Revoir', onClick: () => brief(i) },
        { label: '🌳 Arbre', onClick: () => tree(() => card(i)) }, { label: '⚔ Au combat', primary: true, onClick: () => h.play(i) }]);
    });
  }

  // ---------- Arbre de compétences en étoile (plein écran) ----------
  // En haut : titre, gloire, « Retour ». Au centre : l'arbre. En bas : la fiche du point choisi (Acheter / Quitter).
  function tree(back) {
    const p = h.progress();
    let sel = null, raf = 0, closed = false;
    const leave = () => {
      if (closed) return;
      closed = true; cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey, true);
      back();
    };
    const onKey = ev => {
      if (ev.key !== 'Escape') return;
      ev.stopPropagation(); ev.preventDefault();
      if (sel) { sel = null; showInfo(); } else leave();
    };
    window.addEventListener('keydown', onKey, true);
    ui.setBackdrop('night');
    ui.showPanel(box => {
      const head = el('div', 'bt-thead');
      const glory = el('div', 'bt-stats');
      head.append(btn('← Retour', '', leave), el('h2', null, '🌳 Arbre de compétences'), glory,
        btn('↺ Rembourser', '', () => {
          resetTree(p); h.save(p); sel = null; ui.toast('Gloire remboursée.'); showInfo();
        }));
      const wrap = el('div', 'bt-treewrap');
      const cv = document.createElement('canvas');
      const zb = el('div', 'bt-treezoom');
      let zoom = 1, panX = 0, panY = 0;
      // Zoom autour d'un point de l'écran (centre de la vue par défaut, ou entre les deux doigts) : ce point reste en place.
      const setZoom = (f, ax, ay) => {
        const z = Math.max(0.6, Math.min(6, zoom * f)); f = z / zoom;
        if (geo && f !== 1) {
          if (ax === undefined) { ax = geo.w / 2; ay = geo.hgt / 2; }
          // cx (sans pan) est relatif au zoom ; on corrige le pan pour garder le point ancré
          const bx = geo.cx - panX, by = geo.cy - panY, ox = geo.w / 2, oy = geo.cy0;
          const ncx = ox + (bx - ox) * f, ncy = oy + (by - oy) * f;
          panX = ax - (ax - geo.cx) * f - ncx; panY = ay - (ay - geo.cy) * f - ncy;
        }
        zoom = z;
      };
      zb.append(btn('+', '', () => setZoom(1.4)), btn('−', '', () => setZoom(1 / 1.4)), btn('⤢', '', () => { zoom = 1; panX = 0; panY = 0; }));
      const hint = el('div', 'bt-thint', 'Touchez un point de l’arbre pour voir l’amélioration. Les points dorés en pointillés peuvent être achetés. Glissez pour déplacer l’arbre, pincez pour zoomer.');
      const sheet = el('div', 'bt-sheet');
      wrap.append(cv, zb, hint, sheet);
      box.append(head, wrap);

      let geo = null;
      function layout() {
        const w = wrap.clientWidth || 600, hgt = wrap.clientHeight || 400;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(hgt * dpr)) {
          cv.width = Math.round(w * dpr); cv.height = Math.round(hgt * dpr); cv.style.width = w + 'px'; cv.style.height = hgt + 'px';
        }
        // Cadrage : on ne montre que ce qui est révélé (l'arbre s'agrandit, la vue recule avec lui).
        const vis = NODES.filter(n => nodeState(p, n.id) !== 'hidden');
        let x0 = -1.9, x1 = 1.9, y0 = -1.9, y1 = 1.9;
        for (const n of vis) { x0 = Math.min(x0, n.x - 0.8); x1 = Math.max(x1, n.x + 0.8); y0 = Math.min(y0, n.y - 0.8); y1 = Math.max(y1, n.y + 1.0); }
        // La fiche du bas cache une partie de l'écran : on remonte l'arbre quand elle est ouverte.
        const sheetH = sel ? Math.min(sheet.offsetHeight || 0, hgt * 0.5) : 0, avail = hgt - sheetH;
        const fit = Math.min(w / (x1 - x0), avail / (y1 - y0)), s0 = fit * zoom;
        // On garde au moins un bout de l'arbre à l'écran, quel que soit le glissement.
        const mx = Math.max(w, (x1 - x0) * s0) * 0.5, my = Math.max(avail, (y1 - y0) * s0) * 0.5;
        panX = Math.max(-mx, Math.min(mx, panX)); panY = Math.max(-my, Math.min(my, panY));
        geo = { w, hgt, dpr, s: s0, cx: w / 2 - (x0 + x1) / 2 * s0 + panX, cy: avail / 2 - (y0 + y1) / 2 * s0 + panY, cy0: avail / 2, vis };
      }
      const pos = n => [geo.cx + n.x * geo.s, geo.cy + n.y * geo.s];
      const R = () => Math.max(13, Math.min(28, geo.s * 0.3));

      function draw(now = performance.now()) {
        layout();
        glory.textContent = `✨ ${p.glory} gloire · ${p.nodes.length} / ${NODES.length}`;
        const g = cv.getContext('2d');
        g.setTransform(geo.dpr, 0, 0, geo.dpr, 0, 0);
        g.clearRect(0, 0, geo.w, geo.hgt);
        const bgr = g.createRadialGradient(geo.cx, geo.cy, 10, geo.cx, geo.cy, Math.max(geo.w, geo.hgt) * 0.7);
        bgr.addColorStop(0, 'rgba(60,72,110,.55)'); bgr.addColorStop(1, 'rgba(5,7,15,.25)');
        g.fillStyle = bgr; g.fillRect(0, 0, geo.w, geo.hgt);
        const r = R(), pulse = 0.5 + 0.5 * Math.sin(now / 350);
        // Liens
        for (const n of geo.vis) {
          const [x, y] = pos(n), [px, py] = n.p ? pos(nodeById(n.p)) : [geo.cx, geo.cy];
          const owned = p.nodes.includes(n.id);
          if (owned) { g.strokeStyle = 'rgba(255,210,110,.35)'; g.lineWidth = 10; g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); }
          g.strokeStyle = owned ? '#f0c860' : 'rgba(200,210,230,.4)'; g.lineWidth = owned ? 4 : 2;
          g.setLineDash(owned ? [] : [5, 6]); g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke();
        }
        g.setLineDash([]);
        // Centre : l'armée
        const cg = g.createRadialGradient(geo.cx, geo.cy, 0, geo.cx, geo.cy, r * 2.4);
        cg.addColorStop(0, 'rgba(255,215,120,.6)'); cg.addColorStop(1, 'rgba(255,215,120,0)');
        g.fillStyle = cg; g.beginPath(); g.arc(geo.cx, geo.cy, r * 2.4, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#e0b84a'; g.beginPath(); g.arc(geo.cx, geo.cy, r * 1.3, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#fff2c0'; g.lineWidth = 2; g.stroke();
        g.font = `${Math.round(r * 1.2)}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2a1a06'; g.fillText('⚔', geo.cx, geo.cy + 1);
        // Points
        for (const n of geo.vis) {
          const [x, y] = pos(n), st = nodeState(p, n.id);
          if (st === 'buyable') {
            const gg = g.createRadialGradient(x, y, r * 0.8, x, y, r * (1.6 + pulse * 0.5));
            gg.addColorStop(0, 'rgba(255,210,90,.55)'); gg.addColorStop(1, 'rgba(255,210,90,0)');
            g.fillStyle = gg; g.beginPath(); g.arc(x, y, r * 2.1, 0, Math.PI * 2); g.fill();
          }
          const fill = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
          if (st === 'owned') { fill.addColorStop(0, '#4f8a5c'); fill.addColorStop(1, '#214630'); }
          else if (st === 'buyable') { fill.addColorStop(0, '#6a5a30'); fill.addColorStop(1, '#2e2610'); }
          else { fill.addColorStop(0, '#3a4252'); fill.addColorStop(1, '#1c212c'); }
          g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
          g.lineWidth = sel === n.id ? 4 : 3;
          g.strokeStyle = sel === n.id ? '#ffffff' : st === 'owned' ? '#f0c860' : st === 'buyable' ? '#ffcf4a' : '#6b7587';
          if (st === 'buyable' && sel !== n.id) g.setLineDash([6, 4]);
          g.stroke(); g.setLineDash([]);
          g.globalAlpha = st === 'poor' ? 0.55 : 1;
          if (n.eff.unlock) {
            const spr = sprite(n.eff.unlock, '#2f6fdf'), k = (r * 1.7) / Math.max(spr.width, spr.height);
            g.drawImage(spr, x - spr.width * k / 2, y - spr.height * k * 0.62, spr.width * k, spr.height * k);
          } else {
            g.font = `${Math.round(r * 0.95)}px system-ui`; g.fillStyle = '#fff'; g.fillText(nodeIcon(n), x, y + 1);
          }
          g.globalAlpha = 1;
          if (st !== 'owned') {
            g.font = `bold ${Math.round(Math.max(11, r * 0.55))}px system-ui`;
            g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(n.cost + '✨', x, y + r + 10);
            g.fillStyle = st === 'buyable' ? '#ffd866' : '#aab3c2'; g.fillText(n.cost + '✨', x, y + r + 10);
          }
        }
      }
      // Petite animation (les points achetables brillent) tant que l'arbre est affiché.
      const loop = now => {
        if (closed || !cv.isConnected) { closed = true; window.removeEventListener('keydown', onKey, true); return; }
        draw(now); raf = requestAnimationFrame(loop);
      };

      // Fiche du bas : ce que fait l'amélioration, puis « Acheter » et « Quitter ».
      function showInfo() {
        hint.classList.toggle('bt-hidden', !!sel);
        sheet.classList.toggle('bt-open', !!sel);
        if (!sel) return;
        sheet.replaceChildren();
        const n = nodeById(sel), st = nodeState(p, sel), br = BRANCHES.find(b => b.id === n.br);
        const ico = el('div', 'bt-sico');
        if (n.eff.unlock) {
          const c = document.createElement('canvas'); c.width = c.height = 96;
          const spr = sprite(n.eff.unlock, '#2f6fdf'), k = 96 / Math.max(spr.width, spr.height);
          c.getContext('2d').drawImage(spr, (96 - spr.width * k) / 2, 96 - spr.height * k, spr.width * k, spr.height * k);
          ico.append(c);
        } else ico.textContent = nodeIcon(n) || '★';
        const tt = el('div');
        tt.append(el('div', 'bt-who', n.name), el('div', 'bt-role', 'Branche : ' + br.name));
        const shead = el('div', 'bt-shead'); shead.append(ico, tt);
        const state = st === 'owned' ? '✓ Déjà acquise.'
          : st === 'buyable' ? `Coût : ${n.cost} ✨ (vous avez ${p.glory} ✨).`
          : `Coût : ${n.cost} ✨. Il vous manque ${n.cost - p.glory} ✨ : gagnez des batailles et des étoiles.`;
        sheet.append(shead, el('p', null, n.desc), el('div', 'bt-sstate', state));
        const row = el('div', 'bt-end');
        if (st !== 'owned') {
          const b = btn(`Acheter · ${n.cost} ✨`, 'bt-primary', () => {
            if (buy(p, n.id)) { h.save(p); ui.toast(`${n.name} : acquise !`); showInfo(); }
            else ui.toast('Pas assez de gloire : gagnez des batailles et des étoiles.');
          });
          if (st !== 'buyable') b.disabled = true;
          row.append(b);
        }
        row.append(btn('Quitter', '', () => { sel = null; showInfo(); }));
        sheet.append(row);
      }

      // Toucher un point : le sélectionner. Toucher le vide : fermer la fiche. Glisser un doigt : déplacer l'arbre.
      // Pincer à deux doigts : zoomer. Molette (ou pavé tactile) : zoom autour du pointeur.
      const pts = new Map();
      let tap = null, pinch = null;
      const local = ev => { const rc = cv.getBoundingClientRect(); return [ev.clientX - rc.left, ev.clientY - rc.top]; };
      cv.addEventListener('pointerdown', ev => {
        ev.preventDefault();
        try { cv.setPointerCapture(ev.pointerId); } catch {}
        pts.set(ev.pointerId, local(ev));
        if (pts.size === 1) tap = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, moved: false };
        else { tap = null; const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; }
      });
      cv.addEventListener('pointermove', ev => {
        const prev = pts.get(ev.pointerId);
        if (!prev) return;
        const cur = local(ev);
        pts.set(ev.pointerId, cur);
        if (pts.size >= 2 && pinch) {
          const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          panX += m[0] - pinch.m[0]; panY += m[1] - pinch.m[1];
          layout(); setZoom(d / pinch.d, m[0], m[1]);
          pinch = { d, m };
          return;
        }
        if (tap && Math.hypot(ev.clientX - tap.x, ev.clientY - tap.y) > 8) tap.moved = true;
        if (!tap || tap.moved) { panX += cur[0] - prev[0]; panY += cur[1] - prev[1]; }
      });
      const up = ev => {
        if (!pts.has(ev.pointerId)) return;
        pts.delete(ev.pointerId);
        if (pts.size < 2) pinch = null;
        const t = tap; tap = null;
        if (ev.type !== 'pointerup' || !t || t.id !== ev.pointerId || t.moved || !geo) return;
        const [x, y] = local(ev), r = R() + 10;
        let best = null, bd = r * r;
        for (const n of geo.vis) { const [nx, ny] = pos(n), d = (nx - x) ** 2 + (ny - y) ** 2; if (d <= bd) { bd = d; best = n.id; } }
        sel = best; showInfo();
      };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', up);
      cv.addEventListener('wheel', ev => {
        ev.preventDefault(); const [x, y] = local(ev);
        if (ev.ctrlKey) setZoom(Math.exp(-ev.deltaY / 100), x, y);              // pincement sur pavé tactile
        else setZoom(ev.deltaY < 0 ? 1.15 : 1 / 1.15, x, y);
      }, { passive: false });
      raf = requestAnimationFrame(loop);
      // On ouvre directement la fiche du premier point achetable, s'il y en a un.
      const first = NODES.find(n => nodeState(p, n.id) === 'buyable');
      sel = first ? first.id : null;
      showInfo();
    }, true, 'full');
  }

  // ---------- Après la bataille ----------
  function win(i, r, retry) {
    const L = LEVELS[i];
    // Fin d'une partie (première victoire) : épilogue, puis, après la première partie, le début de la seconde.
    const afterSummary = () => {
      if (!r.first) return hub();
      if (i === PART2 - 1) return dialogue(EPILOGUE, () => cinema('retour', () => dialogue(INTRO2, hub, PARTS[1].title, 'night')), 'Épilogue de la première partie', 'dawn');
      if (i === LEVELS.length - 1) return dialogue(EPILOGUE2, hub, 'Épilogue', 'dawn');
      hub();
    };
    const summary = () => { ui.setBackdrop('dawn'); ui.showPanel(box => {
      box.append(el('h2', null, `🏆 Victoire — ${L.title}`));
      box.append(el('div', 'bt-stats bt-bigstars', starText(r.stars)));
      const gains = [];
      if (r.gold) gains.push(`+${r.gold} crédits au trésor`);
      if (r.glory) gains.push(`+${r.glory} ✨ gloire`);
      box.append(el('p', null, gains.length ? 'Récompense : ' + gains.join(', ') + '.'
        : 'Pas de nouvelle récompense : faites mieux que votre meilleur score pour gagner de la gloire.'));
      const ends = r.first && (i === PART2 - 1 || i === LEVELS.length - 1);
      end(box, [{ label: 'Rejouer', onClick: retry }, { label: ends ? 'Épilogue' : 'Continuer', primary: true, onClick: afterSummary }]);
    }); };
    const cine = LEVEL_CINEMA[i];
    const afterPost = () => (cine ? cinema(cine, summary) : summary());
    if (r.first) dialogue(L.post, afterPost, `🏆 Victoire — ${L.title}`, 'dawn'); else summary();
  }

  function loss(i, retry) {
    const L = LEVELS[i];
    ui.setBackdrop('night');
    ui.showPanel(box => {
      box.append(el('h2', null, `💀 Défaite — ${L.title}`));
      box.append(el('p', null, 'Vos troupes se replient. Changez votre placement, essayez d’autres troupes, ou faites grandir votre arbre de compétences avant de retenter.'));
      end(box, [{ label: '← Camp', onClick: hub }, { label: '🌳 Arbre', onClick: () => tree(() => loss(i, retry)) },
        { label: 'Réessayer', primary: true, onClick: retry }]);
    });
  }

  return { menu, hub, brief, tree, win, loss, cinema, gallery };
}

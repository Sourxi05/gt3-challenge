// campaign.js — Mode campagne « La Couronne de Cendre » : niveaux, arbre de compétences et progression.
// Aucune dépendance au DOM : tout se teste avec Node. La progression est sauvegardée par ctx.save('campagne').
// Le récit (personnages, dialogues) est dans story.js.

import { UNITS, UNIT_ORDER, bossCell } from './rules.js';
import { LEVELS as STORY, FACTIONS, CHAPTERS, INTRO, EPILOGUE, CHARACTERS, INTRO2, EPILOGUE2, PARTS, CINEMAS, LEVEL_CINEMA } from './story.js';

export { CHAPTERS, INTRO, EPILOGUE, CHARACTERS, INTRO2, EPILOGUE2, PARTS, CINEMAS, LEVEL_CINEMA };
export const CAMPAIGN_TITLE = 'La Couronne de Cendre';

export const CAMP_DIFFICULTIES = {
  recrue: { label: 'Recrue', foe: 80, desc: 'Des ennemis moins nombreux, pour profiter de l’histoire.' },
  capitaine: { label: 'Capitaine', foe: 100, desc: 'L’expérience prévue : il faudra bien choisir ses améliorations.' },
  marechal: { label: 'Maréchal', foe: 115, desc: 'Des armées ennemies plus grandes. Chaque erreur se paie.' },
  impossible: { label: 'Impossible', foe: 150, vet: 15, desc: 'Armées ennemies 1,5 fois plus grandes, vétérans renforcés. Pour les stratèges endurcis.' },
};
// Décor de chaque chapitre : les bâtiments des cartes montrent l'avancée de l'histoire.
export const CHAPTER_THEMES = ['marche', 'abbaye', 'barons', 'cendre', 'cendre', 'barons', 'abbaye'];

export const START = { treasury: 150, glory: 2, cap: 18 };

// ---------- Niveaux ----------
// Budget ennemi, vétérans et récompenses augmentent avec le numéro de la bataille ; les boss sont plus durs et rapportent plus.
// Réglage fin après simulation sur les grandes cartes (batailles trop dures pour leur rang).
const TUNE = { 2: 0.85, 17: 0.8, 36: 0.85, 38: 0.85, 40: 0.85, 50: 0.85, 60: 0.85 };
export const LEVELS = STORY.map((s, i) => {
  const F = FACTIONS[s.f];
  const two = i >= PARTS[1].from, k = i - PARTS[1].from;
  // Seconde partie : l'ennemi est plus fort dès le départ, mais grandit moins vite (vos effectifs sont limités).
  const vet = (two ? 20 + Math.floor(k / 10) * 5 : Math.floor(i / 8) * 5) + (s.boss ? 5 : 0);
  return {
    i, ch: Math.floor(i / 10), part: i >= PARTS[1].from ? 1 : 0, title: s.t, map: s.map, theme: CHAPTER_THEMES[Math.min(CHAPTER_THEMES.length - 1, Math.floor(i / 10))], boss: !!s.boss, seed: 7001 + i * 7919,
    pre: s.pre, post: s.post,
    // Les montants sont ceux de la première version × 1,5 (cartes plus grandes, armées plus nombreuses).
    gold: Math.floor(((s.boss ? 15 : 0) + 12 + Math.floor(i * 3 / 10)) * 3 / 2),
    foe: { name: F.name, w: F.w, fixed: (s.fixed || []).map(([t, x, y]) => [t, ...bossCell(x, y)]), hp: vet, dmg: vet,
      budget: Math.round((two ? 1100 + 50 * k : 70 + 14 * i + i * i * 0.16) * 1.5 * (TUNE[i] || 1) * (s.bm || (s.boss ? 0.92 : 1))) },
  };
});

// ---------- Arbre de compétences ----------
// Une étoile : l'armée au centre, une branche par troupe (et une pour le commandement).
// Chaque nœud : parent (p), coût, effet. Seuls les nœuds achetés et leurs enfants directs sont visibles :
// l'arbre s'agrandit à chaque achat.
// eff : { unlock: type } | { cap: n } | { gold: % } | { all: { hp|dmg } } | { up: { ...améliorations du type de la branche } }

export const BRANCHES = [
  { id: 'cmd', name: 'Commandement', icon: '👑' },
  { id: 'fantassin' }, { id: 'piquier' }, { id: 'bouclier' }, { id: 'cavalier' }, { id: 'chevalier' },
  { id: 'soigneur' }, { id: 'tour' }, { id: 'catapulte' }, { id: 'arbaletrier' }, { id: 'archer' },
];
BRANCHES.forEach((b, k) => { b.angle = -Math.PI / 2 + k * 2 * Math.PI / BRANCHES.length; if (!b.name) b.name = UNITS[b.id].name; });

const N = (id, br, p, cost, name, eff, desc, side = 0) => ({ id, br, p, cost, name, eff, desc, side });
export const NODES = [
  N('c1', 'cmd', null, 1, 'Sergents', { cap: 5 }, '+5 soldats par bataille.'),
  N('c2', 'cmd', 'c1', 1, 'Intendance', { gold: 10 }, '+10 % de crédits à chaque bataille.', -1),
  N('c3', 'cmd', 'c1', 2, 'Lieutenants', { cap: 6 }, '+6 soldats par bataille.', 1),
  N('c4', 'cmd', 'c2', 3, 'Bannière royale', { all: { dmg: 8 } }, 'Toutes les troupes : +8 % de dégâts.', -1),
  N('c5', 'cmd', 'c2', 2, 'Trésorier royal', { gold: 15 }, '+15 % de crédits à chaque bataille.', 1),
  N('c6', 'cmd', 'c3', 3, 'État-major', { cap: 7 }, '+7 soldats par bataille.', -1),
  N('c7', 'cmd', 'c3', 3, 'Discipline', { all: { hp: 8 } }, 'Toutes les troupes : +8 % de points de vie.', 1),
  N('c8', 'cmd', 'c6', 4, 'Grand connétable', { cap: 8 }, '+8 soldats par bataille.'),
  N('ry', 'cmd', 'c8', 3, 'Le Roi', { unlock: 'roi' }, 'Débloque le roi (95 crédits, un seul par armée) et son médecin royal. Au début du combat, il fait d’une de vos troupes un héros (vie, dégâts et cadence ×3) ; s’il meurt, le héros se déchaîne (dégâts et cadence ×9) mais perd la moitié de sa vie.'),
  N('c9', 'cmd', 'c4', 4, 'Cri de guerre', { all: { dmg: 7 } }, 'Toutes les troupes : +7 % de dégâts.'),
  N('o1', 'cmd', 'c5', 2, 'Ordre : tenir la position', { order: 1 }, 'Avant le combat, touchez une de vos troupes pour lui ordonner de ne pas bouger pendant 1 seconde à 1 minute, au choix avec un curseur (elle tire ou frappe quand même ce qui passe à portée).'),
  N('o2', 'cmd', 'c7', 3, 'Ordre : manœuvre', { order: 2 }, 'Avant le combat, tracez une flèche depuis une de vos troupes : elle suit ce chemin sans s’arrêter (pour contourner des tours et surprendre les archers), puis se bat normalement.'),

  N('f0', 'fantassin', null, 0, 'Fantassins', { unlock: 'fantassin' }, 'Le cœur de l’armée. Disponible dès le début.'),
  N('f1', 'fantassin', 'f0', 1, 'Cottes de mailles', { up: { hp: 20 } }, 'Fantassins : +20 % de points de vie.', -1),
  N('f2', 'fantassin', 'f0', 2, 'Lames trempées', { up: { dmg: 20 } }, 'Fantassins : +20 % de dégâts.', 1),
  N('f3', 'fantassin', 'f1', 2, 'Formation serrée', { up: { form: 25 } }, 'Un fantassin collé à 2 alliés subit 25 % de dégâts en moins.'),
  N('f4', 'fantassin', 'f2', 3, 'Vétérans', { up: { regen: 3 } }, 'Les fantassins regagnent 3 points de vie par seconde.'),

  N('p0', 'piquier', null, 1, 'Piquiers', { unlock: 'piquier' }, 'Débloque le piquier : triple dégâts contre la cavalerie, arrête les charges.'),
  N('p1', 'piquier', 'p0', 2, 'Hérisson', { up: { thorns: 50 } }, 'Un cavalier qui frappe un piquier se blesse : il subit la moitié des dégâts qu’il inflige.', -1),
  N('p2', 'piquier', 'p0', 2, 'Piques longues', { up: { rng: 700 } }, 'Piquiers : frappent de plus loin (+0,7 case).', 1),
  N('p3', 'piquier', 'p1', 2, 'Phalange', { up: { red: 20 } }, 'Piquiers : 20 % de dégâts subis en moins.'),

  N('b0', 'bouclier', null, 1, 'Boucliers', { unlock: 'bouclier' }, 'Débloque le bouclier : encaisse les flèches et brise les charges.'),
  N('b1', 'bouclier', 'b0', 2, 'Provocation', { up: { taunt: 1 } }, 'Les ennemis à moins de 3 cases s’acharnent sur vos boucliers plutôt que sur vos tireurs.', -1),
  N('b2', 'bouclier', 'b0', 2, 'Pavois', { up: { rred: 40 } }, 'Boucliers : 40 % de dégâts en moins contre les tirs.', 1),
  N('b3', 'bouclier', 'b1', 2, 'Muraille', { up: { hp: 30 } }, 'Boucliers : +30 % de points de vie.'),

  N('a0', 'archer', null, 0, 'Archers', { unlock: 'archer' }, 'Tireurs de base. Disponibles dès le début.'),
  N('a1', 'archer', 'a0', 1, 'Flèches affûtées', { up: { dmg: 20 } }, 'Archers : +20 % de dégâts.', -1),
  N('a2', 'archer', 'a0', 2, 'Arcs longs', { up: { rng: 1000 } }, 'Archers : +1 case de portée.', 1),
  N('a3', 'archer', 'a1', 2, 'Flèche perforante', { up: { pierce: 60 } }, 'La flèche traverse sa cible et touche l’ennemi juste derrière (60 % des dégâts).', -1),
  N('a4', 'archer', 'a3', 3, 'Flèches enflammées', { up: { burn: 3 } }, 'Les ennemis touchés brûlent : 3 points de vie par seconde pendant 4 s.'),
  N('a5', 'archer', 'a2', 3, 'Tir rapide', { up: { cd: 20 } }, 'Archers : tirent 20 % plus souvent.', -1),
  N('a6', 'archer', 'a2', 2, 'Œil de faucon', { up: { acc: 10 } }, 'Archers : ratent moins (20 % de flèches ratées au lieu de 30 %).', 1),
  N('a7', 'archer', 'a6', 3, 'Maîtres archers', { up: { acc: 10 } }, 'Archers : ratent encore moins (10 % de flèches ratées).'),

  N('r0', 'arbaletrier', null, 2, 'Arbalétriers', { unlock: 'arbaletrier' }, 'Débloque l’arbalétrier : ses carreaux percent les armures.'),
  N('r1', 'arbaletrier', 'r0', 2, 'Carreaux lourds', { up: { stun: 20 } }, 'Chaque carreau étourdit sa cible pendant 1 s.', -1),
  N('r2', 'arbaletrier', 'r0', 1, 'Pavise', { up: { hp: 40 } }, 'Arbalétriers : +40 % de points de vie.', 1),
  N('r3', 'arbaletrier', 'r1', 3, 'Cranequin', { up: { cd: 25 } }, 'Arbalétriers : rechargent 25 % plus vite.'),

  N('v0', 'cavalier', null, 1, 'Cavaliers', { unlock: 'cavalier' }, 'Débloque le cavalier : rapide, il fond sur les tireurs.'),
  N('v1', 'cavalier', 'v0', 2, 'Haras royaux', { up: { hp: 25 } }, 'Cavaliers : +25 % de points de vie.', -1),
  N('v2', 'cavalier', 'v0', 2, 'Charge dévastatrice', { up: { csplash: 1 } }, 'La charge renverse aussi les ennemis autour de la cible (moitié des dégâts).', 1),
  N('v3', 'cavalier', 'v1', 1, 'Coursiers', { up: { spd: 20 } }, 'Cavaliers : +20 % de vitesse.'),

  N('k0', 'chevalier', null, 3, 'Chevaliers', { unlock: 'chevalier' }, 'Débloque le chevalier : lourd, blindé, redoutable.'),
  N('k1', 'chevalier', 'k0', 2, 'Piétinement', { up: { cstun: 30 } }, 'La charge du chevalier étourdit sa cible pendant 1,5 s.', -1),
  N('k2', 'chevalier', 'k0', 3, 'Armure de plates', { up: { red: 20 } }, 'Chevaliers : 20 % de dégâts subis en moins.', 1),
  N('k3', 'chevalier', 'k1', 2, 'Lances de frêne', { up: { dmg: 25 } }, 'Chevaliers : +25 % de dégâts.'),

  N('s0', 'soigneur', null, 2, 'Soigneurs', { unlock: 'soigneur' }, 'Débloque le soigneur : il soigne les blessés autour de lui.'),
  N('s1', 'soigneur', 's0', 1, 'Herboristes', { up: { dmg: 30 } }, 'Soigneurs : +30 % de soins.', -1),
  N('s2', 'soigneur', 's1', 2, 'Soin de groupe', { up: { gheal: 50 } }, 'Chaque soin soigne aussi les alliés collés au blessé (50 %).'),
  N('s3', 'soigneur', 's0', 3, 'Bénédiction', { up: { aura: 2 } }, 'Les alliés à moins de 3 cases d’un soigneur regagnent 2 points de vie par seconde.', 1),

  N('t0', 'catapulte', null, 3, 'Catapultes', { unlock: 'catapulte' }, 'Débloque la catapulte : très longue portée, dégâts de zone.'),
  N('t1', 'catapulte', 't0', 2, 'Contrepoids', { up: { cd: 25 } }, 'Catapultes : rechargent 25 % plus vite.', -1),
  N('t2', 'catapulte', 't1', 3, 'Feu grégeois', { up: { burn: 4 } }, 'Les pierres enflamment la zone : 4 points de vie par seconde pendant 4 s.'),
  N('t3', 'catapulte', 't0', 1, 'Charpentiers', { up: { hp: 30 } }, 'Catapultes : +30 % de points de vie.', 1),

  N('w0', 'tour', null, 2, 'Tours', { unlock: 'tour' }, 'Débloque la tour : immobile et très solide, un archer tire depuis son sommet.'),
  N('w1', 'tour', 'w0', 2, 'Mâchicoulis', { up: { rng: 1000 } }, 'Tours : +1 case de portée.', -1),
  N('w2', 'tour', 'w0', 2, 'Garnison', { up: { regen: 5 } }, 'Les tours se réparent : 5 points de vie par seconde.', 1),
  N('w3', 'tour', 'w1', 3, 'Carquois garnis', { up: { cd: 30 } }, 'L’archer de la tour tire 30 % plus souvent.'),
  N('w4', 'tour', 'w2', 2, 'Archer d’élite', { up: { acc: 15 } }, 'L’archer de la tour rate moins (15 % de flèches ratées au lieu de 30 %).'),
  // ---------- Seconde partie de l'arbre : des améliorations plus chères, pour les vétérans ----------
  N('c10', 'cmd', 'c8', 4, 'Maréchaux', { cap: 10 }, '+10 soldats par bataille.', -1),
  N('c11', 'cmd', 'c10', 5, 'Grande armée', { cap: 12 }, '+12 soldats par bataille.'),
  N('c12', 'cmd', 'c11', 6, 'Levée en masse', { cap: 15 }, '+15 soldats par bataille.'),
  N('c13', 'cmd', 'c12', 8, 'Légions du royaume', { cap: 20 }, '+20 soldats par bataille.'),
  N('g1', 'cmd', 'o1', 4, 'Impôt de guerre', { gold: 20 }, '+20 % de crédits à chaque bataille.'),
  N('g2', 'cmd', 'g1', 6, 'Trésor de guerre', { gold: 25 }, '+25 % de crédits à chaque bataille.'),
  N('c14', 'cmd', 'c9', 6, 'Étendard du connétable', { all: { dmg: 10 } }, 'Toutes les troupes : +10 % de dégâts.'),
  N('c15', 'cmd', 'o2', 6, 'Vieille garde', { all: { hp: 12 } }, 'Toutes les troupes : +12 % de points de vie.'),
  N('c16', 'cmd', 'c14', 8, 'Aura du vieux général', { all: { hp: 10, dmg: 8 } }, 'Toutes les troupes : +10 % de vie et +8 % de dégâts.'),

  N('f5', 'fantassin', 'f3', 4, 'Garde de fer', { up: { hp: 35, red: 10 } }, 'Fantassins : +35 % de vie et 10 % de dégâts subis en moins.'),
  N('f6', 'fantassin', 'f4', 4, 'Furie', { up: { dmg: 30 } }, 'Fantassins : +30 % de dégâts.'),
  N('f7', 'fantassin', 'f6', 6, 'Légende de la Marche', { up: { regen: 4, spd: 15 } }, 'Fantassins : regagnent 4 PV de plus par seconde et marchent 15 % plus vite.'),
  N('p4', 'piquier', 'p2', 4, 'Forêt de piques', { up: { dmg: 30, hp: 20 } }, 'Piquiers : +30 % de dégâts et +20 % de vie.'),
  N('p5', 'piquier', 'p3', 5, 'Mur de piques', { up: { thorns: 40, red: 15 } }, 'Piquiers : renvoient encore plus de coups aux cavaliers, 15 % de dégâts subis en moins.'),
  N('b4', 'bouclier', 'b2', 4, 'Tortue', { up: { rred: 30, form: 20 } }, 'Boucliers : encore moins touchés par les tirs, et 20 % de dégâts en moins collés à 2 alliés.'),
  N('b5', 'bouclier', 'b3', 5, 'Rempart vivant', { up: { hp: 40, regen: 3 } }, 'Boucliers : +40 % de vie et 3 PV regagnés par seconde.'),
  N('a8', 'archer', 'a4', 5, 'Pluie de flèches', { up: { cd: 20, dmg: 20 } }, 'Archers : tirent 20 % plus souvent et +20 % de dégâts.'),
  N('a9', 'archer', 'a7', 5, 'Tireurs d’élite', { up: { rng: 1000, acc: 5 } }, 'Archers : +1 case de portée, ratent encore moins.'),
  N('r4', 'arbaletrier', 'r2', 4, 'Carreaux perçants', { up: { dmg: 30 } }, 'Arbalétriers : +30 % de dégâts.'),
  N('r5', 'arbaletrier', 'r3', 5, 'Arbalètes à cric', { up: { cd: 20, rng: 1000 } }, 'Arbalétriers : rechargent 20 % plus vite, +1 case de portée.'),
  N('v4', 'cavalier', 'v2', 4, 'Charge fulgurante', { up: { dmg: 30, cstun: 20 } }, 'Cavaliers : +30 % de dégâts, leur charge étourdit 1 s.'),
  N('v5', 'cavalier', 'v3', 5, 'Cavaliers des steppes', { up: { spd: 20, hp: 30 } }, 'Cavaliers : +20 % de vitesse et +30 % de vie.'),
  N('k4', 'chevalier', 'k2', 5, 'Bardes d’acier', { up: { hp: 40, rred: 30 } }, 'Chevaliers : +40 % de vie, moins touchés par les tirs.'),
  N('k5', 'chevalier', 'k3', 5, 'Ordre de la Marche', { up: { dmg: 30, csplash: 1 } }, 'Chevaliers : +30 % de dégâts, la charge renverse les voisins.'),
  N('s4', 'soigneur', 's2', 4, 'Hôpital de campagne', { up: { dmg: 40, gheal: 30 } }, 'Soigneurs : +40 % de soins, soignent mieux les voisins du blessé.'),
  N('s5', 'soigneur', 's3', 5, 'Sanctuaire', { up: { aura: 3, hp: 50 } }, 'Soigneurs : l’aura soigne 3 PV de plus par seconde, +50 % de vie.'),
  N('t4', 'catapulte', 't2', 5, 'Boulets lourds', { up: { dmg: 40 } }, 'Catapultes : +40 % de dégâts.'),
  N('t5', 'catapulte', 't3', 4, 'Trébuchets', { up: { rng: 2000, hp: 30 } }, 'Catapultes : +2 cases de portée et +30 % de vie.'),
  N('w5', 'tour', 'w3', 5, 'Donjon', { up: { hp: 50, dmg: 30 } }, 'Tours : +50 % de vie, +30 % de dégâts.'),
  N('w6', 'tour', 'w4', 4, 'Feux de veille', { up: { burn: 4, rng: 1000 } }, 'Les flèches de la tour enflamment, +1 case de portée.'),
];
const NODE = Object.fromEntries(NODES.map(n => [n.id, n]));
const FREE = NODES.filter(n => n.cost === 0).map(n => n.id);   // déjà acquis au départ

// Position de chaque nœud dans l'étoile (coordonnées sans unité, centre en 0,0).
(function layout() {
  const depth = n => (n.p ? depth(NODE[n.p]) + 1 : 1);
  // Chaque branche reste dans son secteur : écart latéral divisé par deux à chaque niveau.
  const offset = n => (n.p ? offset(NODE[n.p]) + n.side * Math.pow(0.5, depth(n) - 1) : 0);
  for (const n of NODES) {
    const br = BRANCHES.find(b => b.id === n.br), d = depth(n);
    const a = br.angle + offset(n) * 0.27;
    const r = 2.2 + (d - 1) * 1.5;
    n.x = Math.cos(a) * r; n.y = Math.sin(a) * r; n.depth = d;
  }
})();

// ---------- Progression ----------

export function newProgress(diff) {
  return { v: 3, diff: CAMP_DIFFICULTIES[diff] ? diff : 'capitaine', treasury: START.treasury, glory: START.glory,
    stars: LEVELS.map(() => 0), nodes: FREE.slice() };
}

// Relit une progression sauvegardée en vérifiant tout. Renvoie null si elle est inutilisable (ou d'une ancienne version).
export function loadProgress(o) {
  // v2 (avant l'agrandissement des cartes) : on reprend tout, avec le trésor converti (× 1,5).
  if (!o || typeof o !== 'object' || (o.v !== 3 && o.v !== 2) || !CAMP_DIFFICULTIES[o.diff]) return null;
  const int = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : null);
  const p = newProgress(o.diff);
  const t = int(o.treasury, 0, 100000), g = int(o.glory, 0, 1000);
  if (t === null || g === null) return null;
  p.treasury = o.v === 2 ? Math.floor(t * 3 / 2) : t; p.glory = g;
  if (Array.isArray(o.stars)) LEVELS.forEach((_, i) => { p.stars[i] = int(o.stars[i], 0, 3) || 0; });
  if (Array.isArray(o.nodes)) {
    // On ne garde un nœud que si son parent est acquis (dans l'ordre où ils ont été achetés).
    for (const id of o.nodes) if (NODE[id] && !p.nodes.includes(id) && (!NODE[id].p || p.nodes.includes(NODE[id].p))) p.nodes.push(id);
  }
  return p;
}

export const levelOpen = (p, i) => i >= 0 && i < LEVELS.length && (i === 0 || p.stars[i - 1] > 0);
export const nextLevel = p => { let i = 0; while (i < LEVELS.length - 1 && p.stars[i] > 0) i++; return i; };
export const PART2 = PARTS[1].from, PART2_CAP = 20;
// Première partie finie (la seconde s'ouvre), puis campagne entière finie.
export const finished = p => p.stars[PART2 - 1] > 0;
export const finishedAll = p => p.stars[LEVELS.length - 1] > 0;

// Effets cumulés de l'arbre : troupes disponibles, effectif, bonus de crédits, améliorations par type.
export function effects(p) {
  // Seconde partie : la reine confie au connétable ce qu'il reste de l'armée royale (+20 soldats).
  const e = { allowed: [], cap: START.cap + (finished(p) ? PART2_CAP : 0), gold: 0, up: {}, orders: 0 };
  const add = (t, o) => { const u = e.up[t] || (e.up[t] = {}); for (const [k, v] of Object.entries(o)) u[k] = (u[k] || 0) + v; };
  for (const id of p.nodes) {
    const n = NODE[id], f = n.eff;
    if (f.unlock) e.allowed.push(f.unlock);
    if (f.cap) e.cap += f.cap;
    if (f.gold) e.gold += f.gold;
    if (f.order) e.orders |= f.order;
    if (f.all) for (const t of UNIT_ORDER) add(t, f.all);
    if (f.up) add(n.br, f.up);
  }
  e.allowed = UNIT_ORDER.filter(t => e.allowed.includes(t));
  return e;
}

export const battleBudget = p => Math.floor(p.treasury * (100 + effects(p).gold) / 100);
const vetBonus = p => CAMP_DIFFICULTIES[p.diff].vet || 0;
export const foeBudget = (p, i) => Math.floor(LEVELS[i].foe.budget * CAMP_DIFFICULTIES[p.diff].foe / 100);

// Paramètres de la bataille du niveau i (donnés à createMatch / newMatch).
export function levelParams(p, i) {
  const L = LEVELS[i], e = effects(p);
  return {
    seed: L.seed, mode: 'coop', budget: 'moyen', difficulty: 'normal', mapType: L.map, theme: L.theme,
    camp: { level: i, budget: battleBudget(p), maxUnits: e.cap, allowed: e.allowed, up: e.up, orders: e.orders,
      foe: { name: L.foe.name, budget: foeBudget(p, i), w: L.foe.w, fixed: L.foe.fixed, hp: L.foe.hp + vetBonus(p), dmg: L.foe.dmg + vetBonus(p) } },
  };
}

// owned : acquis ; buyable / poor : visible, achetable ou trop cher ; hidden : pas encore révélé.
export function nodeState(p, id) {
  if (p.nodes.includes(id)) return 'owned';
  const n = NODE[id];
  if (n.p && !p.nodes.includes(n.p)) return 'hidden';
  return p.glory >= n.cost ? 'buyable' : 'poor';
}

export function buy(p, id) {
  if (!NODE[id] || nodeState(p, id) !== 'buyable') return false;
  p.glory -= NODE[id].cost; p.nodes.push(id);
  return true;
}

// Rend tous les points dépensés (pour changer de stratégie entre deux batailles).
export function resetTree(p) {
  for (const id of p.nodes) p.glory += NODE[id].cost;
  p.nodes = FREE.slice();
}

export const nodeById = id => NODE[id];

// Étoiles d'une victoire selon la part de l'armée (valeur × santé) encore debout.
export function starsFor(units, team) {
  let total = 0, left = 0;
  for (const u of units) {
    if (u.team !== team) continue;
    const c = UNITS[u.type].cost;
    total += c;
    if (u.alive) left += c * Math.max(0, u.hp) / u.maxHp;
  }
  const r = total ? left / total : 0;
  return r >= 0.6 ? 3 : r >= 0.3 ? 2 : 1;
}

// Enregistre une victoire. Première victoire : crédits + gloire (les étoiles, +3 pour un boss). Rejouer : seulement les étoiles en plus.
export function recordWin(p, i, stars) {
  const before = p.stars[i];
  const out = { first: before === 0, gold: 0, glory: 0, stars };
  if (stars <= before) return out;
  out.glory = stars - before + (before === 0 && LEVELS[i].boss ? 3 : 0);
  if (before === 0) out.gold = LEVELS[i].gold;
  p.glory += out.glory; p.treasury += out.gold; p.stars[i] = stars;
  return out;
}

export const starText = n => '★'.repeat(n) + '☆'.repeat(3 - n);

// navcamp.js — Campagnes navales par époque (demande de Grégory, 2026-12-15) : une campagne de 40 batailles par époque,
// chacune avec son héros, son histoire, ses cinématiques, son arbre de compétences (déblocage des navires, améliorations)
// et quatre difficultés. La campagne de Qin (80 batailles, eau + terre) est dans qin.js et utilise la même mécanique.
// Aucune dépendance au DOM : tout se teste avec Node.

import { SHIPS, ROSTERS, isColossus } from './navdata.js';

export const CAMP_DIFF = {
  facile:     { n: 'Facile', foe: 80, vet: 0, desc: 'Flottes ennemies plus petites : pour profiter de l’histoire.' },
  normal:     { n: 'Normal', foe: 100, vet: 0, desc: 'La difficulté prévue : il faudra bien choisir ses améliorations.' },
  difficile:  { n: 'Difficile', foe: 125, vet: 10, desc: 'Flottes ennemies 25 % plus grandes, équipages aguerris.' },
  impossible: { n: 'Impossible', foe: 160, vet: 25, desc: 'Flottes ennemies 60 % plus grandes, vétérans redoutables. Pour les amiraux endurcis.' },
};

// Améliorations navales (en %, sauf acc en points) : bornes de sécurité.
export const NUP_KEYS = { hull: 80, crew: 80, melee: 80, shot: 80, acc: 30, reload: 40, speed: 30, ram: 80, fire: 80, guns: 40 };

// ---------------------------------------------------------------------------------------------------------------
// Fabrication des niveaux : on écrit seulement le récit et le terrain ; budgets, effectifs et tailles de carte
// suivent une progression régulière (plus des multiplicateurs pour les chefs, les batailles à tenir, les escortes).
// ---------------------------------------------------------------------------------------------------------------
const MAPS_BIG = { nil: [900, 1500], delta: [1100, 1700], cataracte: [1000, 1500], mer: [1300, 2000], baie: [1300, 1900], detroit: [1500, 2000],
  golfe: [1400, 1900], port: [1300, 1700], archipel: [1400, 2000], fleuve: [1300, 1900], cote: [1300, 1900], fjord: [1300, 1800], riviere: [1300, 1700], estuaire: [1300, 1800] };
export function buildLevels(C, raw) {
  const n = raw.length;
  return raw.map((r, i) => {
    const k = i / Math.max(1, n - 1);
    const kind = r.map || C.map;
    const [w0, w1] = MAPS_BIG[kind] || [1200, 1800];
    const w = Math.round(w0 + (w1 - w0) * k), h = Math.round(w * (kind === 'riviere' || kind === 'nil' || kind === 'fleuve' ? 0.56 : 0.62));
    const seed = (C.seed || 1) * 1000 + i * 37 + 11;
    const budget = Math.round(C.b0 * (1 + C.g * i));
    let fk = 0.92 + 0.22 * k;
    if (r.boss) fk *= 1.22;
    if (r.goal === 'survivre') fk *= 1.55;
    if (r.goal === 'escorte') fk *= 1.1;
    if (r.goal === 'capturer') fk *= 0.95;
    fk *= (r.fk || 1) * (C.fk || 1);
    if (i < 4) fk *= 0.8 + 0.05 * i;          // les premières batailles apprennent le jeu
    const wind = r.wind || [((seed * 53) % 4) === 0 ? 180 : ((seed * 29) % 90) - 45, 0.25 + ((seed * 17) % 40) / 100];
    return {
      i, camp: C.id, era: C.era, ch: Math.floor(i / 10), t: r.t, y: r.y, place: r.place, txt: r.txt,
      foe: r.foe, foeCiv: r.foe, doc: r.doc || [], roster: r.roster || null,
      map: { kind, w, h, seed, ...(r.mapx || {}) }, wind, current: r.current || C.current || null, weather: r.weather || '',
      goal: r.goal || 'aneantir', time: r.time, count: r.count, escort: r.escort, boss: !!r.boss,
      // les forts sont placés en coordonnées de carte : on les garde dans la carte réelle
      forts: r.forts ? r.forts.map(f => ({ ...f, x: Math.max(70, Math.min(w - 70, f.x / 1800 * w)), y: Math.max(70, Math.min(h - 70, f.y / 1100 * h)) })) : undefined,
      foeFixed: r.flag ? [r.flag] : r.fixed || [], noUnique: r.noUnique,
      budget, cap: C.cap0 + Math.floor(i / 4), foeBudget: Math.round(budget * fk),
      civ: C.civ, cine: r.cine || null, cineAfter: r.cineAfter || null, kind: 'eau', seasick: 0, windRise: r.windRise, sea: C.sea,
    };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Arbre de compétences naval : une branche « chantier » qui débloque les navires dans l'ordre de l'époque, et des
// branches d'améliorations dont les noms viennent de chaque époque.
// eff : { ship: type } | { up: { clé: % } } | { cap: n } | { gold: % } | { sub: { troupe: troupe } }
// ---------------------------------------------------------------------------------------------------------------
export function buildTree(C) {
  const nodes = [];
  const add = (id, br, p, cost, name, eff, desc) => { nodes.push({ id: C.id + '.' + id, br, p: p ? C.id + '.' + p : null, cost, name, eff, desc }); };
  // Chantier : les premiers navires sont acquis d'office (coût 0).
  let prev = null;
  C.ships.forEach((t, k) => {
    const d = SHIPS[t];
    const cost = k < C.free ? 0 : isColossus(t) ? 6 : Math.min(5, 1 + Math.floor(d.cost / 70));
    add('s' + k, 'chantier', prev, cost, d.n, { ship: t }, (isColossus(t) ? '👑 Colosse (un seul par flotte). ' : '') + d.pro);
    prev = 's' + k;
  });
  for (const [br, list] of Object.entries(C.tree)) {
    let p = null;
    list.forEach(([name, eff, cost, desc], k) => { add(br + k, br, p, cost, name, eff, desc); p = br + k; });
  }
  return nodes;
}
export const BRANCH_NAMES = { chantier: ['⚓', 'Chantier naval'], tir: ['🏹', 'Tir'], equipage: ['⚔', 'Équipage'], coque: ['🛡', 'Coque et rames'], cmd: ['👑', 'Commandement'] };

// ===============================================================================================================
// I. ÉGYPTE — « Le Pharaon du Nil » : Ahmès Ier, de Thèbes à Avaris et au pays de Koush (vers 1550 – 1525 av. J.-C.)
// Sources : stèles de Kamosé, autobiographie d'Ahmès fils d'Abana (El-Kab), papyrus Rhind, stèle de la Tempête.
// ===============================================================================================================
const EGYPTE = {
  id: 'pharaon', n: 'Le Pharaon du Nil', hero: 'Ahmès', icon: '𓋹', era: 0, civ: 'egypte', sea: 'nil', map: 'nil', money: 'deben', seed: 3,
  years: '1550 – 1525 av. J.-C.', current: [-0.8, 0],
  desc: 'Vous êtes Ahmès, roi d’à peine dix ans. Votre frère Kamosé est mort en combattant les Hyksos. Conquérez le Nil, de la mer aux cataractes.',
  b0: 120, g: 0.075, cap0: 6, free: 2,
  ships: ['esquif', 'barque_lanciers', 'frondeurs', 'nef_archers', 'medjay', 'chaland', 'galere_guerre', 'grappins', 'pount', 'barque_royale', 'faucon_horus'],
  chapters: [
    { n: 'L’héritier de Thèbes', txt: 'Le jeune roi et la reine Ahhotep tiennent la Haute-Égypte.', cine: 'ph_intro' },
    { n: 'Vers le Nord', txt: 'Memphis, Héliopolis, puis Avaris, la capitale des Hyksos.', cine: 'ph_ch2' },
    { n: 'Le pays de Koush', txt: 'Les archers de Kerma et les rebelles du Sud.', cine: 'ph_ch3' },
    { n: 'Les Deux Terres', txt: 'Sharouhen, la côte, et la dernière coalition.', cine: 'ph_ch4' },
  ],
  tree: {
    tir: [['Arc composite', { up: { shot: 12 } }, 2, 'Pris aux Hyksos : l’arc de corne et de bois tire plus fort (+12 % de dégâts des flèches).'],
      ['Archers du pays de l’arc', { up: { acc: 8 } }, 2, 'Des maîtres archers nubiens à votre service (+8 points de précision).'],
      ['Carquois doubles', { up: { reload: 10 } }, 3, 'Les archers tirent plus vite (recharge −10 %).'],
      ['Pointes de bronze', { up: { shot: 15 } }, 3, '+15 % de dégâts des flèches et des pierres.'],
      ['Œil d’Horus', { up: { acc: 10 } }, 4, '+10 points de précision.']],
    equipage: [['Rations de bière et de pain', { up: { crew: 10 } }, 2, 'Soldats mieux nourris : +10 % de vie.'],
      ['Haches d’armes', { up: { melee: 12 } }, 2, '+12 % de dégâts au corps à corps.'],
      ['Les Medjaÿ', { sub: { lancier: 'medjay_t' } }, 3, 'Les lanciers sont remplacés par des Medjaÿ, guerriers nubiens qui frappent et tirent.'],
      ['Grappins de bronze', { up: { melee: 15 } }, 3, '+15 % au corps à corps : les abordages tournent à votre avantage.'],
      ['La garde du roi', { up: { crew: 15 } }, 4, '+15 % de vie pour tous vos soldats.']],
    coque: [['Coques en cèdre du Liban', { up: { hull: 12 } }, 2, '+12 % de coque.'],
      ['Rameurs de Thèbes', { up: { speed: 8 } }, 2, '+8 % de vitesse.'],
      ['Calfatage au bitume', { up: { fire: 30 } }, 2, 'Les navires prennent moins feu (−30 %).'],
      ['Membrures doublées', { up: { hull: 15 } }, 3, '+15 % de coque.'],
      ['Le courant d’Hâpy', { up: { speed: 10 } }, 4, '+10 % de vitesse.']],
    cmd: [['Scribes de l’armée', { gold: 10 }, 1, '+10 % de trésor à chaque bataille.'],
      ['Capitaines de navire', { cap: 2 }, 2, '+2 navires par bataille.'],
      ['Le trésor d’Amon', { gold: 15 }, 3, '+15 % de trésor à chaque bataille.'],
      ['L’Or de la vaillance', { cap: 2 }, 3, '+2 navires : l’« or de la vaillance » attire les meilleurs marins.'],
      ['Faveur d’Amon-Rê', { up: { hull: 5, crew: 5, melee: 5, shot: 5 } }, 5, '+5 % en tout.']],
  },
  levels: [
    // ---- Chapitre I : l'héritier de Thèbes ----
    { t: 'Les funérailles de Kamosé', y: '1550 av. J.-C.', place: 'Thèbes', foe: 'hyksos', doc: ['courant'], cine: 'ph_intro',
      txt: 'Votre frère Kamosé est mort. Pendant que Thèbes pleure, des barques hyksos remontent le fleuve pour tâter la défense du petit roi. Montrez-leur qui règne.' },
    { t: 'La reine Ahhotep', y: '1550 av. J.-C.', place: 'Coptos', foe: 'rebelles', doc: ['roseaux'],
      txt: 'Votre mère gouverne en votre nom. Sa stèle dira : « Elle a rassemblé les soldats, ramené les fugitifs, chassé les rebelles. » Les nomarques de Coptos refusent l’impôt.' },
    { t: 'Le grain d’Abydos', y: '1549 av. J.-C.', place: 'Abydos', foe: 'hyksos', doc: ['roseaux', 'courant'], goal: 'escorte', escort: ['chaland', 'chaland'],
      txt: 'L’armée a faim. Escortez les chalands de grain d’Abydos jusqu’au bord droit de la carte.' },
    { t: 'Les roseaux de Dendérah', y: '1549 av. J.-C.', place: 'Dendérah', foe: 'hyksos', doc: ['roseaux'], mapx: { reeds: 1 },
      txt: 'Les barques ennemies se cachent dans les roseaux. Groupez vos navires : une barque isolée ne reviendrait pas.' },
    { t: 'Les archers de Koush', y: '1548 av. J.-C.', place: 'Esna', foe: 'nubie', doc: ['volee'],
      txt: 'Au sud, le roi de Kerma est l’allié des Hyksos. Ses pirogues descendent le fleuve, chargées des meilleurs archers du monde.' },
    { t: 'La lettre d’Apopi', y: '1548 av. J.-C.', place: 'Hiérakonpolis', foe: 'hyksos', doc: ['courant'], goal: 'amiral', flag: 'galere_cananeenne',
      txt: 'Du temps de Kamosé, on avait pris un messager du roi Apopi qui demandait au roi de Koush de prendre Thèbes à revers. Une seconde lettre remonte le fleuve : coulez le navire qui la porte.' },
    { t: 'Le port de Thèbes', y: '1547 av. J.-C.', place: 'Thèbes', foe: 'rebelles', doc: ['roseaux'], goal: 'survivre', time: 140,
      forts: [{ x: 120, y: 90, team: 0, troops: { archer: 6 } }],
      txt: 'Des seigneurs rebelles profitent de votre jeunesse et attaquent le port de Thèbes. Tenez jusqu’à l’arrivée des renforts.' },
    { t: 'Les déserteurs de Cusae', y: '1547 av. J.-C.', place: 'Cusae', foe: 'hyksos', doc: ['abordage_massif', 'courant'],
      txt: 'Cusae marque la frontière : au nord commence le pays des Hyksos. Leurs galères cananéennes y mouillent, pleines de guerriers.' },
    { t: 'Le chantier royal', y: '1546 av. J.-C.', place: 'Thèbes', foe: 'hyksos', doc: ['roseaux', 'courant'], goal: 'capturer', count: 3,
      txt: 'Il vous faut plus de navires. Prenez-les à l’ennemi : capturez trois navires hyksos à l’abordage.' },
    { t: 'La flotte d’Hermopolis', y: '1545 av. J.-C.', place: 'Hermopolis', foe: 'hyksos', doc: ['abordage_massif', 'courant'], boss: 1, goal: 'amiral', flag: 'galere_cananeenne', cineAfter: 'ph_ch2',
      txt: 'Le gouverneur hyksos d’Hermopolis barre le fleuve avec sa flotte. Coulez son navire amiral : la route du Nord sera ouverte.' },
    // ---- Chapitre II : vers le Nord ----
    { t: 'Le réveil d’Hermopolis', y: '1544 av. J.-C.', place: 'Moyenne-Égypte', foe: 'hyksos', doc: ['courant', 'roseaux'],
      txt: 'Votre flotte descend le fleuve. Les villes de Moyenne-Égypte ouvrent leurs portes, mais les garnisons hyksos tiennent les quais.' },
    { t: 'Les gués de Memphis', y: '1542 av. J.-C.', place: 'Memphis', foe: 'hyksos', doc: ['abordage_massif'], forts: [{ x: 1300, y: 100, team: 1, troops: { archer: 6 } }],
      txt: 'Memphis, la vieille capitale des pharaons. Ses quais sont fortifiés : méfiez-vous des archers sur la rive.' },
    { t: 'Héliopolis', y: '1540 av. J.-C.', place: 'Héliopolis', foe: 'hyksos', doc: ['courant', 'abordage_massif'], map: 'delta',
      txt: 'Le papyrus Rhind le note sèchement : « An 11, deuxième mois de l’été : on entra dans Héliopolis. » Faites que ce soit vrai.' },
    { t: 'Les pêcheurs du Delta', y: '1540 av. J.-C.', place: 'Delta', foe: 'hyksos', doc: ['roseaux'], map: 'delta', goal: 'escorte', escort: ['chaland', 'pount'],
      txt: 'Le Delta est un labyrinthe de bras et de marais. Escortez le ravitaillement de l’armée à travers les canaux.' },
    { t: 'Le canal Pa-djedkou', y: '1539 av. J.-C.', place: 'Avaris', foe: 'hyksos', doc: ['abordage_massif'], map: 'riviere',
      txt: 'Ahmès fils d’Abana, votre marin, racontera : « On combattit sur l’eau, dans le canal Pa-djedkou d’Avaris. J’en rapportai une main. »' },
    { t: 'Tjarou', y: '1539 av. J.-C.', place: 'Frontière du Sinaï', foe: 'hyksos', doc: ['courant'], map: 'delta',
      txt: '« Le prince du Sud fit irruption dans Tjarou. » Prenez la forteresse de la frontière : Avaris ne recevra plus de renforts de Canaan.',
      forts: [{ x: 1350, y: 620, team: 1, troops: { archer: 8 } }] },
    { t: 'Le second combat d’Avaris', y: '1538 av. J.-C.', place: 'Avaris', foe: 'hyksos', doc: ['abordage_massif', 'courant'], map: 'delta',
      txt: '« Puis on combattit de nouveau en ce lieu. » La flotte hyksos sort du port en masse.' },
    { t: 'Les prisonniers d’Avaris', y: '1538 av. J.-C.', place: 'Avaris', foe: 'hyksos', doc: ['roseaux'], map: 'delta', goal: 'capturer', count: 3,
      txt: 'Ahmès fils d’Abana ramène des captifs à chaque combat ; vous aussi. Prenez trois navires ennemis à l’abordage.' },
    { t: 'Le blocus', y: '1537 av. J.-C.', place: 'Avaris', foe: 'hyksos', doc: ['abordage_massif'], map: 'delta', goal: 'survivre', time: 150,
      txt: 'Avaris est encerclée. Le roi Khamoudi tente de briser le blocus avec tout ce qui flotte. Tenez la ligne.' },
    { t: 'La chute d’Avaris', y: '1536 av. J.-C.', place: 'Avaris', foe: 'hyksos', doc: ['abordage_massif', 'courant'], map: 'delta', boss: 1, goal: 'amiral', flag: 'galere_cananeenne', cineAfter: 'ph_ch3',
      txt: 'La capitale des Hyksos chancelle. Sa dernière flotte se range devant le port, autour du navire du roi Khamoudi. Coulez-le : Avaris tombera.',
      forts: [{ x: 1500, y: 130, team: 1, troops: { archer: 8 } }] },
    // ---- Chapitre III : le pays de Koush ----
    { t: 'Éléphantine', y: '1534 av. J.-C.', place: 'Première cataracte', foe: 'nubie', doc: ['volee', 'roseaux'],
      txt: '« Sa Majesté remonta vers Khent-hen-nefer pour détruire les archers nubiens. » La flotte repart vers le sud, au-delà d’Éléphantine.' },
    { t: 'Les pirogues de Ouaouat', y: '1534 av. J.-C.', place: 'Basse-Nubie', foe: 'nubie', doc: ['roseaux'], mapx: { reeds: 1 },
      txt: 'Les pirogues nubiennes sont rapides et se cachent dans les roseaux. Ne vous laissez pas disperser.' },
    { t: 'Bouhen', y: '1533 av. J.-C.', place: 'Deuxième cataracte', foe: 'nubie', doc: ['volee'], forts: [{ x: 1300, y: 110, team: 1, troops: { archer: 8 } }],
      txt: 'La vieille forteresse égyptienne de Bouhen est aux mains de Kerma. Reprenez le fleuve sous ses murs.' },
    { t: 'Les rochers de la cataracte', y: '1533 av. J.-C.', place: 'Batn el-Haggar', foe: 'nubie', doc: ['volee', 'roseaux'], map: 'cataracte', current: [-1.4, 0],
      txt: 'Le « ventre de pierre » : des rochers partout, un courant violent. Les Nubiens connaissent chaque passage ; pas vous.' },
    { t: 'Le retour d’Aata', y: '1532 av. J.-C.', place: 'Haute-Égypte', foe: 'rebelles', doc: ['roseaux'], goal: 'amiral', flag: 'galere_guerre',
      txt: '« Alors Aata vint au Sud ; son destin amena sa perte. » Un chef rebelle s’est emparé d’une galère de guerre : coulez-la ou prenez-la.' },
    { t: 'Tinet-taa', y: '1532 av. J.-C.', place: 'Tinet-taa', foe: 'rebelles', doc: ['roseaux'], goal: 'capturer', count: 3,
      txt: '« Sa Majesté le trouva à Tinet-taa ; il fut pris vivant. » Capturez trois navires des partisans d’Aata.' },
    { t: 'Les archers de Kerma', y: '1531 av. J.-C.', place: 'Troisième cataracte', foe: 'nubie', doc: ['volee'], map: 'cataracte', current: [-1.2, 0],
      txt: 'Kerma lance ses meilleurs archers sur la cataracte. Leurs volées sont terribles : approchez vite, abordez.' },
    { t: 'Téti-an', y: '1530 av. J.-C.', place: 'Haute-Égypte', foe: 'rebelles', doc: ['roseaux', 'courant'],
      txt: '« Puis vint cet ennemi nommé Téti-an ; il avait rassemblé les mécontents. » La dernière révolte du Sud.' },
    { t: 'L’or de Koush', y: '1529 av. J.-C.', place: 'Nubie', foe: 'nubie', doc: ['roseaux', 'volee'], goal: 'escorte', escort: ['pount', 'chaland'],
      txt: 'Les mines d’or de Nubie sont à vous. Escortez le premier convoi d’or vers Thèbes.' },
    { t: 'Le souverain de Kerma', y: '1528 av. J.-C.', place: 'Kerma', foe: 'nubie', doc: ['volee', 'roseaux'], boss: 1, goal: 'amiral', flag: 'grande_pirogue', cineAfter: 'ph_ch4', mapx: { reeds: 1 },
      txt: 'Le roi de Kerma vient en personne, entouré de ses archers. Coulez sa grande pirogue : le pays de l’arc s’inclinera.' },
    // ---- Chapitre IV : les Deux Terres ----
    { t: 'Les fuyards du Delta', y: '1527 av. J.-C.', place: 'Delta oriental', foe: 'hyksos', doc: ['courant', 'roseaux'], map: 'delta',
      txt: 'Les derniers Hyksos fuient vers Canaan par les bras du Delta. Ne les laissez pas se regrouper.' },
    { t: 'Sharouhen', y: '1527 av. J.-C.', place: 'Canaan', foe: 'hyksos', doc: ['abordage_massif'], map: 'mer', goal: 'survivre', time: 150,
      forts: [{ x: 1700, y: 140, team: 1, troops: { archer: 8 } }],
      txt: '« On assiégea Sharouhen pendant trois ans. » Tenez la mer devant la forteresse : rien ne doit y entrer.' },
    { t: 'Les cèdres de Byblos', y: '1526 av. J.-C.', place: 'Côte de Canaan', foe: 'hyksos', doc: ['courant'], map: 'mer', goal: 'escorte', escort: ['pount', 'pount'],
      txt: 'Les dieux veulent des barques neuves, et le cèdre ne pousse qu’au Liban. Escortez les navires chargés de bois.' },
    { t: 'La stèle de la Tempête', y: '1526 av. J.-C.', place: 'Thèbes', foe: 'rebelles', doc: ['roseaux'], weather: 'tempete',
      txt: 'Votre stèle le racontera : une tempête « plus forte que le bruit de la foule » s’abat sur la Haute-Égypte. Des pillards en profitent.' },
    { t: 'Les pirates de la côte', y: '1525 av. J.-C.', place: 'Côte du Delta', foe: 'hyksos', doc: ['abordage_massif'], map: 'mer',
      txt: 'Des navires cananéens pillent les villages de la côte. Chassez-les.' },
    { t: 'La révolte du Delta', y: '1525 av. J.-C.', place: 'Delta', foe: 'rebelles', doc: ['roseaux', 'courant'], map: 'delta',
      txt: 'Des princes du Delta, anciens vassaux des Hyksos, refusent votre loi.' },
    { t: 'Les deux ennemis', y: '1524 av. J.-C.', place: 'Moyenne-Égypte', foe: 'hyksos', roster: ['barque_hyksos', 'galere_cananeenne', 'pirogue_nubienne', 'grande_pirogue'], doc: ['courant', 'abordage_massif'], goal: 'survivre', time: 150,
      txt: 'Ce que craignait Kamosé arrive : les derniers Hyksos et des Nubiens attaquent ensemble, du nord et du sud. Tenez.' },
    { t: 'Le canal des pharaons', y: '1523 av. J.-C.', place: 'Ouadi Toumilat', foe: 'hyksos', doc: ['courant'], map: 'riviere',
      txt: 'Le long du ouadi qui mène vers la mer Rouge, une flottille ennemie se cache. Délogez-la.' },
    { t: 'Le fils d’Apopi', y: '1522 av. J.-C.', place: 'Delta', foe: 'hyksos', doc: ['abordage_massif', 'courant'], map: 'delta', goal: 'amiral', flag: 'galere_cananeenne',
      txt: 'Un prince de la lignée d’Apopi réunit les derniers fidèles. Coulez son navire.' },
    { t: 'Le maître des Deux Terres', y: '1520 av. J.-C.', place: 'Bouches du Nil', foe: 'hyksos', roster: ['barque_hyksos', 'galere_cananeenne', 'chaland_hyksos', 'grande_pirogue'], doc: ['abordage_massif', 'courant'], map: 'delta', boss: 1, goal: 'amiral', flag: 'galere_cananeenne', cineAfter: 'ph_fin',
      txt: 'La dernière coalition de vos ennemis s’est réunie aux bouches du Nil. Une victoire, et vous serez le maître de toute l’Égypte, de la mer aux cataractes.' },
  ],
};

// ===============================================================================================================
// II. GRÈCE — « Athènes, maîtresse des mers » : de Thémistocle à Conon (493 – 394 av. J.-C.)
// Sources : Hérodote (VI-VIII), Thucydide, Plutarque (Cimon, Alcibiade), Xénophon (Helléniques), Diodore.
// ===============================================================================================================
const GRECE = {
  id: 'athenes', n: 'Athènes, maîtresse des mers', hero: 'les navarques d’Athènes', icon: 'Ω', era: 1, civ: 'grece', sea: 'egee', map: 'mer', money: 'talents', seed: 5,
  years: '493 – 394 av. J.-C.',
  desc: 'Un siècle d’histoire d’Athènes sur la mer : Thémistocle, Cimon, Phormion, Alcibiade, Conon. Vous êtes chacun d’eux.',
  b0: 300, g: 0.07, cap0: 7, free: 2,
  ships: ['pentecontere', 'triere', 'hemiolia', 'hoplitagogos', 'triere_lourde', 'rhodienne', 'tetrere', 'pentere', 'heptere', 'syracusia'],
  chapters: [
    { n: 'Le Pirée', txt: 'Thémistocle fait d’Athènes une puissance navale.', cine: 'gr_intro' },
    { n: 'Contre le Grand Roi', txt: 'Artémision et Salamine.', cine: 'gr_ch2' },
    { n: 'La Ligue de Délos', txt: 'Cimon chasse les Perses de la mer Égée.', cine: 'gr_ch3' },
    { n: 'La guerre du Péloponnèse', txt: 'Athènes contre Sparte et Corinthe.', cine: 'gr_ch4' },
  ],
  tree: {
    tir: [['Toxotes scythes', { up: { acc: 8 } }, 2, 'Des archers scythes au service de la cité (+8 points de précision).'],
      ['Javelots des épibates', { up: { shot: 12 } }, 2, '+12 % de dégâts des tirs.'],
      ['Catapultes de Denys', { up: { reload: 10 } }, 3, 'Les machines inventées à Syracuse (399) rechargent plus vite (−10 %).'],
      ['Tir en salves', { up: { shot: 15 } }, 3, '+15 % de dégâts des tirs.'],
      ['Archers crétois', { up: { acc: 10 } }, 4, '+10 points de précision.']],
    equipage: [['Épibates', { up: { crew: 10 } }, 2, 'Les soldats de marine : +10 % de vie.'],
      ['L’entraînement de Denys de Phocée', { up: { melee: 12 } }, 2, 'Sept jours d’exercices au soleil, comme à Ladé (+12 % au corps à corps).'],
      ['Hoplites d’élite', { sub: { hoplite: 'epibate' } }, 3, 'Les hoplites deviennent des épibates d’élite.'],
      ['Le serment des éphèbes', { up: { crew: 12 } }, 3, '+12 % de vie.'],
      ['Gloire de Marathon', { up: { melee: 15 } }, 4, '+15 % au corps à corps.']],
    coque: [['Éperon de bronze', { up: { ram: 15 } }, 2, '+15 % de dégâts à l’éperon.'],
      ['Thranites entraînés', { up: { speed: 8 } }, 2, 'Les rameurs du haut rangs : +8 % de vitesse.'],
      ['Bois de Macédoine', { up: { hull: 12 } }, 2, '+12 % de coque.'],
      ['Diekplous', { up: { ram: 20 } }, 3, 'La percée et la virée : +20 % à l’éperon.'],
      ['Arsenal du Pirée', { up: { hull: 15, speed: 5 } }, 4, '+15 % de coque, +5 % de vitesse.']],
    cmd: [['L’argent du Laurion', { gold: 10 }, 1, '+10 % de trésor (la loi navale de Thémistocle, 483).'],
      ['Triérarques', { cap: 2 }, 2, '+2 navires par bataille.'],
      ['Le trésor de Délos', { gold: 15 }, 3, '+15 % de trésor.'],
      ['Les alliés de la Ligue', { cap: 2 }, 3, '+2 navires par bataille.'],
      ['La chouette d’Athéna', { up: { hull: 5, crew: 5, melee: 5, shot: 5, ram: 5 } }, 5, '+5 % en tout.']],
  },
  levels: [
    // ---- I : le Pirée ----
    { t: 'Les murs du Pirée', y: '493 av. J.-C.', place: 'Le Pirée', foe: 'egine', doc: ['diekplous'], cine: 'gr_intro',
      txt: 'Thémistocle, archonte, fait fortifier le Pirée. Des navires d’Égine, la rivale, viennent narguer le chantier. Chassez-les.' },
    { t: 'La guerre d’Égine', y: '488 av. J.-C.', place: 'Golfe Saronique', foe: 'egine', doc: ['diekplous', 'periplous'],
      txt: 'Athènes n’a que cinquante navires. Égine en a autant, et de meilleurs marins. Première vraie bataille.' },
    { t: 'Les vingt navires de Corinthe', y: '488 av. J.-C.', place: 'Isthme', foe: 'egine', doc: ['periplous'], goal: 'escorte', escort: ['triere', 'triere'],
      txt: 'Hérodote raconte que Corinthe vendit vingt navires à Athènes pour cinq drachmes chacun. Ramenez-les au Pirée.' },
    { t: 'La revanche d’Égine', y: '487 av. J.-C.', place: 'Golfe Saronique', foe: 'egine', doc: ['diekplous'], goal: 'survivre', time: 140,
      txt: 'Égine contre-attaque avec toute sa flotte. Tenez jusqu’à la nuit.' },
    { t: 'Le navire sacré de Sounion', y: '487 av. J.-C.', place: 'Cap Sounion', foe: 'egine', doc: ['periplous'], goal: 'amiral', flag: 'triere_lourde',
      txt: 'Les Éginètes ont pris le navire sacré qui portait les pèlerins à Délos. Reprenez-le, coûte que coûte.' },
    { t: 'L’argent du Laurion', y: '483 av. J.-C.', place: 'Attique', foe: 'egine', doc: ['diekplous', 'periplous'], goal: 'escorte', escort: ['hoplitagogos', 'hoplitagogos'],
      txt: 'On a trouvé un filon d’argent au Laurion. Thémistocle convainc l’Assemblée : pas de distribution, mais deux cents trières. Escortez le premier chargement.' },
    { t: 'Les nouvelles trières', y: '482 av. J.-C.', place: 'Salamine', foe: 'egine', doc: ['periplous', 'diekplous'],
      txt: 'Les équipages sont neufs, les trières aussi. Égine veut les couler avant qu’ils sachent ramer.' },
    { t: 'Les pirates des Cyclades', y: '482 av. J.-C.', place: 'Cyclades', foe: 'egine', roster: ['pentecontere', 'hemiolia'], doc: ['diekplous'], map: 'archipel',
      txt: 'Des pirates rôdent entre les îles. Les hémiolies sont faites pour fuir ; ne les laissez pas faire.' },
    { t: 'Les envoyés du Grand Roi', y: '481 av. J.-C.', place: 'Mer Égée', foe: 'perse', doc: ['nombre', 'hoplites'],
      txt: 'Xerxès réclame « la terre et l’eau ». Une escadre phénicienne vient voir de quoi Athènes est capable.' },
    { t: 'La flotte d’Égine', y: '481 av. J.-C.', place: 'Égine', foe: 'egine', doc: ['diekplous', 'periplous'], boss: 1, goal: 'amiral', flag: 'triere_lourde', cineAfter: 'gr_ch2',
      txt: 'Dernière bataille entre Grecs avant l’orage : coulez le navire amiral éginète, et Égine rejoindra la ligue contre la Perse.' },
    // ---- II : contre le Grand Roi ----
    { t: 'Artémision, le premier soir', y: '480 av. J.-C.', place: 'Cap Artémision', foe: 'perse', doc: ['nombre', 'kyklos'], goal: 'capturer', count: 3,
      txt: '« Vers le soir, les Grecs attaquèrent… et prirent trente navires. » (Hérodote VIII, 11). Capturez-en trois.' },
    { t: 'Artémision, la nuit de l’orage', y: '480 av. J.-C.', place: 'Eubée', foe: 'perse', doc: ['nombre'], weather: 'tempete', goal: 'survivre', time: 130,
      txt: 'Un orage terrible éclate dans la nuit. L’escadre perse qui contournait l’Eubée y périra ; vous, tenez.' },
    { t: 'Artémision, le troisième jour', y: '480 av. J.-C.', place: 'Cap Artémision', foe: 'perse', doc: ['nombre', 'periplous'], goal: 'survivre', time: 160,
      txt: 'Les Perses attaquent en croissant pour envelopper la flotte grecque. On apprend que les Thermopyles sont tombées.' },
    { t: 'L’évacuation d’Athènes', y: '480 av. J.-C.', place: 'Golfe Saronique', foe: 'perse', doc: ['nombre'], goal: 'escorte', escort: ['hoplitagogos', 'hoplitagogos'],
      txt: 'Toute la population quitte Athènes pour Salamine et Trézène. Escortez les derniers navires de réfugiés.' },
    { t: 'Le message de Sikinnos', y: '480 av. J.-C.', place: 'Détroit de Salamine', foe: 'perse', doc: ['nombre'], weather: 'nuit', map: 'detroit',
      txt: 'Thémistocle envoie son esclave dire à Xerxès que les Grecs vont fuir. Toute la nuit, les Perses ferment les détroits. Repoussez leurs éclaireurs.' },
    { t: 'L’escadre égyptienne', y: '480 av. J.-C.', place: 'Mégaride', foe: 'perse', doc: ['nombre', 'hoplites'], map: 'detroit',
      txt: 'Xerxès a envoyé ses navires égyptiens bloquer la passe de l’ouest. Ouvrez-la.' },
    { t: 'Salamine', y: '480 av. J.-C.', place: 'Détroit de Salamine', foe: 'perse', doc: ['nombre'], map: 'detroit', goal: 'amiral', flag: 'navire_amiral_perse', cine: 'salamine', fk: 1.1,
      txt: 'L’aube du 29 septembre. Dans le détroit, le nombre ne sert à rien. Coulez le navire amiral perse.' },
    { t: 'Andros', y: '480 av. J.-C.', place: 'Andros', foe: 'perse', doc: ['hoplites'], map: 'archipel',
      txt: 'Les îles qui ont rejoint Xerxès doivent payer. Les navires perses restés à Andros défendent l’île.' },
    { t: 'La flotte de Samos', y: '479 av. J.-C.', place: 'Samos', foe: 'perse', doc: ['kyklos', 'hoplites'],
      txt: 'Les Ioniens vous appellent : la flotte perse mouille à Samos. Allez la chercher.' },
    { t: 'Mycale', y: '479 av. J.-C.', place: 'Ionie', foe: 'perse', doc: ['kyklos', 'hoplites'], map: 'baie', boss: 1, goal: 'amiral', flag: 'navire_amiral_perse', cineAfter: 'gr_ch3', mapx: { shoals: 3 },
      txt: 'Les Perses ont tiré leurs navires à terre, derrière une palissade. Le jour même que Platées, finissez-en.' },
    // ---- III : la Ligue de Délos ----
    { t: 'Byzance', y: '478 av. J.-C.', place: 'Bosphore', foe: 'perse', doc: ['hoplites'], map: 'detroit', forts: [{ x: 1700, y: 160, team: 1, troops: { archer: 8 } }],
      txt: 'Les Perses tiennent encore Byzance, la porte de la mer Noire et du blé. Prenez le détroit.' },
    { t: 'Le trésor de Délos', y: '477 av. J.-C.', place: 'Cyclades', foe: 'perse', doc: ['nombre'], map: 'archipel', goal: 'escorte', escort: ['hoplitagogos', 'triere'],
      txt: 'Les alliés de la nouvelle Ligue versent leur tribut à Délos. Escortez le trésor.' },
    { t: 'Éion du Strymon', y: '476 av. J.-C.', place: 'Thrace', foe: 'perse', doc: ['hoplites'], map: 'estuaire', forts: [{ x: 1600, y: 300, team: 1, troops: { archer: 8 } }],
      txt: 'Cimon, fils de Miltiade, assiège Éion à l’embouchure du Strymon. Coupez la ville de la mer.' },
    { t: 'Les pirates de Skyros', y: '476 av. J.-C.', place: 'Skyros', foe: 'egine', roster: ['pentecontere', 'hemiolia'], doc: ['diekplous'], map: 'archipel', goal: 'capturer', count: 3,
      txt: 'Les Dolopes de Skyros vivent de piraterie. Capturez leurs navires.' },
    { t: 'Les os de Thésée', y: '475 av. J.-C.', place: 'Skyros', foe: 'egine', roster: ['pentecontere', 'hemiolia', 'triere'], doc: ['periplous'], goal: 'escorte', escort: ['triere', 'triere'],
      txt: 'À Skyros, Cimon a retrouvé le tombeau de Thésée. Ramenez le héros à Athènes, sous les vivats.' },
    { t: 'Naxos se révolte', y: '470 av. J.-C.', place: 'Naxos', foe: 'corinthe', doc: ['diekplous', 'periplous'], map: 'archipel',
      txt: 'Naxos veut quitter la Ligue. Athènes ne le permettra pas : c’est le premier allié soumis par la force.' },
    { t: 'Les Phéniciens de Chypre', y: '467 av. J.-C.', place: 'Chypre', foe: 'perse', doc: ['nombre', 'hoplites'],
      txt: 'Le Grand Roi réunit une nouvelle flotte en Phénicie et à Chypre. Frappez avant qu’elle soit prête.' },
    { t: 'Phasélis', y: '466 av. J.-C.', place: 'Lycie', foe: 'perse', doc: ['hoplites'], map: 'cote', forts: [{ x: 1500, y: 120, team: 1, troops: { archer: 8 } }],
      txt: 'La ville grecque de Phasélis refuse d’ouvrir ses portes. Bloquez son port.' },
    { t: 'L’embouchure de l’Eurymédon', y: '466 av. J.-C.', place: 'Pamphylie', foe: 'perse', doc: ['nombre', 'hoplites'], map: 'estuaire',
      txt: 'La flotte perse attend des renforts à l’embouchure de l’Eurymédon. Attaquez-la avant.' },
    { t: 'Les quatre-vingts navires', y: '466 av. J.-C.', place: 'Pamphylie', foe: 'perse', doc: ['nombre'], boss: 1, goal: 'amiral', flag: 'navire_amiral_perse', cineAfter: 'gr_ch4',
      txt: 'Plutarque : quatre-vingts navires phéniciens arrivent de Chypre sans rien savoir de la défaite. Cimon les attend. Double victoire en un jour.' },
    // ---- IV : la guerre du Péloponnèse ----
    { t: 'Sybota', y: '433 av. J.-C.', place: 'Mer Ionienne', foe: 'corinthe', doc: ['hoplites', 'epotides'],
      txt: 'Corcyre contre Corinthe ; Athènes envoie dix navires « pour défendre, pas pour attaquer ». La guerre commence.' },
    { t: 'Phormion et le cercle', y: '429 av. J.-C.', place: 'Golfe de Corinthe', foe: 'corinthe', doc: ['kyklos'], map: 'golfe', wind: [0, 0.2], windRise: [60, 0.75],
      txt: 'Quarante-sept navires péloponnésiens se forment en cercle. Phormion tourne autour et attend le vent de l’aube.' },
    { t: 'Naupacte', y: '429 av. J.-C.', place: 'Naupacte', foe: 'sparte', doc: ['periplous'], map: 'golfe', goal: 'survivre', time: 120,
      txt: 'Vingt contre soixante-dix-sept : tenez, et guettez la trière ennemie qui s’attarde. Thucydide raconte qu’un Athénien en coula une en virant autour d’un navire marchand.' },
    { t: 'Pylos', y: '425 av. J.-C.', place: 'Baie de Navarin', foe: 'sparte', doc: ['hoplites'], map: 'port',
      txt: 'Des Spartiates sont pris au piège sur l’île de Sphactérie. Leur flotte tente de les sauver.' },
    { t: 'Le Grand Port de Syracuse', y: '413 av. J.-C.', place: 'Sicile', foe: 'syracuse', doc: ['epotides'], map: 'port', goal: 'survivre', time: 140,
      txt: 'Le désastre de Sicile. Les Syracusains ont renforcé leurs proues. Sauvez ce qui peut l’être de la flotte athénienne.' },
    { t: 'Cynossèma', y: '411 av. J.-C.', place: 'Hellespont', foe: 'sparte', doc: ['periplous', 'diekplous'], map: 'detroit',
      txt: 'Athènes se relève. Dans l’Hellespont, la flotte spartiate tente de déborder votre aile.' },
    { t: 'Abydos', y: '411 av. J.-C.', place: 'Hellespont', foe: 'sparte', doc: ['diekplous'], map: 'detroit',
      txt: 'La bataille hésite toute la journée. Au soir, dix-huit voiles apparaissent : Alcibiade arrive.' },
    { t: 'Cyzique', y: '410 av. J.-C.', place: 'Propontide', foe: 'sparte', doc: ['periplous'], weather: 'brume', goal: 'amiral', flag: 'tetrere',
      txt: 'Alcibiade cache sa flotte sous la pluie, attire le navarque Mindaros au large et lui coupe la retraite. Prenez son navire.' },
    { t: 'Les Arginuses', y: '406 av. J.-C.', place: 'Lesbos', foe: 'sparte', doc: ['diekplous', 'periplous'],
      txt: 'Les Athéniens se rangent sur deux lignes pour empêcher la percée. La plus grande bataille entre Grecs.' },
    { t: 'Cnide', y: '394 av. J.-C.', place: 'Carie', foe: 'sparte', doc: ['diekplous', 'periplous'], boss: 1, goal: 'amiral', flag: 'tetrere', cineAfter: 'gr_fin',
      txt: 'Après la défaite, l’Athénien Conon revient avec une flotte nouvelle. Devant Cnide, il affronte le navarque spartiate Peisandros. La mer redeviendra grecque — et libre.' },
  ],
};

// ===============================================================================================================
// III. VIKINGS — « Le Roi du Danemark » : Gorm, petit chef du Jutland, jusqu'au trône (vers 900 – 936)
// Sources : pierres de Jelling et de Hedeby (Sigtrygg, Ásfríðr), Adam de Brême, Widukind, Chronique anglo-saxonne,
// Annales d'Ulster (Ragnall et Bárid, 914).
// ===============================================================================================================
const VIKING = {
  id: 'gorm', fk: 0.85, n: 'Le Roi du Danemark', hero: 'Gorm', icon: 'ᚱ', era: 3, civ: 'jelling', sea: 'nord', map: 'cote', money: 'marcs', seed: 7,
  years: 'vers 900 – 936',
  desc: 'Vous êtes Gorm, fils d’un chef sans royaume. Bâtissez votre armée navire après navire, et devenez roi de tout le Danemark.',
  b0: 170, g: 0.075, cap0: 10, free: 2,
  ships: ['faering', 'karvi', 'snekkja', 'knorr', 'berserkir', 'bogmenn', 'skeid', 'dreki', 'jarnbardi', 'ormrinn'],
  chapters: [
    { n: 'Le chef de Jelling', txt: 'Un petit chef du Jutland se fait un nom.', cine: 'gm_intro' },
    { n: 'Les mers de l’Ouest', txt: 'Frise, Angleterre, Irlande : l’or des expéditions.', cine: 'gm_ch2' },
    { n: 'Les rois de la mer', txt: 'Fionie, Seeland, Scanie : soumettre les rivaux.', cine: 'gm_ch3' },
    { n: 'Le trône de Hedeby', txt: 'Chasser les rois suédois de Hedeby.', cine: 'gm_ch4' },
  ],
  tree: {
    tir: [['Arcs d’if', { up: { shot: 12 } }, 2, '+12 % de dégâts des flèches et des javelots.'],
      ['Chasseurs du Jutland', { up: { acc: 8 } }, 2, '+8 points de précision.'],
      ['Javelots à crochets', { up: { reload: 10 } }, 3, 'Recharge −10 %.'],
      ['Pointes de fer', { up: { shot: 15 } }, 3, '+15 % de dégâts des tirs.'],
      ['Le regard d’Odin', { up: { acc: 10 } }, 4, '+10 points de précision.']],
    equipage: [['Haches danoises', { up: { melee: 12 } }, 2, '+12 % au corps à corps.'],
      ['Cottes de mailles', { up: { crew: 10 } }, 2, '+10 % de vie.'],
      ['La garde du jarl', { sub: { huscarl: 'jomsviking' } }, 3, 'Les huscarls deviennent des guerriers de la garde, plus durs encore.'],
      ['Le mur de boucliers', { up: { crew: 12 } }, 3, '+12 % de vie.'],
      ['Le festin de Thor', { up: { melee: 15 } }, 4, '+15 % au corps à corps.']],
    coque: [['Chêne de Jutland', { up: { hull: 12 } }, 2, '+12 % de coque.'],
      ['Rames de pin', { up: { speed: 8 } }, 2, '+8 % de vitesse.'],
      ['Voiles de laine double', { up: { speed: 6 } }, 2, '+6 % de vitesse.'],
      ['Bordés à clin rivetés', { up: { hull: 15 } }, 3, '+15 % de coque.'],
      ['Proue de fer', { up: { ram: 25, hull: 5 } }, 4, '+25 % de choc, +5 % de coque.']],
    cmd: [['Le marché de Ribe', { gold: 10 }, 1, '+10 % de trésor.'],
      ['Le serment des compagnons', { cap: 3 }, 2, '+3 navires par bataille.'],
      ['L’argent du Danegeld', { gold: 15 }, 3, '+15 % de trésor.'],
      ['Le ting de Viborg', { cap: 3 }, 3, '+3 navires par bataille.'],
      ['La faveur des Ases', { up: { hull: 5, crew: 5, melee: 5, shot: 5 } }, 5, '+5 % en tout.']],
  },
  levels: [
    // ---- I : le chef de Jelling ----
    { t: 'Le fjord de Vejle', y: 'vers 900', place: 'Jutland', foe: 'danois', doc: ['strandhogg'], map: 'fjord', cine: 'gm_intro',
      txt: 'Vous n’avez que quelques barques et vos compagnons. Des pillards remontent le fjord vers Jelling : c’est votre première chance.' },
    { t: 'Le marché de Ribe', y: 'vers 900', place: 'Ribe', foe: 'danois', doc: ['strandhogg'], goal: 'escorte', escort: ['knorr', 'knorr'],
      txt: 'Ribe, le plus vieux marché du Nord. Escortez les knorrs des marchands : ils paieront bien.' },
    { t: 'Le Limfjord', y: 'vers 901', place: 'Jutland du Nord', foe: 'danois', doc: ['berserkgangr'], map: 'fjord',
      txt: 'Le jarl de Thy prétend contrôler le Limfjord. Montrez-lui que l’eau est à tout le monde.' },
    { t: 'Les côtes de Frise', y: 'vers 902', place: 'Frise', foe: 'francs', roster: ['barque_franque', 'barque_saxonne'], doc: ['burh'],
      txt: 'La Frise est riche et mal défendue. Ses barques de garde ne suffiront pas.' },
    { t: 'La tempête du Skagerrak', y: 'vers 903', place: 'Skagerrak', foe: 'danois', doc: ['strandhogg'], weather: 'tempete', map: 'mer',
      txt: 'Une tempête vous surprend au retour, et des pirates en profitent pour attaquer vos navires dispersés.' },
    { t: 'Aggersborg', y: 'vers 904', place: 'Limfjord', foe: 'danois', doc: ['amarre'], map: 'fjord',
      txt: 'Les jarls du Nord ont amarré leurs navires en travers du fjord. Il faudra les vider un à un.' },
    { t: 'Strandhögg', y: 'vers 905', place: 'Frise', foe: 'francs', roster: ['barque_franque', 'barque_saxonne'], doc: ['burh'], goal: 'capturer', count: 3,
      txt: 'Frapper vite, prendre, repartir. Capturez trois navires frisons chargés de draps.' },
    { t: 'Les Norvégiens du Vik', y: 'vers 906', place: 'Viken', foe: 'viking', doc: ['berserkgangr', 'hrjoda'],
      txt: 'Les fils du roi Harald à la Belle Chevelure pillent le Kattegat. Leurs berserkers ne craignent rien.' },
    { t: 'Hrafn le Noir', y: 'vers 907', place: 'Kattegat', foe: 'danois', doc: ['hrjoda'], goal: 'amiral', flag: 'skeid',
      txt: 'Un pirate nommé Hrafn le Noir a juré votre perte. Coulez son skeid.' },
    { t: 'Le roi de Thy', y: 'vers 908', place: 'Thy', foe: 'danois', doc: ['amarre', 'berserkgangr'], map: 'fjord', boss: 1, goal: 'amiral', flag: 'dreki', cineAfter: 'gm_ch2',
      txt: 'Le roi de Thy réunit tous ses alliés. S’il tombe, tout le Jutland du Nord vous suivra.' },
    // ---- II : les mers de l'Ouest ----
    { t: 'L’Humber', y: '910', place: 'Northumbrie', foe: 'saxon', doc: ['burh'], map: 'estuaire',
      txt: 'L’Angleterre du Nord est danoise. Mais le roi Édouard l’Ancien fait remonter ses navires dans l’Humber.' },
    { t: 'La flotte du Kent', y: '910', place: 'Kent', foe: 'saxon', doc: ['burh'],
      txt: 'La Chronique anglo-saxonne : « Le roi Édouard avait réuni environ cent navires. » Affrontez-les.' },
    { t: 'Les burhs d’Æthelflæd', y: '912', place: 'Mercie', foe: 'saxon', doc: ['burh'], map: 'riviere', forts: [{ x: 1200, y: 80, team: 1, troops: { archer: 6 } }],
      txt: 'La Dame des Merciens fortifie chaque gué. Remontez le fleuve sous les flèches.' },
    { t: 'Avec Rollon sur la Seine', y: '911', place: 'Seine', foe: 'francs', roster: ['barque_franque'], doc: ['burh'], map: 'riviere', current: [-0.6, 0],
      txt: 'Le chef Rollon négocie avec le roi Charles le Simple, mais les comtes francs attaquent sur le fleuve. Aidez votre allié.' },
    { t: 'Le butin de Frise', y: '913', place: 'Mer du Nord', foe: 'francs', roster: ['barque_franque', 'barque_saxonne'], doc: ['burh'], goal: 'escorte', escort: ['knorr', 'knorr'],
      txt: 'Les knorrs sont pleins. Ramenez le butin chez vous.' },
    { t: 'Waterford', y: '914', place: 'Irlande', foe: 'viking', doc: ['amarre', 'strandhogg'], map: 'estuaire',
      txt: 'Les petits-fils d’Ívarr reprennent pied en Irlande. Une grande flotte se réunit à Waterford.' },
    { t: 'L’île de Man', y: '914', place: 'Mer d’Irlande', foe: 'viking', doc: ['hrjoda', 'berserkgangr'],
      txt: 'Les Annales d’Ulster : « Bataille navale au large de l’île de Man entre Bárid et Ragnall ; Bárid y fut tué. » Choisissez votre camp, et gagnez.' },
    { t: 'Les brumes de Dublin', y: '917', place: 'Dublin', foe: 'viking', doc: ['strandhogg'], weather: 'brume', map: 'baie',
      txt: 'Sihtric veut reprendre Dublin. Dans la brume de la baie, impossible de savoir qui est ami.' },
    { t: 'Le trésor des fils d’Ívarr', y: '918', place: 'Mer d’Irlande', foe: 'viking', doc: ['amarre'], goal: 'capturer', count: 3,
      txt: 'Les navires de Ragnall rentrent chargés d’argent. Prenez-en trois.' },
    { t: 'Les fils d’Ívarr', y: '919', place: 'Mer d’Irlande', foe: 'viking', doc: ['amarre', 'hrjoda', 'berserkgangr'], boss: 1, goal: 'amiral', flag: 'dreki', cineAfter: 'gm_ch3',
      txt: 'Ragnall, roi de la mer, vous défie. Battez-le, et votre nom fera le tour du Nord.' },
    // ---- III : les rois de la mer ----
    { t: 'Fionie', y: '921', place: 'Fionie', foe: 'danois', doc: ['amarre'], map: 'cote',
      txt: 'De retour au pays, vous êtes riche. Le roitelet de Fionie, lui, se méfie de vous.' },
    { t: 'Le Grand Belt', y: '922', place: 'Grand Belt', foe: 'danois', doc: ['strandhogg', 'hrjoda'], map: 'detroit', current: [0.6, 0],
      txt: 'Le détroit entre les îles a un courant traître. L’ennemi l’utilise contre vous.' },
    { t: 'Les pierres de Lejre', y: '923', place: 'Seeland', foe: 'danois', doc: ['amarre', 'berserkgangr'],
      txt: 'Lejre, l’antique siège des rois danois. Qui la tient se dit roi. Ses défenseurs ont amarré leurs navires.' },
    { t: 'Les Suédois de Scanie', y: '924', place: 'Scanie', foe: 'danois', doc: ['hrjoda', 'strandhogg'],
      txt: 'De l’autre côté du Sund, les Suédois arment leurs navires.' },
    { t: 'Éric à la Hache sanglante', y: '925', place: 'Kattegat', foe: 'viking', doc: ['berserkgangr'], goal: 'survivre', time: 140,
      txt: 'Le jeune fils de Harald de Norvège pille tout ce qu’il trouve. Sa flotte est plus forte que la vôtre : tenez.' },
    { t: 'Les Wendes', y: '926', place: 'Baltique', foe: 'danois', doc: ['strandhogg'], map: 'cote',
      txt: 'Les pirates slaves de la Baltique attaquent les marchands. Chassez-les.' },
    { t: 'Thyre', y: '927', place: 'Jutland', foe: 'danois', doc: ['strandhogg', 'hrjoda'], goal: 'escorte', escort: ['knorr', 'skeid'],
      txt: 'Vous épousez Thyre, fille d’un grand jarl du Jutland. Escortez le navire de la mariée : vos rivaux veulent empêcher l’alliance.' },
    { t: 'Le mur de Thyre', y: '928', place: 'Schlei', foe: 'saxon', roster: ['barque_saxonne', 'navire_alfred', 'barque_franque'], doc: ['burh'], goal: 'survivre', time: 150, map: 'fjord',
      txt: 'Thyre fait renforcer le Danevirke, le grand rempart du Sud. Les Saxons attaquent par l’eau pendant les travaux. Tenez.' },
    { t: 'La flotte de Lejre', y: '929', place: 'Seeland', foe: 'danois', doc: ['amarre'], goal: 'capturer', count: 3,
      txt: 'Les navires du roi de Lejre gardent le détroit. Prenez-en trois, la flotte sera à vous.' },
    { t: 'Le roi de Lejre', y: '930', place: 'Roskilde', foe: 'danois', doc: ['amarre', 'hrjoda', 'berserkgangr'], map: 'fjord', boss: 1, goal: 'amiral', flag: 'dreki', cineAfter: 'gm_ch4',
      txt: 'Le roi de Lejre attend dans le fjord de Roskilde. Coulez son dreki : les îles seront à vous.' },
    // ---- IV : le trône de Hedeby ----
    { t: 'La Schlei', y: '931', place: 'Hedeby', foe: 'danois', doc: ['strandhogg'], map: 'fjord',
      txt: 'Hedeby, le grand port du Sud, est tenu par une dynastie venue de Suède : Olaf, puis ses fils Gnupa et Gyrd.' },
    { t: 'Les navires de Gnupa', y: '932', place: 'Schlei', foe: 'danois', doc: ['amarre', 'hrjoda'], map: 'fjord',
      txt: 'Gnupa a des navires, de l’argent et des amis. Il vous attend.' },
    { t: 'Henri l’Oiseleur', y: '934', place: 'Mer du Nord', foe: 'francs', roster: ['barque_franque', 'barque_saxonne', 'navire_alfred'], doc: ['burh'], goal: 'survivre', time: 150,
      txt: 'Widukind le raconte : en 934, le roi de Germanie bat Gnupa et lui impose le baptême. Ses navires croisent maintenant devant vos côtes.' },
    { t: 'Le tribut', y: '934', place: 'Hedeby', foe: 'danois', doc: ['strandhogg'], goal: 'escorte', escort: ['knorr', 'knorr'],
      txt: 'Gnupa doit payer tribut aux Germains. Interceptez-le… et escortez-le jusque chez vous.' },
    { t: 'Les runes d’Ásfríðr', y: '934', place: 'Hedeby', foe: 'danois', doc: ['hrjoda'],
      txt: 'Gnupa est mort. Sa veuve Ásfríðr fait graver des pierres pour son fils Sigtrygg, le nouveau roi de Hedeby.' },
    { t: 'Les jarls de Sigtrygg', y: '935', place: 'Schlei', foe: 'danois', doc: ['amarre', 'berserkgangr'], map: 'fjord',
      txt: 'Les jarls de Sigtrygg ont amarré leurs navires à l’entrée de la Schlei.' },
    { t: 'Le Danevirke', y: '935', place: 'Hedeby', foe: 'francs', roster: ['barque_franque', 'barque_saxonne', 'navire_alfred'], doc: ['burh'], goal: 'survivre', time: 150, map: 'fjord',
      txt: 'Les Saxons veulent profiter de la guerre. Tenez la Schlei.' },
    { t: 'L’assemblée de Viborg', y: '935', place: 'Viborg', foe: 'danois', doc: ['hrjoda', 'strandhogg'],
      txt: 'Au ting de Viborg, les hommes libres du Jutland vous acclament. Il reste à le mériter.' },
    { t: 'Sigtrygg', y: '936', place: 'Hedeby', foe: 'danois', doc: ['amarre', 'hrjoda'], goal: 'amiral', flag: 'skeid',
      txt: 'Sigtrygg sort enfin de Hedeby. Coulez son navire avant qu’il rejoigne sa flotte.' },
    { t: 'Le roi des Danois', y: '936', place: 'Hedeby', foe: 'danois', doc: ['amarre', 'hrjoda', 'berserkgangr'], map: 'fjord', boss: 1, goal: 'amiral', flag: 'dreki', cineAfter: 'gm_fin',
      txt: 'La dernière flotte suédoise défend Hedeby. Vainquez-la, et vous serez Gorm, roi de tout le Danemark.' },
  ],
};

// ===============================================================================================================
// IV. CORSAIRES — « Le Corsaire du Roi » : un jeune Malouin, de mousse à chef d'escadre (1689 – 1711)
// Sur les traces de Jean Bart, Forbin et Duguay-Trouin (Mémoires de Duguay-Trouin).
// ===============================================================================================================
const CORSAIRE = {
  id: 'corsaire', n: 'Le Corsaire du Roi', hero: 'le jeune Malouin', icon: '⚜', era: 4, civ: 'corsaire', sea: 'caraibes', map: 'cote', money: 'livres', seed: 9,
  years: '1689 – 1711',
  desc: 'Vous êtes un jeune Malouin embarqué comme volontaire. Lettre de marque en poche, devenez le plus grand corsaire du Roi.',
  b0: 270, g: 0.075, cap0: 5, free: 2,
  ships: ['chaloupe', 'sloop', 'brulot', 'goelette', 'brigantin', 'chebec', 'galiote', 'fregate', 'galion', 'vaisseau'],
  chapters: [
    { n: 'Le mousse de Saint-Malo', txt: 'Premières prises dans la Manche.', cine: 'co_intro' },
    { n: 'La guerre de course', txt: 'Jean Bart, le Texel et Carthagène.', cine: 'co_ch2' },
    { n: 'Les Caraïbes', txt: 'Flibustiers, galions et ouragans.', cine: 'co_ch3' },
    { n: 'Rio de Janeiro', txt: 'Le coup d’éclat de 1711.', cine: 'co_ch4' },
  ],
  tree: {
    tir: [['Canonniers de Brest', { up: { guns: 10 } }, 2, 'Les canons rechargent plus vite (−10 %).'],
      ['Boulets ramés', { up: { shot: 12 } }, 2, '+12 % de dégâts des tirs.'],
      ['Mousquetaires d’élite', { up: { acc: 8 } }, 3, '+8 points de précision.'],
      ['Bordées par feux de file', { up: { guns: 15 } }, 3, 'Recharge des canons −15 %.'],
      ['Mitraille à bout portant', { up: { shot: 15 } }, 4, '+15 % de dégâts des tirs.']],
    equipage: [['Matelots bretons', { up: { crew: 10 } }, 2, '+10 % de vie.'],
      ['Sabres d’abordage', { up: { melee: 12 } }, 2, '+12 % au corps à corps.'],
      ['Grenadiers de marine', { sub: { abordeur: 'grenadier' } }, 3, 'Les abordeurs deviennent des grenadiers : ils lancent leurs grenades avant de sauter.'],
      ['Le coup de main malouin', { up: { melee: 15 } }, 3, '+15 % au corps à corps.'],
      ['Vétérans de la course', { up: { crew: 15 } }, 4, '+15 % de vie.']],
    coque: [['Doublage en cuivre', { up: { speed: 8 } }, 2, 'Une coque propre file mieux : +8 % de vitesse.'],
      ['Chêne de Bretagne', { up: { hull: 12 } }, 2, '+12 % de coque.'],
      ['Pompes à chapelet', { up: { fire: 25, hull: 5 } }, 2, 'Incendies et voies d’eau mieux maîtrisés.'],
      ['Membrures du Roi', { up: { hull: 15 } }, 3, '+15 % de coque.'],
      ['Voiles neuves de Brest', { up: { speed: 10 } }, 4, '+10 % de vitesse.']],
    cmd: [['Armateurs malouins', { gold: 10 }, 1, '+10 % de trésor.'],
      ['Lettre de marque', { cap: 1 }, 2, '+1 navire par bataille.'],
      ['Part des prises', { gold: 15 }, 3, '+15 % de trésor.'],
      ['Escadre du Roi', { cap: 2 }, 3, '+2 navires par bataille.'],
      ['Faveur de Pontchartrain', { up: { hull: 5, crew: 5, melee: 5, shot: 5, guns: 5 } }, 5, '+5 % en tout.']],
  },
  levels: [
    // ---- I : le mousse de Saint-Malo ----
    { t: 'Les contrebandiers de Cézembre', y: '1689', place: 'Saint-Malo', foe: 'pirate', roster: ['chaloupe', 'sloop'], doc: ['ramures'], cine: 'co_intro',
      txt: 'Seize ans, une chaloupe et un équipage de pêcheurs. Les contrebandiers qui se cachent derrière l’île de Cézembre vont servir d’école.' },
    { t: 'Les corsaires de Jersey', y: '1689', place: 'Îles anglo-normandes', foe: 'anglais', roster: ['sloop'], doc: ['ligne_bataille'],
      txt: 'La guerre avec l’Angleterre recommence. Les corsaires de Jersey guettent les pêcheurs malouins.' },
    { t: 'La morue de Terre-Neuve', y: '1690', place: 'Manche', foe: 'anglais', roster: ['sloop', 'fregate'], doc: ['ligne_bataille'], goal: 'escorte', escort: ['fluyt', 'fluyt'],
      txt: 'Les terre-neuvas rentrent, les cales pleines de morue. Escortez-les jusqu’au port.' },
    { t: 'La Manche dans la brume', y: '1690', place: 'Manche', foe: 'hollande', doc: ['convoi'], weather: 'brume',
      txt: 'Un convoi hollandais passe dans la brume. On l’entend plus qu’on ne le voit.' },
    { t: 'Les harenguiers', y: '1691', place: 'Mer du Nord', foe: 'hollande', doc: ['convoi'], goal: 'capturer', count: 3, map: 'mer',
      txt: 'Avec Jean Bart, vous tombez sur la flotte de pêche hollandaise. Prenez trois navires.' },
    { t: 'La sortie de Dunkerque', y: '1691', place: 'Dunkerque', foe: 'anglais', doc: ['ligne_bataille'], weather: 'nuit', goal: 'escorte', escort: ['fregate', 'brigantin'],
      txt: 'Dunkerque est bloquée. Une nuit de vent, Jean Bart passe avec sept navires sous le nez des Anglais. Faites passer les vôtres.' },
    { t: 'Le Dogger Bank', y: '1691', place: 'Mer du Nord', foe: 'hollande', doc: ['convoi'], map: 'mer',
      txt: 'Sur le banc de Dogger, une escorte hollandaise protège la pêche. Battez-la.' },
    { t: 'Les flûtes de l’Escaut', y: '1692', place: 'Escaut', foe: 'hollande', doc: ['convoi'], map: 'estuaire', goal: 'capturer', count: 3,
      txt: 'Les flûtes marchandes descendent l’Escaut. Prenez-en trois.' },
    { t: 'Les houles du Ponant', y: '1692', place: 'Ouessant', foe: 'anglais', doc: ['ligne_bataille'], weather: 'tempete', map: 'mer',
      txt: 'Au large d’Ouessant, la houle est énorme et une frégate anglaise vous a vu.' },
    { t: 'La frégate de Guernesey', y: '1692', place: 'Guernesey', foe: 'anglais', roster: ['sloop', 'fregate'], doc: ['ligne_bataille'], boss: 1, goal: 'amiral', flag: 'fregate', cineAfter: 'co_ch2',
      txt: 'La frégate qui terrorise les pêcheurs malouins sort de Saint-Pierre-Port. Prenez-la : vous aurez votre premier vrai navire de guerre.' },
    // ---- II : la guerre de course ----
    { t: 'Le Raz Blanchard', y: '1692', place: 'Cotentin', foe: 'anglais', doc: ['ligne_bataille'], goal: 'survivre', time: 140, current: [1.2, 0],
      txt: 'Après la défaite de Barfleur, vingt-deux vaisseaux français s’enfuient vers Saint-Malo par le Raz Blanchard et ses courants terribles. Couvrez leur fuite.' },
    { t: 'Le convoi de Smyrne', y: '1693', place: 'Lagos', foe: 'anglais', roster: ['fluyt', 'fregate', 'sloop'], doc: ['convoi'], goal: 'capturer', count: 4, map: 'mer',
      txt: 'Tourville tombe sur le grand convoi anglo-hollandais de Smyrne. Des dizaines de marchands s’éparpillent : à vous les prises.' },
    { t: 'La machine infernale', y: '1693', place: 'Saint-Malo', foe: 'anglais', doc: ['ligne_bataille'], goal: 'survivre', time: 150, forts: [{ x: 140, y: 120, team: 0, troops: { soldat: 8 }, guns: 4 }],
      txt: 'Les Anglais bombardent Saint-Malo et lancent un brûlot géant bourré de poudre contre les remparts. Défendez la ville.' },
    { t: 'Le blé du Texel', y: '1694', place: 'Texel', foe: 'hollande', doc: ['convoi'], goal: 'amiral', flag: 'fregate', map: 'mer',
      txt: 'La France a faim. Les Hollandais ont pris le convoi de blé : Jean Bart attaque leur escorte, trois fois plus forte. Prenez le navire de leur commandant.' },
    { t: 'Les galères d’Alger', y: '1694', place: 'Méditerranée', foe: 'barbaresque', doc: ['galeres'], wind: [0, 0.15], map: 'mer',
      txt: 'Les corsaires barbaresques attaquent par calme plat, quand les voiles ne servent à rien.' },
    { t: 'Les baleiniers', y: '1695', place: 'Spitzberg', foe: 'hollande', roster: ['fluyt', 'brigantin'], doc: ['convoi'], goal: 'capturer', count: 3, map: 'fjord',
      txt: 'Loin au nord, les baleiniers hollandais fondent la graisse sur les plages. Prenez-en trois.' },
    { t: 'La route des Indes', y: '1695', place: 'Atlantique', foe: 'hollande', doc: ['convoi'], goal: 'escorte', escort: ['fluyt', 'galion'], map: 'mer',
      txt: 'Les navires de la Compagnie des Indes rentrent de Pondichéry. Escortez-les.' },
    { t: 'Le convoi de Bilbao', y: '1696', place: 'Golfe de Gascogne', foe: 'hollande', doc: ['convoi'], goal: 'capturer', count: 3, map: 'mer',
      txt: 'Un convoi hollandais escorté de trois vaisseaux. Duguay-Trouin y gagna sa réputation ; à vous.' },
    { t: 'La flotte de pêche', y: '1696', place: 'Dogger Bank', foe: 'hollande', doc: ['convoi'], map: 'mer',
      txt: 'Jean Bart détruit l’escorte de la flotte de pêche hollandaise, puis échappe à l’escadre anglaise. Faites aussi bien.' },
    { t: 'Carthagène des Indes', y: '1697', place: 'Nouvelle-Grenade', foe: 'espagne', doc: ['convoi'], map: 'baie', boss: 1, goal: 'amiral', flag: 'galion', cineAfter: 'co_ch3',
      forts: [{ x: 1700, y: 140, team: 1, troops: { soldat: 10 }, guns: 4 }],
      txt: 'Le baron de Pointis et les flibustiers de Saint-Domingue attaquent la ville la plus riche des Caraïbes. Prenez le galion amiral sous le feu des forts.' },
    // ---- III : les Caraïbes ----
    { t: 'Saint-Domingue', y: '1698', place: 'Caraïbes', foe: 'pirate', doc: ['ramures'], map: 'baie',
      txt: 'La paix revient en Europe, mais pas aux Caraïbes. Des pirates attaquent les navires de Saint-Domingue.' },
    { t: 'Les flibustiers de la Tortue', y: '1699', place: 'Île de la Tortue', foe: 'pirate', doc: ['faux_pavillon'], map: 'archipel',
      txt: 'Approcher sous un pavillon ami, puis hisser le pavillon noir : méfiez-vous de tout navire qui vous salue.' },
    { t: 'L’or de Portobelo', y: '1700', place: 'Panama', foe: 'espagne', doc: ['convoi'], goal: 'capturer', count: 2,
      txt: 'La guerre de Succession d’Espagne se prépare. Un galion quitte Portobelo : prenez-le avant les Anglais.' },
    { t: 'La flotte d’argent', y: '1702', place: 'Baie de Vigo', foe: 'anglais', doc: ['ligne_bataille'], map: 'baie', goal: 'survivre', time: 150,
      txt: 'L’Espagne est maintenant l’alliée de la France. La flotte des galions d’argent est attaquée dans la baie de Vigo : tenez.' },
    { t: 'Les pirates de Nassau', y: '1703', place: 'Bahamas', foe: 'pirate', doc: ['hauts_fonds', 'ramures'], map: 'archipel', mapx: { shoals: 3 },
      txt: 'Nassau est un nid de pirates. Gare aux hauts-fonds où ils vous attirent.' },
    { t: 'Les corsaires de Salé', y: '1703', place: 'Maroc', foe: 'barbaresque', doc: ['galeres'], map: 'cote',
      txt: 'Les corsaires de Salé pillent jusqu’en Bretagne. Allez les chercher chez eux.' },
    { t: 'Le convoi de La Havane', y: '1704', place: 'Cuba', foe: 'anglais', doc: ['ligne_bataille'], goal: 'escorte', escort: ['galion', 'fluyt'],
      txt: 'Escortez les navires du sucre jusqu’à La Havane.' },
    { t: 'L’ouragan', y: '1704', place: 'Petites Antilles', foe: 'pirate', doc: ['ramures'], weather: 'tempete', map: 'archipel',
      txt: 'Un ouragan s’abat sur les îles. Les pirates attaquent les navires désemparés.' },
    { t: 'Les frères de la côte', y: '1705', place: 'Jamaïque', foe: 'pirate', doc: ['brulot_maracaibo', 'ramures'],
      txt: 'Les pirates se sont unis. Ils lancent des brûlots déguisés en navires de guerre.' },
    { t: 'Le capitaine noir', y: '1705', place: 'Caraïbes', foe: 'pirate', doc: ['ramures', 'faux_pavillon'], boss: 1, goal: 'amiral', flag: 'fregate', cineAfter: 'co_ch4',
      txt: 'Le plus redouté des pirates des îles a une frégate volée et deux cents hommes. Prenez-le.' },
    // ---- IV : Rio de Janeiro ----
    { t: 'Le cap Lizard', y: '1707', place: 'Cornouailles', foe: 'anglais', doc: ['ligne_bataille'], goal: 'amiral', flag: 'vaisseau_ligne', map: 'mer',
      txt: 'Forbin et Duguay-Trouin tombent sur un convoi anglais et son escorte. À l’abordage du Cumberland !' },
    { t: 'Le convoi de Lisbonne', y: '1708', place: 'Portugal', foe: 'portugal', doc: ['convoi'], goal: 'capturer', count: 3, map: 'mer',
      txt: 'Le Portugal est allié de l’Angleterre. Ses navires chargés d’or du Brésil sont des proies.' },
    { t: 'Les Anglais d’Irlande', y: '1709', place: 'Mer Celtique', foe: 'anglais', doc: ['ligne_bataille'], map: 'mer',
      txt: 'Une escadre anglaise croise au sud de l’Irlande. Elle vous cherche.' },
    { t: 'L’armement de 1711', y: '1711', place: 'Brest', foe: 'anglais', doc: ['ligne_bataille'], goal: 'escorte', escort: ['vaisseau', 'fregate'],
      txt: 'Le Roi prête ses vaisseaux, les armateurs de Saint-Malo paient le reste. Faites sortir l’escadre sans que les Anglais la voient.' },
    { t: 'Les Canaries', y: '1711', place: 'Atlantique', foe: 'portugal', doc: ['convoi'], map: 'archipel',
      txt: 'Une escadre portugaise croise près des Canaries. Elle ne doit pas prévenir Rio.' },
    { t: 'Le calme plat', y: '1711', place: 'Pot-au-noir', foe: 'barbaresque', doc: ['galeres'], wind: [0, 0.08], map: 'mer',
      txt: 'Dans le pot-au-noir, plus un souffle. Des galères ennemies en profitent.' },
    { t: 'L’entrée de Guanabara', y: '12 septembre 1711', place: 'Rio de Janeiro', foe: 'portugal', doc: ['convoi'], weather: 'brume', goal: 'escorte', escort: ['vaisseau', 'fregate'], map: 'detroit',
      forts: [{ x: 1000, y: 120, team: 1, troops: { soldat: 8 }, guns: 4 }, { x: 1000, y: 1020, team: 1, troops: { soldat: 8 }, guns: 4 }],
      txt: 'Duguay-Trouin force l’entrée de la baie dans la brume, sous le feu des forts. Faites passer les vaisseaux.' },
    { t: 'L’île des Serpents', y: '1711', place: 'Rio de Janeiro', foe: 'portugal', doc: ['convoi'], map: 'port', forts: [{ x: 1300, y: 500, team: 1, troops: { soldat: 10 }, guns: 6 }],
      txt: 'L’île qui domine le port est fortifiée. Prenez-la.' },
    { t: 'Les vaisseaux portugais', y: '1711', place: 'Rio de Janeiro', foe: 'portugal', doc: ['convoi', 'ligne_bataille'], map: 'baie',
      txt: 'Les vaisseaux portugais s’échouent volontairement et s’incendient plutôt que d’être pris. Empêchez-les.' },
    { t: 'Rio de Janeiro', y: '1711', place: 'Rio de Janeiro', foe: 'portugal', doc: ['ligne_bataille'], map: 'baie', boss: 1, goal: 'amiral', flag: 'vaisseau_ligne', cineAfter: 'co_fin',
      forts: [{ x: 1800, y: 140, team: 1, troops: { soldat: 10 }, guns: 6 }],
      txt: 'La ville la plus riche du Brésil. Le dernier vaisseau portugais et les forts défendent le port. Victoire, et votre nom sera celui d’un amiral.' },
  ],
};

export const NAVAL_CAMPAIGNS = [EGYPTE, GRECE, VIKING, CORSAIRE].map(C => ({ ...C, levels: buildLevels(C, C.levels), nodes: buildTree(C) }));
export const campaignById = id => NAVAL_CAMPAIGNS.find(C => C.id === id) || null;

// ---------------------------------------------------------------------------------------------------------------
// Progression d'une campagne navale : { diff, glory, stars[], nodes[], seen{} }
// ---------------------------------------------------------------------------------------------------------------
export function freshProgress(C, diff = 'normal') { return { diff: CAMP_DIFF[diff] ? diff : 'normal', glory: 2, stars: C.levels.map(() => 0), nodes: C.nodes.filter(n => n.cost === 0).map(n => n.id) }; }
export function cleanProgress(C, o) {
  const p = freshProgress(C, o && o.diff);
  if (!o || typeof o !== 'object') return p;
  if (Number.isInteger(o.glory) && o.glory >= 0 && o.glory < 5000) p.glory = o.glory;
  if (Array.isArray(o.stars)) for (let i = 0; i < p.stars.length; i++) { const v = o.stars[i]; p.stars[i] = Number.isInteger(v) && v >= 0 && v <= 3 ? v : 0; }
  if (Array.isArray(o.nodes)) for (const id of o.nodes) { const n = C.nodes.find(x => x.id === id); if (n && !p.nodes.includes(id) && (!n.p || p.nodes.includes(n.p))) p.nodes.push(id); }
  return p;
}
export const levelOpenIn = (p, i) => i === 0 || p.stars[i - 1] > 0;
export function nodeStateIn(C, p, id) {
  if (p.nodes.includes(id)) return 'owned';
  const n = C.nodes.find(x => x.id === id); if (!n) return 'hidden';
  if (n.p && !p.nodes.includes(n.p)) return 'hidden';
  return p.glory >= n.cost ? 'buyable' : 'poor';
}
export function buyNode(C, p, id) {
  if (nodeStateIn(C, p, id) !== 'buyable') return false;
  const n = C.nodes.find(x => x.id === id); p.glory -= n.cost; p.nodes.push(id); return true;
}
export function resetNodes(C, p) { for (const id of p.nodes) { const n = C.nodes.find(x => x.id === id); if (n) p.glory += n.cost; } p.nodes = C.nodes.filter(n => n.cost === 0).map(n => n.id); }
// Effets cumulés de l'arbre : navires disponibles, améliorations, effectif, trésor, troupes remplacées.
export function navalEffects(C, p) {
  const e = { ships: [], up: {}, cap: 0, gold: 0, sub: {} };
  for (const id of p.nodes) {
    const n = C.nodes.find(x => x.id === id); if (!n) continue;
    const f = n.eff;
    if (f.ship) e.ships.push(f.ship);
    if (f.cap) e.cap += f.cap;
    if (f.gold) e.gold += f.gold;
    if (f.up) for (const [k, v] of Object.entries(f.up)) e.up[k] = Math.min(NUP_KEYS[k] || 50, (e.up[k] || 0) + v);
    if (f.sub) Object.assign(e.sub, f.sub);
  }
  e.ships = C.ships.filter(t => e.ships.includes(t));
  return e;
}
// Première victoire : gloire = étoiles + 1 (+3 pour un chef). Rejouer : seulement les étoiles en plus.
export function recordNavalWin(C, p, i, stars) {
  const before = p.stars[i] || 0;
  const out = { first: before === 0, glory: 0, stars };
  if (stars <= before) return out;
  out.glory = stars - before + (before === 0 ? 1 + (C.levels[i].boss ? 3 : 0) : 0);
  p.glory += out.glory; p.stars[i] = stars;
  return out;
}

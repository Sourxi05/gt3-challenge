// navdata.js — Mode « Batailles navales » : données (troupes, navires, civilisations, ères, batailles, doctrines).
// Aucune logique de jeu ici : tout est décrit en données, lues par navsim.js (simulation), nav3d.js (dessin) et navgame.js (écrans).
// Unités : 1 unité = 1 mètre (échelle de jeu), temps en secondes, vitesses en m/s « de jeu » (environ 2,5 fois la réalité
// pour que les flottes se rencontrent en moins d'une minute).

export const TICK_RATE = 20;
export const DT = 1 / TICK_RATE;
export const CELL = 10;               // grille de profondeur : une case = 10 m
// Profondeur d'une case : 0 terre, 1 haut-fond (seuls les petits bateaux passent), 2 eau moyenne, 3 eau profonde.
export const D_LAND = 0, D_SHOAL = 1, D_MID = 2, D_DEEP = 3;

// ---------------------------------------------------------------------------------------------------------------
// TROUPES embarquées. hp : vie ; atk/def : corps à corps ; arm : armure contre les tirs ;
// r : tir { rg portée (m), dmg, cd recharge (s), acc précision de base, pierce (ignore l'armure), k (dessin du projectile) }.
// ---------------------------------------------------------------------------------------------------------------
export const TROOPS = {
  marin:       { n: 'Marin', hp: 8, atk: 1.6, def: 0, arm: 0 },
  rameur:      { n: 'Rameur', hp: 8, atk: 1.4, def: 0, arm: 0 },
  archer:      { n: 'Archer', hp: 10, atk: 2, def: 1, arm: 0, r: { rg: 115, dmg: 6, cd: 1.9, acc: 0.5, k: 'fleche' } },
  archer_elite:{ n: 'Archer d’élite', hp: 11, atk: 2.5, def: 1, arm: 0, r: { rg: 135, dmg: 7, cd: 1.7, acc: 0.62, k: 'fleche' } },
  frondeur:    { n: 'Frondeur', hp: 10, atk: 2, def: 1, arm: 0, r: { rg: 85, dmg: 5, cd: 1.3, acc: 0.5, k: 'pierre' } },
  lancier:     { n: 'Lancier', hp: 15, atk: 4.5, def: 3, arm: 1 },
  garde:       { n: 'Garde royal', hp: 20, atk: 6, def: 5, arm: 2 },
  guerrier:    { n: 'Guerrier', hp: 17, atk: 6, def: 3, arm: 2 },
  hoplite:     { n: 'Hoplite', hp: 22, atk: 6, def: 5, arm: 3 },
  perse:       { n: 'Soldat perse', hp: 14, atk: 4, def: 2, arm: 1, r: { rg: 105, dmg: 5, cd: 2.0, acc: 0.48, k: 'fleche' } },
  arbaletrier: { n: 'Arbalétrier', hp: 12, atk: 2.5, def: 2, arm: 1, r: { rg: 140, dmg: 12, cd: 3.2, acc: 0.68, pierce: 1, k: 'carreau' } },
  arbalete_rep:{ n: 'Arbalète à répétition', hp: 11, atk: 2, def: 1, arm: 0, r: { rg: 75, dmg: 4, cd: 0.55, acc: 0.5, k: 'carreau' } },
  hallebardier:{ n: 'Hallebardier', hp: 18, atk: 6, def: 4, arm: 2 },
  samourai:    { n: 'Samouraï', hp: 20, atk: 7.5, def: 4, arm: 2, r: { rg: 125, dmg: 8, cd: 2.1, acc: 0.6, k: 'fleche' } },
  bushi:       { n: 'Guerrier au naginata', hp: 19, atk: 8, def: 3, arm: 1 },
  viking:      { n: 'Viking', hp: 19, atk: 6.5, def: 4, arm: 1, r: { rg: 45, dmg: 4, cd: 4.5, acc: 0.45, k: 'javelot' } },
  berserker:   { n: 'Berserker', hp: 24, atk: 10, def: 1, arm: 0 },
  huscarl:     { n: 'Huscarl', hp: 26, atk: 8, def: 6, arm: 3 },
  fyrd:        { n: 'Homme du fyrd', hp: 16, atk: 5, def: 4, arm: 1 },
  arbaletrier_n:{ n: 'Arbalétrier', hp: 12, atk: 2.5, def: 2, arm: 1, r: { rg: 135, dmg: 11, cd: 3.4, acc: 0.66, pierce: 1, k: 'carreau' } },
  mousquetaire:{ n: 'Mousquetaire', hp: 12, atk: 3, def: 2, arm: 0, r: { rg: 150, dmg: 14, cd: 4.5, acc: 0.42, pierce: 1, k: 'balle' } },
  abordeur:    { n: 'Abordeur', hp: 18, atk: 8, def: 3, arm: 0, r: { rg: 30, dmg: 9, cd: 12, acc: 0.6, pierce: 1, k: 'balle' } },
  soldat:      { n: 'Soldat de marine', hp: 18, atk: 6, def: 4, arm: 0, r: { rg: 140, dmg: 12, cd: 5, acc: 0.4, pierce: 1, k: 'balle' } },
  leventi:     { n: 'Levantin', hp: 18, atk: 8.5, def: 3, arm: 0 },
  // Royaumes combattants (Chine, IIIe siècle av. J.-C.) : l'arbalète y est déjà l'arme reine (Sun Bin, Maling, 342 av. J.-C.).
  ji:          { n: 'Fantassin au ji', hp: 16, atk: 6, def: 3, arm: 1 },
  gou:         { n: 'Porteur de crochet', hp: 15, atk: 5, def: 3, arm: 1 },
  ruishi:      { n: 'Ruishi de Qin', hp: 21, atk: 7.5, def: 4, arm: 2 },
  wuzu:        { n: 'Wuzu de Wei', hp: 24, atk: 6.5, def: 6, arm: 3 },
  jiji:        { n: 'Jiji de Qi', hp: 18, atk: 8, def: 3, arm: 1 },
  nu_han:      { n: 'Arbalétrier de Han', hp: 12, atk: 2.5, def: 2, arm: 1, r: { rg: 155, dmg: 13, cd: 3.1, acc: 0.7, pierce: 1, k: 'carreau' } },
  medjay_t:    { n: 'Medjaÿ', hp: 17, atk: 6.5, def: 3, arm: 1, r: { rg: 120, dmg: 6, cd: 1.8, acc: 0.58, k: 'fleche' } },
  epibate:     { n: 'Épibate d’élite', hp: 24, atk: 7, def: 6, arm: 3 },
  jomsviking:  { n: 'Guerrier de la garde', hp: 28, atk: 9, def: 6, arm: 3 },
  grenadier:   { n: 'Grenadier de marine', hp: 18, atk: 7, def: 4, arm: 0, r: { rg: 60, dmg: 16, cd: 7, acc: 0.55, pierce: 1, k: 'balle' } },
};

// ---------------------------------------------------------------------------------------------------------------
// ARMES de bord. rg portée, min portée minimale, dmg dégâts à la coque, kill hommes tués par coup au but, cd recharge,
// acc précision, fire intensité d'incendie allumée, arc : 'avant' | 'flancs' | 'tour' (tout autour), splash rayon.
// ---------------------------------------------------------------------------------------------------------------
export const WEAPONS = {
  catapulte: { n: 'Catapulte', rg: 300, min: 60, dmg: 55, kill: 1, cd: 8, acc: 0.32, arc: 'tour', k: 'boulet_pierre' },
  trebuchet: { n: 'Trébuchet à pots de feu', rg: 320, min: 70, dmg: 40, kill: 1, cd: 9, acc: 0.3, fire: 40, arc: 'tour', k: 'pot_feu' },
  tonnerre:  { n: 'Bombe « coup de tonnerre »', rg: 210, min: 40, dmg: 30, kill: 2, cd: 8, acc: 0.4, fire: 25, blind: 6, arc: 'tour', k: 'pot_feu' },
  paigan:    { n: 'Bras écraseur (paigan)', rg: 34, min: 0, dmg: 150, kill: 3, cd: 9, acc: 0.85, arc: 'tour', k: 'paigan' },
  feugrec:   { n: 'Feu grégeois', rg: 42, min: 0, dmg: 10, kill: 2, cd: 6, acc: 0.85, fire: 65, arc: 'avant', k: 'jet_feu' },
  potfeu:    { n: 'Pots de feu', rg: 24, min: 0, dmg: 6, kill: 0, cd: 5, acc: 0.8, fire: 45, arc: 'avant', k: 'pot_feu' },
  canon:     { n: 'Canons', rg: 260, min: 0, dmg: 13, kill: 0.25, cd: 11, acc: 0.42, arc: 'flancs', k: 'boulet' },
  chasse:    { n: 'Canon de chasse', rg: 240, min: 0, dmg: 11, kill: 0.2, cd: 9, acc: 0.38, arc: 'avant', k: 'boulet' },
  coursier:  { n: 'Canon de coursier', rg: 280, min: 0, dmg: 40, kill: 1, cd: 14, acc: 0.4, arc: 'avant', k: 'boulet' },
  mortier:   { n: 'Mortier', rg: 480, min: 160, dmg: 110, kill: 4, cd: 14, acc: 0.22, splash: 28, arc: 'tour', fire: 20, k: 'bombe' },
};

// ---------------------------------------------------------------------------------------------------------------
// CIVILISATIONS : nom, palette de couleurs (props3d.js), monnaie.
// ---------------------------------------------------------------------------------------------------------------
export const CIVS = {
  egypte:      { n: 'Égypte', adj: 'égyptien', flag: '#2f6fbf', pal: { hull: '#c8a560', hull2: '#8f6a34', deck: '#b58a4a', acc: '#e8c04a', acc2: '#1f6fa8', acc3: '#b8402a', sail: '#efe6cf', sail2: '#b8402a', shield: ['#e8c04a', '#1f6fa8'] } },
  hyksos:      { n: 'Hyksos', adj: 'hyksos', flag: '#7a2f6b', pal: { hull: '#7a5a3a', hull2: '#4e3822', deck: '#8a6a44', acc: '#7a2f6b', acc2: '#c8a050', acc3: '#3a2a1a', sail: '#d8c8a0', sail2: '#7a2f6b', shield: ['#7a2f6b', '#c8a050'] } },
  nubie:       { n: 'Koush (Nubie)', adj: 'nubien', flag: '#c8a050', pal: { hull: '#5e3c22', hull2: '#3a2414', deck: '#6e4a2a', acc: '#d8b050', acc2: '#e8e0c8', acc3: '#8a2a1a', sail: '#d8c8a0', sail2: '#8a2a1a', shield: ['#e8e0c8', '#5e3c22'] } },
  peuples_mer: { n: 'Peuples de la mer', adj: 'des Peuples de la mer', flag: '#2a5a8a', pal: { hull: '#6e5638', hull2: '#463420', deck: '#7a6040', acc: '#2a5a8a', acc2: '#d8d0b8', acc3: '#8a3a2a', sail: '#e0d2b0', sail2: '#2a5a8a', shield: ['#c8b890', '#2a5a8a'] } },
  grece:       { n: 'Athènes', adj: 'athénien', flag: '#2f6fbf', pal: { hull: '#2a2622', hull2: '#151311', deck: '#8a6a44', acc: '#b03a2a', acc2: '#e8e0cc', acc3: '#b8863a', sail: '#ece2c8', sail2: '#b03a2a', shield: ['#b8863a', '#b03a2a'] } },
  sparte:      { n: 'Sparte et alliés', adj: 'spartiate', flag: '#8c1c1c', pal: { hull: '#2e221a', hull2: '#18120e', deck: '#7a5a3a', acc: '#8c1c1c', acc2: '#d8c8a8', acc3: '#b8863a', sail: '#d8c8a8', sail2: '#8c1c1c', shield: ['#8c1c1c', '#b8863a'] } },
  syracuse:    { n: 'Syracuse', adj: 'syracusain', flag: '#2a6a5a', pal: { hull: '#26302c', hull2: '#121816', deck: '#7a6040', acc: '#2a6a5a', acc2: '#e0d8c0', acc3: '#b8863a', sail: '#e0d8c0', sail2: '#2a6a5a', shield: ['#2a6a5a', '#b8863a'] } },
  perse:       { n: 'Empire perse', adj: 'perse', flag: '#c8a030', pal: { hull: '#5a3a20', hull2: '#3a2412', deck: '#8a6a3a', acc: '#3a5aa0', acc2: '#e8c050', acc3: '#8a2a5a', sail: '#e0d0a8', sail2: '#3a5aa0', shield: ['#e8c050', '#3a5aa0'] } },
  hellenistique:{ n: 'Égypte des Ptolémées', adj: 'lagide', flag: '#6a2a6a', pal: { hull: '#3a2e22', hull2: '#1e1812', deck: '#8a6a44', acc: '#6a2a6a', acc2: '#e8c04a', acc3: '#e8e0cc', sail: '#e8dcc0', sail2: '#6a2a6a', shield: ['#e8c04a', '#6a2a6a'] } },
  chine:       { n: 'Chine impériale', adj: 'chinois', flag: '#c8302a', pal: { hull: '#8e2a1e', hull2: '#4e1a12', deck: '#6a3a1e', acc: '#e8b830', acc2: '#2a3a3a', acc3: '#1a1a1a', sail: '#b8763a', sail2: '#6a3a1a', shield: ['#c8302a', '#e8b830'] } },
  wu:          { n: 'Royaume de Wu', adj: 'de Wu', flag: '#1e5a5a', pal: { hull: '#1e4a4a', hull2: '#0e2828', deck: '#5a4a2e', acc: '#d8d0b0', acc2: '#2a2a2a', acc3: '#8a2a1a', sail: '#c8b68a', sail2: '#1e4a4a', shield: ['#1e5a5a', '#d8d0b0'] } },
  japon:       { n: 'Japon (Yamato)', adj: 'japonais', flag: '#b02a1a', pal: { hull: '#b08a5a', hull2: '#6a4e30', deck: '#c8a070', acc: '#1a1a1a', acc2: '#b02a1a', acc3: '#ece4d4', sail: '#ece4d4', sail2: '#1a1a1a', shield: ['#ece4d4', '#1a1a1a'] } },
  viking:      { n: 'Norvège', adj: 'viking', flag: '#a82a1e', pal: { hull: '#4a3424', hull2: '#2a1c12', deck: '#7a5a3a', acc: '#d8a840', acc2: '#a82a1e', acc3: '#e8dcc0', sail: '#e8dcc0', sail2: '#a82a1e', shield: ['#d8a840', '#1a1a1a', '#a82a1e', '#e8dcc0'] } },
  danois:      { n: 'Danois et Suédois', adj: 'danois', flag: '#1f4f8f', pal: { hull: '#3e3024', hull2: '#241a12', deck: '#6e5236', acc: '#c8c8c8', acc2: '#1f4f8f', acc3: '#e8e0c8', sail: '#e8e0c8', sail2: '#1f4f8f', shield: ['#1f4f8f', '#e8e0c8', '#2a6a3a', '#d8c040'] } },
  saxon:       { n: 'Anglo-Saxons', adj: 'saxon', flag: '#b8862a', pal: { hull: '#5a4228', hull2: '#3a2a18', deck: '#7a6040', acc: '#b8862a', acc2: '#7a1a1a', acc3: '#e8e0c8', sail: '#ddd0b0', sail2: '#7a1a1a', shield: ['#7a1a1a', '#b8862a'] } },
  francs:      { n: 'Royaume des Francs', adj: 'franc', flag: '#2a4a9a', pal: { hull: '#5a4630', hull2: '#3a2c1c', deck: '#7a6448', acc: '#2a4a9a', acc2: '#e8c04a', acc3: '#e8e0c8', sail: '#e0d4b8', sail2: '#2a4a9a', shield: ['#2a4a9a', '#e8c04a'] } },
  byzance:     { n: 'Empire byzantin', adj: 'byzantin', flag: '#6a1a5a', pal: { hull: '#4a2a1e', hull2: '#2a160e', deck: '#7a5034', acc: '#6a1a5a', acc2: '#e8c04a', acc3: '#e8e0cc', sail: '#a82a2a', sail2: '#e8c04a', shield: ['#6a1a5a', '#e8c04a'] } },
  corsaire:    { n: 'Corsaires du Roi', adj: 'corsaire', flag: '#f2efe6', pal: { hull: '#3a2a1e', hull2: '#1e160e', deck: '#a0805a', acc: '#2a4a8a', acc2: '#e8c04a', acc3: '#f2efe6', sail: '#f2ecdc', sail2: '#2a4a8a', shield: ['#2a4a8a', '#e8c04a'] } },
  pirate:      { n: 'Pirates', adj: 'pirate', flag: '#151515', pal: { hull: '#1e1a16', hull2: '#0e0c0a', deck: '#7a6448', acc: '#8a1a1a', acc2: '#c8c0a8', acc3: '#151515', sail: '#cfc6b0', sail2: '#151515', shield: ['#151515', '#8a1a1a'] } },
  espagne:     { n: 'Espagne', adj: 'espagnol', flag: '#c8302a', pal: { hull: '#5a3a22', hull2: '#2e1c10', deck: '#a0805a', acc: '#a82a1e', acc2: '#e8c04a', acc3: '#f2efe6', sail: '#f2ecdc', sail2: '#a82a1e', shield: ['#a82a1e', '#e8c04a'] } },
  anglais:     { n: 'Royal Navy', adj: 'anglais', flag: '#b0202a', pal: { hull: '#2e241a', hull2: '#14100c', deck: '#a0805a', acc: '#d8a840', acc2: '#b0202a', acc3: '#f2efe6', sail: '#f2ecdc', sail2: '#b0202a', shield: ['#b0202a', '#f2efe6'] } },
  hollande:    { n: 'Provinces-Unies', adj: 'hollandais', flag: '#e07020', pal: { hull: '#3a2a1a', hull2: '#1e140c', deck: '#a0805a', acc: '#e07020', acc2: '#2a4a8a', acc3: '#f2efe6', sail: '#f2ecdc', sail2: '#e07020', shield: ['#e07020', '#2a4a8a'] } },
  rebelles:    { n: 'Rebelles de Haute-Égypte', adj: 'rebelle', flag: '#6a6a2a', pal: { hull: '#a88a50', hull2: '#705a30', deck: '#9a7a44', acc: '#6a6a2a', acc2: '#c8b070', acc3: '#5a3a1a', sail: '#e0d4b0', sail2: '#6a6a2a', shield: ['#6a6a2a', '#c8b070'] } },
  egine:       { n: 'Égine', adj: 'éginète', flag: '#4a6a3a', pal: { hull: '#2a2a22', hull2: '#151510', deck: '#7a6040', acc: '#4a6a3a', acc2: '#e0d8c0', acc3: '#b8863a', sail: '#e0d8c0', sail2: '#4a6a3a', shield: ['#4a6a3a', '#b8863a'] } },
  corinthe:    { n: 'Corinthe', adj: 'corinthien', flag: '#a85a1a', pal: { hull: '#2e2418', hull2: '#18120c', deck: '#7a5a3a', acc: '#a85a1a', acc2: '#e0d4b8', acc3: '#3a3a5a', sail: '#e0d4b8', sail2: '#a85a1a', shield: ['#a85a1a', '#3a3a5a'] } },
  jelling:     { n: 'Danois de Jelling', adj: 'danois', flag: '#b8201a', pal: { hull: '#4a3424', hull2: '#2a1c12', deck: '#7a5a3a', acc: '#e8dcc0', acc2: '#b8201a', acc3: '#e8dcc0', sail: '#e8dcc0', sail2: '#b8201a', shield: ['#b8201a', '#e8dcc0', '#d8a840', '#1a1a1a'] } },
  portugal:    { n: 'Portugal', adj: 'portugais', flag: '#1a6a3a', pal: { hull: '#4a3020', hull2: '#2a1a10', deck: '#a0805a', acc: '#1a6a3a', acc2: '#c8302a', acc3: '#f2efe6', sail: '#f2ecdc', sail2: '#1a6a3a', shield: ['#1a6a3a', '#c8302a'] } },
  // Royaumes combattants : le noir de Qin (la vertu de l'Eau), le rouge et noir des laques de Chu…
  qin:         { n: 'Royaume de Qin', adj: 'de Qin', flag: '#1a1a1a', pal: { hull: '#2a2422', hull2: '#141110', deck: '#6a4a2e', acc: '#1a1a1a', acc2: '#8a1a14', acc3: '#c8a040', sail: '#3a3430', sail2: '#8a1a14', shield: ['#1a1a1a', '#8a1a14'] } },
  hann:        { n: 'Royaume de Han', adj: 'de Han', flag: '#2a6a7a', pal: { hull: '#5a4a32', hull2: '#3a2e1e', deck: '#7a603e', acc: '#2a6a7a', acc2: '#d8c8a0', acc3: '#5a3a1a', sail: '#d8c8a0', sail2: '#2a6a7a', shield: ['#2a6a7a', '#d8c8a0'] } },
  zhao:        { n: 'Royaume de Zhao', adj: 'de Zhao', flag: '#c8a030', pal: { hull: '#6a5032', hull2: '#46341e', deck: '#8a6a44', acc: '#c8a030', acc2: '#3a3a3a', acc3: '#e8e0c8', sail: '#e0d0a8', sail2: '#c8a030', shield: ['#c8a030', '#3a3a3a'] } },
  wei:         { n: 'Royaume de Wei', adj: 'de Wei', flag: '#3a5aa0', pal: { hull: '#4a3a2a', hull2: '#2e2418', deck: '#7a6040', acc: '#3a5aa0', acc2: '#e0d8c0', acc3: '#8a2a2a', sail: '#e0d8c0', sail2: '#3a5aa0', shield: ['#3a5aa0', '#e0d8c0'] } },
  yan:         { n: 'Royaume de Yan', adj: 'de Yan', flag: '#2a7a4a', pal: { hull: '#3e3a2e', hull2: '#26241c', deck: '#6e6044', acc: '#2a7a4a', acc2: '#e0dcc8', acc3: '#3a3a3a', sail: '#e0dcc8', sail2: '#2a7a4a', shield: ['#2a7a4a', '#e0dcc8'] } },
  chu:         { n: 'Royaume de Chu', adj: 'de Chu', flag: '#b0201a', pal: { hull: '#7a1a14', hull2: '#3a0e0a', deck: '#5a3a22', acc: '#141010', acc2: '#b0201a', acc3: '#d8b040', sail: '#c8a070', sail2: '#141010', shield: ['#b0201a', '#141010'] } },
  qi:          { n: 'Royaume de Qi', adj: 'de Qi', flag: '#6a2a7a', pal: { hull: '#4a3426', hull2: '#2a1e14', deck: '#7a5a3a', acc: '#6a2a7a', acc2: '#e8dcc0', acc3: '#c8a040', sail: '#e8dcc0', sail2: '#6a2a7a', shield: ['#6a2a7a', '#c8a040'] } },
  barbaresque: { n: 'Corsaires barbaresques', adj: 'barbaresque', flag: '#2a7a3a', pal: { hull: '#4a3020', hull2: '#2a1a10', deck: '#8a6a44', acc: '#2a7a3a', acc2: '#c8302a', acc3: '#e8e0c8', sail: '#e8e0c8', sail2: '#c8302a', shield: ['#2a7a3a', '#c8302a'] } },
};

// ---------------------------------------------------------------------------------------------------------------
// NAVIRES.
// len/beam : longueur et largeur (m). hull : points de coque. armor : part des dégâts de projectiles absorbée par la coque.
// oar : vitesse à la rame (m/s) ; sail : vitesse maximale sous voile ; rig : 'carre' | 'latine' | 'jonque' | 'aurique' ;
// turn : virage (degrés/s) ; draft : tirant d'eau 0 (passe les hauts-fonds) à 2 (eau profonde seulement) ; mass : masse relative.
// ram : puissance d'éperon (0 = pas d'éperon). rake : peut briser les rames en frôlant. grapple : grappins (abordage).
// cover : protection des troupes (bastingages, boucliers, créneaux). exposed : part des tirs qui touchent les marins/rameurs.
// crew : marins/rameurs. troops : troupes embarquées. guns : canons par flanc. weapons : armes de bord.
// flags : unique, flag (navire amiral), fireship, straw, fireproof, stable, topheavy, paddle, capsize, terror, tower.
// look : forme pour le dessin (props3d.js).
// ---------------------------------------------------------------------------------------------------------------
const S = {};
function ship(id, civ, o) { S[id] = { id, civ, armor: 0, oar: 0, sail: 0, rig: 'carre', turn: 40, draft: 1, ram: 0, cover: 0, exposed: 0.35, guns: 0, weapons: [], flags: [], stamina: 18, ...o, troops: o.troops || {} }; }

// ===== ÈRE I : le Nil =====
ship('esquif', 'egypte', { n: 'Esquif de papyrus', cost: 16, len: 9, beam: 2.4, hull: 55, oar: 11, turn: 95, draft: 0, mass: 1, crew: 4, troops: { archer: 2 }, exposed: 0.7,
  pro: 'Rapide, très bon marché, passe dans les roseaux et les hauts-fonds.', con: 'Coque de papyrus : coule au premier choc, et deux archers seulement.',
  look: { hull: 'papyrus', prow: 'lotus', oars: 4, masts: 0, deck: [] } });
ship('barque_lanciers', 'egypte', { n: 'Barque des lanciers', cost: 28, len: 14, beam: 3.4, hull: 105, oar: 9.5, turn: 70, draft: 0, mass: 2, crew: 8, troops: { lancier: 7 }, grapple: 1, exposed: 0.6,
  pro: 'Sept lanciers à boucliers qui sautent à l’abordage.', con: 'Aucun tireur : elle encaisse les flèches sans pouvoir répondre.',
  look: { hull: 'papyrus', prow: 'lotus', oars: 6, masts: 0, deck: ['boucliers'] } });
ship('frondeurs', 'egypte', { n: 'Barque des frondeurs', cost: 26, len: 13, beam: 3.2, hull: 90, oar: 9.5, turn: 70, draft: 0, mass: 2, crew: 6, troops: { frondeur: 6 }, exposed: 0.6,
  pro: 'Les pierres pleuvent vite sur les équipages sans protection.', con: 'Portée courte, et presque inutile contre les guerriers en armure.',
  look: { hull: 'papyrus', prow: 'lotus', oars: 6, masts: 0, deck: [] } });
ship('medjay', 'egypte', { n: 'Pirogue des Medjaÿ', cost: 38, len: 12, beam: 2.6, hull: 65, oar: 10.5, turn: 85, draft: 0, mass: 1, crew: 5, troops: { archer_elite: 4 }, exposed: 0.7,
  pro: 'Archers nubiens d’élite : portée et précision sans égales.', con: 'Très fragile et chère pour sa taille.',
  look: { hull: 'canoe', prow: 'none', oars: 5, masts: 0, deck: [] } });
ship('chaland', 'egypte', { n: 'Chaland de transport', cost: 42, len: 22, beam: 6, hull: 230, oar: 5, sail: 6.5, turn: 28, draft: 1, mass: 6, crew: 10, troops: { lancier: 10, archer: 3 }, grapple: 1, exposed: 0.5,
  pro: 'Treize hommes à bord, coque large et solide.', con: 'Lent et lourd : il tourne comme une pierre.',
  look: { hull: 'barge', prow: 'none', oars: 8, masts: 1, sailW: 0.8, deck: ['cabine'] } });
ship('nef_archers', 'egypte', { n: 'Nef des archers', cost: 58, len: 20, beam: 4.5, hull: 140, oar: 7.5, turn: 50, draft: 1, mass: 4, crew: 12, troops: { archer: 10 }, cover: 0.3, flags: ['tower'], exposed: 0.3,
  pro: 'Dix archers sur une plateforme haute : pluie de flèches, portée allongée.', con: 'Coque légère et aucun combattant au corps à corps.',
  look: { hull: 'galere_eg', prow: 'oeil', oars: 10, masts: 1, deck: ['plateforme'] } });
ship('galere_guerre', 'egypte', { n: 'Galère de guerre', cost: 70, len: 24, beam: 5, hull: 260, oar: 9, sail: 9, turn: 50, draft: 1, mass: 5, crew: 20, troops: { archer: 6, lancier: 6 }, grapple: 1, cover: 0.2, exposed: 0.25,
  pro: 'Polyvalente : archers, lanciers, voile et rames.', con: 'Chère, et sans spécialité : deux petits bateaux font souvent mieux.',
  look: { hull: 'galere_eg', prow: 'lion', oars: 11, masts: 1, deck: ['nid', 'boucliers'] } });
ship('grappins', 'egypte', { n: 'Galère à grappins', cost: 64, len: 22, beam: 5, hull: 210, oar: 8.5, sail: 8, turn: 45, draft: 1, mass: 5, crew: 16, troops: { lancier: 9, archer: 2 }, grapple: 1, flags: ['capsize'], exposed: 0.25,
  pro: 'Ses grappins font chavirer les navires plus petits qu’elle.', con: 'Doit aller au contact : les archers ennemis la criblent en approche.',
  look: { hull: 'galere_eg', prow: 'lion', oars: 10, masts: 1, deck: ['grappins'] } });
ship('pount', 'egypte', { n: 'Navire de Pount', cost: 62, len: 27, beam: 5.5, hull: 240, oar: 6, sail: 12.5, turn: 32, draft: 1, mass: 6, crew: 22, troops: { archer: 4, lancier: 5 }, grapple: 1, exposed: 0.3,
  pro: 'Grande voile : le plus rapide du Nil quand le vent souffle dans son dos.', con: 'Long et rigide : vire mal, et rampe face au vent.',
  look: { hull: 'galere_eg', prow: 'lotus', oars: 12, masts: 1, sailW: 1.4, deck: ['cabine'] } });
ship('barque_royale', 'egypte', { n: 'Barque royale dorée', cost: 160, len: 34, beam: 7, hull: 520, oar: 6, sail: 7, turn: 24, draft: 2, mass: 10, crew: 30, troops: { archer_elite: 6, garde: 10 }, grapple: 1, cover: 0.3, flags: ['unique', 'flag'], exposed: 0.2,
  pro: 'Le pharaon à bord : les navires proches tirent et combattent mieux.', con: 'Très lente, énorme cible ; si elle coule, toute la flotte perd courage.',
  look: { hull: 'papyrus', prow: 'lotus', gold: 1, oars: 14, masts: 1, deck: ['cabine', 'dais', 'boucliers'] } });

// Ennemis de l'ère I
ship('galere_cananeenne', 'hyksos', { n: 'Galère cananéenne', cost: 66, len: 22, beam: 5, hull: 230, oar: 8, sail: 8.5, turn: 45, draft: 1, mass: 5, crew: 18, troops: { archer: 4, guerrier: 6 }, grapple: 1, cover: 0.2,
  pro: 'Solide et bien armée.', con: 'Moins rapide qu’une galère égyptienne.', look: { hull: 'galere_eg', prow: 'none', oars: 10, masts: 1, deck: ['nid'] } });
ship('barque_hyksos', 'hyksos', { n: 'Barque hyksos', cost: 26, len: 13, beam: 3.2, hull: 95, oar: 9, turn: 65, draft: 0, mass: 2, crew: 7, troops: { archer: 3, guerrier: 2 }, grapple: 1, exposed: 0.6,
  pro: 'Petite, bon marché, elle arrive en nombre.', con: 'Coque fragile : un seul coup d’éperon la coule.', look: { hull: 'galere_eg', prow: 'none', oars: 6, masts: 0, deck: [] } });
ship('chaland_hyksos', 'hyksos', { n: 'Chaland d’Avaris', cost: 46, len: 22, beam: 6, hull: 250, oar: 5, sail: 6, turn: 28, draft: 1, mass: 6, crew: 10, troops: { guerrier: 10, archer: 3 }, grapple: 1, exposed: 0.5,
  pro: 'Transporte beaucoup de guerriers pour l’abordage.', con: 'Lent et lourd, il manœuvre mal.', look: { hull: 'barge', prow: 'none', oars: 8, masts: 1, deck: ['cabine'] } });
ship('pirogue_nubienne', 'nubie', { n: 'Pirogue de guerre', cost: 20, len: 10, beam: 2.2, hull: 50, oar: 10.5, turn: 90, draft: 0, mass: 1, crew: 4, troops: { archer_elite: 2 }, exposed: 0.7,
  pro: 'Archers du « pays de l’arc ».', con: 'Un tronc creusé : coule vite.', look: { hull: 'canoe', prow: 'none', oars: 4, masts: 0, deck: [] } });
ship('grande_pirogue', 'nubie', { n: 'Grande pirogue de Kerma', cost: 40, len: 16, beam: 3, hull: 110, oar: 9.5, turn: 70, draft: 0, mass: 2, crew: 8, troops: { archer_elite: 3, guerrier: 4 }, grapple: 1, exposed: 0.6,
  pro: 'Archers et guerriers.', con: 'Coque mince.', look: { hull: 'canoe', prow: 'spirale', oars: 7, masts: 0, deck: ['boucliers'] } });
ship('nef_oiseau', 'peuples_mer', { n: 'Nef à tête d’oiseau', cost: 64, len: 22, beam: 5, hull: 240, sail: 9.5, oar: 0, turn: 40, draft: 1, mass: 5, crew: 12, troops: { guerrier: 11, archer: 1 }, grapple: 1, cover: 0.25, exposed: 0.3,
  pro: 'Pleine de guerriers en armure, redoutable à l’abordage.', con: 'Voile seule : sans vent favorable, elle se traîne.', look: { hull: 'oiseau', prow: 'oiseau', oars: 0, masts: 1, deck: ['boucliers', 'nid'] } });
ship('nef_sherden', 'peuples_mer', { n: 'Nef shardane', cost: 44, len: 17, beam: 4, hull: 160, sail: 10, oar: 4, turn: 50, draft: 1, mass: 3, crew: 8, troops: { guerrier: 7 }, grapple: 1, cover: 0.25, exposed: 0.35,
  pro: 'Guerriers aux casques à cornes.', con: 'Aucun tireur.', look: { hull: 'oiseau', prow: 'oiseau', oars: 4, masts: 1, deck: ['boucliers'] } });
ship('nef_peleset', 'peuples_mer', { n: 'Grande nef philistine', cost: 96, len: 27, beam: 6, hull: 340, sail: 9, oar: 3, turn: 32, draft: 1, mass: 7, crew: 14, troops: { guerrier: 16, archer: 2 }, grapple: 1, cover: 0.25, flags: ['flag'], exposed: 0.3,
  pro: 'Navire amiral des Peuples de la mer.', con: 'Dépend du vent.', look: { hull: 'oiseau', prow: 'oiseau', oars: 4, masts: 1, sailW: 1.2, deck: ['boucliers', 'nid'] } });

// ===== ÈRE II : les Grecs =====
ship('pentecontere', 'grece', { n: 'Pentécontère', cost: 38, len: 28, beam: 4, hull: 175, oar: 11.5, turn: 60, draft: 1, mass: 4, crew: 24, troops: { hoplite: 2, archer: 2 }, ram: 0.8, rake: 1, exposed: 0.35,
  pro: 'Rapide et munie d’un éperon de bronze.', con: 'Coque basse et légère, presque pas de soldats.',
  look: { hull: 'trireme', prow: 'belier', oars: 12, masts: 1, deck: [] } });
ship('hemiolia', 'grece', { n: 'Hémiolie', cost: 34, len: 22, beam: 3.6, hull: 130, oar: 13, turn: 75, draft: 0, mass: 3, crew: 18, troops: { hoplite: 3, archer: 3 }, grapple: 1, ram: 0.4, exposed: 0.4,
  pro: 'Le navire le plus vif de la mer Égée.', con: 'Fragile : un seul coup d’éperon la coule.',
  look: { hull: 'trireme', prow: 'oeil', oars: 9, masts: 1, deck: [] } });
ship('triere', 'grece', { n: 'Trière athénienne', cost: 80, len: 37, beam: 5, hull: 300, oar: 12, turn: 60, draft: 1, mass: 6, crew: 30, troops: { hoplite: 10, archer: 4 }, ram: 1.2, rake: 1, cover: 0.1, exposed: 0.15, stamina: 22,
  pro: 'Éperon redoutable et virage serré : elle brise les rames et perce les flancs.', con: 'Seulement quatorze soldats : elle perd les abordages contre les gros équipages.',
  look: { hull: 'trireme', prow: 'belier', eyes: 1, oars: 16, masts: 1, deck: ['aphlaston'] } });
ship('triere_lourde', 'grece', { n: 'Trière corinthienne', cost: 92, len: 37, beam: 5.4, hull: 380, oar: 10.5, turn: 46, draft: 1, mass: 7, crew: 30, troops: { hoplite: 14, archer: 4 }, ram: 1.5, rake: 1, cover: 0.15, exposed: 0.15, flags: ['epotides'],
  pro: 'Proue renforcée : elle éperonne même de face, et encaisse.', con: 'Plus lente et moins agile qu’une trière athénienne.',
  look: { hull: 'trireme', prow: 'belier', eyes: 1, oars: 16, masts: 1, deck: ['aphlaston', 'epotides'] } });
ship('hoplitagogos', 'grece', { n: 'Trière des hoplites', cost: 88, len: 37, beam: 5.4, hull: 300, oar: 8.5, turn: 42, draft: 1, mass: 7, crew: 24, troops: { hoplite: 28 }, ram: 0.5, grapple: 1, cover: 0.15, exposed: 0.15,
  pro: 'Vingt-huit hoplites : l’abordage le plus lourd de l’époque.', con: 'Lente, éperon faible, aucun tireur.',
  look: { hull: 'trireme', prow: 'belier', eyes: 1, oars: 12, masts: 1, deck: ['aphlaston', 'boucliers'] } });
ship('tetrere', 'grece', { n: 'Tétrère', cost: 125, len: 40, beam: 6.5, hull: 480, oar: 9.5, turn: 38, draft: 2, mass: 9, crew: 36, troops: { hoplite: 14, archer: 8 }, ram: 1.2, cover: 0.2, exposed: 0.12,
  pro: 'Robuste, bien armée, bon éperon.', con: 'Lourde : tire trop d’eau pour les hauts-fonds.',
  look: { hull: 'trireme', prow: 'belier', eyes: 1, oars: 15, masts: 1, deck: ['aphlaston', 'boucliers'] } });
ship('rhodienne', 'grece', { n: 'Trière rhodienne à feu', cost: 98, len: 36, beam: 5, hull: 280, oar: 11.5, turn: 58, draft: 1, mass: 6, crew: 28, troops: { hoplite: 6, archer: 4 }, ram: 1, rake: 1, weapons: ['potfeu'], exposed: 0.15,
  pro: 'Ses pots de feu suspendus à la proue embrasent les navires qu’elle approche.', con: 'Doit coller l’ennemi, et le feu peut la gagner aussi.',
  look: { hull: 'trireme', prow: 'belier', eyes: 1, oars: 15, masts: 1, deck: ['aphlaston', 'perches'] } });
ship('pentere', 'grece', { n: 'Pentère à catapultes', cost: 185, len: 45, beam: 7, hull: 620, oar: 8, turn: 30, draft: 2, mass: 12, crew: 40, troops: { hoplite: 16, archer: 8 }, ram: 1.1, weapons: ['catapulte'], cover: 0.25, exposed: 0.12,
  pro: 'Sa catapulte frappe les coques de très loin.', con: 'Lente et chère.',
  look: { hull: 'trireme', prow: 'belier', eyes: 1, oars: 18, masts: 1, deck: ['aphlaston', 'catapulte', 'boucliers'] } });
ship('heptere', 'grece', { n: 'Heptère de Démétrios', cost: 300, len: 55, beam: 9, hull: 1000, oar: 6.5, turn: 18, draft: 2, mass: 18, crew: 50, troops: { hoplite: 28, archer: 14 }, ram: 1.3, weapons: ['catapulte', 'catapulte'], cover: 0.35, flags: ['tower'], exposed: 0.1,
  pro: 'Forteresse flottante à tours et catapultes.', con: 'Très lente ; ses flancs sont une proie pour les éperons.',
  look: { hull: 'trireme', prow: 'belier', eyes: 1, oars: 22, masts: 2, deck: ['aphlaston', 'tours', 'catapulte', 'boucliers'] } });
ship('tessarakontere', 'hellenistique', { n: 'Tessarakontère', cost: 600, len: 120, beam: 18, hull: 2600, oar: 3.5, turn: 8, draft: 2, mass: 40, crew: 90, troops: { hoplite: 60, archer: 30 }, ram: 1, weapons: ['catapulte', 'catapulte', 'catapulte', 'catapulte'], cover: 0.4, flags: ['unique', 'flag', 'tower'], exposed: 0.08,
  pro: 'Le plus grand navire de l’Antiquité : 90 soldats, quatre catapultes.', con: 'Presque immobile, s’échoue partout et coûte une fortune.',
  look: { hull: 'catamaran', prow: 'belier', eyes: 1, gold: 1, oars: 30, masts: 2, deck: ['aphlaston', 'tours', 'catapulte', 'boucliers'] } });
// Ennemis de l'ère II
ship('triere_phenicienne', 'perse', { n: 'Trière phénicienne', cost: 84, len: 37, beam: 5.6, hull: 320, oar: 10.5, turn: 44, draft: 1, mass: 7, crew: 30, troops: { perse: 14, archer: 6 }, ram: 1.0, grapple: 1, cover: 0.25, exposed: 0.15,
  pro: 'Ponts hauts et trente soldats perses.', con: 'Plus lourde et moins agile que les trières grecques.', look: { hull: 'trireme', prow: 'belier', oars: 15, masts: 1, deck: ['boucliers', 'aphlaston'] } });
ship('pentecontere_perse', 'perse', { n: 'Pentécontère ionienne', cost: 40, len: 28, beam: 4, hull: 180, oar: 11, turn: 58, draft: 1, mass: 4, crew: 24, troops: { perse: 4, archer: 2 }, ram: 0.8, exposed: 0.35,
  pro: 'Rapide et maniable.', con: 'Coque légère, peu de soldats à bord.', look: { hull: 'trireme', prow: 'belier', oars: 12, masts: 1, deck: [] } });
ship('navire_amiral_perse', 'perse', { n: 'Navire amiral perse', cost: 170, len: 40, beam: 6.5, hull: 560, oar: 9, turn: 34, draft: 2, mass: 10, crew: 36, troops: { perse: 22, archer: 10 }, ram: 1, grapple: 1, cover: 0.3, flags: ['flag'], exposed: 0.12,
  pro: 'Le navire d’un satrape : nombreux archers et gardes d’élite.', con: 'Lourd et lent ; s’il tombe, toute la flotte perd courage.', look: { hull: 'trireme', prow: 'belier', gold: 1, oars: 16, masts: 1, deck: ['boucliers', 'aphlaston', 'dais'] } });

// ===== ÈRE III : l'Asie =====
ship('youting', 'chine', { n: 'Youting (bateau éclaireur)', cost: 22, len: 10, beam: 2.6, hull: 60, oar: 13, turn: 95, draft: 0, mass: 1, crew: 5, troops: { arbaletrier: 2 }, exposed: 0.6,
  pro: 'Le plus rapide des bateaux chinois.', con: 'Aucune protection : une volée suffit.',
  look: { hull: 'jonque', prow: 'none', oars: 4, masts: 0, deck: [] } });
ship('zouge', 'chine', { n: 'Zouge (bateau d’assaut)', cost: 40, len: 15, beam: 3.2, hull: 100, oar: 12, turn: 80, draft: 0, mass: 2, crew: 8, troops: { hallebardier: 8 }, grapple: 1, exposed: 0.5,
  pro: 'Huit hallebardiers d’élite lancés à l’abordage.', con: 'Fragile et sans tireurs.',
  look: { hull: 'jonque', prow: 'none', oars: 7, masts: 0, deck: ['boucliers'] } });
ship('mengchong', 'chine', { n: 'Mengchong (bélier cuirassé)', cost: 86, len: 24, beam: 4.6, hull: 320, armor: 0.55, oar: 10, turn: 52, draft: 1, mass: 6, crew: 16, troops: { arbaletrier: 4 }, ram: 1.3, cover: 0.75, flags: ['fireproof'], exposed: 0.05,
  pro: 'Couvert de peaux de bœuf crues : insensible au feu, presque aux flèches. Il éperonne.', con: 'Équipage réduit : il perd tout abordage.',
  look: { hull: 'jonque', prow: 'belier', oars: 10, masts: 0, deck: ['peau'] } });
ship('doujian', 'chine', { n: 'Doujian (navire à créneaux)', cost: 96, len: 28, beam: 6, hull: 300, oar: 8, sail: 7.5, rig: 'jonque', turn: 42, draft: 1, mass: 7, crew: 18, troops: { arbaletrier: 10, hallebardier: 6 }, cover: 0.5, exposed: 0.12,
  pro: 'Dix arbalétriers abrités derrière des créneaux.', con: 'Lent, et il vire lourdement.',
  look: { hull: 'jonque', prow: 'none', oars: 10, masts: 1, deck: ['creneaux'] } });
ship('haigu', 'chine', { n: 'Haigu (faucon de mer)', cost: 72, len: 22, beam: 5, hull: 220, oar: 9, sail: 9.5, rig: 'jonque', turn: 55, draft: 1, mass: 5, crew: 14, troops: { arbaletrier: 6, hallebardier: 4 }, cover: 0.3, flags: ['stable'], exposed: 0.2,
  pro: 'Ses flotteurs le rendent insensible aux vagues et à la tempête.', con: 'Armement moyen : par mer calme, il n’a aucun avantage.',
  look: { hull: 'jonque', prow: 'none', oars: 8, masts: 1, deck: ['flotteurs'] } });
ship('chuanche', 'chine', { n: 'Chuanche (navire à roues)', cost: 140, len: 30, beam: 6, hull: 360, oar: 10.5, turn: 48, draft: 1, mass: 7, crew: 24, troops: { arbalete_rep: 6, hallebardier: 8 }, weapons: ['tonnerre'], cover: 0.3, flags: ['paddle'], exposed: 0.05,
  pro: 'Roues à aubes : rapide sans vent et sans fatigue. Bombes « coup de tonnerre » aveuglantes.', con: 'Les roues cassent : sous la moitié de sa coque, il n’avance plus qu’à moitié.',
  look: { hull: 'jonque', prow: 'none', oars: 0, wheels: 3, masts: 0, deck: ['cabine', 'creneaux'] } });
ship('caochuan', 'chine', { n: 'Caochuan (bateau de paille)', cost: 30, len: 18, beam: 4, hull: 160, oar: 8, turn: 55, draft: 1, mass: 3, crew: 6, troops: {}, flags: ['straw'], exposed: 0.02,
  pro: 'Couvert de paille et de mannequins : il attire les flèches ennemies, que la flotte récupère et retire aussitôt.', con: 'Aucune arme, et il flambe comme une torche.',
  look: { hull: 'jonque', prow: 'none', oars: 6, masts: 0, deck: ['paille'] } });
ship('huochuan', 'chine', { n: 'Huochuan (brûlot)', cost: 34, len: 16, beam: 3.6, hull: 80, oar: 10, turn: 60, draft: 0, mass: 2, crew: 6, troops: {}, flags: ['fireship'], exposed: 0.5,
  pro: 'Chargé de roseaux, d’huile et de soufre : il embrase tout ce qu’il touche.', con: 'Sacrifié ; inutile contre le vent, et facile à couler avant l’impact.',
  look: { hull: 'jonque', prow: 'none', oars: 6, masts: 1, sailW: 0.7, deck: ['fagots'] } });
ship('wuya', 'chine', { n: 'Wuya (navire aux cinq dents)', cost: 280, len: 45, beam: 10, hull: 900, oar: 5.5, turn: 16, draft: 2, mass: 15, crew: 40, troops: { arbaletrier: 12, hallebardier: 16 }, weapons: ['paigan', 'paigan', 'paigan', 'paigan'], cover: 0.4, exposed: 0.08,
  pro: 'Ses grands bras de bois écrasent les navires qui l’approchent.', con: 'Inutile à distance, et très lent.',
  look: { hull: 'jonque', prow: 'none', oars: 14, masts: 1, deck: ['tours', 'paigan'] } });
ship('louchuan', 'chine', { n: 'Louchuan (navire-tour)', cost: 320, len: 50, beam: 12, hull: 1150, oar: 4.5, sail: 5.5, rig: 'jonque', turn: 12, draft: 2, mass: 20, crew: 50, troops: { arbaletrier: 24, hallebardier: 20 }, weapons: ['trebuchet'], cover: 0.5, flags: ['topheavy', 'tower', 'flag'], exposed: 0.08,
  pro: 'Château flottant à trois étages : 24 arbalétriers et un trébuchet à pots de feu.', con: 'Très lent ; le vent fort le déséquilibre, la tempête le brise.',
  look: { hull: 'jonque', prow: 'none', gold: 1, oars: 16, masts: 2, deck: ['tours'] } });
// Ennemis de l'ère III : le royaume de Wu utilise les navires chinois (palette « wu »), le Japon les siens.
ship('kobaya', 'japon', { n: 'Kobaya', cost: 26, len: 12, beam: 2.8, hull: 75, oar: 12, turn: 85, draft: 0, mass: 1, crew: 6, troops: { samourai: 2, bushi: 2 }, grapple: 1, exposed: 0.6,
  pro: 'Petit bateau rapide qui se jette à l’abordage.', con: 'Fragile : les flèches et le feu le déciment.', look: { hull: 'japon', prow: 'none', oars: 5, masts: 0, deck: ['maku'] } });
ship('tatebune', 'japon', { n: 'Tatebune (bateau à pavois)', cost: 54, len: 18, beam: 4, hull: 180, oar: 9, turn: 55, draft: 1, mass: 3, crew: 12, troops: { samourai: 6, bushi: 2 }, cover: 0.45, exposed: 0.15,
  pro: 'Archers samouraïs abrités derrière des pavois de bois.', con: 'Lent, et il brûle facilement.', look: { hull: 'japon', prow: 'none', oars: 8, masts: 1, deck: ['pavois'] } });
ship('sekibune', 'japon', { n: 'Sekibune', cost: 70, len: 22, beam: 4.6, hull: 220, oar: 10, sail: 8, turn: 55, draft: 1, mass: 4, crew: 16, troops: { samourai: 6, bushi: 6 }, grapple: 1, cover: 0.3, exposed: 0.2,
  pro: 'Rapide et bien armé.', con: 'Coque légère.', look: { hull: 'japon', prow: 'none', oars: 10, masts: 1, deck: ['pavois', 'maku'] } });
ship('obune', 'japon', { n: 'Ōbune (grand navire)', cost: 150, len: 32, beam: 7, hull: 480, oar: 7, sail: 7, turn: 32, draft: 2, mass: 9, crew: 30, troops: { samourai: 14, bushi: 14 }, grapple: 1, cover: 0.4, flags: ['flag'], exposed: 0.12,
  pro: 'Grand navire des seigneurs, plein de samouraïs.', con: 'Lourd et haut : il souffre dans la tempête.', look: { hull: 'japon', prow: 'none', oars: 14, masts: 1, deck: ['yagura', 'pavois', 'maku'] } });
ship('kudarabune', 'japon', { n: 'Navire de Baekje', cost: 60, len: 22, beam: 5, hull: 230, oar: 8.5, sail: 8, rig: 'jonque', turn: 45, draft: 1, mass: 5, crew: 16, troops: { archer: 6, guerrier: 6 }, grapple: 1, cover: 0.25,
  pro: 'Navire coréen robuste, avec des archers.', con: 'Moyen en tout, sans vrai point fort.', look: { hull: 'jonque', prow: 'none', oars: 9, masts: 1, deck: ['boucliers'] } });
ship('yakiuchi', 'japon', { n: 'Bateau incendiaire', cost: 32, len: 12, beam: 3, hull: 70, oar: 11.5, turn: 70, draft: 0, mass: 1, crew: 5, troops: { bushi: 3 }, flags: ['fireship'], exposed: 0.6,
  pro: 'Raid de nuit : met le feu puis s’enfuit.', con: 'Coque fragile, presque pas de combattants.', look: { hull: 'japon', prow: 'none', oars: 5, masts: 0, deck: ['fagots'] } });

// ===== ÈRE IV : les Vikings =====
ship('faering', 'viking', { n: 'Færing', cost: 12, len: 7, beam: 1.8, hull: 40, oar: 11, turn: 100, draft: 0, mass: 1, crew: 4, troops: { viking: 2 }, grapple: 1, exposed: 0.7,
  pro: 'Presque rien à payer : on en lance des nuées.', con: 'Coule d’un rien, deux guerriers seulement.',
  look: { hull: 'clinker', prow: 'spirale', oars: 2, masts: 0, deck: [] } });
ship('karvi', 'viking', { n: 'Karvi', cost: 28, len: 16, beam: 3.6, hull: 115, oar: 10, sail: 10, turn: 70, draft: 0, mass: 2, crew: 10, troops: { viking: 6, archer: 2 }, grapple: 1, cover: 0.2, exposed: 0.5,
  pro: 'Polyvalent et passe les hauts-fonds.', con: 'Petit équipage.',
  look: { hull: 'clinker', prow: 'spirale', oars: 7, masts: 1, deck: ['boucliers'] } });
ship('snekkja', 'viking', { n: 'Snekkja', cost: 48, len: 22, beam: 3.8, hull: 165, oar: 11, sail: 12, turn: 64, draft: 0, mass: 3, crew: 14, troops: { viking: 10, archer: 3 }, grapple: 1, cover: 0.3, exposed: 0.45,
  pro: 'Rapide et nerveuse, bonne à l’abordage.', con: 'Coque fine : souffre des chocs et des pierres.',
  look: { hull: 'clinker', prow: 'dragon', oars: 10, masts: 1, deck: ['boucliers'] } });
ship('knorr', 'viking', { n: 'Knörr', cost: 38, len: 18, beam: 5, hull: 220, sail: 10, oar: 0, turn: 40, draft: 1, mass: 4, crew: 8, troops: { viking: 14 }, grapple: 1, cover: 0.15, exposed: 0.4,
  pro: 'Navire de charge ventru : quatorze guerriers pour pas cher.', con: 'Voile seule : sans bon vent, il n’avance pas.',
  look: { hull: 'clinker', prow: 'none', oars: 0, masts: 1, sailW: 1.1, deck: ['cargaison'] } });
ship('berserkir', 'viking', { n: 'Navire des berserkers', cost: 58, len: 20, beam: 3.8, hull: 155, oar: 12, turn: 66, draft: 0, mass: 3, crew: 12, troops: { berserker: 10 }, grapple: 1, exposed: 0.45,
  pro: 'Dix berserkers : un abordage qui balaie tout.', con: 'Aucun tireur, et sans armure : les flèches les fauchent en approche.',
  look: { hull: 'clinker', prow: 'dragon', oars: 9, masts: 1, deck: ['boucliers'] } });
ship('bogmenn', 'viking', { n: 'Navire des archers', cost: 54, len: 22, beam: 3.8, hull: 160, oar: 10, sail: 11, turn: 60, draft: 0, mass: 3, crew: 12, troops: { archer_elite: 8, viking: 2 }, cover: 0.3, exposed: 0.45,
  pro: 'Huit archers d’élite, comme Einar Tambarskjelve.', con: 'Perd tout abordage.',
  look: { hull: 'clinker', prow: 'spirale', oars: 10, masts: 1, deck: ['boucliers'] } });
ship('skeid', 'viking', { n: 'Skeið', cost: 84, len: 30, beam: 4.5, hull: 260, oar: 10, sail: 13, turn: 50, draft: 1, mass: 5, crew: 20, troops: { viking: 18, archer: 5 }, grapple: 1, cover: 0.3, exposed: 0.4,
  pro: 'Grand navire de guerre, vingt-trois combattants.', con: 'Peu de tireurs pour son prix.',
  look: { hull: 'clinker', prow: 'dragon', oars: 14, masts: 1, deck: ['boucliers'] } });
ship('dreki', 'viking', { n: 'Dreki (navire-dragon)', cost: 120, len: 36, beam: 5, hull: 340, oar: 9.5, sail: 13, turn: 40, draft: 1, mass: 7, crew: 26, troops: { huscarl: 10, viking: 14, archer: 6 }, grapple: 1, cover: 0.35, flags: ['terror'], exposed: 0.35,
  pro: 'Sa tête de dragon terrifie l’ennemi au corps à corps.', con: 'Coûteux et lent à virer.',
  look: { hull: 'clinker', prow: 'dragon', gold: 1, oars: 16, masts: 1, deck: ['boucliers'] } });
ship('normand', 'viking', { n: 'Navire normand des arbalétriers', cost: 78, len: 24, beam: 4.4, hull: 200, oar: 9.5, sail: 12, turn: 54, draft: 0, mass: 4, crew: 14, troops: { arbaletrier_n: 8, viking: 6 }, grapple: 1, cover: 0.3, exposed: 0.4,
  pro: 'L’arbalète venue du Sud : carreaux qui percent les cottes de mailles.', con: 'Recharge lente : rapide à déborder.',
  look: { hull: 'clinker', prow: 'tete', oars: 11, masts: 1, deck: ['boucliers'] } });
ship('jarnbardi', 'viking', { n: 'Járnbarði (le Barbu de fer)', cost: 150, len: 34, beam: 5, hull: 430, armor: 0.3, oar: 9, sail: 12, turn: 38, draft: 1, mass: 8, crew: 24, troops: { huscarl: 14, viking: 12, archer: 6 }, grapple: 1, ram: 0.7, cover: 0.35, exposed: 0.3,
  pro: 'Proue cerclée de fer : il défonce les navires ennemis amarrés.', con: 'Lourd et lent.',
  look: { hull: 'clinker', prow: 'fer', oars: 15, masts: 1, deck: ['boucliers'] } });
ship('ormrinn', 'viking', { n: 'Ormrinn Langi (le Long Serpent)', cost: 260, len: 45, beam: 6, hull: 820, oar: 8.5, sail: 12, turn: 30, draft: 1, mass: 11, crew: 34, troops: { huscarl: 36, viking: 18, archer_elite: 10 }, grapple: 1, cover: 0.4, flags: ['unique', 'flag', 'terror'], exposed: 0.3,
  pro: 'Le plus grand navire du Nord, monté par la garde du roi.', con: 'Lent à virer ; s’il tombe, toute la flotte vacille.',
  look: { hull: 'clinker', prow: 'dragon', gold: 1, oars: 20, masts: 1, deck: ['boucliers'] } });
// Ennemis de l'ère IV
ship('navire_alfred', 'saxon', { n: 'Navire du roi Alfred', cost: 110, len: 34, beam: 5.2, hull: 400, oar: 9.5, sail: 11, turn: 40, draft: 1, mass: 7, crew: 30, troops: { fyrd: 20, archer: 6 }, grapple: 1, cover: 0.3,
  pro: '« Plus longs, plus rapides, plus hauts » que ceux des Danois.', con: 'Tirent trop d’eau.', look: { hull: 'clinker', prow: 'tete', oars: 16, masts: 1, deck: ['boucliers'] } });
ship('barque_saxonne', 'saxon', { n: 'Barque saxonne', cost: 28, len: 15, beam: 3.4, hull: 110, oar: 9.5, turn: 65, draft: 0, mass: 2, crew: 8, troops: { fyrd: 5, archer: 2 }, grapple: 1, exposed: 0.5,
  pro: 'Barque côtière, rapide à armer.', con: 'Petite : peu d’hommes, coque faible.', look: { hull: 'clinker', prow: 'none', oars: 6, masts: 1, deck: [] } });
ship('barque_franque', 'francs', { n: 'Barque franque', cost: 30, len: 15, beam: 3.6, hull: 120, oar: 9, turn: 62, draft: 0, mass: 2, crew: 8, troops: { fyrd: 4, archer: 3 }, grapple: 1, exposed: 0.5,
  pro: 'Défend les fleuves et barre les passages.', con: 'Petite et mal armée face aux grands navires.', look: { hull: 'clinker', prow: 'tete', oars: 6, masts: 1, deck: [] } });
ship('dromon', 'byzance', { n: 'Dromon à feu grégeois', cost: 150, len: 40, beam: 6, hull: 480, oar: 10, sail: 9, rig: 'latine', turn: 40, draft: 1, mass: 8, crew: 36, troops: { archer: 10, guerrier: 14 }, ram: 0.6, weapons: ['feugrec'], cover: 0.3, exposed: 0.15,
  pro: 'Siphon de feu grégeois à la proue : le feu qui brûle sur l’eau.', con: 'Doit s’approcher à quarante mètres.', look: { hull: 'dromon', prow: 'belier', oars: 18, masts: 2, deck: ['siphon', 'tours'] } });
ship('chelandion', 'byzance', { n: 'Chelandion', cost: 70, len: 30, beam: 5, hull: 300, oar: 9, sail: 9, rig: 'latine', turn: 46, draft: 1, mass: 6, crew: 26, troops: { archer: 6, guerrier: 10 }, grapple: 1, cover: 0.25, exposed: 0.15,
  pro: 'Galère byzantine.', con: 'Sans feu grégeois.', look: { hull: 'dromon', prow: 'belier', oars: 14, masts: 1, deck: [] } });

// ===== ÈRE V : pirates et corsaires =====
ship('chaloupe', 'corsaire', { n: 'Chaloupe armée', cost: 24, len: 10, beam: 3, hull: 70, oar: 9, sail: 8, rig: 'aurique', turn: 80, draft: 0, mass: 1, crew: 4, troops: { abordeur: 8 }, grapple: 1, exposed: 0.6,
  pro: 'Huit abordeurs pour une poignée de pièces.', con: 'Aucun canon, coule sous la mitraille.',
  look: { hull: 'chaloupe', prow: 'none', oars: 4, masts: 1, deck: [] } });
ship('sloop', 'corsaire', { n: 'Sloop', cost: 72, len: 20, beam: 6, hull: 230, sail: 13, rig: 'aurique', turn: 58, draft: 0, mass: 4, crew: 10, troops: { abordeur: 10, mousquetaire: 4 }, guns: 4, grapple: 1, exposed: 0.35,
  pro: 'Rapide, remonte au vent et passe sur les hauts-fonds.', con: 'Canons légers : ne tient pas un duel contre une frégate.',
  look: { hull: 'sloop', prow: 'none', oars: 0, masts: 1, deck: ['canons'] } });
ship('goelette', 'corsaire', { n: 'Goélette', cost: 96, len: 25, beam: 6.5, hull: 270, sail: 13.5, rig: 'aurique', turn: 52, draft: 1, mass: 5, crew: 12, troops: { abordeur: 12, mousquetaire: 6 }, guns: 6, grapple: 1, exposed: 0.3,
  pro: 'Très rapide sous toutes les allures.', con: 'Coque mince : les boulets la percent.',
  look: { hull: 'sloop', prow: 'tete', oars: 0, masts: 2, deck: ['canons'] } });
ship('brigantin', 'corsaire', { n: 'Brigantin', cost: 128, len: 28, beam: 7.5, hull: 380, sail: 12, oar: 4, rig: 'carre', turn: 46, draft: 1, mass: 6, crew: 16, troops: { abordeur: 16, mousquetaire: 8 }, guns: 8, grapple: 1, exposed: 0.3,
  pro: 'Le navire préféré des corsaires : canons, abordeurs, avirons de secours.', con: 'Ni le plus rapide, ni le plus fort.',
  look: { hull: 'galion', prow: 'tete', oars: 0, masts: 2, deck: ['canons'] } });
ship('chebec', 'corsaire', { n: 'Chébec', cost: 138, len: 32, beam: 7, hull: 330, sail: 12, oar: 7.5, rig: 'latine', turn: 50, draft: 1, mass: 6, crew: 20, troops: { abordeur: 20, mousquetaire: 6 }, guns: 6, weapons: ['chasse'], grapple: 1, exposed: 0.35,
  pro: 'Rames et voiles latines : il avance même sans vent, et aborde.', con: 'Coque légère pour sa taille.',
  look: { hull: 'chebec', prow: 'tete', oars: 12, masts: 3, deck: ['canons'] } });
ship('brulot', 'corsaire', { n: 'Brûlot', cost: 50, len: 22, beam: 6, hull: 160, sail: 11, rig: 'carre', turn: 45, draft: 1, mass: 4, crew: 8, troops: {}, flags: ['fireship'], exposed: 0.4,
  pro: 'Vieux navire bourré de poudre et de goudron : il embrase sa cible.', con: 'Sacrifié ; inutile contre le vent.',
  look: { hull: 'galion', prow: 'none', oars: 0, masts: 1, deck: ['fagots'] } });
ship('galiote', 'corsaire', { n: 'Galiote à bombes', cost: 160, len: 26, beam: 8, hull: 280, sail: 9.5, rig: 'carre', turn: 38, draft: 1, mass: 6, crew: 14, troops: { mousquetaire: 4 }, weapons: ['mortier', 'mortier'], exposed: 0.3,
  pro: 'Deux mortiers : des bombes qui tombent du ciel à près de 500 m.', con: 'Ne peut pas tirer de près et ne sait pas se défendre.',
  look: { hull: 'galion', prow: 'none', oars: 0, masts: 1, deck: ['mortiers'] } });
ship('fregate', 'corsaire', { n: 'Frégate', cost: 255, len: 42, beam: 11, hull: 720, sail: 12, rig: 'carre', turn: 34, draft: 2, mass: 12, crew: 30, troops: { soldat: 20, mousquetaire: 10, abordeur: 10 }, guns: 14, weapons: ['chasse'], grapple: 1, exposed: 0.25,
  pro: 'Rapide pour sa puissance : vingt-huit canons.', con: 'Tire trop d’eau pour les hauts-fonds, et coûte cher.',
  look: { hull: 'galion', prow: 'tete', oars: 0, masts: 3, deck: ['canons'] } });
ship('galion', 'corsaire', { n: 'Galion', cost: 330, len: 46, beam: 13, hull: 1150, sail: 8, rig: 'carre', turn: 14, draft: 2, mass: 18, crew: 40, troops: { soldat: 40, mousquetaire: 16 }, guns: 18, cover: 0.2, exposed: 0.25,
  pro: 'Château flottant aux trente-six canons.', con: 'Très lent et incapable de remonter au vent.',
  look: { hull: 'galion', prow: 'tete', gold: 1, oars: 0, masts: 3, deck: ['canons', 'chateaux'] } });
ship('vaisseau', 'corsaire', { n: 'Vaisseau de 74', cost: 520, len: 55, beam: 15, hull: 1500, sail: 9, rig: 'carre', turn: 11, draft: 2, mass: 26, crew: 60, troops: { soldat: 50, mousquetaire: 16 }, guns: 24, cover: 0.2, flags: ['unique', 'flag'], exposed: 0.22,
  pro: 'Soixante-quatorze canons sur deux ponts : une bordée qui pulvérise tout.', con: 'Lent, énorme, ne passe nulle part.',
  look: { hull: 'galion', prow: 'tete', gold: 1, oars: 0, masts: 3, deck: ['canons', 'canons2', 'chateaux'] } });
// Ennemis de l'ère V
ship('galere_barbaresque', 'barbaresque', { n: 'Galère barbaresque', cost: 120, len: 40, beam: 6, hull: 360, oar: 10, sail: 9, rig: 'latine', turn: 44, draft: 1, mass: 7, crew: 40, troops: { leventi: 30, mousquetaire: 4 }, weapons: ['coursier', 'chasse'], ram: 0.6, grapple: 1, exposed: 0.2,
  pro: 'Trente Levantins prêts à l’abordage, canon de coursier à la proue.', con: 'Pas de bordée : vulnérable de flanc.', look: { hull: 'galley', prow: 'belier', oars: 18, masts: 2, deck: ['coursier'] } });
ship('qar', 'pirate', { n: 'La Revanche de la Reine Anne', cost: 340, len: 40, beam: 11, hull: 820, sail: 11, rig: 'carre', turn: 30, draft: 2, mass: 12, crew: 40, troops: { abordeur: 50, mousquetaire: 16 }, guns: 20, grapple: 1, flags: ['flag', 'terror'], exposed: 0.25,
  pro: 'Le vaisseau de Barbe-Noire : quarante canons et une foule d’abordeurs.', con: 'Équipage indiscipliné : canons lents à recharger.', look: { hull: 'galion', prow: 'tete', oars: 0, masts: 3, deck: ['canons'] } });
ship('vaisseau_ligne', 'anglais', { n: 'Vaisseau de ligne', cost: 480, len: 52, beam: 14, hull: 1650, sail: 9, rig: 'carre', turn: 12, draft: 2, mass: 24, crew: 56, troops: { soldat: 50, mousquetaire: 16 }, guns: 32, cover: 0.2, flags: ['flag'], exposed: 0.22,
  pro: 'Un mur de canons sur deux ponts.', con: 'Très lent et lourd : il tourne avec peine.', look: { hull: 'galion', prow: 'tete', gold: 1, oars: 0, masts: 3, deck: ['canons', 'canons2', 'chateaux'] } });
ship('fluyt', 'hollande', { n: 'Flûte marchande', cost: 70, len: 32, beam: 8, hull: 420, sail: 8.5, rig: 'carre', turn: 30, draft: 2, mass: 8, crew: 14, troops: { mousquetaire: 6 }, guns: 4, exposed: 0.35,
  pro: 'Cale pleine de grain.', con: 'Presque sans défense.', look: { hull: 'galion', prow: 'none', oars: 0, masts: 3, deck: ['cargaison'] } });

// ===== COLOSSES : un seul par armée, la pierre angulaire de la flotte (demande de Grégory, 2026-12-13) =====
// Très grands, très chers, puissants… mais lents et vulnérables quand ils sont seuls : il faut les escorter.
ship('faucon_horus', 'egypte', { n: 'Le Faucon d’Horus', cost: 250, len: 44, beam: 9, hull: 600, oar: 4.5, sail: 6, turn: 16, draft: 1, mass: 14, crew: 50, troops: { archer_elite: 6, archer: 10, lancier: 10, garde: 4 }, grapple: 1, cover: 0.35, flags: ['unique', 'colosse', 'tower'], exposed: 0.2,
  pro: 'Le grand navire royal : 30 soldats, une tour d’archers d’élite et une coque énorme.', con: 'Lent comme le fleuve et vire très mal : les barques à grappins l’assaillent par les flancs.',
  look: { hull: 'galere_eg', prow: 'lion', gold: 1, oars: 18, masts: 1, sailW: 1.3, deck: ['plateforme', 'cabine', 'boucliers'] } });
ship('syracusia', 'grece', { n: 'La Syracusia', cost: 360, len: 55, beam: 14, hull: 2700, oar: 3.5, sail: 5, turn: 10, draft: 2, mass: 26, crew: 60, troops: { hoplite: 38, archer: 20 }, weapons: ['catapulte', 'catapulte'], cover: 0.45, flags: ['unique', 'colosse', 'tower'], exposed: 0.1,
  pro: 'Le géant de Hiéron II (vers 240 av. J.-C.) : tours, catapultes d’Archimède, 58 soldats.', con: 'Sans éperon et très lente : les trières l’éperonnent sur les flancs, et elle ne passe pas les hauts-fonds.',
  look: { hull: 'trireme', prow: 'belier', eyes: 1, gold: 1, oars: 20, masts: 3, deck: ['aphlaston', 'tours', 'catapulte', 'boucliers'] } });
ship('jun_chuan', 'chine', { n: 'Grand navire de Wang Jun', cost: 450, len: 70, beam: 16, hull: 1700, oar: 3.5, sail: 5, rig: 'jonque', turn: 9, draft: 2, mass: 30, crew: 70, troops: { arbaletrier: 24, hallebardier: 24 }, weapons: ['trebuchet', 'trebuchet'], cover: 0.5, flags: ['unique', 'colosse', 'tower', 'topheavy'], exposed: 0.08,
  pro: 'Les navires-villes de Wang Jun (280) : remparts, tours, 48 soldats ; ils ont brisé les chaînes de Wu.', con: 'Pataud : le vent fort le fait rouler, et s’il prend feu il brûle comme une ville.',
  look: { hull: 'jonque', prow: 'none', gold: 1, oars: 20, masts: 3, deck: ['tours'] } });
for (const k of ['ormrinn', 'vaisseau', 'navire_amiral_perse', 'tessarakontere', 'obune', 'qar', 'vaisseau_ligne', 'nef_peleset', 'dromon', 'navire_alfred'])
  if (S[k] && !S[k].flags.includes('colosse')) S[k].flags.push('colosse');

// ===== ROYAUMES COMBATTANTS (campagne de Qin, 238 – 221 av. J.-C.) =====
// Types tirés du traité de guerre navale attribué à Wu Zixu (cité dans le Yue jue shu et le Taiping yulan) :
// « le grand yi est le char lourd, le petit yi le char léger, le tumao le char d'assaut, le navire-tour la machine
// de siège, le qiaochuan la cavalerie légère ». Pas de voile (elle n'apparaît en Chine que plus tard) : tout est à la rame.
ship('qiaochuan', 'qin', { n: 'Qiaochuan (bateau rapide)', cost: 22, len: 11, beam: 2.4, hull: 60, oar: 13, turn: 95, draft: 0, mass: 1, crew: 6, troops: { arbaletrier: 2 }, exposed: 0.6,
  pro: 'La « cavalerie légère » de l’eau : le plus rapide de la flotte.', con: 'Aucune protection : une volée d’arbalètes suffit.',
  look: { hull: 'jonque', prow: 'none', oars: 5, masts: 0, deck: [] } });
ship('xiaoyi', 'qin', { n: 'Xiaoyi (petite aile)', cost: 42, len: 18, beam: 3, hull: 120, oar: 11.5, turn: 72, draft: 0, mass: 2, crew: 14, troops: { ji: 4, arbaletrier: 3 }, grapple: 1, exposed: 0.45,
  pro: 'Le « char léger » : rapide, avec des arbalétriers et des ji.', con: 'Coque mince : les gros navires l’écrasent.',
  look: { hull: 'jonque', prow: 'none', oars: 8, masts: 0, deck: ['boucliers'] } });
ship('fang', 'qin', { n: 'Fang (radeau double)', cost: 40, len: 14, beam: 6, hull: 170, oar: 6, turn: 40, draft: 0, mass: 4, crew: 10, troops: { ji: 10, arbaletrier: 2 }, grapple: 1, flags: ['stable'], exposed: 0.3,
  pro: 'Deux coques liées : « un fang porte cinquante hommes et trois mois de vivres » (Zhan guo ce). Beaucoup de soldats, très stable.', con: 'Lent et lourd à manœuvrer.',
  look: { hull: 'catamaran', prow: 'none', oars: 8, masts: 0, deck: ['boucliers'] } });
ship('zhongyi', 'qin', { n: 'Zhongyi (aile moyenne)', cost: 62, len: 21, beam: 3.4, hull: 180, oar: 10.5, turn: 62, draft: 1, mass: 3, crew: 20, troops: { ji: 6, arbaletrier: 4, gou: 2 }, grapple: 1, cover: 0.2, exposed: 0.35,
  pro: 'Équilibré : arbalètes, ji et crochets pour l’abordage.', con: 'Sans point fort marqué.',
  look: { hull: 'jonque', prow: 'none', oars: 10, masts: 0, deck: ['boucliers'] } });
ship('tumao', 'qin', { n: 'Tumao (navire d’assaut)', cost: 84, len: 20, beam: 4.2, hull: 300, armor: 0.45, oar: 10, turn: 52, draft: 1, mass: 6, crew: 16, troops: { ji: 4, arbaletrier: 2 }, ram: 1.2, cover: 0.7, exposed: 0.06,
  pro: 'Le « char d’assaut » : coque renforcée qui défonce les flancs ennemis.', con: 'Peu de combattants : il perd les abordages.',
  look: { hull: 'jonque', prow: 'belier', oars: 10, masts: 0, deck: ['peau'] } });
ship('dayi', 'qin', { n: 'Dayi (grande aile)', cost: 92, len: 23, beam: 3.6, hull: 240, oar: 10, turn: 52, draft: 1, mass: 5, crew: 57, troops: { ji: 14, arbaletrier: 8, gou: 4 }, grapple: 1, cover: 0.2, exposed: 0.3,
  pro: 'Le « char lourd » décrit par Wu Zixu : 91 hommes, dont 26 soldats et 4 porteurs de longs crochets.', con: 'Pont découvert : les arbalètes y font des ravages.',
  look: { hull: 'jonque', prow: 'none', oars: 14, masts: 0, deck: ['boucliers'] } });
ship('gechuan', 'qin', { n: 'Gechuan (navire aux ge)', cost: 56, len: 18, beam: 3.4, hull: 150, oar: 11, turn: 66, draft: 0, mass: 3, crew: 14, troops: { ji: 10, gou: 2 }, grapple: 1, exposed: 0.4,
  pro: 'Hérissé de hallebardes ge : fait pour l’abordage.', con: 'Aucun tireur à bord.',
  look: { hull: 'jonque', prow: 'none', oars: 9, masts: 0, deck: ['boucliers'] } });
ship('huochuan_zg', 'qin', { n: 'Brûlot de roseaux', cost: 32, len: 14, beam: 3.2, hull: 70, oar: 10.5, turn: 62, draft: 0, mass: 2, crew: 5, troops: {}, flags: ['fireship'], exposed: 0.5,
  pro: '« Le feu se lance d’en haut du vent » (Sun Zi, XII) : il embrase ce qu’il touche.', con: 'Sacrifié ; inutile contre le vent.',
  look: { hull: 'jonque', prow: 'none', oars: 6, masts: 0, deck: ['fagots'] } });
ship('louchuan_zg', 'qin', { n: 'Navire-tour (louchuan)', cost: 210, len: 34, beam: 8, hull: 720, oar: 5.5, turn: 18, draft: 2, mass: 13, crew: 40, troops: { arbaletrier: 16, ji: 14, gou: 2 }, cover: 0.5, flags: ['tower', 'topheavy'], exposed: 0.08,
  pro: 'La « machine de siège » flottante : 16 arbalétriers tirent d’en haut.', con: 'Lent ; le vent fort le fait rouler.',
  look: { hull: 'jonque', prow: 'none', oars: 14, masts: 0, deck: ['tours'] } });
ship('ba_shu', 'qin', { n: 'Grand fang de Ba-Shu', cost: 380, len: 44, beam: 14, hull: 1500, oar: 4.2, turn: 11, draft: 2, mass: 24, crew: 60, troops: { arbaletrier: 22, ruishi: 14, ji: 10 }, grapple: 1, cover: 0.45, flags: ['unique', 'colosse', 'tower', 'stable'], exposed: 0.08,
  pro: 'Les grands bateaux de Ba et de Shu qui portaient l’armée de Qin vers Chu (Huayang guo zhi) : 46 soldats d’élite.', con: 'Très lent : il faut l’escorter, sinon les brûlots le rattrapent.',
  look: { hull: 'catamaran', prow: 'none', gold: 1, oars: 20, masts: 0, deck: ['tours', 'boucliers'] } });
ship('yuhuang', 'chu', { n: 'Yuhuang (le navire royal)', cost: 360, len: 42, beam: 9, hull: 1300, oar: 5, turn: 14, draft: 2, mass: 20, crew: 60, troops: { archer: 16, arbaletrier: 10, ji: 18 }, weapons: [], grapple: 1, cover: 0.45, flags: ['unique', 'colosse', 'tower', 'flag'], exposed: 0.1,
  pro: 'Le navire royal de Wu, pris par Chu en 525 av. J.-C. (Zuo zhuan) : le joyau de la flotte du Sud.', con: 'Énorme et lent : les brûlots et les tumao le harcèlent.',
  look: { hull: 'jonque', prow: 'none', gold: 1, oars: 20, masts: 0, deck: ['tours', 'boucliers'] } });
ship('nu_chuan', 'hann', { n: 'Bateau des arbalétriers de Han', cost: 70, len: 19, beam: 4, hull: 160, oar: 9.5, turn: 58, draft: 1, mass: 3, crew: 14, troops: { nu_han: 8, ji: 2 }, cover: 0.45, exposed: 0.15,
  pro: '« Les arcs puissants et les arbalètes solides du monde viennent tous de Han » (Zhan guo ce) : tir à 155 m.', con: 'Presque personne pour repousser un abordage.',
  look: { hull: 'jonque', prow: 'none', oars: 9, masts: 0, deck: ['creneaux'] } });
ship('haichuan_qi', 'qi', { n: 'Navire de haute mer de Qi', cost: 110, len: 26, beam: 6, hull: 380, oar: 8.5, turn: 40, draft: 2, mass: 7, crew: 30, troops: { jiji: 10, arbaletrier: 8 }, grapple: 1, cover: 0.3, exposed: 0.15,
  pro: 'Le royaume de la mer et du sel : coque haute, faite pour les vagues du golfe de Bohai.', con: 'Trop profond pour les hauts-fonds des fleuves.',
  look: { hull: 'jonque', prow: 'none', oars: 12, masts: 0, deck: ['creneaux', 'boucliers'] } });
export const SHIPS = S;
export const isColossus = t => !!S[t] && S[t].flags.includes('colosse');

// ---------------------------------------------------------------------------------------------------------------
// ÈRES et listes de navires (rosters). Pour le joueur, les navires se débloquent au fil des batailles de l'ère.
// ---------------------------------------------------------------------------------------------------------------
export const ROSTERS = {
  egypte: ['esquif', 'barque_lanciers', 'frondeurs', 'galere_guerre', 'nef_archers', 'chaland', 'grappins', 'medjay', 'pount', 'barque_royale', 'faucon_horus'],
  hyksos: ['barque_hyksos', 'galere_cananeenne', 'chaland_hyksos'],
  nubie: ['pirogue_nubienne', 'grande_pirogue'],
  peuples_mer: ['nef_sherden', 'nef_oiseau', 'nef_peleset'],
  grece: ['triere', 'pentecontere', 'hemiolia', 'hoplitagogos', 'triere_lourde', 'rhodienne', 'tetrere', 'pentere', 'heptere', 'tessarakontere', 'syracusia'],
  sparte: ['triere', 'pentecontere', 'hoplitagogos', 'triere_lourde', 'tetrere'],
  syracuse: ['triere_lourde', 'triere', 'pentecontere', 'hoplitagogos'],
  perse: ['pentecontere_perse', 'triere_phenicienne', 'navire_amiral_perse'],
  hellenistique: ['triere', 'tetrere', 'pentere', 'heptere', 'rhodienne', 'tessarakontere'],
  chine: ['youting', 'zouge', 'mengchong', 'doujian', 'haigu', 'huochuan', 'caochuan', 'chuanche', 'wuya', 'louchuan', 'jun_chuan'],
  wu: ['youting', 'zouge', 'mengchong', 'doujian', 'haigu', 'huochuan', 'caochuan', 'chuanche', 'louchuan'],
  japon: ['kobaya', 'tatebune', 'sekibune', 'kudarabune', 'yakiuchi', 'obune'],
  viking: ['faering', 'karvi', 'snekkja', 'knorr', 'berserkir', 'bogmenn', 'skeid', 'dreki', 'jarnbardi', 'ormrinn', 'normand'],
  danois: ['faering', 'karvi', 'snekkja', 'knorr', 'berserkir', 'bogmenn', 'skeid', 'dreki'],
  saxon: ['barque_saxonne', 'navire_alfred'],
  francs: ['barque_franque'],
  byzance: ['chelandion', 'dromon'],
  corsaire: ['chaloupe', 'sloop', 'goelette', 'brigantin', 'chebec', 'brulot', 'galiote', 'fregate', 'galion', 'vaisseau'],
  pirate: ['chaloupe', 'sloop', 'goelette', 'brigantin', 'brulot', 'fregate', 'qar'],
  espagne: ['brigantin', 'fregate', 'galion'],
  anglais: ['sloop', 'fregate', 'vaisseau_ligne'],
  hollande: ['fluyt', 'fregate', 'brigantin'],
  barbaresque: ['chebec', 'galere_barbaresque', 'chaloupe'],
  // Campagnes par époque (navcamp.js)
  rebelles: ['esquif', 'barque_lanciers', 'frondeurs', 'galere_guerre', 'nef_archers'],
  egine: ['triere', 'pentecontere', 'triere_lourde'],
  corinthe: ['triere', 'pentecontere', 'triere_lourde', 'hoplitagogos'],
  jelling: ['faering', 'karvi', 'snekkja', 'knorr', 'berserkir', 'bogmenn', 'skeid', 'dreki', 'jarnbardi', 'ormrinn'],
  portugal: ['brigantin', 'fregate', 'galion', 'vaisseau_ligne'],
  qin: ['qiaochuan', 'xiaoyi', 'fang', 'zhongyi', 'tumao', 'dayi', 'gechuan', 'huochuan_zg', 'louchuan_zg', 'ba_shu'],
  hann: ['qiaochuan', 'xiaoyi', 'nu_chuan', 'zhongyi', 'fang'],
  zhao: ['qiaochuan', 'xiaoyi', 'zhongyi', 'fang', 'tumao', 'dayi'],
  wei: ['qiaochuan', 'xiaoyi', 'zhongyi', 'fang', 'dayi', 'tumao', 'louchuan_zg'],
  yan: ['qiaochuan', 'xiaoyi', 'zhongyi', 'fang', 'gechuan'],
  chu: ['qiaochuan', 'xiaoyi', 'zhongyi', 'dayi', 'tumao', 'gechuan', 'huochuan_zg', 'louchuan_zg', 'yuhuang'],
  qi: ['qiaochuan', 'xiaoyi', 'zhongyi', 'dayi', 'haichuan_qi', 'louchuan_zg', 'huochuan_zg'],
};
// Troupes propres à chaque royaume : leurs navires embarquent leurs soldats d'élite à la place des fantassins au ji.
export const CREW_SUB = { wei: { ji: 'wuzu' }, qi: { ji: 'jiji' }, hann: { arbaletrier: 'nu_han' } };

export const ERAS = [
  { id: 'nil', n: 'Le Nil des pharaons', short: 'Égypte', years: '1555 – 1175 av. J.-C.', civ: 'egypte', money: 'deben', icon: '𓋹', sea: 'nil',
    foes: ['hyksos', 'nubie', 'peuples_mer'], desc: 'Péniches dorées, archers et grappins : la guerre sur le fleuve des dieux.' },
  { id: 'grece', n: 'La Grèce antique', short: 'Grèce', years: '494 – 306 av. J.-C.', civ: 'grece', money: 'talents', icon: 'Ω', sea: 'egee',
    foes: ['perse', 'sparte', 'syracuse', 'hellenistique'], desc: 'Trières à éperon de bronze, puis navires géants des rois hellénistiques.' },
  { id: 'asie', n: 'L’Asie antique', short: 'Asie', years: '208 – 1281', civ: 'chine', money: 'taels', icon: '龍', sea: 'asie',
    foes: ['wu', 'japon'], desc: 'Navires-tours chinois, stratagèmes de la Falaise rouge et samouraïs du Japon.' },
  { id: 'viking', n: 'L’âge des Vikings', short: 'Vikings', years: '793 – 1062', civ: 'viking', money: 'marcs', icon: 'ᚱ', sea: 'nord',
    foes: ['danois', 'saxon', 'francs', 'byzance'], desc: 'Des nuées de navires-dragons, des flottes amarrées et des abordages sans fin.' },
  { id: 'pirates', n: 'Pirates et corsaires', short: 'Pirates', years: '1669 – 1718', civ: 'corsaire', money: 'livres', icon: '☠', sea: 'caraibes',
    foes: ['pirate', 'barbaresque', 'hollande', 'espagne', 'anglais'], desc: 'Bordées de canons, brûlots et abordages : la course sous le pavillon du Roi.' },
];

// ---------------------------------------------------------------------------------------------------------------
// DOCTRINES de l'IA, par civilisation. Chaque doctrine : nom, texte affiché, conditions, composition préférée,
// formation de départ et plan de bataille (lu par navsim.js). Les textes citent les sources historiques.
// ---------------------------------------------------------------------------------------------------------------
// Formations : 'ligne' (de front), 'colonne', 'croissant', 'cercle' (kyklos), 'coin', 'double' (deux lignes),
//   'ailes' (centre + deux ailes), 'amarre' (navires amarrés côte à côte), 'ecran' (légers devant, lourds derrière),
//   'embuscade' (une partie cachée derrière une île), 'essaim' (nuée dispersée), 'file' (ligne de file, flanc à l'ennemi).
// Plans : listes de phases interprétées par navsim.js (voir PLAN_STEPS là-bas).
export const DOCTRINES = {
  // ---- Égypte et ennemis du Nil (peu documenté : reconstitutions plausibles) ----
  delta:      { civ: ['egypte'], n: 'Le piège du Delta', src: 'Médinet Habou, Ramsès III',
    desc: 'Archers à distance, puis grappins pour faire chavirer l’ennemi pris dans l’embouchure.', form: 'croissant', plan: 'volee_puis_grappins', prefer: ['nef_archers', 'grappins', 'galere_guerre'] },
  volee:      { civ: ['egypte', 'nubie'], n: 'Pluie de flèches', src: 'Le « pays de l’arc »',
    desc: 'Rester à portée de tir et cribler l’ennemi sans jamais l’aborder.', form: 'ligne', plan: 'distance', prefer: ['nef_archers', 'medjay', 'pirogue_nubienne', 'grande_pirogue'] },
  courant:    { civ: ['egypte', 'hyksos'], n: 'Avec le courant', src: 'Kamosé, stèle de Karnak',
    desc: 'Descendre le fleuve en masse, portés par le courant, et aborder de front.', form: 'coin', plan: 'charge', prefer: ['barque_lanciers', 'galere_guerre', 'galere_cananeenne', 'chaland_hyksos'] },
  roseaux:    { civ: ['nubie', 'egypte', 'hyksos'], n: 'Embuscade des roseaux', src: 'Guerres de Nubie',
    desc: 'Se cacher dans les roseaux et les hauts-fonds, puis surgir sur les flancs.', form: 'embuscade', plan: 'embuscade', prefer: ['pirogue_nubienne', 'grande_pirogue', 'esquif', 'barque_hyksos'] },
  abordage_massif: { civ: ['peuples_mer', 'hyksos'], n: 'L’assaut des guerriers', src: 'Peuples de la mer',
    desc: 'Foncer droit sur l’ennemi, grappins lancés, et le prendre corps à corps.', form: 'ligne', plan: 'abordage', prefer: ['nef_oiseau', 'nef_sherden', 'nef_peleset', 'chaland_hyksos'] },
  // ---- Grèce ----
  diekplous:  { civ: ['grece', 'sparte', 'syracuse', 'hellenistique'], n: 'Diekplous', src: 'Hérodote VI, 12 (Ladé) ; Thucydide',
    desc: 'En colonne, percer la ligne ennemie par un trou, puis virer pour éperonner les poupes.', form: 'colonne', plan: 'percee', prefer: ['triere', 'triere'] },
  periplous:  { civ: ['grece', 'sparte', 'hellenistique', 'perse'], n: 'Periplous', src: 'Thucydide II, 84',
    desc: 'Déborder la ligne ennemie par les ailes et frapper les flancs.', form: 'ailes', plan: 'debordement', prefer: ['triere', 'pentecontere'] },
  kyklos:     { civ: ['grece', 'sparte', 'perse'], n: 'Kyklos', src: 'Hérodote VIII, 11 (Artémision)',
    desc: 'Le cercle, proues vers l’extérieur : aucun flanc à offrir, puis sortie en force.', form: 'cercle', plan: 'cercle', prefer: ['triere', 'tetrere'] },
  epotides:   { civ: ['syracuse', 'sparte', 'grece'], n: 'Proues renforcées', src: 'Thucydide VII, 36 (Syracuse, 413)',
    desc: 'Éperonner de face, proue contre proue, dans les eaux étroites où l’adversaire ne peut tourner.', form: 'ligne', plan: 'eperon_frontal', prefer: ['triere_lourde'] },
  hoplites:   { civ: ['perse', 'sparte', 'syracuse'], n: 'Bataille d’infanterie sur l’eau', src: 'Thucydide I, 49 (Sybota)',
    desc: 'Ponts chargés de soldats : aborder et combattre comme sur terre.', form: 'ligne', plan: 'abordage', prefer: ['hoplitagogos', 'triere_phenicienne', 'navire_amiral_perse'] },
  nombre:     { civ: ['perse'], n: 'Le poids du nombre', src: 'Hérodote VIII (Salamine)',
    desc: 'Avancer en lignes serrées et noyer l’ennemi sous le nombre.', form: 'double', plan: 'charge', prefer: ['triere_phenicienne', 'pentecontere_perse'] },
  forteresse: { civ: ['hellenistique'], n: 'Les géants', src: 'Diodore XX, 49-52 (Salamine de Chypre)',
    desc: 'Les grands navires à catapultes avancent au centre, les trières protègent les flancs.', form: 'ecran', plan: 'siege', prefer: ['heptere', 'pentere', 'tetrere'] },
  // ---- Chine : 36 stratagèmes, Sun Zi et batailles documentées ----
  huogong:    { civ: ['wu', 'chine'], n: '火攻 · L’attaque par le feu', src: 'Sun Zi XII ; Chibi, 208 (Huang Gai)',
    desc: '« Le feu se lance d’en haut du vent. » Des brûlots se font passer pour des déserteurs, puis s’embrasent.', form: 'ecran', plan: 'brulots', prefer: ['huochuan', 'huochuan', 'mengchong', 'doujian'], need: 'vent_favorable' },
  caochuan:   { civ: ['wu', 'chine'], n: '草船借箭 · Emprunter les flèches avec des bateaux de paille', src: 'Zhuge Liang, Chibi (Roman des Trois Royaumes)',
    desc: 'Dans la brume, des bateaux de paille attirent les flèches : la flotte les ramasse et tire deux fois plus.', form: 'ecran', plan: 'paille', prefer: ['caochuan', 'caochuan', 'doujian', 'doujian'], need: 'brume' },
  yiyi:       { civ: ['wu', 'chine'], n: '以逸待勞 · Attendre l’ennemi épuisé', src: '36 stratagèmes, n° 4',
    desc: 'Rester immobile, rameurs reposés, pendant que l’ennemi s’épuise à ramer ; puis contre-attaquer.', form: 'croissant', plan: 'attente', prefer: ['doujian', 'louchuan', 'mengchong'] },
  shengdong:  { civ: ['wu', 'chine'], n: '聲東擊西 · Bruit à l’est, attaque à l’ouest', src: '36 stratagèmes, n° 6',
    desc: 'Une petite escadre feint d’attaquer un flanc ; le gros de la flotte frappe l’autre.', form: 'ailes', plan: 'feinte', prefer: ['youting', 'zouge', 'mengchong', 'doujian'] },
  guanmen:    { civ: ['wu', 'chine'], n: '關門捉賊 · Fermer la porte pour prendre le voleur', src: '36 stratagèmes, n° 22 ; Baekgang, 663',
    desc: 'Tenir ferme au centre, puis refermer les deux ailes pour encercler l’ennemi qui ne peut plus ni avancer ni reculer.', form: 'croissant', plan: 'tenaille', prefer: ['doujian', 'mengchong', 'louchuan', 'haigu'] },
  qinzei:     { civ: ['wu', 'chine', 'japon'], n: '擒賊擒王 · Pour prendre les brigands, prendre leur chef', src: '36 stratagèmes, n° 18',
    desc: 'Tout concentrer sur le navire amiral ennemi : sans chef, la flotte se disperse.', form: 'coin', plan: 'chef', prefer: ['mengchong', 'zouge', 'doujian'] },
  yuqin:      { civ: ['wu', 'chine'], n: '欲擒故縱 · Laisser fuir pour mieux capturer', src: '36 stratagèmes, n° 16',
    desc: 'Reculer devant l’ennemi pour l’attirer entre les îles, où attend une escadre cachée.', form: 'embuscade', plan: 'retraite_feinte', prefer: ['youting', 'doujian', 'mengchong', 'haigu'] },
  lianhuan:   { civ: ['wu', 'chine'], n: '連環計 · Les navires enchaînés', src: '36 stratagèmes, n° 35 ; Chibi',
    desc: 'Enchaîner les grands navires : une forteresse que les vagues ne secouent plus… mais que le feu dévore.', form: 'amarre', plan: 'amarre', prefer: ['louchuan', 'doujian', 'wuya'] },
  mantian:    { civ: ['wu', 'chine'], n: '瞞天過海 · Traverser la mer en trompant le ciel', src: '36 stratagèmes, n° 1',
    desc: 'Avancer caché par la nuit ou la brume, et n’ouvrir le feu qu’à bout portant.', form: 'colonne', plan: 'approche_cachee', prefer: ['mengchong', 'zouge', 'doujian'], need: 'visibilite' },
  shushang:   { civ: ['wu', 'chine'], n: '樹上開花 · Orner l’arbre de fleurs factices', src: '36 stratagèmes, n° 29',
    desc: 'Des bateaux-leurres pavoisés font croire à une flotte immense et attirent les tirs.', form: 'ecran', plan: 'leurres', prefer: ['caochuan', 'youting', 'doujian'] },
  zouwei:     { civ: ['wu', 'chine'], n: '走為上 · La fuite est la meilleure option', src: '36 stratagèmes, n° 36',
    desc: 'Quand la bataille est perdue, sauver la flotte plutôt que mourir.', form: 'ligne', plan: 'distance', prefer: ['haigu', 'doujian'], fallback: 1 },
  // ---- Royaumes combattants (campagne de Qin, 238 – 221 av. J.-C.) : seulement des auteurs et des faits de l'époque ----
  wuzixu:     { civ: ['chu', 'wei', 'qi'], n: '水戰 · Les navires comme des chars', src: 'Wu Zixu, traité de guerre navale (Yue jue shu)',
    desc: '« Le grand yi est le char lourd, le petit yi le char léger. » Les grands navires tiennent le centre, les légers débordent sur les ailes.', form: 'ailes', plan: 'debordement', prefer: ['dayi', 'xiaoyi', 'tumao', 'qiaochuan'] },
  gouju:      { civ: ['chu'], n: '鉤拒 · Crochets et repoussoirs', src: 'Mozi, « Lu wen » (Gongshu Ban chez Chu)',
    desc: '« Ce qui recule, on l’accroche ; ce qui avance, on le repousse. » Une volée d’arbalètes, puis les crochets agrippent vos navires.', form: 'ligne', plan: 'volee_puis_grappins', prefer: ['dayi', 'zhongyi', 'gechuan'] },
  nuzhen:     { civ: ['hann', 'wei', 'zhao'], n: '弩陣 · Le mur d’arbalètes', src: 'Zhan guo ce, discours de Su Qin au roi de Han',
    desc: '« Les arbalètes de Han tirent à six cents pas. » Rester à distance et cribler vos ponts de carreaux.', form: 'ligne', plan: 'distance', prefer: ['nu_chuan', 'zhongyi', 'louchuan_zg', 'dayi'] },
  weiwei:     { civ: ['qi', 'wei', 'zhao'], n: '圍魏救趙 · Assiéger Wei pour sauver Zhao', src: 'Shiji 65 (Sun Bin à Guiling, 354 av. J.-C.)',
    desc: 'Une petite escadre menace un point faible ; quand vous y courez, le gros de la flotte frappe ailleurs.', form: 'ailes', plan: 'feinte', prefer: ['qiaochuan', 'xiaoyi', 'dayi', 'tumao'] },
  jianzao:    { civ: ['qi', 'zhao', 'yan'], n: '減灶 · Réduire les foyers', src: 'Shiji 65 (Sun Bin à Maling, 342 av. J.-C.)',
    desc: 'Feindre la faiblesse et la fuite, vous attirer dans un passage étroit… où attendent les arbalètes cachées.', form: 'embuscade', plan: 'retraite_feinte', prefer: ['xiaoyi', 'zhongyi', 'qiaochuan'] },
  zg_huogong: { civ: ['chu', 'qi', 'wei'], n: '火攻 · L’attaque par le feu', src: 'Sun Zi, XII « L’attaque par le feu »',
    desc: '« Il y a un temps pour lancer le feu, un jour pour l’allumer » : des brûlots de roseaux portés par le vent.', form: 'ecran', plan: 'brulots', prefer: ['huochuan_zg', 'huochuan_zg', 'tumao', 'dayi'], need: 'vent_favorable' },
  limu:       { civ: ['zhao'], n: 'Les deux ailes de Li Mu', src: 'Shiji 81 (Li Mu contre les Xiongnu)',
    desc: '« Il disposa de nombreuses formations de surprise et déploya ses ailes gauche et droite. » Feindre la faiblesse, puis refermer la tenaille.', form: 'croissant', plan: 'tenaille', prefer: ['xiaoyi', 'zhongyi', 'tumao', 'qiaochuan'] },
  jingke:     { civ: ['yan'], n: '圖窮匕見 · La carte déroulée, le poignard paraît', src: 'Shiji 86 (Jing Ke, 227 av. J.-C.)',
    desc: 'Tout jeter sur votre navire amiral : à Yan, on croit qu’en frappant le chef, on arrête la machine de Qin.', form: 'coin', plan: 'chef', prefer: ['gechuan', 'xiaoyi', 'zhongyi'] },
  zg_yiyi:    { civ: ['chu', 'wei', 'qi', 'hann'], n: '以佚待勞 · Reposé, attendre l’ennemi fatigué', src: 'Sun Zi, VII « La manœuvre »',
    desc: '« Proche, attendre celui qui vient de loin ; reposé, celui qui est fatigué. » La flotte reste à l’ancre, puis frappe vos rameurs épuisés.', form: 'croissant', plan: 'attente', prefer: ['dayi', 'louchuan_zg', 'tumao'] },
  yuanzhen:   { civ: ['yan', 'hann', 'wei', 'qi'], n: '圓陣 · La formation en cercle', src: 'Sun Bin, « Les dix formations » (lamelles de Yinqueshan)',
    desc: 'Les navires en cercle, proues dehors : aucun flanc à éperonner. Le cercle s’ouvre quand vous êtes tout près.', form: 'cercle', plan: 'cercle', prefer: ['zhongyi', 'dayi', 'fang'] },
  xuanxiang:  { civ: ['chu', 'qi', 'zhao'], n: '玄襄之陣 · La formation trompeuse', src: 'Sun Bin, « Les dix formations »',
    desc: '« Beaucoup d’étendards, beaucoup de tambours » : des bateaux-leurres attirent vos tirs pendant que les vrais navires approchent.', form: 'ecran', plan: 'leurres', prefer: ['qiaochuan', 'fang', 'dayi'] },
  zhuixing:   { civ: ['chu', 'wei', 'zhao', 'qi', 'yan', 'hann'], n: '錐行之陣 · La formation en alène', src: 'Sun Bin, « Les dix formations »',
    desc: 'Une pointe serrée de navires d’assaut perce votre ligne : « la pointe doit être aiguë, les ailes tranchantes ».', form: 'coin', plan: 'charge', prefer: ['tumao', 'gechuan', 'dayi'] },
  // ---- Japon ----
  youchi:     { civ: ['japon'], n: '夜討 · L’attaque de nuit', src: 'Invasions mongoles, 1281 (Kōno Michiari)',
    desc: 'De petits bateaux se glissent dans la nuit, abordent en abattant leur mât comme échelle, incendient et repartent.', form: 'essaim', plan: 'raid', prefer: ['kobaya', 'yakiuchi', 'kobaya'] },
  yabusame:   { civ: ['japon'], n: 'Le duel des archers', src: 'Tradition des bushi',
    desc: 'Les archers samouraïs, protégés par leurs pavois, visent d’abord les chefs.', form: 'ligne', plan: 'distance_chef', prefer: ['tatebune', 'sekibune', 'obune'] },
  totsugeki:  { civ: ['japon'], n: 'La charge sans retour', src: 'Baekgang, 663 (Nihon shoki)',
    desc: '« Si nous chargeons les premiers, ils reculeront » : vagues d’assaut successives sur le centre.', form: 'coin', plan: 'vagues', prefer: ['sekibune', 'kobaya', 'kudarabune', 'obune'] },
  // ---- Vikings ----
  amarre:     { civ: ['viking', 'danois'], n: 'Amarrer les navires', src: 'Heimskringla (Svolder, Niså)',
    desc: 'Les grands navires amarrés côte à côte, proues alignées : un champ de bataille de planches qu’il faut prendre d’assaut.', form: 'amarre', plan: 'amarre', prefer: ['skeid', 'dreki', 'snekkja'] },
  hrjoda:     { civ: ['viking', 'danois'], n: 'Vider les navires un à un', src: 'Saga d’Olaf Tryggvason (Éric jarl à Svolder)',
    desc: 'Attaquer le bout de la ligne ennemie, nettoyer chaque navire de son équipage, puis passer au suivant.', form: 'coin', plan: 'un_par_un', prefer: ['dreki', 'berserkir', 'skeid'] },
  strandhogg: { civ: ['viking', 'danois'], n: 'Strandhögg', src: 'Raids vikings',
    desc: 'Frapper vite le navire le plus isolé, puis disparaître avant la riposte.', form: 'essaim', plan: 'raid', prefer: ['snekkja', 'karvi', 'faering'] },
  berserkgangr: { civ: ['viking', 'danois'], n: 'La rage des berserkers', src: 'Sagas',
    desc: 'Les berserkers à l’avant, le reste suit : tout se joue à l’abordage.', form: 'coin', plan: 'abordage', prefer: ['berserkir', 'dreki', 'snekkja'] },
  fuite_feinte: { civ: ['viking', 'danois', 'saxon'], n: 'La fuite feinte', src: 'Abbon, siège de Paris (885)',
    desc: 'Fuir vers les hauts-fonds où les gros navires ennemis s’échouent, puis faire volte-face.', form: 'essaim', plan: 'retraite_feinte', prefer: ['karvi', 'snekkja', 'faering'] },
  burh:       { civ: ['saxon', 'francs'], n: 'Défense du fleuve', src: 'Chronique anglo-saxonne (896)',
    desc: 'Tenir l’estuaire avec de grands navires et laisser l’ennemi s’échouer.', form: 'ligne', plan: 'attente', prefer: ['navire_alfred', 'barque_saxonne', 'barque_franque'] },
  feugregeois:{ civ: ['byzance'], n: 'Le feu liquide', src: 'Liutprand de Crémone (941)',
    desc: 'Dromons en ligne : s’approcher et projeter le feu grégeois sur la flotte ennemie serrée.', form: 'ligne', plan: 'feu', prefer: ['dromon', 'chelandion'] },
  // ---- Pirates, corsaires et marines ----
  faux_pavillon: { civ: ['pirate', 'barbaresque'], n: 'Le faux pavillon', src: 'Usage pirate',
    desc: 'Approcher sous un pavillon ami, puis hisser le pavillon noir à portée de mitraille.', form: 'colonne', plan: 'approche_cachee', prefer: ['sloop', 'brigantin', 'goelette'] },
  ramures:    { civ: ['pirate', 'corsaire', 'barbaresque'], n: 'Démâter puis aborder', src: 'Usage des corsaires',
    desc: 'Boulets ramés dans la mâture pour immobiliser la proie, mitraille sur le pont, puis abordage.', form: 'essaim', plan: 'demater_aborder', prefer: ['sloop', 'brigantin', 'chebec', 'goelette'] },
  brulot_maracaibo: { civ: ['pirate'], n: 'Le brûlot déguisé', src: 'Henry Morgan à Maracaibo (1669)',
    desc: 'Un brûlot maquillé en vaisseau de guerre, des bûches déguisées en équipage, lancé sur le navire amiral.', form: 'ecran', plan: 'brulots', prefer: ['brulot', 'brulot', 'sloop', 'brigantin'], need: 'vent_favorable' },
  hauts_fonds: { civ: ['pirate'], n: 'Le piège des hauts-fonds', src: 'Barbe-Noire à Ocracoke (1718)',
    desc: 'Attirer les gros navires sur les bancs de sable, puis aborder ceux qui s’échouent.', form: 'essaim', plan: 'retraite_feinte', prefer: ['sloop', 'chaloupe', 'goelette'] },
  ligne_bataille: { civ: ['anglais', 'hollande', 'espagne', 'corsaire'], n: 'La ligne de bataille', src: 'Instructions de combat (1653)',
    desc: 'Ligne de file, flanc à l’ennemi : chaque vaisseau lâche sa bordée au passage.', form: 'file', plan: 'bordees', prefer: ['vaisseau_ligne', 'fregate', 'galion'] },
  galeres:    { civ: ['barbaresque'], n: 'La course barbaresque', src: 'Corsaires d’Alger',
    desc: 'Les galères foncent proue en avant, canon de coursier tonnant, et jettent leurs Levantins à l’abordage.', form: 'ligne', plan: 'abordage', prefer: ['galere_barbaresque', 'chebec'] },
  convoi:     { civ: ['hollande', 'espagne'], n: 'Le convoi', src: 'Flottes marchandes',
    desc: 'Les marchands serrés derrière leur escorte, qui tient l’ennemi à distance.', form: 'ecran', plan: 'escorte', prefer: ['fregate', 'fluyt', 'galion'] },
};

// ---------------------------------------------------------------------------------------------------------------
// CAMPAGNE : 50 batailles. Champs : t titre, y année, place, txt récit, foe civilisation ennemie, doc doctrines possibles
// (une seule = imposée), map { kind, w, h, ... }, wind [direction en degrés (0 = vers l'est, 90 = vers le sud), force 0..1],
// current [vx, vy] courant (m/s), weather : 'brume' | 'nuit' | 'tempete' | 'grele' | 'crue', goal : objectif,
// budget, cap (navires max), foeBudget, foeFixed (navires imposés), unlock (navires disponibles pour le joueur),
// boss : bataille de fin d'ère, cine : cinématique avant la bataille.
// Objectifs : 'aneantir' (couler, capturer ou vider tous les navires ennemis), 'amiral' (couler ou prendre le navire amiral ennemi),
// 'survivre' (tenir jusqu'à la fin du temps), 'escorte' (amener les navires escortés au bord droit), 'capturer' (prendre N navires).
// ---------------------------------------------------------------------------------------------------------------
const NILE_UP = [-0.8, 0];  // le Nil coule vers le nord = vers la gauche de la carte ; le vent du nord pousse vers l'amont (droite)
export const LEVELS = [
  // ====================== ÈRE I : le Nil ======================
  { era: 0, t: 'Les roseaux de Thèbes', y: '1555 av. J.-C.', place: 'Haute-Égypte',
    txt: 'Le roi Kamosé a juré de chasser les Hyksos du Double Pays. Une patrouille ennemie remonte le fleuve : quelques esquifs et des lanciers suffiront à la repousser.',
    foe: 'hyksos', doc: ['courant'], map: { kind: 'nil', w: 900, h: 520, seed: 11 }, wind: [0, 0.45], current: NILE_UP, goal: 'aneantir',
    budget: 120, cap: 6, foeBudget: 95, unlock: 3, cine: 'nil' },
  { era: 0, t: 'Le convoi de Kamosé', y: '1554 av. J.-C.', place: 'Près de Cusae',
    txt: 'Les chalands chargés de grain doivent atteindre l’armée en aval. Les barques hyksos guettent : escortez-les jusqu’au bord droit de la carte.',
    foe: 'hyksos', doc: ['roseaux', 'courant'], map: { kind: 'nil', w: 1000, h: 520, seed: 12 }, wind: [0, 0.4], current: NILE_UP, goal: 'escorte',
    escort: ['chaland', 'chaland'], budget: 150, cap: 7, foeBudget: 150, unlock: 4 },
  { era: 0, t: 'Les cataractes', y: '1504 av. J.-C.', place: 'Deuxième cataracte',
    txt: 'Thoutmosis Ier pousse vers le pays de Koush. Entre les rochers des cataractes, les pirogues nubiennes attendent, montées par les meilleurs archers du monde.',
    foe: 'nubie', doc: ['volee', 'roseaux'], map: { kind: 'cataracte', w: 1000, h: 560, seed: 13 }, wind: [0, 0.35], current: [-1.4, 0], goal: 'aneantir',
    budget: 180, cap: 8, foeBudget: 170, unlock: 5 },
  { era: 0, t: 'Le pays de l’arc', y: '1503 av. J.-C.', place: 'Kerma',
    txt: 'Ta-Seti, « le pays de l’arc » : les archers de Kerma se cachent dans les roseaux. Gardez vos navires groupés et ne laissez aucune barque isolée.',
    foe: 'nubie', doc: ['roseaux', 'volee'], map: { kind: 'nil', w: 1100, h: 600, seed: 14, reeds: 1 }, wind: [0, 0.3], current: NILE_UP, goal: 'aneantir',
    budget: 210, cap: 9, foeBudget: 215, unlock: 6 },
  { era: 0, t: 'Le siège d’Avaris', y: '1530 av. J.-C.', place: 'Delta oriental',
    txt: 'Ahmès, fils d’Abana, combat sur le navire « Celui qui se lève à Memphis ». Sous les murs d’Avaris, la flotte hyksos défend la capitale.',
    foe: 'hyksos', doc: ['courant', 'abordage_massif'], map: { kind: 'delta', w: 1200, h: 700, seed: 15 }, wind: [0, 0.45], current: [-0.5, 0], goal: 'aneantir',
    budget: 260, cap: 10, foeBudget: 270, unlock: 7, forts: [{ x: 1120, y: 120, team: 1, troops: { archer: 6 } }] },
  { era: 0, t: 'La route de Pount', y: '1470 av. J.-C.', place: 'Mer Rouge',
    txt: 'La reine Hatchepsout envoie ses navires vers le pays de Pount. Des pillards guettent la flotte : amenez les navires de Pount au bout de la mer.',
    foe: 'nubie', doc: ['roseaux', 'volee'], map: { kind: 'mer', w: 1300, h: 760, seed: 16, islands: 3 }, wind: [0, 0.6], current: [0, 0], goal: 'escorte',
    escort: ['pount', 'pount'], budget: 280, cap: 10, foeBudget: 300, unlock: 8 },
  { era: 0, t: 'Les gués de Megiddo', y: '1457 av. J.-C.', place: 'Fleuve Oronte',
    txt: 'Thoutmosis III a fait transporter ses navires à travers le désert. Sur le fleuve, la flotte des princes cananéens barre la route.',
    foe: 'hyksos', doc: ['abordage_massif', 'courant', 'roseaux'], map: { kind: 'nil', w: 1200, h: 620, seed: 17 }, wind: [180, 0.35], current: [0.6, 0], goal: 'aneantir',
    budget: 320, cap: 11, foeBudget: 340, unlock: 9 },
  { era: 0, t: 'Les voiles du Nord', y: '1178 av. J.-C.', place: 'Côte du Delta',
    txt: '« Aucun pays n’a tenu devant leurs armes. » Les Peuples de la mer ont ravagé Hatti et Chypre. Leurs premières nefs à tête d’oiseau apparaissent au large.',
    foe: 'peuples_mer', doc: ['abordage_massif'], map: { kind: 'mer', w: 1300, h: 760, seed: 18, islands: 2 }, wind: [0, 0.55], current: [0, 0], goal: 'aneantir',
    budget: 340, cap: 11, foeBudget: 360, unlock: 10 },
  { era: 0, t: 'Les bouches du Nil', y: '1176 av. J.-C.', place: 'Branche pélusiaque',
    txt: 'Ramsès III fait fermer les bouches du fleuve « comme d’un mur ». Tenez l’embouchure : l’ennemi ne doit pas passer.',
    foe: 'peuples_mer', doc: ['abordage_massif'], map: { kind: 'delta', w: 1200, h: 700, seed: 19 }, wind: [180, 0.6], current: [-0.4, 0], goal: 'survivre', time: 150,
    budget: 360, cap: 12, foeBudget: 480, unlock: 10, forts: [{ x: 160, y: 110, team: 0, troops: { archer: 8 } }, { x: 160, y: 590, team: 0, troops: { archer: 8 } }] },
  { era: 0, t: 'La bataille du Delta', y: '1175 av. J.-C.', place: 'Delta du Nil',
    txt: 'La première bataille navale de l’histoire dont on garde l’image. Les nefs des Peuples de la mer s’engouffrent dans l’embouchure : archers sur la rive, grappins prêts. Coulez la grande nef philistine.',
    foe: 'peuples_mer', doc: ['abordage_massif'], map: { kind: 'delta', w: 1300, h: 760, seed: 20 }, wind: [180, 0.55], current: [-0.4, 0], goal: 'amiral', boss: 1,
    budget: 420, cap: 14, foeBudget: 520, foeFixed: ['nef_peleset'], unlock: 10, forts: [{ x: 300, y: 100, team: 0, troops: { archer: 8 } }, { x: 300, y: 660, team: 0, troops: { archer: 8 } }], cineAfter: 'nil_fin' },

  // ====================== ÈRE II : la Grèce ======================
  { era: 1, t: 'Ladé', y: '494 av. J.-C.', place: 'Au large de Milet',
    txt: 'Denys de Phocée a entraîné les Ioniens au diekplous pendant sept jours. Face à eux, la flotte phénicienne du Grand Roi. Votre éperon est votre arme.',
    foe: 'perse', doc: ['nombre', 'hoplites'], map: { kind: 'mer', w: 1600, h: 1000, seed: 21, islands: 2 }, wind: [0, 0.3], goal: 'aneantir',
    budget: 320, cap: 8, foeBudget: 320, unlock: 3, cine: 'grece' },
  { era: 1, t: 'Artémision', y: '480 av. J.-C.', place: 'Cap Artémision',
    txt: 'Les Perses sont trois fois plus nombreux. Hérodote raconte que les Grecs formèrent le cercle, proues dehors, avant de jaillir sur l’ennemi.',
    foe: 'perse', doc: ['nombre', 'periplous'], map: { kind: 'mer', w: 1700, h: 1050, seed: 22, islands: 3 }, wind: [0, 0.35], goal: 'survivre', time: 170,
    budget: 380, cap: 9, foeBudget: 560, unlock: 4 },
  { era: 1, t: 'Salamine', y: '480 av. J.-C.', place: 'Détroit de Salamine',
    txt: 'Thémistocle a attiré la flotte du Grand Roi dans le détroit. Dans les eaux étroites, le nombre ne sert plus à rien : à l’aube, la brise lève une houle qui fait tanguer les hautes trières phéniciennes. Coulez le navire amiral perse.',
    foe: 'perse', doc: ['nombre'], map: { kind: 'detroit', w: 1800, h: 1100, seed: 23 }, wind: [0, 0.5], goal: 'amiral',
    budget: 460, cap: 11, foeBudget: 760, foeFixed: ['navire_amiral_perse'], unlock: 5, cine: 'salamine' },
  { era: 1, t: 'Mycale', y: '479 av. J.-C.', place: 'Ionie',
    txt: 'Les restes de la flotte perse se sont réfugiés près de la côte, derrière les hauts-fonds. Allez les chercher.',
    foe: 'perse', doc: ['kyklos', 'hoplites'], map: { kind: 'baie', w: 1600, h: 1000, seed: 24, shoals: 3 }, wind: [0, 0.3], goal: 'aneantir',
    budget: 480, cap: 11, foeBudget: 520, unlock: 6 },
  { era: 1, t: 'Sybota', y: '433 av. J.-C.', place: 'Mer Ionienne',
    txt: 'Corcyre contre Corinthe. « On combattait comme sur terre », écrit Thucydide : ponts couverts d’hoplites, archers et lanceurs de javelots.',
    foe: 'sparte', doc: ['hoplites', 'epotides'], map: { kind: 'mer', w: 1700, h: 1050, seed: 25, islands: 4 }, wind: [0, 0.3], goal: 'aneantir',
    budget: 540, cap: 12, foeBudget: 580, unlock: 7 },
  { era: 1, t: 'Naupacte', y: '429 av. J.-C.', place: 'Golfe de Corinthe',
    txt: 'Phormion et ses vingt trières face à quarante-sept navires péloponnésiens formés en cercle. Il attend le vent de l’aube qui jettera le désordre dans leurs rangs.',
    foe: 'sparte', doc: ['kyklos'], map: { kind: 'golfe', w: 1700, h: 1000, seed: 26 }, wind: [0, 0.2], windRise: [60, 0.75], goal: 'aneantir',
    budget: 520, cap: 9, foeBudget: 720, unlock: 7 },
  { era: 1, t: 'Le Grand Port de Syracuse', y: '413 av. J.-C.', place: 'Sicile',
    txt: 'La flotte athénienne est enfermée dans le port. Les Syracusains ont renforcé leurs proues pour éperonner de face, là où les trières n’ont plus la place de tourner.',
    foe: 'syracuse', doc: ['epotides'], map: { kind: 'port', w: 1500, h: 1000, seed: 27 }, wind: [0, 0.25], goal: 'aneantir',
    budget: 600, cap: 12, foeBudget: 660, unlock: 8 },
  { era: 1, t: 'Les Arginuses', y: '406 av. J.-C.', place: 'Près de Lesbos',
    txt: 'Les Athéniens se rangent sur deux lignes pour empêcher la percée spartiate. La plus grande bataille entre Grecs.',
    foe: 'sparte', doc: ['diekplous', 'periplous'], map: { kind: 'mer', w: 1800, h: 1100, seed: 28, islands: 3 }, wind: [0, 0.4], goal: 'aneantir',
    budget: 680, cap: 14, foeBudget: 740, unlock: 8 },
  { era: 1, t: 'Aigos Potamos', y: '405 av. J.-C.', place: 'Hellespont',
    txt: 'Lysandre surprend la flotte athénienne tirée sur la plage. Sauvez ce qui peut l’être : tenez jusqu’à ce que les survivants puissent fuir.',
    foe: 'sparte', doc: ['periplous', 'diekplous'], map: { kind: 'detroit', w: 1700, h: 1000, seed: 29 }, wind: [0, 0.35], goal: 'survivre', time: 160,
    budget: 620, cap: 12, foeBudget: 1000, unlock: 9 },
  { era: 1, t: 'Salamine de Chypre', y: '306 av. J.-C.', place: 'Chypre',
    txt: 'Un siècle plus tard, les rois se disputent l’héritage d’Alexandre avec des navires géants. Démétrios Poliorcète affronte la flotte de Ptolémée et sa tessarakontère : abattez le monstre.',
    foe: 'hellenistique', doc: ['forteresse'], map: { kind: 'mer', w: 2000, h: 1250, seed: 30, islands: 3 }, wind: [0, 0.4], goal: 'amiral', boss: 1,
    budget: 1500, cap: 16, foeBudget: 1700, foeFixed: ['tessarakontere'], unlock: 10, cineAfter: 'grece_fin' },

  // ====================== ÈRE III : l'Asie ======================
  { era: 2, t: 'Le fleuve Bleu', y: '208', place: 'Yangzi, près de Chibi',
    txt: 'Cao Cao descend le Yangzi avec la plus grande flotte jamais vue. Vous commandez ses navires-tours. En face, les stratèges de Wu et de Liu Bei, Zhou Yu et Zhuge Liang, n’attendent qu’une faute.',
    foe: 'wu', doc: ['yiyi', 'shengdong'], map: { kind: 'fleuve', w: 1600, h: 900, seed: 31 }, wind: [0, 0.3], current: [0.5, 0], goal: 'aneantir',
    budget: 420, cap: 9, foeBudget: 420, unlock: 4, cine: 'asie' },
  { era: 2, t: 'Les bateaux de paille', y: '208', place: 'Chibi, dans la brume',
    txt: 'Une brume épaisse couvre le fleuve. Des tambours, des cris : une flotte approche… Vos archers tirent dans le brouillard. Mais est-ce bien une flotte ?',
    foe: 'wu', doc: ['caochuan'], map: { kind: 'fleuve', w: 1600, h: 900, seed: 32 }, wind: [0, 0.2], current: [0.5, 0], weather: 'brume', goal: 'aneantir',
    budget: 480, cap: 10, foeBudget: 500, unlock: 5 },
  { era: 2, t: 'La Falaise rouge', y: '208', place: 'Chibi',
    txt: 'Le vétéran Huang Gai a fait savoir qu’il passerait à votre service avec ses navires. Le vent a tourné au sud-est… Vos soldats du Nord ont le mal de mer : enchaîner les navires les stabiliserait. Coulez le navire amiral de Zhou Yu.',
    foe: 'wu', doc: ['huogong'], map: { kind: 'fleuve', w: 1700, h: 950, seed: 33, cliffs: 1 }, wind: [180, 0.7], current: [0.4, 0], goal: 'amiral', chainOption: 1, seasick: 1,
    budget: 560, cap: 12, foeBudget: 600, foeFixed: ['louchuan'], unlock: 6, cine: 'chibi' },
  { era: 2, t: 'La route de Huarong', y: '208', place: 'Lac Dongting',
    txt: 'La flotte de Cao Cao brûle. Il faut sauver ce qui reste : faites passer le navire amiral et deux escortes jusqu’au bord droit, à travers les poursuivants.',
    foe: 'wu', doc: ['guanmen', 'qinzei'], map: { kind: 'archipel', w: 1600, h: 1000, seed: 34 }, wind: [180, 0.5], goal: 'escorte',
    escort: ['louchuan', 'doujian'], budget: 480, cap: 10, foeBudget: 680, unlock: 7 },
  { era: 2, t: 'Les chaînes de fer', y: '280', place: 'Gorges du Yangzi',
    txt: 'Soixante-dix ans plus tard, le général Wang Jun descend le fleuve sur ses immenses navires-tours pour conquérir Wu. Les défenseurs ont tendu des chaînes de fer en travers du courant.',
    foe: 'wu', doc: ['yiyi', 'yuqin', 'mantian'], map: { kind: 'fleuve', w: 1700, h: 900, seed: 35, chains: 1 }, wind: [0, 0.35], current: [0.8, 0], goal: 'aneantir',
    budget: 640, cap: 12, foeBudget: 700, unlock: 8 },
  { era: 2, t: 'Le mont Langwei', y: '588', place: 'Bas Yangzi',
    txt: 'La dynastie Sui réunifie la Chine. Les navires « aux cinq dents » de Yang Su et leurs bras écraseurs affrontent la flotte des Chen.',
    foe: 'wu', doc: ['lianhuan', 'guanmen', 'qinzei'], map: { kind: 'fleuve', w: 1700, h: 950, seed: 36 }, wind: [0, 0.3], current: [0.5, 0], goal: 'aneantir',
    budget: 760, cap: 13, foeBudget: 820, unlock: 10 },
  { era: 2, t: 'Le fleuve Baek', y: '663', place: 'Corée, embouchure du Geum',
    txt: 'Les Tang soutiennent Silla contre le royaume de Baekje et ses alliés japonais. 170 navires chinois tiennent l’embouchure face à une flotte deux fois plus nombreuse.',
    foe: 'japon', doc: ['totsugeki'], map: { kind: 'baie', w: 1700, h: 1000, seed: 37, shoals: 2 }, wind: [0, 0.3], goal: 'aneantir',
    budget: 720, cap: 13, foeBudget: 860, unlock: 10 },
  { era: 2, t: 'Baekgang', y: '663', place: 'Corée',
    txt: '« Les navires chinois les encerclèrent de gauche et de droite. » Le lendemain, les Japonais chargent encore, quatre fois. Tenez le centre, puis refermez la tenaille : 400 navires japonais brûlèrent ce jour-là.',
    foe: 'japon', doc: ['totsugeki', 'qinzei'], map: { kind: 'baie', w: 1800, h: 1100, seed: 38 }, wind: [0, 0.4], goal: 'aneantir',
    budget: 820, cap: 15, foeBudget: 1100, unlock: 10 },
  { era: 2, t: 'La baie de Hakata', y: '1281', place: 'Kyūshū',
    txt: 'Six siècles plus tard, la flotte sino-coréenne des Yuan mouille devant le Japon. La nuit, de petites barques se glissent vers vos navires…',
    foe: 'japon', doc: ['youchi'], map: { kind: 'baie', w: 1700, h: 1000, seed: 39 }, wind: [0, 0.3], weather: 'nuit', goal: 'survivre', time: 150,
    budget: 760, cap: 14, foeBudget: 900, unlock: 10, forts: [{ x: 1640, y: 200, team: 1, troops: { samourai: 8 } }, { x: 1640, y: 800, team: 1, troops: { samourai: 8 } }] },
  { era: 2, t: 'Le vent divin', y: '1281', place: 'Île de Takashima',
    txt: 'Un typhon se lève : le « kamikaze ». Les grandes jonques s’entrechoquent, les navires enchaînés se brisent. Et dans la tempête, les samouraïs attaquent. Coulez le grand navire du seigneur de Kyūshū.',
    foe: 'japon', doc: ['youchi', 'totsugeki', 'yabusame'], map: { kind: 'archipel', w: 1800, h: 1100, seed: 40 }, wind: [200, 0.95], weather: 'tempete', goal: 'amiral', boss: 1,
    budget: 1000, cap: 16, foeBudget: 1200, foeFixed: ['obune'], unlock: 10, cineAfter: 'asie_fin' },

  // ====================== ÈRE IV : les Vikings ======================
  { era: 3, t: 'Lindisfarne', y: '793', place: 'Northumbrie',
    txt: '« Jamais on n’avait vu pareille terreur venir de la mer. » Les premiers drakkars surgissent sur la côte anglaise. Quelques barques saxonnes tentent de les arrêter.',
    foe: 'saxon', doc: ['burh'], map: { kind: 'cote', w: 1300, h: 850, seed: 41 }, wind: [0, 0.5], goal: 'aneantir',
    budget: 200, cap: 12, foeBudget: 170, unlock: 4, cine: 'viking' },
  { era: 3, t: 'Hafrsfjord', y: '872', place: 'Norvège',
    txt: 'Harald à la Belle Chevelure a juré de ne plus se couper les cheveux avant de régner sur toute la Norvège. Les rois du Sud-Ouest ont uni leurs flottes dans le fjord.',
    foe: 'danois', doc: ['amarre', 'berserkgangr'], map: { kind: 'fjord', w: 1400, h: 900, seed: 42 }, wind: [0, 0.4], goal: 'aneantir',
    budget: 300, cap: 16, foeBudget: 300, unlock: 5 },
  { era: 3, t: 'La Seine', y: '845', place: 'Vers Paris',
    txt: 'Ragnar remonte la Seine avec cent vingt navires. Les Francs ont posté des barques et des tours sur les rives.',
    foe: 'francs', doc: ['burh'], map: { kind: 'riviere', w: 1500, h: 700, seed: 43 }, wind: [0, 0.3], current: [-0.6, 0], goal: 'aneantir',
    budget: 320, cap: 18, foeBudget: 340, unlock: 6, forts: [{ x: 900, y: 70, team: 1, troops: { archer: 6 } }, { x: 1250, y: 630, team: 1, troops: { archer: 6 } }] },
  { era: 3, t: 'Les navires d’Alfred', y: '896', place: 'Estuaire, Wessex',
    txt: 'Le roi Alfred a fait construire de grands navires, « ni frisons ni danois ». Dans l’estuaire, gare aux bancs de sable : la marée descend.',
    foe: 'saxon', doc: ['burh'], map: { kind: 'estuaire', w: 1500, h: 900, seed: 44, shoals: 5 }, wind: [0, 0.35], goal: 'aneantir',
    budget: 380, cap: 18, foeBudget: 420, unlock: 7 },
  { era: 3, t: 'Le feu grégeois', y: '941', place: 'Bosphore',
    txt: 'Les Rus’ du prince Igor attaquent Constantinople avec mille navires. Les Byzantins sortent leurs vieux navires équipés de siphons : « un feu qui brûle même sur l’eau ». Survivez.',
    foe: 'byzance', doc: ['feugregeois'], map: { kind: 'detroit', w: 1600, h: 1000, seed: 45 }, wind: [180, 0.35], goal: 'survivre', time: 150,
    budget: 420, cap: 22, foeBudget: 700, unlock: 8 },
  { era: 3, t: 'Hjörungavágr', y: '986', place: 'Norvège',
    txt: 'Les Jomsvikings ont juré de chasser le jarl Haakon. La saga raconte qu’une tempête de grêle s’abattit sur eux au plus fort du combat.',
    foe: 'danois', doc: ['berserkgangr', 'hrjoda'], map: { kind: 'fjord', w: 1500, h: 950, seed: 46 }, wind: [180, 0.5], weather: 'grele', goal: 'aneantir',
    budget: 480, cap: 22, foeBudget: 560, unlock: 9 },
  { era: 3, t: 'Svolder', y: '1000', place: 'Mer Baltique',
    txt: 'Le roi Olaf Tryggvason a amarré ses navires autour du Long Serpent. Vous êtes Éric jarl, sur le Barbu de fer : videz les navires un à un et prenez le Serpent.',
    foe: 'danois', doc: ['amarre'], map: { kind: 'cote', w: 1500, h: 950, seed: 47 }, wind: [0, 0.4], goal: 'amiral',
    budget: 560, cap: 24, foeBudget: 720, foeFixed: ['ormrinn'], foeCiv: 'viking', unlock: 10, noUnique: 1, cine: 'svolder' },
  { era: 3, t: 'L’arbalète venue du Sud', y: '1015', place: 'Mer du Nord',
    txt: 'Des marchands normands ont rapporté une arme nouvelle : l’arbalète. Ses carreaux percent les cottes de mailles. Essayez-la face à une flotte danoise.',
    foe: 'danois', doc: ['strandhogg', 'hrjoda'], map: { kind: 'mer', w: 1500, h: 950, seed: 48, islands: 3 }, wind: [0, 0.45], goal: 'aneantir',
    budget: 600, cap: 26, foeBudget: 660, unlock: 11 },
  { era: 3, t: 'Helgeå', y: '1026', place: 'Scanie',
    txt: 'Olaf le Saint et Anund ont construit un barrage en amont. Quand la flotte de Knut sera dans le fleuve, ils le briseront : un torrent emportera tout.',
    foe: 'danois', doc: ['amarre', 'strandhogg'], map: { kind: 'riviere', w: 1500, h: 800, seed: 49 }, wind: [0, 0.3], current: [-0.3, 0], weather: 'crue', goal: 'aneantir',
    budget: 640, cap: 28, foeBudget: 760, unlock: 11 },
  { era: 3, t: 'Niså', y: '1062', place: 'Côte du Halland',
    txt: 'Harald Hardrada contre le roi Sven de Danemark : trois cents navires, amarrés en lignes, combattent toute la nuit. Prenez le navire du roi danois.',
    foe: 'danois', doc: ['amarre', 'hrjoda', 'berserkgangr'], map: { kind: 'cote', w: 1700, h: 1050, seed: 50 }, wind: [0, 0.4], weather: 'nuit', goal: 'amiral', boss: 1,
    budget: 800, cap: 34, foeBudget: 1100, foeFixed: ['dreki'], unlock: 11, cineAfter: 'viking_fin' },

  // ====================== ÈRE V : pirates et corsaires ======================
  { era: 4, t: 'Les sloops de contrebande', y: '1680', place: 'Au large de Saint-Malo',
    txt: 'Vous recevez votre lettre de marque du Roi. Premier travail : chasser les contrebandiers qui croisent devant la côte.',
    foe: 'pirate', doc: ['ramures'], map: { kind: 'cote', w: 1500, h: 950, seed: 51 }, wind: [30, 0.5], goal: 'aneantir',
    budget: 300, cap: 6, foeBudget: 260, unlock: 4, cine: 'pirates' },
  { era: 4, t: 'Les galères d’Alger', y: '1683', place: 'Méditerranée',
    txt: 'Les corsaires barbaresques capturent des milliers de marins chrétiens. Leurs galères attaquent par calme plat, quand les voiles sont inutiles.',
    foe: 'barbaresque', doc: ['galeres'], map: { kind: 'mer', w: 1600, h: 1000, seed: 52, islands: 2 }, wind: [0, 0.15], goal: 'aneantir',
    budget: 420, cap: 7, foeBudget: 440, unlock: 5 },
  { era: 4, t: 'Maracaibo', y: '1669', place: 'Lac de Maracaibo',
    txt: 'Un pirate anglais, Henry Morgan, a pris la ville. On dit qu’il prépare un tour : des navires à l’air bien armé glissent vers vous… Méfiance.',
    foe: 'pirate', doc: ['brulot_maracaibo'], map: { kind: 'baie', w: 1500, h: 950, seed: 53, shoals: 2 }, wind: [180, 0.55], goal: 'aneantir',
    budget: 480, cap: 8, foeBudget: 500, unlock: 6 },
  { era: 4, t: 'Le Texel', y: '1694', place: 'Mer du Nord',
    txt: 'La France a faim. Jean Bart doit reprendre aux Hollandais un convoi de cent navires de blé. Capturez au moins trois marchands.',
    foe: 'hollande', doc: ['convoi'], map: { kind: 'mer', w: 1700, h: 1050, seed: 54, shoals: 2 }, wind: [0, 0.45], goal: 'capturer', count: 3,
    budget: 560, cap: 9, foeBudget: 600, foeFixed: ['fluyt', 'fluyt', 'fluyt', 'fluyt'], unlock: 7 },
  { era: 4, t: 'La flotte de l’argent', y: '1702', place: 'Baie de Vigo',
    txt: 'Les galions d’Espagne rentrent chargés d’argent. Leur escorte est redoutable, mais leurs coques sont lentes.',
    foe: 'espagne', doc: ['convoi', 'ligne_bataille'], map: { kind: 'baie', w: 1700, h: 1050, seed: 55 }, wind: [0, 0.5], goal: 'aneantir',
    budget: 700, cap: 10, foeBudget: 760, unlock: 8 },
  { era: 4, t: 'Le cap Lizard', y: '1707', place: 'Manche',
    txt: 'Duguay-Trouin et Forbin tombent sur un convoi anglais escorté de vaisseaux de ligne. À l’abordage !',
    foe: 'anglais', doc: ['ligne_bataille'], map: { kind: 'mer', w: 1800, h: 1100, seed: 56, islands: 1 }, wind: [0, 0.55], goal: 'aneantir',
    budget: 900, cap: 11, foeBudget: 980, unlock: 9 },
  { era: 4, t: 'Rio de Janeiro', y: '1711', place: 'Baie de Guanabara',
    txt: 'Duguay-Trouin force l’entrée de la baie dans le brouillard, sous le feu des forts. Passez !',
    foe: 'espagne', doc: ['ligne_bataille', 'convoi'], map: { kind: 'port', w: 1700, h: 1050, seed: 57 }, wind: [0, 0.45], weather: 'brume', goal: 'aneantir',
    budget: 980, cap: 12, foeBudget: 1000, unlock: 10, forts: [{ x: 900, y: 140, team: 1, guns: 6 }, { x: 900, y: 910, team: 1, guns: 6 }] },
  { era: 4, t: 'Ocracoke', y: '1718', place: 'Caroline du Nord',
    txt: 'Barbe-Noire se cache derrière les bancs de sable d’Ocracoke. Ses sloops passent là où vos navires s’échouent.',
    foe: 'pirate', doc: ['hauts_fonds', 'faux_pavillon'], map: { kind: 'estuaire', w: 1600, h: 1000, seed: 58, shoals: 6 }, wind: [0, 0.4], goal: 'aneantir',
    budget: 860, cap: 12, foeBudget: 900, unlock: 10 },
  { era: 4, t: 'Le cap Lopez', y: '1722', place: 'Golfe de Guinée',
    txt: 'Bartholomew Roberts, le plus redoutable des pirates, a pris quatre cents navires. Sa flotte est au mouillage. Hissez le faux pavillon… ou attaquez de front.',
    foe: 'pirate', doc: ['ramures', 'faux_pavillon'], map: { kind: 'cote', w: 1700, h: 1050, seed: 59 }, wind: [0, 0.5], goal: 'aneantir',
    budget: 1000, cap: 13, foeBudget: 1080, unlock: 10 },
  { era: 4, t: 'Nassau, la république des pirates', y: '1718', place: 'Bahamas',
    txt: 'Le repaire de tous les pirates des Caraïbes : forts, brûlots, et la Revanche de la Reine Anne au centre de la baie. Coulez ou prenez le vaisseau de Barbe-Noire.',
    foe: 'pirate', doc: ['brulot_maracaibo', 'ramures', 'faux_pavillon'], map: { kind: 'port', w: 1900, h: 1200, seed: 60 }, wind: [180, 0.5], goal: 'amiral', boss: 1,
    budget: 1400, cap: 15, foeBudget: 1500, foeFixed: ['qar'], unlock: 10, forts: [{ x: 1700, y: 160, team: 1, guns: 6 }, { x: 1700, y: 1040, team: 1, guns: 6 }], cineAfter: 'pirates_fin' },
];
export const LEVELS_PER_ERA = 10;

// Difficultés : budget ennemi (%), bonus des troupes ennemies.
export const NAV_DIFF = {
  recrue: { n: 'Mousse', foe: 80, vet: 0 },
  capitaine: { n: 'Capitaine', foe: 100, vet: 0 },
  amiral: { n: 'Amiral', foe: 125, vet: 10 },
  legende: { n: 'Légende', foe: 150, vet: 20 },
};

// Postures que le joueur peut donner à chaque navire.
export const STANCES = {
  auto:    { n: 'Libre', icon: '⚔', desc: 'Le capitaine choisit selon son navire.' },
  tir:     { n: 'À distance', icon: '🏹', desc: 'Reste à portée de tir et évite le contact.' },
  abordage:{ n: 'Abordage', icon: '🪝', desc: 'Va au contact et lance les grappins.' },
  eperon:  { n: 'Éperonner', icon: '🐏', desc: 'Cherche le flanc ennemi pour l’éperonner.' },
  tenir:   { n: 'Tenir', icon: '⚓', desc: 'Reste sur place et tire sur ce qui passe.' },
  escorte: { n: 'Escorter', icon: '🛡', desc: 'Reste près du navire amiral ou des navires à protéger.' },
};
export const stanceOf = d => (d.flags.includes('fireship') ? 'auto' : d.weapons.includes('mortier') || d.weapons.includes('catapulte') || d.weapons.includes('trebuchet') ? 'tir'
  : d.ram >= 1 ? 'eperon' : d.grapple && melee(d) > ranged(d) ? 'abordage' : ranged(d) > 0 || d.guns ? 'tir' : 'auto');
export function melee(d) { let n = 0; for (const t in d.troops) if (!TROOPS[t].r || TROOPS[t].r.rg < 60) n += d.troops[t]; return n; }
export function ranged(d) { let n = 0; for (const t in d.troops) if (TROOPS[t].r && TROOPS[t].r.rg >= 60) n += d.troops[t]; return n; }
export const troopCount = d => Object.values(d.troops).reduce((a, b) => a + b, 0);

// Navires du joueur disponibles dans une bataille de campagne.
// Taille réelle dans la simulation : les navires sont plus grands que leurs cotes historiques (len/beam),
// pour que les batailles se voient mieux. Les dessins utilisent les cotes d'origine × VIS (props3d.js), du même ordre.
// Les petits bateaux sont agrandis davantage (×2 pour une barque de 9 m) que les géants (×1,45 pour 120 m),
// sinon les plus grands navires ne tiendraient plus sur les cartes.
export const szOf = len => 1.35 + 14 / (len + 12);
export const SZ = 2;   // agrandissement moyen (formations des bots)
const SIM = {};
export function simDef(type) {
  const d = SHIPS[type]; if (!d) return null;
  const k = szOf(d.len);
  return SIM[type] || (SIM[type] = { ...d, len: d.len * k, beam: d.beam * k, len0: d.len, beam0: d.beam });
}
export function unlockedShips(level) {
  const era = ERAS[level.era];
  // +2 navires au choix par rapport au rythme d'origine (demande de Grégory : plus de diversité dès le début),
  // mais jamais d'arbalétriers vikings avant « L'arbalète venue du Sud ».
  const li = LEVELS.indexOf(level), cross = LEVELS.findIndex(L => L.t.includes('arbalète'));
  let list = ROSTERS[era.civ].slice(0, Math.min(ROSTERS[era.civ].length, level.unlock + 2));
  if (era.civ === 'viking' && li >= 0 && li < cross) list = list.filter(t => !Object.keys(SHIPS[t].troops).some(k => k.startsWith('arbal')));
  // le colosse de l'ère arrive dès la 2e bataille de l'ère (un seul par armée)
  const first = LEVELS.findIndex(L => L.era === level.era);
  const col = ROSTERS[era.civ].filter(t => isColossus(t) && SHIPS[t].civ === era.civ).pop();
  if (li - first >= 1 && col && !list.includes(col)) list.push(col);
  return list;
}

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

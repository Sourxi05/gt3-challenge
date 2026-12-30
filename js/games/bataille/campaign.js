// campaign.js — Mode campagne « La Couronne de Cendre » : niveaux, arbre de compétences et progression.
// Aucune dépendance au DOM : tout se teste avec Node. La progression est sauvegardée par ctx.save('campagne').
// Le récit (personnages, dialogues) est au début du fichier.

import { UNITS, UNIT_ORDER, bossCell } from './rules.js';

// ================================================================================================================
// HISTOIRE : personnages, dialogues, textes des cinématiques
// ================================================================================================================
// Récit de la campagne « La Couronne de Cendre » : personnages, 40 batailles en 4 chapitres, dialogues.
// Données seules (aucune logique) : campaign.js en tire les armées, les budgets et les récompenses.

// Apparence des portraits (modelés par cine3d.js) : peau, cheveux, coiffe, barbe, vêtement.
export const CHARACTERS = {
  narr: { name: 'Chronique', title: 'Récit', look: null },
  bram: { name: 'Bram', title: 'Vieux sergent de la Marche',
    look: { skin: '#e0b48c', hair: '#9a9a9a', style: 'short', beard: '#a8a8a8', head: 'helmet', cloth: '#3d5f8f', trim: '#c9c9c9' } },
  lise: { name: 'Lise', title: 'Éclaireuse',
    look: { skin: '#eac3a0', hair: '#7a4a24', style: 'tail', beard: null, head: 'hood', cloth: '#4f6b3a', trim: '#2f4024' } },
  ysee: { name: 'Ysée', title: 'Héritière d’Aldric', titleLate: 'Reine de Valmorne',
    look: { skin: '#f1cfb4', hair: '#e8c56a', style: 'long', beard: null, head: 'circlet', cloth: '#f2f0ea', trim: '#d9a83a', mood: 'smile', eyes: '#3f7fc0' } },
  anselme: { name: 'Frère Anselme', title: 'Moine archiviste',
    look: { skin: '#d9a982', hair: '#5b4636', style: 'tonsure', beard: null, head: 'none', cloth: '#6b4f33', trim: '#3f2e1d' } },
  varrek: { name: 'Varrek le Gris', title: 'Capitaine mercenaire',
    look: { skin: '#cf9e7a', hair: '#6d6d6d', style: 'short', beard: '#5e5e5e', head: 'scar', cloth: '#6f6f6f', trim: '#3c3c3c', mood: 'stern' } },
  haldane: { name: 'Haldane', title: 'Capitaine du défilé',
    look: { skin: '#e2b896', hair: '#3b2a1e', style: 'short', beard: '#3b2a1e', head: 'helmet', cloth: '#8a2f2f', trim: '#c9c9c9' } },
  ostric: { name: 'Ostric', title: 'Grand maître de l’ordre de Fer',
    look: { skin: '#d8ad8a', hair: '#cfcfcf', style: 'short', beard: '#dedede', head: 'greathelm', cloth: '#4a4f57', trim: '#9aa3ad' } },
  melisende: { name: 'Mélisende', title: 'Baronne d’Aube',
    look: { skin: '#f0c9a8', hair: '#5a1f1f', style: 'long', beard: null, head: 'veil', cloth: '#6a2c7a', trim: '#e0b84a', eyes: '#6a4a2a' } },
  malvoisin: { name: 'Sire Malvoisin', title: 'Chef de la garde noire',
    look: { skin: '#c99872', hair: '#1c1c1c', style: 'short', beard: '#1c1c1c', head: 'helmet', cloth: '#1f2228', trim: '#7d1f1f', mood: 'stern' } },
  corvin: { name: 'Duc Corvin', title: 'Usurpateur du trône',
    look: { skin: '#e3bd9c', hair: '#2a1d14', style: 'short', beard: '#2a1d14', head: 'crown', cloth: '#3a0f1a', trim: '#d4a73a', mood: 'stern' } },
  // Vous : jeune capitaine dans la première partie, vieux connétable trente ans plus tard.
  capitaine: { name: 'Vous', title: 'Capitaine de la Marche d’Ostre, vingt ans',
    look: { skin: '#e6bb94', hair: '#5a3a22', style: 'short', beard: null, head: 'none', cloth: '#2f5f9f', trim: '#d9a83a', mood: 'smile', eyes: '#5a7a4a' } },
  general: { name: 'Vous', title: 'Le vieux connétable, cinquante ans',
    look: { skin: '#d9a982', hair: '#b4b4b4', style: 'short', beard: '#c2c2c2', head: 'scar', cloth: '#1f3555', trim: '#d9a83a', pauldron: true, eyes: '#5a6e80' } },
  // Seconde partie
  reine: { name: 'Ysée', title: 'Reine de Valmorne',
    look: { skin: '#ecc6a8', hair: '#d8bf86', style: 'long', beard: null, head: 'crown', cloth: '#e6e2d8', trim: '#d9a83a', mood: 'smile', eyes: '#3f7fc0' } },
  edda: { name: 'Edda', title: 'Éclaireuse, fille de Lise',
    look: { skin: '#eec7a4', hair: '#9a5a2c', style: 'tail', beard: null, head: 'hood', cloth: '#3f5f45', trim: '#2a3f2e' } },
  aldric: { name: 'Prince Aldric', title: 'Fils de la reine Ysée',
    look: { skin: '#f1cfb4', hair: '#d9b65a', style: 'short', beard: null, head: 'circlet', cloth: '#f2f0ea', trim: '#3d5f8f', mood: 'smile', eyes: '#3f7fc0' } },
  vieuxmoine: { name: 'Frère Anselme', title: 'Chroniqueur du royaume, très âgé',
    look: { skin: '#d6a681', hair: '#e2e2e2', style: 'tonsure', beard: '#dedede', head: 'none', cloth: '#6b4f33', trim: '#3f2e1d' } },
  vorn: { name: 'Ilse Vorn', title: 'Maréchale de Karsk',
    look: { skin: '#efc8a6', hair: '#2b2b2b', style: 'tail', beard: null, head: 'helmet', cloth: '#3a4a3a', trim: '#8f9aa5', mood: 'stern' } },
  skjold: { name: 'Skjold', title: 'Champion de Karsk',
    look: { skin: '#e0b090', hair: '#c46a2a', style: 'short', beard: '#c46a2a', head: 'greathelm', cloth: '#4a3a2a', trim: '#7a7a7a' } },
  ragnvald: { name: 'Ragnvald', title: 'Roi de Karsk',
    look: { skin: '#d8ad8a', hair: '#7a2a14', style: 'short', beard: '#7a2a14', head: 'crown', cloth: '#2c3a2a', trim: '#b0b8c0', mood: 'stern', beardLong: true } },
};

export const CHAPTERS = ['I. La Marche brûle', 'II. Le testament', 'III. Les barons', 'IV. La couronne de cendre',
  'V. Les cendres de Valmorne', 'VI. La reconquête', 'VII. Le royaume de Karsk'];
// Deux parties : la première (chapitres I à IV), puis la seconde, trente ans plus tard (V à VII).
export const PARTS = [{ title: 'Première partie — La Couronne de Cendre', from: 0 }, { title: 'Seconde partie — Le retour du connétable', from: 40 }];

// Armées ennemies : poids des types de troupes.
export const FACTIONS = {
  gris: { name: 'mercenaires de la Compagnie Grise', w: { fantassin: 45, archer: 30, cavalier: 15, piquier: 10 } },
  grisCav: { name: 'cavaliers de la Compagnie Grise', w: { fantassin: 35, cavalier: 45, archer: 20 } },
  traqueurs: { name: 'traqueurs du duc', w: { archer: 45, fantassin: 30, piquier: 15, bouclier: 10 } },
  guet: { name: 'guetteurs de Varrek', w: { tour: 25, archer: 35, fantassin: 30, bouclier: 10 } },
  eclaireurs: { name: 'éclaireurs du duc', w: { fantassin: 35, piquier: 20, archer: 20, cavalier: 15, soigneur: 10 } },
  ducaux: { name: 'soldats du duc', w: { bouclier: 25, fantassin: 25, arbaletrier: 20, archer: 15, piquier: 15 } },
  mur: { name: 'mur de boucliers de Haldane', w: { bouclier: 40, arbaletrier: 30, piquier: 15, archer: 15 } },
  fer: { name: 'chevaliers de l’ordre de Fer', w: { chevalier: 30, cavalier: 25, fantassin: 20, archer: 15, soigneur: 10 } },
  barons: { name: 'armée des barons', w: { fantassin: 25, bouclier: 15, archer: 20, arbaletrier: 10, cavalier: 10, catapulte: 10, soigneur: 10 } },
  ferrand: { name: 'gens du baron de Ferrand', w: { archer: 40, fantassin: 25, bouclier: 15, arbaletrier: 10, cavalier: 10 } },
  siege: { name: 'assiégeants de Ferrand', w: { catapulte: 20, fantassin: 25, bouclier: 20, arbaletrier: 20, archer: 15 } },
  garde: { name: 'garde noire du duc', w: { chevalier: 20, piquier: 20, arbaletrier: 20, archer: 15, soigneur: 15, bouclier: 10 } },
  remparts: { name: 'défenseurs de Valmorne', w: { tour: 15, catapulte: 15, arbaletrier: 25, bouclier: 20, fantassin: 15, soigneur: 10 } },
  karskAvant: { name: 'avant-garde de Karsk', w: { cavalier: 35, fantassin: 30, archer: 25, piquier: 10 } },
  karskLigne: { name: 'régiments de Karsk', w: { fantassin: 25, piquier: 20, bouclier: 20, arbaletrier: 20, archer: 15 } },
  karskCav: { name: 'cavaliers des steppes de Karsk', w: { cavalier: 45, chevalier: 20, archer: 25, soigneur: 10 } },
  karskSiege: { name: 'artillerie de Karsk', w: { catapulte: 20, arbaletrier: 25, bouclier: 25, fantassin: 20, tour: 10 } },
  karskGarde: { name: 'garde royale de Karsk', w: { chevalier: 25, bouclier: 15, arbaletrier: 20, piquier: 15, soigneur: 15, archer: 10 } },
  vorn: { name: 'armée de la maréchale Vorn', w: { chevalier: 15, cavalier: 15, arbaletrier: 20, bouclier: 15, catapulte: 10, soigneur: 10, piquier: 15 } },
  skjold: { name: 'guerriers de Skjold', w: { fantassin: 40, chevalier: 20, cavalier: 20, soigneur: 10, archer: 10 } },
  ragnvald: { name: 'dernière armée de Ragnvald', w: { chevalier: 20, bouclier: 15, piquier: 10, arbaletrier: 20, catapulte: 10, tour: 5, soigneur: 10, archer: 10 } },
  corvin: { name: 'dernière garde de Corvin', w: { chevalier: 20, cavalier: 10, bouclier: 15, piquier: 15, arbaletrier: 15, archer: 10, soigneur: 10, catapulte: 5 } },
};

export const INTRO = [
  ['narr', 'Hiver de l’an 1142. Le roi Aldric de Valmorne meurt sans avoir couronné son héritière.'],
  ['narr', 'Son frère, le duc Corvin, s’empare du trône et lâche ses mercenaires sur les provinces qui refusent de plier.'],
  ['bram', 'Capitaine ! Vous commandez la garde de la Marche d’Ostre, maintenant. Une poignée de soldats, loin de tout… mais ils vous suivront.'],
];

export const EPILOGUE = [
  ['narr', 'Au printemps, Ysée est couronnée dans la cathédrale de Valmorne. Le peuple l’appellera la Reine de Cendre.'],
  ['narr', 'Malvoisin commande sa garde. Haldane a rendu son épée et cultive la terre de ses pères. Frère Anselme écrit cette chronique.'],
  ['ysee', 'Et le capitaine de la Marche d’Ostre, qui n’avait qu’une poignée de soldats au gué des Saules, devient connétable du royaume.'],
];

// Seconde partie : trente ans plus tard.
export const INTRO2 = [
  ['reine', 'Connétable… Trente ans que je ne vous avais pas vu. Vous n’avez pas changé. Enfin, si : vous avez blanchi.'],
  ['general', 'Vous aussi, ma reine. Mais vous n’avez pas fait tout ce chemin pour parler de nos cheveux.'],
  ['reine', 'Karsk a frappé sans prévenir. En dix jours, ils ont pris la moitié du royaume. Valmorne brûle. Mes généraux sont morts ou en fuite.'],
  ['reine', 'Je n’ai plus que vous. Comme la première fois.'],
  ['general', 'Alors comme la première fois, ma reine : donnez-moi une poignée de soldats.'],
];

export const EPILOGUE2 = [
  ['narr', 'L’été de l’an 1174, le traité de Karsk est signé dans la salle du trône de Ragnvald. Karsk devient une province de Valmorne.'],
  ['aldric', 'Mère, le peuple de Karsk attend son nouveau gouverneur. Il demande quelqu’un de juste… et de redoutable.'],
  ['reine', 'J’en connais un. Mais il m’a dit qu’il voulait rentrer chez lui, dans sa vieille tour de la Marche.'],
  ['general', 'Je rentre, ma reine. Si le royaume a encore besoin de moi, vous savez où me trouver.'],
  ['vieuxmoine', 'Ainsi s’achève ma chronique. Le capitaine du gué des Saules est devenu une légende. Et les légendes, dit-on, reviennent toujours.'],
];

// boss : bataille de fin de chapitre, sur une carte dessinée à la main, avec des troupes ennemies placées (fixed).
const STORY = [
  // ---------- Chapitre I ----------
  { t: 'Le gué des Saules', map: 'riviere', f: 'gris',
    pre: [['bram', 'Des mercenaires ont passé le gué cette nuit et pillent les Saules. Ils ne sont qu’une poignée.'],
      ['bram', 'Mettez les fantassins devant et les archers derrière. Ensuite, laissez-les faire : ils savent se battre.']],
    post: [['bram', 'Regardez cette solde : le sceau du duc Corvin. Ce ne sont pas des pillards, Capitaine. Ce sont ses chiens.']] },
  { t: 'Les granges en feu', map: 'plaine', f: 'gris',
    pre: [['bram', 'La Compagnie Grise a mis le feu aux granges de Cendrelle. Les paysans se défendent avec des fourches.'],
      ['bram', 'Chaque victoire remplit le trésor et nous vaut de la gloire. Pensez à renforcer l’armée, au camp.']],
    post: [['bram', 'Les paysans veulent s’enrôler. Avec un peu d’or, on en fera des soldats.']] },
  { t: 'La ferme d’Orvel', map: 'plaine', f: 'grisCav',
    pre: [['lise', 'Je suis Lise, éclaireuse de la Marche. Des cavaliers gris encerclent la ferme d’Orvel, et des réfugiés y sont enfermés.'],
      ['lise', 'Des boucliers ou des piquiers briseront leurs charges. Les archers, eux, ne doivent pas rester seuls.']],
    post: [['ysee', 'Merci, Capitaine. Je suis Ysée, fille du roi Aldric. On me disait morte… mon oncle l’espérait.'],
      ['ysee', 'Je n’ai plus de gardes, plus de château. Je n’ai plus que vous.']] },
  { t: 'Les collines de Brume', map: 'collines', f: 'traqueurs',
    pre: [['ysee', 'Les traqueurs de Corvin me suivent depuis la capitale. Ils tiennent les crêtes.'],
      ['lise', 'D’en haut, une flèche porte plus loin et frappe plus fort. Prenez les hauteurs, ou débordez-les.']],
    post: [['ysee', 'Mon père cachait son testament à l’abbaye de Sombreval. S’il existe encore, la couronne me revient.']] },
  { t: 'Le moulin de Corne', map: 'riviere', f: 'gris',
    pre: [['bram', 'Pour gagner Sombreval, il faut traverser la Corne. Le moulin garde les seuls gués praticables.'],
      ['bram', 'Les mercenaires nous y attendent. On passe en force.']],
    post: [['lise', 'Le meunier dit que Varrek le Gris, leur capitaine, a dressé un camp fortifié au nord.']] },
  { t: 'La lisière noire', map: 'foret', f: 'traqueurs',
    pre: [['lise', 'La forêt ralentit tout le monde et protège des flèches. Ce sera un combat rapproché.'],
      ['ysee', 'Mes gardes me disaient toujours de rester en arrière. Je resterai avec vos archers.']],
    post: [['ysee', 'Vous vous battez bien, Capitaine. Mon père aurait aimé avoir des soldats comme les vôtres.']] },
  { t: 'Le hameau de Vire', map: 'plaine', f: 'grisCav',
    pre: [['bram', 'Varrek fait brûler les villages pour nous affamer. Vire est le prochain sur sa route.'],
      ['bram', 'Chassons-les avant qu’il ne reste que des cendres.']],
    post: [['bram', 'Les gens de Vire nous donnent ce qu’ils ont. Ce n’est pas grand-chose, mais c’est de bon cœur.']] },
  { t: 'Le défilé des Loups', map: 'defile', f: 'traqueurs',
    pre: [['lise', 'Le défilé des Loups ne laisse que quelques passages étroits entre les falaises.'],
      ['lise', 'Qui tient les passages tient la bataille.']],
    post: [['lise', 'Au bout du défilé, on voit les fumées du camp de Varrek.']] },
  { t: 'Les tours de guet', map: 'collines', f: 'guet',
    pre: [['bram', 'Varrek a dressé des tours de guet sur les collines. Elles frappent fort, mais rechargent lentement.'],
      ['bram', 'Il faut les approcher vite, ou les écraser de loin.']],
    post: [['bram', 'Plus rien entre nous et son camp. Reposez les hommes, Capitaine : demain sera dur.']] },
  { t: 'Le camp de Varrek', map: 'camp', f: 'gris', boss: true,
    fixed: [['tour', 18, 4], ['tour', 18, 13], ['archer', 19, 2], ['archer', 20, 2], ['archer', 19, 15], ['archer', 20, 15],
      ['fantassin', 17, 8], ['fantassin', 17, 9], ['cavalier', 21, 8], ['cavalier', 21, 9]],
    pre: [['varrek', 'Alors c’est toi, le capitaine qui joue au héros ? Corvin paie bien pour ta tête. Et plus encore pour celle de la petite.'],
      ['ysee', 'Varrek, tu as brûlé des villages entiers. Rends-toi, et tu seras jugé.'],
      ['varrek', 'Viens donc me chercher derrière ma palissade. Mes tours t’attendent aux trois passages.']],
    post: [['varrek', 'Tu… n’étais pas censé gagner.'],
      ['ysee', 'La Compagnie Grise n’est plus. En route pour Sombreval.']] },

  // ---------- Chapitre II ----------
  { t: 'La forêt de Sombreval', map: 'foret', f: 'eclaireurs',
    pre: [['lise', 'Les bois de Sombreval grouillent d’éclaireurs du duc. Ils savent où nous allons.'],
      ['ysee', 'Alors allons-y plus vite qu’eux.']],
    post: [['anselme', 'Je suis frère Anselme, l’archiviste. Entrez vite : ces murs ne vous protégeront pas longtemps.']] },
  { t: 'Les ruines de Saint-Aubin', map: 'collines', f: 'ducaux',
    pre: [['anselme', 'Le testament n’est plus ici. Je l’ai caché dans les ruines de Saint-Aubin quand les soldats du duc sont venus.'],
      ['bram', 'Et les soldats du duc y sont aussi, j’imagine.']],
    post: [['anselme', 'Le voici. Scellé de la main d’Aldric : il désigne Ysée comme reine.']] },
  { t: 'L’abbaye assiégée', map: 'plaine', f: 'eclaireurs',
    pre: [['lise', 'Une colonne du duc encercle l’abbaye. Ils veulent le parchemin, et le frère avec.'],
      ['anselme', 'Ne laissez pas brûler la bibliothèque, je vous en supplie. Mille ans de mémoire dorment là.']],
    post: [['anselme', 'Je viens avec vous. Le conseil des barons ne croira qu’un témoin.']] },
  { t: 'Le gué des Moines', map: 'riviere', f: 'ducaux',
    pre: [['bram', 'La rivière est en crue. Seuls les gués des moines sont praticables, et le duc les garde.'],
      ['bram', 'Des arbalétriers, Capitaine. Leurs carreaux percent même les boucliers.']],
    post: [['lise', 'Un prisonnier parle d’un certain capitaine Haldane, qui garde le défilé du Corbeau.']] },
  { t: 'Le défilé du Corbeau', map: 'defile', f: 'mur',
    pre: [['haldane', 'Je suis Haldane, capitaine du roi… du duc. J’obéis aux ordres.'],
      ['haldane', 'Personne ne passera ce défilé. Mon mur de boucliers n’a jamais cédé.']],
    post: [['haldane', 'J’ai servi Aldric vingt ans. Si ce testament est vrai… alors j’ai servi un traître.'],
      ['haldane', 'Méfiez-vous du pont de Lisière : Corvin y a envoyé l’ordre de Fer.']] },
  { t: 'La route des Sauniers', map: 'plaine', f: 'ducaux',
    pre: [['ysee', 'Haldane nous a laissé ses cartes. La route des Sauniers est la plus courte, mais elle est gardée.'],
      ['bram', 'Une bataille rangée, en terrain plat. Pas de surprise : la meilleure armée gagne.']],
    post: [['ysee', 'Les villages que nous traversons se mettent à genoux. Je ne veux pas de ça. Je veux qu’ils se relèvent.']] },
  { t: 'Les marais de Brenne', map: 'riviere', f: 'fer',
    pre: [['lise', 'Les marais de Brenne. L’eau ne laisse que quelques passages, et des chevaliers de l’ordre de Fer patrouillent.'],
      ['lise', 'Gardez des piquiers en première ligne : ils triplent leurs dégâts contre les cavaliers.']],
    post: [['bram', 'Leurs armures sont épaisses, mais ils tombent comme les autres.']] },
  { t: 'Le bois des Pendus', map: 'foret', f: 'fer',
    pre: [['anselme', 'On dit que le bois des Pendus est maudit. Je dis surtout qu’il est plein de soldats.'],
      ['ysee', 'Priez si vous voulez, frère Anselme. Nous, nous avançons.']],
    post: [['anselme', 'Les herbes de ce bois soignent bien. Je vais en apprendre l’usage à vos soigneurs.']] },
  { t: 'La rive de Lisière', map: 'riviere', f: 'fer',
    pre: [['lise', 'L’avant-garde de l’ordre tient la rive. Le pont est juste derrière.'],
      ['bram', 'Si on prend la rive, on voit le pont. Si on le voit, on peut le prendre.']],
    post: [['lise', 'Le grand maître Ostric garde le pont en personne. Deux tours, et ses meilleurs chevaliers.']] },
  { t: 'Le pont de Lisière', map: 'pont', f: 'fer', boss: true,
    fixed: [['tour', 15, 7], ['tour', 15, 10], ['chevalier', 17, 8], ['chevalier', 17, 9], ['chevalier', 18, 8],
      ['archer', 19, 4], ['archer', 20, 4], ['archer', 19, 13], ['archer', 20, 13]],
    pre: [['ostric', 'L’ordre de Fer ne recule jamais. Le duc nous a payés, et notre parole vaut de l’or.'],
      ['ysee', 'Votre parole a été achetée par un assassin, grand maître.'],
      ['ostric', 'Alors que le fer en décide. Le pont est à moi, et les gués sont sous mes flèches.']],
    post: [['ostric', 'Le fer… a décidé. L’ordre se retire. Que Dieu juge le duc.'],
      ['anselme', 'Le conseil des barons accepte enfin de nous entendre.']] },

  // ---------- Chapitre III ----------
  { t: 'Le conseil trahi', map: 'plaine', f: 'barons',
    pre: [['ysee', 'Les barons ont accepté de lire le testament. Le rendez-vous est à la croix d’Aube.'],
      ['lise', 'Capitaine… il n’y a qu’un seul baron au rendez-vous. Et des soldats tout autour.']],
    post: [['melisende', 'Je suis Mélisende, baronne d’Aube. Les autres vous ont vendus à Corvin. Moi, je suis venue seule. Comptez sur mes gens.']] },
  { t: 'Les vignes d’Aube', map: 'collines', f: 'ferrand',
    pre: [['melisende', 'Le baron de Ferrand pille mes vignes pour me punir de vous aider. Ses archers tiennent les coteaux.'],
      ['melisende', 'Délogez-les, et Aube vous ouvrira ses greniers.']],
    post: [['melisende', 'Mes greniers sont à vous, ma reine.']] },
  { t: 'Le siège de Castel-Aube', map: 'defile', f: 'siege',
    pre: [['melisende', 'Ferrand assiège mon château avec des catapultes. Les murailles ne tiendront pas trois jours.'],
      ['bram', 'Une catapulte ne tire pas de près. Allons leur rendre visite.']],
    post: [['melisende', 'Castel-Aube tient encore. Grâce à vous.']] },
  { t: 'La plaine des Barons', map: 'plaine', f: 'barons',
    pre: [['lise', 'Trois barons ont réuni leurs troupes en rase campagne. Pas de relief pour se cacher.'],
      ['ysee', 'Tant mieux. Qu’ils voient bien qui ils combattent.']],
    post: [['ysee', 'Deux barons se sont rendus. Je leur ai laissé leurs terres : il faudra des alliés, après la guerre.']] },
  { t: 'Les mines de Fer-Noir', map: 'defile', f: 'ducaux',
    pre: [['anselme', 'Les mines de Fer-Noir forgent les armures de Corvin. Sans elles, son armée s’usera.'],
      ['bram', 'Les galeries ne laissent que des passages étroits. Attention aux arbalétriers.']],
    post: [['bram', 'Les forges sont éteintes. Le duc va le sentir.']] },
  { t: 'Le lac gelé', map: 'vierge', f: 'fer', bm: 0.9,
    pre: [['lise', 'Le lac est gelé, plat comme une table. Aucun abri, aucune ruse possible.'],
      ['ysee', 'Alors seule la stratégie comptera.']],
    post: [['lise', 'La glace a tenu. Leurs chevaliers, beaucoup moins.']] },
  { t: 'La forêt des Chasseurs', map: 'foret', f: 'ferrand',
    pre: [['melisende', 'Ferrand s’est réfugié dans sa forêt de chasse. Ses archers connaissent chaque arbre.'],
      ['melisende', 'Il a fait tuer mon frère. Je veux le voir à genoux.']],
    post: [['melisende', 'Ferrand est pris. Il sera jugé, comme le veut votre reine. Pas pendu… pas encore.']] },
  { t: 'Les terrasses de Valcour', map: 'collines', f: 'garde',
    pre: [['lise', 'Les terrasses de Valcour dominent la route du col. La garde noire y a posté des tireurs.'],
      ['bram', 'La garde noire… Les meilleurs soldats du royaume, Capitaine.']],
    post: [['bram', 'Les meilleurs, peut-être. Mais pas aujourd’hui.']] },
  { t: 'Le camp des Veilleurs', map: 'collines', f: 'garde',
    pre: [['ysee', 'Au-delà de ce camp, le col des Veilleurs. Au-delà du col, Valmorne.'],
      ['lise', 'Ils ont des soigneurs. Frappez fort et vite, sinon leurs blessés se relèveront.']],
    post: [['lise', 'Sire Malvoisin, le chef de la garde noire, tient le col lui-même.']] },
  { t: 'Le col des Veilleurs', map: 'col', f: 'garde', boss: true,
    fixed: [['arbaletrier', 19, 6], ['arbaletrier', 19, 7], ['arbaletrier', 19, 10], ['arbaletrier', 19, 11],
      ['piquier', 16, 7], ['piquier', 16, 8], ['piquier', 16, 9], ['piquier', 16, 10],
      ['chevalier', 21, 8], ['chevalier', 21, 9], ['soigneur', 22, 8], ['soigneur', 22, 9]],
    pre: [['malvoisin', 'Je suis Malvoisin. J’ai servi trois rois et j’en ai enterré deux.'],
      ['malvoisin', 'Le col est à moi. Vos soldats devront monter. Les miens n’auront qu’à attendre.'],
      ['bram', 'Ils tiennent les hauteurs, et il n’y a qu’un passage. Il nous faudra des troupes solides… et du courage.']],
    post: [['malvoisin', 'Bien joué. Je n’ai plus de roi à servir. Si votre reine veut une épée, elle a la mienne.'],
      ['ysee', 'J’en ai besoin, Malvoisin. Valmorne nous attend.']] },

  // ---------- Chapitre IV ----------
  { t: 'Les faubourgs en flammes', map: 'plaine', f: 'ducaux',
    pre: [['lise', 'Corvin fait brûler ses propres faubourgs pour nous priver d’abri.'],
      ['ysee', 'Ce sont mes gens qui brûlent. Vite, Capitaine.']],
    post: [['ysee', 'Faites éteindre les feux. Nous ne sommes pas venus conquérir une ville en cendres.']] },
  { t: 'Le pont des Tanneurs', map: 'riviere', f: 'ducaux',
    pre: [['bram', 'La Valme coupe la ville en deux. Le pont des Tanneurs est le seul encore debout.'],
      ['lise', 'Il y a des arbalétriers sur chaque rive.']],
    post: [['bram', 'Le pont est à nous. Les gens sortent des maisons pour nous regarder passer.']] },
  { t: 'Les jardins du Palais', map: 'foret', f: 'garde',
    pre: [['anselme', 'Les jardins du palais d’été. Aldric y lisait, quand il était enfant.'],
      ['lise', 'Aujourd’hui, la garde noire s’y cache.']],
    post: [['anselme', 'Le banc de pierre est toujours là. La princesse s’y est assise un moment, sans rien dire.']] },
  { t: 'Le quartier des Remparts', map: 'defile', f: 'remparts',
    pre: [['malvoisin', 'Je connais ces ruelles. Les remparts ne laissent que quelques passages : tenez-les, et la ville est à vous.'],
      ['bram', 'Et s’ils les tiennent avant nous ?'],
      ['malvoisin', 'Alors il faudra les leur prendre.']],
    post: [['malvoisin', 'Le quartier est tombé. La porte Saint-Rémi est la prochaine.']] },
  { t: 'La porte Saint-Rémi', map: 'defile', f: 'remparts',
    pre: [['haldane', 'Capitaine. Je suis revenu avec cinquante hommes. Laissez-moi racheter mes fautes.'],
      ['haldane', 'Des tours gardent la porte. Leur faiblesse : elles rechargent lentement. Il faut arriver entre deux tirs.']],
    post: [['haldane', 'La porte est ouverte. Ma dette n’est pas payée, mais c’est un début.']] },
  { t: 'Les murs de Valmorne', map: 'collines', f: 'remparts',
    pre: [['lise', 'Les grands murs. Catapultes, tours, arbalétriers : tout ce qui reste à Corvin est là.'],
      ['ysee', 'Après ces murs, il n’y a plus que lui.']],
    post: [['lise', 'Les murs sont tombés. Corvin s’est retranché entre la cathédrale et la citadelle.']] },
  { t: 'La cathédrale', map: 'vierge', f: 'garde',
    pre: [['anselme', 'Corvin a fait de la cathédrale une caserne. C’est là que les rois sont couronnés.'],
      ['anselme', 'Je vous en supplie, Capitaine : gagnez vite.']],
    post: [['anselme', 'La nef est intacte. Ysée y sera couronnée, quand tout sera fini.']] },
  { t: 'La place d’armes', map: 'plaine', f: 'corvin',
    pre: [['bram', 'La place d’armes. Les derniers régiments de Corvin s’y rassemblent.'],
      ['bram', 'Quarante ans que je suis soldat, Capitaine. Je n’ai jamais vu une armée comme la nôtre.']],
    post: [['bram', 'Il ne reste que la citadelle.']] },
  { t: 'Le chemin de ronde', map: 'defile', f: 'garde',
    pre: [['malvoisin', 'Le chemin de ronde mène à la cour de la citadelle. Mes anciens frères d’armes le gardent.'],
      ['malvoisin', 'Ils ne se rendront pas. À leur place, je ne l’aurais pas fait non plus.']],
    post: [['ysee', 'Demain, nous entrons dans la citadelle. Dormez, Capitaine. Cette nuit, c’est moi qui veille.']] },
  { t: 'La citadelle', map: 'citadelle', f: 'corvin', boss: true, bm: 0.82,
    fixed: [['tour', 17, 3], ['tour', 17, 14], ['catapulte', 22, 3], ['catapulte', 22, 14],
      ['arbaletrier', 19, 6], ['arbaletrier', 20, 6], ['arbaletrier', 19, 11], ['arbaletrier', 20, 11],
      ['chevalier', 17, 8], ['chevalier', 17, 9], ['bouclier', 16, 4], ['bouclier', 16, 13], ['soigneur', 21, 8]],
    pre: [['corvin', 'Ma nièce. Tu as survécu, tu as trouvé ce parchemin, tu as acheté des barons. Bravo.'],
      ['corvin', 'Mais une couronne ne se donne pas. Elle se prend. Viens la prendre, si tu peux passer mes portes.'],
      ['ysee', 'Je ne viens pas prendre une couronne, mon oncle. Je viens rendre la justice.']],
    post: [['corvin', '… Je me rends.'],
      ['ysee', 'Tu seras jugé devant les barons, selon la loi de mon père. Pas par l’épée.']] },

  // =================== SECONDE PARTIE : trente ans plus tard ===================
  // ---------- Chapitre V ----------
  { t: 'La tour de la Marche', map: 'plaine', f: 'karskAvant',
    pre: [['edda', 'Connétable ! Des cavaliers de Karsk ont suivi la reine. Ils encerclent votre tour.'],
      ['general', 'Alors ils vont découvrir pourquoi on m’appelait le capitaine du gué des Saules.']],
    post: [['edda', 'Je suis Edda, fille de Lise. Ma mère disait que vous étiez le meilleur. Elle ne mentait jamais.'],
      ['general', 'Lise… Elle me manque. Dites-moi tout ce que vous savez sur l’ennemi.']] },
  { t: 'Le gué des Saules, encore', map: 'riviere', f: 'karskAvant',
    pre: [['general', 'Le gué des Saules. C’est ici que tout a commencé, il y a trente ans.'],
      ['edda', 'L’avant-garde de Karsk le traverse en ce moment même.']],
    post: [['general', 'Le gué tient toujours. Il tiendra encore longtemps.']] },
  { t: 'Les villages brûlés', map: 'plaine', f: 'karskLigne',
    pre: [['reine', 'Ils brûlent tout sur leur passage, comme la Compagnie Grise autrefois. En pire.'],
      ['general', 'La Compagnie Grise a fini dans la boue. Ceux-là finiront pareil.']],
    post: [['reine', 'Les survivants veulent se battre. Il y a même des vieux soldats de la première guerre parmi eux.']] },
  { t: 'Le pont de Cendrelle', map: 'riviere', f: 'karskLigne',
    pre: [['aldric', 'Je suis Aldric, fils de la reine. Ma mère m’a parlé de vous toute mon enfance.'],
      ['aldric', 'Laissez-moi combattre à vos côtés, Connétable. Le pont de Cendrelle est tenu par leurs arbalétriers.']],
    post: [['aldric', 'J’ai eu peur. Vous, non. Comment faites-vous ?'],
      ['general', 'J’ai eu peur à chaque bataille, prince. On apprend seulement à ne pas le montrer.']] },
  { t: 'Les collines de Brume', map: 'collines', f: 'karskCav',
    pre: [['edda', 'Les cavaliers des steppes tiennent les collines de Brume. Ils sont rapides, et ils frappent fort.'],
      ['general', 'Des piquiers, Edda. Toujours des piquiers contre la cavalerie.']],
    post: [['edda', 'Les collines sont libres. Depuis le sommet, on voit Valmorne… ou ce qu’il en reste.']] },
  { t: 'L’abbaye de Sombreval', map: 'foret', f: 'karskLigne',
    pre: [['vieuxmoine', 'Connétable ! Vous êtes vivant ! Karsk a fait de mon abbaye une caserne. Mes livres… mes chroniques…'],
      ['general', 'Frère Anselme ! Gardez votre plume prête. Vous allez avoir de quoi écrire.']],
    post: [['vieuxmoine', 'Les chroniques sont sauves. Et j’ai commencé un nouveau chapitre : le retour du connétable.']] },
  { t: 'Les remparts éventrés', map: 'defile', f: 'karskSiege',
    pre: [['reine', 'Les murs de Valmorne sont éventrés. L’artillerie de Karsk tire encore sur la ville.'],
      ['general', 'Une catapulte ne tire pas de près. Bram me l’a appris. Allons leur rendre visite.']],
    post: [['reine', 'Les catapultes se taisent enfin. Le silence fait presque peur.']] },
  { t: 'Les faubourgs en ruine', map: 'plaine', f: 'karskLigne',
    pre: [['edda', 'Les faubourgs sont en ruine. Karsk s’y est retranché maison par maison.'],
      ['aldric', 'Je connais chaque rue. J’y ai grandi. Laissez-moi guider l’avant-garde.']],
    post: [['aldric', 'Ma maison n’existe plus. Mais les gens sortent des caves pour nous acclamer.']] },
  { t: 'Le lac gelé', map: 'vierge', f: 'karskCav', bm: 0.95,
    pre: [['edda', 'La maréchale Vorn rassemble ses cavaliers sur le lac gelé. Aucun abri, aucune ruse.'],
      ['general', 'Il y a trente ans, j’ai gagné sur cette glace. Elle s’en souvient peut-être.']],
    post: [['edda', 'La maréchale a reculé jusqu’à son camp, devant la citadelle. C’est elle qui a brûlé Valmorne.']] },
  { t: 'Le camp de la maréchale', map: 'camp', f: 'vorn', boss: true, bm: 0.8,
    fixed: [['tour', 18, 4], ['tour', 18, 13], ['arbaletrier', 19, 2], ['arbaletrier', 20, 2], ['arbaletrier', 19, 15], ['arbaletrier', 20, 15],
      ['chevalier', 17, 8], ['chevalier', 17, 9], ['catapulte', 22, 8], ['catapulte', 22, 9], ['soigneur', 21, 7], ['soigneur', 21, 10]],
    pre: [['vorn', 'Le fameux connétable. On m’avait dit que vous étiez mort de vieillesse dans votre tour.'],
      ['general', 'On vous a mal renseignée, maréchale. Je suis seulement un peu en retard.'],
      ['vorn', 'Mes tours tiennent les trois passages. Venez donc vous briser dessus, vieillard.']],
    post: [['vorn', 'Impossible… Ragnvald m’avait promis une guerre de dix jours.'],
      ['reine', 'Valmorne est libre. Ilse Vorn, tu seras jugée. Connétable… merci. Encore une fois.']] },

  // ---------- Chapitre VI ----------
  { t: 'La route de l’Est', map: 'plaine', f: 'karskAvant',
    pre: [['general', 'Valmorne est libre, mais Karsk tient encore toutes les provinces de l’Est.'],
      ['reine', 'Rendez-les-moi, Connétable. Toutes.']],
    post: [['edda', 'La route de l’Est est ouverte. Les villages hissent nos bannières à notre passage.']] },
  { t: 'Le marais d’Aube', map: 'riviere', f: 'karskLigne',
    pre: [['edda', 'La baronne Mélisende est morte l’an dernier. Ses terres d’Aube sont aux mains de Karsk.'],
      ['general', 'Mélisende m’a ouvert ses greniers quand je n’avais rien. Je lui dois bien ça.']],
    post: [['reine', 'Aube est libre. Les gens de Mélisende rejoignent l’armée.']] },
  { t: 'Les vignes d’Aube', map: 'collines', f: 'karskLigne',
    pre: [['edda', 'Les archers de Karsk tiennent les coteaux, exactement comme ceux de Ferrand autrefois.'],
      ['general', 'Les hauteurs, Edda. D’en haut, une flèche porte plus loin.']],
    post: [['edda', 'Ma mère m’a raconté ce combat. Je n’imaginais pas que je le revivrais.']] },
  { t: 'La forge de Fer-Noir', map: 'defile', f: 'karskSiege',
    pre: [['aldric', 'Karsk a rallumé les forges de Fer-Noir pour fabriquer ses armures.'],
      ['general', 'Alors nous allons les éteindre une seconde fois.']],
    post: [['aldric', 'Les forges sont froides. Sans armures neuves, leurs chevaliers vont s’user.']] },
  { t: 'La forêt des Chasseurs', map: 'foret', f: 'karskCav',
    pre: [['edda', 'Des éclaireurs de Karsk se cachent dans la forêt des Chasseurs. Ils surveillent nos mouvements.'],
      ['general', 'Une forêt cache aussi bien nos soldats que les leurs. Avançons prudemment.']],
    post: [['edda', 'Plus aucun éclaireur. Ragnvald est aveugle, maintenant.']] },
  { t: 'Les terrasses de Valcour', map: 'collines', f: 'karskGarde',
    pre: [['aldric', 'La garde royale de Karsk tient les terrasses de Valcour. Ce sont leurs meilleurs soldats.'],
      ['general', 'J’ai déjà battu les meilleurs soldats d’un royaume, ici même. Il y a trente ans.']],
    post: [['aldric', 'Mère dit que vous êtes une légende. Je commence à la croire.']] },
  { t: 'Le col des Veilleurs', map: 'collines', f: 'karskGarde',
    pre: [['edda', 'Le col des Veilleurs. Au-delà, la frontière, puis le royaume de Karsk.'],
      ['general', 'Malvoisin tenait ce col contre moi, autrefois. Il disait que les défenseurs n’ont qu’à attendre.']],
    post: [['general', 'Malvoisin serait fier de nous. Paix à son âme.']] },
  { t: 'La plaine des Barons', map: 'plaine', f: 'karskLigne',
    pre: [['reine', 'Karsk a réuni ses régiments dans la plaine des Barons. Ils veulent nous arrêter avant la frontière.'],
      ['general', 'Rase campagne. Pas de relief pour se cacher. Tant mieux.']],
    post: [['reine', 'Les provinces de l’Est sont libres. Valmorne retrouve ses frontières d’avant la guerre.']] },
  { t: 'La rive de la Karse', map: 'riviere', f: 'karskAvant',
    pre: [['edda', 'La Karse marque la frontière. Sur l’autre rive, c’est Karsk.'],
      ['aldric', 'Mère hésite à franchir le fleuve. Elle dit qu’on a déjà repris notre royaume.'],
      ['general', 'Si nous nous arrêtons ici, Ragnvald reviendra dans dix ans. Il faut finir cette guerre.']],
    post: [['edda', 'Le pont de la frontière est gardé par Skjold, le champion de Karsk. On dit qu’il n’a jamais perdu.']] },
  { t: 'Le pont de la frontière', map: 'pont', f: 'skjold', boss: true, bm: 0.9,
    fixed: [['tour', 15, 7], ['tour', 15, 10], ['chevalier', 17, 8], ['chevalier', 17, 9], ['chevalier', 18, 8], ['chevalier', 18, 9],
      ['archer', 19, 4], ['archer', 20, 4], ['archer', 19, 13], ['archer', 20, 13], ['fantassin', 16, 2], ['fantassin', 16, 15],
      ['soigneur', 21, 8], ['soigneur', 21, 9]],
    pre: [['skjold', 'Le vieux connétable ! Je rêvais de te rencontrer. Mon père me racontait tes batailles.'],
      ['general', 'Ton père avait de bonnes histoires. Celle-ci ne finira pas comme tu le crois.'],
      ['skjold', 'Le pont est à moi. Personne ne l’a jamais traversé contre ma volonté.']],
    post: [['skjold', 'Tu es plus fort que les histoires de mon père… Je dépose les armes.'],
      ['reine', 'Le pont est à nous. Connétable, la décision est prise : nous entrons dans Karsk.']] },

  // ---------- Chapitre VII ----------
  { t: 'Les avant-postes de Karsk', map: 'plaine', f: 'karskAvant',
    pre: [['general', 'Nous voici en Karsk. Ce pays n’a jamais été envahi. Ses soldats vont se battre comme des loups.'],
      ['edda', 'Les avant-postes sont gardés par des cavaliers. Ils vont prévenir la capitale.']],
    post: [['edda', 'Trop tard pour eux : leurs messagers ne sont jamais arrivés.']] },
  { t: 'Les plaines de Karsk', map: 'plaine', f: 'karskCav',
    pre: [['aldric', 'Des plaines à perte de vue. Le pays des cavaliers.'],
      ['general', 'Serrez les rangs, prince. Ici, la cavalerie est chez elle.']],
    post: [['aldric', 'Leurs cavaliers ont fui vers les montagnes. Ragnvald rassemble tout ce qu’il lui reste.']] },
  { t: 'Le fleuve de fer', map: 'riviere', f: 'karskLigne',
    pre: [['edda', 'Le fleuve de fer, qu’ils appellent ainsi à cause des mines. Leurs arbalétriers gardent chaque gué.'],
      ['general', 'Un gué se prend toujours. Il suffit de savoir où frapper.']],
    post: [['edda', 'Le fleuve est franchi. Les villages de Karsk nous regardent passer sans un mot.']] },
  { t: 'Les forêts du Nord', map: 'foret', f: 'karskGarde',
    pre: [['aldric', 'Les forêts du Nord. La garde royale nous y attend.'],
      ['general', 'Pas d’imprudence, prince. Dans une forêt, on ne voit pas venir le coup.']],
    post: [['aldric', 'Vous m’avez sauvé la vie aujourd’hui, Connétable.'],
      ['general', 'Et vous la mienne, hier. Nous sommes quittes.']] },
  { t: 'Les mines de Karsk', map: 'defile', f: 'karskSiege',
    pre: [['edda', 'Les mines de Karsk fournissent le fer de tout leur royaume. Ils les défendront jusqu’au dernier.'],
      ['general', 'Des passages étroits. Des boucliers devant, des arbalétriers derrière.']],
    post: [['reine', 'Ragnvald m’a envoyé un messager. Il propose une trêve.'],
      ['general', 'Une trêve, pour reconstruire son armée. Non, ma reine. Pas cette fois.']] },
  { t: 'Le défilé des Loups', map: 'defile', f: 'karskGarde',
    pre: [['edda', 'Le défilé des Loups est la seule route vers la capitale. Ils l’ont fortifié.'],
      ['aldric', 'Il nous faudra du temps pour passer.'],
      ['general', 'Nous en avons, prince. Eux, non.']],
    post: [['edda', 'Le défilé est à nous. La capitale est à trois jours de marche.']] },
  { t: 'Les collines du Roi', map: 'collines', f: 'ragnvald',
    pre: [['ragnvald', 'Je suis Ragnvald, roi de Karsk. Vieil homme, rentre chez toi. Il est encore temps.'],
      ['general', 'J’étais chez moi, Ragnvald. C’est toi qui es venu me chercher.']],
    post: [['ragnvald', 'Tu gagnes une bataille. Pas la guerre. Mes murs n’ont jamais été pris.']] },
  { t: 'Les faubourgs de Karsk', map: 'plaine', f: 'karskLigne',
    pre: [['reine', 'Les faubourgs de Karsk. Je ne veux pas qu’on brûle leurs maisons comme ils ont brûlé les nôtres.'],
      ['general', 'Vous avez ma parole, ma reine. Nous ne sommes pas eux.']],
    post: [['vieuxmoine', 'Les gens de Karsk n’en reviennent pas : nos soldats paient ce qu’ils prennent. Ils n’avaient jamais vu ça.']] },
  { t: 'Les murs de Karsk', map: 'collines', f: 'karskSiege',
    pre: [['edda', 'Les grands murs de Karsk. Catapultes, tours, arbalétriers : tout ce qu’il reste au roi est là.'],
      ['general', 'Après ces murs, il n’y a plus que lui.']],
    post: [['edda', 'Les murs sont tombés. Ragnvald s’est retranché dans sa citadelle avec sa dernière armée.']] },
  { t: 'La citadelle de Karsk', map: 'citadelle', f: 'ragnvald', boss: true, bm: 0.88,
    fixed: [['tour', 17, 3], ['tour', 17, 14], ['catapulte', 22, 3], ['catapulte', 22, 14],
      ['arbaletrier', 19, 6], ['arbaletrier', 20, 6], ['arbaletrier', 19, 11], ['arbaletrier', 20, 11],
      ['chevalier', 17, 8], ['chevalier', 17, 9], ['chevalier', 18, 8], ['chevalier', 18, 9], ['bouclier', 16, 4], ['bouclier', 16, 13],
      ['soigneur', 21, 8], ['soigneur', 22, 9], ['catapulte', 21, 6], ['catapulte', 21, 11]],
    pre: [['ragnvald', 'Tu as traversé mon royaume, vieillard. Personne n’avait jamais fait ça.'],
      ['ragnvald', 'Mais ma citadelle n’est jamais tombée. Elle ne tombera pas aujourd’hui.'],
      ['general', 'Il y a trente ans, un autre usurpateur m’a dit la même chose, derrière d’autres murs. Il s’est rendu.']],
    post: [['ragnvald', '… Je me rends. Que ta reine décide de mon sort.'],
      ['reine', 'Tu seras jugé selon la loi, Ragnvald. Pas par l’épée. Chez nous, c’est ainsi.']] },
];

// ---------- Cinématiques ----------
// Chaque scène : un décor peint (bg, time), des effets animés (fx), des personnages (who : [clé, côté g/c/d]),
// une armée (army : clash, victory, march), ou la carte des royaumes (map : [part de Karsk au début, à la fin]).
// Les sous-titres (text) défilent un par un.
export const CINEMAS = {
  prologue: { title: 'Prologue', scenes: [
    { bg: 'castle', time: 'night', fx: ['stars'], text: ['Hiver de l’an 1142. Au château de Valmorne, le vieux roi Aldric vient de mourir.'] },
    { bg: 'hall', time: 'night', d: [14.6], text: ['Avant même ses funérailles, son frère, le duc Corvin, pose la couronne sur sa propre tête.'] },
    { bg: 'field', time: 'dusk', fx: ['smoke', 'embers'], d: [8.8], text: ['Dans les provinces, ses mercenaires brûlent les villages qui refusent de plier.'] },
    { bg: 'tower', time: 'dawn', fx: ['rays'], d: [7.2, 6.4], text: ['À la Marche d’Ostre, au bout du royaume, un jeune capitaine de vingt ans reçoit son premier commandement.',
      'Une vieille tour, une poignée de soldats, et beaucoup d’espoir. Ce capitaine, c’est vous.'] },
  ] },
  rencontre: { title: 'La princesse', scenes: [
    { bg: 'field', time: 'dawn', fx: ['smoke'], who: [['capitaine', 'g'], ['ysee', 'd']], d: [6, 6], text: ['Dans la ferme d’Orvel, vous trouvez une jeune femme que tout le royaume croyait morte.',
      'Ysée, fille du roi Aldric. L’héritière du trône.'] },
    { bg: 'camp', time: 'night', fx: ['stars'], who: [['capitaine', 'c']], d: [5.6, 6.4], text: ['Ce soir-là, autour du feu, vous lui jurez fidélité.',
      'Vous l’aiderez à reprendre son royaume. Ou vous mourrez en essayant.'] },
  ] },
  varrek: { title: 'La fin de la Compagnie Grise', scenes: [
    { bg: 'field', time: 'dusk', army: 'clash', fx: ['smoke'], who: [['varrek', 'd']], d: [9.6], text: ['Au camp de Varrek, la Compagnie Grise livre son dernier combat.'] },
    { bg: 'camp', time: 'dawn', fx: ['banners'], who: [['ysee', 'c']], d: [5.4, 5.8], text: ['Les mercenaires de Corvin sont dispersés. La Marche d’Ostre est libre.',
      'Pour la première fois, des villageois viennent s’enrôler sous votre bannière.'] },
  ] },
  testament: { title: 'Le testament', scenes: [
    { bg: 'field', time: 'day', army: 'clash', d: [9.6], text: ['Au pont de Lisière, les chevaliers de l’ordre de Fer plient enfin.'] },
    { bg: 'hall', time: 'dusk', fx: ['rays'], who: [['anselme', 'g'], ['ysee', 'd']], d: [6.6, 6.2], text: ['À l’abbaye de Sombreval, frère Anselme lit à voix haute le testament du roi Aldric.',
      'Ysée est l’héritière légitime. Ce n’est plus une rébellion : c’est une reconquête.'] },
  ] },
  col: { title: 'Le col des Veilleurs', scenes: [
    { bg: 'field', time: 'dawn', army: 'clash', fx: ['snow'], d: [9.6], text: ['Au col des Veilleurs, la garde noire tombe dans la neige.'] },
    { bg: 'field', time: 'dawn', army: 'march', fx: ['snow'], who: [['capitaine', 'g'], ['malvoisin', 'd']], d: [6.6, 5.6], text: ['Sire Malvoisin met un genou à terre et offre son épée à Ysée.',
      'Au loin, dans la vallée, on aperçoit les toits de Valmorne.'] },
  ] },
  sacre: { title: 'Le connétable', scenes: [
    { bg: 'castle', time: 'dawn', army: 'victory', fx: ['smoke'], d: [8.6], text: ['La citadelle est tombée. Le duc Corvin s’est rendu.'] },
    { bg: 'hall', time: 'day', fx: ['rays'], who: [['ysee', 'c']], d: [9.6], text: ['Au printemps, dans la cathédrale de Valmorne, Ysée est couronnée devant le peuple et les barons.'] },
    { bg: 'hall', time: 'day', fx: ['rays'], who: [['capitaine', 'g'], ['ysee', 'd']], d: [5, 8.4], text: ['Puis la reine vous fait appeler devant l’autel. Vous mettez un genou à terre.',
      '« Capitaine de la Marche d’Ostre, je vous nomme connétable du royaume, général de toutes mes armées. »'] },
    { bg: 'castle', time: 'day', army: 'victory', fx: ['banners'], who: [['bram', 'g']], d: [5, 5.4], text: ['Dehors, la foule crie votre nom. Le vieux Bram pleure sans se cacher.',
      'Le jeune capitaine plein d’espoir est devenu le premier soldat du royaume.'] },
    { map: [0.42, 0.42], text: ['Pendant trente ans, Valmorne connaît la paix.', 'À l’est, au-delà du fleuve Karse, le royaume de Karsk observe… et attend.'] },
  ] },
  retour: { title: 'Trente ans plus tard', scenes: [
    { map: [0.42, 0.48], text: ['Trente années ont passé. À l’est, le roi Ragnvald de Karsk a bâti la plus grande armée du continent.'] },
    { map: [0.48, 0.8], fire: true, text: ['Au printemps de l’an 1172, sans déclarer la guerre, ses cavaliers franchissent la Karse.', 'En dix jours, la moitié du royaume tombe.'] },
    { bg: 'castle', time: 'night', fx: ['fire', 'smoke', 'embers'], d: [7.6], text: ['Valmorne est prise par surprise. Le château où Ysée fut couronnée brûle toute une nuit.'] },
    { bg: 'ruins', time: 'dawn', fx: ['smoke'], d: [9], text: ['Au matin, il ne reste que des murs noircis. Les généraux de la reine sont morts ou en fuite.'] },
    { bg: 'tower', time: 'night', fx: ['stars'], who: [['general', 'c']], d: [6, 7.4], text: ['Loin de tout, dans sa vieille tour de la Marche d’Ostre, vit un homme seul.',
      'Cinquante ans, les cheveux blancs, une cicatrice en travers du visage. Il ne s’est jamais arrêté de s’entraîner.'] },
    { bg: 'tower', time: 'dawn', fx: ['rays'], who: [['general', 'g'], ['reine', 'd']], d: [5.6, 6.8], text: ['À l’aube, une cavalière couverte de poussière frappe à sa porte.',
      'C’est la reine Ysée. Elle vient chercher, une dernière fois, son connétable.'] },
  ] },
  carte1: { title: 'La reconquête commence', scenes: [
    { map: [0.8, 0.68], text: ['La Marche, les collines de Brume, l’abbaye de Sombreval : les provinces de l’Ouest sont reprises une à une.'] },
  ] },
  vorn: { title: 'Valmorne libérée', scenes: [
    { bg: 'field', time: 'dusk', army: 'clash', fx: ['smoke', 'embers'], who: [['general', 'g'], ['vorn', 'd']], d: [9.6], text: ['Devant Valmorne, l’armée de la maréchale Vorn est brisée.'] },
    { bg: 'ruins', time: 'dawn', army: 'victory', fx: ['banners'], who: [['reine', 'c']], d: [9.8], text: ['La reine rentre dans sa capitale en ruine. Elle jure de la rebâtir, pierre par pierre.'] },
    { map: [0.68, 0.55], text: ['Karsk recule. Mais il tient encore toutes les provinces de l’Est.'] },
  ] },
  carte2: { title: 'Vers l’est', scenes: [
    { map: [0.55, 0.48], text: ['Aube, Fer-Noir, la forêt des Chasseurs : les bannières de Valmorne flottent de nouveau à l’est.'] },
  ] },
  skjold: { title: 'Le pont de la frontière', scenes: [
    { bg: 'field', time: 'day', army: 'clash', fx: ['banners'], who: [['skjold', 'd']], d: [9.4], text: ['Au pont de la frontière, Skjold, le champion de Karsk, dépose les armes.'] },
    { map: [0.48, 0.42], text: ['Valmorne retrouve ses frontières. Mais si l’on s’arrête ici, Ragnvald reviendra.'] },
    { bg: 'field', time: 'dawn', army: 'march', who: [['general', 'g'], ['aldric', 'd']], d: [8.4], text: ['Pour la première fois de son histoire, l’armée de Valmorne franchit la Karse.'] },
  ] },
  carte3: { title: 'Au cœur de Karsk', scenes: [
    { map: [0.42, 0.22], text: ['Plaines, fleuve de fer, forêts du Nord, mines : les provinces de Karsk tombent l’une après l’autre.'] },
  ] },
  victoire: { title: 'La fin de la guerre', scenes: [
    { bg: 'castle', time: 'dusk', army: 'clash', fx: ['fire', 'smoke'], who: [['ragnvald', 'd']], d: [11.2], text: ['La citadelle de Karsk, que personne n’avait jamais prise, tombe à la tombée du jour.'] },
    { map: [0.22, 0], text: ['Le royaume de Karsk n’existe plus. Toutes ses provinces passent sous la bannière de Valmorne.'] },
    { bg: 'hall', time: 'day', fx: ['rays'], who: [['reine', 'g'], ['general', 'd']], d: [9.4], text: ['Dans la salle du trône de Ragnvald, la reine signe la paix. À ses côtés se tient son vieux connétable.'] },
    { bg: 'castle', time: 'dawn', army: 'victory', fx: ['banners'], d: [7.8], text: ['À Valmorne, rebâtie, les cloches sonnent pour le capitaine du gué des Saules.'] },
    { bg: 'tower', time: 'dusk', fx: ['stars'], who: [['general', 'c']], d: [7.6, 7.6], text: ['Puis le vieux soldat rentre chez lui, dans sa tour de la Marche.',
      'On dit qu’il y vit encore. Et que si le royaume l’appelle, il reviendra.'] },
  ] },
};
// Cinématique jouée après la première victoire d'une bataille (numéro de la bataille, compté à partir de 0).
export const LEVEL_CINEMA = { 2: 'rencontre', 9: 'varrek', 19: 'testament', 29: 'col', 39: 'sacre', 44: 'carte1', 49: 'vorn', 54: 'carte2', 59: 'skjold', 64: 'carte3', 69: 'victoire' };

// ---------- Cinématiques des campagnes navales et de Qin ----------
export const CINES = {
  nil: { title: 'Le Nil des pharaons', shots: [
    { sky: 'couchant', land: 'pyramides', sea: 'nil', fleets: [{ civ: 'egypte', types: ['barque_royale'], n: 1, y: 0.74, x: 0.52, size: 0.55 }, { civ: 'egypte', types: ['galere_guerre', 'pount', 'esquif'], n: 5, y: 0.62, size: 0.18 }], text: 'Vers 1555 avant notre ère. Le Nord de l’Égypte est aux mains des Hyksos, rois venus d’Asie.' },
    { sky: 'jour', land: 'temples', sea: 'nil', fleets: [{ civ: 'egypte', types: ['galere_guerre', 'nef_archers', 'barque_lanciers'], n: 6, y: 0.7, size: 0.26 }, { civ: 'egypte', types: ['esquif', 'medjay'], n: 6, y: 0.6, size: 0.1 }], fx: ['fleches'], text: 'À Thèbes, le roi Kamosé arme une flotte de péniches dorées. Le fleuve des dieux sera son champ de bataille.' },
    { sky: 'aube', land: 'roseaux', sea: 'nil', fleets: [{ civ: 'egypte', types: ['galere_guerre'], n: 2, y: 0.76, size: 0.38 }, { civ: 'hyksos', types: ['galere_cananeenne', 'barque_hyksos'], n: 4, y: 0.63, size: 0.16, dir: -1 }], text: 'Pendant quatre siècles, de Kamosé à Ramsès III, les pharaons se battront sur l’eau.' },
  ] },
  nil_fin: { title: 'La bataille du Delta', shots: [
    { sky: 'couchant', land: 'delta', sea: 'nil', fleets: [{ civ: 'peuples_mer', types: ['nef_oiseau', 'nef_peleset'], n: 4, y: 0.7, size: 0.3, fire: 1, dir: -1 }, { civ: 'egypte', types: ['grappins', 'galere_guerre'], n: 4, y: 0.62, size: 0.16 }], fx: ['fumee', 'fleches'], text: '« Ceux qui atteignirent ma frontière, leur semence n’est plus. » — Ramsès III, Médinet Habou.' },
    { sky: 'nuit', land: 'temples', sea: 'nil', fleets: [{ civ: 'egypte', types: ['barque_royale'], n: 1, y: 0.75, size: 0.5 }], fx: ['torches'], text: 'Les Peuples de la mer sont repoussés. L’Égypte tient. Mais au nord, sur une autre mer, les Grecs apprennent à combattre…' },
  ] },
  grece: { title: 'La Grèce antique', shots: [
    { sky: 'aube', land: 'acropole', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 7, y: 0.7, size: 0.32 }, { civ: 'grece', types: ['triere', 'pentecontere'], n: 8, y: 0.6, size: 0.12 }], text: 'Vers 500 avant notre ère. Sur la mer Égée, les cités grecques lancent des trières : 170 rameurs, un éperon de bronze.' },
    { sky: 'jour', land: 'iles', sea: 'egee', fleets: [{ civ: 'perse', types: ['triere_phenicienne', 'navire_amiral_perse'], n: 12, y: 0.62, size: 0.13, dir: -1 }, { civ: 'grece', types: ['triere'], n: 3, y: 0.76, size: 0.36 }], text: 'Face à elles, l’empire du Grand Roi et les flottes phéniciennes. Le nombre contre la manœuvre.' },
  ] },
  salamine: { title: 'Salamine', shots: [
    { sky: 'aube', land: 'detroit', sea: 'egee', fleets: [{ civ: 'perse', types: ['triere_phenicienne'], n: 14, y: 0.6, size: 0.12, dir: -1 }, { civ: 'grece', types: ['triere', 'triere_lourde'], n: 4, y: 0.76, size: 0.34 }], text: 'Septembre 480 avant notre ère. Xerxès regarde du haut de son trône d’or. Thémistocle a choisi le lieu : le détroit.' },
    { sky: 'jour', land: 'detroit', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 2, y: 0.74, size: 0.42 }, { civ: 'perse', types: ['triere_phenicienne'], n: 3, y: 0.66, size: 0.22, dir: -1, fire: 1 }], fx: ['fumee'], text: '« Ô fils des Grecs, allez ! Libérez la patrie ! » — Eschyle, Les Perses.' },
  ] },
  grece_fin: { title: 'L’héritage d’Alexandre', shots: [
    { sky: 'couchant', land: 'iles', sea: 'egee', fleets: [{ civ: 'hellenistique', types: ['tessarakontere'], n: 1, y: 0.72, size: 0.85, fire: 1 }, { civ: 'grece', types: ['heptere', 'triere'], n: 4, y: 0.62, size: 0.16 }], fx: ['fumee'], text: 'Le géant de Ptolémée sombre devant Chypre. L’âge des navires-monstres touche à sa fin…' },
    { sky: 'nuit', land: 'falaises_rouges', sea: 'asie', fleets: [{ civ: 'chine', types: ['louchuan'], n: 1, y: 0.74, size: 0.5 }], fx: ['torches'], text: '…tandis qu’à l’autre bout du monde, sur le grand fleuve de Chine, on construit des châteaux qui flottent.' },
  ] },
  asie: { title: 'L’Asie antique', shots: [
    { sky: 'brume', land: 'karst', sea: 'asie', fleets: [{ civ: 'chine', types: ['louchuan'], n: 2, y: 0.72, size: 0.45 }, { civ: 'chine', types: ['doujian', 'mengchong', 'haigu'], n: 8, y: 0.6, size: 0.13 }], text: 'An 208. Cao Cao a réuni le Nord. Sa flotte descend le Yangzi : des navires-tours à trois étages, des milliers d’arbalètes.' },
    { sky: 'jour', land: 'falaises_rouges', sea: 'asie', fleets: [{ civ: 'wu', types: ['doujian', 'mengchong', 'zouge'], n: 7, y: 0.64, size: 0.16, dir: -1 }, { civ: 'chine', types: ['doujian'], n: 2, y: 0.76, size: 0.33 }], fx: ['fleches'], text: 'En face, Zhou Yu et Zhuge Liang. On dit d’eux qu’ils lisent dans le vent et dans le cœur des hommes.' },
    { sky: 'nuit', land: 'falaises_rouges', sea: 'asie', fleets: [{ civ: 'wu', types: ['huochuan'], n: 5, y: 0.66, size: 0.15, fire: 1, dir: -1 }, { civ: 'chine', types: ['louchuan'], n: 2, y: 0.74, size: 0.4 }], fx: ['fumee'], text: '« Celui qui attaque par le feu doit attendre le vent. » — Sun Zi, L’Art de la guerre.' },
  ] },
  chibi: { title: 'La Falaise rouge', shots: [
    { sky: 'couchant', land: 'falaises_rouges', sea: 'asie', fleets: [{ civ: 'chine', types: ['louchuan', 'doujian'], n: 5, y: 0.66, size: 0.2 }, { civ: 'wu', types: ['huochuan'], n: 3, y: 0.76, size: 0.24, dir: -1 }], text: 'Le vétéran Huang Gai a fait dire qu’il passait à l’ennemi. Ses navires approchent, chargés de… provisions.' },
    { sky: 'nuit', land: 'falaises_rouges', sea: 'asie', fleets: [{ civ: 'chine', types: ['louchuan'], n: 3, y: 0.7, size: 0.32, fire: 1 }, { civ: 'wu', types: ['huochuan'], n: 4, y: 0.76, size: 0.18, fire: 1, dir: -1 }], fx: ['fumee'], text: '« Les flammes montaient jusqu’au ciel ; hommes et chevaux brûlés ou noyés furent innombrables. » — Chroniques des Trois Royaumes.' },
  ] },
  asie_fin: { title: 'Le vent divin', shots: [
    { sky: 'orage', land: 'japon', sea: 'asie', fleets: [{ civ: 'chine', types: ['louchuan', 'doujian'], n: 5, y: 0.68, size: 0.22 }, { civ: 'japon', types: ['kobaya', 'sekibune'], n: 6, y: 0.76, size: 0.13, dir: -1 }], fx: ['pluie'], text: '1281. Le typhon que les Japonais appelleront « kamikaze » brise la plus grande flotte d’invasion de l’histoire.' },
    { sky: 'brume', land: 'fjord', sea: 'nord', fleets: [{ civ: 'viking', types: ['dreki'], n: 1, y: 0.74, size: 0.45 }], text: 'Bien plus au nord, depuis trois siècles déjà, d’autres hommes vivent par la mer et par la hache…' },
  ] },
  viking: { title: 'L’âge des Vikings', shots: [
    { sky: 'aube', land: 'fjord', sea: 'nord', fleets: [{ civ: 'viking', types: ['dreki', 'skeid'], n: 3, y: 0.74, size: 0.34 }, { civ: 'viking', types: ['snekkja', 'karvi', 'faering'], n: 14, y: 0.62, size: 0.09 }], text: '8 juin 793. Des navires-dragons surgissent de la brume devant le monastère de Lindisfarne.' },
    { sky: 'jour', land: 'cote', sea: 'nord', fleets: [{ civ: 'viking', types: ['snekkja', 'karvi'], n: 18, y: 0.64, size: 0.1 }, { civ: 'viking', types: ['snekkja'], n: 2, y: 0.76, size: 0.3 }], text: 'Leurs navires sont petits, mais innombrables. Ils remontent les fleuves jusqu’à Paris, jusqu’à Constantinople.' },
  ] },
  svolder: { title: 'Svolder', shots: [
    { sky: 'jour', land: 'cote', sea: 'nord', fleets: [{ civ: 'viking', types: ['ormrinn'], n: 1, y: 0.7, size: 0.6 }, { civ: 'danois', types: ['skeid', 'dreki'], n: 6, y: 0.62, size: 0.15, dir: -1 }], fx: ['fleches'], text: 'An 1000. Le roi Olaf a amarré ses navires autour du Long Serpent. « Les Norvégiens ne fuient jamais. »' },
  ] },
  viking_fin: { title: 'La fin des Vikings', shots: [
    { sky: 'couchant', land: 'cote', sea: 'nord', fleets: [{ civ: 'viking', types: ['dreki', 'skeid', 'snekkja'], n: 6, y: 0.7, size: 0.2 }], text: 'Harald Hardrada mourra en Angleterre en 1066. Avec lui s’achève l’âge des Vikings.' },
    { sky: 'couchant', land: 'caraibes', sea: 'caraibes', fleets: [{ civ: 'corsaire', types: ['fregate'], n: 1, y: 0.74, size: 0.45 }], text: 'Six siècles plus tard, des navires portant cent canons croisent sur des mers que les Vikings n’avaient pas imaginées.' },
  ] },
  pirates: { title: 'Pirates et corsaires', shots: [
    { sky: 'couchant', land: 'caraibes', sea: 'caraibes', fleets: [{ civ: 'corsaire', types: ['fregate', 'brigantin'], n: 2, y: 0.74, size: 0.4 }, { civ: 'pirate', types: ['sloop', 'goelette'], n: 4, y: 0.62, size: 0.12, dir: -1 }], fx: ['canons'], text: 'Fin du XVIIe siècle. Le Roi délivre des « lettres de marque » : la course est une guerre, la piraterie un crime.' },
    { sky: 'jour', land: 'fort', sea: 'caraibes', fleets: [{ civ: 'pirate', types: ['qar'], n: 1, y: 0.72, size: 0.52 }, { civ: 'espagne', types: ['galion'], n: 2, y: 0.62, size: 0.18, dir: -1 }], fx: ['canons', 'fumee'], text: 'Barbe-Noire, Morgan, Roberts : les noms font trembler toutes les mers. À vous de les chasser.' },
  ] },
  pirates_fin: { title: 'La fin de l’âge d’or', shots: [
    { sky: 'couchant', land: 'fort', sea: 'caraibes', fleets: [{ civ: 'pirate', types: ['qar'], n: 1, y: 0.7, size: 0.45, fire: 1 }, { civ: 'corsaire', types: ['fregate', 'vaisseau'], n: 2, y: 0.76, size: 0.34, dir: -1 }], fx: ['fumee', 'canons'], text: 'Nassau tombe. L’âge d’or de la piraterie s’achève dans la fumée des canons.' },
    { sky: 'aube', land: 'iles', sea: 'egee', fleets: [{ civ: 'egypte', types: ['barque_royale'], n: 1, y: 0.68, x: 0.25, size: 0.2 }, { civ: 'grece', types: ['triere'], n: 1, y: 0.7, x: 0.42, size: 0.2 }, { civ: 'chine', types: ['louchuan'], n: 1, y: 0.72, x: 0.6, size: 0.2 }, { civ: 'viking', types: ['dreki'], n: 1, y: 0.74, x: 0.78, size: 0.18 }], text: 'Du Nil aux Caraïbes, trois mille ans de batailles navales. Vous les avez toutes livrées.' },
  ] },
  // ======================= Campagnes par époque (navcamp.js) =======================
  ph_intro: { title: 'L’héritier de Thèbes', shots: [
    { sky: 'couchant', land: 'thebes', sea: 'nil', fleets: [{ civ: 'egypte', types: ['barque_royale'], n: 1, y: 0.76, x: 0.5, size: 0.5 }, { civ: 'egypte', types: ['esquif', 'galere_guerre'], n: 5, y: 0.62, size: 0.12 }], fx: ['torches'], text: 'Thèbes, vers 1550 avant notre ère. Le roi Kamosé est mort en combattant. Son frère Ahmès n’a qu’une dizaine d’années.' },
    { sky: 'jour', land: 'thebes', sea: 'nil', fleets: [{ civ: 'egypte', types: ['galere_guerre', 'nef_archers'], n: 4, y: 0.72, size: 0.24 }], text: 'La reine Ahhotep tient le royaume pour son fils. Une stèle de Karnak dit qu’elle « a ramené les fuyards et rassemblé les déserteurs ».' },
    { sky: 'aube', land: 'avaris', sea: 'nil', fleets: [{ civ: 'hyksos', types: ['galere_cananeenne', 'barque_hyksos', 'chaland_hyksos'], n: 6, y: 0.64, size: 0.14, dir: -1 }], text: 'Au nord, à Avaris, règnent les rois hyksos venus d’Asie. Au sud, à Kerma, le roi de Koush. Entre les deux, le Nil.' },
    { sky: 'jour', land: 'roseaux', sea: 'nil', fleets: [{ civ: 'egypte', types: ['galere_guerre'], n: 2, y: 0.78, size: 0.36 }, { civ: 'egypte', types: ['esquif', 'barque_lanciers'], n: 6, y: 0.62, size: 0.1 }], text: 'Le fleuve est la seule vraie route du royaume. Qui tient le Nil tient l’Égypte.' },
  ] },
  ph_ch2: { title: 'Vers le Nord', shots: [
    { sky: 'aube', land: 'pyramides', sea: 'nil', fleets: [{ civ: 'egypte', types: ['galere_guerre', 'nef_archers', 'barque_lanciers'], n: 5, y: 0.72, size: 0.22 }], text: 'Le roi a grandi. Sa flotte descend le fleuve vers Memphis, sous les pyramides des anciens rois.' },
    { sky: 'jour', land: 'delta', sea: 'nil', fleets: [{ civ: 'hyksos', types: ['galere_cananeenne', 'barque_hyksos'], n: 4, y: 0.7, size: 0.22, dir: -1 }, { civ: 'egypte', types: ['galere_guerre'], n: 4, y: 0.6, size: 0.1 }], fx: ['fleches'], text: 'Ahmès, fils d’Abana, soldat d’El-Kab, l’a fait graver sur sa tombe : « Je combattis sur l’eau, dans le canal Padjedkou d’Avaris. »' },
    { sky: 'couchant', land: 'avaris', sea: 'nil', fleets: [{ civ: 'hyksos', types: ['galere_cananeenne'], n: 3, y: 0.7, size: 0.2, dir: -1 }], text: 'Avaris, la capitale des Hyksos, est entourée d’eau et de canaux. On ne la prendra que par le fleuve.' },
  ] },
  ph_ch3: { title: 'Le pays de Koush', shots: [
    { sky: 'jour', land: 'kerma', sea: 'nil', fleets: [{ civ: 'nubie', types: ['grande_pirogue', 'pirogue_nubienne'], n: 6, y: 0.68, size: 0.16, dir: -1 }], text: 'Avaris est tombée. Mais au sud, le royaume de Kerma, allié des Hyksos, menace la frontière.' },
    { sky: 'couchant', land: 'kerma', sea: 'nil', fleets: [{ civ: 'egypte', types: ['galere_guerre', 'nef_archers'], n: 3, y: 0.74, size: 0.28 }, { civ: 'nubie', types: ['pirogue_nubienne'], n: 5, y: 0.62, size: 0.1, dir: -1 }], fx: ['fleches'], text: '« Sa Majesté remonta vers Khenthennefer pour abattre les archers de Nubie. » — Ahmès, fils d’Abana.' },
    { sky: 'aube', land: 'roseaux', sea: 'nil', fleets: [{ civ: 'nubie', types: ['pirogue_nubienne'], n: 4, y: 0.7, size: 0.2, dir: -1 }], text: 'Aux cataractes, rochers, rapides et roseaux. Les pirogues nubiennes y sont chez elles ; les grandes galères, non.' },
  ] },
  ph_ch4: { title: 'Les Deux Terres', shots: [
    { sky: 'jour', land: 'delta', sea: 'nil', fleets: [{ civ: 'egypte', types: ['galere_guerre', 'nef_archers', 'pount'], n: 6, y: 0.7, size: 0.2 }], text: 'Les derniers Hyksos se sont enfermés à Sharouhen, au pays de Canaan. Le siège durera trois ans.' },
    { sky: 'orage', land: 'thebes', sea: 'nil', fleets: [{ civ: 'egypte', types: ['barque_royale'], n: 1, y: 0.76, x: 0.6, size: 0.4 }], fx: ['pluie'], text: 'La stèle de la Tempête raconte un orage terrible sur Thèbes, comme jamais on n’en avait vu. Les dieux semblent hésiter.' },
    { sky: 'couchant', land: 'temples', sea: 'nil', fleets: [{ civ: 'rebelles', types: ['galere_guerre', 'barque_lanciers'], n: 5, y: 0.68, size: 0.18, dir: -1 }], text: 'Dans le Sud, un rebelle nommé Aata, puis un certain Téti-an se soulèvent. Le pharaon doit tenir tout le fleuve à la fois.' },
  ] },
  ph_fin: { title: 'Le maître des Deux Terres', shots: [
    { sky: 'couchant', land: 'pyramides', sea: 'nil', fleets: [{ civ: 'egypte', types: ['faucon_horus'], n: 1, y: 0.78, x: 0.45, size: 0.5 }, { civ: 'egypte', types: ['galere_guerre', 'nef_archers', 'pount'], n: 8, y: 0.62, size: 0.12 }], text: 'L’Égypte est réunie, de la mer jusqu’à la deuxième cataracte.' },
    { sky: 'jour', land: 'thebes', sea: 'nil', fleets: [{ civ: 'egypte', types: ['barque_royale', 'galere_guerre'], n: 3, y: 0.72, size: 0.26 }], text: 'Ahmès Ier fonde la XVIIIe dynastie. Après lui viendront Thoutmosis, Hatchepsout, Amenhotep, Toutânkhamon…' },
    { sky: 'nuit', land: 'pyramides', sea: 'nil', fleets: [{ civ: 'egypte', types: ['barque_royale'], n: 1, y: 0.74, x: 0.55, size: 0.36 }], fx: ['torches'], text: 'Son nom veut dire « la Lune est née ». Le Nouvel Empire commence : cinq siècles de grandeur.' },
  ] },
  gr_intro: { title: 'Le mur de bois', shots: [
    { sky: 'jour', land: 'acropole', sea: 'egee', fleets: [{ civ: 'grece', types: ['pentecontere'], n: 3, y: 0.7, size: 0.2 }], text: 'Athènes, 493 avant notre ère. Thémistocle fait fortifier le Pirée. Il regarde la mer plus que les champs.' },
    { sky: 'jour', land: 'iles', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 2, y: 0.76, size: 0.36 }, { civ: 'grece', types: ['triere'], n: 8, y: 0.62, size: 0.1 }], text: 'On trouve un filon d’argent immense aux mines du Laurion. Thémistocle convainc l’Assemblée : avec cet argent, on bâtira deux cents trières.' },
    { sky: 'aube', land: 'detroit', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 5, y: 0.68, size: 0.18 }], text: '« Le mur de bois vous sauvera », a dit la Pythie de Delphes. Thémistocle a compris : ce mur, ce sont les navires.' },
  ] },
  gr_ch2: { title: 'Contre le Grand Roi', shots: [
    { sky: 'couchant', land: 'iles', sea: 'egee', fleets: [{ civ: 'perse', types: ['triere_phenicienne', 'pentecontere_perse'], n: 12, y: 0.62, size: 0.08, dir: -1 }, { civ: 'perse', types: ['navire_amiral_perse'], n: 1, y: 0.76, x: 0.6, size: 0.38, dir: -1 }], text: '480 : Xerxès, Roi des rois, descend sur la Grèce avec la plus grande armée et la plus grande flotte jamais vues.' },
    { sky: 'orage', land: 'iles', sea: 'egee', fleets: [{ civ: 'perse', types: ['triere_phenicienne'], n: 4, y: 0.7, size: 0.22, dir: -1 }], fx: ['pluie'], text: 'Près de l’Artémision, une tempête de trois jours brise une partie de la flotte perse avant même la bataille.' },
    { sky: 'nuit', land: 'acropole', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 6, y: 0.68, size: 0.16 }], fx: ['torches'], text: 'Les Thermopyles sont tombées. Athènes est évacuée vers Salamine. Tout se jouera sur l’eau.' },
  ] },
  gr_ch3: { title: 'La Ligue de Délos', shots: [
    { sky: 'jour', land: 'iles', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere', 'triere_lourde'], n: 6, y: 0.7, size: 0.2 }], text: '478 : les cités des îles et d’Ionie s’unissent autour d’Athènes. Le trésor commun est gardé dans l’île sacrée de Délos.' },
    { sky: 'couchant', land: 'iles', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 3, y: 0.76, size: 0.3 }, { civ: 'perse', types: ['triere_phenicienne'], n: 6, y: 0.62, size: 0.1, dir: -1 }], text: 'Cimon, fils de Miltiade le vainqueur de Marathon, chasse les Perses de la mer Égée, île après île.' },
    { sky: 'aube', land: 'cote', sea: 'egee', fleets: [{ civ: 'perse', types: ['triere_phenicienne'], n: 4, y: 0.7, size: 0.2, fire: 1, dir: -1 }], fx: ['fumee'], text: 'Vers 466, à l’embouchure de l’Eurymédon, il bat leur flotte puis leur armée le même jour.' },
  ] },
  gr_ch4: { title: 'La guerre du Péloponnèse', shots: [
    { sky: 'jour', land: 'acropole', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 5, y: 0.7, size: 0.18 }], text: '431 : Sparte et Athènes entrent en guerre. Périclès : « Restez derrière les murs, et régnez sur la mer. »' },
    { sky: 'couchant', land: 'detroit', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 3, y: 0.76, size: 0.28 }, { civ: 'corinthe', types: ['triere', 'hoplitagogos'], n: 8, y: 0.62, size: 0.1, dir: -1 }], text: '429 : près de Naupacte, Phormion, avec vingt navires, en défait quarante-sept de Corinthe et de ses alliés.' },
    { sky: 'nuit', land: 'iles', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere', 'triere_lourde'], n: 8, y: 0.66, size: 0.12 }], text: '415 : la grande expédition de Sicile part en fanfare. Elle ne reviendra pas.' },
  ] },
  gr_fin: { title: 'Cnide', shots: [
    { sky: 'couchant', land: 'cote', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 5, y: 0.68, size: 0.18, fire: 1 }], fx: ['fumee'], text: '405 : à Aigos Potamos, Lysandre surprend la flotte athénienne tirée sur la plage. Athènes capitule.' },
    { sky: 'jour', land: 'iles', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere_lourde', 'triere'], n: 3, y: 0.76, size: 0.3 }, { civ: 'sparte', types: ['triere', 'tetrere'], n: 5, y: 0.62, size: 0.1, dir: -1 }], text: '394 : Conon, l’amiral qui avait survécu, revient avec une flotte et écrase les Spartiates à Cnide.' },
    { sky: 'aube', land: 'acropole', sea: 'egee', fleets: [{ civ: 'grece', types: ['triere'], n: 6, y: 0.68, size: 0.16 }], text: 'Les Longs Murs du Pirée sont relevés. Un siècle d’histoire d’Athènes sur la mer s’achève, de Thémistocle à Conon.' },
  ] },
  gm_intro: { title: 'Le chef de Jelling', shots: [
    { sky: 'aube', land: 'jelling', sea: 'nord', fleets: [{ civ: 'jelling', types: ['faering', 'karvi'], n: 3, y: 0.72, size: 0.22 }], text: 'Jutland, vers 900. Gorm n’est qu’un fils de chef, avec quelques barques et une poignée d’hommes.' },
    { sky: 'brume', land: 'fjord', sea: 'nord', fleets: [{ civ: 'jelling', types: ['karvi'], n: 1, y: 0.76, x: 0.45, size: 0.4 }], text: 'Ici, la richesse se gagne sur la mer : l’argent, les esclaves, les étoffes, et la gloire qui fait les rois.' },
    { sky: 'couchant', land: 'jelling', sea: 'nord', fleets: [{ civ: 'jelling', types: ['snekkja', 'karvi'], n: 4, y: 0.7, size: 0.2 }], fx: ['torches'], text: 'Les sagas l’appelleront Gorm le Vieux, premier roi d’une famille qui règne encore aujourd’hui sur le Danemark.' },
  ] },
  gm_ch2: { title: 'Les mers de l’Ouest', shots: [
    { sky: 'jour', land: 'cote', sea: 'nord', fleets: [{ civ: 'jelling', types: ['snekkja', 'skeid'], n: 6, y: 0.68, size: 0.16 }], text: 'Les navires traversent la mer du Nord : la Frise, l’Angleterre, l’Irlande.' },
    { sky: 'orage', land: 'cote', sea: 'nord', fleets: [{ civ: 'saxon', types: ['navire_alfred', 'barque_saxonne'], n: 3, y: 0.74, size: 0.26, dir: -1 }], fx: ['pluie'], text: 'Les Anglo-Saxons d’Alfred le Grand ont appris à bâtir de grands navires pour attendre les Danois.' },
    { sky: 'couchant', land: 'fjord', sea: 'nord', fleets: [{ civ: 'jelling', types: ['knorr', 'skeid'], n: 3, y: 0.72, size: 0.24 }], text: 'Chaque expédition rapporte de l’argent. Chaque pièce d’argent paie un navire de plus.' },
  ] },
  gm_ch3: { title: 'Les rois de la mer', shots: [
    { sky: 'brume', land: 'fjord', sea: 'nord', fleets: [{ civ: 'danois', types: ['dreki', 'skeid'], n: 4, y: 0.7, size: 0.2, dir: -1 }], text: 'Fionie, Seeland, Scanie : chaque île a son roi de la mer. Il faudra les soumettre un par un.' },
    { sky: 'jour', land: 'fjord', sea: 'nord', fleets: [{ civ: 'jelling', types: ['dreki', 'skeid'], n: 3, y: 0.74, size: 0.3 }, { civ: 'danois', types: ['skeid'], n: 4, y: 0.62, size: 0.1, dir: -1 }], text: 'Au combat, les navires sont amarrés bord à bord : la bataille devient une mêlée sur un grand pont flottant.' },
    { sky: 'nuit', land: 'jelling', sea: 'nord', fleets: [{ civ: 'jelling', types: ['jarnbardi'], n: 1, y: 0.76, x: 0.5, size: 0.4 }], fx: ['torches'], text: 'Les guerriers de Jomsborg se vendent au plus offrant. Ils ont juré de ne jamais fuir.' },
  ] },
  gm_ch4: { title: 'Le trône de Hedeby', shots: [
    { sky: 'jour', land: 'hedeby', sea: 'nord', fleets: [{ civ: 'danois', types: ['knorr', 'snekkja'], n: 6, y: 0.68, size: 0.14 }], text: 'Hedeby, la ville la plus riche du Nord, derrière son rempart. Des rois venus de Suède y règnent.' },
    { sky: 'couchant', land: 'hedeby', sea: 'nord', fleets: [{ civ: 'danois', types: ['dreki'], n: 2, y: 0.76, size: 0.32, dir: -1 }], text: 'Une pierre runique de la reine Asfrid y nomme encore son fils Sigtrygg, de la famille suédoise de Gnúpa.' },
    { sky: 'aube', land: 'hedeby', sea: 'nord', fleets: [{ civ: 'jelling', types: ['ormrinn', 'dreki', 'skeid'], n: 4, y: 0.72, size: 0.24 }], text: 'Qui tient Hedeby tient la route entre la Baltique et la mer du Nord.' },
  ] },
  gm_fin: { title: 'Le roi des Danois', shots: [
    { sky: 'couchant', land: 'jelling', sea: 'nord', fleets: [{ civ: 'jelling', types: ['ormrinn'], n: 1, y: 0.78, x: 0.5, size: 0.48 }, { civ: 'jelling', types: ['dreki', 'skeid'], n: 8, y: 0.62, size: 0.1 }], text: 'Gorm est roi du Danemark. À Jelling, il fait élever une pierre pour sa reine.' },
    { sky: 'jour', land: 'jelling', sea: 'nord', fleets: [], text: '« Le roi Gorm fit ce monument pour Thyra, sa femme, ornement du Danemark. » — la petite pierre de Jelling.' },
    { sky: 'nuit', land: 'jelling', sea: 'nord', fleets: [{ civ: 'jelling', types: ['dreki'], n: 3, y: 0.7, size: 0.2 }], fx: ['torches'], text: 'Son fils Harald à la Dent bleue unira tout le Danemark et le fera chrétien.' },
  ] },
  co_intro: { title: 'Lettre de marque', shots: [
    { sky: 'jour', land: 'stmalo', sea: 'nord', fleets: [{ civ: 'corsaire', types: ['chaloupe', 'sloop'], n: 3, y: 0.72, size: 0.22 }], text: 'Saint-Malo, 1689. La guerre reprend entre la France et la moitié de l’Europe.' },
    { sky: 'couchant', land: 'stmalo', sea: 'nord', fleets: [{ civ: 'corsaire', types: ['fregate'], n: 1, y: 0.76, x: 0.55, size: 0.4 }], text: 'Le roi accorde des lettres de marque : avec elles, on peut attaquer les navires ennemis. Sans elles, on est pirate, et on finit pendu.' },
    { sky: 'brume', land: 'cote', sea: 'nord', fleets: [{ civ: 'anglais', types: ['fregate', 'sloop'], n: 3, y: 0.7, size: 0.2, dir: -1 }], text: 'Vous avez seize ans. Comme le jeune Duguay-Trouin, vous embarquez comme volontaire.' },
  ] },
  co_ch2: { title: 'La guerre de course', shots: [
    { sky: 'jour', land: 'cote', sea: 'nord', fleets: [{ civ: 'hollande', types: ['fluyt'], n: 8, y: 0.64, size: 0.1 }, { civ: 'hollande', types: ['fregate'], n: 2, y: 0.76, size: 0.3, dir: -1 }], text: '1694 : la famine menace la France. Un grand convoi de blé arrive de la Baltique.' },
    { sky: 'couchant', land: 'cote', sea: 'nord', fleets: [{ civ: 'corsaire', types: ['fregate', 'vaisseau'], n: 3, y: 0.74, size: 0.28 }], fx: ['canons'], text: 'Au Texel, Jean Bart, le corsaire de Dunkerque, reprend le convoi aux Hollandais : plus de cent navires de blé sauvés.' },
    { sky: 'orage', land: 'fort', sea: 'caraibes', fleets: [{ civ: 'corsaire', types: ['fregate', 'galiote'], n: 4, y: 0.7, size: 0.2 }], fx: ['canons', 'fumee'], text: '1697 : les flibustiers et l’escadre du baron de Pointis prennent Carthagène des Indes, le coffre-fort de l’Espagne.' },
  ] },
  co_ch3: { title: 'Les Caraïbes', shots: [
    { sky: 'jour', land: 'caraibes', sea: 'caraibes', fleets: [{ civ: 'corsaire', types: ['brigantin', 'goelette'], n: 3, y: 0.72, size: 0.24 }], text: 'Une nouvelle guerre : la France et l’Espagne sont maintenant alliées. Les Anglais et les Hollandais sont les ennemis.' },
    { sky: 'orage', land: 'caraibes', sea: 'caraibes', fleets: [{ civ: 'corsaire', types: ['fregate'], n: 1, y: 0.76, x: 0.5, size: 0.4 }], fx: ['pluie'], text: 'Ouragans, fièvres, récifs : aux Caraïbes, la mer tue plus de marins que les boulets.' },
    { sky: 'nuit', land: 'caraibes', sea: 'caraibes', fleets: [{ civ: 'pirate', types: ['sloop', 'brigantin'], n: 3, y: 0.7, size: 0.22, dir: -1 }], fx: ['torches'], text: 'Et partout, des pirates sans lettre de marque, qui n’obéissent à aucun roi.' },
  ] },
  co_ch4: { title: 'Rio de Janeiro', shots: [
    { sky: 'jour', land: 'stmalo', sea: 'nord', fleets: [{ civ: 'corsaire', types: ['vaisseau', 'fregate'], n: 5, y: 0.7, size: 0.2 }], text: '1711 : les Portugais ont humilié un corsaire français à Rio. Duguay-Trouin arme une escadre avec l’argent des armateurs de Saint-Malo.' },
    { sky: 'brume', land: 'fort', sea: 'caraibes', fleets: [{ civ: 'corsaire', types: ['vaisseau'], n: 2, y: 0.76, size: 0.34 }], fx: ['canons'], text: 'Il force l’entrée de la baie dans la brume, à pleines voiles, sous le feu des forts.' },
    { sky: 'couchant', land: 'fort', sea: 'caraibes', fleets: [{ civ: 'portugal', types: ['galion', 'vaisseau_ligne'], n: 3, y: 0.72, size: 0.22, fire: 1, dir: -1 }], fx: ['fumee'], text: 'La ville paie une rançon énorme : six cent dix mille cruzados, cent caisses de sucre et deux cents bœufs.' },
  ] },
  co_fin: { title: 'Capitaine du roi', shots: [
    { sky: 'couchant', land: 'stmalo', sea: 'nord', fleets: [{ civ: 'corsaire', types: ['vaisseau'], n: 1, y: 0.78, x: 0.5, size: 0.46 }, { civ: 'corsaire', types: ['fregate', 'vaisseau'], n: 6, y: 0.62, size: 0.1 }], text: 'De retour à Saint-Malo, les armateurs touchent près du double de leur mise.' },
    { sky: 'jour', land: 'stmalo', sea: 'nord', fleets: [], text: 'Duguay-Trouin est fait noble. Sa devise : « Dedit haec insignia virtus », c’est le courage qui a donné ces armes. Et vous, son compagnon, devenez capitaine de vaisseau du roi.' },
    { sky: 'nuit', land: 'stmalo', sea: 'nord', fleets: [{ civ: 'corsaire', types: ['fregate'], n: 2, y: 0.72, size: 0.2 }], fx: ['torches'], text: '1713 : la paix d’Utrecht met fin à la guerre. Les corsaires rangent leurs lettres de marque.' },
  ] },
  // ======================= Le Premier Empereur (navcamp.js) =======================
  qin_intro: { title: 'Le roi de Qin', shots: [
    { sky: 'aube', land: 'xianyang', ground: 'loess', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.74, rows: 6, size: 0.03, kind: 'inf' }], text: 'Xianyang, 238 avant notre ère. Ying Zheng, roi de Qin, a vingt et un ans. Il reçoit enfin le bonnet d’homme et le pouvoir.' },
    { sky: 'nuit', land: 'xianyang', ground: 'loess', armies: [{ col: '#4a4038', acc: '#8a7a5a', banner: '#8a7a5a', y: 0.8, rows: 4, size: 0.04, kind: 'inf', dir: -1 }], fx: ['torches'], text: 'La même année, Lao Ai, favori de la reine mère, vole les sceaux royaux et soulève ses gardes. Le roi doit écraser la révolte.' },
    { sky: 'jour', land: 'loess', ground: 'loess', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.66, rows: 5, size: 0.022, kind: 'mix' }, { col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.9, rows: 4, size: 0.05, kind: 'arb' }], fx: ['poussiere'], text: 'Qin vit sous les lois de Shang Yang : chaque soldat monte en grade selon les têtes ennemies qu’il rapporte. C’est l’armée la plus disciplinée du monde chinois.' },
    { sky: 'couchant', land: 'loess', sea: 'huanghe', fleets: [{ civ: 'qin', types: ['louchuan_zg'], n: 1, y: 0.78, x: 0.5, size: 0.42 }, { civ: 'qin', types: ['zhongyi', 'xiaoyi', 'fang'], n: 7, y: 0.63, size: 0.1 }], text: 'À l’est, six royaumes : Han, Zhao, Wei, Yan, Chu et Qi. Le Fleuve Jaune mène droit à leur cœur.' },
  ] },
  qin_limu: { title: 'Le rempart de Li Mu', shots: [
    { sky: 'brume', land: 'loess', ground: 'steppe', armies: [{ col: '#4a2a20', acc: '#d0a040', banner: '#7a1e14', y: 0.78, rows: 3, size: 0.04, kind: 'cav' }], fx: ['poussiere'], text: 'Zhao a un général que personne n’a jamais battu : Li Mu, qui a écrasé les cavaliers Xiongnu au nord.' },
    { sky: 'couchant', land: 'loess', ground: 'steppe', armies: [{ col: '#4a2a20', acc: '#d0a040', banner: '#7a1e14', y: 0.68, rows: 4, size: 0.025, kind: 'inf', dir: -1 }, { col: '#4a2a20', acc: '#d0a040', banner: '#7a1e14', y: 0.86, rows: 3, size: 0.045, kind: 'cav', dir: -1, speed: 2 }], fx: ['poussiere'], text: '233 : à Fei, Li Mu attend que l’armée de Huan Yi s’épuise, puis l’enveloppe par les deux ailes. Qin recule pour la première fois depuis des années.' },
    { sky: 'nuit', land: 'xianyang', ground: 'loess', fx: ['torches'], text: 'Le roi de Qin comprend : tant que Li Mu vivra, Zhao ne tombera pas par les armes seules.' },
  ] },
  qin_han: { title: 'La chute de Han', shots: [
    { sky: 'jour', land: 'remparts', ground: 'loess', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.8, rows: 5, size: 0.035, kind: 'mix' }], fx: ['poussiere'], text: '230 : Han est le plus petit des six royaumes. Le général Teng prend sa capitale, Xinzheng. Le roi An est capturé.' },
    { sky: 'couchant', land: 'loess', ground: 'loess', armies: [{ col: '#2e3448', acc: '#c0c0c0', banner: '#3a4a8a', y: 0.84, rows: 4, size: 0.045, kind: 'arb', dir: -1 }], text: 'Ses arbalètes étaient les meilleures du monde : « Tous les arcs puissants et toutes les arbalètes redoutables viennent de Han », disait Su Qin.' },
    { sky: 'nuit', land: 'remparts', ground: 'loess', fx: ['torches'], text: '229 : à Handan, le ministre Guo Kai, payé avec l’or de Qin, accuse Li Mu de trahison. Le roi de Zhao fait exécuter son meilleur général.' },
  ] },
  qin_handan: { title: 'Handan et le poignard', shots: [
    { sky: 'orage', land: 'remparts_feu', ground: 'loess', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.82, rows: 5, size: 0.04, kind: 'mix' }], fx: ['incendie', 'fumee'], text: '228 : Wang Jian prend Handan. Le roi Qian de Zhao est capturé. Son frère Jia s’enfuit au pays de Dai.' },
    { sky: 'nuit', land: 'xianyang', ground: 'loess', fx: ['torches'], text: '227 : Jing Ke, envoyé par le prince Dan de Yan, offre au roi la carte du pays de Dukang et la tête d’un traître, le général Fan Yuqi.' },
    { sky: 'nuit', land: 'xianyang', ground: 'loess', fx: ['torches'], text: 'Dans la carte roulée, un poignard empoisonné. Le roi tourne autour d’une colonne, tire enfin sa trop longue épée… et survit.' },
  ] },
  qin_jingke: { title: 'Le vent de la rivière Yi', shots: [
    { sky: 'brume', land: 'loess', sea: 'huanghe', fleets: [{ civ: 'yan', types: ['xiaoyi'], n: 1, y: 0.76, x: 0.5, size: 0.3 }], text: 'Au bord de la rivière Yi, le prince Dan et ses amis, vêtus de blanc comme pour un deuil, avaient dit adieu à Jing Ke.' },
    { sky: 'brume', land: 'loess', sea: 'huanghe', fleets: [], text: '« Le vent souffle, l’eau de la Yi est froide ; le héros s’en va et ne reviendra pas. »' },
    { sky: 'couchant', land: 'loess', sea: 'huanghe', fleets: [{ civ: 'qin', types: ['louchuan_zg', 'tumao'], n: 3, y: 0.74, size: 0.26 }, { civ: 'yan', types: ['zhongyi', 'gechuan'], n: 5, y: 0.62, size: 0.1, dir: -1 }], text: 'Le roi de Qin a juré de venger l’attentat. Sa flotte remonte vers le pays de Yan.' },
  ] },
  qin_daliang: { title: 'Les eaux de Daliang', shots: [
    { sky: 'jour', land: 'remparts', ground: 'loess', armies: [{ col: '#3a4060', acc: '#c0c0c0', banner: '#2a5a9a', y: 0.8, rows: 4, size: 0.035, kind: 'inf', dir: -1 }], text: '225 : Wang Ben assiège Daliang, la capitale de Wei. Ses murs de terre damée sont trop épais pour être pris d’assaut.' },
    { sky: 'orage', land: 'remparts', sea: 'huanghe', flood: 1, fleets: [{ civ: 'qin', types: ['fang', 'zhongyi'], n: 4, y: 0.72, size: 0.2 }], fx: ['pluie'], text: 'Alors il détourne les eaux du Fleuve Jaune et du canal Honggou sur la ville. Trois mois sous l’eau.' },
    { sky: 'couchant', land: 'remparts', sea: 'huanghe', fleets: [{ civ: 'qin', types: ['louchuan_zg'], n: 1, y: 0.76, x: 0.55, size: 0.36 }], text: 'Les murs de terre s’effondrent comme du sable mouillé. Le roi Jia de Wei se rend.' },
  ] },
  qin_chu: { title: 'Le Sud', shots: [
    { sky: 'jour', land: 'chu', sea: 'asie', fleets: [{ civ: 'chu', types: ['yuhuang'], n: 1, y: 0.76, x: 0.5, size: 0.42, dir: -1 }, { civ: 'chu', types: ['dayi', 'zhongyi', 'louchuan_zg'], n: 8, y: 0.62, size: 0.1, dir: -1 }], text: 'Chu est immense : lacs, forêts, le fleuve Bleu. Le roi demande à ses généraux combien d’hommes il faudra.' },
    { sky: 'jour', land: 'xianyang', ground: 'loess', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.84, rows: 3, size: 0.05, kind: 'inf' }], text: 'Le jeune Li Xin : « Deux cent mille. » Le vieux Wang Jian : « Six cent mille. » Le roi choisit Li Xin.' },
    { sky: 'nuit', land: 'chu', ground: 'boue', armies: [{ col: '#5a1e16', acc: '#e0b040', banner: '#b02a1a', y: 0.84, rows: 5, size: 0.04, kind: 'mix', dir: -1, speed: 2 }], fx: ['torches'], text: '224 : l’armée de Chu, menée par Xiang Yan, poursuit Li Xin trois jours et trois nuits sans s’arrêter, et le bat.' },
  ] },
  qin_wangjian: { title: 'Les six cent mille', shots: [
    { sky: 'aube', land: 'loess', ground: 'loess', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.64, rows: 6, size: 0.018, kind: 'mix' }, { col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.78, rows: 6, size: 0.03, kind: 'inf' }, { col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.94, rows: 3, size: 0.055, kind: 'chars' }], fx: ['poussiere'], text: 'Le roi va lui-même chercher Wang Jian dans sa retraite. Six cent mille hommes partent pour le Sud.' },
    { sky: 'jour', land: 'chu', ground: 'champ', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.82, rows: 4, size: 0.04, kind: 'inf', speed: 0 }], text: 'Wang Jian ne bouge pas. Ses soldats se reposent, mangent bien, s’amusent à lancer des pierres et à sauter. Il attend.' },
    { sky: 'couchant', land: 'chu', ground: 'boue', armies: [{ col: '#5a1e16', acc: '#e0b040', banner: '#b02a1a', y: 0.7, rows: 4, size: 0.025, kind: 'inf', dir: -1 }, { col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.9, rows: 4, size: 0.05, kind: 'chars', speed: 2.5 }], fx: ['poussiere', 'fleches'], text: '223 : quand l’armée de Chu, lassée, se retire vers l’est, Wang Jian frappe. Xiang Yan meurt ; le roi Fuchu est capturé.' },
  ] },
  qin_qi: { title: 'L’unification', shots: [
    { sky: 'brume', land: 'remparts', ground: 'neige', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.8, rows: 4, size: 0.035, kind: 'cav' }], text: '222 : Wang Ben prend le Liaodong, où s’était réfugié le roi Xi de Yan, puis Dai, dernier refuge des princes de Zhao.' },
    { sky: 'jour', land: 'remparts', sea: 'egee', fleets: [{ civ: 'qi', types: ['haichuan_qi', 'louchuan_zg', 'dayi'], n: 4, y: 0.72, size: 0.22, dir: -1 }], text: 'Reste Qi, le riche royaume de la mer, du sel et de la soie. Pendant quarante ans, il n’a aidé aucun de ses voisins.' },
    { sky: 'aube', land: 'remparts', ground: 'champ', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.84, rows: 5, size: 0.04, kind: 'mix' }, { col: '#5a4a24', acc: '#c89a2a', banner: '#c89a2a', y: 0.68, rows: 3, size: 0.022, kind: 'inf', dir: -1, speed: 0 }], text: '221 : l’armée de Qin descend du nord jusqu’à Linzi. Le roi Jian de Qi se rend sans combattre… mais sa garde, elle, veut se battre.' },
  ] },
  qin_fin: { title: 'Le Premier Empereur', shots: [
    { sky: 'jour', land: 'xianyang', ground: 'loess', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.72, rows: 6, size: 0.024, kind: 'inf', speed: 0 }, { col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.92, rows: 3, size: 0.05, kind: 'chars', speed: 0.5 }], text: '221 avant notre ère : les sept royaumes n’en font plus qu’un. Ying Zheng prend un titre nouveau : Shi Huangdi, le Premier Empereur.' },
    { sky: 'couchant', land: 'loess', sea: 'huanghe', fleets: [{ civ: 'qin', types: ['ba_shu'], n: 1, y: 0.78, x: 0.5, size: 0.48 }, { civ: 'qin', types: ['louchuan_zg', 'dayi', 'zhongyi'], n: 8, y: 0.62, size: 0.1 }], text: 'Il unifie l’écriture, les poids et mesures, la monnaie, et même l’écartement des roues des chars.' },
    { sky: 'nuit', land: 'xianyang', ground: 'loess', fx: ['torches'], text: 'Les armes des six royaumes sont fondues en douze colosses de bronze, dressés devant son palais.' },
    { sky: 'aube', land: 'loess', ground: 'loess', armies: [{ col: '#1e1c1a', acc: '#b8402a', banner: '#141414', y: 0.82, rows: 6, size: 0.035, kind: 'mix', speed: 0.6 }], text: 'Le nom de son royaume, Qin, deviendra celui que le monde entier donne au pays : la Chine.' },
  ] },
};

// ================================================================================================================
// RÈGLES DE LA CAMPAGNE TERRESTRE
// ================================================================================================================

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

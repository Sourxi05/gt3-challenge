// qin.js — Campagne « Le Premier Empereur » : Ying Zheng, roi de Qin, unifie les Royaumes combattants (238 – 221 av. J.-C.).
// 80 batailles : 40 sur l'eau (Fleuve Jaune, canaux de Wei, Huai et Yangzi de Chu, golfe de Bohai) et 40 sur terre,
// sur les cartes géantes, qui s'enchaînent dans l'ordre de l'histoire. Deux arbres de compétences (la flotte, l'armée),
// et chaque victoire ravitaille l'autre armée.
// Sources : Sima Qian, Shiji (chap. 6 « Annales du Premier Empereur », 43 Zhao, 44 Wei, 45 Han, 34 Yan, 40 Chu,
// 46 Tian Qi, 73 Bai Qi et Wang Jian, 81 Lian Po et Li Mu, 86 Jing Ke) ; Sun Zi ; Sun Bin (« Les dix formations »,
// lamelles de Yinqueshan) ; Wu Zixu (traité de guerre navale, Yue jue shu) ; Mozi ; Wei Liaozi ; Xunzi (« Débat sur la guerre »).
// Aucune dépendance au DOM.

import { buildLevels, buildTree, CAMP_DIFF, NUP_KEYS } from './navcamp.js';

// Les sept royaumes (nom affiché, couleur des troupes au sol).
export const KINGDOMS = {
  qin: { n: 'Qin', color: '#222222' }, rebelles: { n: 'les rebelles de Lao Ai', color: '#6a5a3a' }, hann: { n: 'Han', color: '#2a6a7a' },
  zhao: { n: 'Zhao', color: '#c8a030' }, wei: { n: 'Wei', color: '#3a5aa0' }, yan: { n: 'Yan', color: '#2a7a4a' }, chu: { n: 'Chu', color: '#b0201a' }, qi: { n: 'Qi', color: '#6a2a7a' },
};

// Composition des armées de terre de chaque royaume (poids par type de troupe).
// Zhao : la cavalerie à la mode des nomades (« vêtements des Hu, tir à cheval », roi Wuling, 307 av. J.-C.).
// Han : « les arcs puissants et les arbalètes solides du monde viennent tous de Han » (Zhan guo ce).
// Wei : les « wuzu », fantassins à triple armure (Xunzi). Qi : les « jiji », escrimeurs (Xunzi). Chu : la masse et les archers.
// Dans la campagne de Qin, « chevalier » est un char de guerre, « catapulte » un trébuchet à traction.
export const ARMIES = {
  rebelles: { fantassin: 30, piquier: 14, archer: 22, cavalier: 14, soigneur: 6, chevalier: 4 },
  hann: { arbaletrier: 32, bouclier: 18, fantassin: 16, piquier: 12, archer: 8, soigneur: 6, catapulte: 3, tour: 3 },
  zhao: { cavalier: 32, archer: 18, fantassin: 14, piquier: 8, arbaletrier: 10, chevalier: 8, soigneur: 6 },
  wei: { bouclier: 26, arbaletrier: 22, fantassin: 16, piquier: 12, chevalier: 6, catapulte: 6, soigneur: 6, tour: 4 },
  yan: { fantassin: 22, piquier: 14, archer: 16, cavalier: 18, chevalier: 14, soigneur: 6 },
  chu: { fantassin: 26, archer: 22, piquier: 12, cavalier: 10, chevalier: 10, bouclier: 8, soigneur: 6, catapulte: 4 },
  qi: { fantassin: 24, arbaletrier: 18, cavalier: 12, chevalier: 10, piquier: 12, archer: 12, soigneur: 6, catapulte: 4 },
};

// Noms des troupes au sol dans la campagne de Qin (les règles ne changent pas).
export const QIN_UNIT_NAMES = {
  fantassin: ['Fantassin au ji', 'L’infanterie de ligne, armée du ji, la hallebarde-poignard chinoise.'],
  piquier: ['Lancier (mao)', 'Sa longue lance mao arrête les charges des chars et des cavaliers.'],
  bouclier: ['Bouclier lourd', 'Grand bouclier de bois laqué et armure de lamelles : le mur de la ligne.'],
  archer: ['Archer', 'Arc composite : tire loin, mais rate souvent.'],
  arbaletrier: ['Arbalétrier', 'L’arme reine de Qin : gâchette de bronze, carreaux à trois arêtes. Perce les armures.'],
  cavalier: ['Cavalier', 'Cavalerie légère à la mode des steppes : rapide, elle fond sur les tireurs.'],
  chevalier: ['Char de guerre', 'Char à deux chevaux : un cocher, un archer, un hallebardier. Une charge terrible, mais les lances l’arrêtent.'],
  soigneur: ['Médecin', 'Soigne les blessés autour de lui.'],
  catapulte: ['Trébuchet à traction', 'Machine de jet tirée à la corde par une équipe (décrite par les mohistes) : portée immense.'],
  tour: ['Tour de guet', 'Tour de bois montée par un arbalétrier.'],
  roi: ['Général', 'Le général de l’armée.'],
};

// ---------------------------------------------------------------------------------------------------------------
// Les 80 batailles. kind : 'eau' (flotte) ou 'terre' (armée, carte géante). strat : stratégie de l'armée ennemie
// (rules.js, ZHANGUO) ; doc : doctrine navale (navdata.js).
// ---------------------------------------------------------------------------------------------------------------
const E = (o) => ({ kind: 'eau', ...o }), T = (o) => ({ kind: 'terre', ...o });
const RAW = [
  // ===== I. Le jeune roi (238 – 234) =====
  T({ t: 'La révolte de Lao Ai', y: '238 av. J.-C.', place: 'Xianyang', foe: 'rebelles', strat: 'shuzhen', map: 'geante', cine: 'qin_intro',
    txt: 'Vous avez vingt et un ans. À Yong, on vous coiffe du bonnet viril : vous régnerez seul. Le jour même, le marquis Lao Ai, favori de la reine mère, vole les sceaux et marche sur Xianyang. « Le roi ordonna au chancelier de lever des troupes et d’attaquer Ai » (Shiji 6).' }),
  E({ t: 'Les barques de la Wei', y: '238 av. J.-C.', place: 'Rivière Wei', foe: 'rebelles', roster: ['qiaochuan', 'xiaoyi', 'fang'], doc: ['yuanzhen'], map: 'riviere',
    txt: 'Les rebelles vaincus fuient par la rivière Wei. Une récompense d’un million de pièces est promise pour Lao Ai vivant. Ne les laissez pas atteindre le Fleuve Jaune.' }),
  E({ t: 'Le canal de Zheng Guo', y: '237 av. J.-C.', place: 'Plaine de Guanzhong', foe: 'hann', doc: ['nuzhen', 'yuanzhen'], map: 'riviere', goal: 'escorte', escort: ['fang', 'fang'],
    txt: 'L’ingénieur Zheng Guo était un espion de Han, envoyé pour épuiser Qin dans un chantier géant. Vous l’avez gardé : son canal fera de la plaine un grenier. Des saboteurs de Han attaquent les barges ; escortez-les.' }),
  T({ t: 'Les murailles de Ye', y: '236 av. J.-C.', place: 'Ye', foe: 'zhao', strat: 'fangzhen', map: 'geante',
    txt: 'Li Si vous a convaincu de garder les conseillers étrangers. Wang Jian, Huan Yi et Yang Duanhe attaquent ensemble la ville de Ye, au royaume de Zhao.' }),
  E({ t: 'Le gué de Linjin', y: '236 av. J.-C.', place: 'Fleuve Jaune', foe: 'zhao', doc: ['zhuixing', 'jianzao'], map: 'fleuve',
    txt: 'Pour frapper Zhao, l’armée doit passer le Fleuve Jaune au gué de Linjin. Les barques de Zhao gardent la rive est. Le fleuve est jaune de limon et le courant puissant.' }),
  T({ t: 'Les neuf villes', y: '236 av. J.-C.', place: 'Autour de Ye', foe: 'zhao', strat: 'yanxing', map: 'fleuve',
    txt: '« Ils prirent neuf villes » (Shiji 6). L’armée de Zhao tente de dégager Anyang, de l’autre côté de la rivière.' }),
  E({ t: 'La rivière Zhang', y: '235 av. J.-C.', place: 'Rivière Zhang', foe: 'zhao', doc: ['zhuixing', 'jianzao'], map: 'riviere',
    txt: 'La rivière Zhang marque la frontière. Zhao y a rassemblé tout ce qui flotte.' }),
  T({ t: 'Wucheng', y: '234 av. J.-C.', place: 'Wucheng', foe: 'zhao', strat: 'limu_ailes', map: 'geante',
    txt: 'Le général Huan Yi pousse vers Pingyang et Wucheng. La cavalerie de Zhao rôde sur vos ailes.' }),
  E({ t: 'Les convois de Huan Yi', y: '234 av. J.-C.', place: 'Fleuve Jaune', foe: 'zhao', doc: ['jianzao', 'zhuixing'], map: 'fleuve', goal: 'escorte', escort: ['fang', 'fang'],
    txt: 'Cent mille hommes mangent beaucoup. Escortez le grain sur le Fleuve Jaune jusqu’à l’armée de Huan Yi.' }),
  T({ t: 'Pingyang', y: '234 av. J.-C.', place: 'Pingyang', foe: 'zhao', strat: 'fangzhen', map: 'geante', boss: 1, chief: 'Hu Zhe', cineAfter: 'qin_limu',
    txt: '« Huan Yi attaqua Pingyang, tua le général de Zhao Hu Zhe et coupa cent mille têtes » (Shiji 6). Écrasez l’armée de Hu Zhe.' }),
  // ===== II. Le rempart de Li Mu (233 – 231) =====
  E({ t: 'La flotte du Hedong', y: '233 av. J.-C.', place: 'Fleuve Jaune, Hedong', foe: 'zhao', doc: ['limu', 'jianzao'], map: 'fleuve',
    txt: 'Zhao rappelle des frontières du nord son meilleur général, Li Mu, le vainqueur des Xiongnu. Ses barques surveillent déjà le fleuve.' }),
  T({ t: 'Yi’an', y: '233 av. J.-C.', place: 'Yi’an', foe: 'zhao', strat: 'yanxing', map: 'geante',
    txt: 'Huan Yi s’enfonce vers Chili et Yi’an. Tout va bien… trop bien.' }),
  T({ t: 'Feixia', y: '233 av. J.-C.', place: 'Fei', foe: 'zhao', strat: 'limu_ailes', map: 'geante', fk: 1.12,
    txt: 'Le piège de Li Mu se referme : « Li Mu attaqua et écrasa l’armée de Qin à Fei » (Shiji 81). L’histoire dit que Huan Yi fut battu. Sauvez l’armée : tenez le terrain et brisez les ailes de Li Mu.' }),
  E({ t: 'La retraite par le fleuve', y: '233 av. J.-C.', place: 'Fleuve Jaune', foe: 'zhao', doc: ['limu', 'zhuixing'], map: 'fleuve', goal: 'escorte', escort: ['fang', 'dayi'],
    txt: 'Les survivants de Feixia doivent repasser le fleuve. La flotte les ramène, sous les flèches de Zhao.' }),
  E({ t: 'Les barques de Li Mu', y: '232 av. J.-C.', place: 'Rivière Zhang', foe: 'zhao', doc: ['jianzao', 'limu'], map: 'riviere',
    txt: 'Li Mu ne sort jamais au hasard. Ses barques semblent fuir… méfiez-vous des berges.' }),
  T({ t: 'Fanwu', y: '232 av. J.-C.', place: 'Fanwu', foe: 'zhao', strat: 'limu_ailes', map: 'fleuve',
    txt: 'Qin attaque par deux routes, vers Ye et vers Taiyuan. À Fanwu, Li Mu vous attend encore.' }),
  E({ t: 'Le grain de Taiyuan', y: '232 av. J.-C.', place: 'Rivière Fen', foe: 'zhao', doc: ['jianzao'], map: 'riviere', goal: 'capturer', count: 3,
    txt: 'Les barges de Zhao descendent la rivière Fen chargées de grain. Prenez-en trois : chaque sac pris à l’ennemi en vaut vingt des vôtres, dit Sun Zi.' }),
  T({ t: 'Nanyang', y: '231 av. J.-C.', place: 'Nanyang', foe: 'hann', strat: 'nuzhen', map: 'geante',
    txt: 'Effrayé, le roi de Han vous cède la terre de Nanyang. Ses garnisons refusent de partir : leurs arbalètes tirent à six cents pas.' }),
  E({ t: 'La Ying en crue', y: '231 av. J.-C.', place: 'Rivière Ying', foe: 'hann', doc: ['nuzhen', 'zg_yiyi'], map: 'riviere', weather: 'crue', current: [-0.6, 0],
    txt: 'Les pluies d’automne font déborder la Ying. Les bateaux d’arbalétriers de Han en profitent.' }),
  T({ t: 'Li Mu', y: '231 av. J.-C.', place: 'Frontière de Zhao', foe: 'zhao', strat: 'limu_ailes', map: 'geante', boss: 1, chief: 'Li Mu', cineAfter: 'qin_han',
    txt: 'Face à face avec Li Mu. « Tant que Li Mu vivra, Zhao ne tombera pas », disent vos généraux. Battez-le sur le terrain : il reculera en bon ordre… et il faudra trouver autre chose.' }),
  // ===== III. La chute de Han et la mort de Li Mu (230 – 228) =====
  E({ t: 'La flotte de la Ying', y: '230 av. J.-C.', place: 'Rivière Ying', foe: 'hann', doc: ['nuzhen', 'yuanzhen'], map: 'riviere',
    txt: 'Le préfet Teng marche sur Han, le plus petit des royaumes. Sa flotte de rivière tient la Ying.' }),
  T({ t: 'Les arbalètes de Han', y: '230 av. J.-C.', place: 'Yingchuan', foe: 'hann', strat: 'nuzhen', map: 'geante',
    txt: 'L’armée de Han se range derrière ses boucliers : un mur d’arbalètes. Approchez vite ou contournez-la.' }),
  E({ t: 'Les remparts de Xinzheng', y: '230 av. J.-C.', place: 'Rivière Wei de Han', foe: 'hann', doc: ['nuzhen'], map: 'riviere', forts: [{ x: 1500, y: 140, team: 1, troops: { nu_han: 8 } }],
    txt: 'Xinzheng, la capitale de Han, est bâtie entre deux rivières. Prenez le contrôle de l’eau sous ses remparts.' }),
  T({ t: 'Xinzheng', y: '230 av. J.-C.', place: 'Xinzheng', foe: 'hann', strat: 'fangzhen', map: 'fleuve',
    txt: '« Le préfet Teng attaqua Han et prit le roi An. Tout son territoire devint la commanderie de Yingchuan » (Shiji 6). Le premier royaume tombe.' }),
  E({ t: 'Le tremblement de terre', y: '229 av. J.-C.', place: 'Fleuve Jaune', foe: 'zhao', doc: ['limu', 'zhuixing'], map: 'fleuve', weather: 'crue', current: [0.9, 0],
    txt: 'Un grand tremblement de terre secoue Zhao, puis vient la famine. Le fleuve charrie des débris ; Zhao tente quand même de le tenir.' }),
  T({ t: 'La passe de Jingxing', y: '229 av. J.-C.', place: 'Jingxing', foe: 'zhao', strat: 'limu_ailes', map: 'geante',
    txt: 'Wang Jian descend par la passe de Jingxing avec l’armée de Shangdi, Yang Duanhe vient du sud avec celle de Henei. Li Mu et Sima Shang les attendent.' }),
  E({ t: 'Yang Duanhe passe le fleuve', y: '229 av. J.-C.', place: 'Fleuve Jaune', foe: 'zhao', doc: ['jianzao', 'yuanzhen'], map: 'fleuve', goal: 'escorte', escort: ['fang', 'fang'],
    txt: 'L’armée de Henei doit traverser. Faites passer les radeaux.' }),
  T({ t: 'Le piège de Guo Kai', y: '229 av. J.-C.', place: 'Zhao', foe: 'zhao', strat: 'yanxing', map: 'geante',
    txt: 'Qin a payé de l’or au ministre Guo Kai, qui accuse Li Mu de trahison. Le roi de Zhao le fait exécuter. Sima Shang, son second, livre une dernière bataille avant d’être démis.' }),
  E({ t: 'La Zhang en hiver', y: '228 av. J.-C.', place: 'Rivière Zhang', foe: 'zhao', doc: ['zhuixing'], map: 'riviere',
    txt: 'Sans Li Mu, la flotte de Zhao attaque sans finesse. Montrez-lui ce qu’elle a perdu.' }),
  T({ t: 'Zhao Cong', y: '228 av. J.-C.', place: 'Zhao', foe: 'zhao', strat: 'fangzhen', map: 'geante', boss: 1, chief: 'Zhao Cong', cineAfter: 'qin_handan',
    txt: 'Zhao Cong et Yan Ju remplacent Li Mu. « Wang Jian écrasa Zhao et tua Zhao Cong » (Shiji 81). La route de Handan est ouverte.' }),
  // ===== IV. Handan et le poignard de Jing Ke (228 – 226) =====
  T({ t: 'Handan', y: '228 av. J.-C.', place: 'Handan', foe: 'zhao', strat: 'yuanzhen', map: 'fleuve',
    txt: 'Vous êtes né à Handan, fils d’un otage. Aujourd’hui vous y revenez en conquérant. Wang Jian et Qiang Lei prennent la ville ; le roi Qian est capturé à Dongyang.' }),
  E({ t: 'La fuite du prince Jia', y: '228 av. J.-C.', place: 'Rivière Hutuo', foe: 'zhao', doc: ['jianzao'], map: 'riviere',
    txt: 'Le prince Jia s’enfuit vers Dai avec quelques centaines de fidèles. Son escorte se sacrifie sur la rivière Hutuo pour le couvrir.' }),
  T({ t: 'Les fidèles de Zhao', y: '228 av. J.-C.', place: 'Dongyang', foe: 'zhao', strat: 'shuzhen', map: 'geante',
    txt: 'Des seigneurs de Zhao refusent la défaite et tiennent les campagnes de Dongyang.' }),
  E({ t: 'Les bateaux de Zhongshan', y: '227 av. J.-C.', place: 'Rivière Hutuo', foe: 'yan', doc: ['jingke', 'yuanzhen'], map: 'riviere',
    txt: 'Wang Jian campe à Zhongshan, face au royaume de Yan. Les barques de Yan viennent tâter vos défenses.' }),
  T({ t: 'Les cavaliers de Dai', y: '227 av. J.-C.', place: 'Dai', foe: 'zhao', strat: 'limu_ailes', map: 'geante',
    txt: 'Le prince Jia s’est proclamé roi de Dai et s’allie à Yan. Ses cavaliers des steppes harcèlent vos lignes.' }),
  E({ t: 'Le vent de la rivière Yi', y: '227 av. J.-C.', place: 'Rivière Yi', foe: 'yan', doc: ['jingke'], map: 'riviere', cine: 'qin_jingke',
    txt: 'Au palais, Jing Ke a déroulé la carte : le poignard est apparu. Vous avez tourné autour d’une colonne avant de tirer votre épée. Maintenant, Qin frappe Yan. Sur la rivière Yi, leurs barques visent votre navire amiral.' }),
  T({ t: 'La bataille de la rivière Yi', y: '226 av. J.-C.', place: 'Rivière Yi', foe: 'yan', strat: 'zhuixing', map: 'fleuve',
    txt: '« Yan et Dai envoyèrent leurs troupes contre Qin ; l’armée de Qin les écrasa à l’ouest de la rivière Yi » (Shiji 6).' }),
  E({ t: 'Les barques de Yan', y: '226 av. J.-C.', place: 'Rivière Yi', foe: 'yan', doc: ['jingke', 'zhuixing'], map: 'riviere', goal: 'amiral', flag: 'zhongyi',
    txt: 'Le prince Dan, qui avait envoyé Jing Ke, fuit sur le fleuve. Coulez son navire.' }),
  E({ t: 'Les marais de Ji', y: '226 av. J.-C.', place: 'Marais de Ji', foe: 'yan', doc: ['yuanzhen', 'jianzao'], map: 'delta',
    txt: 'Autour de Ji, la capitale de Yan, s’étendent des marais. Leur flotte s’y cache.' }),
  T({ t: 'Ji, capitale de Yan', y: '226 av. J.-C.', place: 'Ji', foe: 'yan', strat: 'zhuixing', map: 'geante', boss: 1, chief: 'le prince Dan', cineAfter: 'qin_daliang',
    txt: 'L’armée de Yan livre bataille devant Ji. Après elle, le roi Xi s’enfuira jusqu’au Liaodong… et fera tuer son propre fils Dan pour vous apaiser.' }),
  // ===== V. Les eaux de Daliang (225) =====
  T({ t: 'Les marches de Wei', y: '225 av. J.-C.', place: 'Wei', foe: 'wei', strat: 'fangzhen', map: 'geante',
    txt: 'Wang Ben, fils de Wang Jian, marche sur Wei. Les wuzu de Wei, fantassins à triple armure, se rangent en carré.' }),
  E({ t: 'Le canal Honggou', y: '225 av. J.-C.', place: 'Canal du Hong', foe: 'wei', doc: ['wuzixu', 'zg_yiyi'], map: 'riviere',
    txt: 'Le Honggou, le « canal des oies sauvages », relie le Fleuve Jaune à la Huai. C’est le cœur de Wei, et sa flotte le garde.' }),
  T({ t: 'Les wuzu', y: '225 av. J.-C.', place: 'Wei', foe: 'wei', strat: 'wuzu_carre', map: 'geante',
    txt: 'Xunzi les décrit : triple armure, arbalète de douze dan, cinquante carreaux, une hallebarde, trois jours de vivres, cent li en une demi-journée. Ils sont lents. Ne les laissez pas vous rattraper.' }),
  E({ t: 'La digue du Fleuve Jaune', y: '225 av. J.-C.', place: 'Fleuve Jaune', foe: 'wei', doc: ['zhuixing', 'wuzixu'], map: 'fleuve', goal: 'survivre', time: 150,
    txt: 'Wang Ben a un plan fou : détourner le Fleuve Jaune sur Daliang. Les terrassiers creusent ; la flotte de Wei veut les noyer. Tenez.' }),
  E({ t: 'Daliang encerclée', y: '225 av. J.-C.', place: 'Daliang', foe: 'wei', doc: ['yuanzhen', 'zg_yiyi'], map: 'delta', forts: [{ x: 1600, y: 160, team: 1, troops: { arbaletrier: 8 } }],
    txt: 'Daliang est encerclée par l’eau. Coupez-la de ses bateaux.' }),
  T({ t: 'Les sorties de Daliang', y: '225 av. J.-C.', place: 'Daliang', foe: 'wei', strat: 'zhuixing', map: 'fleuve',
    txt: 'Les assiégés tentent une sortie pour détruire les digues.' }),
  E({ t: 'Lâcher les eaux', y: '225 av. J.-C.', place: 'Daliang', foe: 'wei', doc: ['wuzixu', 'zg_huogong'], map: 'delta', weather: 'crue', current: [1.6, 0], goal: 'amiral', flag: 'louchuan_zg',
    txt: '« Wang Ben attaqua Wei ; il amena les eaux du fleuve et du canal sur Daliang » (Shiji 6). Le flot emporte tout. Le navire-tour de Wei tente de fuir : coulez-le.' }),
  T({ t: 'Les murailles s’effondrent', y: '225 av. J.-C.', place: 'Daliang', foe: 'wei', strat: 'wuzu_carre', map: 'fleuve',
    txt: 'Après trois mois, les murailles détrempées s’écroulent. L’armée de Wei sort pour un dernier combat.' }),
  E({ t: 'Les derniers bateaux de Wei', y: '225 av. J.-C.', place: 'Canal du Hong', foe: 'wei', doc: ['zg_yiyi', 'yuanzhen'], map: 'riviere', goal: 'capturer', count: 3,
    txt: 'Des bateaux tentent d’emporter le trésor de Wei vers Chu. Prenez-les.' }),
  T({ t: 'La reddition du roi Jia', y: '225 av. J.-C.', place: 'Daliang', foe: 'wei', strat: 'fangzhen', map: 'geante', boss: 1, chief: 'la garde du roi Jia', cineAfter: 'qin_chu',
    txt: '« La ville fut détruite ; le roi demanda à se rendre » (Shiji 6). Sa garde se bat jusqu’au bout. Le troisième royaume tombe.' }),
  // ===== VI. Le Sud : Li Xin et Xiang Yan (225 – 224) =====
  T({ t: 'Pingyu', y: '225 av. J.-C.', place: 'Pingyu', foe: 'chu', strat: 'gouxing', map: 'geante',
    txt: 'Vous avez demandé : combien d’hommes pour Chu ? Le jeune Li Xin a dit deux cent mille, le vieux Wang Jian six cent mille. Vous avez choisi Li Xin. Il attaque Pingyu.' }),
  E({ t: 'La rivière Ru', y: '225 av. J.-C.', place: 'Rivière Ru', foe: 'chu', doc: ['wuzixu', 'gouju'], map: 'riviere',
    txt: 'Chu a la meilleure flotte du monde : celle qu’a équipée Gongshu Ban, avec ses « crochets et repoussoirs ».' }),
  T({ t: 'La ville de Qin', y: '225 av. J.-C.', place: 'Qin (Chu)', foe: 'chu', strat: 'xuanxiang', map: 'geante',
    txt: 'Meng Tian attaque la ville de Qin, au royaume de Chu (elle porte le même nom que votre royaume). Les étendards de Chu sont partout… trop nombreux ?' }),
  E({ t: 'La Huai', y: '225 av. J.-C.', place: 'Rivière Huai', foe: 'chu', doc: ['gouju', 'wuzixu', 'zg_huogong'], map: 'fleuve', sea: 'asie',
    txt: 'Sur la Huai, la flotte de Chu vous attend, grands yi au centre, petits yi sur les ailes.' }),
  T({ t: 'Yanying', y: '225 av. J.-C.', place: 'Yan et Ying', foe: 'chu', strat: 'gouxing', map: 'fleuve',
    txt: '« Li Xin attaqua Yan-Ying et la prit. » Tout semble gagné.' }),
  E({ t: 'Les marais de Yunmeng', y: '225 av. J.-C.', place: 'Yunmeng', foe: 'chu', doc: ['jianzao', 'xuanxiang'], map: 'archipel', sea: 'asie',
    txt: 'Dans le grand marais de Yunmeng, les barques de Chu fuient devant vous. Trop facilement.' }),
  T({ t: 'Chengfu', y: '225 av. J.-C.', place: 'Chengfu', foe: 'chu', strat: 'xiangyan', map: 'geante', fk: 1.15,
    txt: '« Les gens de Chu le suivirent trois jours et trois nuits sans s’arrêter, écrasèrent l’armée de Li Xin, entrèrent dans deux camps et tuèrent sept commandants » (Shiji 73). Le général Xiang Yan attaque. Sauvez l’armée.' }),
  E({ t: 'La retraite par la Huai', y: '225 av. J.-C.', place: 'Rivière Huai', foe: 'chu', doc: ['gouju', 'zhuixing'], map: 'fleuve', sea: 'asie', goal: 'escorte', escort: ['fang', 'dayi'],
    txt: 'Les débris de l’armée de Li Xin doivent repasser la Huai. La flotte de Chu les poursuit.' }),
  E({ t: 'La trahison de Changping', y: '224 av. J.-C.', place: 'Ying', foe: 'chu', doc: ['zg_huogong', 'gouju'], map: 'riviere', sea: 'asie',
    txt: 'Le seigneur de Changping, prince de Chu et ancien chancelier de Qin, se retourne contre vous à Ying. Ses bateaux brûlent les vôtres au mouillage.' }),
  T({ t: 'Xiang Yan', y: '224 av. J.-C.', place: 'Chu', foe: 'chu', strat: 'xiangyan', map: 'geante', boss: 1, chief: 'Xiang Yan', cineAfter: 'qin_wangjian',
    txt: 'Xiang Yan poursuit son avantage. Arrêtez-le avant qu’il marche vers le nord. Puis il faudra aller chercher le vieux Wang Jian chez lui, et lui donner ses six cent mille hommes.' }),
  // ===== VII. Wang Jian et les six cent mille (224 – 222) =====
  T({ t: 'Le camp de Wang Jian', y: '224 av. J.-C.', place: 'Chu', foe: 'chu', strat: 'xiangyan', map: 'geante', fk: 1.05,
    txt: 'Wang Jian se retranche et refuse le combat. Ses soldats se baignent, mangent bien, jouent à lancer des pierres. Chu attaque le camp encore et encore. « Reposé, attendre celui qui est fatigué » (Sun Zi).' }),
  E({ t: 'Le ravitaillement par la Ying', y: '224 av. J.-C.', place: 'Rivière Ying', foe: 'chu', doc: ['gouju', 'jianzao'], map: 'riviere', goal: 'escorte', escort: ['fang', 'fang'],
    txt: 'Six cent mille hommes au camp : les barges de grain ne doivent jamais s’arrêter.' }),
  T({ t: 'Qinan', y: '223 av. J.-C.', place: 'Qinan', foe: 'chu', strat: 'gouxing', map: 'fleuve',
    txt: 'Lassée, l’armée de Chu se retire vers l’est. Wang Jian bondit : « il les poursuivit jusqu’au sud de Qi, tua leur général Xiang Yan » (Shiji 73).' }),
  E({ t: 'La porte de Shouchun', y: '223 av. J.-C.', place: 'Rivière Huai', foe: 'chu', doc: ['wuzixu', 'gouju'], map: 'fleuve', sea: 'asie',
    txt: 'Shouchun, la dernière capitale de Chu, est sur la Huai. Sa flotte en garde la porte.' }),
  T({ t: 'Shouchun', y: '223 av. J.-C.', place: 'Shouchun', foe: 'chu', strat: 'yuanzhen', map: 'fleuve',
    txt: 'Le roi Fuchu de Chu est fait prisonnier. Mais Chu est immense, et ne se rend pas d’un coup.' }),
  E({ t: 'Le Yuhuang', y: '223 av. J.-C.', place: 'Yangzi', foe: 'chu', doc: ['wuzixu', 'gouju', 'zg_huogong'], map: 'fleuve', sea: 'asie', goal: 'amiral', flag: 'yuhuang', fk: 1.1,
    txt: 'Sur le Yangzi, le grand navire royal de Chu, le Yuhuang, pris jadis au roi de Wu, mène la dernière flotte du Sud. Coulez-le.' }),
  T({ t: 'Le roi Changping', y: '223 av. J.-C.', place: 'Huainan', foe: 'chu', strat: 'xuanxiang', map: 'geante',
    txt: 'Xiang Yan a fait roi le seigneur de Changping. Ils se battent pour la dernière fois.' }),
  E({ t: 'Le lac Dongting', y: '222 av. J.-C.', place: 'Lac Dongting', foe: 'chu', doc: ['jianzao', 'xuanxiang'], map: 'archipel', sea: 'asie',
    txt: '« Wang Jian soumit les terres de Chu au sud du Yangzi. » Les seigneurs du Sud se cachent dans les îles du lac.' }),
  E({ t: 'Les navires de Yue', y: '222 av. J.-C.', place: 'Kuaiji', foe: 'chu', roster: ['qiaochuan', 'xiaoyi', 'gechuan', 'huochuan_zg', 'dayi'], doc: ['zhuixing', 'zg_huogong'], map: 'cote', sea: 'asie',
    txt: 'Les seigneurs de Yue, peuple de marins et de nageurs, défendent la côte de Kuaiji.' }),
  T({ t: 'Les seigneurs de Yue', y: '222 av. J.-C.', place: 'Kuaiji', foe: 'chu', strat: 'shuzhen', map: 'geante', boss: 1, chief: 'les seigneurs de Yue', cineAfter: 'qin_qi',
    txt: '« Il soumit le seigneur de Yue et fonda la commanderie de Kuaiji » (Shiji 6). Le quatrième royaume a disparu.' }),
  // ===== VIII. L'unification (222 – 221) =====
  E({ t: 'Le golfe de Bohai', y: '222 av. J.-C.', place: 'Golfe de Bohai', foe: 'yan', doc: ['jingke', 'yuanzhen'], map: 'cote', sea: 'asie',
    txt: 'Wang Ben part vers le Liaodong, où le roi de Yan s’est réfugié. La flotte longe la côte du golfe.' }),
  T({ t: 'Le Liaodong', y: '222 av. J.-C.', place: 'Liaodong', foe: 'yan', strat: 'zhuixing', map: 'geante',
    txt: '« Wang Ben attaqua le Liaodong et prit Xi, roi de Yan » (Shiji 6).' }),
  E({ t: 'La rivière Liao', y: '222 av. J.-C.', place: 'Rivière Liao', foe: 'yan', doc: ['jianzao', 'jingke'], map: 'riviere',
    txt: 'Les derniers fidèles de Yan tiennent la rivière Liao.' }),
  T({ t: 'Dai', y: '222 av. J.-C.', place: 'Dai', foe: 'zhao', strat: 'limu_ailes', map: 'geante',
    txt: '« Il revint attaquer Dai et prit Jia, roi de Dai. » Le dernier prince de Zhao.' }),
  E({ t: 'Les rochers de Jieshi', y: '221 av. J.-C.', place: 'Jieshi', foe: 'qi', doc: ['weiwei', 'jianzao'], map: 'cote', sea: 'asie',
    txt: 'Il ne reste que Qi, le royaume de la mer et du sel. Ses navires de haute mer croisent devant les rochers de Jieshi.' }),
  T({ t: 'L’armée de l’Ouest', y: '221 av. J.-C.', place: 'Frontière de Qi', foe: 'qi', strat: 'maling', map: 'geante',
    txt: 'Le ministre Hou Sheng, payé par Qin, a conseillé au roi Jian de ne jamais aider ses voisins. Trop tard, Qi masse son armée à l’ouest. Ses généraux se souviennent de Maling.' }),
  E({ t: 'La rivière Ji', y: '221 av. J.-C.', place: 'Rivière Ji', foe: 'qi', doc: ['weiwei', 'wuzixu'], map: 'riviere',
    txt: 'La rivière Ji mène à Linzi. Qi y a ramené sa flotte.' }),
  T({ t: 'Par le nord', y: '221 av. J.-C.', place: 'Nord de Qi', foe: 'qi', strat: 'weiwei_terre', map: 'fleuve',
    txt: 'Wang Ben ne vient pas de l’ouest, où l’attend Qi, mais du nord, par l’ancien royaume de Yan.' }),
  E({ t: 'La flotte de Qi', y: '221 av. J.-C.', place: 'Embouchure du Fleuve Jaune', foe: 'qi', doc: ['weiwei', 'wuzixu', 'zg_huogong'], map: 'estuaire', sea: 'asie', boss: 1, goal: 'amiral', flag: 'haichuan_qi',
    txt: 'À l’embouchure du Fleuve Jaune, toute la flotte de Qi se range une dernière fois. Coulez le navire amiral : plus personne ne vous résistera sur l’eau.' }),
  T({ t: 'Linzi', y: '221 av. J.-C.', place: 'Linzi', foe: 'qi', strat: 'maling', map: 'geante', boss: 1, chief: 'la garde de Linzi', cineAfter: 'qin_fin',
    txt: 'Linzi, la plus grande ville du monde, sept cent mille habitants. L’histoire dit que le roi Jian se rendit sans combattre ; sa garde, elle, veut se battre. Une victoire, et les sept royaumes n’en feront plus qu’un.' }),
];

// ---------------------------------------------------------------------------------------------------------------
// Flotte de Qin : arbre et paramètres des batailles sur l'eau (mêmes règles que les autres campagnes navales).
// ---------------------------------------------------------------------------------------------------------------
const QIN_NAV = {
  id: 'qin_eau', n: 'La flotte de Qin', era: 2, civ: 'qin', sea: 'huanghe', map: 'fleuve', money: 'banliang', seed: 13, current: [0.6, 0],
  b0: 230, g: 0.07, cap0: 6, free: 2,
  ships: ['qiaochuan', 'xiaoyi', 'fang', 'zhongyi', 'tumao', 'dayi', 'gechuan', 'huochuan_zg', 'louchuan_zg', 'ba_shu'],
  tree: {
    tir: [['Gâchettes de bronze', { up: { reload: 10 } }, 2, 'Pièces standardisées, interchangeables d’une arbalète à l’autre : recharge −10 %.'],
      ['Carreaux à trois arêtes', { up: { shot: 15 } }, 2, 'Les pointes triangulaires de bronze de Qin percent mieux (+15 %).'],
      ['Tir par rangs', { up: { acc: 8 } }, 3, 'Un rang tire, un rang arme, un rang avance : +8 points de précision.'],
      ['Arbalètes de rempart', { up: { shot: 15 } }, 3, '+15 % de dégâts des tirs.'],
      ['L’œil du général', { up: { acc: 10 } }, 4, '+10 points de précision.']],
    equipage: [['Les lois de Shang Yang', { up: { crew: 10 } }, 2, 'Discipline de fer : +10 % de vie.'],
      ['Les vingt rangs de mérite', { up: { melee: 12 } }, 2, 'Chaque ennemi abattu vaut un rang : +12 % au corps à corps.'],
      ['Ruishi', { sub: { ji: 'ruishi' } }, 3, 'Les fantassins au ji deviennent des ruishi, l’élite de Qin.'],
      ['Crochets longs', { up: { melee: 15 } }, 3, '+15 % au corps à corps : les crochets retiennent l’ennemi.'],
      ['L’armée du Noir', { up: { crew: 15 } }, 4, '+15 % de vie.']],
    coque: [['Cèdres de Shu', { up: { hull: 12 } }, 2, '+12 % de coque.'],
      ['Rameurs de Ba', { up: { speed: 8 } }, 2, '+8 % de vitesse.'],
      ['Peaux de bœuf crues', { up: { fire: 35 } }, 2, 'Les navires prennent moins feu (−35 %).'],
      ['Proues renforcées', { up: { ram: 20, hull: 5 } }, 3, '+20 % au choc, +5 % de coque.'],
      ['Chantiers de Ba-Shu', { up: { hull: 15, speed: 5 } }, 4, '+15 % de coque, +5 % de vitesse.']],
    cmd: [['Greniers de Guanzhong', { gold: 10 }, 1, '+10 % de trésor.'],
      ['Capitaines de la Wei', { cap: 2 }, 2, '+2 navires par bataille.'],
      ['Le canal de Zheng Guo', { gold: 15 }, 3, '+15 % de trésor.'],
      ['La flotte de Ba-Shu', { cap: 2 }, 3, '+2 navires par bataille.'],
      ['Le mandat du Ciel', { up: { hull: 5, crew: 5, melee: 5, shot: 5 } }, 5, '+5 % en tout.']],
  },
};

// ---------------------------------------------------------------------------------------------------------------
// Armée de Qin : arbre de l'armée de terre (même format d'effets que campaign.js).
// eff : { unlock } | { cap } | { gold } | { all: { hp|dmg } } | { up: { ... } } (pour la troupe de la branche) | { order: 1|2 }
// ---------------------------------------------------------------------------------------------------------------
const LN = (id, br, p, cost, name, eff, desc) => ({ id: 'qin_terre.' + id, br, p: p ? 'qin_terre.' + p : null, cost, name, eff, desc });
export const LAND_BRANCHES = { cmd: ['👑', 'Commandement'], arbaletrier: ['🏹', 'Arbalétriers'], fantassin: ['⚔', 'Infanterie'], cavalier: ['🐎', 'Cavalerie et chars'], siege: ['🏯', 'Siège et soutien'] };
export const LAND_NODES = [
  LN('a0', 'arbaletrier', null, 0, 'Arbalétriers de Qin', { unlock: 'arbaletrier' }, 'L’arme reine de l’armée de Qin.'),
  LN('a1', 'arbaletrier', 'a0', 2, 'Gâchettes de bronze', { up: { cd: 10 } }, 'Pièces standardisées : recharge −10 %.'),
  LN('a2', 'arbaletrier', 'a1', 2, 'Carreaux à trois arêtes', { up: { dmg: 15, pierce: 30 } }, '+15 % de dégâts ; le carreau traverse et blesse un second ennemi (30 %).'),
  LN('a3', 'arbaletrier', 'a2', 3, 'Tir par rangs', { up: { cd: 12 } }, 'Un rang tire, un rang arme : recharge −12 %.'),
  LN('a4', 'arbaletrier', 'a3', 3, 'Archers', { unlock: 'archer' }, 'Des archers, moins précis mais moins chers.'),
  LN('a5', 'arbaletrier', 'a4', 3, 'Arbalètes de rempart', { up: { rng: 1000, dmg: 10 } }, 'Portée +1 case, +10 % de dégâts.'),
  LN('a6', 'arbaletrier', 'a5', 4, 'Pluie de carreaux', { up: { cd: 15, hp: 15 } }, 'Recharge −15 %, +15 % de vie.'),
  LN('f0', 'fantassin', null, 0, 'Fantassins au ji', { unlock: 'fantassin' }, 'L’infanterie de ligne.'),
  LN('f1', 'fantassin', 'f0', 2, 'Armure de lamelles', { up: { hp: 15, red: 8 } }, '+15 % de vie, −8 % de dégâts reçus.'),
  LN('f2', 'fantassin', 'f1', 2, 'Lanciers (mao)', { unlock: 'piquier' }, 'Des lances longues contre les chars et les cavaliers.'),
  LN('f3', 'fantassin', 'f2', 3, 'Boucliers lourds', { unlock: 'bouclier' }, 'Le mur de la ligne.'),
  LN('f4', 'fantassin', 'f3', 3, 'Ruishi', { up: { dmg: 20, hp: 10 } }, 'L’élite de Qin : +20 % de dégâts, +10 % de vie.'),
  LN('f5', 'fantassin', 'f4', 4, 'Les vingt rangs de mérite', { all: { dmg: 8 } }, 'Toute l’armée : +8 % de dégâts.'),
  LN('f6', 'fantassin', 'f5', 4, 'Formation serrée', { up: { form: 20 } }, 'Les fantassins collés à deux alliés reçoivent 20 % de dégâts en moins.'),
  LN('c1', 'cavalier', null, 2, 'Cavaliers', { unlock: 'cavalier' }, 'La cavalerie, apprise des nomades du Nord.'),
  LN('c2', 'cavalier', 'c1', 2, 'Chevaux de Longxi', { up: { spd: 10, hp: 10 } }, '+10 % de vitesse et de vie.'),
  LN('c3', 'cavalier', 'c2', 3, 'Chars de guerre', { unlock: 'chevalier' }, 'Char à deux chevaux, cocher, archer et hallebardier.'),
  LN('c4', 'cavalier', 'c3', 3, 'Charge des chars', { up: { csplash: 1 } }, 'La charge frappe aussi les ennemis autour.'),
  LN('c5', 'cavalier', 'c4', 4, 'Cavaliers archers', { up: { dmg: 15 } }, '+15 % de dégâts des cavaliers.'),
  LN('s1', 'siege', null, 2, 'Médecins', { unlock: 'soigneur' }, 'Ils soignent les blessés.'),
  LN('s2', 'siege', 's1', 3, 'Trébuchets à traction', { unlock: 'catapulte' }, 'La machine des mohistes.'),
  LN('s3', 'siege', 's2', 3, 'Tours de guet', { unlock: 'tour' }, 'Tours de bois montées par des arbalétriers.'),
  LN('s4', 'siege', 's3', 3, 'Pierres taillées', { up: { dmg: 20 } }, '+20 % de dégâts des trébuchets.'),
  LN('s5', 'siege', 's4', 4, 'Les remèdes de Xianyang', { up: { gheal: 40 } }, 'Les soins profitent aussi aux voisins du blessé.'),
  LN('m1', 'cmd', null, 1, 'Greniers de Guanzhong', { gold: 10 }, '+10 % de crédits à chaque bataille.'),
  LN('m2', 'cmd', 'm1', 2, 'Conscription', { cap: 60 }, '+60 troupes par bataille.'),
  LN('m3', 'cmd', 'm2', 2, 'Ordres : tenir', { order: 1 }, 'Débloque l’ordre « Tenir la position ».'),
  LN('m4', 'cmd', 'm3', 2, 'Ordres : chemin', { order: 2 }, 'Débloque l’ordre « Tracer un chemin ».'),
  LN('m5', 'cmd', 'm4', 3, 'Les lois de Shang Yang', { all: { hp: 6 } }, 'Toute l’armée : +6 % de vie.'),
  LN('m6', 'cmd', 'm5', 3, 'Levée en masse', { cap: 100 }, '+100 troupes par bataille.'),
  LN('m7', 'cmd', 'm6', 3, 'Le canal de Zheng Guo', { gold: 15 }, '+15 % de crédits.'),
  LN('m8', 'cmd', 'm7', 4, 'Six cent mille hommes', { cap: 160 }, '+160 troupes par bataille, comme l’armée de Wang Jian.'),
  LN('m9', 'cmd', 'm8', 5, 'Le mandat du Ciel', { all: { hp: 6, dmg: 6 } }, 'Toute l’armée : +6 % de vie et de dégâts.'),
];
const LAND_UNIT_OF = { arbaletrier: 'arbaletrier', fantassin: 'fantassin', cavalier: 'cavalier', siege: 'catapulte' };
export const LAND_START = { cap: 160 };

// ---------------------------------------------------------------------------------------------------------------
// Construction des 80 niveaux
// ---------------------------------------------------------------------------------------------------------------
const navRaw = RAW.filter(r => r.kind === 'eau');
const navBuilt = buildLevels(QIN_NAV, navRaw.map(r => ({ ...r, foe: r.foe })));
let ni = 0, ti = 0;
export const QIN_LEVELS = RAW.map((r, i) => {
  if (r.kind === 'eau') { const L = navBuilt[ni++]; return { ...L, i, ch: Math.floor(i / 10), camp: 'qin', kind: 'eau', sea: r.sea || 'huanghe', nk: ni - 1 }; }
  const k = ti++, kk = k / 39;
  // Armée ennemie : de 2 400 à ~9 500 crédits (× 1,25 pour un chef). Une figurine ≈ une centaine de soldats.
  let fb = (2300 + 180 * k) * (r.boss ? 1.25 : 1) * (r.fk || 1);
  return {
    i, ch: Math.floor(i / 10), camp: 'qin', kind: 'terre', t: r.t, y: r.y, place: r.place, txt: r.txt, foe: r.foe, strat: r.strat,
    map: r.map || 'geante', boss: !!r.boss, chief: r.chief || '', seed: 90001 + i * 7919, lk: k,
    budget: Math.round(2200 + 170 * k), foeBudget: Math.round(fb), vet: Math.floor(kk * 30) + (r.boss ? 5 : 0),
    cine: r.cine || null, cineAfter: r.cineAfter || null,
  };
});
export const QIN_CHAPTERS = [
  { n: 'Le jeune roi', y: '238 – 234', txt: 'Ying Zheng prend le pouvoir et frappe Zhao.', cine: 'qin_intro' },
  { n: 'Le rempart de Li Mu', y: '233 – 231', txt: 'Le meilleur général de Zhao arrête Qin.', cine: 'qin_limu' },
  { n: 'La chute de Han', y: '230 – 228', txt: 'Le premier royaume tombe ; Li Mu est trahi.', cine: 'qin_han' },
  { n: 'Handan et le poignard', y: '228 – 226', txt: 'Zhao s’effondre, Jing Ke frappe, Yan vacille.', cine: 'qin_handan' },
  { n: 'Les eaux de Daliang', y: '225', txt: 'Wang Ben noie la capitale de Wei.', cine: 'qin_daliang' },
  { n: 'Le Sud', y: '225 – 224', txt: 'Li Xin face à Xiang Yan.', cine: 'qin_chu' },
  { n: 'Les six cent mille', y: '224 – 222', txt: 'Wang Jian conquiert Chu.', cine: 'qin_wangjian' },
  { n: 'L’unification', y: '222 – 221', txt: 'Yan, Dai et Qi : le dernier royaume.', cine: 'qin_qi' },
];
export const QIN = {
  id: 'qin', n: 'Le Premier Empereur', hero: 'Ying Zheng, roi de Qin', icon: '秦', years: '238 – 221 av. J.-C.', civ: 'qin', money: 'banliang',
  desc: 'Vous êtes Ying Zheng, roi de Qin. Six royaumes vous séparent de l’unité du monde chinois : Han, Zhao, Yan, Wei, Chu et Qi. Deux armées à mener : la flotte sur le Fleuve Jaune et les grands fleuves, l’armée sur les cartes géantes.',
  levels: QIN_LEVELS, chapters: QIN_CHAPTERS, nav: { ...QIN_NAV, levels: navBuilt, nodes: buildTree(QIN_NAV) }, landNodes: LAND_NODES,
};

// ---------------------------------------------------------------------------------------------------------------
// Progression : deux trésors de gloire (flotte, armée), étoiles des 80 batailles, nœuds achetés des deux arbres,
// ravitaillement (bonus de crédits gagné par l'autre armée).
// ---------------------------------------------------------------------------------------------------------------
export function freshQin(diff = 'normal') {
  return { diff: CAMP_DIFF[diff] ? diff : 'normal', glory: { eau: 2, terre: 2 }, stars: QIN_LEVELS.map(() => 0),
    nodes: { eau: QIN.nav.nodes.filter(n => n.cost === 0).map(n => n.id), terre: LAND_NODES.filter(n => n.cost === 0).map(n => n.id) }, supply: { eau: 0, terre: 0 } };
}
export function cleanQin(o) {
  const p = freshQin(o && o.diff);
  if (!o || typeof o !== 'object') return p;
  const int = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : null);
  if (o.glory && typeof o.glory === 'object') for (const k of ['eau', 'terre']) { const v = int(o.glory[k], 0, 5000); if (v !== null) p.glory[k] = v; }
  if (Array.isArray(o.stars)) for (let i = 0; i < p.stars.length; i++) p.stars[i] = int(o.stars[i], 0, 3) || 0;
  if (o.supply && typeof o.supply === 'object') for (const k of ['eau', 'terre']) p.supply[k] = int(o.supply[k], 0, 40) || 0;
  if (o.nodes && typeof o.nodes === 'object') {
    for (const id of Array.isArray(o.nodes.eau) ? o.nodes.eau : []) { const n = QIN.nav.nodes.find(x => x.id === id); if (n && !p.nodes.eau.includes(id) && (!n.p || p.nodes.eau.includes(n.p))) p.nodes.eau.push(id); }
    for (const id of Array.isArray(o.nodes.terre) ? o.nodes.terre : []) { const n = LAND_NODES.find(x => x.id === id); if (n && !p.nodes.terre.includes(id) && (!n.p || p.nodes.terre.includes(n.p))) p.nodes.terre.push(id); }
  }
  return p;
}
// Vue « campagne navale » de la flotte de Qin, pour réutiliser les fonctions de navcamp.js.
export const qinNavProgress = p => ({ diff: p.diff, glory: p.glory.eau, stars: [], nodes: p.nodes.eau });
export function landNodeState(p, id) {
  if (p.nodes.terre.includes(id)) return 'owned';
  const n = LAND_NODES.find(x => x.id === id); if (!n) return 'hidden';
  if (n.p && !p.nodes.terre.includes(n.p)) return 'hidden';
  return p.glory.terre >= n.cost ? 'buyable' : 'poor';
}
export function buyLand(p, id) { if (landNodeState(p, id) !== 'buyable') return false; const n = LAND_NODES.find(x => x.id === id); p.glory.terre -= n.cost; p.nodes.terre.push(id); return true; }
export function resetLand(p) { for (const id of p.nodes.terre) { const n = LAND_NODES.find(x => x.id === id); if (n) p.glory.terre += n.cost; } p.nodes.terre = LAND_NODES.filter(n => n.cost === 0).map(n => n.id); }
export function buyNav(p, id) {
  const n = QIN.nav.nodes.find(x => x.id === id); if (!n || p.nodes.eau.includes(id) || (n.p && !p.nodes.eau.includes(n.p)) || p.glory.eau < n.cost) return false;
  p.glory.eau -= n.cost; p.nodes.eau.push(id); return true;
}
export function resetNav(p) { for (const id of p.nodes.eau) { const n = QIN.nav.nodes.find(x => x.id === id); if (n) p.glory.eau += n.cost; } p.nodes.eau = QIN.nav.nodes.filter(n => n.cost === 0).map(n => n.id); }

// Effets de l'arbre de l'armée (format campaign.js).
export function landEffects(p) {
  const e = { allowed: [], cap: LAND_START.cap, gold: 0, up: {}, orders: 0 };
  const add = (t, o) => { const u = e.up[t] || (e.up[t] = {}); for (const [k, v] of Object.entries(o)) u[k] = (u[k] || 0) + v; };
  const ALL = ['fantassin', 'piquier', 'bouclier', 'archer', 'arbaletrier', 'cavalier', 'chevalier', 'soigneur', 'catapulte', 'tour'];
  for (const id of p.nodes.terre) {
    const n = LAND_NODES.find(x => x.id === id); if (!n) continue; const f = n.eff;
    if (f.unlock) e.allowed.push(f.unlock);
    if (f.cap) e.cap += f.cap;
    if (f.gold) e.gold += f.gold;
    if (f.order) e.orders |= f.order;
    if (f.all) for (const t of ALL) add(t, f.all);
    if (f.up) {
      const t = n.br === 'siege' ? (f.up.gheal ? 'soigneur' : 'catapulte') : LAND_UNIT_OF[n.br];
      add(t, f.up);
      // les améliorations de branche profitent aussi aux troupes sœurs
      if (n.br === 'arbaletrier' && !('rng' in f.up)) add('archer', f.up);
      if (n.br === 'fantassin') { add('piquier', f.up); if (!f.up.form) add('bouclier', f.up); }
      if (n.br === 'cavalier') add('chevalier', f.up);
    }
  }
  return e;
}
// Crédits d'une bataille (avec ravitaillement de l'autre armée) et paramètres pour createMatch (sim.js).
export function landBudget(p, i) { const L = QIN_LEVELS[i], e = landEffects(p); return Math.round(L.budget * (100 + e.gold + (p.supply.terre || 0)) / 100); }
export function landParams(p, i) {
  const L = QIN_LEVELS[i], e = landEffects(p), D = CAMP_DIFF[p.diff] || CAMP_DIFF.normal;
  const vet = Math.min(200, L.vet + D.vet);
  return {
    seed: L.seed, mode: 'coop', budget: 'moyen', difficulty: 'normal', mapType: L.map, theme: 'chine',
    camp: { level: 0, budget: landBudget(p, i), maxUnits: e.cap, allowed: e.allowed, up: e.up, orders: e.orders,
      foe: { name: L.foe === 'rebelles' ? 'l’armée des rebelles de Lao Ai' : `l’armée de ${KINGDOMS[L.foe].n}`, budget: Math.round(L.foeBudget * D.foe / 100), w: ARMIES[L.foe], fixed: [], hp: vet, dmg: vet, strat: L.strat } },
  };
}
// Victoire : gloire dans l'arbre de cette armée (étoiles + 1, +3 pour un chef), +1 dans l'autre, et ravitaillement
// de l'autre armée pour sa prochaine bataille (+5 % par étoile, +5 % pour un chef).
export function recordQinWin(p, i, stars) {
  const L = QIN_LEVELS[i], before = p.stars[i] || 0, other = L.kind === 'eau' ? 'terre' : 'eau';
  const out = { first: before === 0, glory: 0, other: 0, supply: 0, stars, kind: L.kind };
  p.supply[L.kind] = 0;   // le ravitaillement reçu est consommé
  if (stars <= before) return out;
  out.glory = stars - before + (before === 0 ? 1 + (L.boss ? 3 : 0) : 0);
  p.glory[L.kind] += out.glory;
  if (before === 0) { out.other = 1; p.glory[other] += 1; out.supply = Math.min(40, 5 * stars + (L.boss ? 5 : 0)); p.supply[other] = out.supply; }
  p.stars[i] = stars;
  return out;
}
export const qinOpen = (p, i) => i === 0 || p.stars[i - 1] > 0;
export { NUP_KEYS };

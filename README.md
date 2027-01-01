# Champ de bataille et GT3 Challenge

Deux jeux en français, gratuits, jouables dans le navigateur sur iPad, téléphone et ordinateur.
La page d'accueil permet de choisir son jeu.

- **Champ de bataille** (`champ-de-bataille.html`, code dans `js/games/bataille/`) : jeu de stratégie.
  Campagne, mode libre, défense du royaume et batailles navales contre des bots, ou en ligne jusqu'à 4 joueurs.
- **GT3 Challenge** (`gt3.html`) : course automobile 3D, en GT3 ou en Hypercar.
  Six circuits réels, 22 adversaires, course libre, campagne et essais libres, ou course en ligne jusqu'à 6 voitures.

Rien à installer : ouvrez l'adresse du site. Sans compte, les records et les parties restent dans votre navigateur.
Avec un compte (un pseudo et un mot de passe), records, fantômes, atelier et campagnes suivent le joueur sur tous ses appareils.

## Comptes et mode en ligne

- `compte/` : comptes, amis, invitations et salons, avec Firebase (Authentication et Realtime Database).
  `compte/config.js` contient l'adresse publique du projet ; ce n'est pas un secret.
- `compte/regles.json` : règles de sécurité à coller dans la console Firebase (Realtime Database, onglet Règles). Ce sont elles qui protègent les données.
- En partie, les appareils se parlent directement (WebRTC). Si un réseau l'empêche, les messages passent par Firebase.
- `js/enligne.js` : course GT3 en ligne. `js/bataille-site.js` : Champ de bataille sur le site, seul ou en ligne.

Les crédits et licences des éléments utilisés sont dans [licences/CREDITS.txt](licences/CREDITS.txt).
GT3 Challenge n'est affilié à aucun circuit, championnat ou constructeur.

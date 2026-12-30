// Adresse du projet Firebase. Ces valeurs sont publiques par nature : la protection vient des règles (regles.json).
export const CONFIG = {
  apiKey: 'AIzaSyArNmWOHgltSLXlAAmOr6jLOk81eebwTPQ',
  authDomain: 'gt3-challenge.firebaseapp.com',
  databaseURL: 'https://gt3-challenge-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'gt3-challenge',
  storageBucket: 'gt3-challenge.firebasestorage.app',
  messagingSenderId: '95971511339',
  appId: '1:95971511339:web:29bc7aa21347c4246bae6e'
};
export const DOMAINE = '@comptes.sourxi05.github.io';   // adresse technique, jamais montrée ni utilisée pour écrire à quelqu'un
// Banc d'essai : sur l'ordinateur du développeur, on parle à un Firebase simulé (firebase emulators:start).
export const ESSAI = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
export const CONFIG_ESSAI = { apiKey: 'essai', projectId: 'demo-gt3', databaseURL: 'http://127.0.0.1:9000?ns=demo-gt3-default-rtdb' };

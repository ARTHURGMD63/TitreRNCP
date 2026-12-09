/**
 * Client de l'API Outsee.
 *
 * Point de passage unique vers le serveur : aucun écran n'appelle fetch()
 * directement. Tout ce qui est commun à chaque requête vit ici : l'adresse du
 * serveur, le jeton, le décodage, et la traduction des pannes en une phrase
 * qu'un écran peut afficher.
 *
 * Deux familles de points :
 *  - api/v1/  : les lectures de l'application, et ce qui n'existe qu'en
 *               formulaire sur le site (inscription, profil, avis) ;
 *  - api/     : les écritures partagées avec le site (inscrire, suivre,
 *               inviter…), qui portent la logique métier et reconnaissent le
 *               jeton (protegerEcritureApi()).
 *
 * Rangement : client.ts (transport), types.ts, typesPartenaire.ts et
 * typesAdmin.ts (formes des réponses), lectures.ts (`api`) et ecritures.ts
 * (`actions`). Les écrans importent tout depuis ce point d'entrée.
 */

export * from './client';
export * from './types';
export * from './typesPartenaire';
export * from './typesAdmin';
export { api } from './lectures';
export { actions } from './ecritures';

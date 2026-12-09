# Publier Outsee sur l'App Store et Google Play

Ce que le code ne peut pas faire à ta place : les comptes, les clés de
signature et la soumission. Cette liste donne l'ordre et les commandes.
À lancer depuis `mobile/`, dans un terminal où tu es connecté à Expo.

## Avant le premier build

1. **Comptes.** Apple Developer Program (99 €/an) et Google Play Console
   (25 €, une fois). Les deux demandent une pièce d'identité et prennent
   parfois plusieurs jours à valider.
2. **Compte Expo** : `npx eas-cli@latest login`, puis `npx eas-cli@latest init`
   (crée le projet EAS et ajoute son identifiant dans `app.json`).
3. **Adresse du serveur.** `eas.json` fixe `EXPO_PUBLIC_API_URL` à
   `https://outsee.fr` pour `preview` et `production`. **Vérifie que c'est bien
   le domaine du VPS** : un build parti avec une mauvaise adresse ne fonctionne
   sur aucun téléphone et ne se corrige qu'avec un nouveau build.
4. **Clé Google Maps Android** : variable EAS `GOOGLE_MAPS_ANDROID_API_KEY`
   (`eas env:create`). Sans elle, le build Android de production est refusé
   exprès (`app.config.js`) : la carte serait cassée.
5. **Pages légales et informations d'entreprise** à jour (mentions légales,
   politique de confidentialité) : les deux stores les contrôlent.

## Construire

```bash
npx eas-cli@latest build --platform android --profile production   # AAB signé
npx eas-cli@latest build --platform ios --profile production       # IPA signée
```

Au premier lancement, EAS propose de **générer lui-même** la clé de signature
Android et le certificat et le profil iOS : accepte, il les garde pour les
builds suivants. Pour iOS, il te demande tes identifiants Apple.

Pour essayer sur un téléphone avant les stores : profil `preview` (APK
installable directement sur Android).

## Envoyer aux stores

```bash
npx eas-cli@latest submit --platform ios --profile production
npx eas-cli@latest submit --platform android --profile production
```

- **Google Play** : la première version doit être envoyée à la main dans la
  console (fiche du store, questionnaire de contenu, politique de
  confidentialité). `eas submit` a besoin d'une clé de compte de service.
- **App Store Connect** : créer la fiche de l'app (nom, description, captures,
  catégorie, âge, politique de confidentialité), puis lancer la relecture.

## Ce que les relecteurs vérifient pour cette app

- **Suppression de compte depuis l'app** : en place (étudiant et établissement).
- **Aucun achat dans l'app** : l'app ne vend rien, la formule et les
  suppléments se règlent sur le site. Ne pas ajouter de bouton « payer » ou de
  lien vers le paiement dans l'app.
- **Compte de démonstration** : Apple demande un identifiant et un mot de passe
  de test, étudiant *et* établissement (avec formule active et compte BDE
  validé), à renseigner dans « Informations de relecture ».
- **Notifications push** : si elles sont ajoutées, il faut les clés APNs (Apple)
  et la configuration Firebase (Android).

## Numéros de version

Deux numéros, qui n'ont pas le même rôle :

| | Où | Qui le change | À quoi il sert |
|---|---|---|---|
| **Version** (`1.0.0`) | `"version"` de `mobile/app.json` | toi, à chaque sortie sur les stores | ce que voit l'utilisateur, le CHANGELOG, la mise à jour forcée |
| **Numéro de build** (`65`) | le N de l'étiquette `mobile-vN`, ou `autoIncrement` d'EAS | automatique | les stores refusent deux envois du même numéro |

Outsee repart à **1.0.0** pour son lancement public (l'historique d'avant est
dans `docs/historique/`). Jusque-là, toutes les builds de test s'appellent
« Outsee 1.0.0 (build N) ».

### Builds de test (`mobile-vN`)

Une étiquette `mobile-vN` sur `main` lance `.github/workflows/mobile.yml`. La
release du même nom (onglet Releases) reçoit l'APK, l'IPA non signé et des
notes de version tirées des titres de commit depuis la build précédente
(`.github/scripts/notes_de_version.sh`). Pour les relire avant de poser
l'étiquette :

```bash
bash .github/scripts/notes_de_version.sh mobile-v65 -
```

C'est pour cela que les titres de commit doivent rester lisibles par un
testeur : `feat` apparaît dans « Nouveautés », `fix` dans « Corrections »,
`perf` et `refactor` à part ; `chore`, `ci`, `docs`, `test` et `style` ne sont
pas listés.

### Sortie sur les stores

1. Choisir le numéro selon le versioning sémantique :
   - **correctif** (`1.0.1`) : uniquement des corrections ;
   - **mineure** (`1.1.0`) : nouvelles fonctions, rien de cassé pour les
     anciennes versions ;
   - **majeure** (`2.0.0`) : l'API casse les anciennes versions de l'app.
2. Dans `CHANGELOG.md`, renommer `[Unreleased]` en `[1.1.0] - AAAA-MM-JJ` et
   rouvrir un `[Unreleased]` vide au-dessus.
3. Mettre la même version dans `mobile/app.json` (et `mobile/package.json`).
4. Fusionner, puis poser une étiquette annotée `v1.1.0` sur ce commit :
   `git tag -a v1.1.0 -m "Outsee 1.1.0"`. Elle marque ce qui est parti sur les
   stores ; elle ne lance aucun build (seules les étiquettes `mobile-v*` le font).
5. Construire et envoyer avec EAS (voir plus haut). Le texte « Nouveautés » des
   stores se recopie depuis la section du CHANGELOG, en langage d'utilisateur.

### Mise à jour forcée

Le serveur refuse (426, écran « Mise à jour requise ») toute app plus ancienne
que `APP_VERSION_MIN` (ou `app_version_min` dans `config.local.php`). Il
compare la **version**, pas le numéro de build : tant que toutes les builds
s'appellent 1.0.0, ce réglage ne peut pas écarter une build de test cassée.
Ne le monter qu'après qu'une version plus récente est disponible sur les deux
stores, sinon les utilisateurs restent bloqués sans rien pouvoir installer.

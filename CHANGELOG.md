# Changelog

Toutes les modifications notables d'Outsee sont documentées dans ce fichier.

Le format suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/),
et le projet adhère au [versioning sémantique](https://semver.org/spec/v2.0.0.html).
Les règles de numérotation (version, numéro de build, étiquettes) sont dans
[`docs/PUBLIER_SUR_LES_STORES.md`](docs/PUBLIER_SUR_LES_STORES.md#numéros-de-version).

Outsee repart à 1.0.0 pour son lancement public. L'historique de StudentLink,
de Linkee et des builds de test d'Outsee jusqu'au 2026-12-09 est archivé dans
[`docs/historique/CHANGELOG_avant_Outsee_1.0.md`](docs/historique/CHANGELOG_avant_Outsee_1.0.md).

## [Unreleased]

Ce qui sortira en 1.0.0, la première version publiée sur l'App Store et Google Play.

### Added
- **Une photo de profil dès l'inscription.** L'étudiant peut la choisir dans le
  formulaire de l'application ; elle est facultative et part une fois le compte créé.
- **Comptes pro créés par l'équipe.** Depuis Clients, un administrateur ouvre un
  accès offert ; la personne reçoit un lien, choisit son mot de passe et publie.
- **Une image par événement.** L'établissement l'ajoute en publiant ou en modifiant
  l'événement ; elle remplace la photo du lieu sur la page d'inscription, dans
  l'aperçu du lien et dans l'application.
- **Une image par événement Culture.** L'équipe l'ajoute depuis l'administration de
  l'application ; elle s'affiche en haut de la carte et de la fiche. Les cartes
  Culture reprennent désormais le gabarit des soirées.
- **S'inscrire à un événement sans l'application.** Le lien partagé ouvre une
  page d'inscription, puis un billet web avec son QR code. En cas d'annulation ou
  de changement, les inscrits sans l'application sont prévenus par e-mail.
- **Notes de version des builds de test.** Chaque étiquette `mobile-vN` crée une
  release « Outsee 1.0.0 (build N) » qui liste les nouveautés et corrections
  arrivées depuis la build précédente, tirées des titres de commit
  (`.github/scripts/notes_de_version.sh`).

### Changed
- **L'accueil d'app.outsee.fr reprend celui d'outsee.fr**, à l'identique, avec en
  haut un bouton « Accéder à l'espace partenaire ». La page est recopiée du site
  de lancement par `outils/vitrine_lancement.php` ; l'ancienne vitrine (et ses
  tarifs) disparaît de l'app.
- **CHANGELOG repart à zéro pour Outsee 1.0.0** ; l'ancien historique est archivé
  dans `docs/historique/`.

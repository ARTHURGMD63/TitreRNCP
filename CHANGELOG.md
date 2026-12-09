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
- **Notes de version des builds de test.** Chaque étiquette `mobile-vN` crée une
  release « Outsee 1.0.0 (build N) » qui liste les nouveautés et corrections
  arrivées depuis la build précédente, tirées des titres de commit
  (`.github/scripts/notes_de_version.sh`).

### Changed
- **CHANGELOG repart à zéro pour Outsee 1.0.0** ; l'ancien historique est archivé
  dans `docs/historique/`.

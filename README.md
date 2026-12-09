# Outsee

> Plateforme événementielle & sociale pour les étudiants de Clermont-Ferrand.
>
> L'application mobile (`mobile/`, React Native / Expo) est le client principal ; le
> serveur PHP (`api/v1/`) la sert, et le site web reste la vitrine et le back-office.

[![CI](https://github.com/ARTHURGMD63/TitreRNCP/actions/workflows/ci.yml/badge.svg)](https://github.com/ARTHURGMD63/TitreRNCP/actions)
[![PHP](https://img.shields.io/badge/PHP-8.3-777BB4?logo=php)](https://php.net)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql)](https://mysql.com)
[![License](https://img.shields.io/badge/Licence-Propriétaire-red)](#)

---

## Présentation

Outsee connecte les étudiants aux établissements (bars, boîtes, restos) de leur ville via un système de **pass numériques** avec réductions exclusives.

| Rôle | Fonctionnalités |
|------|----------------|
| **Étudiant** | Explorer les events, s'inscrire, scanner son QR code, rejoindre des squads sportives, suivre des amis, collecter des badges XP |
| **Partenaire** | Créer/gérer des événements, scanner les QR codes au check-in, consulter les stats (inscriptions, conversions, pics horaires) |

## Fonctionnalités principales

- **Wallet numérique** — pass QR code générés à l'inscription
- **Flash events** — offres limitées dans le temps avec compte à rebours
- **Squads sportives** — groupes par activité (running, vélo, muscu)
- **Social** — suivre des étudiants, voir leurs activités
- **Avis** — notes 1 à 5 étoiles et commentaires après check-in
- **Gamification** — XP, niveaux, 9 badges débloquables
- **Analytics partenaire** — Chart.js (inscriptions/j, check-in/h, source école)
- **Dark mode** — persistant via localStorage
- **CSRF + Rate limiting + Forgot password** — sécurité OWASP Top 10

## Stack technique

| Couche | Technologie |
|--------|-------------|
| Backend | PHP 8.3, PDO / MySQL |
| Frontend | HTML5, CSS3 (custom properties), JS vanilla |
| Charts | Chart.js 4 |
| Styles | Charte Outsee : Unbounded, Instrument Sans, JetBrains Mono (hébergées dans `assets/fonts`) |
| Tests | PHPUnit 10, PHPStan niveau 6 |
| CI/CD | GitHub Actions (PHP 8.1 / 8.2 / 8.3) |
| Déploiement | Aujourd'hui : Docker (Apache + mod_php + OPcache) sur Render. À venir : VPS OVH (nginx + PHP-FPM + MariaDB), kit dans `deploy/` |
| Temps réel | Interrogation courte avec ETag et flux de révisions |
| Cache | APCu si présent, fichiers sinon |
| Base de données | MySQL 8 ou MariaDB (local : WAMP ; en ligne aujourd'hui : TiDB Cloud ; sur le VPS : MariaDB locale) |
| PWA | Web App Manifest |

## Installation locale

### Prérequis
- WAMP / XAMPP / Laragon (PHP ≥ 8.1, MySQL 8)
- Composer
- Git

### Étapes

**1. Placer le projet** dans le dossier web de WAMP, dans un dossier nommé **exactement** `TitreRNCP` :
`C:\wamp64\www\TitreRNCP`
> Le nom du dossier est important : en local, les liens internes utilisent le chemin `/TitreRNCP`.

**2. Créer la base de données** — une **seule** importation suffit (crée les 32 tables **et** un jeu de démonstration avec des événements toujours à venir, back-office fondateurs compris) :
- **Via phpMyAdmin** (fourni avec WAMP) : ouvrir `http://localhost/phpmyadmin` → onglet **Importer** → choisir `db_setup.sql` → **Exécuter**.
- **Ou en ligne de commande** :
  ```bash
  mysql -u root < db_setup.sql
  ```

**3. Ouvrir l'application** :
`http://localhost/TitreRNCP/`
> La racine est la page de présentation publique ; la connexion et l'inscription
> s'y trouvent. Si Apache tourne sur un autre port, l'indiquer, ex.
> `http://localhost:8080/TitreRNCP/`.

**4. (Optionnel — uniquement pour lancer les tests)** installer les dépendances de développement :
```bash
composer install   # récupère PHPUnit / PHPStan (l'application fonctionne sans)
composer ci         # analyse statique + tests
```

### Mettre à jour une base existante

`db_setup.sql` est un point de départ complet : il contient déjà le résultat de toutes les migrations. Pour une base créée plus tôt, ou après l'arrivée d'un nouveau fichier `migrations/db_migrations_v*.sql` :

```bash
php outils/migrer.php --etat    # ce qui est appliqué, ce qui ne l'est pas
php outils/migrer.php           # applique ce qui manque, et l'enregistre
```

La table `schema_migrations` retient ce qui est passé, et quand. Une base antérieure à ce suivi se raccorde une fois pour toutes, sans rejouer ce qu'elle contient déjà :

```bash
php outils/migrer.php --adopter        # la base contient déjà TOUTES les migrations
php outils/migrer.php --adopter=v13    # elle s'arrête à v13 ; v14 et v15 restent à poser
```

Choisir la borne plutôt que `--adopter` seul dès que la base n'est pas complètement à jour : sans elle, les migrations manquantes sont enregistrées comme faites et ne seront jamais posées. Une base qui ignore de quelles migrations elle a besoin le fait savoir à la première requête sur une table absente, pas avant.

En cas de doute, lancer `php outils/migrer.php` sans option. Une erreur « Duplicate » ou « already exists » veut dire que la base porte déjà une partie de la migration : la vérifier à la main avant tout `--adopter` (elle a pu s'arrêter au milieu). L'outil prend un verrou (`GET_LOCK`) : deux passages simultanés sur la même base sont refusés.

> Les migrations ne se posent plus à la main dans phpMyAdmin. C'est ce qui avait laissé `db_setup.sql` et `install_mutualise.sql` diverger de quatre tables, et toute installation faite en suivant ce README produisait un back-office en erreur. `tests/Unit/SchemaTest.php` échoue désormais en intégration continue à la première divergence.

### Comptes de démo

| Rôle | Email | Mot de passe |
|------|-------|-------------|
| Étudiant | arthur@uca.fr | password |
| Partenaire | jean@lebecquipique.fr | password |

## Déploiement

État au 18/11/2026 :

| Voie | État | Pour quoi |
|------|------|-----------|
| Image Docker (`Dockerfile`) sur Render, base TiDB Cloud | **En service** | L'API de l'application mobile, avec `APP_ENV=production` et `APP_URL` réglés dans Render |
| VPS OVH (nginx, PHP-FPM, MariaDB) | **À installer** | La future production unique : site, espace pro, API. Kit dans `deploy/`, marche à suivre dans [docs/DEPLOIEMENT_VPS_OVH.md](docs/DEPLOIEMENT_VPS_OVH.md), workflow `.github/workflows/deploiement-vps.yml` (lancé à la main, depuis `main` seulement) |
| Hébergement mutualisé, par FTP | Ancien, à supprimer à la bascule VPS | `.github/workflows/deploiement.yml`, **lancé à la main seulement** (plus de déploiement à chaque push sur `main`) |
| WAMP / serveur PHP intégré | Développement | Le poste local |

Le serveur lit sa base dans l'environnement (`MYSQLHOST`, `MYSQLPORT`, `MYSQLUSER`,
`MYSQLPASSWORD`, `MYSQLDATABASE`) ou dans `includes/config.local.php` ; voir `includes/config.php`.

Sonde de disponibilité : `https://<domaine>/sante.php` (200 si le serveur et la base
répondent, 503 sinon), à donner à un service de surveillance extérieur.

## Tests

```bash
# Lancer tous les tests
composer test

# Analyse statique PHPStan
composer stan

# CI complet (stan + tests)
composer ci
```

**315 tests, 1 826 assertions** côté PHP (dont 10 joués seulement face à MariaDB), 26 côté mobile (`npm test`, dans `mobile/`). Ils couvrent :

| Domaine | Ce qui est vérifié |
|---|---|
| Gamification, validation, sessions, cache, CRM | XP, niveaux, badges, listes blanches, expiration, agrégats |
| `ApiProtectionTest` | Chaque point d'API en écriture exige jeton et origine, **avant** la première requête SQL — et le JavaScript envoie bien le jeton |
| `SchemaTest` | `db_setup.sql` et `install_mutualise.sql` décrivent la même base, chaque colonne ajoutée par une migration y figure, et le code n'interroge aucune table absente |
| `PagesProtegeesTest` | Chaque page admin, partenaire ou étudiante appelle sa garde d'accès (un appel commenté ne compte pas) ; `__shot.php` garde ses trois conditions |
| `PlacesTest` | La règle « complet » : quota atteint, dépassé, nul |
| `LegalTest` | Les textes légaux : forme lisible par l'application et le site, aucun HTML, date de révision, suppression de compte annoncée |
| `CompteTest` | Code de réinitialisation : six chiffres, empreinte, adresse factice d'un compte supprimé |
| `CompteMysqlTest` | Contre une vraie base MariaDB (sauté sans `TEST_MYSQL_DSN`) : codes, cinq essais, expiration ; suppression qui efface l'identité et les données propres, garde les présences passées, et ne laisse rien à moitié |
| `MigrationsTest` | Découpage des scripts SQL : `DELIMITER`, chaînes, commentaires, ordre numérique |
| `RedirectionTest` | Aucune redirection vers un hôte externe ; contrôle d'origine |
| `HubTest` | Lecture des critères d'URL du hub : page négative, style inventé, vue inconnue |
| `PageTest` | Aucune page ne rouvre sa propre coquille HTML ; l'icône sort partout, les métas d'installation sur demande |
| `UploadsTest` | Onze noms de fichiers hostiles contre la suppression d'image, dont quatre traversées de répertoire |
| `ConfigTest` | Priorité environnement → `config.local.php` → défaut, et la variable définie mais vide |
| `InteretsTest` | Filtrage de ce qui vient du formulaire, et synchronisation de la table indexée |
| `MailTest` | En-têtes RFC, encodage du sujet, anti-injection d'en-tête |
| `DepotTest` | Aucun binaire lourd ne réapparaît dans le suivi Git |
| Intégration | Persistance des badges avec SQLite in-memory |

Les tests de type `ApiProtectionTest`, `SchemaTest` et `DepotTest` lisent les fichiers du projet plutôt que d'appeler du code : ils ne vérifient pas que les onze points d'API existants sont corrects — cela a été fait en conditions réelles — mais que **le douzième ne pourra pas être ajouté sans sa garde**.

## Schéma de base de données

Voir [`docs/MCD.md`](docs/MCD.md) pour le diagramme entité-relation complet.

**Tables principales :**

```
users → inscriptions → evenements → etablissements
      → squad_membres → squads
      → follows_users
      → avis
      → user_badges → badges
      → economies
```

## Sécurité

Voir [`SECURITY.md`](SECURITY.md) pour la couverture OWASP Top 10 détaillée.

Points clés :
- PDO prepared statements (anti-SQLi)
- bcrypt `PASSWORD_DEFAULT` (hash mots de passe)
- Jeton CSRF sur tous les POST — formulaires **et** points d'API JSON
- Contrôle de l'en-tête `Origin` en seconde couche, derrière le jeton
- Écriture refusée hors `POST` (405) : une écriture atteignable en `GET` se déclenche depuis une balise `<img>`
- Redirection de retour bornée aux URL internes (pas de redirection ouverte)
- Rate limiting login (5 tentatives / 15 min / IP)
- Headers HTTP : CSP, HSTS, X-Frame-Options
- Session regeneration après auth

## Structure du projet

```
TitreRNCP/
├── api/              # Endpoints JSON (inscriptions, follows, squads…)
├── assets/
│   ├── css/style.css # Design system complet
│   └── js/app.js     # JS vanilla (dark mode, timer, interrogation du direct)
├── auth/             # Login, register, logout, forgot, reset
├── docs/             # Documentation technique (MCD, UML, API, manuel)
├── cron/             # Tâches planifiées (rappels, entretien)
├── includes/         # page.php (coquille HTML), auth_check.php, db.php, security.php, hub.php, mail.php…
├── outils/           # Ligne de commande : migrer.php, creer_admin.php, charge.php
├── partenaire/       # Dashboard, événements, create_event
├── tests/            # PHPUnit (Unit/ + Integration/)
├── .github/          # CI GitHub Actions
├── db_setup.sql      # Installation complète : 32 tables + données de démo
├── migrations/       # db_migrations_v*.sql, appliquées par outils/migrer.php
├── CHANGELOG.md
├── CONTRIBUTING.md
└── SECURITY.md
```

## Documentation

| Document | Description |
|----------|-------------|
| [`docs/MCD.md`](docs/MCD.md) | Modèle Conceptuel de Données (Mermaid ER) |
| [`docs/UML_DIAGRAMMES.md`](docs/UML_DIAGRAMMES.md) | Diagrammes UML (cas d'usage, séquence) |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Architecture technique & choix |
| [`docs/MANUEL_UTILISATEUR.md`](docs/MANUEL_UTILISATEUR.md) | Guide utilisateur étudiant |
| [`docs/API.md`](docs/API.md) | Référence des endpoints API |
| [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md) | Montée en charge : mesures, temps réel, limites |
| [`docs/EMAIL.md`](docs/EMAIL.md) | Délivrabilité : SPF, DKIM, DMARC, transport SMTP |
| [`docs/LIVRABLES.md`](docs/LIVRABLES.md) | Où vivent les binaires lourds, comment refaire les PDF |
| [`SECURITY.md`](SECURITY.md) | Politique de sécurité & OWASP |
| [`CHANGELOG.md`](CHANGELOG.md) | Historique des versions |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Guide de contribution |

## Licence

Projet propriétaire — Titre Professionnel Développeur Web et Web Mobile (DWWM), niveau 5.  
© 2026 Arthur Gramond — tous droits réservés.

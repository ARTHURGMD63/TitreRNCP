-- ============================================================
--  Outsee — Installation complète de la base de données
--  Import UNIQUE : crée la base, les 16 tables et un jeu de
--  données de démonstration (événements toujours à venir).
--
--  À importer sur une base vierge :
--   • phpMyAdmin : onglet « Importer » → choisir ce fichier
--   • ou en ligne de commande :  mysql -u root < db_setup.sql
--
--  Comptes de démo (mot de passe pour tous : « password ») :
--   • Étudiant   : arthur@uca.fr
--   • Partenaire : jean@lebecquipique.fr
-- ============================================================

CREATE DATABASE IF NOT EXISTS outsee CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE outsee;

-- ─── Moteur de stockage ─────────────────────────────────────────────────────
--
-- Plusieurs tables de ce fichier ne precisent pas leur moteur et heritent
-- donc du defaut du serveur. Sur un serveur configure en MyISAM, cela a deux
-- consequences, la premiere visible tout de suite et la seconde seulement en
-- charge :
--
--   1. l'installation echoue — MyISAM ignore les cles etrangeres, et les
--      tables qui en declarent sont rejetees (erreur 150) ;
--   2. si elle passait, MyISAM verrouille la TABLE entiere a chaque
--      ecriture. Une inscription bloquerait la lecture du fil pour tout le
--      monde. InnoDB verrouille la ligne, et c'est ce dont depend la tenue
--      en charge de l'application.
--
-- Une ligne pour ne plus dependre de la configuration de l'hebergeur.
SET default_storage_engine = InnoDB;
-- (Hébergement type Railway : remplacer les 2 lignes ci-dessus par «USE railway;»)

-- ─────────────────────────────  SCHÉMA  ─────────────────────────────

CREATE TABLE IF NOT EXISTS users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nom VARCHAR(100) NOT NULL,
    prenom VARCHAR(100) NOT NULL,
    email VARCHAR(191) UNIQUE NOT NULL,
    -- Mobile au format international, verifie par code SMS (migration v43).
    -- Un numero, un compte. NULL : compte anterieur a la v43, ou partenaire.
    telephone VARCHAR(20) DEFAULT NULL,
    telephone_verifie_le DATETIME DEFAULT NULL,
    password VARCHAR(255) NOT NULL,
    ecole VARCHAR(100),
    promo VARCHAR(10),
    -- Ville choisie a l'inscription (etudiants). Distincte de
    -- etablissements.ville, qui reste la ville du partenaire (migration v24).
    ville VARCHAR(100) DEFAULT NULL,
    -- Photo de profil : nom du fichier dans /uploads/avatars, NULL = initiale
    photo VARCHAR(255) DEFAULT NULL,
    -- Majorite verifiee a l'inscription. NULL = compte anterieur a la v10.
    date_naissance DATE DEFAULT NULL,
    -- Horodatage de l'acceptation des CGU : une case cochee sans trace
    -- en base ne prouve rien.
    cgu_acceptees_le DATETIME DEFAULT NULL,
    interests TEXT,
    -- « supprime » : compte vidé de toute identité (migration v27), conservé pour les statistiques.
    type ENUM('etudiant', 'partenaire', 'admin', 'supprime') DEFAULT 'etudiant',
    -- Compte public/prive a l'instagram (migration v21). Prive par defaut :
    -- comportement inchange pour l'existant tant que la personne n'a pas
    -- choisi de passer en public (voir follow.php et evenement_photos.php).
    compte_prive TINYINT(1) NOT NULL DEFAULT 1,
    -- Association verifiee par un administrateur (migration v45) : seule
    -- elle publie un squad visible de tous (outils/association.php).
    association_verifiee TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_users_telephone (telephone)
);

CREATE TABLE IF NOT EXISTS etablissements (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    nom VARCHAR(200) NOT NULL,
    type ENUM('bar', 'boite', 'resto', 'afterwork', 'club', 'bde') NOT NULL,
    -- Validation des BDE par l'administrateur (migration v32).
    verification ENUM('non_requise','en_attente','validee','refusee') NOT NULL DEFAULT 'non_requise',
    verifie_par INT NULL DEFAULT NULL,
    verifie_le DATETIME NULL DEFAULT NULL,
    verification_note VARCHAR(255) NULL DEFAULT NULL,
    adresse VARCHAR(255),
    ville VARCHAR(100) DEFAULT 'Clermont-Ferrand',
    -- Position sur la carte interactive (migration v25) : réglée par le
    -- partenaire ou déduite de l'adresse par includes/geocodage.php.
    latitude DECIMAL(10,7) DEFAULT NULL,
    longitude DECIMAL(10,7) DEFAULT NULL,
    -- Thème du bar ou cuisine du resto (v48), catalogue includes/ambiances.php.
    ambiance VARCHAR(20) NULL DEFAULT NULL,
    -- Présentation et horaires de la fiche publique (v49).
    description VARCHAR(600) NULL DEFAULT NULL,
    horaires VARCHAR(200) NULL DEFAULT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS evenements (
    id INT PRIMARY KEY AUTO_INCREMENT,
    etablissement_id INT NOT NULL,
    titre VARCHAR(255) NOT NULL,
    description TEXT,
    type ENUM('bar', 'boite', 'resto', 'afterwork', 'sport') NOT NULL,
    -- Style de musique annonce (catalogue PHP : includes/musique.php).
    -- VARCHAR et non ENUM : les styles suivent les modes, en ajouter un
    -- ne doit pas demander une migration de schema.
    style_musique VARCHAR(20) NULL DEFAULT NULL,
    -- Événement d'un club (type 'sport', migration v28) : discipline et
    -- format (tournoi, stage…), catalogue includes/sports.php.
    sport VARCHAR(20) NULL DEFAULT NULL,
    format VARCHAR(20) NULL DEFAULT NULL,
    date_heure DATETIME NOT NULL,
    -- Fin declaree de l'evenement (migration v24) ; NULL pour les evenements
    -- crees avant, ou pour une soiree sans fin annoncee.
    date_fin DATETIME NULL DEFAULT NULL,
    -- Fin retenue (migration v41) : date_fin, sinon date_heure + 12 h. Tenue
    -- par le code a chaque ecriture (evenementMajFinEffective()), indexee
    -- pour le fil.
    fin_effective DATETIME NULL DEFAULT NULL,
    -- Annulation (migration v41) : l'evenement reste pour l'historique, ses
    -- pass sont annules et il sort du fil. annule_par : le compte qui a
    -- annule (partenaire ou administrateur), sans cle : il peut disparaitre.
    annule_le DATETIME NULL DEFAULT NULL,
    annule_motif VARCHAR(255) NULL DEFAULT NULL,
    annule_par INT NULL DEFAULT NULL,
    quota INT DEFAULT 100,
    reduction INT DEFAULT 0,
    prix_normal DECIMAL(8,2) DEFAULT 0,
    is_flash TINYINT(1) DEFAULT 0,
    flash_expiry DATETIME,
    is_gratuit TINYINT(1) DEFAULT 0,
    -- Mise en avant payante. Le tarif est fige dans la ligne au moment de
    -- l'achat : une grille qui evolue ne doit pas reecrire ce qui a deja ete
    -- facture. sponsor_jusqu_au borne la mise en avant, sinon un evenement
    -- sponsorise une fois resterait en tete du fil pour toujours.
    is_sponsorise TINYINT(1) NOT NULL DEFAULT 0,
    sponsor_formule ENUM('boost24','top7','premium30') DEFAULT NULL,
    sponsor_tarif DECIMAL(8,2) NOT NULL DEFAULT 0,
    sponsor_jusqu_au DATETIME DEFAULT NULL,
    sponsor_debut DATETIME DEFAULT NULL,
    inscriptions_jusqu_au DATETIME DEFAULT NULL,
    -- Age minimum fixe par l'etablissement (migration v44), 18 a 99.
    age_minimum TINYINT UNSIGNED NOT NULL DEFAULT 18,
    -- Affiche de l'evenement (migration v52), dans uploads/etablissements/ ;
    -- NULL : la photo de couverture du lieu.
    image VARCHAR(64) NULL DEFAULT NULL,
    -- Prix d'un événement publié au-delà du quota mensuel (migration v30).
    supplement_tarif DECIMAL(8,2) NOT NULL DEFAULT 0,
    lieu VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sponsor (is_sponsorise, sponsor_jusqu_au),
    INDEX idx_style_musique (style_musique, date_heure),
    INDEX idx_ev_fin_effective (fin_effective),
    FOREIGN KEY (etablissement_id) REFERENCES etablissements(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS inscriptions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    evenement_id INT NOT NULL,
    qr_code VARCHAR(64) NOT NULL,
    statut ENUM('inscrit', 'checkin', 'annule') DEFAULT 'inscrit',
    -- Instant du scan a l'entree (migration v23) ; distinct de created_at,
    -- l'instant de la reservation.
    checkin_le DATETIME NULL DEFAULT NULL,
    -- Qui a valide l'entree, et comment (migration v41).
    checkin_mode ENUM('scan','manuel') NULL DEFAULT NULL,
    checkin_par INT NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (evenement_id) REFERENCES evenements(id) ON DELETE CASCADE,
    UNIQUE KEY unique_inscription (user_id, evenement_id)
);

CREATE TABLE IF NOT EXISTS squads (
    id INT PRIMARY KEY AUTO_INCREMENT,
    createur_id INT NOT NULL,
    -- VARCHAR depuis v28 : catalogue des sports dans includes/sports.php.
    type VARCHAR(20) NOT NULL,
    -- Coche par le createur a la creation (migration v24) : alimente le
    -- filtre « Associations uniquement » de l'onglet Sport.
    cree_par_association TINYINT(1) NOT NULL DEFAULT 0,
    -- Un événement d'étudiant n'est visible que de ses abonnés (v28), sauf
    -- celui d'une association.
    visibilite ENUM('public','abonnes') NOT NULL DEFAULT 'abonnes',
    titre VARCHAR(255) NOT NULL,
    description TEXT,
    niveau ENUM('tous', 'debutant', 'inter', 'avance') DEFAULT 'tous',
    date_heure DATETIME NOT NULL,
    lieu VARCHAR(255),
    quota INT DEFAULT 10,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (createur_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS squad_membres (
    id INT PRIMARY KEY AUTO_INCREMENT,
    squad_id INT NOT NULL,
    user_id INT NOT NULL,
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (squad_id) REFERENCES squads(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_membre (squad_id, user_id)
);

CREATE TABLE IF NOT EXISTS economies (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    evenement_id INT NOT NULL,
    montant DECIMAL(8,2) NOT NULL DEFAULT 0,
    date_economie DATE NOT NULL,
    UNIQUE KEY uniq_economie (user_id, evenement_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (evenement_id) REFERENCES evenements(id) ON DELETE CASCADE
);

-- Abonnement sur demande : voir l'activite de quelqu'un (ses prochaines
-- sorties, ses squads) suppose que cette personne ait accepte. Un refus
-- supprime la ligne, pour qu'une demande reste possible plus tard.
CREATE TABLE IF NOT EXISTS follows_users (
    follower_id INT NOT NULL,
    followed_id INT NOT NULL,
    statut ENUM('pending','accepted') NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    responded_at DATETIME NULL DEFAULT NULL,
    PRIMARY KEY (follower_id, followed_id),
    KEY idx_follows_demandes (followed_id, statut),
    FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (followed_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Blocage et signalement : exiges par les stores pour toute app sociale.
CREATE TABLE IF NOT EXISTS user_blocks (
    blocker_id INT NOT NULL,
    blocked_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (blocker_id, blocked_id),
    KEY k_blocked (blocked_id),
    FOREIGN KEY (blocker_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (blocked_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_reports (
    id INT PRIMARY KEY AUTO_INCREMENT,
    reporter_id INT NOT NULL,
    reported_id INT NOT NULL,
    motif ENUM('spam','harcelement','contenu_inapproprie','usurpation','autre') NOT NULL,
    details VARCHAR(500) NULL,
    statut ENUM('nouveau','traite') NOT NULL DEFAULT 'nouveau',
    traite_par INT NULL DEFAULT NULL,
    traite_le DATETIME NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    KEY k_reported (reported_id, statut),
    FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (reported_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ── Index sur les colonnes réellement filtrées ──────────────────────────
-- Sans idx_ev_date, « les événements à venir triés par date » — la requête la
-- plus fréquente de l'application — balayait la table entière.
CREATE INDEX idx_ev_date        ON evenements (date_heure);
CREATE INDEX idx_ev_etab_date   ON evenements (etablissement_id, date_heure);
CREATE INDEX idx_ev_type_date   ON evenements (type, date_heure);
CREATE INDEX idx_insc_ev_statut ON inscriptions (evenement_id, statut);
CREATE INDEX idx_insc_user      ON inscriptions (user_id, statut);
CREATE UNIQUE INDEX idx_insc_qr ON inscriptions (qr_code);
CREATE INDEX idx_sq_date        ON squads (date_heure);
CREATE INDEX idx_sm_user        ON squad_membres (user_id);
CREATE INDEX idx_eco_user_date  ON economies (user_id, date_economie);
CREATE INDEX idx_etab_ville     ON etablissements (ville);

CREATE TABLE IF NOT EXISTS etablissement_photos (
    id INT PRIMARY KEY AUTO_INCREMENT,
    etablissement_id INT NOT NULL,
    fichier VARCHAR(255) NOT NULL,
    legende VARCHAR(160) DEFAULT NULL,
    position INT NOT NULL DEFAULT 0,
    -- 'lieu' (photos du lieu) ou 'carte' (pages du menu), v49.
    categorie VARCHAR(10) NOT NULL DEFAULT 'lieu',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (etablissement_id) REFERENCES etablissements(id) ON DELETE CASCADE,
    INDEX idx_etab_position (etablissement_id, position)
);
CREATE TABLE IF NOT EXISTS follows_etablissements (
    user_id INT NOT NULL,
    etablissement_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, etablissement_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (etablissement_id) REFERENCES etablissements(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS avis (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    evenement_id INT NOT NULL,
    note TINYINT NOT NULL,
    commentaire TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (evenement_id) REFERENCES evenements(id) ON DELETE CASCADE,
    UNIQUE KEY unique_avis (user_id, evenement_id)
);

CREATE TABLE IF NOT EXISTS badges (
    code VARCHAR(50) PRIMARY KEY,
    nom VARCHAR(100) NOT NULL,
    description VARCHAR(255),
    -- Largeurs de la v8 : un nom d'icône (« calendrier ») et une variable
    -- CSS (« var(--sur-orange-clair) ») ne tenaient pas dans 10 et 20.
    icon VARCHAR(32),
    couleur VARCHAR(40)
);

CREATE TABLE IF NOT EXISTS user_badges (
    user_id INT NOT NULL,
    badge_code VARCHAR(50) NOT NULL,
    unlocked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, badge_code),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (badge_code) REFERENCES badges(code) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_settings (
    user_id INT PRIMARY KEY,
    theme ENUM('light','dark') DEFAULT 'light',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS login_attempts (
    id           INT PRIMARY KEY AUTO_INCREMENT,
    ip           VARCHAR(45)  NOT NULL,
    email        VARCHAR(255) NOT NULL,
    attempted_at TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ip_time (ip, attempted_at),
    -- Migration v33 : purge des anciennes tentatives et compteur par compte.
    INDEX idx_login_time (attempted_at),
    INDEX idx_login_email (email(191), attempted_at)
);

CREATE TABLE IF NOT EXISTS password_resets (
    id         INT PRIMARY KEY AUTO_INCREMENT,
    email      VARCHAR(255) NOT NULL,
    token_hash VARCHAR(64)  NOT NULL UNIQUE,
    expires_at DATETIME     NOT NULL,
    used       TINYINT(1)   DEFAULT 0,
    created_at TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_email (email)
);

-- Codes de réinitialisation du mot de passe, saisis dans l'application
-- (migration v26). Une ligne par adresse ; seule l'empreinte du code est gardée.
CREATE TABLE IF NOT EXISTS password_reset_codes (
    email      VARCHAR(191) NOT NULL PRIMARY KEY,
    code_hash  CHAR(64)     NOT NULL,
    expires_at DATETIME     NOT NULL,
    essais     TINYINT UNSIGNED NOT NULL DEFAULT 0,
    created_at TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invitations (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    from_user_id INT NOT NULL,
    to_user_id   INT NOT NULL,
    type         ENUM('event','squad','culture') NOT NULL,
    target_id    INT NOT NULL,
    statut       ENUM('pending','accepted','declined') NOT NULL DEFAULT 'pending',
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- Sans cet index, cliquer deux fois sur « Inviter » creait deux
    -- invitations, et le catch « deja envoyee » du code ne se declenchait
    -- jamais : il attendait une contrainte qui n'existait pas.
    UNIQUE KEY uniq_invitation (from_user_id, to_user_id, type, target_id),
    KEY k_to   (to_user_id, statut),
    KEY k_from (from_user_id),
    -- Migration v41 : plus d'invitation orpheline d'un compte efface.
    CONSTRAINT fk_invitation_expediteur FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_invitation_destinataire FOREIGN KEY (to_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ───────────────────────  CATALOGUE DE BADGES  ───────────────────────

-- Icônes nommées (dessinées par icon(), includes/icons.php) et couleurs en
-- jetons de la feuille : l'état de la migration v8, que ce fichier déclare
-- appliquée. Avec des emoji, les pastilles de badge s'affichaient vides.
INSERT IGNORE INTO badges (code, nom, description, icon, couleur) VALUES
('first_event',   'Premier pas',      'Ton tout premier event',      'trophee',   'var(--rouge)'),
('five_events',   'Régulier',         '5 events à ton actif',        'flamme',    'var(--orange)'),
('ten_events',    'Noctambule',       '10 events validés',           'lune',      'var(--bleu)'),
('first_squad',   'Sportif',          'Ta première partie de sport', 'drapeau',   'var(--lime)'),
('five_squads',   'Esprit d''équipe', '5 parties de sport jouées',   'papillon',  'var(--rouge)'),
('first_follow',  'Connecté',         'Suivi ta première personne',  'personnes', 'var(--bleu)'),
('reviewer',      'Critique',         'Laissé ton premier avis',     'oiseau',    'var(--orange)'),
('early_bird',    'Prévoyant',        'Inscrit 7 jours avant',       'etoile',    'var(--lime)'),
('saver_50',      'Économe',          '50€ économisés au total',     'piece',     'var(--rouge)');

-- ─────────────────────  DONNÉES DE DÉMONSTRATION  ─────────────────────
-- Mot de passe (bcrypt) commun à tous les comptes : « password »

INSERT INTO users (nom, prenom, email, password, ecole, promo, interests, type) VALUES
('Gramond', 'Arthur', 'arthur@uca.fr',            '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'UCA', 'L2', 'Sorties,Running,Boîtes,Gaming,Mixologie,Bars', 'etudiant'),
('Dubois',  'Léa',    'lea@sigma.fr',             '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'SIGMA Clermont', 'M1', 'Running,Mixologie,Sorties', 'etudiant'),
('Moreau',  'Lucas',  'lucas@inp.fr',             '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'INP Ingénieurs', 'L3', 'Gaming,Code,Bars', 'etudiant'),
('Patron',  'Jean',   'jean@lebecquipique.fr',    '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', NULL, NULL, NULL, 'partenaire'),
('Gérant',  'Marie',  'marie@barometre.fr',       '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', NULL, NULL, NULL, 'partenaire'),
('Bonnet',  'Inès',   'ines@demo.sl',             '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'INP Ingénieurs', 'BUT2', 'Sorties,Boîtes,Techno', 'etudiant'),
('Roy',     'Maxime', 'maxime@demo.sl',           '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'UCA', 'M2', 'Running,Foot,Bars', 'etudiant'),
('Lopez',   'Sarah',  'sarah@demo.sl',            '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'UCA', 'L2', 'Mixologie,Bars,Sorties', 'etudiant'),
('Bernard', 'Hugo',   'hugo@demo.sl',             '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'SIGMA Clermont', 'M2', 'Vélo,Sorties,Muscu', 'etudiant'),
('Petit',   'Camille','camille@demo.sl',          '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'IFSI', 'L1', 'Boîtes,Techno,Musique', 'etudiant'),
('Garcia',  'Nathan', 'nathan@demo.sl',           '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'UCA', 'L3', 'Gaming,Code,Sorties', 'etudiant'),
('Lemoine', 'Chloé',  'chloe@demo.sl',            '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'INP Ingénieurs', 'BUT3', 'Sorties,Yoga,Voyage', 'etudiant'),
('Fournier','Antoine','antoine@demo.sl',          '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'UCA', 'M1', 'Foot,Running,Bars', 'etudiant'),
('Rivière', 'Manon',  'manon@demo.sl',            '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'UCA', 'L2', 'Voyage,Cinéma,Art', 'etudiant'),
('Marchand','Lucas',  'lucasm@demo.sl',           '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'SIGMA Clermont', 'L3', 'Muscu,Tennis,Gaming', 'etudiant');

INSERT INTO etablissements (user_id, nom, type, adresse, ville) VALUES
(4, 'Le Bec qui Pique', 'bar',   'Place de Jaude', 'Clermont-Ferrand'),
(5, 'Le Baromètre',     'boite', 'Montferrand',    'Clermont-Ferrand');

-- Événements toujours à venir grâce à NOW() + INTERVAL
INSERT INTO evenements (etablissement_id, titre, description, type, style_musique, date_heure, quota, reduction, prix_normal, is_flash, flash_expiry, is_gratuit, lieu) VALUES
(1, 'Happy Hour jusqu\'à minuit', 'Happy Hour prolongé exclusivement pour les membres Outsee. Cocktails à moitié prix toute la soirée !', 'bar', 'generaliste',       NOW() + INTERVAL 2 HOUR,  80,  50, 10.00, 1, NOW() + INTERVAL 3 HOUR,  0, 'Place de Jaude, Clermont-Ferrand'),
(1, 'Beer Pong Tournament',      'Tournoi de beer pong par équipes de 2. Entrée gratuite, 50€ de conso pour les gagnants.',                    'afterwork', 'generaliste', NOW() + INTERVAL 5 HOUR,  40,  0,  0.00,  1, NOW() + INTERVAL 4 HOUR,  1, 'Place de Jaude, Clermont-Ferrand'),
(1, 'Mojito Night',              '-60% sur tous les cocktails tiki entre 19h et 22h. Ambiance tropicale, DJ set live.',                          'bar', 'house',       NOW() + INTERVAL 27 HOUR, 80,  60, 10.00, 1, NOW() + INTERVAL 24 HOUR, 0, 'Place de Jaude, Clermont-Ferrand'),
(2, 'Soirée Étudiante',          'Entrée gratuite avant 1h avec ton pass Outsee. DJ set toute la nuit.',                                   'boite', 'generaliste',     NOW() + INTERVAL 26 HOUR, 150, 100, 10.00, 0, NULL, 1, 'Montferrand, Clermont-Ferrand'),
(1, 'After-work Jeudi',          'Bières à 2€, pintes à 3€ pour les étudiants munis de leur pass.',                                             'afterwork', 'pop', NOW() + INTERVAL 50 HOUR, 60,  30, 5.00,  0, NULL, 0, 'Place de Jaude, Clermont-Ferrand'),
(1, 'Blind Test Géant',          'Blind test par équipes, lots à gagner, shooters offerts pour les gagnants.',                                 'bar', 'pop',       NOW() + INTERVAL 4 DAY,   60,  20, 12.00, 0, NULL, 0, 'Place de Jaude, Clermont-Ferrand'),
(2, 'Latino Fever',              'Initiation salsa offerte à 22h30 puis reggaeton/latino jusqu\'au bout. Tequila à 4€.',                        'boite', 'latino',     NOW() + INTERVAL 5 DAY,   150, 30, 12.00, 0, NULL, 0, 'Montferrand, Clermont-Ferrand'),
(1, 'Karaoké Battle',            'Karaoké battle par équipes de 3, shots offerts pour les gagnants, +20.000 titres.',                          'bar', 'live',       NOW() + INTERVAL 6 DAY,   80,  25, 10.00, 0, NULL, 0, 'Place de Jaude, Clermont-Ferrand'),
(2, 'Techno Underground',        'Caves voûtées du centre. Line-up underground, sound system d\'enfer, late session.',                         'boite', 'techno',     NOW() + INTERVAL 7 DAY,   220, 40, 15.00, 0, NULL, 0, 'Montferrand, Clermont-Ferrand'),
(1, 'Soirée Raclette',           'Raclette à volonté avec charcuteries fermières d\'Auvergne. Idéal en groupe.',                               'resto', 'sans',     NOW() + INTERVAL 8 DAY,   30,  20, 17.00, 0, NULL, 0, 'Place de Jaude, Clermont-Ferrand'),
(2, 'Y2K Throwback',             'Total throwback années 2000. Britney, Eminem, NSYNC… Code vestimentaire : Y2K.',                             'boite', 'pop',     NOW() + INTERVAL 12 DAY,  200, 50, 10.00, 0, NULL, 0, 'Montferrand, Clermont-Ferrand');

INSERT INTO squads (createur_id, type, titre, description, niveau, date_heure, lieu, quota) VALUES
(1, 'running', 'Puy-de-Dôme sunset',      'Sortie running avec vue sur le Puy-de-Dôme au coucher du soleil. 8km à allure confortable.', 'inter',    NOW() + INTERVAL 2 DAY, 'Départ Parking Royat', 10),
(2, 'muscu',   'Push day · Basic Fit',    'Séance pectoraux, épaules, triceps. On se retrouve à l\'entrée.',                            'tous',     NOW() + INTERVAL 1 DAY, 'Basic Fit Clermont',   6),
(3, 'velo',    'Tour du lac d\'Aydat',     '22km autour du lac, 180m de dénivelé. Sortie tranquille, idéal pour découvrir le coin.',    'debutant', NOW() + INTERVAL 3 DAY, 'Parking Lac d\'Aydat', 15),
(6, 'running', 'Footing du matin',        'Petit footing tranquille au parc avant les cours. Tous niveaux bienvenus.',                 'debutant', NOW() + INTERVAL 4 DAY, 'Jardin Lecoq',         12),
(9, 'muscu',   'Pull day · Fitness Park', 'Dos et biceps, bonne ambiance, partage de séries.',                                         'inter',    NOW() + INTERVAL 5 DAY, 'Fitness Park Jaude',   6);

INSERT INTO squad_membres (squad_id, user_id) VALUES
(1, 1), (1, 2), (1, 3),
(2, 2), (2, 3),
(3, 1), (3, 2), (3, 3),
(4, 6), (4, 1),
(5, 9), (5, 6);

INSERT INTO follows_users (follower_id, followed_id, statut, responded_at) VALUES
(1, 2, 'accepted', NOW()), (1, 6, 'accepted', NOW()), (1, 7, 'accepted', NOW()), (1, 9, 'accepted', NOW()),
(6, 1, 'accepted', NOW()), (8, 1, 'accepted', NOW()), (10, 1, 'accepted', NOW()),
(2, 6, 'accepted', NOW()),
-- une demande en attente, pour que l'ecran d'acceptation soit visible en demo
(9, 1, 'pending', NULL);

INSERT INTO follows_etablissements (user_id, etablissement_id) VALUES
(1, 1);

INSERT INTO inscriptions (user_id, evenement_id, qr_code, statut) VALUES
(1, 1, SHA2(CONCAT('1-1-', NOW()), 256), 'inscrit'),
(1, 4, SHA2(CONCAT('1-4-', NOW()), 256), 'inscrit'),
(2, 1, SHA2(CONCAT('2-1-', NOW()), 256), 'inscrit'),
(3, 1, SHA2(CONCAT('3-1-', NOW()), 256), 'inscrit'),
(6, 1, SHA2(CONCAT('6-1-', NOW()), 256), 'inscrit'),
(7, 4, SHA2(CONCAT('7-4-', NOW()), 256), 'inscrit'),
(9, 4, SHA2(CONCAT('9-4-', NOW()), 256), 'inscrit'),
(6, 6, SHA2(CONCAT('6-6-', NOW()), 256), 'inscrit');

INSERT INTO economies (user_id, evenement_id, montant, date_economie) VALUES
(1, 1, 5.00, CURDATE()),
(1, 4, 10.00, DATE_SUB(CURDATE(), INTERVAL 3 DAY)),
(1, 2, 8.50, DATE_SUB(CURDATE(), INTERVAL 7 DAY));

INSERT INTO invitations (from_user_id, to_user_id, type, target_id, statut) VALUES
(6, 1, 'event', 4, 'pending'),
(2, 1, 'squad', 3, 'pending');


-- ============================================================
--  Outsee — migration v14
--  Montée en charge : index manquants et flux de révisions
--
--  Cette migration ne change aucune fonctionnalité. Elle prépare la
--  base à servir un millier de sessions simultanées, ce que le schéma
--  actuel ne permettait pas :
--
--    1. Plusieurs requêtes du hub balayaient une table entière faute
--       d'index utilisable — `SELECT DISTINCT ecole FROM users`, la
--       note moyenne d'un établissement, les demandes d'abonnement.
--       À cent comptes, personne ne le voit. À dix mille, chaque
--       affichage lit dix mille lignes pour en montrer vingt.
--
--    2. Le temps réel repose sur `flux_revisions` : un compteur par
--       canal, incrémenté à chaque écriture. L'onglet qui interroge
--       api/live.php ne relit les données que si le compteur a bougé.
--       Sans lui, chaque interrogation refait les requêtes complètes,
--       et mille onglets ouverts suffisent à saturer la base.
--
--  Idempotente : relançable sans casse, comme les précédentes.
-- ============================================================

-- ─── 1. Le flux de révisions ────────────────────────────────────────────────
--
-- Une ligne par canal observable : `event:42`, `user:7`, `squad:3`.
-- La révision s'incrémente à chaque écriture qui concerne le canal.
-- Lire l'état d'un canal coûte une lecture sur la clé primaire, soit
-- l'opération la moins chère qu'InnoDB sache faire.
--
-- Pourquoi une table et non APCu : la mémoire d'APCu n'est pas partagée
-- entre deux serveurs. Le jour où l'application tourne sur deux
-- instances, un compteur en mémoire les ferait diverger, et la moitié
-- des utilisateurs cesserait de voir les mises à jour de l'autre moitié.

CREATE TABLE IF NOT EXISTS flux_revisions (
    canal    VARCHAR(80)         NOT NULL,
    revision BIGINT UNSIGNED     NOT NULL DEFAULT 1,
    maj_le   TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP
                                 ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (canal),
    -- Le ramassage des canaux morts (événement passé, compte supprimé)
    -- balaie par date : sans cet index, la purge scannerait toute la table.
    KEY k_maj (maj_le)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ─── 2. Les index manquants ─────────────────────────────────────────────────

-- users (type, ecole) — le menu déroulant des écoles du hub.
-- `SELECT DISTINCT ecole FROM users WHERE type='etudiant'` lisait toute
-- la table à chaque affichage. Avec cet index, MySQL parcourt l'index
-- dans l'ordre et n'a plus rien à trier.
SET @i := (SELECT COUNT(*) FROM information_schema.STATISTICS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'
             AND INDEX_NAME = 'idx_users_type_ecole');
SET @s := IF(@i = 0,
  'ALTER TABLE users ADD INDEX idx_users_type_ecole (type, ecole)',
  'SELECT "idx_users_type_ecole deja present"');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

-- users (type, created_at) — l'annuaire trie les profils par date
-- d'inscription décroissante. Sans index, c'est un tri complet en
-- mémoire à chaque page, y compris pour n'en afficher que vingt-quatre.
SET @i := (SELECT COUNT(*) FROM information_schema.STATISTICS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'
             AND INDEX_NAME = 'idx_users_type_date');
SET @s := IF(@i = 0,
  'ALTER TABLE users ADD INDEX idx_users_type_date (type, created_at)',
  'SELECT "idx_users_type_date deja present"');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

-- avis (evenement_id) — la note moyenne d'un établissement joint `avis`
-- sur l'événement. La seule clé existante était UNIQUE (user_id,
-- evenement_id), dont le préfixe est user_id : inutilisable pour cette
-- jointure, qui lisait donc toute la table des avis par événement affiché.
SET @i := (SELECT COUNT(*) FROM information_schema.STATISTICS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'avis'
             AND INDEX_NAME = 'idx_avis_evenement');
SET @s := IF(@i = 0,
  'ALTER TABLE avis ADD INDEX idx_avis_evenement (evenement_id, note)',
  'SELECT "idx_avis_evenement deja present"');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

-- follows_users (follower_id, statut, followed_id) — « qui je suis, et
-- dont la demande est acceptée ». La clé primaire commence bien par
-- follower_id, mais le filtre sur `statut` obligeait à relire chaque
-- ligne dans la table. Cet index couvre la requête entière : MySQL
-- répond sans jamais toucher aux données.
SET @i := (SELECT COUNT(*) FROM information_schema.STATISTICS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'follows_users'
             AND INDEX_NAME = 'idx_follows_suivis');
SET @s := IF(@i = 0,
  'ALTER TABLE follows_users ADD INDEX idx_follows_suivis (follower_id, statut, followed_id)',
  'SELECT "idx_follows_suivis deja present"');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

-- inscriptions (user_id, statut, created_at) — le fil « tes abonnements
-- sortent ce soir » borne sur les dernières 48 h. L'index existant
-- s'arrêtait à (user_id, statut) : la date était vérifiée ligne à ligne.
SET @i := (SELECT COUNT(*) FROM information_schema.STATISTICS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'inscriptions'
             AND INDEX_NAME = 'idx_insc_user_statut_date');
SET @s := IF(@i = 0,
  'ALTER TABLE inscriptions ADD INDEX idx_insc_user_statut_date (user_id, statut, created_at)',
  'SELECT "idx_insc_user_statut_date deja present"');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

-- squad_membres (user_id, joined_at) — même raison, côté squads.
SET @i := (SELECT COUNT(*) FROM information_schema.STATISTICS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'squad_membres'
             AND INDEX_NAME = 'idx_sm_user_date');
SET @s := IF(@i = 0,
  'ALTER TABLE squad_membres ADD INDEX idx_sm_user_date (user_id, joined_at)',
  'SELECT "idx_sm_user_date deja present"');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

-- evenements (etablissement_id, created_at) — « ce lieu que tu suis
-- vient de publier ». Le filtre porte sur created_at, pas sur
-- date_heure : idx_ev_etab_date ne servait donc qu'à moitié.
SET @i := (SELECT COUNT(*) FROM information_schema.STATISTICS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'evenements'
             AND INDEX_NAME = 'idx_ev_etab_creation');
SET @s := IF(@i = 0,
  'ALTER TABLE evenements ADD INDEX idx_ev_etab_creation (etablissement_id, created_at)',
  'SELECT "idx_ev_etab_creation deja present"');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

-- ─── 3. Amorçage du flux ────────────────────────────────────────────────────
--
-- Un canal global, qui bouge dès qu'un événement est créé ou modifié :
-- il permet à un onglet resté ouvert sur le hub de savoir qu'il y a du
-- neuf sans interroger quoi que ce soit d'autre.

INSERT INTO flux_revisions (canal, revision) VALUES ('global', 1)
ON DUPLICATE KEY UPDATE canal = canal;


-- ============================================================
--  Outsee — migration v15
--  Les centres d'intérêt deviennent indexables
--
--  Le problème, en une phrase : `users.interests` est une chaîne
--  « techno,rock,sport », et aucun index au monde ne peut servir une
--  recherche à l'intérieur d'une chaîne.
--
--  Concrètement, l'annuaire classe les profils par nombre d'intérêts
--  communs. Écrit sur la colonne texte, cela donne un FIND_IN_SET par
--  intérêt et par profil :
--
--      (FIND_IN_SET(?, REPLACE(u.interests, ', ', ',')) > 0) + …
--
--  MySQL n'a alors pas d'autre choix que de lire les cinq mille comptes,
--  d'exécuter ces fonctions sur chacun, puis de trier le tout — pour en
--  afficher vingt-quatre. Mesuré sur 5 000 étudiants : 11 ms par requête
--  de classement, et il y en a deux. Ce coût croît linéairement avec les
--  inscriptions : à 20 000 comptes, c'est 45 ms de processeur par
--  affichage de page, multipliés par le nombre de visiteurs.
--
--  Cette table range la même information sous une forme que la base sait
--  indexer. Le score devient un comptage sur index, restreint d'emblée
--  aux profils qui partagent au moins un goût.
--
--  `users.interests` RESTE la source de vérité : l'application continue
--  de l'écrire, et cette table est tenue à jour en même temps (voir
--  synchroniserInterets() dans includes/interets.php). Deux raisons :
--  les gabarits la lisent directement pour afficher les étiquettes, et
--  une table dérivée qui se désynchronise doit pouvoir être reconstruite
--  depuis l'original — ce que fait la section 2 ci-dessous, relançable à
--  volonté.
--
--  Idempotente : relançable sans casse.
-- ============================================================

-- ─── 1. La table ────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS user_interets (
    user_id INT         NOT NULL,
    interet VARCHAR(40) NOT NULL,
    PRIMARY KEY (user_id, interet),
    -- L'index qui fait tout le travail : « qui aime la techno ? » se lit
    -- ici, dans l'ordre, sans jamais toucher à la table des comptes.
    -- (interet, user_id) et non (interet) seul : la requête de score ne
    -- lit que ces deux colonnes, elle est donc entièrement couverte.
    KEY k_interet (interet, user_id),
    CONSTRAINT fk_ui_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ─── 2. Reconstruction depuis la colonne texte ──────────────────────────────
--
-- Découpe « techno, rock, sport » en autant de lignes. La table de
-- nombres fournit les positions : n vaut 1 pour le premier élément, 2
-- pour le deuxième, et ainsi de suite. La jointure s'arrête au nombre
-- d'éléments réellement présents, calculé en comparant la longueur de la
-- chaîne avec et sans ses virgules.
--
-- 24 positions : c'est la taille du catalogue d'intérêts
-- (includes/interets.php). Personne ne peut en cocher davantage.
--
-- INSERT IGNORE : relancer cette migration ne crée pas de doublon, et
-- elle peut servir de réparation si la table dérivée dérive un jour.

INSERT IGNORE INTO user_interets (user_id, interet)
SELECT decoupe.user_id, decoupe.interet FROM (
SELECT u.id AS user_id,
       TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(REPLACE(u.interests, ', ', ','), ',', n.n), ',', -1)) AS interet
  FROM users u
  JOIN (
        SELECT 1 AS n UNION ALL SELECT 2  UNION ALL SELECT 3  UNION ALL SELECT 4
        UNION ALL SELECT 5  UNION ALL SELECT 6  UNION ALL SELECT 7  UNION ALL SELECT 8
        UNION ALL SELECT 9  UNION ALL SELECT 10 UNION ALL SELECT 11 UNION ALL SELECT 12
        UNION ALL SELECT 13 UNION ALL SELECT 14 UNION ALL SELECT 15 UNION ALL SELECT 16
        UNION ALL SELECT 17 UNION ALL SELECT 18 UNION ALL SELECT 19 UNION ALL SELECT 20
        UNION ALL SELECT 21 UNION ALL SELECT 22 UNION ALL SELECT 23 UNION ALL SELECT 24
       ) n
    ON n.n <= 1 + LENGTH(REPLACE(u.interests, ', ', ','))
                - LENGTH(REPLACE(REPLACE(u.interests, ', ', ','), ',', ''))
 WHERE u.interests IS NOT NULL
   AND u.interests <> ''
) AS decoupe
-- Une chaine « techno,,rock » ou une virgule finale produit un element vide :
-- il n'a rien a faire dans la table, et la cle primaire ne l'interdit pas.
WHERE decoupe.interet <> '';


-- ═══════════════════════════════════════════════════════════════════════════
--  Back-office fondateurs et rappels  (migrations v9 et v12)
--
--  Ces quatre tables manquaient à ce fichier alors qu'elles existaient dans
--  install_mutualise.sql. Conséquence : une installation faite en suivant le
--  README — « une seule importation suffit » — produisait une base sans CRM,
--  sans registre financier et sans garde-fou de rappels. Les sept écrans de
--  /admin, partenaire/abonnement.php et cron/rappels.php tombaient en erreur
--  au premier accès.
--
--  Elles sont placées ici, après les données de démonstration, parce que la
--  reprise de l'existant en fin de section lit `etablissements`.
--
--  La parité entre ce fichier et install_mutualise.sql est désormais
--  vérifiée par tests/Unit/SchemaTest.php, qui échoue en CI si l'un des deux
--  reçoit une table que l'autre n'a pas.
-- ═══════════════════════════════════════════════════════════════════════════

-- ─── Trace des rappels envoyés (v9) ─────────────────────────────────────────
--
-- Sans elle, un rappel serait renvoyé à chaque passage de la tâche planifiée :
-- la table sert de garde-fou, pas de journal décoratif. La clé primaire
-- composée rend le doublon impossible au niveau de la base, quelles que
-- soient les erreurs du script.

CREATE TABLE IF NOT EXISTS rappels_envoyes (
    inscription_id INT NOT NULL,
    type ENUM('veille') NOT NULL DEFAULT 'veille',
    envoye_le TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (inscription_id, type),
    CONSTRAINT fk_rappel_inscription
        FOREIGN KEY (inscription_id) REFERENCES inscriptions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Comptes commerciaux (v12) ──────────────────────────────────────────────
--
-- `crm_clients` n'est PAS confondu avec `etablissements`. Un prospect existe
-- avant tout compte partenaire : la liste de cibles clermontoises se
-- constitue alors qu'aucune n'a encore de compte dans l'application. Lier le
-- CRM à `etablissements` aurait rendu le pipeline commercial impossible à
-- tenir avant la signature, c'est-à-dire exactement là où il sert.
-- `etablissement_id` se remplit le jour où le partenaire crée son compte.

CREATE TABLE IF NOT EXISTS crm_clients (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    -- NULL tant que le partenaire n'a pas créé son compte dans l'app.
    etablissement_id INT NULL,
    nom              VARCHAR(191) NOT NULL,
    categorie        ENUM('bar','boite','resto','afterwork','club','bde','autre') NOT NULL DEFAULT 'bar',
    ville            VARCHAR(100) NOT NULL DEFAULT 'Clermont-Ferrand',
    adresse          VARCHAR(255) NULL,
    contact_nom      VARCHAR(191) NULL,
    contact_role     VARCHAR(100) NULL,
    contact_email    VARCHAR(191) NULL,
    contact_tel      VARCHAR(40)  NULL,
    -- Le pipeline : prospect → contacté → rendez-vous → essai → actif.
    -- « pause » et « perdu » sont des sorties, pas des étapes.
    statut           ENUM('prospect','contacte','rdv','essai','actif','pause','perdu')
                     NOT NULL DEFAULT 'prospect',
    offre            ENUM('aucune','fondateur','essentiel','premium','bde','club')
                     NOT NULL DEFAULT 'aucune',
    -- Montant mensuel HT réellement facturé. Recopié depuis la grille à la
    -- signature, puis figé : le tarif fondateur est gelé, une grille qui
    -- évolue ne doit pas réécrire un contrat en cours.
    mrr              DECIMAL(8,2) NOT NULL DEFAULT 0,
    essai_jusqu_au   DATE NULL,
    -- Dernier changement de formule (migration v31) : un par mois au plus.
    offre_changee_le DATE NULL DEFAULT NULL,
    -- Lien avec Stripe (migration v33) : client, abonnement, état, fin de
    -- période, date du lien.
    stripe_customer_id     VARCHAR(64) NULL DEFAULT NULL,
    stripe_subscription_id VARCHAR(64) NULL DEFAULT NULL,
    stripe_statut          VARCHAR(32) NULL DEFAULT NULL,
    stripe_periode_fin     DATE NULL DEFAULT NULL,
    stripe_lie_le          DATETIME NULL DEFAULT NULL,
    signe_le         DATE NULL,
    perdu_le         DATE NULL,
    motif_perte      VARCHAR(255) NULL,
    responsable_id   INT NULL,
    notes            TEXT NULL,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_etablissement (etablissement_id),
    KEY k_statut (statut),
    KEY k_responsable (responsable_id),
    KEY k_crm_stripe_abonnement (stripe_subscription_id),
    CONSTRAINT fk_crm_client_etab
        FOREIGN KEY (etablissement_id) REFERENCES etablissements(id) ON DELETE SET NULL,
    CONSTRAINT fk_crm_client_resp
        FOREIGN KEY (responsable_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Interactions commerciales (v12) ────────────────────────────────────────
--
-- Un rappel sans historique se répète ou s'oublie : la fiche client doit
-- dire qui a appelé, quand, et ce qui a été promis.

CREATE TABLE IF NOT EXISTS crm_interactions (
    id                 INT AUTO_INCREMENT PRIMARY KEY,
    client_id          INT NOT NULL,
    auteur_id          INT NULL,
    type               ENUM('appel','visite','email','demo','relance','note') NOT NULL DEFAULT 'note',
    contenu            TEXT NOT NULL,
    -- La prochaine action est dans la même ligne que l'échange qui l'a
    -- produite : séparée, elle se perd.
    prochaine_action   VARCHAR(255) NULL,
    prochaine_action_le DATE NULL,
    fait               TINYINT(1) NOT NULL DEFAULT 0,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY k_client (client_id, created_at),
    KEY k_relance (prochaine_action_le, fait),
    CONSTRAINT fk_crm_inter_client
        FOREIGN KEY (client_id) REFERENCES crm_clients(id) ON DELETE CASCADE,
    CONSTRAINT fk_crm_inter_auteur
        FOREIGN KEY (auteur_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Registre financier (v12) ───────────────────────────────────────────────
--
-- Le MRR se déduit des abonnements ; l'encaissé, non. Sans registre, la
-- trésorerie reste une estimation et le plancher de 1 000 € une règle
-- invérifiable.

CREATE TABLE IF NOT EXISTS finance_mouvements (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    sens           ENUM('recette','depense') NOT NULL,
    -- Une chaîne libre aurait produit quinze orthographes du mot
    -- « hébergement » et un tableau de charges inexploitable.
    categorie      ENUM('abonnement','sponsoring','autre_recette',
                        'hebergement','banque','comptabilite','assurance',
                        'marketing','juridique','materiel','autre_depense')
                   NOT NULL,
    client_id      INT NULL,
    libelle        VARCHAR(191) NOT NULL,
    montant_ht     DECIMAL(10,2) NOT NULL,
    tva_taux       DECIMAL(5,2) NOT NULL DEFAULT 20.00,
    date_mouvement DATE NOT NULL,
    -- `prevu` : facturé ou engagé, pas encore en banque. La distinction fait
    -- tout l'écart entre le MRR et la trésorerie.
    statut         ENUM('prevu','regle') NOT NULL DEFAULT 'regle',
    moyen          VARCHAR(40) NULL,
    note           TEXT NULL,
    cree_par       INT NULL,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY k_periode (date_mouvement, sens),
    KEY k_client (client_id),
    CONSTRAINT fk_fin_client
        FOREIGN KEY (client_id) REFERENCES crm_clients(id) ON DELETE SET NULL,
    CONSTRAINT fk_fin_auteur
        FOREIGN KEY (cree_par) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Reprise de l'existant ──────────────────────────────────────────────────
--  Chaque établissement déjà présent devient un client, sinon le CRM s'ouvre
--  vide alors que les comptes existent.
--  INSERT ... SELECT avec NOT EXISTS : relancer ce fichier ne duplique rien.
--
--  Une différence assumée avec install_mutualise.sql, qui reprend l'existant
--  en « aucune » : ce fichier-ci est celui du README, celui qui monte la
--  démonstration. Avec « aucune », exigerAbonnement() (includes/crm.php)
--  renvoie le compte partenaire de démo vers le mur d'abonnement dès la
--  connexion — jean@lebecquipique.fr n'atteint jamais son tableau de bord, et
--  la moitié de l'application reste invisible à qui suit le README.
--
--  Les valeurs posées ici sont des valeurs de DÉMONSTRATION, et n'affirment
--  aucune règle commerciale : `essai` avec `essai_jusqu_au` à trois mois
--  reprend la période d'essai que la colonne documente déjà, et `mrr` reste à
--  0 parce qu'un essai n'est précisément pas facturé. La grille tarifaire
--  réelle vit dans le contrat partenaire, hors de ce dépôt : elle se saisit
--  depuis le back-office, elle ne s'écrit pas en dur dans un jeu de démo.

INSERT INTO crm_clients (etablissement_id, nom, categorie, ville, adresse,
                         statut, offre, mrr, essai_jusqu_au)
SELECT e.id, e.nom, e.type, e.ville, e.adresse,
       'essai', 'fondateur', 0, DATE_ADD(CURDATE(), INTERVAL 3 MONTH)
  FROM etablissements e
 WHERE NOT EXISTS (SELECT 1 FROM crm_clients c WHERE c.etablissement_id = e.id);


-- ═══════════════════════════════════════════════════════════════════════════
--  Suivi des migrations
--
--  Ce fichier est un point de départ complet : il contient déjà le résultat
--  de toutes les migrations db_migrations_v4 à v18. Les enregistrer ici évite
--  qu'`outils/migrer.php` ne propose de les rejouer sur une base neuve — ce
--  qui échouerait sur v4, dont le contenu est intégré plus haut et qui n'est
--  pas rejouable (« Nom du champ statut déjà utilisé »).
--
--  À partir d'ici, le cycle est simple : on ajoute un fichier
--  db_migrations_v19.sql, et `php outils/migrer.php` l'applique et
--  l'enregistre. Plus rien ne se pose à la main dans phpMyAdmin.
--
--  Pour une base créée AVANT l'existence de ce suivi :
--      php outils/migrer.php --adopter
-- ═══════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════
--  migration v16 — jetons d'authentification de l'application mobile
--
--  L'application native n'a pas de cookie de session : elle range un jeton et
--  le presente a chaque appel. Ce qui est stocke ici n'est pas le jeton mais
--  son empreinte SHA-256 — le jeton en clair n'existe qu'une fois, dans la
--  reponse a la connexion. Voir db_migrations_v16.sql pour le raisonnement
--  complet, et includes/api.php pour l'usage.
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS api_tokens (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    appareil VARCHAR(120) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    derniere_utilisation DATETIME DEFAULT NULL,
    expire_le DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_token_user (user_id, expire_le)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ═══════════════════════════════════════════════════════════════════════════
--  migration v17 — notifications lues (« Tout lire »)
--
--  Les notifications sont recomposées à chaque affichage : on ne retient que
--  l'instant où l'étudiant a tout lu. Voir db_migrations_v17.sql.
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS notifications_lues (
    user_id INT NOT NULL PRIMARY KEY,
    lues_le DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- migration v18 (rattrapage latin1 → utf8mb4, MyISAM → InnoDB, clés
-- étrangères manquantes) : sans objet ici, tout ce fichier crée déjà ses
-- tables en utf8mb4 / InnoDB avec leurs clés. Elle est seulement enregistrée.

-- ═══════════════════════════════════════════════════════════════════════════
--  migration v19 — liste d'attente du lancement
--
--  index.php affiche un compte à rebours et un formulaire d'e-mail avant
--  l'ouverture publique. Voir db_migrations_v19.sql.
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS liste_attente (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    email       VARCHAR(190) NOT NULL,
    parrain_id  INT NULL DEFAULT NULL,
    cree_le     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- Code de parrainage aleatoire (migration v41) ; NULL pour les
    -- inscriptions plus anciennes, dont le code LK+base36(id) reste valable.
    code        VARCHAR(16) NULL DEFAULT NULL,
    UNIQUE KEY idx_email (email),
    UNIQUE KEY uniq_liste_code (code),
    INDEX idx_parrain (parrain_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ═══════════════════════════════════════════════════════════════════════════
--  migration v21 — photos d'événement + comptes publics/privés
--
--  Pendant une soirée, les participants check-in peuvent poster des photos,
--  publiques (sauf compte privé) tant que la soirée est en cours, réservées
--  aux participants une fois close. Voir db_migrations_v21.sql et
--  includes/evenements_photos.php.
-- ═══════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS evenement_photos (
    id INT PRIMARY KEY AUTO_INCREMENT,
    evenement_id INT NOT NULL,
    user_id INT NOT NULL,
    fichier VARCHAR(255) NOT NULL,
    legende VARCHAR(255) NULL DEFAULT NULL,
    masquee TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    -- Une seule photo par personne et par soirée (migration v22) : reposter
    -- remplace la précédente au lieu d'en accumuler.
    UNIQUE KEY unique_photo_par_personne (evenement_id, user_id),
    KEY idx_evphoto_event (evenement_id, created_at),
    KEY idx_evphoto_user (user_id),
    FOREIGN KEY (evenement_id) REFERENCES evenements(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS evenement_photo_signalements (
    id INT PRIMARY KEY AUTO_INCREMENT,
    photo_id INT NOT NULL,
    reporter_id INT NOT NULL,
    motif ENUM('n_apparait_pas','contenu_inapproprie','spam','autre') NOT NULL,
    details VARCHAR(500) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_signalement (photo_id, reporter_id),
    FOREIGN KEY (photo_id) REFERENCES evenement_photos(id) ON DELETE CASCADE,
    FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ─── Sport : clubs, terrains, créneaux (v28) ────────────────────────────────
-- Voir db_migrations_v28.sql pour le détail des choix.

CREATE TABLE IF NOT EXISTS etablissement_sports (
    etablissement_id INT NOT NULL,
    sport VARCHAR(20) NOT NULL,
    PRIMARY KEY (etablissement_id, sport),
    KEY k_sport (sport),
    FOREIGN KEY (etablissement_id) REFERENCES etablissements(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS terrains (
    id INT AUTO_INCREMENT PRIMARY KEY,
    etablissement_id INT NOT NULL,
    nom VARCHAR(100) NOT NULL,
    sport VARCHAR(20) NOT NULL,
    joueurs TINYINT UNSIGNED NOT NULL DEFAULT 4,
    duree_min SMALLINT UNSIGNED NOT NULL DEFAULT 90,
    prix DECIMAL(8,2) NOT NULL DEFAULT 0,
    actif TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    KEY k_etab (etablissement_id, actif),
    FOREIGN KEY (etablissement_id) REFERENCES etablissements(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS creneaux (
    id INT AUTO_INCREMENT PRIMARY KEY,
    terrain_id INT NOT NULL,
    debut DATETIME NOT NULL,
    fin DATETIME NOT NULL,
    prix DECIMAL(8,2) NOT NULL DEFAULT 0,
    joueurs TINYINT UNSIGNED NOT NULL DEFAULT 4,
    statut ENUM('libre','reserve','annule') NOT NULL DEFAULT 'libre',
    organisateur_id INT NULL DEFAULT NULL,
    ouvert TINYINT(1) NOT NULL DEFAULT 0,
    niveau ENUM('tous','debutant','inter','avance') NOT NULL DEFAULT 'tous',
    reserve_le DATETIME NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_terrain_debut (terrain_id, debut),
    KEY k_statut_debut (statut, debut),
    KEY k_organisateur (organisateur_id),
    FOREIGN KEY (terrain_id) REFERENCES terrains(id) ON DELETE CASCADE,
    FOREIGN KEY (organisateur_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS creneau_joueurs (
    creneau_id INT NOT NULL,
    user_id INT NOT NULL,
    invite_par INT NULL DEFAULT NULL,
    rejoint_le TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (creneau_id, user_id),
    KEY k_user (user_id),
    FOREIGN KEY (creneau_id) REFERENCES creneaux(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (invite_par) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Espace Culture (migration v29) : les événements mis en avant par la ville.
CREATE TABLE IF NOT EXISTS culture_evenements (
    id INT PRIMARY KEY AUTO_INCREMENT,
    titre VARCHAR(255) NOT NULL,
    description TEXT,
    -- Catalogue PHP : includes/culture.php (CULTURE_CATEGORIES).
    categorie ENUM('expo','concert','spectacle','festival','patrimoine','cinema','atelier','conference','autre') NOT NULL DEFAULT 'autre',
    -- Qui porte l'événement : la ville, un musée municipal, l'office de
    -- tourisme. Affiché sur la carte, à la place de l'établissement.
    organisateur VARCHAR(150) NOT NULL DEFAULT 'Ville de Clermont-Ferrand',
    lieu VARCHAR(255) NOT NULL,
    ville VARCHAR(100) NOT NULL DEFAULT 'Clermont-Ferrand',
    date_heure DATETIME NOT NULL,
    -- Fin annoncée. Indispensable pour une exposition, qui reste « en cours »
    -- jusqu'à sa fermeture ; NULL pour un concert, qui se termine trois
    -- heures après son début (cultureSqlFin()).
    date_fin DATETIME NULL DEFAULT NULL,
    -- 0 = entrée libre, sans limite de places (même règle que remplissage()).
    quota INT NOT NULL DEFAULT 0,
    prix DECIMAL(8,2) NOT NULL DEFAULT 0,
    -- Page officielle de l'événement, quand la ville en publie une.
    lien VARCHAR(500) NULL DEFAULT NULL,
    -- « À la une » : passe en tête de l'espace Culture.
    mis_en_avant TINYINT(1) NOT NULL DEFAULT 0,
    -- Affiche de l'evenement (migration v53), dans uploads/etablissements/ ;
    -- NULL : l'aplat violet de la rubrique.
    image VARCHAR(64) NULL DEFAULT NULL,
    cree_par INT NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_culture_date (date_heure),
    INDEX idx_culture_categorie (categorie, date_heure),
    FOREIGN KEY (cree_par) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pas de QR ni de statut « checkin » : personne ne scanne l'entrée d'une
-- exposition municipale. S'inscrire dit « j'y vais » à ses amis et réserve
-- une place quand il y a un quota ; se désinscrire supprime la ligne.
CREATE TABLE IF NOT EXISTS culture_inscriptions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    evenement_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_culture_inscription (user_id, evenement_id),
    KEY k_culture_evenement (evenement_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (evenement_id) REFERENCES culture_evenements(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Démonstration de l'espace Culture : toujours à venir grâce à NOW() + INTERVAL.
INSERT INTO culture_evenements (titre, description, categorie, organisateur, lieu, date_heure, date_fin, quota, prix, mis_en_avant) VALUES
('Nuit des musées', 'Le musée d''art Roger-Quilliot ouvre gratuitement ses portes jusqu''à minuit : visites flash, performances et DJ set dans le hall.', 'patrimoine', 'Ville de Clermont-Ferrand', 'Musée d''art Roger-Quilliot', NOW() + INTERVAL 2 DAY, NOW() + INTERVAL 2 DAY + INTERVAL 6 HOUR, 300, 0, 1),
('Volcans, regards croisés', 'Exposition photo sur la chaîne des Puys, vue par douze photographes auvergnats.', 'expo', 'Ville de Clermont-Ferrand', 'Hôtel Fontfreyde', NOW() - INTERVAL 3 DAY, NOW() + INTERVAL 20 DAY, 0, 0, 0),
('Concert du kiosque', 'Le conservatoire joue au jardin Lecoq : jazz, cuivres et répertoire de film.', 'concert', 'Conservatoire Emmanuel-Chabrier', 'Jardin Lecoq', NOW() + INTERVAL 4 DAY, NULL, 0, 0, 0),
('Atelier sérigraphie', 'Initiation à la sérigraphie avec un collectif d''artistes, matériel fourni.', 'atelier', 'Ville de Clermont-Ferrand', 'La Cour des Trois Coquins', NOW() + INTERVAL 6 DAY, NULL, 16, 5.00, 0);

CREATE TABLE IF NOT EXISTS schema_migrations (
    version     VARCHAR(20) NOT NULL,
    applique_le DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Notifications comprises dans un post sponsorisé (migration v30).
CREATE TABLE IF NOT EXISTS sponsor_notifications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    evenement_id INT NOT NULL,
    envoyer_le DATETIME NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    KEY k_sponsor_notif_evenement (evenement_id),
    KEY k_sponsor_notif_date (envoyer_le),
    FOREIGN KEY (evenement_id) REFERENCES evenements(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Registre des achats des partenaires (migration v31).
CREATE TABLE IF NOT EXISTS achats_partenaires (
    id INT PRIMARY KEY AUTO_INCREMENT,
    etablissement_id INT NULL,
    evenement_id INT NULL DEFAULT NULL,
    nature ENUM('evenement','flash','sponsoring') NOT NULL,
    -- 'AAAA-MM' : le mois (de Paris) où l'achat a été fait.
    mois CHAR(7) NOT NULL,
    -- 0 quand c'est compris dans l'abonnement (quota, flash, mise en avant offerte).
    montant DECIMAL(8,2) NOT NULL DEFAULT 0,
    formule VARCHAR(20) NULL DEFAULT NULL,
    libelle VARCHAR(255) NULL DEFAULT NULL,
    -- Ligne de facture Stripe (migration v33) ; NULL = pas encore envoyée.
    stripe_ligne VARCHAR(64) NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    KEY k_achats_mois (etablissement_id, mois, nature),
    KEY k_achats_evenement (evenement_id),
    FOREIGN KEY (etablissement_id) REFERENCES etablissements(id) ON DELETE SET NULL,
    FOREIGN KEY (evenement_id) REFERENCES evenements(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Suppléments payés à la publication (migration v34) : les valeurs saisies
-- attendent ici le retour du paiement Stripe.
CREATE TABLE IF NOT EXISTS paiements_evenements (
    id INT PRIMARY KEY AUTO_INCREMENT,
    etablissement_id INT NULL,
    evenement_id INT NULL DEFAULT NULL,
    valeurs JSON NOT NULL,
    montant_supplement DECIMAL(8,2) NOT NULL DEFAULT 0,
    montant_sponsoring DECIMAL(8,2) NOT NULL DEFAULT 0,
    stripe_session_id VARCHAR(255) NULL DEFAULT NULL,
    stripe_paiement_id VARCHAR(255) NULL DEFAULT NULL,
    statut ENUM('en_attente','paye','expire') NOT NULL DEFAULT 'en_attente',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    paye_le DATETIME NULL DEFAULT NULL,
    UNIQUE KEY uniq_paiement_session (stripe_session_id),
    UNIQUE KEY uniq_paiement_stripe (stripe_paiement_id),
    KEY k_paiement_etab (etablissement_id, statut),
    FOREIGN KEY (etablissement_id) REFERENCES etablissements(id) ON DELETE SET NULL,
    FOREIGN KEY (evenement_id) REFERENCES evenements(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Événements Stripe déjà traités (migration v33).
CREATE TABLE IF NOT EXISTS stripe_evenements (
    id VARCHAR(255) NOT NULL PRIMARY KEY,
    type VARCHAR(100) NOT NULL,
    recu_le TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY k_stripe_evenements_date (recu_le)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Notifications push (migration v35).
-- Appareils qui reçoivent les notifications push (jeton Expo, un par
-- installation de l'application). Un jeton appartient à UN compte à la fois :
-- quand quelqu'un d'autre se connecte sur le même téléphone, il change de
-- propriétaire (voir pushEnregistrerAppareil()).
CREATE TABLE IF NOT EXISTS appareils_push (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    jeton VARCHAR(255) NOT NULL,
    plateforme ENUM('ios','android') NOT NULL,
    appareil VARCHAR(120) NULL DEFAULT NULL,
    actif TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    derniere_vue DATETIME NULL DEFAULT NULL,
    UNIQUE KEY uniq_appareil_jeton (jeton),
    KEY k_appareil_user (user_id, actif),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ce que la personne a choisi de ne pas recevoir. Absence de ligne = reçoit :
-- une nouvelle catégorie est active pour tout le monde sans rien écrire.
CREATE TABLE IF NOT EXISTS preferences_push (
    user_id INT NOT NULL,
    categorie VARCHAR(30) NOT NULL,
    actif TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (user_id, categorie),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- File d'envoi : tout message part d'ici, qu'il soit immédiat ou programmé.
--   cle           identifie l'événement à l'origine (« invitation:12 ») : la
--                 même clé pour la même personne ne s'écrit qu'une fois, donc
--                 un rappel ou une invitation ne part jamais deux fois ;
--   envoyer_apres UTC ; reporté au matin quand le message tombe la nuit ;
--   statut        en_attente, envoye, ignore (préférence, plafond, aucun
--                 appareil) ou echec (Expo injoignable, après plusieurs essais).
CREATE TABLE IF NOT EXISTS push_envois (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    categorie VARCHAR(30) NOT NULL,
    cle VARCHAR(120) NOT NULL,
    titre VARCHAR(120) NOT NULL,
    corps VARCHAR(255) NOT NULL,
    donnees TEXT NULL,
    envoyer_apres DATETIME NOT NULL,
    statut ENUM('en_attente','envoye','ignore','echec') NOT NULL DEFAULT 'en_attente',
    tentatives TINYINT UNSIGNED NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    envoye_le DATETIME NULL DEFAULT NULL,
    UNIQUE KEY uniq_push_cle (user_id, cle),
    KEY k_push_file (statut, envoyer_apres),
    KEY k_push_user_date (user_id, statut, envoye_le),
    KEY k_push_purge (statut, created_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- v36 : confirmation du changement d'e-mail, double authentification des administrateurs.
-- Code SMS qui verifie un numero de telephone (migration v43) : empreinte,
-- essais et expiration, une ligne par numero.
CREATE TABLE IF NOT EXISTS verifications_telephone (
    telephone VARCHAR(20) NOT NULL PRIMARY KEY,
    code_hash CHAR(64) NOT NULL,
    essais TINYINT UNSIGNED NOT NULL DEFAULT 0,
    expire_le DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY k_verif_tel_expire (expire_le)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS changements_email (
    user_id INT PRIMARY KEY,
    nouvel_email VARCHAR(190) NOT NULL,
    code_hash CHAR(64) NOT NULL,
    essais TINYINT UNSIGNED NOT NULL DEFAULT 0,
    expire_le DATETIME NOT NULL,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS totp_comptes (
    user_id INT PRIMARY KEY,
    secret VARCHAR(64) NOT NULL,
    dernier_pas BIGINT NOT NULL DEFAULT 0,
    codes_secours TEXT NULL,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- v39 : événements en collaboration (un établissement invite un autre à co-organiser).
-- Suivi des administrateurs (migration v42) : journal des erreurs regroupees
-- par empreinte, sans donnee personnelle, et activite heure par heure (une
-- ligne au plus par compte et par heure, purgee apres 120 jours).
CREATE TABLE IF NOT EXISTS journal_erreurs (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    empreinte CHAR(40) NOT NULL,
    source ENUM('serveur','app') NOT NULL,
    message VARCHAR(500) NOT NULL,
    detail TEXT NULL,
    contexte TEXT NULL,
    occurrences INT UNSIGNED NOT NULL DEFAULT 1,
    premiere_le DATETIME NOT NULL,
    derniere_le DATETIME NOT NULL,
    resolu_le DATETIME NULL DEFAULT NULL,
    UNIQUE KEY uniq_journal_empreinte (empreinte),
    KEY k_journal_ouvertes (resolu_le, derniere_le)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Journal des actions d'administration (migration v46, audit IDOR-5) :
-- qui a fait quoi, sur quelle cible. Sans cle etrangere sur admin_id, pour
-- survivre a la suppression du compte administrateur.
CREATE TABLE IF NOT EXISTS journal_admin (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    admin_id INT NULL,
    action VARCHAR(60) NOT NULL,
    cible_type VARCHAR(30) NOT NULL,
    cible_id BIGINT NULL,
    details TEXT NULL,
    ip VARCHAR(45) NULL,
    cree_le DATETIME NOT NULL,
    KEY k_journal_admin_date (cree_le),
    KEY k_journal_admin_cible (cible_type, cible_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Invitations d'administrateurs depuis le back-office (migration v50) :
-- lien par e-mail + code remis de vive voix, compte cree apres la 2FA.
CREATE TABLE IF NOT EXISTS invitations_admin (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(191) NOT NULL,
    prenom VARCHAR(100) NOT NULL,
    nom VARCHAR(100) NOT NULL,
    token_hash CHAR(64) NOT NULL,
    code_hash CHAR(64) NOT NULL,
    essais TINYINT UNSIGNED NOT NULL DEFAULT 0,
    invite_par INT NULL,
    expire_le DATETIME NOT NULL,
    acceptee_le DATETIME NULL,
    annulee_le DATETIME NULL,
    cree_le DATETIME NOT NULL,
    UNIQUE KEY u_invitations_admin_token (token_hash),
    KEY k_invitations_admin_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Annonces de l'equipe depuis le back-office (migration v51) : message,
-- cible et heure d'envoi ; cron/push.php les verse dans push_envois.
CREATE TABLE IF NOT EXISTS push_campagnes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    titre VARCHAR(120) NOT NULL,
    corps VARCHAR(255) NOT NULL,
    url VARCHAR(60) NULL,
    cible VARCHAR(20) NOT NULL,
    cible_valeur VARCHAR(100) NULL,
    envoyer_le DATETIME NOT NULL,
    statut VARCHAR(20) NOT NULL DEFAULT 'programmee',
    destinataires INT NULL,
    cree_par INT NULL,
    cree_le DATETIME NOT NULL,
    partie_le DATETIME NULL,
    KEY k_push_campagnes_statut (statut, envoyer_le)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


CREATE TABLE IF NOT EXISTS activite_heures (
    heure DATETIME NOT NULL,
    user_id INT NOT NULL,
    PRIMARY KEY (heure, user_id),
    KEY k_activite_user (user_id),
    CONSTRAINT fk_activite_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS evenement_collaborations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    evenement_id INT NOT NULL,
    etablissement_id INT NOT NULL,
    statut ENUM('en_attente','acceptee','refusee') NOT NULL DEFAULT 'en_attente',
    invite_le DATETIME NOT NULL,
    repondu_le DATETIME NULL DEFAULT NULL,
    UNIQUE KEY uniq_collab (evenement_id, etablissement_id),
    KEY k_collab_invite (etablissement_id, statut),
    FOREIGN KEY (evenement_id) REFERENCES evenements(id) ON DELETE CASCADE,
    FOREIGN KEY (etablissement_id) REFERENCES etablissements(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- v41 : fin effective des evenements de demonstration (meme regle que
-- sqlFinEffectiveEvenement() ; le code la tient a jour ensuite).
UPDATE evenements SET fin_effective = COALESCE(date_fin, DATE_ADD(date_heure, INTERVAL 12 HOUR)) WHERE fin_effective IS NULL;

INSERT IGNORE INTO schema_migrations (version) VALUES
('v4'), ('v5'), ('v6'), ('v7'), ('v8'), ('v9'),
('v10'), ('v11'), ('v12'), ('v13'), ('v14'), ('v15'), ('v16'), ('v17'), ('v18'), ('v19'), ('v20'), ('v21'), ('v22'), ('v23'), ('v24'), ('v25'), ('v26'), ('v27'), ('v28'), ('v29'), ('v30'), ('v31'), ('v32'), ('v33'), ('v34'), ('v35'), ('v36'), ('v37'), ('v38'), ('v39'), ('v40'), ('v41'), ('v42'), ('v43'), ('v44'), ('v45'), ('v46'), ('v47'), ('v48'), ('v49'), ('v50'), ('v51'), ('v52'), ('v53');

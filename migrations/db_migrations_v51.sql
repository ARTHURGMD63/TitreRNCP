-- ============================================================
--  Outsee — migration v51
--  Annonces envoyées par l'équipe depuis le back-office.
--
--  Une campagne = un message (titre, texte, page à ouvrir), une cible
--  (tous les étudiants, une ville, une école, ou soi-même pour tester) et
--  une heure d'envoi, immédiate ou programmée. cron/push.php la verse dans
--  la file push_envois à l'heure dite (catégorie « annonces », que chaque
--  étudiant peut couper dans ses réglages).
--
--  Les heures sont en UTC, comme push_envois.envoyer_apres.
--  Rejouable sans effet, compatible MariaDB, MySQL 8 et TiDB.
-- ============================================================

CREATE TABLE IF NOT EXISTS push_campagnes (
    id                INT NOT NULL AUTO_INCREMENT,
    titre             VARCHAR(120) NOT NULL,
    corps             VARCHAR(255) NOT NULL,
    url               VARCHAR(60) NULL,
    cible             VARCHAR(20) NOT NULL,
    cible_valeur      VARCHAR(100) NULL,
    envoyer_le        DATETIME NOT NULL,
    statut            VARCHAR(20) NOT NULL DEFAULT 'programmee',
    destinataires     INT NULL,
    cree_par          INT NULL,
    cree_le           DATETIME NOT NULL,
    partie_le         DATETIME NULL,
    PRIMARY KEY (id),
    KEY k_push_campagnes_statut (statut, envoyer_le)
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

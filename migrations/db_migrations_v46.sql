-- ============================================================
--  Outsee — migration v46
--  Journal des actions d'administration (audit IDOR-5).
--
--  Une ligne par action sensible d'un administrateur : validation ou refus
--  d'un BDE, suppression ou modification d'un événement Culture, traitement
--  d'un signalement, suppression d'un compte, annulation ou suppression d'un
--  événement, mouvements de trésorerie. Seules quelques colonnes partielles
--  (verifie_par, traite_par…) gardaient jusqu'ici une trace de qui avait
--  fait quoi.
--
--  Pas de clé étrangère sur admin_id : la trace survit à la suppression du
--  compte administrateur, c'est le but d'un journal.
--
--  Rejouable sans effet, compatible MariaDB, MySQL 8 et TiDB.
-- ============================================================

SET default_storage_engine = InnoDB;

CREATE TABLE IF NOT EXISTS journal_admin (
    id          BIGINT NOT NULL AUTO_INCREMENT,
    admin_id    INT NULL,
    action      VARCHAR(60) NOT NULL,
    cible_type  VARCHAR(30) NOT NULL,
    cible_id    BIGINT NULL,
    details     TEXT NULL,
    ip          VARCHAR(45) NULL,
    cree_le     DATETIME NOT NULL,
    PRIMARY KEY (id),
    KEY k_journal_admin_date (cree_le),
    KEY k_journal_admin_cible (cible_type, cible_id)
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

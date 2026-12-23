-- ============================================================
--  Outsee — migration v53
--  Une image par événement de l'espace Culture.
--
--  culture_evenements.image : l'affiche ou la photo ajoutée par l'équipe,
--  dans uploads/etablissements/ comme celle des soirées (v52). NULL (tous les
--  événements existants) : la carte garde l'aplat violet de la rubrique.
--
--  Rejouable sans effet, compatible MariaDB, MySQL 8 et TiDB.
-- ============================================================

SET default_storage_engine = InnoDB;

SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'culture_evenements'
             AND COLUMN_NAME = 'image');
SET @s := IF(@c = 0,
  'ALTER TABLE culture_evenements ADD COLUMN image VARCHAR(64) NULL DEFAULT NULL',
  'SELECT "colonne image deja presente"');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

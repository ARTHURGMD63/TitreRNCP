-- ============================================================
--  Outsee — migration v52
--  Une image par événement.
--
--  evenements.image : l'affiche ou la photo ajoutée par l'établissement,
--  dans uploads/etablissements/. NULL (tous les événements existants) : la
--  photo de couverture du lieu s'affiche, comme avant.
--
--  Rejouable sans effet, compatible MariaDB, MySQL 8 et TiDB.
-- ============================================================

SET default_storage_engine = InnoDB;

SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'evenements'
             AND COLUMN_NAME = 'image');
SET @s := IF(@c = 0,
  'ALTER TABLE evenements ADD COLUMN image VARCHAR(64) NULL DEFAULT NULL',
  'SELECT "colonne image deja presente"');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

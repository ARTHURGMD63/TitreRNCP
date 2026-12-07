-- ============================================================
--  Outsee — migration v48
--  Ambiance d'un lieu : thème d'un bar (rock, pub, cocktails...) ou cuisine
--  d'un restaurant (italien, burger...).
--
--  Retour du 4 décembre 2026 : Explorer ne filtrait que par musique, ce qui
--  ne dit rien d'un bar ou d'un resto. Le catalogue vit dans
--  includes/ambiances.php (une liste PHP, comme les styles de musique), la
--  colonne n'en garde que le code ; NULL tant que le lieu n'a rien choisi.
--
--  Rejouable sans effet, compatible MariaDB, MySQL 8 et TiDB.
-- ============================================================

SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'etablissements'
              AND COLUMN_NAME = 'ambiance');
SET @s := IF(@c = 0,
  'ALTER TABLE etablissements ADD COLUMN ambiance VARCHAR(20) NULL DEFAULT NULL',
  'SELECT "ambiance déjà présente"');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

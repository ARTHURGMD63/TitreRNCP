-- ============================================================
--  Outsee — migration v45
--  Association vérifiée par un administrateur (audit IDOR-2).
--
--  users.association_verifiee : 0 par défaut. Seul un compte étudiant
--  marqué par un administrateur (php outils/association.php) peut publier
--  un squad « créé par une association », visible de tous. Avant, le
--  drapeau venait de la requête : n'importe quel étudiant se déclarait
--  association et diffusait son squad à toute la plateforme.
--  Les squads existants gardent leur visibilité : rien ne change pour eux.
--
--  Rejouable sans effet, compatible MariaDB, MySQL 8 et TiDB.
-- ============================================================

SET default_storage_engine = InnoDB;

SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'
             AND COLUMN_NAME = 'association_verifiee');
SET @s := IF(@c = 0,
  'ALTER TABLE users ADD COLUMN association_verifiee TINYINT(1) NOT NULL DEFAULT 0',
  'SELECT "colonne association_verifiee deja presente"');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

-- ============================================================
--  Outsee — migration v49
--  La fiche publique d'un établissement : présentation, horaires et carte.
--
--  Essai du 8 décembre 2026 : depuis Réseau ou depuis un événement, un lieu
--  ne s'ouvrait pas. Sa fiche montre désormais ses photos, ses horaires, sa
--  présentation et, pour un restaurant ou un bar, sa carte.
--   - etablissements.description : quelques lignes écrites par le lieu ;
--   - etablissements.horaires    : « Du mardi au samedi, 18 h - 2 h » ;
--   - etablissement_photos.categorie : 'lieu' (photos du lieu, la première
--     sert de couverture) ou 'carte' (pages du menu, dans l'ordre).
--
--  Rejouable sans effet, compatible MariaDB, MySQL 8 et TiDB.
-- ============================================================

SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'etablissements'
              AND COLUMN_NAME = 'description');
SET @s := IF(@c = 0,
  'ALTER TABLE etablissements ADD COLUMN description VARCHAR(600) NULL DEFAULT NULL',
  'SELECT "description déjà présente"');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'etablissements'
              AND COLUMN_NAME = 'horaires');
SET @s := IF(@c = 0,
  'ALTER TABLE etablissements ADD COLUMN horaires VARCHAR(200) NULL DEFAULT NULL',
  'SELECT "horaires déjà présents"');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'etablissement_photos'
              AND COLUMN_NAME = 'categorie');
SET @s := IF(@c = 0,
  'ALTER TABLE etablissement_photos ADD COLUMN categorie VARCHAR(10) NOT NULL DEFAULT ''lieu''',
  'SELECT "categorie déjà présente"');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

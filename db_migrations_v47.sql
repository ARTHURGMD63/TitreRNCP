-- ============================================================
--  Outsee — migration v47
--  Index pour la purge des notifications push (cron/entretien.php).
--
--  La purge supprime les envois traités depuis plus de 30 jours
--  (statut + created_at). Aucun index ne couvrait created_at : chaque nuit,
--  la table entière était relue. (statut, created_at) borne la recherche.
--
--  Rejouable sans effet, compatible MariaDB, MySQL 8 et TiDB.
-- ============================================================

SET @i := (SELECT COUNT(*) FROM information_schema.STATISTICS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'push_envois'
              AND INDEX_NAME = 'k_push_purge');
SET @s := IF(@i = 0,
  'ALTER TABLE push_envois ADD INDEX k_push_purge (statut, created_at)',
  'SELECT "k_push_purge déjà présent"');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

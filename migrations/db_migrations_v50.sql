-- ============================================================
--  Outsee — migration v50
--  Invitations d'administrateurs depuis le back-office.
--
--  Jusqu'ici, un compte fondateur ne se créait qu'en ligne de commande
--  (outils/creer_admin.php puis outils/activer_2fa.php). Un administrateur
--  peut désormais en inviter un autre depuis /admin/administrateurs.php :
--   - l'invitation se confirme avec le code 2FA de celui qui invite ;
--   - l'invité reçoit un lien par e-mail (`token_hash`) ET un code de
--     confirmation remis de vive voix (`code_hash`) : un e-mail intercepté
--     ne suffit pas ;
--   - le compte n'est créé qu'une fois la double authentification de
--     l'invité validée. Cinq codes faux annulent l'invitation.
--
--  Seules les empreintes (SHA-256) du lien et du code sont gardées.
--  Rejouable sans effet, compatible MariaDB, MySQL 8 et TiDB.
-- ============================================================

CREATE TABLE IF NOT EXISTS invitations_admin (
    id          INT NOT NULL AUTO_INCREMENT,
    email       VARCHAR(191) NOT NULL,
    prenom      VARCHAR(100) NOT NULL,
    nom         VARCHAR(100) NOT NULL,
    token_hash  CHAR(64) NOT NULL,
    code_hash   CHAR(64) NOT NULL,
    essais      TINYINT UNSIGNED NOT NULL DEFAULT 0,
    invite_par  INT NULL,
    expire_le   DATETIME NOT NULL,
    acceptee_le DATETIME NULL,
    annulee_le  DATETIME NULL,
    cree_le     DATETIME NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY u_invitations_admin_token (token_hash),
    KEY k_invitations_admin_email (email)
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

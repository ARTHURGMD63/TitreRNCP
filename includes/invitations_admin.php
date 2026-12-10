<?php
/**
 * Invitations d'administrateurs (migration v50).
 *
 * Un fondateur en invite un autre depuis le back-office, sans passer par le
 * serveur. Ce que le passage par le terminal protégeait, on le garde :
 *
 *  - celui qui invite confirme avec SON code 2FA : une session volée ne
 *    suffit pas à fabriquer un administrateur ;
 *  - l'invité a besoin de deux choses venues par deux canaux : le lien reçu
 *    par e-mail et un code de confirmation que l'inviteur lui donne de vive
 *    voix. Une boîte mail compromise ne donne pas le back-office ;
 *  - le compte n'existe qu'une fois sa double authentification validée :
 *    jamais d'administrateur sans 2FA, même un instant ;
 *  - cinq codes de confirmation faux annulent l'invitation, et elle expire
 *    au bout de 48 heures.
 *
 * Seules les empreintes du lien et du code sont gardées en base. Les dates
 * sont calculées en PHP (pas de NOW()) : les mêmes requêtes tournent sur
 * MariaDB et sur la base SQLite des tests.
 */

require_once __DIR__ . '/totp.php';

const INVITATION_ADMIN_DUREE  = 172800; // 48 heures
const INVITATION_ADMIN_ESSAIS = 5;
// Sans 0/O, 1/I/L : le code se dicte au téléphone.
const INVITATION_ADMIN_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Le code de confirmation, « K7QM-4TZP » : lisible et facile à dicter. */
function invitationAdminGenererCode(): string
{
    $max  = strlen(INVITATION_ADMIN_ALPHABET) - 1;
    $code = '';
    for ($i = 0; $i < 8; $i++) {
        $code .= INVITATION_ADMIN_ALPHABET[random_int(0, $max)];
    }

    return substr($code, 0, 4) . '-' . substr($code, 4);
}

/** Empreinte du code : sans tiret, espaces ni casse, pour pardonner la saisie. */
function invitationAdminEmpreinteCode(string $code): string
{
    return hash('sha256', strtoupper((string) preg_replace('/[^0-9A-Za-z]/', '', $code)));
}

/**
 * Crée une invitation. Renvoie le lien (jeton en clair) et le code à donner :
 * ils ne sont plus jamais lisibles ensuite.
 *
 * @return array{id:int, token:string, code:string, expire_le:string}
 * @throws InvalidArgumentException message prêt à afficher
 */
function invitationAdminCreer(PDO $pdo, int $adminId, string $prenom, string $nom, string $email): array
{
    $prenom = trim($prenom);
    $nom    = trim($nom);
    $email  = strtolower(trim($email));

    if ($prenom === '' || $nom === '') {
        throw new InvalidArgumentException('Le prénom et le nom sont obligatoires.');
    }
    if (mb_strlen($prenom) > 100 || mb_strlen($nom) > 100) {
        throw new InvalidArgumentException('Le prénom et le nom font 100 caractères au plus.');
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 191) {
        throw new InvalidArgumentException('Adresse e-mail invalide.');
    }

    $stmt = $pdo->prepare('SELECT type FROM users WHERE LOWER(email) = ?');
    $stmt->execute([$email]);
    $type = $stmt->fetchColumn();
    if ($type !== false) {
        throw new InvalidArgumentException($type === 'admin'
            ? 'Cette personne est déjà administrateur.'
            : 'Un compte existe déjà avec cette adresse. Invitez une autre adresse, par exemple @outsee.fr.');
    }

    $maintenant = date('Y-m-d H:i:s');
    // Une seule invitation vivante par adresse : la nouvelle remplace l'ancienne.
    $pdo->prepare(
        'UPDATE invitations_admin SET annulee_le = ?
          WHERE email = ? AND acceptee_le IS NULL AND annulee_le IS NULL'
    )->execute([$maintenant, $email]);

    $token  = bin2hex(random_bytes(32));
    $code   = invitationAdminGenererCode();
    $expire = date('Y-m-d H:i:s', time() + INVITATION_ADMIN_DUREE);

    $pdo->prepare(
        'INSERT INTO invitations_admin (email, prenom, nom, token_hash, code_hash, essais, invite_par, expire_le, cree_le)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)'
    )->execute([
        $email, $prenom, $nom,
        hash('sha256', $token), invitationAdminEmpreinteCode($code),
        $adminId > 0 ? $adminId : null, $expire, $maintenant,
    ]);

    return ['id' => (int) $pdo->lastInsertId(), 'token' => $token, 'code' => $code, 'expire_le' => $expire];
}

/**
 * L'invitation encore utilisable derrière ce lien, ou null (inconnue,
 * acceptée, annulée, expirée ou bloquée par trop d'essais).
 *
 * @return array<string, mixed>|null
 */
function invitationAdminValide(PDO $pdo, string $token): ?array
{
    if (!preg_match('/^[0-9a-f]{64}$/', $token)) {
        return null;
    }
    $stmt = $pdo->prepare(
        'SELECT * FROM invitations_admin
          WHERE token_hash = ? AND acceptee_le IS NULL AND annulee_le IS NULL
            AND expire_le > ? AND essais < ?'
    );
    $stmt->execute([hash('sha256', $token), date('Y-m-d H:i:s'), INVITATION_ADMIN_ESSAIS]);
    $ligne = $stmt->fetch(PDO::FETCH_ASSOC);

    return $ligne ?: null;
}

/**
 * Vérifie le code de confirmation. Un code faux compte un essai ; au
 * cinquième, l'invitation ne s'ouvre plus.
 *
 * @param array<string, mixed> $invitation ligne renvoyée par invitationAdminValide()
 */
function invitationAdminVerifierCode(PDO $pdo, array $invitation, string $code): bool
{
    if (hash_equals((string) $invitation['code_hash'], invitationAdminEmpreinteCode($code))) {
        return true;
    }
    $pdo->prepare('UPDATE invitations_admin SET essais = essais + 1 WHERE id = ?')
        ->execute([(int) $invitation['id']]);

    return false;
}

/**
 * Crée le compte administrateur et sa double authentification, en une fois.
 *
 * L'invitation est consommée par un UPDATE conditionnel : deux envois
 * simultanés du même formulaire ne créent pas deux comptes.
 *
 * @param list<string> $empreintesSecours codes de secours déjà hachés
 * @return int|null l'identifiant du compte, null si l'invitation n'est plus valable
 */
function invitationAdminFinaliser(
    PDO $pdo,
    string $token,
    string $hashMotDePasse,
    string $secretTotp,
    int $pasTotp,
    array $empreintesSecours
): ?int {
    $invitation = invitationAdminValide($pdo, $token);
    if ($invitation === null) {
        return null;
    }

    $maintenant = date('Y-m-d H:i:s');
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'UPDATE invitations_admin SET acceptee_le = ?
              WHERE id = ? AND acceptee_le IS NULL AND annulee_le IS NULL AND expire_le > ?'
        );
        $stmt->execute([$maintenant, (int) $invitation['id'], $maintenant]);
        if ($stmt->rowCount() !== 1) {
            $pdo->rollBack();
            return null;
        }

        $existe = $pdo->prepare('SELECT 1 FROM users WHERE LOWER(email) = ?');
        $existe->execute([strtolower((string) $invitation['email'])]);
        if ($existe->fetchColumn()) {
            $pdo->rollBack();
            return null;
        }

        $pdo->prepare(
            "INSERT INTO users (nom, prenom, email, password, type, cgu_acceptees_le)
             VALUES (?, ?, ?, ?, 'admin', ?)"
        )->execute([
            (string) $invitation['nom'], (string) $invitation['prenom'],
            (string) $invitation['email'], $hashMotDePasse, $maintenant,
        ]);
        $userId = (int) $pdo->lastInsertId();

        $pdo->prepare(
            'INSERT INTO totp_comptes (user_id, secret, dernier_pas, codes_secours) VALUES (?, ?, ?, ?)'
        )->execute([$userId, $secretTotp, $pasTotp, json_encode(array_values($empreintesSecours))]);

        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }

    return $userId;
}

/** Annule une invitation en attente. */
function invitationAdminAnnuler(PDO $pdo, int $id): bool
{
    $stmt = $pdo->prepare(
        'UPDATE invitations_admin SET annulee_le = ? WHERE id = ? AND acceptee_le IS NULL AND annulee_le IS NULL'
    );
    $stmt->execute([date('Y-m-d H:i:s'), $id]);

    return $stmt->rowCount() === 1;
}

/**
 * Les invitations encore ouvertes, la plus récente d'abord.
 *
 * @return list<array<string, mixed>>
 */
function invitationsAdminEnAttente(PDO $pdo): array
{
    $stmt = $pdo->prepare(
        'SELECT i.id, i.email, i.prenom, i.nom, i.essais, i.expire_le, i.cree_le,
                u.prenom AS par_prenom, u.nom AS par_nom
           FROM invitations_admin i
           LEFT JOIN users u ON u.id = i.invite_par
          WHERE i.acceptee_le IS NULL AND i.annulee_le IS NULL AND i.expire_le > ? AND i.essais < ?
          ORDER BY i.cree_le DESC'
    );
    $stmt->execute([date('Y-m-d H:i:s'), INVITATION_ADMIN_ESSAIS]);

    return $stmt->fetchAll(PDO::FETCH_ASSOC);
}

/**
 * Les administrateurs, avec l'état de leur double authentification.
 *
 * @return list<array<string, mixed>>
 */
function administrateursListe(PDO $pdo): array
{
    return $pdo->query(
        "SELECT u.id, u.prenom, u.nom, u.email, u.created_at,
                CASE WHEN t.user_id IS NULL THEN 0 ELSE 1 END AS deux_facteurs
           FROM users u
           LEFT JOIN totp_comptes t ON t.user_id = u.id
          WHERE u.type = 'admin'
          ORDER BY u.id"
    )->fetchAll(PDO::FETCH_ASSOC);
}

/** L'e-mail d'invitation : le lien seul, jamais le code. */
function invitationAdminEnvoyerEmail(string $email, string $prenom, string $invitePar, string $lien): bool
{
    require_once __DIR__ . '/mail.php';
    require_once __DIR__ . '/mail_gabarit.php';

    $texte = "Bonjour $prenom,\n\n"
        . "$invitePar vous invite à rejoindre le back-office Outsee en tant qu'administrateur.\n\n"
        . "Ouvrez ce lien (valable 48 heures) :\n$lien\n\n"
        . "Il vous faudra aussi le code de confirmation que $invitePar vous a donné de vive voix, "
        . "et une application d'authentification (Google Authenticator, 1Password…) sur votre téléphone.\n\n"
        . "Si vous n'attendiez pas cette invitation, ignorez ce message.\n\n"
        . "L'équipe Outsee";

    $html = emailGabarit(
        "$invitePar vous invite sur le back-office Outsee.",
        'Rejoindre le back-office',
        emailParagraphe('Bonjour ' . emailEchapper($prenom) . ',')
        . emailParagraphe(emailEchapper($invitePar) . " vous invite à rejoindre le back-office Outsee en tant qu'administrateur.")
        . emailBouton('Accepter l\'invitation', $lien)
        . emailParagraphe('Il vous faudra aussi le <strong>code de confirmation</strong> que '
            . emailEchapper($invitePar) . ' vous a donné de vive voix, et une application d\'authentification '
            . '(Google Authenticator, 1Password…) sur votre téléphone. Le lien est valable 48 heures.'),
        'Vous recevez ce message parce qu\'un administrateur d\'Outsee vous a invité. Si vous ne l\'attendiez pas, ignorez-le.'
    );

    return envoyerEmail($email, 'Outsee — Invitation au back-office', $texte, $html);
}

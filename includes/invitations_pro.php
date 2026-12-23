<?php
/**
 * Comptes professionnels créés depuis le back-office.
 *
 * L'administrateur crée le compte, l'établissement et sa formule offerte ;
 * la personne reçoit un lien valable sept jours (auth/activation.php) où
 * elle choisit son mot de passe et accepte les conditions elle-même.
 * L'administrateur ne connaît donc jamais ce mot de passe.
 *
 * Tant que le lien n'a pas servi, la colonne `password` porte un marqueur
 * que password_verify() refuse toujours : le compte existe, personne n'y
 * entre. Le lien passe par password_resets, comme « mot de passe oublié ».
 */

require_once __DIR__ . '/comptes.php';
require_once __DIR__ . '/crm.php';
require_once __DIR__ . '/security.php';

/** Marqueur d'un compte pas encore activé : ce n'est pas un hachage. */
const MOT_DE_PASSE_INVITATION = '*invitation*';

/** Durée de validité du lien d'activation, en heures. */
const INVITATION_PRO_HEURES = 168;

/** La formule proposée d'office pour un type d'établissement (jamais « fondateur » : ses places sont comptées). */
function invitationProFormule(string $type): string
{
    return match ($type) {
        'bde'   => 'bde',
        'club'  => 'club',
        'boite' => 'premium',
        default => 'essentiel',
    };
}

/**
 * Crée le compte, l'établissement et sa fiche client, formule offerte.
 *
 * @param array{etablissement:string, type:string, adresse:string, prenom:string, nom:string, email:string, offert_jusqu_au:string} $d
 * @return array{user_id:int, etablissement_id:int, client_id:int, token:string}
 * @throws InvalidArgumentException saisie refusée, message affichable
 */
function invitationProCreer(PDO $pdo, int $adminId, array $d, ?int $clientId = null): array
{
    $email = mb_strtolower(trim($d['email']));
    if ($d['etablissement'] === '' || $d['prenom'] === '' || $d['nom'] === '' || $email === '') {
        throw new InvalidArgumentException('Remplissez le nom de l\'établissement, le prénom, le nom et l\'e-mail.');
    }
    if (!typeEtablissementValide($d['type'])) {
        throw new InvalidArgumentException('Choisissez le type d\'établissement.');
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 191) {
        throw new InvalidArgumentException('Cette adresse e-mail n\'est pas valide.');
    }
    if (mb_strlen($d['prenom']) > 100 || mb_strlen($d['nom']) > 100
        || mb_strlen($d['etablissement']) > 150 || mb_strlen($d['adresse']) > 255) {
        throw new InvalidArgumentException('Un des champs est trop long.');
    }
    $fin = DateTimeImmutable::createFromFormat('!Y-m-d', $d['offert_jusqu_au']);
    if (!$fin || $fin->format('Y-m-d') !== $d['offert_jusqu_au'] || $fin < new DateTimeImmutable('today')) {
        throw new InvalidArgumentException('La date de fin de l\'accès offert doit être à venir.');
    }

    $offre   = invitationProFormule($d['type']);
    $contact = trim($d['prenom'] . ' ' . $d['nom']);
    $bde     = verificationRequise($d['type']);

    $pdo->beginTransaction();
    try {
        $pdo->prepare("INSERT INTO users (nom, prenom, email, password, type) VALUES (?,?,?,?,'partenaire')")
            ->execute([$d['nom'], $d['prenom'], $email, MOT_DE_PASSE_INVITATION]);
        $userId = (int) $pdo->lastInsertId();

        // Un BDE créé par l'administrateur est validé du même geste.
        $pdo->prepare(
            'INSERT INTO etablissements (user_id, nom, type, adresse, ville, verification, verifie_par, verifie_le)
             VALUES (?,?,?,?,?,?,?,?)'
        )->execute([
            $userId, $d['etablissement'], $d['type'], $d['adresse'] !== '' ? $d['adresse'] : null, 'Clermont-Ferrand',
            $bde ? 'validee' : 'non_requise', $bde ? $adminId : null, $bde ? date('Y-m-d H:i:s') : null,
        ]);
        $etabId = (int) $pdo->lastInsertId();

        // mrr à 0 : un accès offert ne doit pas gonfler le revenu mensuel.
        if ($clientId !== null) {
            $stmt = $pdo->prepare(
                "UPDATE crm_clients SET etablissement_id = ?, statut = 'essai', offre = ?, mrr = 0, essai_jusqu_au = ?,
                        contact_nom = COALESCE(contact_nom, ?), contact_email = COALESCE(contact_email, ?),
                        signe_le = COALESCE(signe_le, CURDATE()), perdu_le = NULL
                  WHERE id = ? AND etablissement_id IS NULL"
            );
            $stmt->execute([$etabId, $offre, $d['offert_jusqu_au'], $contact, $email, $clientId]);
            if ($stmt->rowCount() !== 1) {
                throw new InvalidArgumentException('Cette fiche client a déjà un compte.');
            }
        } else {
            $pdo->prepare(
                "INSERT INTO crm_clients
                    (etablissement_id, nom, categorie, ville, adresse, contact_nom, contact_email,
                     statut, offre, mrr, essai_jusqu_au, signe_le, responsable_id)
                 VALUES (?,?,?,'Clermont-Ferrand',?,?,?,'essai',?,0,?,CURDATE(),?)"
            )->execute([
                $etabId, $d['etablissement'], $d['type'], $d['adresse'] !== '' ? $d['adresse'] : null,
                $contact, $email, $offre, $d['offert_jusqu_au'], $adminId,
            ]);
            $clientId = (int) $pdo->lastInsertId();
        }

        $token = (string) createPasswordResetToken($pdo, $email, INVITATION_PRO_HEURES);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        if ($e instanceof PDOException && ($e->errorInfo[1] ?? null) === 1062) {
            throw new InvalidArgumentException('Un compte Outsee existe déjà avec cette adresse e-mail.');
        }
        throw $e;
    }

    return ['user_id' => $userId, 'etablissement_id' => $etabId, 'client_id' => $clientId, 'token' => $token];
}

/**
 * Le compte derrière un lien d'activation, ou null s'il a expiré ou servi.
 *
 * @return array<string, mixed>|null
 */
function invitationProValide(PDO $pdo, string $token): ?array
{
    $email = $token !== '' ? validateResetToken($pdo, $token) : null;
    if ($email === null) {
        return null;
    }
    $stmt = $pdo->prepare(
        "SELECT u.id, u.prenom, u.nom, u.email, et.nom AS etablissement
           FROM users u JOIN etablissements et ON et.user_id = u.id
          WHERE u.email = ? AND u.type = 'partenaire' AND u.password = ?"
    );
    $stmt->execute([$email, MOT_DE_PASSE_INVITATION]);

    return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
}

/** Pose le mot de passe et l'accord aux conditions. False si le lien a servi entre-temps. */
function invitationProActiver(PDO $pdo, string $token, string $motDePasse, string $naissance): bool
{
    $compte = invitationProValide($pdo, $token);
    if ($compte === null || !consumeResetToken($pdo, $token, $motDePasse)) {
        return false;
    }
    $pdo->prepare('UPDATE users SET date_naissance = ?, cgu_acceptees_le = NOW() WHERE id = ?')
        ->execute([$naissance, (int) $compte['id']]);

    return true;
}

/**
 * Un nouveau lien pour un compte pas encore activé (l'ancien ne marche plus).
 *
 * @return array{prenom:string, etablissement:string, email:string, token:string}|null
 */
function invitationProRelancer(PDO $pdo, int $userId): ?array
{
    foreach (invitationsProEnAttente($pdo) as $i) {
        if ((int) $i['id'] === $userId) {
            $token = createPasswordResetToken($pdo, (string) $i['email'], INVITATION_PRO_HEURES);

            return $token === null ? null : [
                'prenom' => (string) $i['prenom'], 'etablissement' => (string) $i['etablissement'],
                'email' => (string) $i['email'], 'token' => $token,
            ];
        }
    }

    return null;
}

/** @return list<array<string, mixed>> les comptes créés ici et pas encore activés */
function invitationsProEnAttente(PDO $pdo): array
{
    $stmt = $pdo->prepare(
        "SELECT u.id, u.prenom, u.nom, u.email, u.created_at, et.nom AS etablissement
           FROM users u JOIN etablissements et ON et.user_id = u.id
          WHERE u.type = 'partenaire' AND u.password = ?
          ORDER BY u.id DESC"
    );
    $stmt->execute([MOT_DE_PASSE_INVITATION]);

    return array_values($stmt->fetchAll(PDO::FETCH_ASSOC));
}

function invitationProEnvoyerEmail(string $email, string $prenom, string $etablissement, string $lien): bool
{
    require_once __DIR__ . '/mail.php';
    require_once __DIR__ . '/mail_gabarit.php';

    $etablissement = nettoyerEntete($etablissement);
    $texte = "Bonjour $prenom,\n\n"
        . "Votre espace pro Outsee pour « $etablissement » est prêt.\n\n"
        . "1. Ouvrez ce lien (valable 7 jours) et choisissez votre mot de passe :\n$lien\n\n"
        . "2. Publiez votre événement.\n\n"
        . "3. Copiez son lien et envoyez-le : les gens s'inscrivent depuis leur navigateur, sans application.\n\n"
        . "Une question ? Écrivez-nous à contact@outsee.fr.\n\nL'équipe Outsee";

    $html = emailGabarit(
        'Choisissez votre mot de passe et publiez votre premier événement.',
        'Votre espace pro est prêt',
        emailParagraphe('Bonjour ' . emailEchapper($prenom) . ',')
        . emailParagraphe('L\'espace pro de <strong>' . emailEchapper($etablissement) . '</strong> est prêt.')
        . '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">'
        . emailEtape(1, 'Choisissez votre mot de passe', 'Avec le bouton ci-dessous. Le lien est valable 7 jours.')
        . emailEtape(2, 'Publiez votre événement', 'Date, lieu, nombre de places : quelques minutes suffisent.')
        . emailEtape(3, 'Partagez son lien', 'Les gens s\'inscrivent depuis leur navigateur, sans application.')
        . '</table>'
        . emailBouton('Activer mon espace pro', $lien),
        'Vous recevez ce message parce que l\'équipe Outsee a créé un espace pro à votre adresse. Si vous ne l\'attendiez pas, ignorez-le.'
    );

    return envoyerEmail($email, "Votre espace pro Outsee — $etablissement", $texte, $html);
}

<?php
/**
 * POST /api/v1/compte.php — changer son mot de passe ou son adresse e-mail.
 *
 *   { action: "mot_de_passe", mot_de_passe: "<actuel>", nouveau: "<nouveau>" }
 *       Change le mot de passe. Les autres appareils connectés sont
 *       déconnectés : quelqu'un qui aurait eu accès au compte perd le sien.
 *       L'appareil qui fait la demande reste connecté.
 *
 *   { action: "email", mot_de_passe: "<actuel>", email: "<nouvelle adresse>" }
 *       Premier temps : envoie un code à six chiffres à la NOUVELLE adresse.
 *       Rien ne change encore. En local, le code est rendu dans `code_dev`.
 *
 *   { action: "email_confirmer", mot_de_passe: "<actuel>", code: "<code reçu>" }
 *       Second temps : le code est juste, l'adresse du compte change et
 *       l'ancienne adresse reçoit un avis.
 *
 * Dans tous les cas le mot de passe actuel est exigé, avec la même limite de
 * tentatives que la connexion : un jeton volé ne doit pas permettre de
 * prendre le compte de quelqu'un.
 *
 * Réponses : { success: true } ; 403 mot_de_passe (actuel faux) ; 409
 * email_pris ; 422 (valeur refusée, code_invalide) ; 429 trop_de_tentatives
 * ou code_recent.
 */

require_once __DIR__ . '/_socle.php';
require_once __DIR__ . '/../../includes/security.php';
require_once __DIR__ . '/../../includes/mail.php';
require_once __DIR__ . '/../../includes/email_changement.php';
require_once __DIR__ . '/../../includes/telephone.php';

apiExigerMethode('POST');

$u   = apiUtilisateur($pdo);
$uid = (int) $u['id'];

if (!in_array((string) $u['type'], ['etudiant', 'partenaire'], true)) {
    apiErreur("Ce type de compte ne se modifie pas depuis l'application.", 403, 'type_non_modifiable');
}

$ip = ipClient();
// Compteur propre à cette action, par compte et par adresse : un réseau
// partagé (campus) ne bloque pas tout le monde.
if (limiteAtteinte($pdo, 'compte', $ip, 20, 900, (string) $uid, 5)) {
    apiErreur('Trop de tentatives. Réessaie dans quinze minutes.', 429, 'trop_de_tentatives');
}

$corps  = apiCorps();
$action = (string) ($corps['action'] ?? '');
$actuel = is_string($corps['mot_de_passe'] ?? null) ? $corps['mot_de_passe'] : '';

$stmt = $pdo->prepare('SELECT password FROM users WHERE id = ?');
$stmt->execute([$uid]);
$hash = (string) $stmt->fetchColumn();

if ($actuel === '' || $hash === '' || !password_verify($actuel, $hash)) {
    enregistrerTentative($pdo, 'compte', $ip, (string) $uid);
    apiErreur('Mot de passe actuel incorrect.', 403, 'mot_de_passe');
}

// Demandes de changement d'adresse ou de numéro : comptées à CHAQUE appel,
// mot de passe juste compris (audit AUTH-2). Elles envoient un e-mail ou un
// SMS, et servaient d'oracle « cette adresse a-t-elle un compte ? » dès
// qu'on connaissait son propre mot de passe. Dix par heure et par compte.
if ($action === 'email' || $action === 'telephone') {
    if (limiteAtteinte($pdo, 'compte_cible', $ip, 30, 3600, (string) $uid, 10)) {
        apiErreur('Trop de demandes. Réessaie dans une heure.', 429, 'trop_de_tentatives');
    }
    enregistrerTentative($pdo, 'compte_cible', $ip, (string) $uid);
}

if ($action === 'mot_de_passe') {
    $nouveau = is_string($corps['nouveau'] ?? null) ? $corps['nouveau'] : '';
    $min     = longueurMinimaleMotDePasse((string) $u['type']);

    if (strlen($nouveau) < $min) {
        apiErreur("Le nouveau mot de passe doit faire au moins $min caractères.", 422, 'mot_de_passe_court');
    }
    if (hash_equals($actuel, $nouveau)) {
        apiErreur("Le nouveau mot de passe doit être différent de l'actuel.", 422, 'mot_de_passe_identique');
    }

    $pdo->beginTransaction();
    try {
        $pdo->prepare('UPDATE users SET password = ? WHERE id = ?')
            ->execute([password_hash($nouveau, PASSWORD_DEFAULT), $uid]);
        // Les autres appareils sont déconnectés ; celui-ci garde sa session.
        $pdo->prepare('DELETE FROM api_tokens WHERE user_id = ? AND id <> ?')
            ->execute([$uid, (int) $u['token_id']]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        logErreur('Changement de mot de passe impossible', $e, ['utilisateur' => $uid]);
        apiErreur("Le mot de passe n'a pas pu être changé. Réessaie dans un instant.", 500, 'changement');
    }

    apiReponse(['success' => true]);
}

// Changer d'adresse : deux temps. « email » envoie un code à la NOUVELLE
// adresse ; « email_confirmer » le vérifie et change alors l'adresse du compte.
if ($action === 'email') {
    $nouvelle = mb_strtolower(trim(is_string($corps['email'] ?? null) ? $corps['email'] : ''));
    $ancienne = (string) $u['email'];

    if (!filter_var($nouvelle, FILTER_VALIDATE_EMAIL) || mb_strlen($nouvelle) > 190) {
        apiErreur("Cette adresse e-mail n'est pas valide.", 422, 'email_invalide');
    }
    if (mb_strtolower($ancienne) === $nouvelle) {
        apiErreur("C'est déjà l'adresse de ton compte.", 422, 'email_identique');
    }
    // Pas de « adresse déjà utilisée » à ce stade (audit AUTH-2) : avec son
    // propre mot de passe, n'importe quel compte testait ici, sans limite,
    // si une adresse avait un compte Outsee. Le code part à l'adresse
    // demandée ; si elle est prise, seul son titulaire le reçoit, et le
    // doublon est signalé à la confirmation (clé unique, 1062 → 409).

    $code = emailChangementDemander($pdo, $uid, $nouvelle);
    if ($code === null) {
        apiErreur("Un code vient d'être envoyé. Patiente une minute avant d'en demander un autre.", 429, 'code_recent');
    }

    $envoye = envoyerEmail(
        $nouvelle,
        'Outsee — Confirme ta nouvelle adresse',
        "Bonjour,\n\n"
        . "Voici le code pour confirmer que cette adresse est bien la tienne :\n\n"
        . "    $code\n\n"
        . 'Il est valable ' . EMAIL_CHANGEMENT_VALIDITE_MIN . " minutes. Saisis-le dans l'application Outsee.\n\n"
        . "Si tu n'as rien demandé, ignore cet e-mail : rien ne change.\n\n"
        . "L'équipe Outsee"
    );
    if (!$envoye) {
        $pdo->prepare('DELETE FROM changements_email WHERE user_id = ?')->execute([$uid]);
        apiErreur("Le code n'a pas pu être envoyé. Vérifie l'adresse et réessaie.", 502, 'envoi');
    }

    $reponse = ['success' => true, 'envoye' => true, 'email' => $nouvelle];
    // En local rien ne part (voir envoyerEmail) : le code est rendu pour pouvoir
    // tester le parcours, comme pour le mot de passe oublié.
    if (estEnLocal()) {
        $reponse['code_dev'] = $code;
    }
    apiReponse($reponse);
}

if ($action === 'email_confirmer') {
    $saisie   = is_scalar($corps['code'] ?? null) ? (string) $corps['code'] : '';
    $ancienne = (string) $u['email'];
    $nouvelle = emailChangementConfirmer($pdo, $uid, $saisie);

    if ($nouvelle === null) {
        apiErreur('Code incorrect ou expiré. Redemande un code.', 422, 'code_invalide');
    }

    try {
        $pdo->prepare('UPDATE users SET email = ? WHERE id = ?')->execute([$nouvelle, $uid]);
    } catch (PDOException $e) {
        // Code MySQL 1062 (clé dupliquée) : quelqu'un a pris l'adresse entre-temps.
        if (($e->errorInfo[1] ?? null) === 1062) {
            apiErreur('Cette adresse est déjà utilisée par un autre compte.', 409, 'email_pris');
        }
        logErreur("Changement d'e-mail impossible", $e, ['utilisateur' => $uid]);
        apiErreur("L'adresse n'a pas pu être changée. Réessaie dans un instant.", 500, 'changement');
    }

    // Les codes de réinitialisation en cours visaient l'ancienne adresse.
    foreach (['password_resets', 'password_reset_codes'] as $table) {
        $pdo->prepare("DELETE FROM $table WHERE email = ?")->execute([$ancienne]);
    }

    // Avis à l'ancienne adresse : si ce n'était pas toi, c'est là qu'on le voit.
    try {
        envoyerEmail(
            $ancienne,
            "Outsee — L'adresse de ton compte a changé",
            "Bonjour,\n\n"
            . "L'adresse e-mail de ton compte Outsee vient d'être remplacée par $nouvelle.\n\n"
            . "Si c'est bien toi, tu n'as rien à faire. Sinon, écris-nous tout de suite à contact@outsee.fr.\n\n"
            . "L'équipe Outsee"
        );
    } catch (Throwable $e) {
        logErreur("Avis de changement d'e-mail non envoyé", $e, ['utilisateur' => $uid]);
    }

    apiReponse(['success' => true, 'email' => $nouvelle]);
}

// Ajouter ou changer son numéro (v43) : deux temps, comme l'adresse.
// « telephone » envoie un code SMS au numéro ; « telephone_confirmer »
// { telephone, code } le vérifie et l'enregistre. Sans envoi de SMS
// configuré en production, « telephone » enregistre directement le numéro.
if ($action === 'telephone' || $action === 'telephone_confirmer') {
    if ((string) $u['type'] !== 'etudiant') {
        apiErreur('Le numéro de téléphone ne concerne que les comptes étudiants.', 403, 'type_non_modifiable');
    }
    $telephone = telephoneNormaliser(is_scalar($corps['telephone'] ?? null) ? (string) $corps['telephone'] : '');
    if ($telephone === null) {
        apiErreur('Saisis un numéro de mobile français (06 ou 07).', 422, 'telephone');
    }
    // Avec un code SMS, le doublon n'est dit qu'après le code, donc au seul
    // titulaire du numéro (audit AUTH-2). Sans SMS configuré, il est dit
    // tout de suite, mais chaque demande est comptée (plus haut).
    if ($action === 'telephone' && !telephoneVerificationRequise() && telephonePris($pdo, $telephone, $uid)) {
        apiErreur('Ce numéro est déjà utilisé par un autre compte.', 409, 'telephone_pris');
    }

    $enregistrer = static function (bool $verifie) use ($pdo, $uid, $telephone): void {
        try {
            $pdo->prepare('UPDATE users SET telephone = ?, telephone_verifie_le = ' . ($verifie ? 'NOW()' : 'NULL') . ' WHERE id = ?')
                ->execute([$telephone, $uid]);
        } catch (PDOException $e) {
            if (($e->errorInfo[1] ?? null) === 1062) {
                apiErreur('Ce numéro est déjà utilisé par un autre compte.', 409, 'telephone_pris');
            }
            logErreur('Enregistrement du numéro impossible', $e, ['utilisateur' => $uid]);
            apiErreur("Le numéro n'a pas pu être enregistré. Réessaie dans un instant.", 500, 'changement');
        }
    };

    if ($action === 'telephone') {
        if (!telephoneVerificationRequise()) {
            $enregistrer(false);
            apiReponse(['success' => true, 'verification' => false, 'telephone' => $telephone]);
        }
        if (limiteAtteinte($pdo, 'sms', $ip, 5, 3600, $telephone, 3)) {
            apiErreur('Trop de codes demandés. Réessaie dans une heure.', 429, 'trop_de_tentatives');
        }
        $envoi = telephoneEnvoyerCode($pdo, $telephone);
        if ($envoi['statut'] === 'plafond') {
            apiErreur("L'envoi de SMS est momentanément suspendu. Réessaie plus tard.", 503, 'sms_suspendu');
        }
        if ($envoi['statut'] === 'recent') {
            apiErreur("Un code vient d'être envoyé. Patiente une minute avant d'en demander un autre.", 429, 'code_recent');
        }
        enregistrerTentative($pdo, 'sms', $ip, $telephone);
        if ($envoi['statut'] === 'echec') {
            apiErreur("Le SMS n'a pas pu être envoyé. Vérifie le numéro et réessaie.", 502, 'envoi');
        }
        apiReponse(['success' => true, 'verification' => true, 'telephone' => $telephone]
            + (isset($envoi['code_dev']) ? ['code_dev' => $envoi['code_dev']] : []));
    }

    $saisie = is_scalar($corps['code'] ?? null) ? (string) $corps['code'] : '';
    if (!telephoneCodeVerifier($pdo, $telephone, $saisie)) {
        enregistrerTentative($pdo, 'compte', $ip, (string) $uid);
        apiErreur('Code SMS incorrect ou expiré. Vérifie-le, ou redemande un code.', 422, 'code_invalide');
    }
    if (telephonePris($pdo, $telephone, $uid)) {
        apiErreur('Ce numéro est déjà utilisé par un autre compte.', 409, 'telephone_pris');
    }
    $enregistrer(true);
    telephoneCodeConsommer($pdo, $telephone);
    apiReponse(['success' => true, 'telephone' => $telephone]);
}

apiErreur('Action inconnue.', 422, 'action_inconnue');

<?php
/**
 * POST /api/v1/inscription.php — créer un compte depuis l'application.
 *
 * Mêmes règles, dans le même ordre et avec les mêmes messages, que
 * auth/register.php : champs obligatoires, mot de passe de six caractères,
 * majorité calculée depuis la date de naissance, conditions acceptées. Le
 * compte créé reçoit aussitôt un jeton, comme après une connexion — le site
 * ouvre la session dans la foulée, l'application fait de même.
 *
 * Corps JSON : type, prenom, nom, email, password, date_naissance (AAAA-MM-JJ),
 * ecole, promo (étudiant, réservées aux 18-25 ans), telephone et
 * code_telephone (étudiant : le code SMS reçu par telephone_code.php, exigé
 * dès que l'envoi de SMS est configuré) ; etablissement_nom,
 * etablissement_type (partenaire) ; compte_prive (étudiant, booléen,
 * privé si absent) ; cgu (booléen) ; appareil (facultatif).
 */

require_once __DIR__ . '/../../includes/comptes.php';
require_once __DIR__ . '/_socle.php';
require_once __DIR__ . '/../../includes/auth_check.php';
require_once __DIR__ . '/../../includes/agregats.php';
require_once __DIR__ . '/../../includes/profil_etudiant.php';
require_once __DIR__ . '/../../includes/telephone.php';

apiExigerMethode('POST');

// Même garde que login.php, un seuil plus large : cet endpoint répond
// différemment selon qu'un e-mail existe déjà (409) ou non (201), ce qui en
// ferait sinon un outil d'énumération des comptes à débit illimité.
// Chaque création compte (et plus seulement les adresses déjà prises) : sans
// cela, un script créait des comptes jetables à volonté.
$ip = ipClient();
if (inscriptionLimiteAtteinte($pdo, $ip)) {
    apiErreur('Trop de tentatives. Réessaie dans quinze minutes.', 429, 'trop_de_tentatives');
}

$corps = apiCorps();
$texte = static fn (string $cle): string => trim(is_scalar($corps[$cle] ?? null) ? (string) $corps[$cle] : '');

$type       = in_array($corps['type'] ?? '', ['etudiant', 'partenaire'], true) ? (string) $corps['type'] : 'etudiant';
$prenom     = $texte('prenom');
$nom        = $texte('nom');
$email      = $texte('email');
$pass       = is_string($corps['password'] ?? null) ? $corps['password'] : '';
$ecole      = $texte('ecole');
$promo      = $texte('promo');
// Outsee n'est ouvert qu'à Clermont-Ferrand : l'app ne demande plus la ville,
// elle est enregistrée d'office (une ancienne version de l'app l'envoie encore).
$etudiantVille = 'Clermont-Ferrand';
$etablNom   = $texte('etablissement_nom');
$etablType  = typeEtablissementValide(is_string($corps['etablissement_type'] ?? null) ? $corps['etablissement_type'] : null)
    ? (string) $corps['etablissement_type'] : 'bar';
$etablVille = 'Clermont-Ferrand';
$naissance  = $texte('date_naissance');
$cgu        = !empty($corps['cgu']);
$interets   = $type === 'etudiant' ? filtrerInterets($corps['interets'] ?? []) : [];
// Le numéro n'est demandé qu'aux étudiants (v43) ; vérifié par SMS avant la
// création du compte, voir includes/telephone.php.
$telephone  = $type === 'etudiant' ? telephoneNormaliser($texte('telephone')) : null;
$codeTel    = $texte('code_telephone');
$telVerifie = false;
// Public ou privé, choisi à l'inscription par l'étudiant. Absent (ancienne
// version de l'app) ou compte partenaire : privé, comme le défaut de la base.
$comptePrive = $type === 'etudiant' && array_key_exists('compte_prive', $corps)
    ? (filter_var($corps['compte_prive'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) ?? true)
    : true;

$age = ageEnAnnees($naissance);

// École et promo ne concernent que les 18-25 ans : voir auth/register.php.
if ($type === 'etudiant' && ($age === null || $age > 25)) {
    $ecole = '';
    $promo = '';
}

$longueurMin = longueurMinimaleMotDePasse($type);

if (!$prenom || !$nom || !$email || !$pass) {
    apiErreur('Merci de remplir tous les champs obligatoires.', 422, 'champs_manquants');
} elseif ($type === 'partenaire' && $etablNom === '') {
    // Un compte partenaire sans établissement passait (ETU-15) : il ne pouvait
    // ni choisir de formule ni publier, et restait inutilisable.
    apiErreur('Merci d’indiquer le nom de ton établissement.', 422, 'etablissement_nom');
} elseif (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 255) {
    apiErreur("Cette adresse e-mail n'est pas valide.", 422, 'email');
} elseif (mb_strlen($prenom) > 100 || mb_strlen($nom) > 100 || ecoleNormalisee($ecole) === null || mb_strlen($promo) > PROMO_LONGUEUR_MAX
    || mb_strlen($etablNom) > 150 || mb_strlen((string) $etudiantVille) > 100 || mb_strlen($etablVille) > 100) {
    apiErreur('Un des champs est trop long.', 422, 'champ_trop_long');
} elseif (!promoAcceptee($promo)) {
    // Même liste que le profil (ETU-16) : une promo libre fragmentait le
    // classement « Mon école ».
    apiErreur('Choisis ta promo dans la liste.', 422, 'promo');
} elseif (strlen($pass) < $longueurMin) {
    apiErreur("Le mot de passe doit faire au moins $longueurMin caractères.", 422, 'mot_de_passe_court');
} elseif ($age === null) {
    apiErreur('Merci d’indiquer une date de naissance valide.', 422, 'naissance');
} elseif ($age < 18) {
    apiErreur('Outsee est réservée aux personnes majeures : l’inscription n’est pas possible avant 18 ans.', 422, 'mineur');
} elseif ($age > 120) {
    apiErreur('Cette date de naissance ne semble pas correcte.', 422, 'naissance');
} elseif ($type === 'etudiant' && $telephone === null) {
    apiErreur('Saisis un numéro de mobile français (06 ou 07).', 422, 'telephone');
} elseif (!$cgu) {
    apiErreur('Merci d’accepter les conditions générales pour continuer.', 422, 'cgu');
}

if ($telephone !== null) {
    // Le code d'abord, le doublon ensuite (audit AUTH-1) : « numéro déjà
    // utilisé » n'est plus dit qu'au titulaire du numéro, qui a reçu le SMS.
    // Chaque échec compte dans le limiteur d'inscription : sans cela, ce
    // point servait d'oracle illimité « ce numéro a-t-il un compte ? ».
    if (telephoneVerificationRequise()) {
        if (!telephoneCodeVerifier($pdo, $telephone, $codeTel)) {
            enregistrerTentative($pdo, 'inscription', $ip);
            apiErreur('Code SMS incorrect ou expiré. Vérifie-le, ou redemande un code.', 422, 'code_telephone');
        }
        $telVerifie = true;
    }
    if (telephonePris($pdo, $telephone)) {
        enregistrerTentative($pdo, 'inscription', $ip);
        apiErreur('Ce numéro est déjà utilisé par un autre compte.', 409, 'telephone_pris');
    }
}

$ecole = (string) ecoleNormalisee($ecole);

// Tout ou rien : un compte partenaire sans son établissement serait inutilisable.
$pdo->beginTransaction();
$enTransaction = true;
try {
    $stmt = $pdo->prepare(
        "INSERT INTO users (nom, prenom, email, telephone, telephone_verifie_le, password, ecole, promo, ville,
                            date_naissance, cgu_acceptees_le, type, interests, compte_prive)
         VALUES (?,?,?,?," . ($telVerifie ? 'NOW()' : 'NULL') . ",?,?,?,?,?,NOW(),?,?,?)"
    );
    $stmt->execute([$nom, $prenom, $email, $telephone, password_hash($pass, PASSWORD_DEFAULT),
                    $ecole ?: null, $promo ?: null, $type === 'etudiant' ? $etudiantVille : null,
                    $naissance, $type, interetsVersTexte($interets), $comptePrive ? 1 : 0]);
    $userId = (int) $pdo->lastInsertId();

    if ($type === 'partenaire') {
        $pdo->prepare('INSERT INTO etablissements (user_id, nom, type, ville, verification) VALUES (?,?,?,?,?)')
            ->execute([$userId, $etablNom, $etablType, $etablVille, verificationInitiale($etablType)]);
    }
    $pdo->commit();
    $enTransaction = false;

    if ($telVerifie && $telephone !== null) {
        telephoneCodeConsommer($pdo, $telephone);
    }

    // Après la validation, et non dedans : user_interets est une table dérivée
    // de la colonne `interests` (reconstruite par la migration v15 au besoin),
    // et synchroniserInterets() tient sa propre transaction. Appelée dans
    // celle-ci, elle en ouvrait une seconde — et sur Render (PHP 8.3, TiDB),
    // l'échec annulait le compte : chaque inscription répondait 500.
    synchroniserInterets($pdo, $userId, $interets);
    oublierEcolesRepresentees();
    enregistrerTentative($pdo, 'inscription', $ip);
    if ($type === 'partenaire') {
        emailBienvenueEtablissement($email, $prenom, $etablNom, $etablType);
    }
} catch (PDOException $e) {
    // Notre propre indicateur plutôt que $pdo->inTransaction(), qui interroge
    // l'état rapporté par le serveur : derrière la passerelle TiDB, il ne
    // suffit pas à savoir si la transaction de PDO est encore ouverte.
    if ($enTransaction) {
        try {
            $pdo->rollBack();
        } catch (PDOException) {
            // Déjà annulée côté serveur.
        }
    }
    // Code MySQL 1062 (clé dupliquée), et non le texte du message : sur un
    // serveur dont la langue des erreurs n'est pas l'anglais (le nôtre en
    // développement dit « Duplicata... », pas « Duplicate... »), chercher
    // "Duplicate" ne matchait jamais — chaque email déjà pris tombait dans
    // l'erreur générique 500 au lieu du message dédié.
    if (($e->errorInfo[1] ?? null) === 1062) {
        enregistrerTentative($pdo, 'inscription', $ip);
        // Le numéro pris entre la vérification et l'écriture : rare, mais
        // la clé unique a le dernier mot.
        if (str_contains($e->getMessage(), 'uniq_users_telephone')) {
            apiErreur('Ce numéro est déjà utilisé par un autre compte.', 409, 'telephone_pris');
        }
        apiErreur('Cet email est déjà utilisé.', 409, 'email_pris');
    }
    logErreur('Création de compte impossible', $e, ['type' => $type]);
    apiErreur('Erreur lors de la création du compte.', 500, 'creation');
}

$stmt = $pdo->prepare('SELECT id, nom, prenom, email, telephone, ecole, promo, ville, photo, interests, type, compte_prive FROM users WHERE id = ?');
$stmt->execute([$userId]);
$u = $stmt->fetch();

$jeton = apiCreerJeton($pdo, $userId, isset($corps['appareil']) ? (string) $corps['appareil'] : null);

apiReponse([
    'success'     => true,
    'token'       => $jeton['token'],
    'expire_le'   => $jeton['expire_le'],
    'utilisateur' => apiProfil($u),
], 201);

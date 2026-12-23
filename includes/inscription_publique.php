<?php
/**
 * S'inscrire à un événement depuis son lien, sans l'application
 * (view_event.php, billet.php).
 *
 * L'inscription crée un vrai compte étudiant, avec les règles de
 * api/v1/inscription.php : le jour où la personne installe l'application,
 * elle s'y connecte avec les mêmes identifiants et y retrouve son pass.
 * Aucune session web n'est ouverte : le billet se rouvre par son lien.
 */

require_once __DIR__ . '/inscription_evenement.php';
require_once __DIR__ . '/telephone.php';
require_once __DIR__ . '/security.php';
require_once __DIR__ . '/config.php';

/**
 * L'événement tel que la page publique peut le montrer, ou null.
 *
 * @return array<string, mixed>|null
 */
function evenementPublic(PDO $pdo, int $id): ?array
{
    $stmt = $pdo->prepare(
        "SELECT e.*, et.nom AS etablissement, et.adresse AS etab_adresse, et.ville AS etab_ville, et.user_id AS etab_user_id,
                (SELECT COUNT(*) FROM inscriptions i WHERE i.evenement_id = e.id AND i.statut <> 'annule') AS inscrits,
                COALESCE(e.image, (SELECT p.fichier FROM etablissement_photos p
                  WHERE p.etablissement_id = et.id AND p.categorie = 'lieu'
                  ORDER BY p.position ASC, p.id ASC LIMIT 1)) AS photo
           FROM evenements e JOIN etablissements et ON et.id = e.etablissement_id
          WHERE e.id = ? AND " . sqlEtablissementVisible('et')
    );
    $stmt->execute([$id]);

    return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
}

/**
 * Pourquoi on ne peut pas s'inscrire, ou null si c'est ouvert.
 *
 * @param array<string, mixed> $e
 */
function evenementPublicFerme(array $e): ?string
{
    return match (true) {
        $e['annule_le'] !== null => 'Cet événement est annulé.',
        evenementTermine((string) $e['date_heure'], $e['date_fin'] !== null ? (string) $e['date_fin'] : null) => 'Cet événement est terminé.',
        !evenementInscriptionsOuvertes((string) $e['date_heure'], $e['inscriptions_jusqu_au'] ?? null) => 'Les inscriptions sont closes.',
        estComplet((int) $e['inscrits'], (int) $e['quota']) => 'Cet événement est complet.',
        default => null,
    };
}

/**
 * Le lieu écrit sur la page et le billet : celui de l'événement, sinon l'établissement.
 *
 * @param array<string, mixed> $e
 */
function evenementPublicLieu(array $e): string
{
    $lieu = trim((string) ($e['lieu'] ?? ''));

    return $lieu !== '' ? $lieu : implode(', ', array_filter([
        (string) $e['etablissement'], trim((string) ($e['etab_adresse'] ?? '')), trim((string) ($e['etab_ville'] ?? '')),
    ]));
}

/** @param array<string, mixed> $e */
function evenementPublicTarif(array $e): string
{
    $prix      = (float) ($e['prix_normal'] ?? 0);
    $reduction = (int) ($e['reduction'] ?? 0);
    if (!empty($e['is_gratuit'])) {
        return 'Entrée gratuite';
    }
    if ($prix > 0) {
        return $reduction > 0
            ? eurosSite(round($prix * (100 - $reduction) / 100, 2)) . ' au lieu de ' . eurosSite($prix) . ', à régler sur place'
            : eurosSite($prix) . ', à régler sur place';
    }

    return $reduction > 0 ? "-$reduction % sur place" : 'Entrée gratuite';
}

/**
 * Contrôle le formulaire d'un nouvel inscrit.
 *
 * @param array<string, mixed> $post
 * @param array<string, mixed> $evenement
 * @return array{erreur:string, donnees:array{prenom:string, nom:string, email:string, naissance:string, telephone:string, mdp:string}|null}
 */
function inscriptionPubliqueValider(array $post, array $evenement): array
{
    $t         = static fn (string $cle): string => trim(champTexte($post[$cle] ?? ''));
    $pass      = is_string($post['password'] ?? null) ? $post['password'] : '';
    $telephone = telephoneNormaliser($t('telephone'));
    $age       = ageEnAnnees($t('date_naissance'));
    $min       = longueurMinimaleMotDePasse('etudiant');
    $ageMin    = (int) ($evenement['age_minimum'] ?? AGE_MINIMUM_DEFAUT);

    $erreur = match (true) {
        $t('prenom') === '' || $t('nom') === '' || $t('email') === '' || $pass === '' => 'Merci de remplir tous les champs.',
        mb_strlen($t('prenom')) > 100 || mb_strlen($t('nom')) > 100 => 'Un des champs est trop long.',
        !filter_var($t('email'), FILTER_VALIDATE_EMAIL) || strlen($t('email')) > 191 => "Cette adresse e-mail n'est pas valide.",
        $telephone === null => 'Saisis un numéro de mobile français (06 ou 07).',
        $age === null || $age > 120 => 'Merci d’indiquer une date de naissance valide.',
        $age < 18 => 'Outsee est réservé aux personnes majeures.',
        !ageMinimumAtteint($t('date_naissance'), (string) $evenement['date_heure'], $ageMin) => ageMinimumMessage($ageMin),
        strlen($pass) < $min => "Le mot de passe doit faire au moins $min caractères.",
        empty($post['cgu']) => 'Merci d’accepter les conditions pour continuer.',
        default => '',
    };
    if ($erreur !== '') {
        return ['erreur' => $erreur, 'donnees' => null];
    }

    return ['erreur' => '', 'donnees' => [
        'prenom' => $t('prenom'), 'nom' => $t('nom'), 'email' => $t('email'), 'naissance' => $t('date_naissance'),
        // Haché dès maintenant : il attend peut-être le code SMS en session.
        'telephone' => (string) $telephone, 'mdp' => password_hash($pass, PASSWORD_DEFAULT),
    ]];
}

/**
 * Crée le compte étudiant.
 *
 * @param array{prenom:string, nom:string, email:string, naissance:string, telephone:string, mdp:string} $d
 * @return array{id:int, erreur:string}
 */
function inscriptionPubliqueCreerCompte(PDO $pdo, array $d, bool $telephoneVerifie): array
{
    if (telephonePris($pdo, $d['telephone'])) {
        return ['id' => 0, 'erreur' => 'Ce numéro a déjà un compte Outsee. Choisis « J’ai déjà un compte ».'];
    }
    try {
        $pdo->prepare(
            "INSERT INTO users (nom, prenom, email, telephone, telephone_verifie_le, password, ville,
                                date_naissance, cgu_acceptees_le, type, compte_prive)
             VALUES (?,?,?,?," . ($telephoneVerifie ? 'NOW()' : 'NULL') . ",?,'Clermont-Ferrand',?,NOW(),'etudiant',1)"
        )->execute([$d['nom'], $d['prenom'], $d['email'], $d['telephone'], $d['mdp'], $d['naissance']]);

        return ['id' => (int) $pdo->lastInsertId(), 'erreur' => ''];
    } catch (PDOException $e) {
        if (($e->errorInfo[1] ?? null) === 1062) {
            return ['id' => 0, 'erreur' => 'Un compte Outsee existe déjà avec cet e-mail ou ce numéro. Choisis « J’ai déjà un compte ».'];
        }
        logErreur('Inscription publique : compte impossible', $e);

        return ['id' => 0, 'erreur' => 'L’inscription n’a pas pu être enregistrée. Réessaie dans un instant.'];
    }
}

/**
 * Le compte étudiant derrière ces identifiants, ou null.
 * Même durée de réponse que l'adresse existe ou non (voir auth/login.php).
 */
function inscriptionPubliqueConnexion(PDO $pdo, string $email, string $motDePasse): ?int
{
    $stmt = $pdo->prepare('SELECT id, password, type FROM users WHERE email = ?');
    $stmt->execute([$email]);
    $u       = $stmt->fetch(PDO::FETCH_ASSOC);
    $hachage = $u ? (string) $u['password'] : hachageTemoin();
    $valide  = password_verify($motDePasse, $hachage) && !hachageInterdit($hachage);

    return $u && $valide && $u['type'] === 'etudiant' ? (int) $u['id'] : null;
}

/** Le lien d'un billet. Le code du pass (256 bits) en est la clé. */
function billetLien(string $code): string
{
    return '/billet.php?code=' . $code;
}

/**
 * Le billet derrière un code, ou null.
 *
 * @return array<string, mixed>|null
 */
function billetPublic(PDO $pdo, string $code): ?array
{
    if (strlen($code) !== 64 || !ctype_xdigit($code)) {
        return null;
    }
    $stmt = $pdo->prepare(
        'SELECT i.id AS inscription_id, i.statut, i.qr_code, i.evenement_id, u.prenom, u.nom, u.email
           FROM inscriptions i JOIN users u ON u.id = i.user_id WHERE i.qr_code = ?'
    );
    $stmt->execute([strtolower($code)]);

    return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
}

/**
 * Envoie le lien du billet. Un échec ne défait pas l'inscription.
 *
 * @param array<string, mixed> $e
 */
function billetEnvoyerEmail(PDO $pdo, string $code, array $e): bool
{
    require_once __DIR__ . '/mail.php';
    require_once __DIR__ . '/mail_gabarit.php';

    $b = billetPublic($pdo, $code);
    if ($b === null) {
        return false;
    }
    $lien  = urlPublique(billetLien($code));
    $titre = nettoyerEntete((string) $e['titre']);
    $quand = dateFr($e['date_heure'], 'D j M') . ' à ' . date('H\hi', (int) strtotime((string) $e['date_heure']));
    $lieu  = evenementPublicLieu($e);

    return envoyerEmail(
        (string) $b['email'],
        "Ton billet — $titre",
        "Salut {$b['prenom']},\n\nTu es inscrit à « $titre ».\n\n  Quand : $quand\n  Où    : $lieu\n\n"
        . "Ton billet, à présenter à l'entrée avec une pièce d'identité :\n$lien\n\n"
        . "Ce lien est personnel : ne le transmets pas.\n\nL'équipe Outsee",
        emailGabarit(
            "Ton billet pour $titre, $quand.",
            'Tu es inscrit',
            emailParagraphe('Salut ' . emailEchapper((string) $b['prenom']) . ',')
            . emailEncart('<strong>' . emailEchapper($titre) . '</strong><br>' . emailEchapper($quand) . '<br>' . emailEchapper($lieu))
            . emailBouton('Voir mon billet', $lien)
            . emailParagraphe('Présente-le à l\'entrée avec une pièce d\'identité. Ce lien est personnel : ne le transmets pas.'),
            'Tu reçois ce message parce que tu t\'es inscrit à cet événement sur Outsee.'
        )
    );
}

<?php
/**
 * Où range-t-on un compte ? — les familles d'établissements.
 *
 * Trois mondes ne se mélangent pas :
 *   - la sortie : bars, restaurants, boîtes, afterworks, et les BDE qui
 *     organisent des soirées. Leurs événements vont dans le fil Explorer ;
 *   - le sport : clubs et établissements sportifs. Leurs événements vont dans
 *     l'onglet Sport, avec leurs terrains et créneaux ;
 *   - la culture : l'espace Culture est alimenté par la ville, depuis
 *     l'administration. Il n'y a pas de compte partenaire « culture », et
 *     aucun partenaire ne peut y publier.
 *
 * Ce fichier est la seule source de ces règles : le type du compte, les
 * formules qu'il peut prendre et les types d'événements qu'il peut publier
 * en découlent, et chaque point d'entrée les relit ici plutôt que de se fier
 * à ce que l'écran propose.
 */

require_once __DIR__ . '/crm.php';

/**
 * Les types d'établissements, avec leur famille.
 *
 * @return array<string, array{libelle:string, famille:string}>
 */
function typesEtablissement(): array
{
    return [
        'bar'       => ['libelle' => 'Bar',                 'famille' => 'sortie'],
        'resto'     => ['libelle' => 'Restaurant',          'famille' => 'sortie'],
        'boite'     => ['libelle' => 'Boîte de nuit',       'famille' => 'sortie'],
        'afterwork' => ['libelle' => 'Afterwork',           'famille' => 'sortie'],
        'bde'       => ['libelle' => 'BDE / association',   'famille' => 'sortie'],
        'club'      => ['libelle' => 'Club sportif',        'famille' => 'sport'],
    ];
}

function typeEtablissementValide(?string $type): bool
{
    return $type !== null && array_key_exists($type, typesEtablissement());
}

/** 'sortie' ou 'sport' ; une valeur inconnue est traitée comme la sortie. */
function familleEtablissement(?string $type): string
{
    return typesEtablissement()[(string) $type]['famille'] ?? 'sortie';
}

/**
 * Les formules qu'un type de compte peut prendre.
 *
 *   - un club n'a que la formule Club, et la formule Club n'existe que pour lui ;
 *   - un BDE n'a que la formule BDE, réservée aux BDE et associations ;
 *   - l'Essentiel s'adresse aux bars, restaurants et afterworks ;
 *   - le Premium aux discothèques et groupes, et reste ouvert à un bar qui
 *     veut plus d'événements ;
 *   - le Fondateur, l'offre de lancement, aux établissements de sortie.
 *
 * @return list<string>
 */
function formulesPourType(?string $type): array
{
    return match ($type) {
        'club'      => ['club'],
        'bde'       => ['bde'],
        'boite'     => ['fondateur', 'premium'],
        'bar', 'resto', 'afterwork' => ['fondateur', 'essentiel', 'premium'],
        default     => ['fondateur', 'essentiel', 'premium'],
    };
}

function formuleCompatible(?string $type, string $offre): bool
{
    return in_array($offre, formulesPourType($type), true);
}

/**
 * Le type d'événement qu'un compte publie réellement.
 *
 * Un club publie du sport, un bar un événement de bar : le type n'est pas un
 * choix du formulaire pour eux, il découle du compte. Un BDE, qui n'a pas de
 * lieu à lui, choisit parmi les types de soirée.
 */
function typeEvenementPour(string $typeEtablissement, string $demande): ?string
{
    if ($typeEtablissement === 'club') {
        return 'sport';
    }
    if ($typeEtablissement === 'bde') {
        return in_array($demande, ['bar', 'boite', 'resto', 'afterwork'], true) ? $demande : null;
    }
    return in_array($typeEtablissement, ['bar', 'boite', 'resto', 'afterwork'], true) ? $typeEtablissement : null;
}

/**
 * Le type du compte est-il encore modifiable ?
 *
 * Il se règle à l'inscription et se corrige tant que rien n'a été engagé :
 * dès qu'une formule est choisie ou qu'un achat est inscrit au registre, le
 * type est figé. Sans cela, un bar changerait son type en « club » ou en
 * « BDE » pour prendre une formule moins chère, puis le remettrait.
 */
function typeEtablissementModifiable(PDO $pdo, int $etablissementId): bool
{
    if (abonnementChoisi(abonnementEtablissement($pdo, $etablissementId))) {
        return false;
    }
    $stmt = $pdo->prepare('SELECT COUNT(*) FROM achats_partenaires WHERE etablissement_id = ?');
    $stmt->execute([$etablissementId]);

    return (int) $stmt->fetchColumn() === 0;
}

/**
 * Ce type de compte doit-il être validé par un administrateur ?
 *
 * Seul le BDE : rien ne prouve à l'inscription qu'un « BDE » en est un, et sa
 * formule coûte moins cher que celles des bars.
 */
function verificationRequise(?string $type): bool
{
    return $type === 'bde';
}

/**
 * Le compte est-il en règle côté validation ? Tout type qui n'en demande pas
 * l'est d'office ; un BDE ne l'est qu'une fois validé.
 *
 * @param array<string, mixed> $etab
 */
function compteValide(array $etab): bool
{
    return !verificationRequise((string) ($etab['type'] ?? ''))
        || ($etab['verification'] ?? '') === 'validee';
}

/** L'état de validation à poser pour un type de compte qui vient d'être choisi. */
function verificationInitiale(?string $type): string
{
    return verificationRequise($type) ? 'en_attente' : 'non_requise';
}

/**
 * L'état de validation après une modification du profil de l'établissement.
 *
 * Un changement de type repart de verificationInitiale(). À type égal, un
 * BDE validé qui change de nom repasse en attente (PAY-18) : la validation
 * portait sur une association précise, et garder la coche en changeant de
 * nom permettait de se faire passer pour une autre. La casse et les espaces
 * ne comptent pas. Un refus reste un refus : renommer ne doit pas suffire à
 * le lever.
 */
function verificationApresModification(string $ancienType, string $nouveauType, string $ancienNom, string $nouveauNom, string $etat): string
{
    if ($nouveauType !== $ancienType) {
        return verificationInitiale($nouveauType);
    }
    $normaliser = static fn (string $n): string => mb_strtolower(trim((string) preg_replace('/\s+/u', ' ', $n)));
    if ($etat === 'validee' && verificationRequise($nouveauType) && $normaliser($ancienNom) !== $normaliser($nouveauNom)) {
        return 'en_attente';
    }

    return $etat;
}

/**
 * Condition SQL : les événements de cet établissement peuvent être montrés
 * aux étudiants et recevoir des inscriptions (PAY-09).
 *
 * Un BDE dont l'administrateur a refusé la validation ne peut plus publier,
 * mais ses événements déjà en ligne restaient dans le fil, sur la carte et
 * ouverts aux inscriptions : rien ne prouve qu'il soit une association, et
 * des étudiants continuaient de s'y inscrire. Un compte « en attente » reste
 * visible : il n'a rien pu publier avant d'être validé (etatAbonnement()).
 */
function sqlEtablissementVisible(string $alias = 'et'): string
{
    return "$alias.verification <> 'refusee'";
}

/**
 * Même règle, sur une ligne déjà lue.
 *
 * @param array<string, mixed> $etab
 */
function etablissementVisible(array $etab): bool
{
    return ($etab['verification'] ?? '') !== 'refusee';
}

/**
 * Le compte a-t-il une formule valable pour son type ?
 *
 * @param array<string, mixed> $etab
 * @return ''|'validation_requise'|'validation_refusee'|'abonnement_requis'|'formule_incompatible' le code d'erreur, ou '' si tout va bien
 */
function etatAbonnement(PDO $pdo, array $etab): string
{
    // Un BDE non validé n'a droit à rien : ni formule, ni publication.
    if (!compteValide($etab)) {
        return ($etab['verification'] ?? '') === 'refusee' ? 'validation_refusee' : 'validation_requise';
    }
    $client = abonnementEtablissement($pdo, (int) $etab['id']);
    if (!abonnementChoisi($client)) {
        return 'abonnement_requis';
    }
    if (!formuleCompatible((string) ($etab['type'] ?? ''), (string) $client['offre'])) {
        return 'formule_incompatible';
    }

    return '';
}

/**
 * Refuse la requête d'API tant que le compte n'a pas de formule valable pour
 * son type. À appeler en tête de chaque point d'entrée partenaire.
 *
 * @param array<string, mixed> $etab
 */
function exigerAbonnementValide(PDO $pdo, array $etab): void
{
    $etat = etatAbonnement($pdo, $etab);
    if ($etat === 'abonnement_requis') {
        apiErreur('Choisis une formule d’abonnement pour continuer.', 403, 'abonnement_requis');
    }
    if ($etat === 'validation_requise') {
        apiErreur('Ton compte BDE est en attente de validation par l’équipe Outsee. Tu pourras choisir ta formule dès qu’il sera validé.', 403, 'validation_requise');
    }
    if ($etat === 'validation_refusee') {
        apiErreur('Ton compte BDE n’a pas été validé. Écris-nous si c’est une erreur.', 403, 'validation_refusee');
    }
    if ($etat === 'formule_incompatible') {
        apiErreur('Ta formule ne correspond pas à ton type de compte. Choisis-en une qui convient.', 403, 'abonnement_requis');
    }
}

/**
 * E-mail de bienvenue d'un établissement qui vient de s'inscrire.
 *
 * Un compte créé depuis l'application n'a rien à y faire tant qu'il n'a pas
 * de formule, et la formule se règle sur le site (règles des stores) : sans
 * ce message, rien ne lui dit où aller. L'envoi ne doit jamais empêcher
 * l'inscription : l'échec est ignoré, le compte existe déjà.
 */
function emailBienvenueEtablissement(string $email, string $prenom, string $nomEtablissement, ?string $type): bool
{
    require_once __DIR__ . '/mail.php';

    try {
        [$sujet, $texte, $html] = contenuBienvenueEtablissement($prenom, $nomEtablissement, $type);

        return envoyerEmail($email, $sujet, $texte, $html);
    } catch (Throwable $e) {
        logErreur('E-mail de bienvenue établissement non envoyé', $e);

        return false;
    }
}

/**
 * Le sujet, la version texte et la version HTML de l'e-mail de bienvenue,
 * sans rien envoyer (vérifiable dans les tests).
 *
 * @return array{0:string, 1:string, 2:string}
 */
function contenuBienvenueEtablissement(string $prenom, string $nomEtablissement, ?string $type): array
{
    require_once __DIR__ . '/mail.php';
    require_once __DIR__ . '/mail_gabarit.php';
    require_once __DIR__ . '/config.php';

    $prenom   = nettoyerEntete($prenom);
    $nom      = nettoyerEntete($nomEtablissement);
    $bde      = verificationRequise($type);
    $connexion = urlPublique('/auth/login.php');

    $sujet = "Bienvenue sur Outsee, $nom";

    // ── Version texte : celle des messageries qui bloquent le HTML. ──
    $texte = "Bonjour $prenom,

"
        . "Bienvenue sur Outsee ! Le compte de « $nom » est créé.

"
        . ($bde
            ? "Avant tout, notre équipe valide votre compte BDE. Vous recevrez un e-mail dès que c'est fait. Ensuite :

"
            : "Plus que deux étapes avant de publier votre premier événement :

")
        . "1. Choisissez votre formule
"
        . "   Connectez-vous à votre espace pro avec cette adresse e-mail, rubrique « Ma formule » :
"
        . "   $connexion
"
        . "   Le paiement se fait sur le site, de façon sécurisée.

"
        . "2. Publiez depuis l'application
"
        . "   Revenez dans l'application Outsee : votre tableau de bord et la création d'événements sont ouverts.

"
        . "Une question ? Écrivez-nous à contact@outsee.fr.

"
        . "À très vite,
L'équipe Outsee";

    // ── Version HTML. ──
    $corps = emailParagraphe('Bonjour ' . emailEchapper($prenom) . ',')
        . emailParagraphe('Le compte de <strong>' . emailEchapper($nom) . '</strong> est créé. '
            . ($bde
                ? 'Avant tout, notre équipe valide votre compte BDE.'
                : 'Plus que deux étapes avant de publier votre premier événement et de le faire découvrir aux étudiants.'))
        . ($bde ? emailEncart('<strong>Validation en cours.</strong> Vous recevrez un e-mail dès que votre compte BDE est validé. Vous pourrez alors suivre les étapes ci-dessous.') : '')
        . '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:6px 0 4px;">'
        . emailEtape(1, 'Choisissez votre formule', 'Connectez-vous à votre espace pro avec cette adresse e-mail, rubrique « Ma formule ». Le paiement se fait sur le site, de façon sécurisée.')
        . emailEtape(2, 'Publiez depuis l’application', 'Revenez dans l’application Outsee : votre tableau de bord et la création d’événements sont ouverts.')
        . '</table>'
        . emailBouton('Ouvrir mon espace pro', $connexion)
        . emailParagraphe('À très vite,<br><strong>L’équipe Outsee</strong>');

    $html = emailGabarit(
        $bde ? 'Votre compte est créé : notre équipe le valide, voici la suite.' : 'Votre compte est créé : plus que deux étapes pour publier votre premier événement.',
        'Bienvenue sur Outsee',
        $corps,
        'Vous recevez cet e-mail parce qu’un compte établissement vient d’être créé sur Outsee avec cette adresse.'
    );

    return [$sujet, $texte, $html];
}

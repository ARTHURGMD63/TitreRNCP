<?php
/**
 * Règles communes aux points d'API de photos d'événement.
 *
 * « En cours » vient désormais de evenements_temps.php : evenements.date_fin
 * (migration v24) donne la vraie fin quand l'établissement l'a saisie, sinon
 * on retombe sur l'ancienne fenêtre fixe après le début.
 */

require_once __DIR__ . '/evenements_temps.php';

/** La soirée $dateHeure/$dateFin est-elle encore "en cours" pour les photos ? */
function evenementPhotosEnCours(string $dateHeure, ?string $dateFin = null): bool
{
    return evenementEnCours($dateHeure, $dateFin);
}

/**
 * $uid a-t-il été validé à l'entrée de $evenementId (scan du partenaire) ?
 * Même requête que api/v1/avis.php : seul le check-in prouve une présence
 * réelle, une simple inscription ne suffit pas.
 */
function evenementPhotosEstCheckin(PDO $pdo, int $uid, int $evenementId): bool
{
    $stmt = $pdo->prepare(
        "SELECT 1 FROM inscriptions WHERE user_id = ? AND evenement_id = ? AND statut = 'checkin'"
    );
    $stmt->execute([$uid, $evenementId]);

    return (bool) $stmt->fetchColumn();
}

/** Photos d'une soirée servies par page (l'application charge la suite en défilant). */
const PHOTOS_SOIREE_PAR_PAGE = 24;

/**
 * Une page des photos de la soirée $evenementId que $uid a le droit de voir,
 * les plus récentes d'abord.
 *
 * Mêmes règles que isBlockedBetween() et peutVoirPhotosDe() (social.php),
 * mais posées dans la requête : avant, chaque photo coûtait deux à trois
 * requêtes de plus, et une grosse soirée chargeait tout d'un coup. Ses
 * propres photos restent toujours visibles ; un blocage, dans un sens ou
 * dans l'autre, cache l'auteur ; un compte privé ne montre ses photos qu'à
 * ceux qu'il a acceptés.
 *
 * @return array{lignes: list<array<string, mixed>>, reste: bool}
 */
function evenementPhotosVisibles(PDO $pdo, int $uid, int $evenementId, int $page, int $parPage = PHOTOS_SOIREE_PAR_PAGE): array
{
    $page    = max(1, $page);
    $parPage = max(1, $parPage);
    $decalage = ($page - 1) * $parPage;
    // Une ligne de plus que la page : elle dit seulement s'il en reste.
    $limite = $parPage + 1;

    $stmt = $pdo->prepare(
        "SELECT p.id, p.fichier, p.legende, p.created_at, p.user_id, u.prenom, u.photo
           FROM evenement_photos p
           JOIN users u ON u.id = p.user_id
          WHERE p.evenement_id = ? AND p.masquee = 0
            AND (p.user_id = ? OR NOT EXISTS (
                   SELECT 1 FROM user_blocks b
                    WHERE (b.blocker_id = ? AND b.blocked_id = p.user_id)
                       OR (b.blocker_id = p.user_id AND b.blocked_id = ?)))
            AND (p.user_id = ? OR u.compte_prive = 0 OR EXISTS (
                   SELECT 1 FROM follows_users f
                    WHERE f.follower_id = ? AND f.followed_id = p.user_id AND f.statut = 'accepted'))
          ORDER BY p.created_at DESC, p.id DESC
          LIMIT $limite OFFSET $decalage"
    );
    $stmt->execute([$evenementId, $uid, $uid, $uid, $uid, $uid]);
    /** @var list<array<string, mixed>> $lignes */
    $lignes = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $reste = count($lignes) > $parPage;

    return ['lignes' => array_slice($lignes, 0, $parPage), 'reste' => $reste];
}

/** Signalements de participants qu'il faut au minimum pour masquer une photo. */
const PHOTO_SIGNALEMENTS_MIN = 3;

/** Au-delà, le seuil ne monte plus : un modérateur regarde de toute façon. */
const PHOTO_SIGNALEMENTS_MAX = 10;

/**
 * Combien de signalements de participants masquent automatiquement une
 * photo, selon le nombre de personnes validées à l'entrée de la soirée.
 *
 * Un seuil fixe de trois laissait trois comptes quelconques masquer
 * n'importe quelle photo (ETU-08). Seuls comptent désormais les signaleurs
 * validés à l'entrée de CETTE soirée, et il en faut 5 % des présents, entre
 * PHOTO_SIGNALEMENTS_MIN et PHOTO_SIGNALEMENTS_MAX. Les autres signalements
 * restent enregistrés pour les modérateurs.
 */
function photoSeuilMasquage(int $presents): int
{
    return max(PHOTO_SIGNALEMENTS_MIN, min(PHOTO_SIGNALEMENTS_MAX, (int) ceil(max(0, $presents) * 0.05)));
}

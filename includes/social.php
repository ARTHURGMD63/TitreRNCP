<?php
/**
 * Graphe social — abonnements sur demande et modération.
 *
 * Règle unique du modèle : voir l'activité de quelqu'un (ses prochaines
 * sorties, ses squads) suppose un abonnement ACCEPTÉ par cette personne.
 * Une demande en attente ne donne aucun accès.
 *
 * Toute page qui affiche l'activité d'un autre étudiant doit passer par
 * canSeeActivity() — ne pas refaire la requête à la main.
 */

/** Aucun lien. */
const FOLLOW_NONE = 'none';
/** Demande envoyée, pas encore tranchée. */
const FOLLOW_PENDING = 'pending';
/** Demande acceptée : l'accès est ouvert. */
const FOLLOW_ACCEPTED = 'accepted';

/**
 * État de la demande de $me vers $other, du point de vue de $me.
 */
function followState(PDO $pdo, int $me, int $other): string
{
    if ($me === $other) {
        return FOLLOW_ACCEPTED;
    }
    $stmt = $pdo->prepare(
        "SELECT statut FROM follows_users WHERE follower_id = ? AND followed_id = ?"
    );
    $stmt->execute([$me, $other]);
    $statut = $stmt->fetchColumn();

    return $statut === false ? FOLLOW_NONE : (string) $statut;
}

/**
 * $me a-t-il le droit de voir l'activité de $other ?
 * Son propre profil est toujours visible ; sinon il faut un abonnement accepté.
 */
function canSeeActivity(PDO $pdo, int $me, int $other): bool
{
    return followState($pdo, $me, $other) === FOLLOW_ACCEPTED;
}

/** Le compte de $id est-il réglé en privé (comportement par défaut) ? */
function estComptePrive(PDO $pdo, int $id): bool
{
    $stmt = $pdo->prepare('SELECT compte_prive FROM users WHERE id = ?');
    $stmt->execute([$id]);

    return (bool) $stmt->fetchColumn();
}

/**
 * $me peut-il voir les photos postées par $auteur ?
 *
 * Point unique de la règle : ses propres photos sont toujours visibles ; un
 * compte public les montre à tout le monde ; un compte privé les réserve à
 * ceux qu'il a acceptés — même règle que canSeeActivity(), volontairement,
 * pour que « compte privé » veuille dire la même chose partout dans l'app.
 */
function peutVoirPhotosDe(PDO $pdo, int $me, int $auteur): bool
{
    return $me === $auteur || !estComptePrive($pdo, $auteur) || canSeeActivity($pdo, $me, $auteur);
}

/**
 * Un blocage existe-t-il dans un sens ou dans l'autre ?
 * Le blocage est symétrique dans ses effets : ni l'un ni l'autre ne se voit.
 */
function isBlockedBetween(PDO $pdo, int $a, int $b): bool
{
    $stmt = $pdo->prepare(
        "SELECT 1 FROM user_blocks
          WHERE (blocker_id = ? AND blocked_id = ?)
             OR (blocker_id = ? AND blocked_id = ?)
          LIMIT 1"
    );
    $stmt->execute([$a, $b, $b, $a]);

    return (bool) $stmt->fetchColumn();
}

/**
 * Un blocage existe-t-il, dans un sens ou dans l'autre, entre $moi et l'un
 * des $membres d'un groupe (partie, squad) ?
 *
 * Le blocage est un outil contre le harcèlement : il doit tenir aussi pour
 * une rencontre en groupe, pas seulement envers l'organisateur (audit IDOR-3).
 *
 * @param int[] $membres
 */
function blocageAvecUnMembre(PDO $pdo, int $moi, array $membres): bool
{
    $membres = array_values(array_filter(array_map('intval', $membres), static fn (int $m): bool => $m > 0 && $m !== $moi));
    if (!$membres) {
        return false;
    }
    $trous = implode(',', array_fill(0, count($membres), '?'));
    $stmt  = $pdo->prepare(
        "SELECT 1 FROM user_blocks
          WHERE (blocker_id = ? AND blocked_id IN ($trous))
             OR (blocked_id = ? AND blocker_id IN ($trous))
          LIMIT 1"
    );
    $stmt->execute(array_merge([$moi], $membres, [$moi], $membres));

    return (bool) $stmt->fetchColumn();
}

/**
 * Identifiants à masquer à $me : ceux qu'il a bloqués et ceux qui l'ont bloqué.
 * À injecter dans les listes de personnes et dans le fil d'actualité.
 *
 * @return int[]
 */
function blockedIds(PDO $pdo, int $me): array
{
    $stmt = $pdo->prepare(
        "SELECT blocked_id AS id FROM user_blocks WHERE blocker_id = ?
         UNION
         SELECT blocker_id AS id FROM user_blocks WHERE blocked_id = ?"
    );
    $stmt->execute([$me, $me]);

    return array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN));
}

/**
 * Fragment « AND id NOT IN (...) » prêt à concaténer, avec ses paramètres.
 * Renvoie une chaîne vide si rien n'est bloqué, pour ne pas alourdir la requête.
 *
 * @return array{0:string,1:int[]}
 */
function blockedFilterSql(PDO $pdo, int $me, string $column = 'id'): array
{
    $ids = blockedIds($pdo, $me);
    if (!$ids) {
        return ['', []];
    }
    $holders = implode(',', array_fill(0, count($ids), '?'));

    return [" AND {$column} NOT IN ({$holders})", $ids];
}

/**
 * Nombre de demandes d'abonnement en attente adressées à $me.
 * Sert la pastille de notification du profil.
 */
function pendingFollowCount(PDO $pdo, int $me): int
{
    $stmt = $pdo->prepare(
        "SELECT COUNT(*) FROM follows_users WHERE followed_id = ? AND statut = 'pending'"
    );
    $stmt->execute([$me]);

    return (int) $stmt->fetchColumn();
}

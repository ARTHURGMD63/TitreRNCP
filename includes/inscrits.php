<?php
/**
 * Les inscrits d'un événement tels qu'un étudiant a le droit de les voir.
 *
 * Retour du 4 décembre 2026 : sous la barre des inscrits, chaque événement
 * montre les photos des personnes inscrites, et un appui ouvre la liste.
 *
 * Un compte est privé par défaut (users.compte_prive) : s'inscrire à une
 * soirée ne doit pas l'exposer à tout le monde. Une personne apparaît donc
 * seulement si
 *  - son compte est public, ou
 *  - on la suit (abonnement accepté), ou
 *  - c'est soi-même ;
 * et jamais quand l'un a bloqué l'autre. Les autres comptent dans le total,
 * sans nom ni photo (« et 12 autres »).
 *
 * Soi-même n'y figure jamais (retour du 2026-12-09) : on sait qu'on y va, sa
 * propre photo en tête de « qui y va » ne dit rien. Le total, lui, compte
 * toujours tout le monde ; l'application retire sa propre place du « et N
 * autres ».
 *
 * Deux sources : les soirées et les événements de club (`inscriptions`,
 * pass non annulés) et l'espace Culture (`culture_inscriptions`).
 */

/** Combien de visages sous la barre des inscrits. */
const INSCRITS_APERCU = 5;

/** Plafond de la liste complète : au-delà, le total suffit. */
const INSCRITS_LISTE_MAX = 300;

/**
 * La table d'inscription et la condition « inscription valable ».
 *
 * @return array{0:string,1:string}
 */
function inscritsSource(string $source): array
{
    return $source === 'culture'
        ? ['culture_inscriptions', '1 = 1']
        : ['inscriptions', "i.statut <> 'annule'"];
}

/**
 * La condition SQL « u est visible par :moi ». Utilise trois fois le
 * paramètre positionnel de l'utilisateur courant, dans cet ordre.
 */
function inscritsSqlVisible(): string
{
    return "(u.compte_prive = 0
             OR u.id = ?
             OR EXISTS (SELECT 1 FROM follows_users fu
                         WHERE fu.follower_id = ? AND fu.followed_id = u.id AND fu.statut = 'accepted'))
            AND NOT EXISTS (SELECT 1 FROM user_blocks b
                             WHERE (b.blocker_id = ? AND b.blocked_id = u.id)
                                OR (b.blocker_id = u.id AND b.blocked_id = ?))";
}

/**
 * Pour chaque événement : les premiers visages visibles (amis d'abord, puis
 * par ordre d'inscription) et le nombre de personnes visibles.
 *
 * @param list<int> $ids
 * @return array<int, array{personnes: list<array{id:int, prenom:string, photo:?string}>, visibles:int}>
 */
function inscritsApercu(PDO $pdo, int $uid, array $ids, string $source = 'soiree', int $max = INSCRITS_APERCU): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    if (!$ids) {
        return [];
    }
    [$table, $valable] = inscritsSource($source);
    $trous = implode(',', array_fill(0, count($ids), '?'));

    $stmt = $pdo->prepare(
        "SELECT i.evenement_id, u.id, u.prenom, u.photo,
                EXISTS (SELECT 1 FROM follows_users f2
                         WHERE f2.follower_id = ? AND f2.followed_id = u.id AND f2.statut = 'accepted') AS ami
           FROM $table i
           JOIN users u ON u.id = i.user_id AND u.type = 'etudiant'
          WHERE i.evenement_id IN ($trous) AND $valable
            AND u.id <> ?
            AND " . inscritsSqlVisible() . "
          ORDER BY i.evenement_id, ami DESC, i.created_at ASC, i.id ASC"
    );
    $stmt->execute(array_merge([$uid], $ids, [$uid, $uid, $uid, $uid, $uid]));

    $par = [];
    foreach ($stmt->fetchAll() as $l) {
        $eid = (int) $l['evenement_id'];
        $par[$eid] ??= ['personnes' => [], 'visibles' => 0];
        $par[$eid]['visibles']++;
        if (count($par[$eid]['personnes']) < $max) {
            $photo = $l['photo'] ?? null;
            $par[$eid]['personnes'][] = [
                'id'     => (int) $l['id'],
                'prenom' => (string) $l['prenom'],
                'photo'  => $photo !== null && $photo !== '' ? (string) $photo : null,
            ];
        }
    }

    return $par;
}

/**
 * La liste complète d'un événement, plafonnée à INSCRITS_LISTE_MAX, sans
 * soi-même ; `moi` dit si l'on est inscrit (et donc compté dans le total).
 *
 * @return array{total:int, moi:bool, personnes: list<array<string,mixed>>}
 */
function inscritsListe(PDO $pdo, int $uid, int $evenementId, string $source = 'soiree'): array
{
    [$table, $valable] = inscritsSource($source);

    $stmt = $pdo->prepare("SELECT COUNT(*) FROM $table i WHERE i.evenement_id = ? AND $valable");
    $stmt->execute([$evenementId]);
    $total = (int) $stmt->fetchColumn();

    $stmt = $pdo->prepare("SELECT 1 FROM $table i WHERE i.evenement_id = ? AND i.user_id = ? AND $valable LIMIT 1");
    $stmt->execute([$evenementId, $uid]);
    $moi = (bool) $stmt->fetchColumn();

    $stmt = $pdo->prepare(
        "SELECT u.id, u.prenom, u.nom, u.photo, u.ecole, u.promo,
                EXISTS (SELECT 1 FROM follows_users f2
                         WHERE f2.follower_id = ? AND f2.followed_id = u.id AND f2.statut = 'accepted') AS ami
           FROM $table i
           JOIN users u ON u.id = i.user_id AND u.type = 'etudiant'
          WHERE i.evenement_id = ? AND $valable
            AND u.id <> ?
            AND " . inscritsSqlVisible() . "
          ORDER BY ami DESC, i.created_at ASC, i.id ASC
          LIMIT " . INSCRITS_LISTE_MAX
    );
    $stmt->execute([$uid, $evenementId, $uid, $uid, $uid, $uid, $uid]);

    return ['total' => $total, 'moi' => $moi, 'personnes' => $stmt->fetchAll()];
}

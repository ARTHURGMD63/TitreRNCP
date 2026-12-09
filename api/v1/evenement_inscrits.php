<?php
/**
 * GET /api/v1/evenement_inscrits.php?id=12[&source=culture]
 *
 * Qui est inscrit : la liste ouverte en touchant les visages sous la barre
 * des inscrits (retour du 4 décembre 2026). Une soirée ou un événement de
 * club par défaut, un événement de l'espace Culture avec `source=culture`.
 *
 * Seules les personnes visibles sont nommées (includes/inscrits.php : compte
 * public ou abonnement accepté, jamais un compte bloqué, jamais soi-même) ;
 * les autres sont comptées dans `masques`. `moi` dit si l'on est inscrit :
 * on compte dans `total`, ni dans la liste ni dans `masques`.
 */

require_once __DIR__ . '/_socle.php';
require_once __DIR__ . '/../../includes/inscrits.php';

apiExigerMethode('GET');

$u      = apiEtudiant($pdo);
$uid    = (int) $u['id'];
$id     = (int) ($_GET['id'] ?? 0);
$source = ($_GET['source'] ?? '') === 'culture' ? 'culture' : 'soiree';

if ($id <= 0) {
    apiErreur('Identifiant manquant', 422, 'id_manquant');
}

$table = $source === 'culture' ? 'culture_evenements' : 'evenements';
$stmt  = $pdo->prepare("SELECT 1 FROM $table WHERE id = ?");
$stmt->execute([$id]);
if (!$stmt->fetchColumn()) {
    apiErreur('Cet événement n’existe plus', 404, 'introuvable');
}

$liste = inscritsListe($pdo, $uid, $id, $source);

apiReponse([
    'success'   => true,
    'total'     => $liste['total'],
    'moi'       => $liste['moi'],
    'masques'   => max(0, $liste['total'] - count($liste['personnes']) - ($liste['moi'] ? 1 : 0)),
    'personnes' => array_map(
        static fn (array $p): array => [
            'id'        => (int) $p['id'],
            'prenom'    => (string) $p['prenom'],
            'nom'       => (string) $p['nom'],
            'photo_url' => apiPhotoUrl($p['photo'] ?? null),
            'ecole'     => $p['ecole'] !== null ? (string) $p['ecole'] : null,
            'promo'     => $p['promo'] !== null ? (string) $p['promo'] : null,
            'moi'       => (int) $p['id'] === $uid,
            'suivi'     => (bool) $p['ami'],
        ],
        $liste['personnes']
    ),
]);

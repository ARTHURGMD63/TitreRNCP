<?php
/**
 * GET /api/v1/etablissement.php?id=12 — la fiche publique d'un établissement.
 *
 * Essai du 8 décembre 2026 : un lieu ne s'ouvrait ni depuis Réseau ni
 * depuis un événement. Sa fiche rassemble ce qu'un étudiant veut savoir
 * avant d'y aller, selon le genre de lieu :
 *   - pour tous : photos, type et ambiance, présentation, horaires, adresse
 *     et position, note des avis, abonnés, et les événements à venir ;
 *   - pour un restaurant ou un bar : sa carte (les pages du menu, v49) ;
 *   - pour un club sportif : ses disciplines.
 *
 * Un établissement dont la validation BDE a été refusée n'a pas de fiche,
 * comme il n'apparaît ni dans le fil ni dans l'annuaire.
 */

require_once __DIR__ . '/_socle.php';
require_once __DIR__ . '/../../includes/comptes.php';
require_once __DIR__ . '/../../includes/uploads.php';
require_once __DIR__ . '/../../includes/ambiances.php';
require_once __DIR__ . '/../../includes/agregats.php';
require_once __DIR__ . '/../../includes/evenements_suppression.php';

apiExigerMethode('GET');

$moi = apiEtudiant($pdo);
$uid = (int) $moi['id'];
$id  = (int) ($_GET['id'] ?? 0);

if ($id <= 0) {
    apiErreur('Identifiant manquant', 422, 'id_manquant');
}

$stmt = $pdo->prepare(
    'SELECT et.*,
            EXISTS (SELECT 1 FROM follows_etablissements fe
                     WHERE fe.etablissement_id = et.id AND fe.user_id = ?) AS suivi,
            (SELECT COUNT(*) FROM follows_etablissements fa WHERE fa.etablissement_id = et.id) AS abonnes
       FROM etablissements et
      WHERE et.id = ? AND ' . sqlEtablissementVisible('et')
);
$stmt->execute([$uid, $id]);
$et = $stmt->fetch();
if (!$et) {
    apiErreur('Cet établissement n’existe plus.', 404, 'introuvable');
}

$type = (string) $et['type'];

// Photos du lieu (la première sert de couverture), puis pages de la carte.
$stmt = $pdo->prepare(
    'SELECT id, fichier, legende, categorie FROM etablissement_photos
      WHERE etablissement_id = ? ORDER BY position ASC, id ASC'
);
$stmt->execute([$id]);
$photos = [];
$carte  = [];
foreach ($stmt->fetchAll() as $p) {
    $fichier = (string) $p['fichier'];
    if (!is_file(venuePhotoDir() . '/' . $fichier)) {
        continue;
    }
    $ligne = [
        'id'      => (int) $p['id'],
        'url'     => apiUrlAbsolue(venuePhotoUrl($fichier)),
        'mini'    => apiUrlAbsolue(venuePhotoMiniUrl($fichier)),
        'legende' => $p['legende'] !== null ? (string) $p['legende'] : null,
    ];
    if (($p['categorie'] ?? 'lieu') === 'carte') {
        $carte[] = $ligne;
    } else {
        $photos[] = $ligne;
    }
}

// Les disciplines d'un club sportif.
$sports = [];
if ($type === 'club') {
    $stmt = $pdo->prepare('SELECT sport FROM etablissement_sports WHERE etablissement_id = ? ORDER BY sport');
    $stmt->execute([$id]);
    $sports = array_map('strval', $stmt->fetchAll(PDO::FETCH_COLUMN));
}

// Les événements à venir (en cours compris), complets ou non : la fiche dit
// tout ce que le lieu propose, le bouton d'inscription vit dans l'événement.
$maintenant = date('Y-m-d H:i:s');
$stmt = $pdo->prepare(
    "SELECT e.id, e.titre, e.type, e.date_heure, e.fin_effective, e.quota, e.is_gratuit, e.prix_normal,
            (SELECT COUNT(*) FROM inscriptions i
              WHERE i.evenement_id = e.id AND i.statut <> 'annule') AS inscrits,
            EXISTS (SELECT 1 FROM inscriptions im
                     WHERE im.evenement_id = e.id AND im.user_id = ? AND im.statut <> 'annule') AS deja_inscrit
       FROM evenements e
      WHERE e.etablissement_id = ? AND e.fin_effective >= ?
        AND " . sqlEvenementNonAnnule('e') . '
      ORDER BY e.date_heure ASC, e.id ASC
      LIMIT 20'
);
$stmt->execute([$uid, $id, $maintenant]);
$evenements = array_map(static function (array $e) use ($maintenant): array {
    $quota    = (int) $e['quota'];
    $inscrits = (int) $e['inscrits'];

    return [
        'id'           => (int) $e['id'],
        'titre'        => (string) $e['titre'],
        'type'         => (string) $e['type'],
        'date_heure'   => (string) $e['date_heure'],
        'en_cours'     => (string) $e['date_heure'] <= $maintenant,
        'inscrits'     => $inscrits,
        'complet'      => $quota > 0 && $inscrits >= $quota,
        'gratuit'      => (bool) $e['is_gratuit'] || (float) $e['prix_normal'] <= 0,
        'prix'         => (float) $e['prix_normal'],
        'deja_inscrit' => (bool) $e['deja_inscrit'],
    ];
}, $stmt->fetchAll());

$notes = notesEtablissements($pdo);
$note  = $notes[$id] ?? null;

$ambiance  = (string) ($et['ambiance'] ?? '');
$catalogue = ambiancesDuType($type);

apiReponse([
    'success' => true,
    'etablissement' => [
        'id'          => $id,
        'nom'         => (string) $et['nom'],
        'type'        => $type,
        'type_libelle' => typesEtablissement()[$type]['libelle'] ?? '',
        'ambiance'    => $ambiance !== '' ? ($catalogue[$ambiance] ?? null) : null,
        'description' => !empty($et['description']) ? (string) $et['description'] : null,
        'horaires'    => !empty($et['horaires']) ? (string) $et['horaires'] : null,
        'adresse'     => (string) ($et['adresse'] ?? ''),
        'ville'       => (string) ($et['ville'] ?? ''),
        'latitude'    => $et['latitude'] !== null ? (float) $et['latitude'] : null,
        'longitude'   => $et['longitude'] !== null ? (float) $et['longitude'] : null,
        'note'        => $note !== null ? round((float) $note['note'], 1) : null,
        'nb_avis'     => (int) ($note['nb'] ?? 0),
        'suivi'       => (bool) $et['suivi'],
        'abonnes'     => (int) $et['abonnes'],
        'photos'      => $photos,
        // La carte n'a de sens que pour un lieu où l'on mange ou boit.
        'carte'       => in_array($type, ['resto', 'bar', 'afterwork'], true) ? $carte : [],
        'sports'      => $sports,
    ],
    'evenements' => $evenements,
]);

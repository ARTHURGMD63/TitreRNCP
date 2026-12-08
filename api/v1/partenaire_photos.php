<?php
/**
 * GET  /api/v1/partenaire_photos.php — les photos de la fiche établissement.
 * POST /api/v1/partenaire_photos.php {photo, legende?, categorie?} — en
 *      ajouter une (multipart). `categorie` (v49) : 'lieu' par défaut, ou
 *      'carte' pour une page du menu ; chacune a sa limite.
 *
 * Reprend partenaire/photos.php ; la suppression et le choix de couverture
 * vivent dans partenaire_photo_supprimer.php et partenaire_photo_couverture.php
 * (une action par fichier, comme evenement_photo_supprimer.php).
 */

require_once __DIR__ . '/_socle.php';
require_once __DIR__ . '/../../includes/uploads.php';

const PARTENAIRE_PHOTOS_MAX = 12;
/** Pages de la carte (menu) d'un restaurant ou d'un bar, v49. */
const PARTENAIRE_CARTE_MAX = 10;

$u   = apiPartenaire($pdo);
$uid = (int) $u['id'];

$etab = apiEtablissementDe($pdo, $uid);
if (!$etab) {
    apiErreur('Aucun établissement associé à ce compte.', 404, 'etablissement_absent');
}

function partenairePhotoUrlSiExiste(string $fichier): ?string
{
    return is_file(venuePhotoDir() . '/' . $fichier) ? apiUrlAbsolue(venuePhotoUrl($fichier)) : null;
}

$methode = (string) ($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($methode === 'POST') {
    $categorie = ($_POST['categorie'] ?? 'lieu') === 'carte' ? 'carte' : 'lieu';
    $max = $categorie === 'carte' ? PARTENAIRE_CARTE_MAX : PARTENAIRE_PHOTOS_MAX;

    $stmt = $pdo->prepare('SELECT COUNT(*) FROM etablissement_photos WHERE etablissement_id=? AND categorie=?');
    $stmt->execute([$etab['id'], $categorie]);
    $count = (int) $stmt->fetchColumn();

    if ($count >= $max) {
        $quoi = $categorie === 'carte' ? 'pages de carte' : 'photos';
        apiErreur("Tu as atteint la limite de {$max} {$quoi}. Supprimes-en une pour en ajouter une nouvelle.", 422, 'limite_atteinte');
    }

    if (!isset($_FILES['photo']) || ($_FILES['photo']['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
        apiErreur('Aucune photo reçue.', 422, 'photo_absente');
    }

    $legende = trim(is_string($_POST['legende'] ?? null) ? $_POST['legende'] : '');
    $legende = $legende !== '' ? mb_substr($legende, 0, 255) : null;

    $result = storeUploadedImage($_FILES['photo'], venuePhotoDir());
    if (!$result['ok']) {
        apiErreur($result['error'], 422, 'photo_invalide');
    }
    // Miniature pour les cartes du fil ; sans elle, l'original est servi.
    creerMiniature(venuePhotoDir(), $result['filename']);

    $stmt = $pdo->prepare('SELECT COALESCE(MAX(position), -1) + 1 FROM etablissement_photos WHERE etablissement_id=? AND categorie=?');
    $stmt->execute([$etab['id'], $categorie]);
    $position = (int) $stmt->fetchColumn();

    $pdo->prepare(
        'INSERT INTO etablissement_photos (etablissement_id, fichier, legende, position, categorie) VALUES (?,?,?,?,?)'
    )->execute([$etab['id'], $result['filename'], $legende, $position, $categorie]);

    apiReponse([
        'success' => true,
        'photo'   => [
            'id'       => (int) $pdo->lastInsertId(),
            'url'      => partenairePhotoUrlSiExiste($result['filename']),
            'legende'  => $legende,
            'position' => $position,
            'categorie' => $categorie,
        ],
    ]);
}

apiExigerMethode('GET');

$stmt = $pdo->prepare('SELECT * FROM etablissement_photos WHERE etablissement_id=? ORDER BY position ASC, id ASC');
$stmt->execute([$etab['id']]);

$photos = array_map(
    static fn (array $p): array => [
        'id'       => (int) $p['id'],
        'url'      => partenairePhotoUrlSiExiste((string) $p['fichier']),
        'legende'  => $p['legende'] !== null ? (string) $p['legende'] : null,
        'position' => (int) $p['position'],
        'categorie' => ($p['categorie'] ?? 'lieu') === 'carte' ? 'carte' : 'lieu',
    ],
    $stmt->fetchAll()
);

apiReponse([
    'success'   => true,
    'max'       => PARTENAIRE_PHOTOS_MAX,
    'max_carte' => PARTENAIRE_CARTE_MAX,
    // La carte (menu) n'a de sens que pour un lieu où l'on mange ou boit.
    'carte_possible' => in_array((string) $etab['type'], ['resto', 'bar', 'afterwork'], true),
    'photos'    => $photos,
]);

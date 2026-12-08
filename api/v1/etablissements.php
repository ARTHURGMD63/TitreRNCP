<?php
/**
 * GET /api/v1/etablissements.php?q=&suivis=1&p=&tranche=1 — l'annuaire des
 * établissements (onglet Réseau, partie « Établissements »).
 *
 * Retour du 4 décembre 2026 : l'onglet Réseau sépare les personnes
 * physiques (les étudiants qu'on suit) des personnes morales (les lieux,
 * clubs et associations inscrits avec un compte pro). Ce point sert la
 * seconde partie : chaque établissement visible, ceux qu'on suit d'abord,
 * puis ceux qui ont le plus d'événements à venir.
 *
 *   ?q=…       recherche sur le nom et la ville
 *   ?suivis=1  seulement les établissements suivis
 *   ?p=N       page (30 par page) ; avec tranche=1, la page seule
 */

require_once __DIR__ . '/_socle.php';
require_once __DIR__ . '/../../includes/comptes.php';
require_once __DIR__ . '/../../includes/uploads.php';
require_once __DIR__ . '/../../includes/ambiances.php';
require_once __DIR__ . '/../../includes/evenements_suppression.php';

apiExigerMethode('GET');

$moi = apiEtudiant($pdo);
$uid = (int) $moi['id'];

$q       = trim(is_string($_GET['q'] ?? null) ? $_GET['q'] : '');
$suivis  = ($_GET['suivis'] ?? '') === '1';
$parPage = 30;
$page    = numeroPage($_GET['p'] ?? 1, 50);
$tranche = ($_GET['tranche'] ?? '') === '1';
$limite  = $tranche ? $parPage : $parPage * $page;
$decalage = $tranche ? $parPage * ($page - 1) : 0;
$maintenant = date('Y-m-d H:i:s');

$sql = "SELECT et.id, et.nom, et.type, et.ville, et.ambiance,
               (SELECT p.fichier FROM etablissement_photos p
                 WHERE p.etablissement_id = et.id AND p.categorie = 'lieu'
                 ORDER BY p.position ASC, p.id ASC LIMIT 1) AS couverture,
               EXISTS (SELECT 1 FROM follows_etablissements fe
                        WHERE fe.etablissement_id = et.id AND fe.user_id = ?) AS suivi,
               (SELECT COUNT(*) FROM follows_etablissements fa WHERE fa.etablissement_id = et.id) AS abonnes,
               (SELECT COUNT(*) FROM evenements e
                 WHERE e.etablissement_id = et.id AND e.fin_effective >= ?
                   AND " . sqlEvenementNonAnnule('e') . ") AS a_venir
          FROM etablissements et
         WHERE " . sqlEtablissementVisible('et');
$params = [$uid, $maintenant];

if ($suivis) {
    $sql .= ' AND EXISTS (SELECT 1 FROM follows_etablissements fs WHERE fs.etablissement_id = et.id AND fs.user_id = ?)';
    $params[] = $uid;
}
if ($q !== '') {
    $sql .= ' AND (et.nom LIKE ? OR et.ville LIKE ?)';
    $terme = '%' . addcslashes($q, '%_') . '%';
    array_push($params, $terme, $terme);
}

// LIMIT + 1 : la ligne de trop dit s'il reste une page, sans COUNT(*).
$sql .= ' ORDER BY suivi DESC, a_venir DESC, et.nom ASC, et.id ASC LIMIT ' . ($limite + 1) . ' OFFSET ' . $decalage;
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$lignes = $stmt->fetchAll();
$reste  = count($lignes) > $limite;
$lignes = array_slice($lignes, 0, $limite);

apiReponse([
    'success' => true,
    'etablissements' => array_map(static function (array $e): array {
        $ambiance = (string) ($e['ambiance'] ?? '');
        $catalogue = ambiancesDuType((string) $e['type']);

        return [
            'id'         => (int) $e['id'],
            'nom'        => (string) $e['nom'],
            'type'       => (string) $e['type'],
            'ville'      => (string) ($e['ville'] ?? ''),
            'ambiance'   => $ambiance !== '' ? ($catalogue[$ambiance] ?? null) : null,
            'couverture' => !empty($e['couverture']) ? apiUrlAbsolue(venuePhotoMiniUrl((string) $e['couverture'])) : null,
            'suivi'      => (bool) $e['suivi'],
            'abonnes'    => (int) $e['abonnes'],
            'a_venir'    => (int) $e['a_venir'],
        ];
    }, $lignes),
    'pagination' => ['page' => $page, 'a_suivre' => $reste, 'cumulative' => !$tranche],
]);

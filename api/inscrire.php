<?php
/**
 * S'inscrire à un événement depuis l'application.
 * Les règles sont dans includes/inscription_evenement.php.
 */
require_once __DIR__ . '/../includes/auth_check.php';
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/inscription_evenement.php';
header('Content-Type: application/json');

// Ecriture : POST obligatoire, jeton CSRF et origine verifies.
// Voir protegerEcritureApi() dans includes/security.php.
protegerEcritureApi();

if (!isset($_SESSION['user_id']) || $_SESSION['user_type'] !== 'etudiant') {
    echo json_encode(['success' => false, 'message' => 'Non autorisé']);
    exit;
}

$input        = json_decode(file_get_contents('php://input'), true);
$evenement_id = (int) ($input['evenement_id'] ?? 0);

if (!$evenement_id) {
    echo json_encode(['success' => false, 'message' => 'Événement invalide']);
    exit;
}

$resultat = evenementInscrire($pdo, (int) $_SESSION['user_id'], $evenement_id);

if ($resultat['success']) {
    echo json_encode(['success' => true, 'inscrits' => $resultat['inscrits'] ?? 0]);
    exit;
}

$reponse = ['success' => false, 'message' => $resultat['message']];
if ($resultat['code'] === 'age_minimum') {
    $reponse['code'] = 'age_minimum';
}
echo json_encode($reponse);

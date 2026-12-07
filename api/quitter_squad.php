<?php
require_once __DIR__ . '/../includes/auth_check.php';
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/temps_reel.php';
header('Content-Type: application/json');

// Ecriture : POST obligatoire, jeton CSRF et origine verifies.
// Voir protegerEcritureApi() dans includes/security.php.
protegerEcritureApi();

if (!isset($_SESSION['user_id']) || $_SESSION['user_type'] !== 'etudiant') {
    echo json_encode(['success' => false, 'message' => 'Non autorisé']);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
$squad_id = (int) ($input['squad_id'] ?? 0);

if (!$squad_id) {
    echo json_encode(['success' => false, 'message' => 'Données invalides']);
    exit;
}

// Le créateur ne quitte pas son squad : il resterait à zéro membre, toujours
// géré par lui, sans personne pour le voir partir (ETU-14). L'application
// et le site lui proposent déjà « Supprimer » à la place de « Quitter »
// (api/v1/squads.php) ; ce refus couvre un appel direct.
$stmt = $pdo->prepare('SELECT createur_id FROM squads WHERE id = ?');
$stmt->execute([$squad_id]);
$createur = $stmt->fetchColumn();
if ($createur !== false && (int) $createur === (int) $_SESSION['user_id']) {
    echo json_encode(['success' => false, 'message' => 'Tu as créé cette partie : supprime-la plutôt que de la quitter.']);
    exit;
}

$stmt = $pdo->prepare("DELETE FROM squad_membres WHERE squad_id = ? AND user_id = ?");
if ($stmt->execute([$squad_id, $_SESSION['user_id']])) {
    if ($stmt->rowCount() > 0) {
        // Une place se libere : les autres ecrans ouverts sur cette squad
        // doivent cesser d'afficher « Complet ».
        fluxToucher($pdo, canalSquad((int) $squad_id));

        echo json_encode(['success' => true, 'message' => 'Tu as quitté la partie.']);
    } else {
        echo json_encode(['success' => false, 'message' => 'Tu ne participes pas à cette partie.']);
    }
} else {
    echo json_encode(['success' => false, 'message' => 'Erreur serveur']);
}

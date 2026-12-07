<?php
require_once __DIR__ . '/../includes/auth_check.php';
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/places.php';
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
$squad_id = $input['squad_id'] ?? 0;

if (!$squad_id) {
    echo json_encode(['success' => false, 'message' => 'Partie invalide.']);
    exit;
}

$stmt = $pdo->prepare("SELECT quota FROM squads WHERE id = ? AND date_heure >= NOW()");
$stmt->execute([$squad_id]);
$squad = $stmt->fetch();

// Un squad réservé aux abonnés de son créateur (v28) ne se rejoint pas en
// devinant son identifiant : même réponse que s'il n'existait pas.
require_once __DIR__ . '/../includes/sports.php';
if ($squad && !squadVisiblePour($pdo, (int) $squad_id, (int) $_SESSION['user_id'])) {
    $squad = false;
}

if (!$squad) {
    echo json_encode(['success' => false, 'message' => 'Partie introuvable.']);
    exit;
}

try {
    // Compter puis insérer sous verrou : sans lui, deux joueurs qui
    // rejoignent la dernière place au même instant lisent tous deux « une
    // place libre » et passent tous les deux (même règle que api/inscrire.php).
    $pdo->beginTransaction();
    $pdo->prepare("SELECT id FROM squads WHERE id = ? FOR UPDATE")->execute([$squad_id]);

    $stmt = $pdo->prepare("SELECT COUNT(*) FROM squad_membres WHERE squad_id = ?");
    $stmt->execute([$squad_id]);
    $nbMembres = (int) $stmt->fetchColumn();

    if (estComplet($nbMembres, (int) $squad['quota'])) {
        $pdo->rollBack();
        echo json_encode(['success' => false, 'message' => 'Complet']);
        exit;
    }

    // Un blocage avec l'un des membres : même réponse qu'un squad invisible,
    // sans dire lequel (audit IDOR-3).
    require_once __DIR__ . '/../includes/social.php';
    $stmt = $pdo->prepare('SELECT user_id FROM squad_membres WHERE squad_id = ?');
    $stmt->execute([$squad_id]);
    if (blocageAvecUnMembre($pdo, (int) $_SESSION['user_id'], $stmt->fetchAll(PDO::FETCH_COLUMN))) {
        $pdo->rollBack();
        echo json_encode(['success' => false, 'message' => 'Partie introuvable.']);
        exit;
    }

    $stmt = $pdo->prepare("INSERT INTO squad_membres (squad_id, user_id) VALUES (?, ?)");
    $stmt->execute([$squad_id, $_SESSION['user_id']]);
    $pdo->commit();

    fluxToucher($pdo, canalSquad((int) $squad_id));

    echo json_encode(['success' => true, 'membres' => $nbMembres + 1]);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if ($e->getCode() == '23000') {
        echo json_encode(['success' => false, 'message' => 'Tu es déjà membre']);
    } else {
        echo json_encode(['success' => false, 'message' => 'Erreur serveur']);
    }
}

<?php
/**
 * GET /api/v1/me.php — le compte rattache au jeton.
 *
 * L'application l'appelle au lancement : si la reponse est 401, le jeton
 * range dans le trousseau est perime ou revoque, et il faut redemander une
 * connexion. C'est aussi ce qui prolonge le jeton (voir apiUtilisateur()).
 */

require_once __DIR__ . '/_socle.php';
require_once __DIR__ . '/../../includes/sports.php';

apiExigerMethode('GET');

$u = apiUtilisateur($pdo);

// Le numéro (v43) n'est pas lu par apiUtilisateur(), appelé à chaque requête.
$stmt = $pdo->prepare('SELECT telephone FROM users WHERE id = ?');
$stmt->execute([(int) $u['id']]);
$u['telephone'] = $stmt->fetchColumn() ?: null;
// Association vérifiée (v45) : l'application n'offre le squad « pour tous » qu'à elle.
$u['association_verifiee'] = associationVerifiee($pdo, (int) $u['id']);

apiReponse(['success' => true, 'utilisateur' => apiProfil($u)]);

<?php
/**
 * Marque, regarde ou retire le statut « association vérifiée » d'un compte
 * étudiant (migration v45, audit IDOR-2).
 *
 *     php outils/association.php bde@ecole.fr              marque le compte
 *     php outils/association.php bde@ecole.fr --etat       dit s'il l'est
 *     php outils/association.php bde@ecole.fr --retirer    retire la marque
 *
 * Seul un compte marqué peut publier un squad « créé par une association »,
 * visible de tous les étudiants. La marque se pose ici, par un
 * administrateur, après vérification hors ligne (statuts de l'association,
 * échange avec le bureau) : jamais depuis l'application, où n'importe quel
 * étudiant pouvait jusque-là se déclarer association.
 *
 * Variables de base : MYSQLHOST, MYSQLPORT, MYSQLUSER, MYSQLPASSWORD,
 * MYSQLDATABASE (comme outils/migrer.php).
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../includes/db.php';

$email = (string) ($argv[1] ?? '');
$mode  = (string) ($argv[2] ?? '');

if ($email === '' || str_starts_with($email, '--') || !in_array($mode, ['', '--etat', '--retirer'], true)) {
    fwrite(STDERR, "Usage : php outils/association.php <e-mail> [--etat | --retirer]\n");
    exit(1);
}

$stmt = $pdo->prepare("SELECT id, association_verifiee FROM users WHERE email = ? AND type = 'etudiant'");
$stmt->execute([$email]);
$compte = $stmt->fetch();
if (!$compte) {
    fwrite(STDERR, "Aucun compte étudiant n'a l'adresse « $email ».\n");
    exit(1);
}

if ($mode === '--etat') {
    echo (int) $compte['association_verifiee'] === 1
        ? "$email : association vérifiée.\n"
        : "$email : compte étudiant ordinaire.\n";
    exit(0);
}

$valeur = $mode === '--retirer' ? 0 : 1;
$pdo->prepare('UPDATE users SET association_verifiee = ? WHERE id = ?')->execute([$valeur, (int) $compte['id']]);

echo $valeur === 1
    ? "$email est désormais une association vérifiée : ses squads « association » seront visibles de tous.\n"
    : "$email n'est plus une association vérifiée : ses prochains squads seront réservés à ses abonnés.\n";

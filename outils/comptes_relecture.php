<?php
/**
 * Comptes de relecture pour Apple et Google.
 *
 * Les relecteurs des stores se connectent à l'application avec un compte
 * fourni dans la fiche de soumission. Ce script en prépare deux :
 *   - un étudiant majeur ;
 *   - un établissement (bar) avec une formule active, qui a donc accès à
 *     tout l'espace pro (publication, scan des pass).
 *
 * Chaque lancement crée les comptes s'ils n'existent pas, puis leur donne un
 * NOUVEAU mot de passe aléatoire, affiché une seule fois. Rien n'est passé en
 * argument : le mot de passe ne traîne pas dans l'historique du shell.
 *
 * Après la relecture, supprimer les deux comptes depuis l'application
 * (« Supprimer mon compte »), ou relancer ce script pour changer les mots de
 * passe s'ils ont circulé.
 *
 * Usage (à la racine du projet, sur le serveur) :
 *   php outils/comptes_relecture.php
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit("Cet outil ne s'utilise qu'en ligne de commande.\n");
}

require_once __DIR__ . '/../includes/security.php';
require_once __DIR__ . '/../includes/db.php';

const EMAIL_ETUDIANT      = 'relecture.etudiant@outsee.fr';
const EMAIL_ETABLISSEMENT = 'relecture.etablissement@outsee.fr';

/** Un mot de passe lisible au clavier : sans 0/O ni 1/l/I. */
function motDePasseRelecture(): string
{
    $alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    $mdp = '';
    for ($i = 0; $i < 16; $i++) {
        $mdp .= $alphabet[random_int(0, strlen($alphabet) - 1)];
    }

    return $mdp;
}

/** Id du compte portant cet e-mail, ou null. */
function idCompte(PDO $pdo, string $email): ?int
{
    $stmt = $pdo->prepare('SELECT id FROM users WHERE email = ?');
    $stmt->execute([$email]);
    $id = $stmt->fetchColumn();

    return $id === false ? null : (int) $id;
}

$mdpEtudiant      = motDePasseRelecture();
$mdpEtablissement = motDePasseRelecture();

$pdo->beginTransaction();
try {
    // ── Étudiant ───────────────────────────────────────────────────────────
    $idEtudiant = idCompte($pdo, EMAIL_ETUDIANT);
    if ($idEtudiant === null) {
        $pdo->prepare(
            "INSERT INTO users (nom, prenom, email, password, ecole, promo, ville, type, date_naissance, interests, cgu_acceptees_le)
             VALUES ('Relecture', 'Apple', ?, ?, 'UCA', 'L3', 'Clermont-Ferrand', 'etudiant', '2000-01-01', 'Soirées,Sport,Culture', NOW())"
        )->execute([EMAIL_ETUDIANT, password_hash($mdpEtudiant, PASSWORD_DEFAULT)]);
    } else {
        $pdo->prepare('UPDATE users SET password = ? WHERE id = ?')
            ->execute([password_hash($mdpEtudiant, PASSWORD_DEFAULT), $idEtudiant]);
    }

    // ── Établissement ──────────────────────────────────────────────────────
    $idGerant = idCompte($pdo, EMAIL_ETABLISSEMENT);
    if ($idGerant === null) {
        $pdo->prepare(
            "INSERT INTO users (nom, prenom, email, password, type, date_naissance, cgu_acceptees_le)
             VALUES ('Relecture', 'Apple', ?, ?, 'partenaire', '1990-01-01', NOW())"
        )->execute([EMAIL_ETABLISSEMENT, password_hash($mdpEtablissement, PASSWORD_DEFAULT)]);
        $idGerant = (int) $pdo->lastInsertId();
    } else {
        $pdo->prepare('UPDATE users SET password = ? WHERE id = ?')
            ->execute([password_hash($mdpEtablissement, PASSWORD_DEFAULT), $idGerant]);
    }

    $stmt = $pdo->prepare('SELECT id FROM etablissements WHERE user_id = ?');
    $stmt->execute([$idGerant]);
    $idEtab = $stmt->fetchColumn();
    if ($idEtab === false) {
        $pdo->prepare(
            "INSERT INTO etablissements (user_id, nom, type, adresse, ville, latitude, longitude)
             VALUES (?, 'Bar de démonstration', 'bar', 'Place de Jaude', 'Clermont-Ferrand', 45.7772, 3.0820)"
        )->execute([$idGerant]);
        $idEtab = (int) $pdo->lastInsertId();
    }
    $idEtab = (int) $idEtab;

    // Formule active : c'est ce que regarde etatAbonnement() (includes/comptes.php).
    $stmt = $pdo->prepare('SELECT id FROM crm_clients WHERE etablissement_id = ?');
    $stmt->execute([$idEtab]);
    if ($stmt->fetchColumn() === false) {
        $pdo->prepare(
            "INSERT INTO crm_clients (etablissement_id, nom, categorie, ville, contact_nom, contact_email, statut, offre, mrr, signe_le)
             VALUES (?, 'Bar de démonstration', 'bar', 'Clermont-Ferrand', 'Relecture Apple', ?, 'actif', 'premium', 0, CURDATE())"
        )->execute([$idEtab, EMAIL_ETABLISSEMENT]);
    } else {
        $pdo->prepare("UPDATE crm_clients SET statut = 'actif', offre = 'premium' WHERE etablissement_id = ?")
            ->execute([$idEtab]);
    }

    $pdo->commit();
} catch (Throwable $e) {
    $pdo->rollBack();
    fwrite(STDERR, 'Échec, rien n\'a été écrit : ' . $e->getMessage() . "\n");
    exit(1);
}

echo "Comptes de relecture prêts. Mots de passe affichés une seule fois :\n\n";
echo "  Étudiant       " . EMAIL_ETUDIANT . "   " . $mdpEtudiant . "\n";
echo "  Établissement  " . EMAIL_ETABLISSEMENT . "   " . $mdpEtablissement . "\n\n";
echo "À recopier dans App Store Connect (Informations de connexion + notes).\n";

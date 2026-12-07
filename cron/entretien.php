<?php
/**
 * Entretien périodique.
 *
 * Tout ce qui a été ajouté pour tenir la charge laisse des traces qu'il faut
 * balayer : des fichiers de cache périmés, des canaux de temps réel qui ne
 * bougeront plus jamais, des tentatives de connexion vieilles de six mois.
 * Rien de tout cela ne doit se faire pendant qu'un utilisateur attend sa
 * page — c'est précisément le genre de travail qui se déguise en lenteur
 * inexplicable, une requête sur cent.
 *
 * À lancer une fois par jour, en ligne de commande :
 *     php cron/entretien.php
 *
 * Options :
 *     --simulation   annonce ce qui serait supprimé, sans rien supprimer
 *
 * Sans exécution régulière, rien ne casse : le cache continue de servir, le
 * flux continue de compter. Seule la place occupée augmente lentement.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/cache.php';
require_once __DIR__ . '/../includes/temps_reel.php';
require_once __DIR__ . '/../includes/api.php';

$simulation = in_array('--simulation', $argv ?? [], true);

printf("Entretien Outsee — %s%s\n\n", date('d/m/Y H:i'), $simulation ? ' (simulation)' : '');

// ─── 1. Fichiers de cache périmés ───────────────────────────────────────────
//
// APCu se purge tout seul et renvoie 0 ici. Le magasin fichier, lui, ne
// supprime une entrée qu'au moment où on tente de la lire : une clé jamais
// relue reste sur le disque indéfiniment.
if ($simulation) {
    echo "  cache      : purge des entrées périmées (non exécutée)\n";
} else {
    printf("  cache      : %d entrée(s) périmée(s) supprimée(s)\n", cachePurger());
}

// ─── 2. Canaux de temps réel abandonnés ─────────────────────────────────────
//
// Un canal par événement et par utilisateur. Ceux d'une soirée passée depuis
// un mois ne seront plus jamais incrémentés ni lus.
if ($simulation) {
    $stmt = $pdo->query(
        "SELECT COUNT(*) FROM flux_revisions
          WHERE canal <> 'global' AND maj_le < NOW() - INTERVAL 30 DAY"
    );
    printf("  flux       : %d canal(aux) seraient supprimés\n", (int) $stmt->fetchColumn());
} else {
    printf("  flux       : %d canal(aux) supprimé(s)\n", fluxPurger($pdo, 30));
}

// ─── 3. Tentatives de connexion ─────────────────────────────────────────────
//
// includes/security.php nettoie déjà la fenêtre glissante à chaque tentative,
// mais uniquement pour l'adresse concernée. Les adresses qui ne reviennent
// jamais laissent leurs lignes derrière elles, et la table grossit sans que
// personne ne la regarde.
$sql = "DELETE FROM login_attempts WHERE attempted_at < NOW() - INTERVAL 7 DAY";
if ($simulation) {
    $stmt = $pdo->query("SELECT COUNT(*) FROM login_attempts WHERE attempted_at < NOW() - INTERVAL 7 DAY");
    printf("  connexions : %d ligne(s) seraient supprimée(s)\n", (int) $stmt->fetchColumn());
} else {
    $stmt = $pdo->query($sql);
    printf("  connexions : %d ligne(s) supprimée(s)\n", $stmt->rowCount());
}

// ─── 4. Jetons de réinitialisation expirés ──────────────────────────────────
//
// Un jeton périmé ne vaut plus rien, mais il reste une empreinte liée à une
// adresse e-mail : le conserver, c'est garder une donnée personnelle sans
// raison — ce que le registre RGPD du projet interdit.
//
// Les codes saisis dans l'application (password_reset_codes) sont dans le même
// cas : une empreinte liée à une adresse, utile quinze minutes.
foreach (['password_resets', 'password_reset_codes'] as $table) {
    if ($simulation) {
        $stmt = $pdo->query("SELECT COUNT(*) FROM $table WHERE expires_at < NOW() - INTERVAL 1 DAY");
        printf("  %-10s : %d ligne(s) seraient supprimée(s)\n", $table === 'password_resets' ? 'jetons' : 'codes', (int) $stmt->fetchColumn());
    } else {
        $stmt = $pdo->query("DELETE FROM $table WHERE expires_at < NOW() - INTERVAL 1 DAY");
        printf("  %-10s : %d ligne(s) supprimée(s)\n", $table === 'password_resets' ? 'jetons' : 'codes', $stmt->rowCount());
    }
}

// ─── 5. Durées de conservation ──────────────────────────────────────────────
//
// Chaque purge a son propre try : une table absente (base pas encore migrée,
// module non déployé) ne doit pas empêcher les autres de passer. Les montants
// payés (paiements_evenements au statut « paye ») ne sont jamais touchés :
// ce sont des pièces comptables.
$purges = [
    // Jetons de l'application expirés (includes/api.php).
    'jetons app' => [
        'api_tokens',
        'expire_le < NOW()',
    ],
    // Changement d'adresse jamais confirmé : la nouvelle adresse est en clair.
    'chgt email' => [
        'changements_email',
        'expire_le < NOW()',
    ],
    // Code SMS jamais saisi (v43) : le numéro est en clair.
    'codes sms' => [
        'verifications_telephone',
        'expire_le < NOW()',
    ],
    // Paiement Stripe abandonné ou expiré depuis plus de 90 jours.
    'paiements' => [
        'paiements_evenements',
        "statut IN ('en_attente', 'expire') AND created_at < NOW() - INTERVAL 90 DAY",
    ],
    // Téléphone qui ne s'est plus présenté depuis six mois.
    'appareils' => [
        'appareils_push',
        'COALESCE(derniere_vue, created_at) < NOW() - INTERVAL 180 DAY',
    ],
    // Historique des notifications traitées : inutile après un mois.
    'push' => [
        'push_envois',
        "statut IN ('envoye', 'ignore', 'echec') AND created_at < NOW() - INTERVAL 30 DAY",
    ],
    // Suivi des administrateurs (v42) : activité gardée 120 jours, erreurs
    // corrigées gardées 30 jours, toute erreur muette depuis 90 jours.
    'activite' => [
        'activite_heures',
        'heure < NOW() - INTERVAL 120 DAY',
    ],
    'erreurs' => [
        'journal_erreurs',
        '(resolu_le IS NOT NULL AND resolu_le < NOW() - INTERVAL 30 DAY) OR derniere_le < NOW() - INTERVAL 90 DAY',
    ],
];

foreach ($purges as $libelle => [$table, $condition]) {
    try {
        if ($simulation) {
            $stmt = $pdo->query("SELECT COUNT(*) FROM $table WHERE $condition");
            printf("  %-10s : %d ligne(s) seraient supprimée(s)\n", $libelle, (int) $stmt->fetchColumn());
        } elseif ($table === 'api_tokens') {
            printf("  %-10s : %d ligne(s) supprimée(s)\n", $libelle, apiPurgerJetons($pdo));
        } else {
            // Par lots de 5 000 : un seul DELETE de plusieurs centaines de
            // milliers de lignes verrouille la table et gonfle le journal
            // de transactions pendant que l'application écrit dedans.
            $total = 0;
            do {
                $stmt = $pdo->query("DELETE FROM $table WHERE $condition LIMIT 5000");
                $lot = $stmt->rowCount();
                $total += $lot;
            } while ($lot === 5000);
            printf("  %-10s : %d ligne(s) supprimée(s)\n", $libelle, $total);
        }
    } catch (Throwable $e) {
        printf("  %-10s : non purgé (%s)\n", $libelle, $e->getMessage());
        logErreur('Entretien : purge impossible', $e, ['table' => $table]);
    }
}

echo "\nTerminé.\n";

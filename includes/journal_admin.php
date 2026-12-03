<?php
/**
 * Journal des actions d'administration (migration v46, audit IDOR-5).
 *
 * Chaque action sensible d'un administrateur y laisse une ligne : qui, quoi,
 * sur quelle cible, depuis quelle adresse. Sans lui, seules quelques colonnes
 * partielles (verifie_par, traite_par…) gardaient une trace, et rien ne
 * permettait de dire qui avait supprimé un compte ou un mouvement de
 * trésorerie.
 *
 * Le journal ne doit jamais empêcher l'action : une écriture impossible
 * (table absente avant la migration, base indisponible) part au journal
 * d'erreurs et l'action continue.
 */

require_once __DIR__ . '/log.php';
require_once __DIR__ . '/security.php';

/**
 * @param array<string, scalar|null> $details quelques champs utiles (jamais de secret)
 */
function journalAdmin(PDO $pdo, int $adminId, string $action, string $cibleType, ?int $cibleId, array $details = []): void
{
    try {
        $pdo->prepare(
            'INSERT INTO journal_admin (admin_id, action, cible_type, cible_id, details, ip, cree_le)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            $adminId > 0 ? $adminId : null,
            mb_substr($action, 0, 60),
            mb_substr($cibleType, 0, 30),
            $cibleId,
            $details ? mb_substr((string) json_encode($details, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), 0, 2000) : null,
            mb_substr(ipClient(), 0, 45),
            date('Y-m-d H:i:s'),
        ]);
    } catch (Throwable $e) {
        logErreur('Journal d\'administration : écriture impossible', $e, ['action' => $action]);
    }
}

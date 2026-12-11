<?php
/**
 * Notifications push : prépare ce qui est programmé, puis vide la file.
 *
 * À lancer chaque minute, en ligne de commande :
 *     php cron/push.php
 *
 * Quatre choses, dans cet ordre :
 *
 *   1. les notifications que les établissements mis en avant ont programmées
 *      (« envoyer le vendredi à 17 h ») partent vers les abonnés du lieu à
 *      l'heure choisie — jamais plus de trois heures après : un message
 *      resté en retard n'a plus de sens ;
 *   1 bis. un lieu suivi publie une soirée : ses abonnés le savent, dans
 *      les trois heures qui suivent la publication ;
 *   2. le rappel de la veille, le soir (de 18 h à 22 h) pour les événements
 *      de demain, aux étudiants inscrits ;
 *   2 bis. les annonces de l'équipe (back-office) dont l'heure est venue ;
 *   3. l'envoi de tout ce qui est dû (includes/push.php : préférences,
 *      plafonds, nuit).
 *
 * Le script est idempotent : la clé de chaque message (« rappel:42 »,
 * « sponso:7:19 », « nouveau:42:19 ») interdit d'en écrire deux pour la même personne, si bien
 * qu'on peut le relancer ou le chevaucher sans risque.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

date_default_timezone_set('Europe/Paris');

require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/push.php';

$maintenant = new DateTimeImmutable('now', new DateTimeZone('Europe/Paris'));
$ecrits     = 0;

// Chaque requête écarte les personnes qui ont déjà le message en file
// (même clé) : le script tourne chaque minute pendant trois heures, et
// réécrire à chaque passage les mêmes milliers de lignes ignorées coûtait
// plus cher que l'envoi lui-même. Les messages restants partent en INSERT
// groupés (pushMettreEnFileLot).

// ── 1. Notifications programmées par les lieux mis en avant ────────────────
$stmt = $pdo->prepare(
    "SELECT sn.id AS sn_id, sn.envoyer_le, e.id AS evenement_id, e.titre,
            et.nom AS lieu, fe.user_id
       FROM sponsor_notifications sn
       JOIN evenements e ON e.id = sn.evenement_id
       JOIN etablissements et ON et.id = e.etablissement_id
       JOIN follows_etablissements fe ON fe.etablissement_id = et.id
       LEFT JOIN push_envois pe
              ON pe.user_id = fe.user_id AND pe.cle = CONCAT('sponso:', sn.id, ':', fe.user_id)
      WHERE e.is_sponsorise = 1
        AND e.date_heure >= ?
        AND sn.envoyer_le <= ?
        AND sn.envoyer_le >= ?
        AND pe.id IS NULL"
);
$stmt->execute([
    $maintenant->format('Y-m-d H:i:s'),
    $maintenant->format('Y-m-d H:i:s'),
    $maintenant->modify('-3 hours')->format('Y-m-d H:i:s'),
]);
$messages = [];
foreach ($stmt->fetchAll() as $l) {
    [$titre, $corps] = pushTexteLieu((string) $l['lieu'], (string) $l['titre']);
    $messages[] = [
        'uid' => (int) $l['user_id'], 'categorie' => 'lieux', 'cle' => 'sponso:' . $l['sn_id'] . ':' . $l['user_id'],
        'titre' => $titre, 'corps' => $corps, 'donnees' => ['url' => '/evenement/' . $l['evenement_id']],
        'voulu' => new DateTimeImmutable((string) $l['envoyer_le'], new DateTimeZone('Europe/Paris')),
    ];
}
try {
    $ecrits += pushMettreEnFileLot($pdo, $messages);
} catch (Throwable $e) {
    logErreur('Notifications de lieu non écrites', $e, ['nombre' => count($messages)]);
}

// ── 1 bis. Nouvelle soirée d'un lieu suivi ──────────────────────────────────
// Mêmes bornes que la cloche (includes/notifications.php) : publiée après
// l'abonnement, pas encore passée, pas annulée. NOW() côté base, comme la
// cloche, puisque created_at est écrit par la base. La catégorie « lieux »
// se coupe dans les réglages et plafonne à deux messages par jour.
$stmt = $pdo->prepare(
    "SELECT e.id AS evenement_id, e.titre, et.nom AS lieu, fe.user_id
       FROM evenements e
       JOIN etablissements et ON et.id = e.etablissement_id
       JOIN follows_etablissements fe ON fe.etablissement_id = e.etablissement_id
       LEFT JOIN push_envois pe
              ON pe.user_id = fe.user_id AND pe.cle = CONCAT('nouveau:', e.id, ':', fe.user_id)
      WHERE e.created_at >= NOW() - INTERVAL 3 HOUR
        AND e.created_at >= fe.created_at
        AND e.date_heure >= ?
        AND e.annule_le IS NULL
        AND pe.id IS NULL"
);
$stmt->execute([$maintenant->format('Y-m-d H:i:s')]);
$messages = [];
foreach ($stmt->fetchAll() as $l) {
    [$titre, $corps] = pushTexteNouvelEvenement((string) $l['lieu'], (string) $l['titre']);
    $messages[] = [
        'uid' => (int) $l['user_id'], 'categorie' => 'lieux', 'cle' => 'nouveau:' . $l['evenement_id'] . ':' . $l['user_id'],
        'titre' => $titre, 'corps' => $corps, 'donnees' => ['url' => '/evenement/' . $l['evenement_id']],
    ];
}
try {
    $ecrits += pushMettreEnFileLot($pdo, $messages);
} catch (Throwable $e) {
    logErreur('Notifications de nouvelle soirée non écrites', $e, ['nombre' => count($messages)]);
}

// ── 2. Rappel de la veille, le soir ────────────────────────────────────────
$heure = (int) $maintenant->format('G');
if ($heure >= 18 && $heure < PUSH_NUIT_DEBUT) {
    $stmt = $pdo->prepare(
        "SELECT i.id AS inscription_id, i.user_id, e.id AS evenement_id, e.titre, e.date_heure, et.nom AS lieu
           FROM inscriptions i
           JOIN evenements e ON e.id = i.evenement_id
           JOIN etablissements et ON et.id = e.etablissement_id
           LEFT JOIN push_envois pe
                  ON pe.user_id = i.user_id AND pe.cle = CONCAT('rappel:', i.id)
          WHERE i.statut = 'inscrit' AND e.date_heure >= ? AND e.date_heure < ?
            AND pe.id IS NULL"
    );
    // Bornes plutôt que DATE(...) : l'index sur date_heure sert.
    $demain = $maintenant->modify('+1 day')->setTime(0, 0);
    $stmt->execute([$demain->format('Y-m-d H:i:s'), $demain->modify('+1 day')->format('Y-m-d H:i:s')]);
    $messages = [];
    foreach ($stmt->fetchAll() as $r) {
        [$titre, $corps] = pushTexteRappel((string) $r['titre'], date('H\hi', strtotime((string) $r['date_heure'])), (string) $r['lieu']);
        $messages[] = [
            'uid' => (int) $r['user_id'], 'categorie' => 'rappels', 'cle' => 'rappel:' . $r['inscription_id'],
            'titre' => $titre, 'corps' => $corps, 'donnees' => ['url' => '/evenement/' . $r['evenement_id']],
        ];
    }
    try {
        $ecrits += pushMettreEnFileLot($pdo, $messages);
    } catch (Throwable $e) {
        logErreur('Rappels push non écrits', $e, ['nombre' => count($messages)]);
    }
}

// ── 2 bis. Annonces de l'équipe arrivées à leur heure ──────────────────────
// (back-office, includes/campagnes_push.php). Table absente avant la
// migration v51 : on passe sans bloquer le reste.
try {
    require_once __DIR__ . '/../includes/campagnes_push.php';
    $ecrits += campagnesPreparer($pdo);
} catch (Throwable $e) {
    logErreur('Annonces programmées non préparées', $e);
}

// ── 3. Envoi de ce qui est dû ──────────────────────────────────────────────
$bilan = pushTraiter($pdo);

// Le ménage de l'historique d'envoi se fait dans cron/entretien.php.

if ($ecrits > 0 || $bilan['envoyes'] > 0 || $bilan['reportes'] > 0) {
    printf(
        "%s : %d préparé(s), %d envoyé(s), %d ignoré(s), %d reporté(s).\n",
        $maintenant->format('Y-m-d H:i'), $ecrits, $bilan['envoyes'], $bilan['ignores'], $bilan['reportes']
    );
}

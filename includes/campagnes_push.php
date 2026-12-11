<?php
/**
 * Annonces de l'équipe : notifications envoyées depuis le back-office,
 * tout de suite ou à une heure choisie (migration v51).
 *
 * Une campagne n'écrit rien dans la file au moment où on la crée : elle est
 * versée dans push_envois par cron/push.php quand son heure arrive
 * (campagnesPreparer). La cible est donc calculée au dernier moment : un
 * étudiant inscrit entre-temps la reçoit, une campagne annulée ne laisse
 * aucune trace dans la file.
 *
 * Tout le reste vient de includes/push.php : catégorie « annonces » (que
 * chaque étudiant peut couper), plafond de deux par jour, rien la nuit
 * (reporté à 8 h, sauf pour un test « Moi seulement »), clé « annonce:<id> »
 * qui interdit d'envoyer deux fois la même campagne à la même personne.
 *
 * Les heures sont stockées en UTC ; le back-office les montre à l'heure de Paris.
 */

require_once __DIR__ . '/push.php';

/** Au plus deux mois d'avance : au-delà, c'est une erreur de saisie. */
const CAMPAGNE_AVANCE_MAX_JOURS = 60;

/**
 * Les cibles possibles.
 *
 * @return array<string, string>
 */
function campagneCibles(): array
{
    return [
        'etudiants' => 'Tous les étudiants',
        'ville'     => 'Les étudiants d’une ville',
        'ecole'     => 'Les étudiants d’une école',
        'moi'       => 'Moi seulement (test)',
    ];
}

/**
 * Les pages qu'une annonce peut ouvrir dans l'application. Mêmes règles que
 * mobile/src/pushRegles.ts : l'application refuserait toute autre adresse.
 */
function campagneUrlValide(?string $url): bool
{
    if ($url === null || $url === '') {
        return true;
    }

    return preg_match('#^/(notifications|abonnement|wallet)$#', $url) === 1
        || preg_match('#^/(evenement|culture|creneau)/\d{1,9}$#', $url) === 1;
}

function campagneUtc(): DateTimeZone
{
    return new DateTimeZone('UTC');
}

function campagneParis(): DateTimeZone
{
    return new DateTimeZone('Europe/Paris');
}

/**
 * Enregistre une campagne. `$envoyerLe` null = tout de suite.
 *
 * @throws InvalidArgumentException message prêt à afficher
 */
function campagneCreer(
    PDO $pdo,
    int $adminId,
    string $titre,
    string $corps,
    ?string $url,
    string $cible,
    ?string $valeur,
    ?DateTimeImmutable $envoyerLe = null,
    ?DateTimeImmutable $maintenant = null
): int {
    $titre  = trim($titre);
    $corps  = trim($corps);
    $url    = $url !== null && trim($url) !== '' ? trim($url) : null;
    $valeur = $valeur !== null && trim($valeur) !== '' ? trim($valeur) : null;
    $maintenant ??= new DateTimeImmutable('now', campagneUtc());

    if ($titre === '' || mb_strlen($titre) > 60) {
        throw new InvalidArgumentException('Le titre est obligatoire (60 caractères au plus).');
    }
    if ($corps === '' || mb_strlen($corps) > 180) {
        throw new InvalidArgumentException('Le message est obligatoire (180 caractères au plus).');
    }
    if (!campagneUrlValide($url)) {
        throw new InvalidArgumentException('La page à ouvrir n’est pas valable.');
    }
    if (!isset(campagneCibles()[$cible])) {
        throw new InvalidArgumentException('Cible inconnue.');
    }
    if (in_array($cible, ['ville', 'ecole'], true) && $valeur === null) {
        throw new InvalidArgumentException($cible === 'ville' ? 'Choisissez la ville.' : 'Choisissez l’école.');
    }
    if (!in_array($cible, ['ville', 'ecole'], true)) {
        $valeur = null;
    }

    $quand = ($envoyerLe ?? $maintenant)->setTimezone(campagneUtc());
    if ($quand < $maintenant->modify('-5 minutes')) {
        throw new InvalidArgumentException('Cette heure est déjà passée.');
    }
    if ($quand > $maintenant->modify('+' . CAMPAGNE_AVANCE_MAX_JOURS . ' days')) {
        throw new InvalidArgumentException('On ne programme pas plus de deux mois à l’avance.');
    }

    $pdo->prepare(
        "INSERT INTO push_campagnes (titre, corps, url, cible, cible_valeur, envoyer_le, statut, cree_par, cree_le)
         VALUES (?, ?, ?, ?, ?, ?, 'programmee', ?, ?)"
    )->execute([
        $titre, $corps, $url, $cible, $valeur,
        $quand->format('Y-m-d H:i:s'),
        $adminId > 0 ? $adminId : null,
        $maintenant->format('Y-m-d H:i:s'),
    ]);

    return (int) $pdo->lastInsertId();
}

/**
 * Les personnes qui recevront l'annonce : un téléphone actif, et la
 * catégorie « annonces » laissée ouverte.
 *
 * @return list<int>
 */
function campagneDestinataires(PDO $pdo, string $cible, ?string $valeur, int $adminId): array
{
    $sql = "SELECT DISTINCT u.id
              FROM users u
              JOIN appareils_push a ON a.user_id = u.id AND a.actif = 1
              LEFT JOIN preferences_push p ON p.user_id = u.id AND p.categorie = 'annonces'
             WHERE (p.actif IS NULL OR p.actif = 1)";
    $params = [];

    switch ($cible) {
        case 'moi':
            $sql .= ' AND u.id = ?';
            $params[] = $adminId;
            break;
        case 'ville':
            $sql .= " AND u.type = 'etudiant' AND u.ville = ?";
            $params[] = (string) $valeur;
            break;
        case 'ecole':
            $sql .= " AND u.type = 'etudiant' AND u.ecole = ?";
            $params[] = (string) $valeur;
            break;
        case 'etudiants':
            $sql .= " AND u.type = 'etudiant'";
            break;
        default:
            return [];
    }

    $stmt = $pdo->prepare($sql . ' ORDER BY u.id');
    $stmt->execute($params);

    return array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN));
}

/**
 * Verse dans la file les campagnes dont l'heure est venue. Appelé chaque
 * minute par cron/push.php, et tout de suite après un envoi immédiat.
 *
 * Le passage à « envoyee » est conditionnel : deux passages simultanés ne
 * versent pas deux fois la même campagne (et la clé de la file l'interdirait
 * de toute façon).
 *
 * @return int messages ajoutés à la file
 */
function campagnesPreparer(PDO $pdo, ?DateTimeImmutable $maintenant = null): int
{
    $maintenant ??= new DateTimeImmutable('now', campagneUtc());
    $maintenant   = $maintenant->setTimezone(campagneUtc());
    $horodatage   = $maintenant->format('Y-m-d H:i:s');

    $stmt = $pdo->prepare(
        "SELECT * FROM push_campagnes WHERE statut = 'programmee' AND envoyer_le <= ? ORDER BY envoyer_le, id"
    );
    $stmt->execute([$horodatage]);

    $ajoutes = 0;
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $c) {
        $id = (int) $c['id'];
        $prise = $pdo->prepare(
            "UPDATE push_campagnes SET statut = 'envoyee', partie_le = ? WHERE id = ? AND statut = 'programmee'"
        );
        $prise->execute([$horodatage, $id]);
        if ($prise->rowCount() !== 1) {
            continue;
        }

        $uids     = campagneDestinataires($pdo, (string) $c['cible'], $c['cible_valeur'], (int) $c['cree_par']);
        $donnees  = $c['url'] ? ['url' => (string) $c['url']] : [];
        $messages = [];
        foreach ($uids as $uid) {
            $messages[] = [
                'uid' => $uid, 'categorie' => 'annonces', 'cle' => 'annonce:' . $id,
                'titre' => (string) $c['titre'], 'corps' => (string) $c['corps'], 'donnees' => $donnees,
                'voulu' => $maintenant,
            ];
        }

        try {
            $n = pushMettreEnFileLot($pdo, $messages);
        } catch (Throwable $e) {
            // La campagne repasse « programmee » : le passage suivant réessaie,
            // et la clé de la file évite tout doublon.
            $pdo->prepare("UPDATE push_campagnes SET statut = 'programmee', partie_le = NULL WHERE id = ?")->execute([$id]);
            logErreur('Annonce non versée dans la file', $e, ['campagne' => $id]);
            continue;
        }
        // Un test (« Moi seulement ») part tout de suite, même la nuit : la
        // pause de 22 h à 8 h protège le sommeil des étudiants, pas celui de
        // l'administrateur qui vérifie son message.
        if ($c['cible'] === 'moi') {
            $pdo->prepare("UPDATE push_envois SET envoyer_apres = ? WHERE cle = ? AND statut = 'en_attente'")
                ->execute([$horodatage, 'annonce:' . $id]);
        }
        $pdo->prepare('UPDATE push_campagnes SET destinataires = ? WHERE id = ?')->execute([count($uids), $id]);
        $ajoutes += $n;
    }

    return $ajoutes;
}

/** Annule une campagne qui n'est pas encore partie. */
function campagneAnnuler(PDO $pdo, int $id): bool
{
    $stmt = $pdo->prepare("UPDATE push_campagnes SET statut = 'annulee' WHERE id = ? AND statut = 'programmee'");
    $stmt->execute([$id]);

    return $stmt->rowCount() === 1;
}

/**
 * Les dernières campagnes, avec ce qui en est parti.
 *
 * @return list<array<string, mixed>>
 */
function campagnesListe(PDO $pdo, int $limite = 30): array
{
    $stmt = $pdo->query(
        'SELECT c.*, u.prenom AS par_prenom, u.nom AS par_nom
           FROM push_campagnes c
           LEFT JOIN users u ON u.id = c.cree_par
          ORDER BY c.envoyer_le DESC, c.id DESC
          LIMIT ' . max(1, min(200, $limite))
    );
    $campagnes = $stmt ? $stmt->fetchAll(PDO::FETCH_ASSOC) : [];

    $cles = [];
    foreach ($campagnes as $c) {
        if ($c['statut'] === 'envoyee') {
            $cles[] = 'annonce:' . $c['id'];
        }
    }
    $bilan = [];
    if ($cles) {
        $trous = implode(',', array_fill(0, count($cles), '?'));
        $s = $pdo->prepare("SELECT cle, statut, COUNT(*) AS nb FROM push_envois WHERE cle IN ($trous) GROUP BY cle, statut");
        $s->execute($cles);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $l) {
            $bilan[(string) $l['cle']][(string) $l['statut']] = (int) $l['nb'];
        }
    }

    foreach ($campagnes as &$c) {
        $b = $bilan['annonce:' . $c['id']] ?? [];
        $c['recus']      = $b['envoye'] ?? 0;
        $c['en_attente'] = $b['en_attente'] ?? 0;
        $c['ignores']    = ($b['ignore'] ?? 0) + ($b['echec'] ?? 0);
    }
    unset($c);

    return $campagnes;
}

/**
 * Une date saisie dans le formulaire (« 2026-12-24T18:30 », heure de Paris),
 * ou null si elle est vide ou illisible.
 */
function campagneLireDate(string $saisie): ?DateTimeImmutable
{
    $saisie = trim($saisie);
    if ($saisie === '') {
        return null;
    }
    $d = DateTimeImmutable::createFromFormat('!Y-m-d\TH:i', $saisie, campagneParis());

    return $d ?: null;
}

/** L'heure tombe-t-elle la nuit (le message partira alors à 8 h) ? */
function campagneTombeLaNuit(DateTimeImmutable $quand): bool
{
    $h = (int) $quand->setTimezone(campagneParis())->format('G');

    return $h >= PUSH_NUIT_DEBUT || $h < PUSH_NUIT_FIN;
}

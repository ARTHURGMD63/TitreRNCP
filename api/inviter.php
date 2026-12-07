<?php
/**
 * Invitations entre etudiants : envoi, acceptation, refus.
 *
 * L'invitation n'est pas un simple insert : elle doit encore avoir un sens au
 * moment ou la personne l'ouvre. On refuse donc en amont tout ce qui
 * produirait une invitation morte (cible passee ou supprimee, destinataire
 * deja inscrit, doublon) plutot que de laisser l'erreur surgir a
 * l'acceptation, la ou l'invite n'y peut plus rien.
 */
require_once __DIR__ . '/../includes/auth_check.php';
require_once __DIR__ . '/../includes/db.php';
require_once __DIR__ . '/../includes/places.php';
require_once __DIR__ . '/../includes/temps_reel.php';
require_once __DIR__ . '/../includes/culture.php';
require_once __DIR__ . '/../includes/evenements_temps.php';
require_once __DIR__ . '/../includes/evenements_suppression.php';
require_once __DIR__ . '/../includes/age_minimum.php';
require_once __DIR__ . '/../includes/comptes.php';
require_once __DIR__ . '/../includes/sports.php';
require_once __DIR__ . '/../includes/social.php';
require_once __DIR__ . '/../includes/push.php';
header('Content-Type: application/json');

// Ecriture : POST obligatoire, jeton CSRF et origine verifies.
// Voir protegerEcritureApi() dans includes/security.php.
//
// AVANT requireLogin(), comme dans les neuf autres points d'ecriture : c'est
// protegerEcritureApi() qui reconnait le jeton de l'application et remplit la
// session. Dans l'ordre inverse, requireLogin() ne voyait aucune session et
// renvoyait l'application vers la page de connexion du site — l'invitation
// ne partait jamais depuis un telephone.
protegerEcritureApi();
requireLogin();

$data   = json_decode(file_get_contents('php://input'), true) ?: [];
$action = $data['action'] ?? 'send';
$moi    = (int) $_SESSION['user_id'];

/**
 * Titre, quota et remplissage de la cible — null si elle n'existe plus ou est passee.
 *
 * @return array<string, mixed>|null
 */
function cibleValide(PDO $pdo, string $type, int $id): ?array
{
    if ($type === 'event') {
        $stmt = $pdo->prepare(
            "SELECT e.titre, e.quota, e.date_heure, e.age_minimum,
                    (SELECT COUNT(*) FROM inscriptions i
                      WHERE i.evenement_id = e.id AND i.statut != 'annule') AS nb
               FROM evenements e
              WHERE e.id = ? AND " . sqlEvenementNonAnnule('e') . "
                AND " . sqlClotureInscriptions('e') . " > '" . date('Y-m-d H:i:s') . "'
                AND EXISTS (SELECT 1 FROM etablissements et
                             WHERE et.id = e.etablissement_id AND " . sqlEtablissementVisible('et') . ")"
        );
        // Pas pour un BDE dont la validation a été refusée : même règle que
        // l'inscription directe (api/inscrire.php, audit MET-3).
        // Inscriptions closes (clôture de l'établissement ou début, v38) :
        // une invitation n'ouvre pas de porte dérobée.
    } elseif ($type === 'culture') {
        // Une exposition commencée reste une invitation valable jusqu'à sa
        // fermeture : on compare à la fin, pas au début.
        $stmt = $pdo->prepare(
            "SELECT c.titre, c.quota,
                    (SELECT COUNT(*) FROM culture_inscriptions ci WHERE ci.evenement_id = c.id) AS nb
               FROM culture_evenements c
              WHERE c.id = ? AND " . cultureSqlFin('c') . " >= NOW()"
        );
    } else {
        $stmt = $pdo->prepare(
            "SELECT s.titre, s.quota,
                    (SELECT COUNT(*) FROM squad_membres sm WHERE sm.squad_id = s.id) AS nb
               FROM squads s
              WHERE s.id = ? AND s.date_heure >= NOW()"
        );
    }
    $stmt->execute([$id]);
    $ligne = $stmt->fetch();
    return $ligne ?: null;
}

/** Le destinataire participe-t-il deja ? */
function dejaParticipant(PDO $pdo, string $type, int $cibleId, int $userId): bool
{
    if ($type === 'event') {
        $stmt = $pdo->prepare(
            "SELECT COUNT(*) FROM inscriptions
              WHERE evenement_id = ? AND user_id = ? AND statut != 'annule'"
        );
    } elseif ($type === 'culture') {
        $stmt = $pdo->prepare("SELECT COUNT(*) FROM culture_inscriptions WHERE evenement_id = ? AND user_id = ?");
    } else {
        $stmt = $pdo->prepare("SELECT COUNT(*) FROM squad_membres WHERE squad_id = ? AND user_id = ?");
    }
    $stmt->execute([$cibleId, $userId]);
    return (bool) $stmt->fetchColumn();
}

// ─── Envoi ──────────────────────────────────────────────────────────────────
if ($action === 'send') {
    $vers  = (int) ($data['to_user_id'] ?? 0);
    $type  = in_array($data['type'] ?? '', ['event', 'squad', 'culture'], true) ? $data['type'] : null;
    $cible = (int) ($data['target_id'] ?? 0);

    if (!$vers || !$type || !$cible) {
        echo json_encode(['success' => false, 'message' => 'Données manquantes']);
        exit;
    }
    if ($vers === $moi) {
        echo json_encode(['success' => false, 'message' => "Tu ne peux pas t'inviter toi-même"]);
        exit;
    }

    // On n'invite que quelqu'un qu'on suit et qui a accepte : sans cela
    // l'invitation devient un canal de message non sollicite.
    $stmt = $pdo->prepare(
        "SELECT COUNT(*) FROM follows_users
          WHERE follower_id = ? AND followed_id = ? AND statut = 'accepted'"
    );
    $stmt->execute([$moi, $vers]);
    if (!$stmt->fetchColumn()) {
        echo json_encode(['success' => false, 'message' => "Cette personne doit d'abord accepter ton abonnement"]);
        exit;
    }

    $stmt = $pdo->prepare(
        "SELECT COUNT(*) FROM user_blocks
          WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)"
    );
    $stmt->execute([$moi, $vers, $vers, $moi]);
    if ($stmt->fetchColumn()) {
        echo json_encode(['success' => false, 'message' => 'Invitation impossible']);
        exit;
    }

    $infos = cibleValide($pdo, $type, $cible);
    // On n'invite qu'à un squad qu'on voit soi-même (public, le sien, un dont
    // on est membre ou dont on suit le créateur). Sans ce contrôle, n'importe
    // quel identifiant de squad « abonnés seulement » s'envoyait à un ami,
    // dont l'acceptation le faisait entrer et rendait le squad visible
    // (audit IDOR-1).
    if (!$infos || ($type === 'squad' && !squadVisiblePour($pdo, $cible, $moi))) {
        echo json_encode(['success' => false, 'message' => "Cette sortie n'est plus disponible"]);
        exit;
    }
    // remplissage() et non estComplet() : un quota de 0 veut dire « entrée
    // libre », pas « aucune place ».
    if (remplissage((int) $infos['quota'], (int) $infos['nb'])['complet']) {
        echo json_encode(['success' => false, 'message' => "C'est complet, plus de place à offrir"]);
        exit;
    }
    if (dejaParticipant($pdo, $type, $cible, $vers)) {
        echo json_encode(['success' => false, 'message' => 'Cette personne y participe déjà']);
        exit;
    }

    // La table n'avait pas d'index unique : on verifie avant d'ecrire, et la
    // migration v11 ajoute l'index pour les envois concurrents.
    $stmt = $pdo->prepare(
        "SELECT statut FROM invitations
          WHERE from_user_id = ? AND to_user_id = ? AND type = ? AND target_id = ?"
    );
    $stmt->execute([$moi, $vers, $type, $cible]);
    $existante = $stmt->fetchColumn();
    if ($existante === 'pending') {
        echo json_encode(['success' => false, 'message' => 'Invitation déjà envoyée']);
        exit;
    }
    if ($existante === 'declined') {
        echo json_encode(['success' => false, 'message' => 'Invitation déjà déclinée']);
        exit;
    }

    try {
        $pdo->prepare(
            "INSERT INTO invitations (from_user_id, to_user_id, type, target_id) VALUES (?,?,?,?)"
        )->execute([$moi, $vers, $type, $cible]);

        // La pastille de la personne invitee doit s'allumer maintenant, pas
        // au prochain chargement de page : c'est la difference entre une
        // invitation qu'on accepte dans la minute et une qu'on decouvre le
        // lendemain, quand la soiree est passee.
        fluxToucher($pdo, canalUtilisateur($vers));

        // Et une notification sur le téléphone (catégorie « Abonnements et
        // invitations », que la personne peut couper). Une par sortie et
        // par jour : une invitation renvoyée ne sonne pas deux fois.
        [$titrePush, $corpsPush] = pushTexteInvitation(pushPrenomDe($pdo, $moi), (string) ($infos['titre'] ?? ''));
        pushNotifier($pdo, $vers, 'social', "invitation:$moi:$vers:$type:$cible:" . date('Ymd'), $titrePush, $corpsPush, ['url' => '/notifications']);

        echo json_encode(['success' => true, 'message' => 'Invitation envoyée !']);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            echo json_encode(['success' => false, 'message' => 'Invitation déjà envoyée']);
        } else {
            logErreur('Invitation impossible', $e, ['de' => $moi, 'vers' => $vers, 'type' => $type]);
            echo json_encode(['success' => false, 'message' => 'Erreur serveur']);
        }
    }
    exit;
}

// ─── Acceptation ────────────────────────────────────────────────────────────
//
// Même discipline que l'inscription directe (api/inscrire.php) : la sortie
// est verrouillée (FOR UPDATE) le temps de compter les places et d'écrire.
// Sans transaction, deux invités acceptant en même temps la dernière place
// passaient tous les deux.
if ($action === 'accept') {
    $inviteId = (int) ($data['invite_id'] ?? 0);
    $refus = static function (string $message) use ($pdo): never {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        echo json_encode(['success' => false, 'message' => $message]);
        exit;
    };

    try {
        $pdo->beginTransaction();
        $stmt = $pdo->prepare("SELECT * FROM invitations WHERE id = ? AND to_user_id = ? AND statut = 'pending' FOR UPDATE");
        $stmt->execute([$inviteId, $moi]);
        $invite = $stmt->fetch();

        if (!$invite) {
            $refus('Invitation introuvable');
        }

        $cibleId = (int) $invite['target_id'];
        $table   = match ($invite['type']) {
            'event'   => 'evenements',
            'culture' => 'culture_evenements',
            default   => 'squads',
        };
        $pdo->prepare("SELECT id FROM $table WHERE id = ? FOR UPDATE")->execute([$cibleId]);

        $infos = cibleValide($pdo, $invite['type'], $cibleId);
        // Squad : l'invitant doit toujours le voir (il a pu le quitter, ou le
        // créateur l'a bloqué depuis l'envoi), et l'invité ne doit pas être
        // en situation de blocage avec le créateur (audit IDOR-1).
        if ($infos && $invite['type'] === 'squad') {
            $stmt = $pdo->prepare('SELECT createur_id FROM squads WHERE id = ?');
            $stmt->execute([$cibleId]);
            $createur = (int) $stmt->fetchColumn();
            // Ni avec l'un des membres déjà inscrits (audit IDOR-3).
            $stmt = $pdo->prepare('SELECT user_id FROM squad_membres WHERE squad_id = ?');
            $stmt->execute([$cibleId]);
            $membres = $stmt->fetchAll(PDO::FETCH_COLUMN);
            if (!squadVisiblePour($pdo, $cibleId, (int) $invite['from_user_id'])
                || ($createur !== $moi && isBlockedBetween($pdo, $moi, $createur))
                || blocageAvecUnMembre($pdo, $moi, $membres)) {
                $infos = null;
            }
        }
        if (!$infos) {
            // L'invitation n'a plus d'objet : on la referme au lieu de la laisser
            // en attente indefiniment dans le profil.
            $pdo->prepare("UPDATE invitations SET statut = 'declined' WHERE id = ?")->execute([$inviteId]);
            $pdo->commit();
            echo json_encode(['success' => false, 'message' => "Cette sortie n'est plus disponible"]);
            exit;
        }

        $dedans = dejaParticipant($pdo, $invite['type'], $cibleId, $moi);
        if (!$dedans && remplissage((int) $infos['quota'], (int) $infos['nb'])['complet']) {
            $refus("Trop tard, c'est complet");
        }
        // Âge minimum de l'événement (v44) : une invitation n'y fait pas exception.
        if (!$dedans && $invite['type'] === 'event') {
            $stmt = $pdo->prepare('SELECT date_naissance FROM users WHERE id = ?');
            $stmt->execute([$moi]);
            $naissance  = $stmt->fetchColumn();
            $ageMinimum = (int) ($infos['age_minimum'] ?? AGE_MINIMUM_DEFAUT);
            if (!ageMinimumAtteint($naissance !== false ? (string) $naissance : null, (string) $infos['date_heure'], $ageMinimum)) {
                $refus(ageMinimumMessage($ageMinimum));
            }

            // Plafond de pass à venir (ETU-11), compté sous le verrou de la
            // ligne de l'étudiant comme dans api/inscrire.php. Sans lui, se
            // faire inviter à cinquante soirées les réservait toutes
            // (audit MET-3).
            $pdo->prepare('SELECT id FROM users WHERE id = ? FOR UPDATE')->execute([$moi]);
            $stmt = $pdo->prepare(
                "SELECT COUNT(*) FROM inscriptions i
                   JOIN evenements e ON e.id = i.evenement_id
                  WHERE i.user_id = ? AND i.statut = 'inscrit' AND i.evenement_id <> ?
                    AND e.fin_effective >= ?"
            );
            $stmt->execute([$moi, $cibleId, date('Y-m-d H:i:s')]);
            if (inscriptionPlafondAtteint((int) $stmt->fetchColumn())) {
                $refus('Tu as déjà ' . INSCRIPTIONS_A_VENIR_MAX . ' pass à venir : annule-en un pour accepter celui-ci.');
            }
        }

        if (!$dedans) {
            if ($invite['type'] === 'event') {
                // Meme identifiant de pass que l'inscription directe : imprevisible.
                // Un pass annulé garde sa ligne (clé unique) : on la ranime au lieu
                // de buter sur le doublon, sinon l'invité resterait sans pass.
                $pdo->prepare(
                    "INSERT INTO inscriptions (user_id, evenement_id, qr_code, statut) VALUES (?,?,?,'inscrit')
                     ON DUPLICATE KEY UPDATE
                        qr_code    = IF(statut = 'annule', VALUES(qr_code), qr_code),
                        checkin_le = IF(statut = 'annule', NULL, checkin_le),
                        statut     = IF(statut = 'annule', 'inscrit', statut)"
                )->execute([$moi, $cibleId, bin2hex(random_bytes(32))]);

                // L'économie réalisée, comme pour une inscription directe.
                $stmt = $pdo->prepare('SELECT prix_normal, reduction FROM evenements WHERE id = ?');
                $stmt->execute([$cibleId]);
                $prix = $stmt->fetch();
                if ($prix && (float) $prix['prix_normal'] > 0 && (int) $prix['reduction'] > 0) {
                    $pdo->prepare('DELETE FROM economies WHERE user_id = ? AND evenement_id = ?')->execute([$moi, $cibleId]);
                    $pdo->prepare('INSERT INTO economies (user_id, evenement_id, montant, date_economie) VALUES (?, ?, ?, CURDATE())')
                        ->execute([$moi, $cibleId, round((float) $prix['prix_normal'] * (int) $prix['reduction'] / 100, 2)]);
                }
            } elseif ($invite['type'] === 'culture') {
                $pdo->prepare("INSERT IGNORE INTO culture_inscriptions (user_id, evenement_id) VALUES (?,?)")
                    ->execute([$moi, $cibleId]);
            } else {
                $pdo->prepare("INSERT IGNORE INTO squad_membres (squad_id, user_id) VALUES (?,?)")
                    ->execute([$cibleId, $moi]);
            }
        }

        $pdo->prepare("UPDATE invitations SET statut = 'accepted' WHERE id = ?")->execute([$inviteId]);
        $pdo->commit();
    } catch (PDOException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        logErreur("Acceptation d'invitation impossible", $e, ['invitation' => $inviteId, 'user' => $moi]);
        echo json_encode(['success' => false, 'message' => 'Erreur serveur']);
        exit;
    }


    // Trois choses viennent de changer : ma propre pastille, celle de la
    // personne qui m'a invite, et le compteur de la sortie rejointe.
    fluxToucher(
        $pdo,
        canalUtilisateur($moi),
        canalUtilisateur((int) $invite['from_user_id']),
        match ($invite['type']) {
            'event'   => canalEvenement($cibleId),
            'culture' => canalCulture($cibleId),
            default   => canalSquad($cibleId),
        }
    );

    echo json_encode(['success' => true, 'message' => 'Invitation acceptée !']);
    exit;
}

// ─── Refus ──────────────────────────────────────────────────────────────────
if ($action === 'decline') {
    $inviteId = (int) ($data['invite_id'] ?? 0);
    $pdo->prepare("UPDATE invitations SET statut = 'declined' WHERE id = ? AND to_user_id = ? AND statut = 'pending'")
        ->execute([$inviteId, $moi]);

    fluxToucher($pdo, canalUtilisateur($moi));

    echo json_encode(['success' => true]);
    exit;
}

echo json_encode(['success' => false, 'message' => 'Action inconnue']);

<?php
/**
 * GET /api/v1/evenement.php?id=12 — la fiche complete d'une soiree.
 *
 * Reprend les trois lectures de view_event.php : la soiree et son
 * etablissement, les photos du lieu, et les amis qui y vont — avec leur nom et
 * leur avatar cette fois, la ou le fil ne rend que les prenoms.
 */

require_once __DIR__ . '/_socle.php';
require_once __DIR__ . '/../../includes/age_minimum.php';
require_once __DIR__ . '/../../includes/places.php';
require_once __DIR__ . '/../../includes/uploads.php';
require_once __DIR__ . '/../../includes/agregats.php';
require_once __DIR__ . '/../../includes/sponsoring.php';
require_once __DIR__ . '/../../includes/evenements_temps.php';
require_once __DIR__ . '/../../includes/evenements_suppression.php';
require_once __DIR__ . '/../../includes/collaborations.php';
require_once __DIR__ . '/../../includes/comptes.php';
require_once __DIR__ . '/../../includes/inscrits.php';

apiExigerMethode('GET');

$u   = apiEtudiant($pdo);
$uid = (int) $u['id'];
$id  = (int) ($_GET['id'] ?? 0);

if ($id <= 0) {
    apiErreur('Identifiant manquant', 422, 'id_manquant');
}

$stmt = $pdo->prepare("
    SELECT e.*, et.nom AS etablissement_nom, et.ville, et.adresse, et.verification,
           et.type AS etab_type, et.latitude AS etab_latitude, et.longitude AS etab_longitude,
           (SELECT COUNT(*) FROM inscriptions
             WHERE evenement_id = e.id AND statut != 'annule') AS nb_inscrits,
           (SELECT COUNT(*) FROM inscriptions
             WHERE evenement_id = e.id AND user_id = ? AND statut != 'annule') AS deja_inscrit,
           (SELECT COUNT(*) FROM inscriptions
             WHERE evenement_id = e.id AND user_id = ?) AS a_eu_un_pass
      FROM evenements e
      JOIN etablissements et ON et.id = e.etablissement_id
     WHERE e.id = ?
");
$stmt->execute([$uid, $uid, $id]);
$e = $stmt->fetch();

// Un BDE refusé ne montre plus ses soirées (PAY-09), sauf à qui y tient déjà
// un pass : il doit pouvoir le retrouver et l'annuler.
if (!$e || (!etablissementVisible($e) && (int) $e['deja_inscrit'] === 0)) {
    apiErreur('Cette soirée n’existe plus', 404, 'introuvable');
}
// Un événement annulé ne se montre qu'à qui y avait un pass : il apprend
// par la fiche pourquoi son pass a disparu (champ annule plus bas).
if ($e['annule_le'] !== null && (int) $e['a_eu_un_pass'] === 0) {
    apiErreur('Cette soirée n’existe plus', 404, 'introuvable');
}

// Photos du lieu (les pages de la carte, v49, restent sur la fiche du lieu).
$stmt = $pdo->prepare(
    "SELECT fichier, legende FROM etablissement_photos
      WHERE etablissement_id = ? AND categorie = 'lieu' ORDER BY position ASC, id ASC LIMIT 8"
);
$stmt->execute([(int) $e['etablissement_id']]);
$photos = $stmt->fetchAll();
// L'image propre à l'événement (v52), en tête de la galerie. L'en-tête garde
// la photo du lieu.
$galerie = !empty($e['image']) ? array_merge([['fichier' => $e['image'], 'legende' => null]], $photos) : $photos;

// Les amis qui y vont, avec de quoi afficher leur avatar.
$stmt = $pdo->prepare("
    SELECT u.id, u.prenom, u.nom, u.photo
      FROM follows_users fu
      JOIN inscriptions i ON i.user_id = fu.followed_id AND i.statut = 'inscrit'
      JOIN users u        ON u.id = fu.followed_id
     WHERE fu.follower_id = ? AND fu.statut = 'accepted' AND i.evenement_id = ?
");
$stmt->execute([$uid, $id]);
$amis = $stmt->fetchAll();

// Les visages sous la barre des inscrits (includes/inscrits.php).
$apercu = inscritsApercu($pdo, $uid, [$id])[$id] ?? ['personnes' => [], 'visibles' => 0];

$stmt = $pdo->prepare('SELECT date_naissance FROM users WHERE id = ?');
$stmt->execute([$uid]);
$maNaissance = ($n = $stmt->fetchColumn()) ? (string) $n : null;

$notes    = notesEtablissements($pdo);
$note     = $notes[(int) $e['etablissement_id']] ?? null;
$quota    = (int) ($e['quota'] ?? 0);
$inscrits = (int) $e['nb_inscrits'];

// Une soiree flash dont l'echeance est passee n'est plus flash : le web fait
// le meme calcul avant d'afficher son compte a rebours.
$flashEncours = (bool) $e['is_flash']
    && $e['flash_expiry'] !== null
    && strtotime((string) $e['flash_expiry']) > time();

apiReponse([
    'success'   => true,
    'evenement' => [
        'id'            => (int) $e['id'],
        'titre'         => (string) $e['titre'],
        'description'   => (string) ($e['description'] ?? ''),
        'type'          => (string) ($e['type'] ?? ''),
        'style_musique' => $e['style_musique'] !== null ? (string) $e['style_musique'] : null,
        // Événement d'un club (type 'sport', v28) : discipline et format.
        'sport'         => isset($e['sport']) && $e['sport'] !== null ? (string) $e['sport'] : null,
        'format'        => isset($e['format']) && $e['format'] !== null ? (string) $e['format'] : null,
        'date_heure'    => (string) $e['date_heure'],
        'date_fin'      => !empty($e['date_fin']) ? (string) $e['date_fin'] : null,
        // Clôture des inscriptions (v38) : celle de l'établissement si elle
        // précède le début, sinon le début. `inscriptions_ouvertes` porte la
        // règle pour que l'application n'ait pas à la refaire.
        'inscriptions_jusqu_au' => evenementClotureInscriptions((string) $e['date_heure'], $e['inscriptions_jusqu_au'] ?? null),
        'cloture_anticipee'     => evenementClotureInscriptions((string) $e['date_heure'], $e['inscriptions_jusqu_au'] ?? null) !== (string) $e['date_heure'],
        'inscriptions_ouvertes' => evenementInscriptionsOuvertes((string) $e['date_heure'], $e['inscriptions_jusqu_au'] ?? null),
        // Âge minimum (v44) et, pour cet étudiant, s'il l'aura le jour J :
        // l'application remplace alors le bouton d'inscription.
        'age_minimum'   => (int) ($e['age_minimum'] ?? AGE_MINIMUM_DEFAUT),
        'age_autorise'  => ageMinimumAtteint($maNaissance, (string) $e['date_heure'], (int) ($e['age_minimum'] ?? AGE_MINIMUM_DEFAUT)),
        'lieu'          => (string) ($e['lieu'] ?? ''),

        'etablissement' => [
            'id'      => (int) $e['etablissement_id'],
            'nom'     => (string) $e['etablissement_nom'],
            'type'    => (string) ($e['etab_type'] ?? ''),
            'ville'   => (string) ($e['ville'] ?? ''),
            'adresse' => (string) ($e['adresse'] ?? ''),
            'note'    => $note !== null ? round((float) $note['note'], 1) : null,
            'nb_avis' => (int) ($note['nb'] ?? 0),
            'latitude'  => $e['etab_latitude'] !== null ? (float) $e['etab_latitude'] : null,
            'longitude' => $e['etab_longitude'] !== null ? (float) $e['etab_longitude'] : null,
            // La photo ronde de l'en-tête de la fiche : la première photo du
            // lieu, en miniature (null sans photo).
            'couverture' => $photos ? apiUrlAbsolue(venuePhotoMiniUrl((string) $photos[0]['fichier'])) : null,
        ],

        // Les établissements qui co-organisent (v39), une fois l'invitation acceptée.
        'collaborateurs' => collaborationsPourApi(collaborationsDe($pdo, [(int) $e['id']]), (int) $e['id']),

        'places' => [
            'quota'       => $quota,
            'inscrits'    => $inscrits,
            'restantes'   => remplissage($quota, $inscrits)['restantes'],
            'complet'     => remplissage($quota, $inscrits)['complet'],
            'pourcentage' => $quota > 0 ? (int) round($inscrits / $quota * 100) : null,
        ],

        'inscrits_apercu' => [
            'personnes' => array_map(static fn (array $p): array => [
                'id'        => $p['id'],
                'prenom'    => $p['prenom'],
                'photo_url' => apiPhotoUrl($p['photo']),
            ], $apercu['personnes']),
            'visibles' => $apercu['visibles'],
        ],

        'reduction'    => $e['reduction'] !== null ? (int) $e['reduction'] : null,
        'prix_normal'  => $e['prix_normal'] !== null ? (float) $e['prix_normal'] : null,
        'is_gratuit'   => (bool) ($e['is_gratuit'] ?? false),
        'is_flash'     => $flashEncours,
        'flash_expiry' => $e['flash_expiry'] !== null ? (string) $e['flash_expiry'] : null,
        'deja_inscrit' => ((int) $e['deja_inscrit']) > 0,
        // Annulé par l'établissement ou l'équipe : la fiche le dit, le
        // bouton d'inscription disparaît (api/inscrire.php refuse de toute façon).
        'annule'       => $e['annule_le'] !== null,
        'annule_motif' => $e['annule_motif'] !== null ? (string) $e['annule_motif'] : null,
        // La mention reste sur la fiche comme sur le web : un contenu payé
        // s'annonce partout où il est lu.
        'sponsorise'   => sponsoringActif($e),

        'photos' => array_map(
            static fn (array $p): array => [
                'url'     => apiUrlAbsolue(venuePhotoUrl((string) $p['fichier'])),
                'legende' => $p['legende'] !== null ? (string) $p['legende'] : null,
            ],
            $galerie
        ),

        'amis' => array_map(
            static fn (array $a): array => [
                'id'        => (int) $a['id'],
                'prenom'    => (string) $a['prenom'],
                'nom'       => (string) $a['nom'],
                'photo_url' => !empty($a['photo']) ? avatarUrlAbsolue((string) $a['photo']) : null,
            ],
            $amis
        ),
    ],
]);

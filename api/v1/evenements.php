<?php
/**
 * GET /api/v1/evenements.php — le fil des soirees a venir.
 *
 * Parametres, tous optionnels et repris tels quels du hub web :
 *
 *   ?type=all|pour-moi|bar|boite|resto   « pour-moi » = les lieux suivis et
 *                                        les soirees ou des amis vont
 *   ?type=sport[&discipline=padel]       les evenements de club (espace
 *                                        Clubs de l'onglet Sport)
 *   ?ambiance=rock|italien|…             theme du bar ou cuisine du resto (v48)
 *   ?musique=techno|house|…              style exact, voir musique.php
 *   ?q=…                                 recherche texte (titre, lieu, etablissement)
 *   ?pe=2                                page (voir ci-dessous)
 *
 * LA PAGINATION EST CUMULATIVE, ce n'est pas une etourderie : le hub web
 * fonctionne en « voir plus », donc la page 2 renvoie les pages 1 ET 2. Cela
 * tombe bien pour un defilement infini — l'application remplace sa liste par
 * la reponse complete au lieu d'y concatener une tranche, et n'a donc jamais
 * de doublon ni de trou si une soiree est creee entre deux appels. En
 * contrepartie, la reponse grossit page apres page.
 *
 *   ?tranche=1   la page demandee SEULE (decalage) : l'application l'ajoute
 *                a la suite et ecarte les doublons par identifiant. C'est ce
 *                qu'utilise l'application depuis 2026-12 ; la forme cumulee
 *                reste servie aux versions deja installees.
 *
 * Aucune requete n'est ecrite ici : la couche donnees vit dans
 * includes/hub.php depuis le decoupage d'explore.php, et c'est exactement ce
 * qui permet aujourd'hui de servir le meme fil en JSON sans dupliquer dix
 * requetes — ni risquer que la version mobile et la version web divergent.
 */

require_once __DIR__ . '/_socle.php';
require_once __DIR__ . '/../../includes/age_minimum.php';
require_once __DIR__ . '/../../includes/evenements_temps.php';
require_once __DIR__ . '/../../includes/places.php';
require_once __DIR__ . '/../../includes/hub.php';
require_once __DIR__ . '/../../includes/musique.php';
require_once __DIR__ . '/../../includes/evenements_photos.php';
require_once __DIR__ . '/../../includes/uploads.php';
require_once __DIR__ . '/../../includes/collaborations.php';
require_once __DIR__ . '/../../includes/inscrits.php';
require_once __DIR__ . '/../../includes/ambiances.php';

apiExigerMethode('GET');

$u   = apiEtudiant($pdo);
$uid = (int) $u['id'];

$criteres     = hubCriteres($_GET);
$etabsSuivis  = hubEtablissementsSuivis($pdo, $uid);
$amisParEvent = hubAmisParEvenement($pdo, $uid);

// La date de naissance : la carte sait si l'étudiant a l'âge demandé.
$stmt = $pdo->prepare('SELECT date_naissance FROM users WHERE id = ?');
$stmt->execute([$uid]);
$maNaissance = ($n = $stmt->fetchColumn()) ? (string) $n : null;

// Une soirée commencée reste dans le fil, et en tête, tant qu'elle n'est pas
// terminée (evenements_temps.php : date_fin si saisie, sinon la fenêtre par
// défaut) — la même définition que celle qui autorise à y poster une photo.
$resultat = hubEvenements($pdo, $uid, $criteres, $etabsSuivis, $amisParEvent);

// Les établissements qui co-organisent (v39), en une requête pour tout le fil.
$collaborations = collaborationsDe($pdo, array_map(static fn (array $e): int => (int) $e['id'], $resultat['evenements']));

// Les visages sous la barre des inscrits (includes/inscrits.php), en une
// requête pour toute la tranche.
$apercus = inscritsApercu($pdo, $uid, array_map(static fn (array $e): int => (int) $e['id'], $resultat['evenements']));

/**
 * Met un evenement en forme pour l'application.
 *
 * Le gabarit web recevait la ligne SQL brute et se debrouillait. Une API ne
 * peut pas : les types y sont significatifs — `18` et `"18"` ne se comparent
 * pas pareil en JavaScript, et `0` n'est pas `false` pour un decodeur strict
 * comme celui de Swift. Tout est donc converti explicitement.
 *
 * @param array<string,mixed> $e
 * @param array<int,array{prenoms:list<string>,nb:int,personnes?:list<array{id:int,prenom:string,photo:?string}>}> $amis tel que le rend
 *        hubAmisParEvenement() : les prenoms deja agreges, et leur nombre.
 * @return array<string,mixed>
 * @param list<int> $etabsSuivis
 * @param array<int, list<array<string, mixed>>> $collaborations tel que le rend collaborationsDe()
 * @param array<int, array{personnes: list<array{id:int, prenom:string, photo:?string}>, visibles:int}> $apercus tel que le rend inscritsApercu()
 */
function apiEvenement(array $e, array $amis, array $etabsSuivis, array $collaborations = [], ?string $maNaissance = null, array $apercus = []): array
{
    $id      = (int) $e['id'];
    $quota   = (int) ($e['quota'] ?? 0);
    $inscrits = (int) ($e['nb_inscrits'] ?? 0);

    return [
        'id'          => $id,
        'titre'       => (string) $e['titre'],
        'description' => (string) ($e['description'] ?? ''),
        'type'        => (string) ($e['type'] ?? ''),
        'style_musique' => $e['style_musique'] !== null ? (string) $e['style_musique'] : null,
        // Evenement de club (type sport) : discipline et format.
        'sport'       => isset($e['sport']) && $e['sport'] !== null ? (string) $e['sport'] : null,
        'format'      => isset($e['format']) && $e['format'] !== null ? (string) $e['format'] : null,
        'date_heure'  => (string) $e['date_heure'],
        'date_fin'    => !empty($e['date_fin']) ? (string) $e['date_fin'] : null,
        // La fin retenue par le serveur (date_fin, sinon la fenêtre par
        // défaut) : l'application bascule « En cours » sans refaire la règle.
        'fin_effective' => date('Y-m-d H:i:s', (int) evenementFinEffective((string) $e['date_heure'], $e['date_fin'] ?? null)),
        'inscriptions_jusqu_au' => evenementClotureInscriptions((string) $e['date_heure'], $e['inscriptions_jusqu_au'] ?? null),
        'cloture_anticipee'     => evenementClotureInscriptions((string) $e['date_heure'], $e['inscriptions_jusqu_au'] ?? null) !== (string) $e['date_heure'],
        // Âge minimum fixé par l'établissement (v44), 18 par défaut.
        'age_minimum' => (int) ($e['age_minimum'] ?? 18),
        // Comme la fiche (evenement.php) : la carte du fil désactive son
        // bouton au lieu de laisser le serveur refuser l'inscription.
        'age_autorise' => ageMinimumAtteint($maNaissance, (string) $e['date_heure'], (int) ($e['age_minimum'] ?? AGE_MINIMUM_DEFAUT)),
        'inscriptions_ouvertes' => evenementInscriptionsOuvertes((string) $e['date_heure'], $e['inscriptions_jusqu_au'] ?? null),
        'lieu'        => (string) ($e['lieu'] ?? ''),

        'etablissement' => [
            'id'      => (int) ($e['etab_id'] ?? $e['etablissement_id']),
            'nom'     => (string) ($e['etablissement_nom'] ?? ''),
            'type'    => (string) ($e['etab_type'] ?? ''),
            // Thème du bar ou cuisine du resto (v48), null s'il n'est pas choisi.
            'ambiance' => !empty($e['etab_ambiance']) ? (string) $e['etab_ambiance'] : null,
            'ville'   => (string) ($e['ville'] ?? ''),
            'note'    => $e['etab_note'] !== null ? round((float) $e['etab_note'], 1) : null,
            'nb_avis' => (int) ($e['etab_nb_avis'] ?? 0),
            // Position sur la carte interactive (migration v25) : absente tant
            // que le partenaire n'a rien réglé et que le géocodage n'a pas
            // abouti — l'événement reste listé, simplement pas sur la carte.
            'latitude'  => $e['etab_latitude'] !== null ? (float) $e['etab_latitude'] : null,
            'longitude' => $e['etab_longitude'] !== null ? (float) $e['etab_longitude'] : null,
            // La photo de couverture du lieu (position 0, choisie dans
            // l'espace pro) : le haut de la carte du hub. null sans photo.
            // L'image propre à l'événement (v52) passe devant.
            'couverture' => !empty($e['etab_couverture']) ? apiUrlAbsolue(venuePhotoMiniUrl((string) $e['etab_couverture'])) : null,
            // Etat du bouton « + SUIVRE » de la carte. Calcule ici : sans lui,
            // l'application devrait charger la liste des lieux suivis a part
            // puis la croiser elle-meme, pour une information que le serveur a
            // deja sous la main.
            'suivi'   => in_array((int) ($e['etab_id'] ?? $e['etablissement_id']), $etabsSuivis, true),
        ],

        // « avec … » sur la carte : les établissements qui ont accepté de
        // co-organiser (v39). Jamais une invitation encore sans réponse.
        'collaborateurs' => collaborationsPourApi($collaborations, $id),

        'places' => [
            'quota'     => $quota,
            'inscrits'  => $inscrits,
            // Calcule ici plutot que dans l'application : la regle « complet »
            // doit etre la meme partout, et une soiree sans quota n'est pas
            // une soiree a zero place.
            'restantes' => remplissage($quota, $inscrits)['restantes'],
            'complet'   => remplissage($quota, $inscrits)['complet'],
        ],

        // Les premiers inscrits visibles, sous la barre des inscrits.
        'inscrits_apercu' => apiInscritsApercu($apercus[$id] ?? null),

        'reduction'    => $e['reduction'] !== null ? (int) $e['reduction'] : null,
        'prix_normal'  => $e['prix_normal'] !== null ? (float) $e['prix_normal'] : null,
        'is_gratuit'   => (bool) ($e['is_gratuit'] ?? false),
        'is_flash'     => (bool) ($e['is_flash'] ?? false),
        'flash_expiry' => $e['flash_expiry'] !== null ? (string) $e['flash_expiry'] : null,
        'sponsorise'   => (bool) ($e['sponso_actif'] ?? false),
        'deja_inscrit' => (bool) ($e['deja_inscrit'] ?? false),
        'en_cours'     => (bool) ($e['en_cours_calc'] ?? false),

        // « Hugo et Maxime y vont » : l'argument le plus fort de la carte.
        // hubAmisParEvenement() agrege les prenoms en base (GROUP_CONCAT) et
        // rend ['prenoms' => [...], 'nb' => n] — le compte separement, parce
        // que la carte en affiche trois et annonce « et 4 autres ».
        'amis' => [
            'prenoms' => array_values($amis[$id]['prenoms'] ?? []),
            'nb'      => (int) ($amis[$id]['nb'] ?? 0),
            // Les trois premiers, avec leur photo : les avatars de la carte.
            'personnes' => array_map(static fn (array $p): array => [
                'id'        => $p['id'],
                'prenom'    => $p['prenom'],
                'photo_url' => apiPhotoUrl($p['photo']),
            ], $amis[$id]['personnes'] ?? []),
        ],
    ];
}

/**
 * L'aperçu des inscrits au format de l'application.
 *
 * @param array{personnes: list<array{id:int, prenom:string, photo:?string}>, visibles:int}|null $a
 * @return array{personnes: list<array{id:int, prenom:string, photo_url:?string}>, visibles:int}
 */
function apiInscritsApercu(?array $a): array
{
    return [
        'personnes' => array_map(static fn (array $p): array => [
            'id'        => $p['id'],
            'prenom'    => $p['prenom'],
            'photo_url' => apiPhotoUrl($p['photo']),
        ], $a['personnes'] ?? []),
        'visibles' => (int) ($a['visibles'] ?? 0),
    ];
}

apiReponse([
    'success'    => true,
    'evenements' => array_map(
        static fn (array $e): array => apiEvenement($e, $amisParEvent, $etabsSuivis, $collaborations, $maNaissance, $apercus),
        $resultat['evenements']
    ),
    'pagination' => [
        'page'      => $criteres['page_evenements'],
        // `reste` dit s'il existe une page suivante sans avoir eu a compter
        // toute la table : hubEvenements demande une ligne de plus que ce
        // qu'il rend, et regarde si elle est venue.
        'a_suivre'  => (bool) $resultat['reste'],
        // Annonce explicitement a l'application que la page suivante contient
        // aussi celle-ci : sans ce drapeau, elle concatenerait et afficherait
        // chaque soiree deux fois.
        // Avec ?tranche=1, la page est rendue seule et l'application
        // l'ajoute a la suite.
        'cumulative' => !$criteres['tranche_evenements'],
    ],
    'filtres' => [
        'type'    => $criteres['type'],
        'musique' => $criteres['musique'],
        'ambiance' => $criteres['ambiance'],
        // Les filtres propres à chaque type de lieu (retour du 4 décembre
        // 2026) : thèmes de bar et cuisines, catalogue includes/ambiances.php.
        'themes_bar' => ambiancesPourApi(themesBar()),
        'types_resto' => ambiancesPourApi(typesResto()),
        // Le catalogue vient de musique.php, source unique partagee avec le
        // web : un style ajoute la-bas apparait dans l'application sans
        // qu'une seule ligne ne change ici.
        'styles_musique' => array_map(
            static fn (string $code, string $libelle): array => ['code' => $code, 'libelle' => $libelle],
            array_keys(stylesMusique()),
            array_values(stylesMusique())
        ),
    ],
]);

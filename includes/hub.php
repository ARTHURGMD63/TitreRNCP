<?php
/**
 * Le hub étudiant — la couche données.
 *
 * Pourquoi ce fichier existe. explore.php faisait 1 051 lignes : quatre cents
 * de construction de requêtes, six cents de gabarit, et rien entre les deux.
 * C'était le fichier le plus complexe de l'application — dix requêtes, deux
 * classements par affinité, deux paginations — et le seul qu'aucun test ne
 * pouvait atteindre, puisque le lire exécutait aussi son HTML.
 *
 * Le découpage ne déplace pas le problème, il le rend vérifiable :
 *
 *   • hubCriteres() traduit $_GET en intentions validées. C'est du calcul
 *     pur, sans base ni session : c'est là que se testent les cas tordus
 *     — page négative, style de musique inventé, filtre « comme moi » sans
 *     aucun goût déclaré (voir tests/Unit/HubTest.php).
 *   • hubAnnuaire() et hubEvenements() rendent chacune un tableau complet,
 *     que le gabarit se contente de parcourir. Aucune requête ne part plus
 *     depuis le gabarit.
 *
 * Ce qui n'a PAS changé : les requêtes elles-mêmes, et ce qu'elles coûtent.
 * Le travail de montée en charge — classement et découpage côté base,
 * LIMIT n+1 à la place de COUNT(*), agrégats mis en cache — est repris tel
 * quel, commentaires compris. Un découpage qui se paierait en performance
 * n'aurait aucun intérêt.
 */

require_once __DIR__ . '/interets.php';
require_once __DIR__ . '/social.php';
require_once __DIR__ . '/musique.php';
require_once __DIR__ . '/ambiances.php';
require_once __DIR__ . '/sports.php';
require_once __DIR__ . '/agregats.php';
require_once __DIR__ . '/cache.php';
require_once __DIR__ . '/evenements_temps.php';
require_once __DIR__ . '/comptes.php';
require_once __DIR__ . '/evenements_suppression.php';

/**
 * Valeur réservée du filtre d'intérêt : « les gens qui aiment ce que j'aime »,
 * par opposition à « les gens qui aiment X ». Aucun intérêt du catalogue ne
 * porte ce nom.
 */
const FILTRE_MES_INTERETS = '__moi__';

/** Profils affichés par palier de « voir plus ». */
const HUB_PROFILS_PAR_PAGE = 24;

/** Soirées affichées par palier de « voir plus ». */
const HUB_EVENEMENTS_PAR_PAGE = 24;

/**
 * Durée, en secondes, pendant laquelle la liste commune des soirées ouvertes
 * (hubEvenements) sert sans être relue. Une soirée créée, complète ou close
 * met au plus ce temps à changer dans le fil ; l'inscription, elle, revérifie
 * tout au moment de réserver.
 */
const HUB_FIL_TTL = 15;

/**
 * Traduit les paramètres d'URL en critères validés.
 *
 * Tout ce qui vient de l'extérieur est ramené ici à une valeur sûre, une
 * seule fois, plutôt que d'être revérifié — ou oublié — à chaque usage.
 * Un style de musique inconnu (lien périmé, URL bricolée) ne filtre rien
 * plutôt que de rendre une page vide qu'on prendrait pour « aucune soirée
 * ce soir ».
 *
 * @param array<string,mixed> $get typiquement $_GET
 * @return array{vue:string, type:string, musique:string, ambiance:string, discipline:string, q:string,
 *               statut:string, tri:string,
 *               ecole:string, interet:string, comme_moi:bool,
 *               page_profils:int, page_evenements:int, tranche_evenements:bool, tranche_profils:bool}
 */
function hubCriteres(array $get): array
{
    $musique = is_string($get['musique'] ?? null) ? $get['musique'] : '';
    $ambiance = is_string($get['ambiance'] ?? null) ? $get['ambiance'] : '';
    $interet = trim(is_string($get['interest'] ?? null) ? $get['interest'] : '');

    // Deux vues seulement : une valeur inconnue retombe sur les soirées,
    // qui est la page d'accueil de l'application.
    $vue = ($get['view'] ?? 'events') === 'people' ? 'people' : 'events';

    return [
        'vue'             => $vue,
        'type'            => is_string($get['type'] ?? null) ? $get['type'] : 'all',
        'musique'         => styleMusiqueValide($musique) ? $musique : '',
        // Thème de bar ou cuisine de resto (v48) ; inconnu, il ne filtre rien.
        'ambiance'        => ambianceValide($ambiance) ? $ambiance : '',
        // La discipline des événements de club (?type=sport&discipline=padel).
        'discipline'      => is_string($get['discipline'] ?? null) && sportValide($get['discipline']) ? $get['discipline'] : '',
        'q'               => trim(is_string($get['q'] ?? null) ? $get['q'] : ''),
        // Le statut d'une soirée (?statut=en_cours|flash|une) : celles qui
        // ont commencé, les offres flash encore valables, les mises en avant
        // payées. Inconnu, il ne filtre rien.
        'statut'          => in_array($get['statut'] ?? null, HUB_STATUTS, true) ? (string) $get['statut'] : '',
        // ?tri=date : par date seule, sans le classement du fil (en cours,
        // mises en avant, flash d'abord).
        'tri'             => ($get['tri'] ?? '') === 'date' ? 'date' : '',
        'ecole'           => trim(is_string($get['ecole'] ?? null) ? $get['ecole'] : ''),
        // `interet` garde la valeur réservée telle quelle plutôt que de la
        // vider quand `comme_moi` est vrai. Ce n'est pas une redondance :
        // « un filtre d'intérêt est actif » et « lequel » sont deux questions
        // différentes, et c'est la première qui décide de masquer les
        // suggestions d'abonnement. Les vider ici les faisait réapparaître
        // sur « comme moi », où elles n'ont rien à faire : la liste entière
        // est déjà filtrée sur les goûts communs.
        'interet'         => $interet,
        'comme_moi'       => $interet === FILTRE_MES_INTERETS,
        // max(1, …) : « ?p=-3 » ou « ?p=abc » ne doit pas produire un LIMIT
        // négatif, qui est une erreur SQL et non une page vide.
        // min(20, …) : « Voir plus » rallonge la liste depuis le début, et
        // « ?pe=1000 » demandait 24 000 lignes d'un coup — de quoi occuper un
        // processus PHP et la base pour une seule requête.
        'page_profils'    => min(20, max(1, (int) ($get['p'] ?? 1))),
        'page_evenements' => min(20, max(1, (int) ($get['pe'] ?? 1))),
        // « tranche=1 » : la page demandée seule, et non toutes celles qui
        // la précèdent. L'application la colle à la suite de ce qu'elle a
        // déjà ; sans le paramètre, l'ancien comportement (liste cumulée)
        // reste servi aux versions installées qui l'attendent.
        'tranche_evenements' => ($get['tranche'] ?? '') === '1',
        // Même chose pour l'annuaire (?p=N&tranche=1).
        'tranche_profils'    => ($get['tranche'] ?? '') === '1',
    ];
}

/** Les statuts qu'on peut demander au fil (?statut=). */
const HUB_STATUTS = ['en_cours', 'flash', 'une'];

/**
 * Les personnes que l'utilisateur suit — alimente la fenêtre d'invitation.
 *
 * @return list<array<string,mixed>>
 */
function hubAbonnements(PDO $pdo, int $uid): array
{
    $stmt = $pdo->prepare(
        "SELECT u.id, u.prenom, u.nom, u.photo
           FROM follows_users f
           JOIN users u ON u.id = f.followed_id
          WHERE f.follower_id = ? AND f.statut = 'accepted' AND u.type = 'etudiant'"
    );
    $stmt->execute([$uid]);

    return $stmt->fetchAll();
}

/**
 * Les établissements suivis, par identifiant.
 *
 * @return list<int>
 */
function hubEtablissementsSuivis(PDO $pdo, int $uid): array
{
    $stmt = $pdo->prepare("SELECT etablissement_id FROM follows_etablissements WHERE user_id = ?");
    $stmt->execute([$uid]);

    return array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN));
}

/**
 * Qui, parmi les personnes suivies, va à quelle soirée.
 *
 * Une seule requête groupée pour tout le fil : la même information par carte
 * aurait coûté une requête par événement affiché. Les amis déjà entrés
 * (statut « checkin ») comptent aussi : ils y sont, justement.
 *
 * `personnes` porte les trois premiers (id, prénom, fichier photo) pour les
 * avatars des cartes ; `prenoms` reste pour les clients plus anciens.
 *
 * @return array<int,array{prenoms:list<string>,nb:int,personnes:list<array{id:int,prenom:string,photo:?string}>}>
 */
function hubAmisParEvenement(PDO $pdo, int $uid): array
{
    $stmt = $pdo->prepare("
        SELECT i.evenement_id, u.id, u.prenom, u.photo
          FROM follows_users fu
          JOIN inscriptions i ON i.user_id = fu.followed_id AND i.statut IN ('inscrit', 'checkin')
          JOIN evenements e ON e.id = i.evenement_id AND e.fin_effective >= ?
          JOIN users u ON u.id = fu.followed_id
         WHERE fu.follower_id = ? AND fu.statut = 'accepted'
         ORDER BY i.evenement_id, i.created_at
    ");
    // Seules les soirées pas encore terminées : le fil n'affiche rien d'autre,
    // et sans ce filtre la requête relisait tout l'historique des amis.
    $stmt->execute([date('Y-m-d H:i:s'), $uid]);

    $par = [];
    foreach ($stmt->fetchAll() as $ligne) {
        $id = (int) $ligne['evenement_id'];
        $par[$id] ??= ['prenoms' => [], 'nb' => 0, 'personnes' => []];
        $par[$id]['prenoms'][] = (string) $ligne['prenom'];
        $par[$id]['nb']++;
        if (count($par[$id]['personnes']) < 3) {
            $photo = $ligne['photo'] ?? null;
            $par[$id]['personnes'][] = [
                'id'     => (int) $ligne['id'],
                'prenom' => (string) $ligne['prenom'],
                'photo'  => $photo !== null && $photo !== '' ? (string) $photo : null,
            ];
        }
    }

    return $par;
}

/** Durée de vie d'un annuaire en cache, en secondes. */
const HUB_ANNUAIRE_TTL = 45;

/**
 * Le « numéro de version » de l'annuaire d'une personne : il fait partie de
 * la clé de cache, si bien qu'en changer rend tous ses annuaires périmés d'un
 * coup, sans avoir à les énumérer.
 */
function hubAnnuaireVersion(int $uid): string
{
    return (string) cacheGet('annuaire_version_' . $uid, '0');
}

/**
 * Rend périmés les annuaires en cache d'une personne.
 *
 * À appeler quand une écriture change ce QU'ELLE voit : elle suit ou cesse de
 * suivre quelqu'un, bloque ou débloque, change ses goûts ou son école. Ce
 * que fait un tiers (une inscription, une squad) n'est pas suivi : l'annuaire
 * se met à jour de lui-même au bout de HUB_ANNUAIRE_TTL secondes.
 */
function hubAnnuaireOublier(int $uid): void
{
    cacheSet('annuaire_version_' . $uid, bin2hex(random_bytes(4)), 86400);
}

/**
 * hubAnnuaire() derrière un cache court, propre à chaque personne.
 *
 * Le classement par affinité parcourt tout l'annuaire : c'est la requête la
 * plus chère de l'application, et la même personne la redemande à chaque
 * retour sur l'onglet. Le résultat dépend de qui regarde (goûts, abonnements,
 * blocages), donc la clé contient son identifiant — jamais de partage entre
 * deux comptes.
 *
 * Pas de cache pour une recherche libre : le texte tapé varie à l'infini, ce
 * ne serait que du remplissage qui n'est jamais relu.
 *
 * @param array{id:?int,ecole:string} $utilisateur
 * @param array<string,mixed>         $criteres
 * @return array<string,mixed> comme hubAnnuaire()
 */
function hubAnnuaireEnCache(PDO $pdo, array $utilisateur, array $criteres): array
{
    if ((string) $criteres['q'] !== '') {
        return hubAnnuaire($pdo, $utilisateur, $criteres);
    }

    $uid = (int) $utilisateur['id'];
    $cle = 'annuaire_' . $uid . '_' . hubAnnuaireVersion($uid) . '_' . md5(json_encode([
        $utilisateur['ecole'] ?? '',
        $criteres['ecole'], $criteres['interet'], $criteres['comme_moi'], $criteres['page_profils'],
        $criteres['tranche_profils'] ?? false,
    ], JSON_THROW_ON_ERROR));

    return cacheRemember($cle, HUB_ANNUAIRE_TTL, static fn(): array => hubAnnuaire($pdo, $utilisateur, $criteres));
}

/** Durée de vie, en secondes, de la liste précalculée de l'annuaire. */
const HUB_ANNUAIRE_BASE_TTL = 60;

/**
 * Une chaîne ramenée à ce que compare la collation de la base
 * (utf8mb4_…_ai_ci) : sans casse ni accent, sans espace autour.
 */
function hubTexteComparable(string $texte): string
{
    $texte = mb_strtolower(trim($texte));
    if (class_exists('Normalizer')) {
        $decompose = Normalizer::normalize($texte, Normalizer::FORM_D);
        if (is_string($decompose)) {
            $texte = (string) preg_replace('/\p{Mn}/u', '', $decompose);
        }
    }

    return $texte;
}

/**
 * La liste précalculée de l'annuaire, commune à tous les visiteurs : chaque
 * étudiant, du plus récent au plus ancien, avec son école et ses intérêts
 * rangés en masque de bits.
 *
 * Le classement par affinité ne dépend que de cela et de quelques ensembles
 * propres au visiteur (blocages, abonnements, squads). Le calculer en PHP
 * sur cette liste remplace les deux balayages de toute la table users que
 * faisait chaque ouverture de l'onglet Personnes (38 ms et 20 ms pour
 * 10 000 étudiants, mesure du 2026-12-11). Une inscription ou un changement
 * de goûts y entre au bout de HUB_ANNUAIRE_BASE_TTL secondes au plus.
 *
 * null si les intérêts différents dépassent ce qu'un entier peut porter :
 * l'annuaire retombe alors sur le classement en SQL.
 *
 * @return array{bits: array<string,int>, ecoles: list<?string>, id: string, ecole: string, masque: string}|null
 */
function hubAnnuaireBase(PDO $pdo): ?array
{
    $base = cacheRemember('annuaire_base_v1', HUB_ANNUAIRE_BASE_TTL, static function () use ($pdo): array {
        $bits = [];
        $masques = [];
        foreach ($pdo->query('SELECT user_id, interet FROM user_interets')->fetchAll(PDO::FETCH_NUM) as [$id, $interet]) {
            $cle = hubTexteComparable((string) $interet);
            if (!isset($bits[$cle])) {
                if (count($bits) >= 62) {
                    return ['trop' => true];
                }
                $bits[$cle] = 1 << count($bits);
            }
            $masques[(int) $id] = ($masques[(int) $id] ?? 0) | $bits[$cle];
        }

        // Trois colonnes en chaînes binaires plutôt qu'un tableau de dix mille
        // petits tableaux : relire le cache revient alors à copier trois
        // chaînes, au lieu de reconstruire chaque ligne (11 ms de moins pour
        // 10 000 étudiants).
        $ids = $ecolesIdx = $masquesCol = [];
        $ecoles = [null];
        $indexEcole = [];
        foreach ($pdo->query("SELECT id, ecole FROM users WHERE type = 'etudiant' ORDER BY created_at DESC, id DESC")->fetchAll(PDO::FETCH_NUM) as [$id, $ecole]) {
            $id = (int) $id;
            if ($ecole === null) {
                $e = 0;
            } else {
                $cle = hubTexteComparable((string) $ecole);
                $e = $indexEcole[$cle] ??= count($ecoles);
                $ecoles[$e] = $cle;
            }
            $ids[] = $id;
            $ecolesIdx[] = $e;
            $masquesCol[] = $masques[$id] ?? 0;
        }

        return [
            'bits'   => $bits,
            'ecoles' => $ecoles,
            'id'     => pack('N*', ...$ids),
            'ecole'  => pack('N*', ...$ecolesIdx),
            'masque' => pack('q*', ...$masquesCol),
        ];
    });

    return isset($base['trop']) ? null : $base;
}

/**
 * Le classement de l'annuaire calculé en PHP sur hubAnnuaireBase(), avec
 * les mêmes règles que les requêtes de hubAnnuaire() :
 *  - hors de la liste : soi, les blocages dans les deux sens, les comptes
 *    déjà suivis ; « comme moi » ne garde que les profils qui partagent au
 *    moins un intérêt ;
 *  - liste : intérêts communs, puis squads partagées, puis les inscrits les
 *    plus récents ;
 *  - suggestions (sans filtre) : 3 points par intérêt commun, 2 par squad,
 *    1 pour la même école, sans aucun lien d'abonnement, quatre au plus, et
 *    retirées de la liste.
 *
 * @param list<string> $mesInterets
 * @return array{suggestions: list<int>, ids: list<int>, reste: bool}|null
 */
function hubAnnuairePrecalcule(
    PDO $pdo, int $uid, string $monEcole, array $mesInterets,
    bool $commeMoi, bool $avecSuggestions, int $decalage, int $limite
): ?array {
    $base = hubAnnuaireBase($pdo);
    if ($base === null) {
        return null;
    }

    $monMasque = 0;
    foreach ($mesInterets as $interet) {
        $monMasque |= $base['bits'][hubTexteComparable($interet)] ?? 0;
    }

    $exclus = [$uid => true];
    foreach (blockedIds($pdo, $uid) as $id) {
        $exclus[$id] = true;
    }
    // Tout lien écarte des suggestions ; seul un abonnement accepté écarte
    // aussi de la liste (une demande en attente reste visible, pour pouvoir
    // l'annuler).
    $liens = [];
    $stmt = $pdo->prepare('SELECT followed_id, statut FROM follows_users WHERE follower_id = ?');
    $stmt->execute([$uid]);
    foreach ($stmt->fetchAll(PDO::FETCH_NUM) as [$id, $statut]) {
        $liens[(int) $id] = true;
        if ($statut === 'accepted') {
            $exclus[(int) $id] = true;
        }
    }
    $squads = [];
    $stmt = $pdo->prepare(
        'SELECT sm2.user_id, COUNT(*) FROM squad_membres sm1
           JOIN squad_membres sm2 ON sm2.squad_id = sm1.squad_id
          WHERE sm1.user_id = ? GROUP BY sm2.user_id'
    );
    $stmt->execute([$uid]);
    foreach ($stmt->fetchAll(PDO::FETCH_NUM) as [$id, $nb]) {
        $squads[(int) $id] = (int) $nb;
    }

    $monEcoleN = hubTexteComparable($monEcole);

    // Les profils arrivent du plus récent au plus ancien : chaque case
    // (intérêts communs, squads) garde donc d'elle-même le bon ordre, et il
    // ne reste qu'à lire les cases de la plus forte à la plus faible.
    $cases = [];
    $suggestions = [];
    $colIds     = $base['id'] === '' ? [] : unpack('N*', $base['id']);
    $colEcoles  = $base['ecole'] === '' ? [] : unpack('N*', $base['ecole']);
    $colMasques = $base['masque'] === '' ? [] : unpack('q*', $base['masque']);
    foreach ($colIds as $pos => $id) {
        if (isset($exclus[$id])) {
            continue;
        }
        $masque = $colMasques[$pos];
        $ecole  = $base['ecoles'][$colEcoles[$pos]];
        $score = 0;
        for ($commun = $masque & $monMasque; $commun !== 0; $commun &= $commun - 1) {
            $score++;
        }
        if ($commeMoi && $score === 0) {
            continue;
        }
        $sq = $squads[$id] ?? 0;
        $cases[$score * 1000 + min($sq, 999)][] = $id;

        if ($avecSuggestions && !isset($liens[$id])) {
            // Comme en SQL : une école absente rend l'affinité inconnue dès
            // qu'on a soi-même une école, et la personne n'est pas suggérée.
            if ($ecole === null && $monEcole !== '') {
                continue;
            }
            $affinite = $score * 3 + $sq * 2 + ($monEcole !== '' && $ecole === $monEcoleN ? 1 : 0);
            if ($affinite > 0) {
                $suggestions[] = [$affinite, $pos, $id];
            }
        }
    }

    usort($suggestions, static fn (array $a, array $b): int => $b[0] <=> $a[0] ?: $a[1] <=> $b[1]);
    $idsSuggeres = array_map(static fn (array $s): int => $s[2], array_slice($suggestions, 0, 4));
    $suggeres = array_flip($idsSuggeres);

    krsort($cases, SORT_NUMERIC);
    $voulu = $decalage + $limite + 1;
    $ordre = [];
    foreach ($cases as $ids) {
        foreach ($ids as $id) {
            if (!isset($suggeres[$id])) {
                $ordre[] = $id;
            }
        }
        if (count($ordre) >= $voulu) {
            break;
        }
    }

    $page = array_slice($ordre, $decalage, $limite + 1);

    return [
        'suggestions' => $idsSuggeres,
        'ids'         => array_slice($page, 0, $limite),
        'reste'       => count($page) > $limite,
    ];
}

/**
 * L'annuaire étudiant : suggestions, liste, et de quoi remplir les filtres.
 *
 * @param array{id:?int,ecole:string} $utilisateur l'identité du visiteur
 * @param array<string,mixed>         $criteres    sortie de hubCriteres()
 * @return array{profils:list<array<string,mixed>>, suggestions:list<array<string,mixed>>,
 *               mes_interets:list<string>, ecoles:list<string>, catalogue:list<string>,
 *               reste:bool, interets_manquants:bool, comme_moi:bool, interet:string}
 */
function hubAnnuaire(PDO $pdo, array $utilisateur, array $criteres): array
{
    $uid            = (int) $utilisateur['id'];
    $q              = (string) $criteres['q'];
    $filterEcole    = (string) $criteres['ecole'];
    $filterInterest = (string) $criteres['interet'];
    $filtreCommeMoi = (bool) $criteres['comme_moi'];

    $stmt = $pdo->prepare("SELECT interests FROM users WHERE id = ?");
    $stmt->execute([$uid]);
    $me          = $stmt->fetch();
    $myInterests = interetsDepuisTexte($me['interests'] ?? null);

    // Filtrer sur ses propres goûts quand on n'en a déclaré aucun ne rendrait
    // aucun profil, sans dire pourquoi. On retire le filtre et on l'explique.
    $interetsManquants = false;
    if ($filtreCommeMoi && !$myInterests) {
        $filtreCommeMoi    = false;
        $filterInterest    = '';
        $interetsManquants = true;
    }

    // La liste des ecoles alimente un menu deroulant d'une vingtaine
    // d'entrees. Elle etait recalculee par un DISTINCT sur toute la table a
    // chaque affichage ; elle vient maintenant d'un agregat mis en cache.
    $allEcoles = ecolesRepresentees($pdo);

    // Le catalogue est la source des intérêts, et non la colonne de chaque
    // compte : lire les goûts de tous les inscrits pour composer un menu de
    // vingt-quatre entrées connues d'avance coûtait un balayage complet de la
    // table à chaque affichage de la page.
    $allInterests = interetsDisponibles();

    // ── Annuaire : score, classement et tranche côté base ─────────────
    // La page chargeait tous les étudiants en mémoire, les triait en PHP puis
    // n'en gardait que vingt-quatre. À mille comptes, c'est mille lignes lues
    // pour vingt-quatre affichées, et la mémoire grandit avec les inscriptions.
    // MySQL calcule désormais le score, classe et découpe : il ne renvoie que
    // ce qui s'affiche.

    /*
     * Score d'affinité : un comptage sur index, et non des fonctions de
     * chaîne appliquées à tout l'annuaire.
     *
     * L'écriture précédente — un FIND_IN_SET par intérêt, sur la colonne
     * texte `users.interests` — obligeait MySQL à lire les cinq mille
     * comptes et à exécuter ces fonctions sur chacun, avant de trier, pour
     * n'en afficher que vingt-quatre. Aucun index ne peut servir une
     * recherche à l'intérieur d'une chaîne : c'était structurel, pas un
     * réglage à trouver.
     *
     * `user_interets` (migration v15) range la même information en lignes.
     * La dérivée ci-dessous ne remonte que les profils partageant au moins
     * un goût — quelques centaines plutôt que cinq mille — et le fait en
     * parcourant l'index k_interet, sans jamais toucher à la table.
     */
    $jointureScore = '';
    $parScore      = [];
    if ($myInterests) {
        $trousI        = implode(',', array_fill(0, count($myInterests), '?'));
        $jointureScore = " LEFT JOIN (
                SELECT ui.user_id AS sc_user, COUNT(*) AS sc_nb
                  FROM user_interets ui
                 WHERE ui.interet IN ($trousI)
                 GROUP BY ui.user_id
            ) sc ON sc.sc_user = u.id";
        $parScore = $myInterests;
    }
    // Sans goût déclaré, tout le monde est à égalité : inutile de joindre.
    $sqlScore = $myInterests ? 'COALESCE(sc.sc_nb, 0)' : '0';

    /*
     * Squads partagées : une agrégation jointe, et non une sous-requête
     * corrélée.
     *
     * Écrite en sous-requête — « (SELECT COUNT(*) … WHERE sm2.user_id = u.id) » —
     * l'expression était réévaluée pour CHAQUE profil balayé, et le classement
     * par affinité oblige à balayer tout l'annuaire avant de pouvoir couper à
     * vingt-quatre. À cinq mille inscrits, c'étaient cinq mille jointures pour
     * en afficher vingt-quatre. En dérivée, mes squads sont agrégées une fois,
     * puis rattachées.
     */
    $jointureSquads = " LEFT JOIN (
            SELECT sm2.user_id AS sq_user, COUNT(*) AS sq_nb
              FROM squad_membres sm1
              JOIN squad_membres sm2 ON sm2.squad_id = sm1.squad_id
             WHERE sm1.user_id = ?
             GROUP BY sm2.user_id
        ) sq ON sq.sq_user = u.id";

    // Ce qui suffit à classer : l'identifiant et les deux critères. Le reste du
    // profil — nom, photo, intérêts — n'a aucune raison de traverser le tampon
    // de tri de MySQL pour être jeté aussitôt.
    $colonnesTri = "u.id, $sqlScore AS score, COALESCE(sq.sq_nb, 0) AS shared_squads";

    // L'ordre des marqueurs suit l'ordre du texte SQL : le SELECT, puis la
    // jointure dérivée du FROM, puis le WHERE.
    $parTri  = [];
    $parFrom = array_merge($parScore, [$uid]);

    $ou  = " FROM users u $jointureScore $jointureSquads WHERE u.type = 'etudiant' AND u.id <> ?";
    $par = [$uid];

    // Les personnes bloquees (dans un sens ou dans l'autre) disparaissent de l'annuaire.
    [$sqlBlock, $paramsBlock] = blockedFilterSql($pdo, $uid, 'u.id');
    $ou .= $sqlBlock;
    $par = array_merge($par, $paramsBlock);

    if ($q) {
        $ou .= " AND (u.nom LIKE ? OR u.prenom LIKE ? OR u.ecole LIKE ? OR u.interests LIKE ?)";
        $terme = '%' . addcslashes($q, '%_') . '%';
        $par[] = $terme; $par[] = $terme; $par[] = $terme; $par[] = $terme;
    }
    // On vient ici pour rencontrer du monde, pas pour relire la liste de ceux
    // qu'on suit déjà : ces comptes sortent de l'annuaire et se retrouvent
    // depuis le profil, en cliquant sur le compteur d'abonnements. La
    // recherche par nom, elle, les retrouve — taper le prénom d'un ami pour
    // n'obtenir aucun résultat se lirait comme une panne. Les demandes en
    // attente restent aussi visibles, pour pouvoir les annuler.
    if (!$q) {
        $ou .= " AND NOT EXISTS (SELECT 1 FROM follows_users fdeja
                                 WHERE fdeja.follower_id = ? AND fdeja.followed_id = u.id
                                   AND fdeja.statut = 'accepted')";
        $par[] = $uid;
    }
    if ($filterEcole) {
        $ou .= " AND u.ecole = ?";
        $par[] = $filterEcole;
    }
    if ($filtreCommeMoi) {
        // « Les gens qui aiment ce que j'aime » : une existence dans la
        // table indexée, au lieu d'une fonction de chaîne par profil.
        $trousM = implode(',', array_fill(0, count($myInterests), '?'));
        $ou .= " AND EXISTS (SELECT 1 FROM user_interets uim
                              WHERE uim.user_id = u.id AND uim.interet IN ($trousM))";
        $par = array_merge($par, $myInterests);
    } elseif ($filterInterest) {
        $ou .= " AND EXISTS (SELECT 1 FROM user_interets uif
                              WHERE uif.user_id = u.id AND uif.interet = ?)";
        $par[] = $filterInterest;
    }

    // Le classement par affinité vaut aussi pour « comme moi » : c'est même là
    // qu'il compte le plus, puisque tous les profils retenus partagent au moins
    // un intérêt et qu'on veut voir d'abord ceux qui en partagent le plus.
    // Les inscrits récents départagent : sans ce dernier critère, les nouveaux
    // comptes — aucun intérêt renseigné — restaient bloqués en fin de liste.
    $classement = (!$q && !$filterEcole && (!$filterInterest || $filtreCommeMoi))
        ? ' ORDER BY score DESC, shared_squads DESC, u.created_at DESC, u.id DESC'
        : ' ORDER BY u.created_at DESC, u.id DESC';

    // Deux mécaniques, comme le fil : la page seule (?tranche=1, ce que fait
    // l'application), ou toute la liste depuis le début pour les anciennes
    // versions, où « Voir plus » rallongeait la page.
    $trancheP = (bool) ($criteres['tranche_profils'] ?? false);
    $limite   = $trancheP
        ? HUB_PROFILS_PAR_PAGE
        : HUB_PROFILS_PAR_PAGE * (int) $criteres['page_profils'];
    $decalageP = $trancheP ? HUB_PROFILS_PAR_PAGE * ((int) $criteres['page_profils'] - 1) : 0;

    // Sans recherche ni filtre d'école ou d'intérêt précis, le classement se
    // fait en PHP sur la liste précalculée de l'annuaire (hubAnnuairePrecalcule) :
    // deux balayages de toute la table en moins. null : on reste en SQL.
    $precalcule = (!$q && !$filterEcole && (!$filterInterest || $filtreCommeMoi))
        ? hubAnnuairePrecalcule(
            $pdo, $uid, (string) ($utilisateur['ecole'] ?? ''), $myInterests,
            $filtreCommeMoi, !$filterInterest, $decalageP, $limite
        )
        : null;

    // ── Suggestions d'abonnement ───────────────────────────────
    // Quatre profils à suivre, choisis sur les goûts : les intérêts communs
    // pèsent le plus, une squad partagée ensuite, l'école en dernier recours.
    // Sans aucun point commun, pas de suggestion : une vignette « à suivre »
    // qui ne repose sur rien n'apprend rien de plus que la liste en dessous.
    // Les profils retenus en sont retirés pour ne pas y figurer deux fois.
    $idsSuggeres = $precalcule['suggestions'] ?? [];
    if ($precalcule === null && !$q && !$filterEcole && !$filterInterest) {
        $monEcole    = (string) ($utilisateur['ecole'] ?? '');
        $sqlAffinite = "($sqlScore) * 3 + (COALESCE(sq.sq_nb, 0)) * 2 + (u.ecole = ? AND ? <> '')";

        $sqlSug = "SELECT u.id, $sqlAffinite AS affinite $ou
                   AND NOT EXISTS (SELECT 1 FROM follows_users flien
                                   WHERE flien.follower_id = ? AND flien.followed_id = u.id)
                   HAVING affinite > 0
                   ORDER BY affinite DESC, u.created_at DESC
                   LIMIT 4";
        $stmtSug = $pdo->prepare($sqlSug);
        $stmtSug->execute(array_merge(
            [$monEcole, $monEcole],
            $parFrom,
            $par, [$uid]
        ));
        $idsSuggeres = array_map('intval', $stmtSug->fetchAll(PDO::FETCH_COLUMN));
    }

    if ($idsSuggeres) {
        $trous = implode(',', array_fill(0, count($idsSuggeres), '?'));
        $ou   .= " AND u.id NOT IN ($trous)";
        $par   = array_merge($par, $idsSuggeres);
    }

    /*
     * Une ligne de plus que demandé, à la place du COUNT(*).
     *
     * Le total ne servait qu'à décider d'afficher ou non un bouton, et le
     * calculer imposait un troisième balayage complet de l'annuaire, aussi
     * cher que celui qui produit la liste. Savoir s'il reste au moins un
     * profil suffit, et se lit dans la même requête.
     */
    if ($precalcule !== null) {
        $idsListe = $precalcule['ids'];
        $reste    = $precalcule['reste'];
    } else {
        $stmtP = $pdo->prepare("SELECT $colonnesTri $ou $classement LIMIT " . ($limite + 1) . ' OFFSET ' . $decalageP);
        $stmtP->execute(array_merge($parTri, $parFrom, $par));
        $idsListe = array_map('intval', $stmtP->fetchAll(PDO::FETCH_COLUMN));

        $reste    = count($idsListe) > $limite;
        $idsListe = array_slice($idsListe, 0, $limite);
    }

    /*
     * Le détail des profils retenus, suggestions et liste confondues : une
     * seule requête pour les deux, puis on répartit en PHP. C'est ici, et ici
     * seulement, qu'on paie le statut d'abonnement — pour vingt-huit profils
     * au lieu de cinq mille.
     */
    $detail  = [];
    $tousIds = array_values(array_unique(array_merge($idsSuggeres, $idsListe)));
    if ($tousIds) {
        $trousD = implode(',', array_fill(0, count($tousIds), '?'));

        // Les mêmes agrégations que pour le classement, mais bornées aux
        // vingt-huit profils retenus : rejointes telles quelles, elles
        // recomptaient les goûts et les squads de tout l'annuaire pour n'en
        // garder que ces lignes.
        $jointureScoreD = '';
        $parScoreD      = [];
        if ($myInterests) {
            $trousI         = implode(',', array_fill(0, count($myInterests), '?'));
            $jointureScoreD = " LEFT JOIN (
                    SELECT ui.user_id AS sc_user, COUNT(*) AS sc_nb
                      FROM user_interets ui
                     WHERE ui.interet IN ($trousI) AND ui.user_id IN ($trousD)
                     GROUP BY ui.user_id
                ) sc ON sc.sc_user = u.id";
            $parScoreD = array_merge($myInterests, $tousIds);
        }
        $jointureSquadsD = " LEFT JOIN (
                SELECT sm2.user_id AS sq_user, COUNT(*) AS sq_nb
                  FROM squad_membres sm1
                  JOIN squad_membres sm2 ON sm2.squad_id = sm1.squad_id
                 WHERE sm1.user_id = ? AND sm2.user_id IN ($trousD)
                 GROUP BY sm2.user_id
            ) sq ON sq.sq_user = u.id";

        $stmtD  = $pdo->prepare(
            "SELECT u.id, u.nom, u.prenom, u.ecole, u.promo, u.interests, u.created_at, u.photo,
                    $sqlScore AS score,
                    COALESCE(sq.sq_nb, 0) AS shared_squads,
                    (SELECT fu.statut FROM follows_users fu
                      WHERE fu.follower_id = ? AND fu.followed_id = u.id) AS follow_statut
               FROM users u $jointureScoreD $jointureSquadsD
              WHERE u.id IN ($trousD)"
        );
        $stmtD->execute(array_merge([$uid], $parScoreD, [$uid], $tousIds, $tousIds));
        foreach ($stmtD->fetchAll() as $ligne) {
            $detail[(int) $ligne['id']] = $ligne;
        }
    }

    // On rejoue l'ordre établi par les requêtes de classement : un IN() n'en
    // garantit aucun, et l'annuaire se retrouverait trié par identifiant.
    $reprendre = static fn(array $ids): array => array_values(array_filter(
        array_map(static fn(int $id): ?array => $detail[$id] ?? null, $ids)
    ));

    // Les intérêts communs s'affichent sur chaque rangée : ils se recoupent en
    // PHP, mais seulement pour les profils rendus, pas pour toute la table.
    $enrichir = static function (array $profils) use ($myInterests): array {
        // Un map plutôt qu'un foreach par référence : la boucle par référence
        // laissait $s pointer sur le dernier profil, que la boucle d'affichage
        // écrasait ensuite — le dernier de la liste se dédoublait. Le unset()
        // qui corrigeait cela n'est plus nécessaire, l'erreur non plus.
        return array_map(static function (array $p) use ($myInterests): array {
            $p['common_interests'] = array_intersect(
                $myInterests,
                interetsDepuisTexte($p['interests'] ?? null)
            );
            $p['score']         = (int) ($p['score'] ?? 0);
            $p['shared_squads'] = (int) ($p['shared_squads'] ?? 0);

            return $p;
        }, $profils);
    };

    return [
        'profils'            => $enrichir($reprendre($idsListe)),
        'suggestions'        => $enrichir($reprendre($idsSuggeres)),
        'mes_interets'       => $myInterests,
        'ecoles'             => $allEcoles,
        'catalogue'          => $allInterests,
        'reste'              => $reste,
        // Renvoyés parce que la branche « aucun goût déclaré » les a corrigés :
        // le gabarit doit afficher l'état réellement appliqué, pas celui
        // demandé dans l'URL.
        'interets_manquants' => $interetsManquants,
        'comme_moi'          => $filtreCommeMoi,
        'interet'            => $filterInterest,
    ];
}

/**
 * Le fil des soirées à venir.
 *
 * @param array<string,mixed>                       $criteres      sortie de hubCriteres()
 * @param list<int>                                 $etabsSuivis   hubEtablissementsSuivis()
 * @param array<int,array{prenoms:list<string>,nb:int,personnes:list<array{id:int,prenom:string,photo:?string}>}> $amisParEvent hubAmisParEvenement()
 * @return array{evenements:list<array<string,mixed>>, reste:bool}
 */
function hubEvenements(PDO $pdo, int $uid, array $criteres, array $etabsSuivis, array $amisParEvent): array
{
    $filter  = (string) $criteres['type'];
    $musique = (string) $criteres['musique'];
    $q       = (string) $criteres['q'];
    // La fin retenue, lue dans la colonne indexée evenements.fin_effective
    // (migration v41, tenue par evenementMajFinEffective()) et non plus
    // recalculée par sqlFinEffectiveEvenement() : la même valeur, mais
    // l'expression COALESCE(date_fin, DATE_ADD(...)) ne peut se servir
    // d'aucun index, et chaque affichage du fil parcourait tout
    // l'historique des événements (DB-02).
    $finEff  = 'e.fin_effective';
    $clotureSql = sqlClotureInscriptions();

    /*
     * Le fil des soirées se construit en deux temps, et ce n'est pas un
     * détour : c'est ce qui borne son coût.
     *
     * Avant, une seule requête sélectionnait TOUS les événements à venir,
     * sans limite, en évaluant quatre sous-requêtes corrélées par ligne —
     * dont deux qui rejoignaient `avis` à `evenements` pour recalculer la
     * note d'un bar autant de fois qu'il avait de soirées au programme. Vingt
     * cartes à l'écran, mais le travail était fait pour le catalogue entier.
     *
     * Désormais :
     *   1. une requête ne ramène que les identifiants de la tranche affichée ;
     *      sa seule sous-requête (les places restantes, v38) ne lit qu'un
     *      index, et ne joue que pour les soirées encore ouvertes ;
     *   2. une seconde va chercher le détail de ces identifiants-là, et d'eux
     *      seuls.
     *
     * Les deux agrégats qui restaient — note de l'établissement, inscriptions
     * de l'utilisateur — ont quitté le SQL : le premier vient d'un cache
     * partagé, le second d'une requête unique recoupée en PHP.
     */
    // L'heure vient de PHP (Europe/Paris), comme sponsor_jusqu_au qui est écrit
    // par PHP : NOW() est à l'heure de la base, UTC en ligne, et rallongerait
    // chaque mise en avant d'une ou deux heures.
    $maintenantParis = date('Y-m-d H:i:s');
    $sponsoActif = "(e.is_sponsorise = 1
                     AND (e.sponsor_jusqu_au IS NULL OR e.sponsor_jusqu_au > '$maintenantParis'))";

    // Les soirées où l'étudiant a un pass : une lecture par l'index
    // (user_id, statut), faite une fois pour tout le fil — elle filtre la
    // tranche ci-dessous et marque ensuite les cartes « inscrit ».
    // Seulement les soirées pas encore terminées : un habitué a des centaines
    // de pass passés, qui n'ont rien à faire dans le IN() ci-dessous.
    $stmtMoi = $pdo->prepare(
        "SELECT i.evenement_id FROM inscriptions i
           JOIN evenements e ON e.id = i.evenement_id
          WHERE i.user_id = ? AND i.statut <> 'annule' AND $finEff >= '$maintenantParis'"
    );
    $stmtMoi->execute([$uid]);
    $mesEvenements   = array_map('intval', $stmtMoi->fetchAll(PDO::FETCH_COLUMN));
    $mesInscriptions = array_flip($mesEvenements);
    $trousMoi        = $mesEvenements ? implode(',', array_fill(0, count($mesEvenements), '?')) : '0';

    /*
     * Ce que le fil montre, toutes les heures à l'heure de Paris (comme
     * date_heure, date_fin et la clôture, saisies en heure locale) :
     *  - jamais une soirée terminée (evenements_temps.php : date_fin, sinon
     *    une fenêtre par défaut après le début) ni un événement de club
     *    (type 'sport', v28 : il vit dans l'onglet Sport) ;
     *  - à un étudiant inscrit, sa soirée jusqu'à la fin — « En cours » ;
     *  - aux autres, seulement tant qu'on peut s'y inscrire : clôture de
     *    l'établissement (v38) ou début pas encore passés, places restantes.
     *    Le comptage des places ne lit que l'index (evenement_id, statut).
     *
     * Ces règles se lisent en deux parts depuis le test de charge du
     * 2026-12-08, où le fil plafonnait à 250 appels par seconde :
     *  - les soirées ouvertes à tous ne dépendent pas de qui regarde : leur
     *    liste, avec de quoi la classer, est commune et mise en cache
     *    HUB_FIL_TTL secondes (hubFilCandidats) ;
     *  - celles où l'étudiant a un pass, même complètes ou closes, se lisent
     *    à part, par identifiant, à chaque appel.
     * Les deux se rejoignent et se classent ici, en PHP, avec le même ordre
     * que l'ancien ORDER BY.
     */
    // Ni les événements d'un BDE dont la validation a été refusée (PAY-09),
    // ni les événements annulés (leurs pass le sont aussi).
    $baseE = " FROM evenements e
                 JOIN etablissements et ON et.id = e.etablissement_id
                 WHERE $finEff >= '$maintenantParis'
                   AND " . sqlEtablissementVisible('et') . "
                   AND " . sqlEvenementNonAnnule('e') . "
                   AND " . ($filter === 'sport' ? "e.type = 'sport'" : "e.type <> 'sport'");
    $paramsF = [];

    if ($filter === 'sport') {
        // L'espace Clubs de l'onglet Sport (retour du 4 décembre 2026) : les
        // événements de club, servis comme le fil d'Explorer. Le type est
        // déjà posé ci-dessus ; la discipline affine.
        $discipline = (string) ($criteres['discipline'] ?? '');
        if ($discipline !== '') {
            $baseE .= " AND e.sport = ?";
            $paramsF[] = $discipline;
        }
    } elseif ($filter !== 'all' && $filter !== 'pour-moi') {
        $baseE .= " AND e.type = ?";
        $paramsF[] = $filter;
    }

    if ($musique !== '') {
        $baseE .= " AND e.style_musique = ?";
        $paramsF[] = $musique;
    }

    // L'ambiance est celle du lieu (v48) : un bar rock, un resto italien.
    $ambiance = (string) ($criteres['ambiance'] ?? '');
    if ($ambiance !== '') {
        $baseE .= " AND et.ambiance = ?";
        $paramsF[] = $ambiance;
    }

    if ($q !== '') {
        $baseE .= " AND (e.titre LIKE ? OR e.lieu LIKE ? OR et.nom LIKE ?)";
        $terme = '%' . addcslashes($q, '%_') . '%';
        array_push($paramsF, $terme, $terme, $terme);
    }

    $enCoursCond = "(e.date_heure <= '$maintenantParis' AND $finEff >= '$maintenantParis')";
    $statut = (string) ($criteres['statut'] ?? '');
    if ($statut === 'en_cours') {
        $baseE .= " AND $enCoursCond";
    } elseif ($statut === 'flash') {
        $baseE .= " AND e.is_flash = 1 AND e.flash_expiry > '$maintenantParis'";
    } elseif ($statut === 'une') {
        $baseE .= " AND $sponsoActif";
    }

    // Ce qui sert à classer : une soirée en cours passe devant tout le reste,
    // sponsoring compris, puis le sponsoring acheté (le Top du fil, 7 jours,
    // avant le Coup de projecteur, 48 h), puis les offres flash, puis la
    // date. e.id départage : sans dernier critère stable, deux soirées à la
    // même heure peuvent changer de place d'un chargement à l'autre, et la
    // pagination sauter ou répéter une carte.
    $colonnesE = "SELECT e.id, et.id AS etab_id, $enCoursCond AS k_en_cours, $sponsoActif AS k_sponso,
                         ($sponsoActif AND e.sponsor_formule IN ('top7','premium30')) AS k_top,
                         e.is_flash AS k_flash, e.date_heure AS k_date";

    $ouvertesSql = " AND $clotureSql > '$maintenantParis'
                     AND (e.quota <= 0
                          OR (SELECT COUNT(*) FROM inscriptions ic
                               WHERE ic.evenement_id = e.id AND ic.statut <> 'annule') < e.quota)";

    $lire = static function (string $sql, array $params) use ($pdo): array {
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        return array_map('hubFilCandidat', $stmt->fetchAll(PDO::FETCH_ASSOC));
    };
    $lireOuvertes = static fn (): array => $lire($colonnesE . $baseE . $ouvertesSql, $paramsF);

    // Pas de cache pour une recherche libre : le texte tapé varie à l'infini.
    // « Pour moi » part de la même liste que « Tout », recoupée plus bas.
    $ouvertes = $q !== ''
        ? $lireOuvertes()
        : cacheRemember('fil_v1_' . md5(json_encode([
            $filter === 'pour-moi' ? 'all' : $filter,
            (string) ($criteres['discipline'] ?? ''), $musique, $ambiance, $statut,
        ], JSON_THROW_ON_ERROR)), HUB_FIL_TTL, $lireOuvertes);

    $candidats = array_column($ouvertes, null, 0);
    if ($mesEvenements) {
        foreach ($lire($colonnesE . $baseE . " AND e.id IN ($trousMoi)", array_merge($paramsF, $mesEvenements)) as $c) {
            $candidats[$c[0]] = $c;
        }
    }

    if ($filter === 'pour-moi') {
        // Les lieux suivis et les soirées où des amis vont.
        $suivis = array_flip($etabsSuivis);
        $candidats = array_filter(
            $candidats,
            static fn (array $c): bool => isset($suivis[$c[1]]) || isset($amisParEvent[$c[0]])
        );
    }

    $ordre = array_column($candidats, ($criteres['tri'] ?? '') === 'date' ? 3 : 2, 0);
    asort($ordre, SORT_STRING);
    $classes = array_keys($ordre);

    // Deux mécaniques : la page seule (tranche, décalage), ou, pour les
    // anciennes versions de l'application, toute la liste depuis le début
    // (« voir plus » rallongeait la page, comme dans l'annuaire).
    $tranche  = (bool) ($criteres['tranche_evenements'] ?? false);
    $limiteE  = $tranche
        ? HUB_EVENEMENTS_PAR_PAGE
        : HUB_EVENEMENTS_PAR_PAGE * (int) $criteres['page_evenements'];
    $decalage = $tranche ? HUB_EVENEMENTS_PAR_PAGE * ((int) $criteres['page_evenements'] - 1) : 0;

    // Une ligne de plus que ce qu'on affiche : sa présence dit qu'il reste
    // quelque chose après.
    $idsE  = array_slice($classes, $decalage, $limiteE + 1);
    $reste = count($idsE) > $limiteE;
    $idsE  = array_slice($idsE, 0, $limiteE);

    if (!$idsE) {
        return ['evenements' => [], 'reste' => false];
    }

    $trousE = implode(',', array_fill(0, count($idsE), '?'));
    // Un IN() ne garantit aucun ordre : celui du classement est rejoué en
    // PHP juste après. Pas d'ORDER BY FIELD() ici : MariaDB y réévaluait les
    // deux sous-requêtes en triant, dix millisecondes pour vingt-quatre
    // lignes (mesure du 2026-12-11).
    $stmtE = $pdo->prepare(
        "SELECT e.*, et.id AS etab_id, et.nom AS etablissement_nom, et.type AS etab_type, et.ville, et.ambiance AS etab_ambiance,
                et.latitude AS etab_latitude, et.longitude AS etab_longitude,
                COALESCE(e.image, (SELECT p.fichier FROM etablissement_photos p
                  WHERE p.etablissement_id = et.id AND p.categorie = 'lieu'
                  ORDER BY p.position ASC, p.id ASC LIMIT 1)) AS etab_couverture,
                $sponsoActif AS sponso_actif,
                (e.date_heure <= '$maintenantParis' AND $finEff >= '$maintenantParis') AS en_cours_calc,
                (SELECT COUNT(*) FROM inscriptions i
                  WHERE i.evenement_id = e.id AND i.statut <> 'annule') AS nb_inscrits
           FROM evenements e
           JOIN etablissements et ON et.id = e.etablissement_id
          WHERE e.id IN ($trousE)"
    );
    $stmtE->execute($idsE);
    $parId = [];
    foreach ($stmtE->fetchAll() as $ligne) {
        $parId[(int) $ligne['id']] = $ligne;
    }
    $evenements = [];
    foreach ($idsE as $idE) {
        if (isset($parId[$idE])) {
            $evenements[] = $parId[$idE];
        }
    }

    // « Inscrit » sur chaque carte : $mesInscriptions, lue avant l'étape 1.
    $notesEtab = notesEtablissements($pdo);

    // array_map plutôt qu'un foreach par référence : voir la note de
    // hubAnnuaire(), c'est la même erreur de dernière carte dédoublée.
    $evenements = array_map(
        static function (array $ev) use ($notesEtab, $mesInscriptions): array {
            $note = $notesEtab[(int) $ev['etablissement_id']] ?? null;
            $ev['etab_note']    = $note['note'] ?? null;
            $ev['etab_nb_avis'] = $note['nb']   ?? 0;
            $ev['deja_inscrit'] = isset($mesInscriptions[(int) $ev['id']]) ? 1 : 0;

            return $ev;
        },
        $evenements
    );

    return ['evenements' => $evenements, 'reste' => $reste];
}

/**
 * Une ligne de la sélection du fil, réduite à ce qui sert à la classer :
 * [id, établissement, clé de rang, clé de date].
 *
 * Les clés sont des chaînes qui se trient comme l'ancien ORDER BY, pour
 * qu'un asort() natif classe des centaines de soirées en une fraction de
 * milliseconde, là où une comparaison écrite en PHP en coûtait plusieurs :
 *  - rang : en cours, sponsorisé, Top du fil, flash (le plus fort d'abord),
 *    puis la date et l'identifiant ;
 *  - date (?tri=date) : la date et l'identifiant seuls.
 * Un NULL de MySQL compte comme -1 : ORDER BY … DESC le range après 0.
 *
 * @param array<string,mixed> $l
 * @return array{0:int, 1:int, 2:string, 3:string}
 */
function hubFilCandidat(array $l): array
{
    // 1 → « 0 », 0 → « 1 », NULL → « 2 » : l'ordre croissant de la chaîne
    // est l'ordre décroissant du drapeau.
    $drapeau = static fn (mixed $v): string => (string) (1 - ($v === null ? -1 : (int) $v));
    $id      = (int) $l['id'];
    $date    = (string) $l['k_date'] . sprintf('%011d', $id);

    return [
        $id, (int) $l['etab_id'],
        $drapeau($l['k_en_cours']) . $drapeau($l['k_sponso']) . $drapeau($l['k_top']) . $drapeau($l['k_flash']) . $date,
        $date,
    ];
}

/**
 * Construit le lien d'un filtre en conservant l'autre dimension.
 *
 * Les pilules écrivaient leur URL en dur : choisir un style effaçait le type,
 * et inversement. On ne peut pas demander « les boîtes techno » en deux clics
 * si le second annule le premier.
 *
 * @param array<string,string> $change ce que ce lien modifie
 */
function hubLienFiltre(string $type, string $musique, array $change): string
{
    $params = array_merge(
        ['view' => 'events', 'type' => $type, 'musique' => $musique],
        $change
    );
    $params = array_filter($params, static fn($v) => $v !== '' && $v !== null);

    return '?' . htmlspecialchars(http_build_query($params), ENT_QUOTES);
}

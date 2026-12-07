<?php
/**
 * L'ambiance d'un lieu : le thème d'un bar ou la cuisine d'un restaurant.
 *
 * Retour du 4 décembre 2026 : Explorer ne proposait que des filtres de
 * musique, utiles pour une boîte mais pas pour choisir un bar ou un resto.
 * Chaque type de lieu a désormais ses filtres : thème pour les bars, cuisine
 * pour les restos, musique pour les boîtes (includes/musique.php).
 *
 * Comme les styles de musique, une liste PHP plutôt qu'un ENUM : ajouter un
 * thème ne demande pas de migration. La colonne `etablissements.ambiance`
 * (v48) garde le code ; c'est cette liste qui fait foi.
 */

/**
 * Les thèmes de bar, dans leur ordre d'affichage.
 *
 * @return array<string, string> code => libellé
 */
function themesBar(): array
{
    return [
        'rock'      => 'Bar rock',
        'pub'       => 'Pub irlandais',
        'cocktails' => 'Bar à cocktails',
        'bieres'    => 'Bar à bières',
        'vins'      => 'Bar à vins',
        'sport'     => 'Bar sportif',
        'jeux'      => 'Bar à jeux',
        'karaoke'   => 'Karaoké',
        'dansant'   => 'Bar dansant',
        'lounge'    => 'Lounge',
        'etudiant'  => 'Bar étudiant',
    ];
}

/**
 * Les cuisines de restaurant, dans leur ordre d'affichage.
 *
 * @return array<string, string> code => libellé
 */
function typesResto(): array
{
    return [
        'francais'   => 'Français',
        'italien'    => 'Italien et pizza',
        'burger'     => 'Burger',
        'asiatique'  => 'Asiatique',
        'japonais'   => 'Japonais',
        'oriental'   => 'Libanais et oriental',
        'mexicain'   => 'Mexicain',
        'streetfood' => 'Street food',
        'brunch'     => 'Brunch',
        'creperie'   => 'Crêperie',
        'vegetarien' => 'Végétarien',
    ];
}

/**
 * Le catalogue qui s'applique à un type de lieu ; vide pour les autres.
 *
 * @return array<string, string>
 */
function ambiancesDuType(string $type): array
{
    return match ($type) {
        'bar'   => themesBar(),
        'resto' => typesResto(),
        default => [],
    };
}

/** Le code existe-t-il dans l'un des deux catalogues ? */
function ambianceValide(?string $code): bool
{
    return $code !== null && $code !== ''
        && (array_key_exists($code, themesBar()) || array_key_exists($code, typesResto()));
}

/** Le code convient-il à ce type de lieu ? */
function ambianceValidePour(string $type, ?string $code): bool
{
    return $code !== null && $code !== '' && array_key_exists($code, ambiancesDuType($type));
}

/**
 * Le catalogue au format de l'API : [{code, libelle}].
 *
 * @param array<string, string> $catalogue
 * @return list<array{code:string, libelle:string}>
 */
function ambiancesPourApi(array $catalogue): array
{
    return array_map(
        static fn (string $code, string $libelle): array => ['code' => $code, 'libelle' => $libelle],
        array_keys($catalogue),
        array_values($catalogue)
    );
}

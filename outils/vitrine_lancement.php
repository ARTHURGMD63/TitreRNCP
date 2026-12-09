<?php
/**
 * Recopie la page d'accueil d'outsee.fr pour l'accueil d'app.outsee.fr.
 *
 * outsee.fr est le site de lancement statique (docs/site_lancement, sur le
 * mutualisé) ; app.outsee.fr sert l'espace partenaire. Les deux accueils
 * doivent se ressembler à l'identique : ce script part du index.html du site
 * de lancement et produit
 *   - includes/vitrine_lancement.html, la page servie par index.php ;
 *   - assets/lancement/, la feuille de style, le script, les polices, les
 *     écrans et les icônes dont elle a besoin.
 *
 * Ce qui change par rapport à outsee.fr :
 *   - un bouton « Accéder à l'espace partenaire » dans la barre du haut ;
 *   - les liens vers les autres pages du site partent sur https://outsee.fr
 *     (elles n'existent que là-bas) ;
 *   - le formulaire de lancement poste sur https://outsee.fr/contact.php en
 *     envoi classique (un envoi en arrière-plan vers une autre origine
 *     échouerait), puis contact.php renvoie sur outsee.fr.
 *
 * À relancer après chaque modification de la page d'accueil d'outsee.fr :
 *   php outils/vitrine_lancement.php [dossier du site de lancement]
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

const SITE_LANCEMENT = 'https://outsee.fr';
const ESPACE_PARTENAIRE = '/auth/login.php';

$racine = dirname(__DIR__);
$source = rtrim(str_replace('\\', '/', $argv[1] ?? $racine . '/docs/site_lancement'), '/');
$cible = $racine . '/assets/lancement';
$page = $racine . '/includes/vitrine_lancement.html';

$html = @file_get_contents($source . '/index.html');
if ($html === false) {
    fwrite(STDERR, "Introuvable : $source/index.html\n");
    exit(1);
}

/** Les fichiers recopiés dans assets/lancement, chemin relatif => vrai. */
$copies = [];

/** Recopie un fichier du site de lancement, et rend son adresse sur l'app. */
$ressource = static function (string $chemin) use ($source, &$copies): ?string {
    if (!is_file($source . '/' . $chemin)) {
        return null;
    }
    $copies[$chemin] = true;

    return '/assets/lancement/' . $chemin;
};

/** Réécrit une adresse de la page d'accueil d'outsee.fr pour app.outsee.fr. */
$adresse = static function (string $url) use ($ressource): string {
    if ($url === '' || $url === '/' || preg_match('~^(#|[a-z][a-z0-9+.-]*:)~i', $url)) {
        return $url;
    }
    [$chemin, $suite] = array_pad(preg_split('~(?=[?#])~', $url, 2) ?: [$url], 2, '');
    $chemin = ltrim($chemin, '/');
    if (preg_match('~\.(html|php)$~', $chemin)) {
        return SITE_LANCEMENT . '/' . ($chemin === 'index.html' ? '' : $chemin) . $suite;
    }
    $local = $ressource($chemin);
    if ($local === null) {
        fwrite(STDERR, "Ressource absente, laissée sur outsee.fr : $url\n");

        return SITE_LANCEMENT . '/' . $chemin . $suite;
    }

    return $local . $suite;
};

// Le manifeste décrit outsee.fr comme application installable : pas ici.
$html = preg_replace('~\s*<link rel="manifest"[^>]*>~', '', $html) ?? $html;

$html = preg_replace_callback(
    '~\b(src|href|action)="([^"]*)"~',
    static fn (array $m): string => $m[1] . '="' . htmlspecialchars($adresse(html_entity_decode($m[2])), ENT_QUOTES) . '"',
    $html
) ?? $html;
$html = preg_replace_callback(
    '~\bsrcset="([^"]*)"~',
    static fn (array $m): string => 'srcset="' . implode(', ', array_map(
        static function (string $morceau) use ($adresse): string {
            $parts = preg_split('~\s+~', trim($morceau), 2) ?: [''];

            return trim($adresse($parts[0]) . ' ' . ($parts[1] ?? ''));
        },
        explode(',', $m[1])
    )) . '"',
    $html
) ?? $html;

// Envoi classique du formulaire de lancement (voir l'en-tête du fichier).
$html = str_replace(' data-formulaire', '', $html);

// Le bouton vers l'espace partenaire, en haut, à côté de l'appel au lancement.
$bouton = '<a class="pilule pilule--bleue pilule--petite nav__partenaire" href="' . ESPACE_PARTENAIRE . '"'
    . ' aria-label="Accéder à l\'espace partenaire">'
    . '<svg class="icone" aria-hidden="true"><use href="#i-cle"/></svg>'
    . '<span class="nav__partenaire-long">Accéder à l\'espace partenaire</span>'
    . '<span class="nav__partenaire-court">Espace partenaire</span></a>' . "\n    ";
$ancre = '<a class="pilule pilule--noire pilule--petite nav__cta"';
if (substr_count($html, $ancre) !== 1) {
    fwrite(STDERR, "Barre du haut introuvable dans index.html : le bouton partenaire n'a pas sa place.\n");
    exit(1);
}
$html = str_replace($ancre, $bouton . $ancre, $html);

$styles = <<<'CSS'
<style>
  .nav__partenaire { gap: 8px; white-space: nowrap; margin-left: 6px; }
  .nav__partenaire .icone { width: 18px; height: 18px; }
  .nav__partenaire-court { display: none; }
  @media (max-width: 1080px) {
    .nav__partenaire { margin-left: auto; }
    .nav__menu { margin-left: 8px; }
  }
  @media (max-width: 520px) {
    .nav__barre { gap: 10px; }
    .nav__menu { margin-left: 0; }
    .nav__partenaire { padding: 0 14px; font-size: 14px; }
    .nav__partenaire .icone { display: none; }
    .nav__partenaire-long { display: none; }
    .nav__partenaire-court { display: inline; }
  }
  /* Les plus petits écrans : la clé seule, le libellé reste lu par aria-label. */
  @media (max-width: 370px) {
    .nav__partenaire { width: 44px; padding: 0; justify-content: center; }
    .nav__partenaire .icone { display: block; }
    .nav__partenaire-court { display: none; }
  }
</style>

CSS;
$html = str_replace('</head>', $styles . '</head>', $html);

$html = preg_replace(
    '~^<!DOCTYPE html>\R~i',
    "<!DOCTYPE html>\n<!-- Généré par outils/vitrine_lancement.php depuis la page d'accueil d'outsee.fr : ne pas modifier à la main. -->\n",
    $html,
    1
) ?? $html;

// Les fichiers que la feuille de style charge elle-même (les polices).
$css = (string) file_get_contents($source . '/style.css');
preg_match_all('~url\("?(?!data:)([^")]+)"?\)~', $css, $urls);
foreach ($urls[1] as $url) {
    $ressource(ltrim($url, '/'));
}
$ressource('style.css');

// On repart d'un dossier propre : un écran retiré d'outsee.fr disparaît ici.
if (is_dir($cible)) {
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($cible, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
    foreach ($it as $f) {
        $f->isDir() ? rmdir($f->getPathname()) : unlink($f->getPathname());
    }
}
ksort($copies);
foreach (array_keys($copies) as $chemin) {
    $vers = $cible . '/' . $chemin;
    if (!is_dir(dirname($vers))) {
        mkdir(dirname($vers), 0775, true);
    }
    copy($source . '/' . $chemin, $vers);
}

file_put_contents($page, $html);
printf("%s écrit, %d fichiers dans assets/lancement.\n", 'includes/vitrine_lancement.html', count($copies));

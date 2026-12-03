<?php
/**
 * Crée les miniatures manquantes des photos d'établissement.
 *
 * Les photos envoyées depuis la v47 ont leur miniature dès l'envoi
 * (creerMiniature()). Celles d'avant n'en ont pas : le fil sert alors
 * l'original en 1 600 px. À lancer une fois après le déploiement, puis
 * autant de fois que voulu (une miniature existante n'est pas refaite).
 *
 * Usage :
 *   php outils/miniatures.php
 *   php outils/miniatures.php --simulation   compte sans rien écrire
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit("Cet outil ne s'utilise qu'en ligne de commande.\n");
}

require_once __DIR__ . '/../includes/security.php';
require_once __DIR__ . '/../includes/uploads.php';

$simulation = in_array('--simulation', $argv ?? [], true);
$dossier    = venuePhotoDir();

$faites = 0;
$deja   = 0;
$echecs = 0;
// glob() sans GLOB_BRACE, absent de certaines libc (Alpine) : le tri se
// fait sur le nom, avec la règle de deleteStoredImage().
foreach (glob($dossier . '/*') ?: [] as $chemin) {
    $fichier = basename($chemin);
    if (!is_file($chemin) || !preg_match('/^[a-f0-9]{32}\.(jpg|png|webp)$/', $fichier)) {
        continue;
    }
    if (is_file($dossier . '/mini/' . $fichier)) {
        $deja++;
        continue;
    }
    if ($simulation) {
        $faites++;
        continue;
    }
    if (creerMiniature($dossier, $fichier)) {
        $faites++;
    } else {
        $echecs++;
        fwrite(STDERR, "Miniature impossible : $fichier\n");
    }
}

printf(
    "%d miniature(s) %s, %d déjà présente(s), %d échec(s).\n",
    $faites, $simulation ? 'à créer' : 'créée(s)', $deja, $echecs
);
exit($echecs > 0 ? 1 : 0);

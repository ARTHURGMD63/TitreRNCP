<?php
/**
 * L'accueil d'app.outsee.fr : la page d'accueil d'outsee.fr, à l'identique,
 * avec en haut un bouton « Accéder à l'espace partenaire ».
 *
 * La page vient du site de lancement (docs/site_lancement/index.html) par
 * outils/vitrine_lancement.php, qui produit includes/vitrine_lancement.html
 * et assets/lancement/. Pour la changer, modifier le site de lancement puis
 * relancer ce script, jamais la copie.
 *
 * Les étudiants passent par l'application ; les établissements ouvrent leur
 * espace partenaire (compte, événements, paiements) depuis ce bouton.
 */
require_once __DIR__ . '/includes/site.php';

// Un établissement ou un administrateur connecté va droit à son espace.
if (!empty($_SESSION['user_id'])) {
    header('Location: ' . accueilSelonType($_SESSION['user_type'] ?? null));
    exit;
}

// Le formulaire « Être prévenu du lancement » poste sur outsee.fr.
setSecurityHeaders(['https://outsee.fr']);
header('Content-Type: text/html; charset=utf-8');

// La copie vise la racine du domaine ; en local, le site vit sous un préfixe
// (/TitreRNCP/), que baseUrl() connaît.
$page = (string) file_get_contents(__DIR__ . '/includes/vitrine_lancement.html');
$prefixe = prefixeApplication();
if ($prefixe !== '') {
    $page = (string) preg_replace('~(?<=["\s,])/assets/lancement/~', $prefixe . '/assets/lancement/', $page);
    $page = str_replace(
        ['"/auth/login.php"', 'href="/"'],
        ['"' . $prefixe . '/auth/login.php"', 'href="' . $prefixe . '/"'],
        $page
    );
}
echo $page;

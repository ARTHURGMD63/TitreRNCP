<?php
/**
 * Reçoit les deux formulaires du site de lancement et les transmet par SMTP :
 *   - « lancement »  : un étudiant veut être prévenu de l'ouverture ;
 *   - « partenaire » : un établissement demande à rejoindre Outsee.
 *
 * Répond en JSON quand la page envoie le formulaire en arrière-plan, sinon
 * renvoie vers la page d'origine avec ?envoi=ok ou ?envoi=erreur.
 */

declare(strict_types=1);

require __DIR__ . '/envoi/smtp.php';

const LIMITE_PAR_HEURE = 5;

date_default_timezone_set('Europe/Paris');

function repondre(bool $ok, string $message, int $code = 200): never
{
    $json = str_contains($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json');
    if ($json) {
        http_response_code($code);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok' => $ok, 'message' => $message], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $pages = ['index.html' => '/', 'etablissements.html' => '/etablissements.html',
        'etablissements-sans-tarifs.html' => '/etablissements-sans-tarifs.html'];
    $page = $pages[$_POST['retour'] ?? ''] ?? (($_POST['type'] ?? '') === 'partenaire' ? '/etablissements.html' : '/');
    header('Location: ' . $page . '?envoi=' . ($ok ? 'ok' : 'erreur') . '#contact', true, 303);
    exit;
}

function champ(string $nom, int $max = 200): string
{
    $valeur = trim((string) ($_POST[$nom] ?? ''));
    $valeur = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $valeur) ?? '';

    return mb_substr($valeur, 0, $max);
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    header('Allow: POST');
    repondre(false, 'Méthode non autorisée.', 405);
}

// Piège à robots : ce champ est caché aux visiteurs. S'il est rempli, on fait
// comme si tout s'était bien passé, sans rien envoyer.
if (champ('site_web') !== '') {
    repondre(true, 'Merci, c\'est bien reçu.');
}

// Un formulaire rempli en moins de 3 secondes n'a pas été rempli par un humain.
$affiche = (int) ($_POST['t'] ?? 0);
if ($affiche > 0 && (time() * 1000 - $affiche) < 3000) {
    repondre(true, 'Merci, c\'est bien reçu.');
}

// Limite par adresse IP, pour qu'on ne puisse pas remplir la boîte de contact.
$ip = $_SERVER['REMOTE_ADDR'] ?? 'inconnue';
$compteur = sys_get_temp_dir() . '/outsee-lancement-' . hash('sha256', $ip) . '.json';
$envois = is_file($compteur) ? (json_decode((string) file_get_contents($compteur), true) ?: []) : [];
$envois = array_values(array_filter($envois, static fn ($t) => is_int($t) && $t > time() - 3600));
if (count($envois) >= LIMITE_PAR_HEURE) {
    repondre(false, 'Trop de demandes depuis cette connexion. Réessayez dans une heure.', 429);
}

$fichierConfig = __DIR__ . '/envoi/config.php';
if (!is_file($fichierConfig)) {
    error_log('[Outsee lancement] envoi/config.php manquant : copier config.exemple.php.');
    repondre(false, 'L\'envoi est momentanément indisponible. Écrivez-nous à contact@outsee.fr.', 503);
}
$config = require $fichierConfig;

$type = champ('type', 20);
$email = champ('email', 160);
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    repondre(false, 'Cette adresse e-mail ne semble pas valide.', 422);
}

if ($type === 'lancement') {
    $sujet = 'Lancement : ' . $email . ' veut être prévenu';
    $corps = "Une personne veut être prévenue du lancement d'Outsee.\n\n"
        . "E-mail : $email\n"
        . 'Date : ' . date('d/m/Y H:i') . "\n";
    $merci = 'C\'est noté ! Tu seras parmi les premiers prévenus.';
} elseif ($type === 'partenaire') {
    $etablissement = champ('etablissement', 120);
    $nom = champ('nom', 120);
    if ($etablissement === '' || $nom === '') {
        repondre(false, 'Indiquez au moins le nom de l\'établissement et le vôtre.', 422);
    }
    $categories = ['bar' => 'Bar ou afterwork', 'boite' => 'Boîte de nuit', 'restaurant' => 'Restaurant',
        'club' => 'Club de sport', 'culture' => 'Lieu culturel', 'bde' => 'BDE ou association', 'autre' => 'Autre'];
    $formules = ['essentiel' => 'Essentiel', 'premium' => 'Premium', 'club' => 'Club', 'bde' => 'BDE',
        'fondateur' => 'Offre Fondateur', '' => 'Pas encore choisie'];
    $categorie = $categories[champ('categorie', 20)] ?? 'Non précisé';
    $formule = $formules[champ('formule', 20)] ?? 'Pas encore choisie';
    $ville = champ('ville', 80);
    $telephone = champ('telephone', 30);
    $message = champ('message', 2000);

    $sujet = 'Partenaire : ' . $etablissement . ($ville !== '' ? ' (' . $ville . ')' : '');
    $corps = "Nouvelle demande de partenariat depuis le site.\n\n"
        . "Établissement : $etablissement\n"
        . "Type : $categorie\n"
        . 'Ville : ' . ($ville ?: 'non précisée') . "\n"
        . "Formule : $formule\n\n"
        . "Contact : $nom\n"
        . "E-mail : $email\n"
        . 'Téléphone : ' . ($telephone ?: 'non précisé') . "\n\n"
        . "Message :\n" . ($message ?: '(aucun)') . "\n\n"
        . 'Date : ' . date('d/m/Y H:i') . "\n";
    $merci = 'Merci, votre demande est bien partie. Nous vous répondons sous 48 heures.';
} else {
    repondre(false, 'Formulaire inconnu.', 400);
}

try {
    envoyerMessage($config, (string) $config['destinataire'], $sujet, $corps, $email);
} catch (Throwable $e) {
    error_log('[Outsee lancement] ' . $e->getMessage());
    repondre(false, 'L\'envoi a échoué. Réessayez, ou écrivez-nous à contact@outsee.fr.', 502);
}

$envois[] = time();
@file_put_contents($compteur, json_encode($envois), LOCK_EX);

repondre(true, $merci);

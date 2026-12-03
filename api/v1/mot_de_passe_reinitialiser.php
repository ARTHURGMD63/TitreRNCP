<?php
/**
 * POST /api/v1/mot_de_passe_reinitialiser.php — choisir un nouveau mot de passe
 * avec le code reçu par e-mail.
 *
 * Corps JSON : email, code (six chiffres), mot_de_passe.
 *
 * Toute erreur sur l'adresse ou le code — compte inconnu, code faux, expiré,
 * épuisé — se dit pareil : « Code invalide ou expiré ». Dire lequel des deux
 * est faux apprendrait à un tiers quelles adresses ont un compte.
 *
 * Après un succès, tous les appareils sont déconnectés (jetons révoqués) : si
 * quelqu'un d'autre tenait la session, c'est ce qu'on cherche à couper.
 */

require_once __DIR__ . '/_socle.php';
require_once __DIR__ . '/../../includes/security.php';
require_once __DIR__ . '/../../includes/compte.php';

apiExigerMethode('POST');

// Un code à six chiffres se devine en un million d'essais : la limite par
// code (cinq saisies) est la vraie protection, celle-ci borne en plus ce
// qu'une même machine peut tenter sur plusieurs adresses.
// Deux compteurs : par adresse IP, et par compte visé toutes adresses
// confondues (une attaque répartie sur plusieurs machines reste bornée).
//
// Le compteur PAR COMPTE ne compte que les essais faux sur un code qui existe
// vraiment (audit AUTH-4) : avant, n'importe qui envoyant « 000000 » dix fois
// avec l'adresse d'une victime lui interdisait de réinitialiser son mot de
// passe, même muni du bon code. Et il porte sur 24 heures (audit AUTH-5) :
// borné à 15 minutes seulement, il laissait près de mille essais par jour et
// par compte, de quoi deviner un code à six chiffres en quelques semaines.
$ip = ipClient();
$corps = apiCorps();
$email = trim(is_string($corps['email'] ?? null) ? $corps['email'] : '');
if (limiteAtteinte($pdo, 'reinit', $ip, 15, 900)
    || limiteAtteinte($pdo, 'reinit_compte', $ip, PHP_INT_MAX, REINIT_FENETRE_COMPTE_S, $email, REINIT_ECHECS_PAR_COMPTE)) {
    apiErreur('Trop de tentatives. Réessaie plus tard, ou demande un lien depuis le site.', 429, 'trop_de_tentatives');
}

$code  = trim(is_string($corps['code'] ?? null) ? $corps['code'] : '');
$pass  = is_string($corps['mot_de_passe'] ?? null) ? $corps['mot_de_passe'] : '';

// Seuls les échecs comptent contre la limite : une personne qui réussit ne doit
// pas se retrouver bloquée en voulant se connecter juste après.
$refuser = static function (bool $surUnVraiCode = false) use ($pdo, $ip, $email): never {
    enregistrerTentative($pdo, 'reinit', $ip);
    if ($surUnVraiCode) {
        enregistrerTentative($pdo, 'reinit_compte', $ip, $email);
    }
    apiErreur('Code invalide ou expiré.', 422, 'code_invalide');
};

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || !preg_match('/^\d{6}$/', $code)) {
    $refuser();
}

$compte = compteParEmail($pdo, $email);
if ($compte === null) {
    $refuser();
}
$stmt = $pdo->prepare('SELECT 1 FROM password_reset_codes WHERE email = ? AND expires_at > NOW()');
$stmt->execute([$compte['email']]);
$codeEnCours = (bool) $stmt->fetchColumn();
if (!codeReinitialisationVerifier($pdo, $compte['email'], $code)) {
    $refuser($codeEnCours);
}

// Le code est juste. Un mot de passe refusé ne le brûle pas : la personne
// corrige et renvoie, elle ne recommence pas depuis l'e-mail.
$minimum = longueurMinimaleMotDePasse($compte['type']);
if (mb_strlen($pass) < $minimum) {
    apiErreur("Le mot de passe doit faire au moins $minimum caractères.", 422, 'mot_de_passe');
}

codeReinitialisationAppliquer($pdo, $compte['id'], $compte['email'], $pass);

apiReponse(['success' => true]);

<?php
/**
 * POST /api/v1/telephone_code.php — envoyer le code SMS de l'inscription.
 *
 * Sans compte : on vérifie le numéro avant de créer le compte. Corps JSON :
 * { telephone: "06 12 34 56 78" }.
 *
 * Réponses :
 *   200 { verification: true, telephone, code_dev? } : un code est parti
 *       (code_dev seulement en développement) ;
 *   200 { verification: false, telephone } : l'envoi de SMS n'est pas
 *       configuré, l'inscription se fera sans code ;
 *   422 telephone, 429 code_recent / trop_de_tentatives, 502 envoi.
 *   Jamais de 409 : un numéro déjà pris reçoit la même réponse qu'un numéro
 *   libre (audit AUTH-1) ; le doublon est signalé après la saisie du code.
 *
 * Plafonds : 150 demandes par heure et par adresse IP (une salle entière
 * derrière un seul Wi-Fi), trois par heure et par numéro, 2 000 par jour
 * pour tout le service. Chaque SMS coûte : sans eux, un script viderait le
 * crédit. Voir telephoneLimiteSmsAtteinte().
 */

require_once __DIR__ . '/_socle.php';
require_once __DIR__ . '/../../includes/security.php';
require_once __DIR__ . '/../../includes/telephone.php';

apiExigerMethode('POST');

$corps     = apiCorps();
$telephone = telephoneNormaliser(is_scalar($corps['telephone'] ?? null) ? (string) $corps['telephone'] : '');

if ($telephone === null) {
    apiErreur('Saisis un numéro de mobile français (06 ou 07).', 422, 'telephone');
}

// RÉPONSE NEUTRE (audit AUTH-1). Ce point est anonyme : répondre ici
// « numéro déjà utilisé » permettait à n'importe qui de savoir, sans limite,
// si un numéro de mobile avait un compte Outsee. Le code part donc de la
// même façon que le numéro soit libre ou non ; le doublon n'est signalé
// qu'une fois le code SMS saisi (api/v1/inscription.php), c'est-à-dire au
// seul titulaire du numéro.
if (!telephoneVerificationRequise()) {
    apiReponse(['success' => true, 'verification' => false, 'telephone' => $telephone]);
}

$ip = ipClient();
if (telephoneLimiteSmsAtteinte($pdo, $ip, $telephone)) {
    apiErreur('Trop de codes demandés. Réessaie dans une heure.', 429, 'trop_de_tentatives');
}

$envoi = telephoneEnvoyerCode($pdo, $telephone);
if ($envoi['statut'] === 'plafond') {
    apiErreur("L'envoi de SMS est momentanément suspendu. Réessaie plus tard.", 503, 'sms_suspendu');
}
if ($envoi['statut'] === 'recent') {
    apiErreur("Un code vient d'être envoyé. Patiente une minute avant d'en demander un autre.", 429, 'code_recent');
}
enregistrerTentative($pdo, 'sms', $ip, $telephone);
if ($envoi['statut'] === 'echec') {
    apiErreur("Le SMS n'a pas pu être envoyé. Vérifie le numéro et réessaie.", 502, 'envoi');
}

apiReponse(['success' => true, 'verification' => true, 'telephone' => $telephone]
    + (isset($envoi['code_dev']) ? ['code_dev' => $envoi['code_dev']] : []));

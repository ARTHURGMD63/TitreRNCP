<?php
/**
 * Réglages d'envoi du site de lancement.
 *
 * Copier ce fichier en « config.php » dans le même dossier et le remplir.
 * config.php n'est jamais commité (.gitignore) : il contient le mot de passe
 * de la boîte d'envoi.
 *
 * Les valeurs ci-dessous sont celles de la messagerie OVH (MX Plan / Email Pro).
 */

return [
    // Boîte qui reçoit les demandes du site.
    'destinataire' => 'contact@outsee.fr',

    // Adresse d'envoi : une boîte du domaine, pour que SPF et DKIM passent.
    'expediteur'   => 'contact@outsee.fr',
    'nom'          => 'Site Outsee',

    'hote'         => 'ssl0.ovh.net',
    'port'         => 465,
    // 'ssl' = TLS direct (465), 'tls' = STARTTLS (587).
    'chiffrement'  => 'ssl',
    'utilisateur'  => 'contact@outsee.fr',
    'motdepasse'   => 'PascaleBoris2026',

    // true sur un poste de développement : rien ne part, les messages sont
    // écrits dans le dossier temporaire (outsee-lancement-mails.log).
    'simulation'   => false,
];

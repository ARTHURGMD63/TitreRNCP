<?php
/**
 * Politique relative aux cookies et autres traceurs.
 *
 * Texte relu par les avocats (retour du 18 décembre 2026). Même forme que
 * décrite dans includes/textes_legaux.php, qui charge ce fichier. Toute
 * modification du texte change aussi « maj ».
 */

return [
    'titre'    => 'Cookies et autres traceurs',
    'maj'      => '2026-12-23',
    'sections' => [
        ['titre' => '1. Ce qu\'est un traceur', 'blocs' => [
            ['type' => 'p', 'texte' => 'Un cookie ou traceur est une information enregistrée sur ton appareil (ordinateur, téléphone) ou lue sur celui-ci lorsque tu consultes un site ou utilises une application.'],
            ['type' => 'p', 'texte' => 'Les cookies ont de multiples usages : ils peuvent servir à mémoriser votre identifiant client auprès d\'un site marchand, le contenu courant de votre panier d\'achat, la langue d’affichage de la page web, un identifiant permettant de tracer votre navigation à des fins statistiques ou publicitaires, etc. Certains de ces usages sont strictement nécessaires aux fonctionnalités expressément demandées par l’utilisateur ou bien à l’établissement de la communication et donc exemptés de consentement. D’autres, qui ne correspondent pas à ces critères, nécessitent un consentement de l’utilisateur avant lecture ou écriture.'],
            ['type' => 'p', 'texte' => 'En naviguant sur le site, l’utilisateur les accepte. L’utilisateur devra toutefois donner son consentement quant à l’utilisation de certains cookies. A défaut d’acceptation, l’utilisateur est informé que certaines fonctionnalités ou pages risquent de lui être refusées. Le cas échéant, Outsee décline toute responsabilité concernant les conséquences liées à la dégradation des conditions de navigation qui interviennent en raison du choix de refuser, supprimer ou bloquer les cookies nécessaires au fonctionnement de l’application.'],
        ]],
        ['titre' => '2. Ce qu\'utilise Outsee', 'blocs' => [
            ['type' => 'p', 'texte' => '**2.1 Site outsee.fr et espace professionnel app.outsee.fr**'],
            ['type' => 'liste', 'items' => [
                '**Cookie de session (PHPSESSID) :** Maintenir la connexion de l\'établissement à son espace. Durée : Fin de la session ou déconnexion. Consentement : Non requis : strictement nécessaire.',
                '**Jeton de sécurité (CSRF), conservé en session :** Empêcher qu\'un autre site fasse agir l\'établissement à son insu. Durée : Fin de la session. Consentement : Non requis : strictement nécessaire.',
                '**Préférence d\'affichage (thème clair ou sombre) :** Garder ton choix, dans le stockage local du navigateur. Durée : Jusqu\'à effacement des données du navigateur. Consentement : Non requis : strictement nécessaire.',
            ]],
            ['type' => 'p', 'texte' => 'Aucun cookie de mesure d\'audience, publicitaire ou de réseau social n\'est déposé. Aucun bouton de partage chargé depuis un réseau social, aucune vidéo, carte ou police chargée depuis un serveur tiers n\'est intégrée.'],
            ['type' => 'p', 'texte' => '**2.2 Application mobile**'],
            ['type' => 'p', 'texte' => 'L\'application ne contient **aucun kit de développement (SDK) publicitaire, d\'analyse d\'audience ou de suivi** tiers. Elle n\'accède ni à l\'identifiant publicitaire de l\'appareil (IDFA, Android Advertising ID), ni à la liste de tes contacts. Elle n\'affiche donc pas la demande « autoriser le suivi » d\'iOS (App Tracking Transparency).'],
            ['type' => 'p', 'texte' => 'Elle enregistre sur ton téléphone, pour fonctionner :'],
            ['type' => 'liste', 'items' => [
                '**Jeton de connexion (trousseau sécurisé iOS / Keystore Android) :** Rester connecté. Durée : Jusqu\'à la déconnexion, 30 jours sans utilisation au plus.',
                '**Identifiant de notification (Expo, APNs, FCM) :** Recevoir les notifications, si tu les as autorisées dans les réglages de ton téléphone. Durée : Jusqu\'au retrait de l\'autorisation ou la désinstallation.',
                '**Copie locale de quelques écrans (pass, profil) :** Afficher ton pass sans réseau, à l\'entrée. Durée : Effacée à la déconnexion.',
                '**Préférences d\'affichage :** Thème, derniers filtres. Durée : Jusqu\'à la désinstallation.',
            ]],
            ['type' => 'p', 'texte' => 'Ces éléments sont strictement nécessaires au service que tu demandes, ou soumis à l\'autorisation du système (notifications) : ils ne nécessitent pas de recueil de consentement supplémentaire.'],
            ['type' => 'p', 'texte' => '**Carte sur Android.** L\'affichage de la carte utilise le Google Maps SDK, qui transmet à Google des données techniques (adresse IP, zone affichée) pour charger le fond de carte. Ce traitement est techniquement nécessaire à la fonction de carte que tu ouvres.'],
        ]],
        ['titre' => '3. Ce que tu peux faire', 'blocs' => [
            ['type' => 'p', 'texte' => 'Tu peux supprimer les cookies dans les réglages de ton navigateur (tu seras alors déconnecté), retirer l\'autorisation des notifications ou de la position dans les réglages du téléphone, et effacer les données locales en te déconnectant ou en désinstallant l\'application.'],
        ]],
        ['titre' => '4. Évolution', 'blocs' => [
            ['type' => 'p', 'texte' => 'Si Outsee intègre un jour un outil de mesure d\'audience, il sera soit configuré pour bénéficier de l\'exemption de consentement prévue par la CNIL (mesure strictement limitée, données anonymes, sans recoupement), soit soumis à ton accord préalable par un bandeau permettant de **refuser aussi facilement que d\'accepter**. Cette politique sera mise à jour avant.'],
        ]],
    ],
    'pied'     => 'Outsee — Arthur Gramond EI.',
];

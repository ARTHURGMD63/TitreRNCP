<?php
/**
 * Politique de confidentialité.
 *
 * Texte relu par les avocats (retour du 18 décembre 2026). Même forme que
 * décrite dans includes/textes_legaux.php, qui charge ce fichier. Toute
 * modification du texte change aussi « maj ».
 */

return [
    'titre'    => 'Politique de confidentialité',
    'maj'      => '2026-12-23',
    'sections' => [
        ['titre' => 'En bref', 'blocs' => [
            ['type' => 'liste', 'items' => [
                'Outsee sert à trouver des soirées, des activités sportives et culturelles étudiantes à Clermont-Ferrand, et à y entrer avec un pass.',
                'Nous ne vendons aucune donnée. Nous n\'affichons aucune publicité ciblée et n\'utilisons aucun traceur publicitaire.',
                'Quand tu t\'inscris à un événement, l\'établissement qui l\'organise voit ton prénom, ton nom, ton école, ta promotion, ta présence et ton numéro de téléphone — pour cet événement seulement. Il ne reçoit aucun fichier.',
                'Tu peux télécharger toutes tes données et supprimer ton compte depuis l\'application, en deux gestes.',
                'Une question : contact@outsee.fr. Une réclamation : la CNIL.',
            ]],
        ]],
        ['titre' => '1. Qui est responsable de tes données', 'blocs' => [
            ['type' => 'p', 'texte' => '**Arthur Gramond EI**, entrepreneur individuel, nom commercial Outsee — 23 rue Riquet, 63000 Clermont-Ferrand — SIREN 133 236 638 — contact@outsee.fr.'],
            ['type' => 'p', 'texte' => 'Il est responsable des traitements décrits ci-dessous, au sens de l\'article 4.7 du règlement (UE) 2016/679 (« **RGPD** »). Aucun délégué à la protection des données n\'a été désigné, cette désignation n\'étant pas obligatoire au regard de l\'article 37 du RGPD ; les demandes sont traitées par Arthur Gramond.'],
            ['type' => 'p', 'texte' => 'Les **établissements** (bars, boîtes de nuit, clubs de sport, BDE, lieux culturels) qui reçoivent des données de leurs inscrits sont responsables, chacun pour son compte, de l\'usage qu\'ils en font (voir point 5).'],
        ]],
        ['titre' => '2. À qui s\'applique cette politique', 'blocs' => [
            ['type' => 'liste', 'items' => [
                '**Étudiant ou utilisateur de l\'application :** Toutes, sauf 4.10 et 4.11',
                '**Établissement (gérant, personnel) :** 4.1, 4.2, 4.10, 4.11, et 5 à 12',
                '**Visiteur du site outsee.fr :** 4.12, 9',
                '**Prospect contacté par Outsee :** 4.11',
            ]],
        ]],
        ['titre' => '3. Les données que nous collectons', 'blocs' => [
            ['type' => 'liste', 'items' => [
                '**Identité et compte :** Prénom, nom, adresse e-mail, pseudo, mot de passe (stocké haché, jamais lisible), date de naissance, ville, photo de profil (facultative), date d\'acceptation des CGU. Origine : Toi.',
                '**Téléphone :** Numéro de mobile, date de vérification ; le code SMS n\'est conservé que sous forme d\'empreinte, 10 minutes au plus. Origine : Toi.',
                '**Profil étudiant :** École, promotion, centres d\'intérêt, réglage « compte privé ». Origine : Toi.',
                '**Activité :** Inscriptions aux événements, pass et numéro de billet, présence validée à l\'entrée (scan), créneaux sportifs, sorties culturelles, squads, invitations, abonnements à des personnes et à des lieux, avis et notes, photos de soirée et leurs légendes, badges, points d\'expérience (XP), classement, économies réalisées. Origine : Toi et l\'usage du Service.',
                '**Relations :** Personnes suivies et qui te suivent, blocages, signalements émis ou reçus. Origine : Toi et les autres utilisateurs.',
                '**Position :** Coordonnées GPS, seulement au moment où tu cherches autour de toi et si tu l\'as autorisé ; non enregistrées sur nos serveurs. Origine : Ton téléphone.',
                '**Notifications :** Identifiant technique de notification de ton appareil, préférences par catégorie, historique des envois. Origine : Ton téléphone.',
                '**Établissements :** Identité et coordonnées du gérant et du personnel, fiche du lieu, photos, événements, abonnement, achats, factures, identifiants Stripe (jamais le numéro de carte). Origine : L\'établissement.',
                '**Prospects :** Nom de l\'établissement, nom, fonction, e-mail et téléphone professionnels du contact, historique des échanges. Origine : Sources publiques (site, réseaux sociaux, annuaires), échanges directs.',
                '**Techniques :** Adresse IP, tentatives de connexion, journaux techniques et d\'erreurs, heures d\'utilisation de l\'application, version de l\'application, modèle d\'appareil. Origine : L\'usage du Service.',
            ]],
            ['type' => 'p', 'texte' => 'Nous ne collectons **aucune donnée sensible** au sens de l\'article 9 du RGPD (santé, opinions, orientation sexuelle…). N\'en écris pas dans les champs libres (légende, avis, biographie).'],
        ]],
        ['titre' => '4. Pourquoi nous les utilisons, et sur quel fondement', 'blocs' => [
            ['type' => 'p', 'texte' => '**4.1 Créer et gérer ton compte, te connecter en sécurité**'],
            ['type' => 'p', 'texte' => 'Fondement : **exécution du contrat** (CGU), art. 6.1.b RGPD. Pour la sécurité (limitation des tentatives, double authentification des administrateurs, détection d\'abus) : **intérêt légitime** à protéger le Service et ses utilisateurs, art. 6.1.f.'],
            ['type' => 'p', 'texte' => '**4.2 Vérifier l\'âge**'],
            ['type' => 'p', 'texte' => 'L\'application oriente vers des établissements qui servent de l\'alcool et chaque événement a un âge minimum (18 ans au moins). Ta date de naissance sert à refuser l\'inscription en dessous de cet âge et à l\'afficher à l\'entrée.
Fondement : **intérêt légitime** (protection des mineurs, respect par les établissements de l\'article L. 3342-1 du Code de la santé publique) et **exécution du contrat**.'],
            ['type' => 'p', 'texte' => '**4.3 Vérifier ton numéro de téléphone**'],
            ['type' => 'p', 'texte' => 'Un numéro ne sert qu\'à un seul compte : cela limite les faux comptes, les inscriptions fictives qui bloquent des places et les abus.
Fondement : **intérêt légitime** (sécurité et loyauté du Service).'],
            ['type' => 'p', 'texte' => '**4.4 Inscriptions, pass et entrée aux événements**'],
            ['type' => 'p', 'texte' => 'Réserver une place, générer ton pass (QR code et billet PDF numéroté), valider ta présence au scan, gérer la liste d\'attente, t\'envoyer un rappel.
Fondement : **exécution du contrat**.'],
            ['type' => 'p', 'texte' => '**4.5 Permettre à l\'établissement de te joindre**'],
            ['type' => 'p', 'texte' => 'L’établissement organisateur voit ton numéro de téléphone jusqu’à 30 jours après la fin de l’événement, pour te joindre **au sujet de cet événement** (annulation, changement d’horaire, objet perdu).
Fondement : **intérêt légitime** (permettre à l’établissement de te joindre au sujet de l’événement), **avec possibilité pour toi de t’y opposer simplement en écrivant à contact@outsee.fr**.'],
            ['type' => 'p', 'texte' => '**4.6 Fonctions sociales**'],
            ['type' => 'p', 'texte' => 'Profil public, suivre des personnes et des lieux, squads, invitations, créneaux sportifs, avis, photos de soirée, badges et classement.
Fondement : **exécution du contrat**.'],
            ['type' => 'p', 'texte' => 'Ce que voient les autres utilisateurs :'],
            ['type' => 'liste', 'items' => [
                '**ton profil** : prénom, nom, photo, école, promotion, badges, niveau ; si ton compte est **privé**, seuls les gens que tu acceptes voient tes activités et tes photos ;',
                'tes avis : ta note, fondue dans la moyenne de l\'établissement ; ton commentaire n\'est pas affiché publiquement ;',
                '**tes photos de soirée** : pendant la soirée, les autres utilisateurs ; après la soirée, seulement les personnes dont l\'entrée a été validée à cette même soirée ;',
                '**le classement** : ton niveau, parmi tes amis, ton école ou ta ville.',
            ]],
            ['type' => 'p', 'texte' => '**4.7 Notifications**'],
            ['type' => 'p', 'texte' => 'Rappels, nouvelles d\'un lieu que tu suis, invitations, activité de tes amis. Les **notifications d\'un lieu que tu suis** peuvent annoncer un événement mis en avant par ce lieu contre paiement ; elles sont alors signalées comme telles.
Fondement : ton **consentement**, donné en autorisant les notifications sur ton téléphone ; tu le retires à tout moment, globalement dans les réglages du téléphone, ou catégorie par catégorie dans l\'application.'],
            ['type' => 'p', 'texte' => '**4.8 Mettre en avant des événements**'],
            ['type' => 'p', 'texte' => 'Le fil « Explore » montre les événements à venir selon les filtres que tu choisis, dans le même ordre pour tout le monde : en cours, puis mis en avant, puis « flash », puis par date. Un établissement peut payer pour figurer en tête du fil pendant une durée limitée : l\'événement porte alors la mention « **Sponsorisé** ». Ce classement n\'utilise **aucun profilage** et ne produit aucun effet juridique te concernant.
Fondement : **exécution du contrat** pour le classement ; **intérêt légitime** de l\'éditeur et de l\'établissement pour la mise en avant.'],
            ['type' => 'p', 'texte' => '**4.9 Modération et sécurité des personnes**'],
            ['type' => 'p', 'texte' => 'Traiter les signalements, masquer une photo ou un avis, suspendre un compte, répondre aux réquisitions des autorités.
Fondement : **intérêt légitime** (sécurité des utilisateurs, respect des CGU) et **obligation légale** (règlement (UE) 2022/2065, dit DSA ; réquisitions judiciaires).'],
            ['type' => 'p', 'texte' => '**4.10 Établissements : contrat, facturation, statistiques**'],
            ['type' => 'p', 'texte' => 'Gérer l\'espace professionnel, l\'abonnement, les achats et la facturation ; tenir la comptabilité ; fournir à chaque établissement des **statistiques agrégées** sur ses propres événements (taux de présence, répartition par école, heures d\'affluence).
Fondement : **exécution du contrat** (CGV), **obligation légale** (art. L. 123-22 du Code de commerce, art. L. 102 B du Livre des procédures fiscales) et **intérêt légitime** pour les statistiques.'],
            ['type' => 'p', 'texte' => '**4.11 Prospection auprès des établissements**'],
            ['type' => 'p', 'texte' => 'Contacter des établissements susceptibles de devenir partenaires, et suivre nos échanges avec eux.
Fondement : **intérêt légitime** (développement commercial). La prospection par e-mail auprès de professionnels porte sur une offre en rapport avec leur activité et chaque message permet de s\'y opposer simplement (art. L. 34-5 du Code des postes et des communications électroniques, position de la CNIL sur la prospection B2B). Si nous n\'avons pas collecté vos coordonnées auprès de vous, nous vous informons de leur origine lors du premier contact (art. 14 RGPD).'],
            ['type' => 'p', 'texte' => '**4.12 Site outsee.fr : liste d\'attente et formulaires**'],
            ['type' => 'p', 'texte' => 'Prévenir de l\'ouverture de l\'application, gérer le parrainage, répondre aux demandes de démonstration et de partenariat.
Fondement : **consentement** (liste d\'attente) ; **mesures précontractuelles** prises à ta demande (démo, partenariat).'],
            ['type' => 'p', 'texte' => '**4.13 Améliorer et faire fonctionner le Service**'],
            ['type' => 'p', 'texte' => 'Mesurer la fréquentation par heure (heures de pointe), corriger les erreurs techniques, produire des statistiques internes agrégées.
Fondement : **intérêt légitime**. Ces mesures sont faites sur nos propres serveurs, sans outil tiers d\'analyse d\'audience.'],
            ['type' => 'p', 'texte' => '**Décisions automatisées**'],
            ['type' => 'p', 'texte' => 'Aucune décision produisant des effets juridiques ou t\'affectant de manière significative n\'est prise sur le seul fondement d\'un traitement automatisé (art. 22 RGPD). Le refus d\'inscription sous l\'âge minimum est une règle fixe, appliquée à la date de naissance que tu as déclarée ; tu peux la contester en nous écrivant.'],
        ]],
        ['titre' => '5. Qui reçoit tes données', 'blocs' => [
            ['type' => 'p', 'texte' => '**Nous ne vendons, ne louons et ne cédons aucune donnée.**'],
            ['type' => 'p', 'texte' => '**5.1 Les établissements**'],
            ['type' => 'p', 'texte' => 'Pour chaque événement auquel tu t\'inscris, l\'établissement organisateur (et l\'établissement co-organisateur, le cas échéant) accède, dans son espace et pour cet événement seulement, à : prénom, nom, photo, école, promotion, statut (inscrit, présent, annulé), numéro de téléphone (30 jours après l\'événement au plus) et, au scan, date de naissance. Il voit aussi des statistiques agrégées sans identité. Il ne peut **exporter aucun fichier** nominatif.'],
            ['type' => 'p', 'texte' => 'L\'établissement s\'engage par contrat (CGV, art. 9 et accord de traitement des données) à n\'utiliser ces données que pour l\'organisation de l\'événement : ni prospection, ni fichier client, ni cession. Pour cet usage, il est responsable de traitement distinct.'],
            ['type' => 'p', 'texte' => '**5.2 Nos prestataires (sous-traitants, art. 28 RGPD)**'],
            ['type' => 'liste', 'items' => [
                '**Hostinger International Ltd (Chypre) :** Hébergement du serveur, de la base de données et des fichiers. Lieu de traitement : France. Encadrement d\'un transfert : Aucun transfert.',
                '**OVH SAS (France) :** Nom de domaine, messagerie, envoi des e-mails et des SMS de vérification. Lieu de traitement : France. Encadrement d\'un transfert : Aucun transfert.',
                '**Stripe Payments Europe Ltd (Irlande) :** Paiement et facturation des établissements. Lieu de traitement : UE, et États-Unis. Encadrement d\'un transfert : Cadre de protection des données UE–États-Unis, clauses contractuelles types.',
                '**650 Industries Inc., « Expo » (États-Unis) :** Acheminement des notifications vers les téléphones. Lieu de traitement : États-Unis. Encadrement d\'un transfert : Clauses contractuelles types.',
                '**Google Ireland Ltd / Google LLC — Firebase Cloud Messaging :** Notifications Android. Lieu de traitement : UE, États-Unis. Encadrement d\'un transfert : Cadre UE–États-Unis, clauses contractuelles types.',
                '**Apple Inc. — Apple Push Notification service :** Notifications iPhone. Lieu de traitement : États-Unis. Encadrement d\'un transfert : Cadre UE–États-Unis, clauses contractuelles types.',
                '**Google — Maps SDK for Android :** Affichage de la carte sur Android. Lieu de traitement : UE, États-Unis. Encadrement d\'un transfert : Cadre UE–États-Unis.',
                '**Fondation OpenStreetMap — Nominatim :** Conversion des adresses des établissements en coordonnées (aucune donnée d\'étudiant). Lieu de traitement : Royaume-Uni. Encadrement d\'un transfert : Décision d\'adéquation.',
            ]],
            ['type' => 'p', 'texte' => '**5.3 Les autres utilisateurs**'],
            ['type' => 'p', 'texte' => 'Selon ce que tu publies et le réglage de ton compte (point 4.6).'],
            ['type' => 'p', 'texte' => '**5.4 Les autorités**'],
            ['type' => 'p', 'texte' => 'Sur réquisition légale (autorité judiciaire, police, gendarmerie), dans les limites de la loi.'],
        ]],
        ['titre' => '6. Combien de temps nous les gardons', 'blocs' => [
            ['type' => 'liste', 'items' => [
                '**Compte étudiant actif :** Tant que le compte est utilisé.',
                '**À la suppression du compte :** Effacement immédiat des données d\'identité, du téléphone, de la photo, des abonnements, des avis, des photos de soirée et des appareils ; seules restent, sans ton nom, tes présences passées avec ton école et ta promotion, pour que les statistiques des établissements restent exactes',
                '**Numéro de téléphone :** Tant que le compte est actif ; visible de l\'établissement 30 jours après la fin de l\'événement',
                '**Code de vérification SMS :** 10 minutes, effacé dès qu\'il a servi',
                '**Jetons de réinitialisation de mot de passe :** 1 jour après leur expiration',
                '**Session dans l\'application :** 30 jours après la dernière utilisation (1 jour pour un administrateur)',
                '**Tentatives de connexion (avec adresse IP) :** 7 jours',
                '**Heures d\'utilisation de l\'application :** 120 jours',
                '**Historique des notifications envoyées :** 30 jours ; appareil inactif : 180 jours',
                '**Journal des erreurs de l\'application :** 30 jours après correction, 90 jours au plus',
                '**Journaux techniques du serveur :** 8 semaines',
                '**Signalements et décisions de modération :** Jusqu\'à la suppression du compte de la personne qui signale ou qui est signalée',
                '**Inscriptions et présences nominatives :** Tant que le compte existe ; anonymisées à sa suppression',
                '**Compte établissement :** Durée du contrat, puis 5 ans pour la preuve de la relation commerciale (art. 2224 du Code civil)',
                '**Factures et pièces comptables :** 10 ans (art. L. 123-22 du Code de commerce)',
                '**Paiements non aboutis :** 90 jours',
                '**Prospects :** 3 ans après le dernier contact émanant du prospect',
                '**Liste d\'attente du site :** Jusqu\'à l\'ouverture de l\'application dans ta ville, au plus 3 ans',
            ]],
        ]],
        ['titre' => '7. Tes droits', 'blocs' => [
            ['type' => 'p', 'texte' => 'Tu disposes des droits d\'**accès**, de **rectification**, d\'**effacement**, de **limitation**, de **portabilité** et d\'**opposition** (art. 15 à 21 RGPD), du droit de **retirer ton consentement** à tout moment, et du droit de définir des **directives** sur le sort de tes données après ton décès (art. 85 de la loi n° 78-17 du 6 janvier 1978).'],
            ['type' => 'p', 'texte' => 'Directement dans l\'application :'],
            ['type' => 'liste', 'items' => [
                '**Télécharger tes données** : « Moi » › « Télécharger mes données » — un fichier qui contient tout ce que nous savons de toi ;',
                '**Modifier ton profil** : « Moi » › modifier le profil ;',
                '**Rendre ton compte privé**, **bloquer** quelqu\'un ;',
                '**Choisir tes notifications** : « Moi » › « Notifications » ;',
                '**Supprimer ton compte** : « Moi » › « Supprimer mon compte ».',
            ]],
            ['type' => 'p', 'texte' => 'Par écrit : **contact@outsee.fr**, ou par courrier à l\'adresse du point 1. Nous répondons sous **un mois**, prolongeable de deux mois si la demande est complexe, auquel cas nous te prévenons. Nous pouvons te demander de prouver ton identité en cas de doute raisonnable.'],
            ['type' => 'p', 'texte' => 'Si tu estimes que tes droits ne sont pas respectés, tu peux saisir la **CNIL** : cnil.fr, 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07.'],
            ['type' => 'p', 'texte' => 'Tu peux aussi t\'inscrire sur la liste d\'opposition au démarchage téléphonique Bloctel (bloctel.gouv.fr).'],
        ]],
        ['titre' => '8. Sécurité', 'blocs' => [
            ['type' => 'p', 'texte' => 'Mots de passe hachés (bcrypt) ; échanges chiffrés (HTTPS/TLS) ; jeton de connexion de l\'application stocké dans le trousseau sécurisé du téléphone et révoqué au changement de mot de passe ; double authentification obligatoire pour les administrateurs ; limitation des tentatives ; codes SMS stockés sous forme d\'empreinte ; accès aux données des inscrits limité à l\'établissement organisateur ; sauvegardes quotidiennes ; correctifs de sécurité appliqués régulièrement.'],
            ['type' => 'p', 'texte' => 'En cas de violation de données présentant un risque pour tes droits, nous la notifions à la CNIL dans les 72 heures et, si le risque est élevé, nous te prévenons directement (art. 33 et 34 RGPD).'],
            ['type' => 'p', 'texte' => 'Ces mesures sont choisies et mises à jour de manière à assurer un niveau de sécurité approprié au risque, conformément à l’article 32 du RGPD.'],
        ]],
        ['titre' => '9. Cookies et stockage sur ton appareil', 'blocs' => [
            ['type' => 'p', 'texte' => '**Site et espace professionnel.** Un seul cookie, strictement nécessaire : le cookie de session qui maintient la connexion des établissements (supprimé à la fermeture du navigateur ou à la déconnexion), auquel est rattaché un jeton de sécurité contre la falsification de requêtes. Aucun cookie publicitaire, de réseau social ou de mesure d\'audience. Ce cookie étant exempté de consentement (art. 82 de la loi n° 78-17), aucun bandeau n\'est affiché.'],
            ['type' => 'p', 'texte' => '**Application.** Elle conserve sur ton téléphone ton jeton de connexion (trousseau sécurisé), tes préférences, et une copie de quelques écrans (ton pass, ton profil) pour fonctionner sans réseau. Tout est effacé à la déconnexion. L\'application n\'intègre **aucun kit de publicité ou de mesure d\'audience** tiers.'],
            ['type' => 'p', 'texte' => 'Permissions demandées, toujours au moment où elles servent et jamais en arrière-plan :'],
            ['type' => 'liste', 'items' => [
                '**Position** (« pendant l\'utilisation » seulement) : te situer sur la carte ;',
                '**Caméra** : photo de profil, photo de soirée, et, pour les établissements, scan des pass ;',
                '**Photos** : choisir une image ;',
                '**Notifications** : voir point 4.7.',
            ]],
        ]],
        ['titre' => '10. Mineurs', 'blocs' => [
            ['type' => 'p', 'texte' => 'Outsee est réservé aux personnes **majeures**. Nous supprimons tout compte dont nous apprenons qu\'il appartient à un mineur.'],
        ]],
        ['titre' => '11. Modifications', 'blocs' => [
            ['type' => 'p', 'texte' => 'Nous pouvons modifier cette politique, notamment à l\'arrivée d\'une nouvelle fonctionnalité ou d\'un nouveau prestataire. Toute modification importante est annoncée dans l\'application avant son entrée en vigueur. La date de mise à jour figure en bas de page ; les versions précédentes sont disponibles sur demande.'],
        ]],
        ['titre' => '12. Nous écrire', 'blocs' => [
            ['type' => 'p', 'texte' => 'contact@outsee.fr — Arthur Gramond EI (Outsee), 23 rue Riquet, 63000 Clermont-Ferrand.'],
        ]],
    ],
    'pied'     => 'Outsee — Arthur Gramond EI.',
];

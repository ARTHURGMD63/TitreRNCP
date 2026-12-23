<?php
/**
 * Conditions générales d'utilisation (étudiants).
 *
 * Texte relu par les avocats (retour du 18 décembre 2026). Même forme que
 * décrite dans includes/textes_legaux.php, qui charge ce fichier. Toute
 * modification du texte change aussi « maj ».
 */

return [
    'titre'    => 'Conditions Générales d\'Utilisation',
    'maj'      => '2026-12-23',
    'sections' => [
        ['blocs' => [
            ['type' => 'p', 'texte' => 'Les présentes Conditions Générales d’Utilisation (ci-après « CGU ») sont accessibles à tout moment sur l’application. Outsee se réserve le droit de modifier ou de mettre à jour à tout moment les présentes CGU. Les modifications prendront effet dès leur publication sur l’application.'],
            ['type' => 'p', 'texte' => 'Tout utilisateur consultant le Site est réputé avoir pris au préalable connaissance des présentes CGU et les avoir acceptées sans réserve.'],
        ]],
        ['titre' => 'Article 1 — Objet et acceptation', 'blocs' => [
            ['type' => 'p', 'texte' => '1.1 Les présentes conditions générales d\'utilisation (« **CGU** ») régissent l\'utilisation de l\'application mobile Outsee et des services associés (le « **Service** »), édités par **Arthur Gramond EI**, entrepreneur individuel, nom commercial Outsee, 23 rue Riquet, 63000 Clermont-Ferrand, SIREN 133 236 638 (l\'« **Éditeur** » ou « **nous** »).'],
            ['type' => 'p', 'texte' => '1.2 Outsee permet de découvrir des soirées, des activités sportives et des sorties culturelles proposées par des établissements, de s\'y inscrire, d\'y entrer avec un pass, de bénéficier des avantages annoncés et de s\'y retrouver entre amis.'],
            ['type' => 'p', 'texte' => '1.3 En créant un compte, tu acceptes les CGU et tu reconnais avoir pris connaissance de la Politique de confidentialité. L\'acceptation est horodatée. Les CGU sont consultables à tout moment dans l\'application (« Moi ») et sur app.outsee.fr.'],
            ['type' => 'p', 'texte' => '1.4 Les CGU sont conclues entre toi et l’Éditeur ; les établissements restent des tiers au présent contrat et agissent sous leur seule responsabilité lorsqu’ils organisent des événements.'],
        ]],
        ['titre' => 'Article 2 — Définitions', 'blocs' => [
            ['type' => 'liste', 'items' => [
                '**Utilisateur** : personne physique majeure titulaire d\'un compte Outsee à titre personnel.',
                '**Établissement** : professionnel ou association (bar, boîte de nuit, club de sport, lieu culturel, BDE…) qui publie des événements sur Outsee.',
                '**Événement** : soirée, créneau sportif, sortie culturelle ou activité publiée par un Établissement.',
                '**Pass** : billet électronique nominatif, numéroté, matérialisé par un QR code, qui permet d\'entrer à un Événement et de bénéficier de l\'avantage annoncé.',
                '**Contenu utilisateur** : tout ce que tu publies : photo de profil, photo de soirée et sa légende, avis, nom de squad, message d\'invitation.',
            ]],
        ]],
        ['titre' => 'Article 3 — Accès au Service', 'blocs' => [
            ['type' => 'p', 'texte' => '3.1 Le Service est réservé aux personnes **âgées de 18 ans révolus**. En t\'inscrivant, tu déclares être majeur et fournir une date de naissance exacte. Un compte ouvert par un mineur est supprimé dès que nous en avons connaissance.'],
            ['type' => 'p', 'texte' => '3.2 Le Service est **gratuit** pour l\'Utilisateur. Aucun achat n\'est proposé dans l\'application. Les avantages (remises, entrée offerte, consommation offerte) sont consentis par les Établissements et payés, le cas échéant, sur place, auprès d\'eux.'],
            ['type' => 'p', 'texte' => '3.3 L\'accès suppose un téléphone compatible et une connexion à internet, à ta charge. Toute connexion est présumée effectuée par l’utilisateur.'],
            ['type' => 'p', 'texte' => '3.4 Le Service est fourni « en l’état » de ses fonctionnalités au jour où tu l’utilises ; il peut évoluer sans que nous soyons tenus de maintenir chaque fonctionnalité à l’identique.'],
        ]],
        ['titre' => 'Article 4 — Ton compte et ton numéro de téléphone', 'blocs' => [
            ['type' => 'p', 'texte' => '4.1 Tu t\'engages à fournir des informations exactes et à les tenir à jour, à garder ton mot de passe confidentiel et à nous prévenir sans délai de toute utilisation non autorisée de ton compte. Un compte est **personnel** : il ne peut être ni prêté, ni cédé, ni vendu. Une même personne ne détient qu\'un compte.'],
            ['type' => 'p', 'texte' => '4.2 Tu fournis un numéro de téléphone mobile, qui peut être vérifié par un code envoyé par SMS. **Un numéro ne peut servir qu\'à un seul compte.**'],
            ['type' => 'p', 'texte' => '4.3 Lorsque tu t\'inscris à un Événement, l\'Établissement qui l\'organise peut voir ton numéro **jusqu\'à 30 jours après la fin de l\'Événement**, pour te joindre **au sujet de cet Événement uniquement** (annulation, changement d\'horaire, objet perdu). Il s\'est engagé envers nous à ne pas s\'en servir à d\'autres fins, notamment publicitaires. Tout usage abusif peut nous être signalé (article 10).'],
            ['type' => 'p', 'texte' => '4.4 Tu peux choisir de ne pas transmettre ton numéro aux Établissements, en écrivant à contact@outsee.fr ; dans ce cas, ils ne pourront te joindre que par l’application (notifications).'],
        ]],
        ['titre' => 'Article 5 — Événements, pass et avantages', 'blocs' => [
            ['type' => 'p', 'texte' => '5.1 **Organisateur.** Chaque Événement est organisé par un Établissement, **seul responsable** de son déroulement, de son contenu, de sa sécurité, du respect de la réglementation qui s\'y applique et des avantages qu\'il annonce. L\'Éditeur n\'organise pas les Événements et n\'est pas partie au rapport entre toi et l\'Établissement.'],
            ['type' => 'p', 'texte' => '5.2 **Inscription.** L\'inscription est confirmée dans la limite des places ouvertes ; au-delà, tu peux rejoindre une liste d\'attente. Tu peux annuler ton inscription depuis l\'application jusqu\'au début de l\'Événement ; merci de le faire si tu ne viens pas, pour libérer la place.'],
            ['type' => 'p', 'texte' => '5.3 **Pass.** Le pass est **nominatif, personnel, valable une seule fois** et pour le seul Événement indiqué. Il ne peut être **ni cédé, ni revendu**, à titre gratuit ou onéreux. Il est présenté à l\'entrée avec une **pièce d\'identité**. Toute capture, copie ou reproduction du QR code est sans effet : seul le premier scan est accepté.'],
            ['type' => 'p', 'texte' => '5.4 **Âge minimum.** Chaque Événement a un âge minimum, fixé par l\'Établissement (18 ans au moins), affiché sur l\'Événement et sur le pass. L\'inscription est refusée si tu n\'as pas cet âge le jour de l\'Événement.'],
            ['type' => 'p', 'texte' => '5.5 **Accès.** L\'Établissement reste **seul maître de son entrée**. Il peut refuser l\'accès, notamment pour l\'âge, la tenue, l\'état d\'ébriété, le comportement, la sécurité ou la capacité de la salle, dans le respect de la loi, et notamment de l\'interdiction des discriminations (art. 225-1 et 225-2 du Code pénal). Un refus d\'entrée ou un Événement annulé ne t\'ouvre aucun droit à indemnisation contre l\'Éditeur, le pass étant gratuit. Tu peux nous signaler un refus que tu estimes discriminatoire : nous en tirerons les conséquences dans notre relation avec l\'Établissement.'],
            ['type' => 'p', 'texte' => '5.6 **Avantages.** L\'avantage annoncé (remise, entrée ou consommation offerte) est accordé par l\'Établissement, sur présentation du pass validé au scan, selon les conditions qu\'il a affichées. Nous ne pouvons pas garantir sa disponibilité, mais nous retirons de l\'application un Établissement qui n\'honore pas de façon répétée ses avantages.'],
            ['type' => 'p', 'texte' => '5.7 **Alcool.** L\'abus d\'alcool est dangereux pour la santé, à consommer avec modération. Ne prends jamais le volant après avoir bu.'],
        ]],
        ['titre' => 'Article 6 — Fonctions sociales', 'blocs' => [
            ['type' => 'p', 'texte' => '6.1 Tu peux suivre d\'autres Utilisateurs et des Établissements, créer ou rejoindre des squads, inviter des amis, rejoindre des créneaux sportifs, obtenir des badges et des points d\'expérience, et apparaître dans un classement (amis, école, ville).'],
            ['type' => 'p', 'texte' => '6.2 Ton profil public montre ton prénom, ton nom, ta photo, ton école, ta promotion, tes badges et ton niveau. En rendant ton compte **privé**, tu réserves tes activités et tes photos aux personnes que tu acceptes.'],
            ['type' => 'p', 'texte' => '6.3 Tu peux **bloquer** un Utilisateur : il ne voit plus ton profil ni tes contenus et ne peut plus interagir avec toi.'],
            ['type' => 'p', 'texte' => '6.4 Les rencontres qui se nouent grâce au Service se déroulent sous la seule responsabilité des personnes concernées. Reste prudent avec les inconnus et signale tout comportement inquiétant.'],
            ['type' => 'p', 'texte' => '6.5 Nous te déconseillons fortement de communiquer des informations sensibles (adresse de domicile, informations bancaires, documents d’identité) à d’autres Utilisateurs via le Service.'],
        ]],
        ['titre' => 'Article 7 — Tes contenus', 'blocs' => [
            ['type' => 'p', 'texte' => '7.1 Tu es seul responsable des Contenus utilisateur que tu publies. Tu garantis en détenir les droits et qu\'ils respectent la loi et les présentes CGU.'],
            ['type' => 'p', 'texte' => '7.2 **Photos de soirée et droit à l\'image.** Tu ne peux publier une photo sur laquelle une autre personne est reconnaissable qu\'avec **son accord**. Toute personne qui apparaît sur une photo peut en obtenir le retrait en la signalant ; nous la masquons sans délai, sans avoir à apprécier le bien-fondé de la demande. Les photos de soirée ne sont visibles que pendant la soirée, puis des seules personnes dont l\'entrée y a été validée.'],
            ['type' => 'p', 'texte' => '7.3 **Licence.** Pour faire fonctionner le Service, tu nous accordes, pour le monde entier et pour la durée de publication, une licence gratuite, non exclusive, de reproduction, de représentation et d\'adaptation technique (recadrage, compression) de tes Contenus utilisateur, **dans le Service uniquement**. Nous ne les utilisons pas dans notre communication sans ton accord exprès et distinct. La licence prend fin à la suppression du contenu ou de ton compte, sous réserve des délais techniques d\'effacement des sauvegardes.'],
            ['type' => 'p', 'texte' => '7.4 Tu t’engages à ne pas publier de contenus comportant des données sensibles (santé, opinions, orientation sexuelle, etc.) ni d’informations permettant d’identifier un tiers sans son accord.'],
        ]],
        ['titre' => 'Article 8 — Avis', 'blocs' => [
            ['type' => 'p', 'texte' => '8.1 Seul un Utilisateur dont l\'entrée à l\'Événement **a été validée au scan** peut laisser un avis sur cet Événement, une fois. L\'avis comprend une note de 1 à 5 et, éventuellement, un commentaire.'],
            ['type' => 'p', 'texte' => '8.2 **Information sur les avis** (art. L. 111-7-2 et D. 111-17 du Code de la consommation) : les avis sont publiés sans contrepartie, ni de l\'Éditeur ni de l\'Établissement ; les notes sont agrégées en une moyenne, calculée sur l\'ensemble des avis, sans pondération, et les commentaires ne sont pas affichés publiquement ; ils ne sont pas contrôlés avant publication, mais ne peuvent venir que de personnes présentes à l\'Événement ; un avis reste en ligne tant que son auteur ne le supprime pas, sauf retrait pour manquement aux CGU ; l\'Établissement ne peut ni supprimer ni modifier un avis, mais peut le signaler.'],
            ['type' => 'p', 'texte' => '8.3 Un avis doit porter sur l\'expérience vécue à l\'Événement. Sont retirés les avis injurieux, diffamatoires, hors sujet, qui contiennent des données personnelles d\'un tiers ou qui émanent d\'une personne liée à l\'Établissement ou à un concurrent.'],
            ['type' => 'p', 'texte' => '8.4 Tu peux modifier ton avis dans l’application, ou demander sa suppression à contact@outsee.fr, tant que ton compte existe ; la note moyenne de l’Établissement est alors recalculée.'],
        ]],
        ['titre' => 'Article 9 — Classement des événements et mises en avant', 'blocs' => [
            ['type' => 'p', 'texte' => '9.1 **Classement** (art. L. 111-7 du Code de la consommation). Le fil « Explore » présente les Événements à venir, filtrés selon les critères que tu choisis (type de lieu, style de musique…), dans l\'ordre suivant : d\'abord les Événements en cours, puis les Événements mis en avant contre paiement (article 9.2), puis les Événements « flash » (annoncés à la dernière minute), puis tous les autres, du plus proche dans le temps au plus lointain. Ce classement est le même pour tous les Utilisateurs : il ne dépend pas de ton profil.'],
            ['type' => 'p', 'texte' => '9.2 **Mises en avant payantes.** Un Établissement peut payer pour que son Événement apparaisse **en tête du fil** pendant une durée limitée (48 heures ou 7 jours), et pour envoyer une notification aux Utilisateurs **qui suivent son lieu**. Ces Événements portent la mention « **Sponsorisé** ». Hors cette mention, aucun Établissement ne paie pour améliorer son classement.'],
            ['type' => 'p', 'texte' => '9.3 Tu peux désactiver les notifications des lieux que tu suis (« Moi » › « Notifications »).'],
            ['type' => 'p', 'texte' => '9.4 Aucune publicité n’est fondée sur un profilage à partir de tes données sensibles ou destinée spécifiquement aux mineurs.'],
        ]],
        ['titre' => 'Article 10 — Signaler un contenu, modération', 'blocs' => [
            ['type' => 'p', 'texte' => '10.1 **Signaler.** Tu peux nous signaler tout contenu que tu estimes illicite ou contraire aux CGU (profil, photo, Événement, squad, avis, comportement d\'un Établissement) depuis l\'application (« Signaler ») ou à contact@outsee.fr. Pour être traité utilement, un signalement précise le contenu en cause, la raison pour laquelle il pose problème et, sauf pour les infractions mentionnées aux articles 3 à 7 de la directive 2011/93/UE, ton nom et ton adresse e-mail (art. 16 du règlement (UE) 2022/2065, « DSA »). Nous accusons réception et t\'informons de la suite donnée.'],
            ['type' => 'p', 'texte' => '10.2 **Ce que nous faisons.** Nous examinons chaque signalement avec diligence et de façon objective. Nous pouvons masquer ou retirer un contenu, restreindre une fonctionnalité, suspendre ou supprimer un compte. Une photo de soirée signalée par plusieurs participants peut être masquée automatiquement ; les autres décisions sont prises par une personne.'],
            ['type' => 'p', 'texte' => '10.3 **Motivation.** Lorsque nous restreignons un contenu ou un compte, nous en informons la personne concernée avec un exposé des motifs : la décision prise, les faits, le fondement (loi ou article des CGU) et les voies de recours (art. 17 DSA), sauf si la loi ou une autorité nous l\'interdit.'],
            ['type' => 'p', 'texte' => '10.4 **Recours.** Tu peux contester une décision en répondant au message qui te l\'annonce ou à contact@outsee.fr, dans les **six mois** : elle est réexaminée par une personne. Tu conserves le droit de saisir le juge.'],
            ['type' => 'p', 'texte' => '10.5 **Infractions graves.** Si nous avons connaissance d\'une information laissant soupçonner une infraction menaçant la vie ou la sécurité d\'une personne, nous en informons les autorités (art. 18 DSA). Les contenus relevant de l\'article 6-1 ou 6-2 de la loi n° 2004-575 du 21 juin 2004 peuvent aussi être signalés sur la plateforme publique PHAROS (internet-signalement.gouv.fr).'],
            ['type' => 'p', 'texte' => '10.6 **Signalements abusifs.** Nous pouvons suspendre, après avertissement, le traitement des signalements d\'une personne qui en adresse fréquemment de manifestement infondés (art. 23 DSA).'],
        ]],
        ['titre' => 'Article 11 — Ce qui est interdit', 'blocs' => [
            ['type' => 'p', 'texte' => 'Il est interdit, sur le Service ou à l\'occasion de son utilisation :'],
            ['type' => 'liste', 'items' => [
                'd\'usurper l\'identité d\'autrui, de créer un faux compte ou plusieurs comptes, de déclarer une fausse date de naissance ;',
                'de céder, revendre ou dupliquer un pass ;',
                'de publier un contenu illicite : injure, diffamation, harcèlement, menace, contenu haineux ou discriminatoire, pornographique, violent, incitant à la consommation de drogues ou à l\'abus d\'alcool, portant atteinte à la vie privée ou au droit à l\'image d\'autrui, contrefaisant ;',
                'de collecter les données d\'autres Utilisateurs, notamment par aspiration automatisée, ou de les exploiter commercialement ;',
                'de faire de la publicité ou de démarcher les autres Utilisateurs sans y être autorisé ;',
                'de perturber le Service, de contourner ses mesures de sécurité ou ses limites, d\'accéder à des zones non autorisées, de décompiler l\'application au-delà de ce que la loi permet ;',
                'de reproduire, surveiller, copier l’application ou de l’utiliser pour diffuser des informations trompeuses, frauduleuses ou illégales ;',
                'de détourner le système d\'avis, de points d\'expérience ou de parrainage.',
            ]],
        ]],
        ['titre' => 'Article 12 — Suspension et fin du compte', 'blocs' => [
            ['type' => 'p', 'texte' => '12.1 **Par toi.** Tu peux supprimer ton compte à tout moment depuis l\'application (« Moi » › « Supprimer mon compte »). La suppression est immédiate et définitive ; ses effets sur tes données sont décrits dans la Politique de confidentialité.'],
            ['type' => 'p', 'texte' => '12.2 **Par nous.** En cas de manquement aux CGU, nous pouvons, de façon proportionnée à sa gravité : avertir, masquer un contenu, restreindre une fonctionnalité, suspendre le compte pour une durée déterminée ou le supprimer. Sauf urgence (contenu manifestement illicite, atteinte à la sécurité d\'autrui, fraude), une suspension ou une suppression est précédée d\'un message t\'invitant à présenter tes observations. La décision est motivée (article 10.3).'],
            ['type' => 'p', 'texte' => '12.3 **Fin du Service.** Si nous cessons d\'exploiter le Service, nous te prévenons au moins un mois à l\'avance et te permettons de télécharger tes données.'],
        ]],
        ['titre' => 'Article 13 — Responsabilité', 'blocs' => [
            ['type' => 'p', 'texte' => '13.1 Nous mettons en œuvre les moyens raisonnables pour assurer l\'accès au Service et la sécurité de tes données. Le Service peut être interrompu pour maintenance, mise à jour ou en cas de force majeure.'],
            ['type' => 'p', 'texte' => '13.2 Nous ne sommes pas responsables : du déroulement des Événements et de ce qui s\'y passe ; des informations publiées par les Établissements, sous réserve de notre obligation de retirer promptement un contenu illicite qui nous est signalé ; des refus d\'entrée ; du comportement des autres Utilisateurs.'],
            ['type' => 'p', 'texte' => '13.3 Rien dans les CGU n\'exclut ni ne limite notre responsabilité en cas de faute lourde ou intentionnelle, de dommage corporel, ou de manquement à une obligation dont la loi interdit d\'écarter la responsabilité, ni tes droits de consommateur.'],
            ['type' => 'p', 'texte' => '13.4 Nous ne garantissons pas que le Service soit exempt d’erreurs ou d’interruptions, mais nous mettons en œuvre des mesures raisonnables pour les corriger dans un délai approprié lorsqu’elles nous sont signalées.'],
        ]],
        ['titre' => 'Article 14 — Propriété intellectuelle', 'blocs' => [
            ['type' => 'p', 'texte' => 'L\'application, sa marque, son code, son design et ses bases de données appartiennent à l\'Éditeur. Nous t\'accordons un droit d\'usage personnel, gratuit, non exclusif et non cessible de l\'application, pour la durée de ton compte et pour un usage privé. Toute autre utilisation est interdite sans autorisation écrite.'],
        ]],
        ['titre' => 'Article 15 — Données personnelles', 'blocs' => [
            ['type' => 'p', 'texte' => 'Le traitement de tes données est décrit dans la **Politique de confidentialité**, qui fait partie des présentes CGU.'],
        ]],
        ['titre' => 'Article 16 — Conformité du Service', 'blocs' => [
            ['type' => 'p', 'texte' => 'Conformément aux articles L. 224-25-12 et suivants du Code de la consommation, l\'Éditeur répond des défauts de conformité du Service et te fournit les mises à jour, y compris de sécurité, nécessaires à son maintien en conformité. En cas de défaut, écris à contact@outsee.fr : nous le corrigeons dans un délai raisonnable. Les mises à jour qui ne sont pas nécessaires à la conformité te sont annoncées ; si elles altèrent de manière plus que mineure ton accès au Service, tu peux supprimer ton compte.'],
        ]],
        ['titre' => 'Article 17 — Évolution du Service et des CGU', 'blocs' => [
            ['type' => 'p', 'texte' => '17.1 Le Service évolue : des fonctionnalités peuvent apparaître, changer ou disparaître.'],
            ['type' => 'p', 'texte' => '17.2 Nous pouvons modifier les CGU. Toute modification substantielle t\'est annoncée dans l\'application **au moins 15 jours** avant son entrée en vigueur. Si tu ne l\'acceptes pas, tu peux supprimer ton compte ; en continuant d\'utiliser le Service après cette date, tu l\'acceptes. Les corrections de pure forme et les changements imposés par la loi peuvent s\'appliquer immédiatement.'],
            ['type' => 'p', 'texte' => '17.3 Si une évolution entraîne une modification plus que mineure de l’accès au Service ou de son usage, nous t’en informerons de manière claire avant son entrée en vigueur, afin que tu puisses, si tu le souhaites, supprimer ton compte.'],
        ]],
        ['titre' => 'Article 18 — Réclamations, médiation, litiges', 'blocs' => [
            ['type' => 'p', 'texte' => '18.1 Pour toute réclamation : contact@outsee.fr. Nous répondons sous 15 jours.'],
            ['type' => 'p', 'texte' => '18.2 Les CGU sont soumises au **droit français**, sans te priver de la protection que t\'assurent les dispositions impératives du droit du pays où tu résides habituellement. À défaut d\'accord amiable, tu peux saisir, à ton choix, la juridiction du lieu où tu demeurais au moment de la conclusion du contrat ou de la survenance du fait dommageable, ou toute autre juridiction compétente (art. R. 631-3 du Code de la consommation).'],
        ]],
    ],
    'pied'     => 'Outsee — Arthur Gramond EI.',
];

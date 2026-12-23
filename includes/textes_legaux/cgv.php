<?php
/**
 * Conditions générales de vente (établissements).
 *
 * Texte relu par les avocats (retour du 18 décembre 2026). Même forme que
 * décrite dans includes/textes_legaux.php, qui charge ce fichier. Toute
 * modification du texte change aussi « maj ».
 */

return [
    'titre'    => 'Conditions Générales de Vente',
    'maj'      => '2026-12-23',
    'sections' => [
        ['blocs' => [
            ['type' => 'p', 'texte' => 'Le Prestataire se réserve la faculté de modifier les présentes CGV à tout moment.'],
            ['type' => 'p', 'texte' => 'Les CGV applicables sont celles en vigueur à la date de souscription ou de renouvellement de l’abonnement par le Client.'],
            ['type' => 'p', 'texte' => 'Toute modification substantielle des CGV applicables à un abonnement en cours est notifiée au Client par e-mail ou via l’espace professionnel, avec un préavis raisonnable. En cas de refus des nouvelles CGV, le Client peut résilier son abonnement avant l’entrée en vigueur des modifications, sans pénalité.'],
        ]],
        ['titre' => 'Article 1 — Objet', 'blocs' => [
            ['type' => 'p', 'texte' => 'Les présentes conditions générales de vente (ci-après les « CGV ») ont pour objet de définir les conditions et modalités dans lesquelles Arthur Gramond EI, exerçant en entreprise individuelle sous le nom commercial « Outsee » (ci-après le « Prestataire ») fournit aux établissements agissant à des fins professionnelles (ci-après les « Clients » ou individuellement le « Client ») un service de plateforme numérique de mise en relation et de gestion d’événements (ci-après le « Service »).'],
            ['type' => 'p', 'texte' => 'Le Service permet notamment au Client : (i) de créer et administrer un profil établissement, (ii) de publier des événements à destination des utilisateurs de l’application Outsee, (iii) de gérer les inscriptions et de contrôler l’accès aux événements au moyen de pass dématérialisés, (iv) de consulter des statistiques agrégées relatives aux événements et (v) de souscrire des options payantes de mise en avant ou de visibilité.'],
            ['type' => 'p', 'texte' => 'Les présentes CGV s’appliquent, sans restriction ni réserve, à toute souscription d’abonnement ou de service ponctuel passée par un Client auprès du Prestataire, à l’exclusion de toute condition générale ou particulière du Client, sauf accord écrit contraire du Prestataire.'],
            ['type' => 'p', 'texte' => '**Le Client reconnaît expressément agir à des fins entrant dans le cadre de son activité professionnelle et déclare avoir pris connaissance des présentes CGV préalablement à la validation de sa commande.**'],
        ]],
        ['titre' => 'Article 2 — Identité du Prestataire', 'blocs' => [
            ['type' => 'p', 'texte' => 'Le Service est fourni par :'],
            ['type' => 'p', 'texte' => '**Arthur Gramond EI**'],
            ['type' => 'p', 'texte' => 'Nom commercial : **Outsee**'],
            ['type' => 'p', 'texte' => 'Adresse : **23 rue Riquet, 63000 Clermont-Ferrand, France**'],
            ['type' => 'p', 'texte' => 'SIREN : **133 236 638** – SIRET : **133 236 638 00010**'],
            ['type' => 'p', 'texte' => 'Code APE : **6201Z – Programmation informatique**'],
            ['type' => 'p', 'texte' => 'Régime de TVA : **franchise en base – « TVA non applicable, article 293 B du CGI »**'],
            ['type' => 'p', 'texte' => 'Courriel : **contact@outsee.fr**'],
            ['type' => 'p', 'texte' => 'Téléphone : **+33 (0)7 85 56 87 24**'],
        ]],
        ['titre' => 'Article 3 — Durée', 'blocs' => [
            ['type' => 'p', 'texte' => 'Les présentes CGV entrent en vigueur à la date de validation en ligne de la commande par le Client et restent applicables pendant toute la durée d’utilisation du Service par le Client, jusqu’à la fermeture du compte et la cessation de l’ensemble des obligations contractuelles.'],
        ]],
        ['titre' => 'Article 4 — Description des services proposés', 'blocs' => [
            ['type' => 'p', 'texte' => 'Le Prestataire propose un service en ligne de type SaaS accessible via un espace professionnel web et, le cas échéant, via une application mobile, comprenant notamment :'],
            ['type' => 'liste', 'items' => [
                'La création et la gestion d’un profil établissement ;',
                'La publication d’événements et d’offres promotionnelles à destination des utilisateurs de l’application Outsee ;',
                'La gestion des inscriptions et le contrôle d’accès via des pass dématérialisés (QR codes) ;',
                'L’accès à des statistiques agrégées relatives aux événements et à la fréquentation ;',
                'Des options payantes de mise en avant et de visibilité des événements ou du profil établissement.',
            ]],
            ['type' => 'p', 'texte' => 'Le détail des fonctionnalités offertes au titre de chaque formule d’abonnement ou option est décrit sur le site outsee.fr et/ou dans l’espace professionnel au moment de la commande.'],
        ]],
        ['titre' => 'Article 5 — Création du compte Client', 'blocs' => [
            ['type' => 'p', 'texte' => 'Pour accéder au Service, le Client doit créer un compte établissement en renseignant des informations exactes, complètes et à jour, comprenant notamment : dénomination sociale ou nom commercial, forme juridique, numéro SIREN ou RNA, adresse du siège, identité du représentant légal, coordonnées de contact, et, le cas échéant, numéro et catégorie de licence de débit de boissons.'],
            ['type' => 'p', 'texte' => 'Le Prestataire se réserve la faculté de refuser ou de suspendre tout compte dont l’activité ou l’identité ne serait pas suffisamment établie, ou qui contreviendrait aux lois et règlements applicables.'],
            ['type' => 'p', 'texte' => 'Les identifiants de connexion sont personnels à chaque utilisateur habilité par le Client ; le Client est seul responsable de la confidentialité et de l’utilisation de ces identifiants, ainsi que des actions réalisées au moyen de ceux-ci.'],
        ]],
        ['titre' => 'Article 6 — Commande', 'blocs' => [
            ['type' => 'p', 'texte' => 'La souscription au Service s’effectue par voie électronique, depuis le site outsee.fr ou l’espace professionnel.'],
            ['type' => 'p', 'texte' => 'Le Client sélectionne la formule d’abonnement et, le cas échéant, les options payantes souhaitées, puis valide sa commande après avoir vérifié son contenu et pris connaissance des présentes CGV.'],
            ['type' => 'p', 'texte' => 'Le Client matérialise son acceptation :'],
            ['type' => 'liste', 'items' => [
                'En cochant la case d’acceptation des présentes CGV ;',
                'En cliquant sur le bouton de validation de la commande, comportant la mention « commande avec obligation de paiement » ;',
                'En procédant au paiement.',
            ]],
            ['type' => 'p', 'texte' => 'La commande n’est définitive qu’après confirmation par le Prestataire au Client, dans l’espace professionnel ou par e-mail, récapitulant les éléments essentiels (formule, durée, prix, date de prise d’effet).'],
            ['type' => 'p', 'texte' => '**Aucun droit de rétractation n’est applicable, le Client agissant exclusivement à des fins professionnelles et s’agissant d’un contrat conclu à distance.**'],
        ]],
        ['titre' => 'Article 7 — Durée de l\'abonnement', 'blocs' => [
            ['type' => 'p', 'texte' => 'Les abonnements au Service sont conclus pour une durée initiale d’un (1) mois, tacitement reconductible pour des périodes successives de même durée, sauf résiliation dans les conditions de l’article 20.'],
            ['type' => 'p', 'texte' => 'La date de prise d’effet de l’abonnement est indiquée dans la confirmation de commande.'],
        ]],
        ['titre' => 'Article 8 — Obligations du Prestataire', 'blocs' => [
            ['type' => 'p', 'texte' => 'Le Prestataire s’engage à :'],
            ['type' => 'liste', 'items' => [
                'Mettre le Service à disposition du Client conformément aux présentes CGV et à la documentation en vigueur ;',
                'Mettre en œuvre les moyens raisonnables pour assurer la disponibilité et la sécurité du Service ;',
                'Informer le Client, dans un délai raisonnable, de toute évolution majeure susceptible d’impacter les fonctionnalités essentielles de la formule souscrite ;',
                'Fournir au Client une assistance de base (support par e-mail) pour l’utilisation du Service, dans les conditions précisées sur le site.',
            ]],
            ['type' => 'p', 'texte' => 'Le Prestataire est tenu d’une **obligation de moyens** pour la fourniture du Service.'],
            ['type' => 'p', 'texte' => 'Le Prestataire ne garantit pas :'],
            ['type' => 'liste', 'items' => [
                'L’absence totale d’anomalies ou de dysfonctionnements du Service ;',
                'Des résultats économiques, commerciaux ou de fréquentation déterminée pour le Client ;',
                'La conformité des événements organisés par le Client à la réglementation applicable, dont le respect relève de la seule responsabilité de ce dernier.',
            ]],
        ]],
        ['titre' => 'Article 9 — Obligations du Client', 'blocs' => [
            ['type' => 'p', 'texte' => 'Le Client s’engage à :'],
            ['type' => 'liste', 'items' => [
                'Utiliser le Service dans le respect des présentes CGV, des lois et règlements applicables, notamment en matière de protection des mineurs, de publicité pour l’alcool, de non-discrimination, de lutte contre les contenus haineux et de protection des données personnelles ;',
                'Fournir et maintenir à jour des informations exactes sur son établissement et ses événements;',
                'Contrôler l’âge et l’identité des participants aux événements lorsque la loi l’exige, en particulier pour tout événement impliquant la vente ou la consommation de boissons alcoolisées ;',
                'Ne pas publier de contenus illicites, diffamatoires, discriminatoires, violents, pornographiques, ou incitant à des comportements dangereux ou à une consommation excessive d’alcool ;',
                'Ne pas tenter de porter atteinte à l’intégrité ou au fonctionnement du Service (intrusions, tests de sécurité non autorisés, etc.).',
            ]],
            ['type' => 'p', 'texte' => 'Le Client est seul responsable de l’organisation matérielle, juridique et sécuritaire de ses événements, ainsi que du respect de la réglementation applicable aux débits de boissons, à la sécurité des établissements recevant du public et à la protection des mineurs.'],
        ]],
        ['titre' => 'Article 10 — Conditions spécifiques relatives aux mineurs et à l\'alcool', 'blocs' => [
            ['type' => 'p', 'texte' => 'Pour tout événement impliquant la vente ou la consommation de boissons alcoolisées, le Client :'],
            ['type' => 'liste', 'items' => [
                'Fixe un âge minimum d’accès d’au moins dix-huit (18) ans ;',
                'Contrôle lui-même l’entrée, pièce d’identité officielle à l’appui, le scan du pass Outsee n’étant qu’un outil d’aide au contrôle ;',
                'Respecte l’interdiction de vente d’alcool aux mineurs prévue à l’article L. 3342-1 du Code de la santé publique.',
            ]],
            ['type' => 'p', 'texte' => 'Les contenus publiés par le Client respectent la réglementation dite « loi Évin » : sont notamment interdits les messages valorisant la consommation excessive, gratuite ou sous forme de jeux/concours, les offres de type « open bar », alcool gratuit ou à volonté, prix dégressifs selon la quantité bue, concours liés à la consommation, ainsi que toute association de l’alcool à la réussite sociale ou sexuelle.'],
            ['type' => 'p', 'texte' => 'Le Prestataire se réserve le droit de retirer ou de rendre inaccessibles tout contenu manifestement contraire à ces règles.'],
        ]],
        ['titre' => 'Article 11 — Données des utilisateurs et statistiques', 'blocs' => [
            ['type' => 'p', 'texte' => 'Le Client accède, pour ses seuls événements, aux données décrites dans l’interface du Service.'],
            ['type' => 'p', 'texte' => 'Le Client ne peut en aucun cas exporter ni constituer de fichier nominatif à partir de ces données, ni les utiliser à d’autres fins que l’organisation et la gestion de l’événement concerné, notamment pour de la prospection commerciale, la constitution d’un fichier client ou toute cession à des tiers.'],
            ['type' => 'p', 'texte' => 'Le Prestataire peut fournir au Client des statistiques agrégées et anonymisées (nombre d’inscrits, taux de présence, répartition par école ou promotion, plages horaires d’arrivée, etc.) sans permettre l’identification individuelle des utilisateurs.'],
        ]],
        ['titre' => 'Article 12 — Transparence du service d\'intermédiation', 'blocs' => [
            ['type' => 'p', 'texte' => 'Le Service constitue un service d’intermédiation en ligne au sens du règlement (UE) 2019/1150 (« règlement P2B »).'],
            ['type' => 'p', 'texte' => 'Les principaux paramètres de classement des événements et des établissements dans l’application sont, après application des filtres choisis par l’utilisateur, les suivants, dans cet ordre : événements en cours, événements mis en avant contre paiement, événements « flash », puis date de l’événement, du plus proche au plus lointain.'],
            ['type' => 'p', 'texte' => 'Le Prestataire peut proposer des mises en avant payantes permettant d’améliorer la visibilité d’un événement ou d’un établissement ; dans ce cas, l’influence de cette mise en avant sur le classement est signalée à l’utilisateur (mention « sponsorisé » ou équivalente).'],
            ['type' => 'p', 'texte' => 'Le Client accède aux données et statistiques décrites à l’article 11 ; il n’accède pas aux données relatives aux autres établissements.'],
        ]],
        ['titre' => 'Article 13 — Propriété intellectuelle', 'blocs' => [
            ['type' => 'p', 'texte' => 'Le Service, les logiciels, interfaces, bases de données, chartes graphiques, logos, marques, contenus éditoriaux et, plus généralement, tous les éléments protégés par un droit de propriété intellectuelle ou industrielle mis à disposition du Client par le Prestataire demeurent la propriété exclusive du Prestataire ou de ses concédants.'],
            ['type' => 'p', 'texte' => 'Le Prestataire concède au Client, pour la durée du contrat, un droit d’utilisation non exclusif, non cessible et non transférable du Service, aux seules fins de ses besoins professionnels internes et dans les limites prévues aux présentes CGV.'],
            ['type' => 'p', 'texte' => 'Toute reproduction, représentation, adaptation, traduction, modification, diffusion ou exploitation non expressément autorisée est interdite et peut constituer un acte de contrefaçon engageant la responsabilité du Client.'],
            ['type' => 'p', 'texte' => 'Les contenus (textes, logos, images, visuels d’événements) fournis par le Client restent sa propriété ; le Client accorde au Prestataire, pour la durée du contrat, une licence non exclusive, gratuite et non transférable lui permettant de reproduire, représenter, adapter et diffuser ces contenus aux seules fins de fourniture du Service et de promotion d’Outsee.'],
        ]],
        ['titre' => 'Article 14 — Conditions financières', 'blocs' => [
            ['type' => 'p', 'texte' => 'Les prix des abonnements et des services ponctuels sont indiqués en euros sur le site outsee.fr et dans l’espace professionnel.'],
            ['type' => 'p', 'texte' => 'Le Prestataire relevant du régime de la franchise en base de TVA, les prix sont indiqués « hors TVA » et les factures portent la mention « TVA non applicable, article 293 B du CGI ».'],
            ['type' => 'p', 'texte' => 'Le Prestataire se réserve la faculté de modifier ses tarifs à tout moment ; les nouveaux tarifs s’appliquent uniquement aux abonnements ou services souscrits postérieurement à leur entrée en vigueur, après information préalable du Client avec un préavis raisonnable.'],
        ]],
        ['titre' => 'Article 15 — Facturation', 'blocs' => [
            ['type' => 'p', 'texte' => 'Les abonnements sont facturés d’avance pour chaque période mensuelle.'],
            ['type' => 'p', 'texte' => 'Les services ponctuels (mises en avant, options additionnelles) sont facturés au moment de la commande.'],
            ['type' => 'p', 'texte' => 'Les factures sont émises en format électronique et adressées au Client par e-mail et/ou mises à disposition dans l’espace professionnel, le Client acceptant expressément ce mode de facturation.'],
        ]],
        ['titre' => 'Article 16 — Modalités de paiement et retard', 'blocs' => [
            ['type' => 'p', 'texte' => 'Les factures sont payables à la commande, par carte bancaire ou par tout autre moyen de paiement proposé lors de la commande.'],
            ['type' => 'p', 'texte' => 'Le paiement est réputé effectué à la date de validation de la transaction par l’établissement bancaire ou le prestataire de paiement du Prestataire.'],
            ['type' => 'p', 'texte' => 'Tout retard de paiement total ou partiel d’une somme due par le Client à son échéance entraîne, de plein droit et sans mise en demeure préalable :'],
            ['type' => 'liste', 'items' => [
                'L’exigibilité immédiate de l’ensemble des sommes restant dues ;',
                'L’application de pénalités de retard calculées au taux d’intérêt légal en vigueur majoré de dix (10) points ;',
                'Le paiement d’une indemnité forfaitaire pour frais de recouvrement de QUARANTE (40) euros, sans préjudice de la faculté pour le Prestataire de réclamer une indemnisation complémentaire sur justificatifs si les frais exposés sont supérieurs.',
            ]],
            ['type' => 'p', 'texte' => 'En cas de retard de paiement, le Prestataire se réserve en outre le droit de suspendre l’accès au Service jusqu’au paiement complet des sommes dues.'],
        ]],
        ['titre' => 'Article 17 — Responsabilité', 'blocs' => [
            ['type' => 'p', 'texte' => 'Le Prestataire ne peut être tenu responsable que des dommages directs résultant d’une faute prouvée dans l’exécution du Service.'],
            ['type' => 'p', 'texte' => 'Sauf faute lourde ou dolosive, dommage corporel ou disposition légale impérative, la responsabilité du Prestataire, toutes causes confondues, est limitée aux sommes hors taxes effectivement payées par le Client au cours des douze (12) mois précédant le fait générateur.'],
            ['type' => 'p', 'texte' => 'Sont en tout état de cause exclus de toute indemnisation les préjudices indirects, tels que perte de chiffre d’affaires, de bénéfice, de clientèle, d’image ou de données.'],
            ['type' => 'p', 'texte' => 'Le Prestataire n’est pas responsable des dommages résultant :'],
            ['type' => 'liste', 'items' => [
                'd’une utilisation du Service non conforme aux présentes CGV ;',
                'd’un fait imputable au Client, à un tiers ou à un cas de force majeure ;',
                'd’un dysfonctionnement des réseaux de communication électroniques ou de l’infrastructure du Client.',
            ]],
        ]],
        ['titre' => 'Article 18 — Données personnelles', 'blocs' => [
            ['type' => 'p', 'texte' => 'Dans le cadre de l’exécution des présentes, le Prestataire met en œuvre des traitements de données à caractère personnel concernant les représentants et contacts du Client, ainsi que les utilisateurs finaux de l’application Outsee.'],
            ['type' => 'p', 'texte' => 'Le Prestataire agit :'],
            ['type' => 'liste', 'items' => [
                'En responsable de traitement pour la gestion de la relation contractuelle avec le Client (gestion des comptes, facturation, suivi des paiements, amélioration du Service) ;',
                'En sous-traitant du Client pour les données des participants aux événements lorsque le Client est lui-même responsable de traitement.',
            ]],
            ['type' => 'p', 'texte' => 'Les personnes concernées disposent des droits d’accès, de rectification, d’effacement, de limitation, d’opposition et de portabilité, qu’elles peuvent exercer en écrivant à l’adresse indiquée dans les mentions légales et la politique de confidentialité. Elles disposent également du droit d’introduire une réclamation auprès de la CNIL.'],
            ['type' => 'p', 'texte' => 'Les modalités détaillées des traitements de données sont décrites dans la politique de confidentialité accessible sur app.outsee.fr.'],
        ]],
        ['titre' => 'Article 19 — Suspension du Service', 'blocs' => [
            ['type' => 'p', 'texte' => 'En cas de manquement du Client à l’une quelconque de ses obligations au titre des présentes CGV, et notamment en cas de : contenus manifestement illicites, mise en danger des utilisateurs, non-respect des règles relatives aux mineurs et à l’alcool, défaut de paiement, le Prestataire pourra, sans préjudice de toute autre action :'],
            ['type' => 'liste', 'items' => [
                'restreindre la visibilité d’un événement ;',
                'retirer ou rendre inaccessibles certains contenus ;',
                'suspendre temporairement l’accès au Service.',
            ]],
            ['type' => 'p', 'texte' => 'Sauf urgence ou obligation légale de retrait immédiat, le Prestataire informe le Client des motifs de la mesure de suspension et des moyens de contester cette décision.'],
        ]],
        ['titre' => 'Article 20 — Résiliation', 'blocs' => [
            ['type' => 'p', 'texte' => 'Le Client peut résilier son abonnement à tout moment, depuis l’espace professionnel, sans frais ni motif, la résiliation prenant effet à la fin de la période déjà payée ; aucun remboursement au prorata n’est dû.'],
            ['type' => 'p', 'texte' => 'En cas de manquement grave du Client à ses obligations, non réparé dans un délai de HUIT (8) jours après mise en demeure restée infructueuse, le Prestataire pourra résilier de plein droit le contrat, sans préjudice de tous dommages-intérêts auxquels il pourrait prétendre.'],
            ['type' => 'p', 'texte' => 'La résiliation entraîne la fermeture du compte établissement et la cessation d’accès au Service.'],
        ]],
        ['titre' => 'Article 21 — Dispositions finales', 'blocs' => [
            ['type' => 'p', 'texte' => '**21.1. Force Majeure**'],
            ['type' => 'p', 'texte' => 'Les obligations du Prestataire seront suspendues de plein droit et sans formalité et sa responsabilité dégagée en cas de survenance d’un cas de force majeure entendu comme tout évènement échappant à son contrôle qui ne pouvait raisonnablement être prévu lors de la conclusion de la convention et dont les effets ne peuvent être évités par des mesures appropriées et ce, conformément à l’article 1218 du Code civil.'],
            ['type' => 'p', 'texte' => 'Seront considérés comme un cas de force majeure et ce, sans que le Prestataire n’ait à établir qu’ils présentent les caractéristiques définies à l’article 1218 du Code civil, sans que cette liste soit limitative, les évènements suivants :'],
            ['type' => 'liste', 'items' => [
                'Guerre (déclarée ou non déclarée), guerre civile, émeute, révolution, acte de piraterie ;',
                'Sabotage, réquisition, confiscation, nationalisation, embargo et expropriation ;',
                'Cataclysme naturel tel que violente tempête, cyclone, tremblement de terre, raz de marée, inondation, destruction par la foudre ;',
                'Epidémie ou pandémie, c’est-à-dire le développement et la propagation d’une maladie contagieuse sur le territoire national ou à l’international telle que notamment l’ensemble des virus appartenant à la famille des coronavirus (SARS-CoV, SARS-Cov-2 dit aussi « Covid-19 », etc) ;',
                'Mesures prises par les autorités compétentes destinées à limiter la propagation d’une épidémie ou d’une pandémie dans le cadre d’une déclaration d’Etat d’urgence sanitaire en cas de catastrophe sanitaire mettant en péril, par sa nature et sa gravité, la santé de la population par application des article L. 3131-12 et suivants du Code de la santé publique, dans le cadre d’une menace sanitaire grave (articles L. 3131-1 et suivants du Code de la santé publique) ou en dehors de toute déclaration d’état d’urgence sanitaire, telles que notamment des mesures d’interdiction et/ou de restriction des déplacements à l’égard des personnes et des véhicules, de confinement des villes ou de certaines d’entre elles, de fermetures provisoires d’une ou plusieurs catégories d’établissements recevant du public (entreprises, commerces, etc.), de réglementation des conditions d’accès et de présence d’une ou plusieurs catégories d’établissements recevant du public, etc ;',
                'Accident, notamment d’outillage, bris de machine, explosion, incendie, destruction de machines, d’usines et d’installations quelles qu’elles soient, interruption ou retard dans les transports, défaillance d’un transporteur quel qu’il soit ;',
                'Impossibilité d’être approvisionné pour quelque raison que ce soit, pénurie avérée de matières premières ou d’emballages, défaut de qualité ou mauvaise qualité de ces derniers ;',
                'Défaillance d’un tiers ;',
                'Blocage des axes de circulation ;',
                'Boycott, grève, lock-out sous quelque forme que ce soit, grève de zèle, occupation ou blocage d’usines ou de locaux, arrêt de travail se produisant dans les entreprises de la partie qui demande l’exonération de sa responsabilité ;',
                'Acte de l’autorité, qu’il soit licite ou illicite, arbitraire ou non.',
            ]],
            ['type' => 'p', 'texte' => 'Dans ce cas, le Prestataire en informera le Client dès que possible par courrier ou par lettre recommandée avec accusé de réception et mettra tous les moyens en œuvre pour reprendre, dès que possible, l’exécution des obligations.'],
            ['type' => 'p', 'texte' => 'Les obligations du Prestataire seront suspendues pendant le temps où il se trouvera dans l’impossibilité de les exécuter en raison du cas de force majeure invoqué. Aucune indemnité ou pénalité ne sera applicable.'],
            ['type' => 'p', 'texte' => '**21.2. Droit applicable et compétence juridictionnelle**'],
            ['type' => 'p', 'texte' => 'Les présentes Conditions Générales de Vente sont soumises aux dispositions de la loi française.'],
            ['type' => 'p', 'texte' => 'En cas de différend relatif à la validité, l’interprétation ou l’exécution des présentes, les Parties s’efforceront de rechercher une solution amiable.'],
            ['type' => 'p', 'texte' => 'À défaut d’accord amiable dans un délai de trente (30) jours à compter de la notification écrite du différend par l’une des Parties, le litige sera soumis à la compétence exclusive des tribunaux du ressort de la cour d’appel de Riom.'],
        ]],
    ],
    'pied'     => 'Outsee — Arthur Gramond EI.',
];

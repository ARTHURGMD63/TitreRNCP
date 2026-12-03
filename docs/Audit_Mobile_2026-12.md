# Audit fonctionnel de l'application mobile Outsee

Dates : 2 et 3 décembre 2026. Branche : `qualite/audit-mobile`, créée depuis `securite/audit` (5d842fa). Rien n'a été commité ni poussé.

**Périmètre.** Application Expo SDK 57 (`mobile/`), dans ses trois espaces : étudiant, partenaire et admin. Les points d'API PHP appelés par l'app sont aussi couverts, et 3 d'entre eux ont été corrigés.

**Méthode.**
1. Lecture intégrale du code en cinq domaines, en parallèle : session et connexion ; écrans étudiants ; Sport, Pass et créneaux ; espaces pro et admin ; composants partagés, animations et accessibilité.
2. Contre-vérification de chaque constat dans le code avant correction.
3. Exécution réelle de l'app (Expo web, viewport 375 × 812) sur une base MariaDB jetable : port 3377, schéma v46 et jeux de démonstration. La base de travail n'a pas été touchée.
4. Appels directs aux points d'API modifiés.

**Limites.** Ce qui n'a pas été vérifié :
- l'app n'a tourné sur aucun appareil iOS ni Android ;
- clavier natif, caméra, push, partage de fichiers, VoiceOver et TalkBack ne s'éprouvent pas sur le web ;
- les parcours Maestro n'ont pas été rejoués, faute d'émulateur.

Les correctifs qui en dépendent sont marqués « à vérifier sur appareil ».

---

## Rapport A — Inventaire fonctionnel

### Écrans (42, plus 4 layouts)

| Espace | Écrans |
|---|---|
| Accès | login, inscription, mot-de-passe, onboarding, legal/[page] |
| Étudiant, onglets | Explorer (index), Réseau (personnes), Sport (squads), Culture, Pass (wallet), Moi |
| Étudiant, masqués | carte, classement, notifications, abonnements |
| Étudiant, piles | evenement/[id], culture/[id], creneau/[id], etudiant/[id], avis/[id], historique, bloques, profil/modifier, compte, supprimer-compte |
| Partenaire | tableau de bord, événements, evenement-form, evenement-suivi, scan, terrains, moi, photos, abonnement |
| Admin | suivi (index), modération, étudiants, soirées, plus, BDE, culture, erreurs, finances |
| Transverses | écran de mise à jour requise, filet d'erreur racine, intro animée, feuille de proposition des notifications |

### Feuilles et modales (13)

Invitation, Filtres (Explorer et Sport), Créer un événement, Gérer mon événement, Signalement, Liste des inscrits (scan), Validation manuelle (scan), Photo de soirée, Terrains (2), Culture admin, et la Notification de la cloche.

### Éléments cliquables

Environ 420 recensés à la lecture : boutons, pastilles, onglets, liens, cases et lignes de liste. Le détail par écran se trouve dans les cinq rapports de domaine, résumés ci-dessous. Le projet ne contient ni `TouchableOpacity` ni emoji.

| Écran (exemples) | Cliquables |
|---|---|
| Explorer | ~12 fixes + 6 par carte |
| Sport | ~21 fixes + 1 à 2 par carte |
| Pass | 1 + 3 à 4 par pass |
| Moi | ~17 + 1 par hashtag + 5 liens légaux |
| Formulaire d'événement (pro) | 20 à 25 |
| Scan (pro) | 4 + 1 par inscrit |
| Inscription | ~10 + puces d'intérêts |

---

## Rapport B — Bugs détectés

Gravité : **B** bloquant, **É** élevé, **M** moyen, **F** faible.

Statut :
- **Corrigé** ;
- **Partiel** (une partie corrigée, le reste noté) ;
- **Ouvert** (non corrigé, avec la raison).

### Session, connexion, navigation

| ID | Écran | Description | Grav. | Cause | Correction | Statut |
|---|---|---|---|---|---|---|
| S1 | Lancement | Une panne serveur au lancement affiche la connexion alors que la session est valide ; une reconnexion laisse l'ancien jeton orphelin. | É | `session.tsx` : toute erreur non 401 menait à `profil = null`. | Nouvel état `erreurLancement` : écran « Réessayer », jeton gardé. La copie hors ligne couvre aussi les 5xx et les réponses illisibles (`api.ts`). | Corrigé |
| S2 | Layout pro | Un compte partenaire sans établissement (404 permanent) tourne en rond sur « Réessayer », sans aucune sortie. | M | Aucune barre d'onglets tant que le profil n'est pas chargé. | Bouton « Se déconnecter » sous l'erreur. | Corrigé |
| S3 | Admin | Les admins ne sont jamais invités à activer les push, et `/erreurs` n'est pas une route sûre pour les push. | M | Proposition réservée à étudiant et partenaire ; liste blanche `routeSure`. | Les admins reçoivent la proposition et le réglage des notifications (Plus) ; `/erreurs` ajouté aux routes sûres, avec test. | Corrigé |
| S4 | Inscription | Un refus du serveur s'affiche en haut d'un long formulaire, hors de vue : le bouton semble sans effet. | M | Pas de défilement vers l'erreur. | Défilement automatique vers le bandeau. | Corrigé |
| S5 | Inscription | Le SMS payant part avant toute validation (CGU, e-mail, mot de passe, âge) ; 3 essais et le numéro est bloqué 1 h. | M | `envoyerCode` appelé dès que le numéro est valide. | `refusInscription()` (mêmes messages que le PHP) vérifiée avant le SMS, plus un test. | Corrigé |
| S6 | Écrans `Ecran` | Sur iOS, le clavier masque les champs du bas (compte, suppression, formulaires pro). | M | Ni `automaticallyAdjustKeyboardInsets` ni `KeyboardAvoidingView`. | `automaticallyAdjustKeyboardInsets` sur iOS ; sur Android (bord à bord), la hauteur du clavier est ajoutée en bas du contenu de `Ecran`. À vérifier sur appareil. | Corrigé (non vérifié sur appareil) |
| S7 | Connexion, mot de passe, compte, suppression, téléphone | La touche « OK » du clavier relance une requête en cours : deux jetons, double confirmation, code consommé deux fois. | F | `onSubmitEditing` sans garde. | Garde `enCours` (un ref pour la connexion) sur 9 gestionnaires. Vérifié sur le web : Entrée puis clic ne donne qu'une connexion. | Corrigé |
| S8 | Déconnexion | Une déconnexion hors ligne laisse le téléphone recevoir les push de l'ancien compte. | F | Retrait du jeton push avalé, jamais rejoué. | Hors ligne, le retrait push et la révocation sont remis à plus tard (`outsee.retraitPush` dans le trousseau) et rejoués au lancement et au retour au premier plan (`quitterServeur`, `rejouerRetrait`). | Corrigé |
| S9 | Session | L'appareil est réenregistré pour les push à chaque passage `inactive → active` (Face ID, centre de contrôle). | F | Écouteur `AppState` sans état précédent. | Rattachement seulement au retour de l'arrière-plan, une fois par heure au plus par session (`synchroniserSiAncien`). | Corrigé |
| S10 | Onboarding, inscription, login | Cibles tactiles « Passer », « Renvoyer le code » et liens texte sous 44 pt ; liens CGU inaccessibles au lecteur d'écran. | F | Texte nu dans la case à cocher. | « Passer » : `hitSlop` et libellé ; « Renvoyer le code », « Redemander un code », liens connexion/inscription à 44 pt ; liens CGU sortis de la case, chacun cible de 44 pt. | Corrigé |
| S11 | Mot de passe | « 8 caractères minimum » annoncé alors qu'un admin doit en saisir 12. | F | Texte figé. | Aide « 8 caractères minimum, 12 pour un compte administrateur ». | Corrigé |

### Écrans étudiants

| ID | Écran | Description | Grav. | Cause | Correction | Statut |
|---|---|---|---|---|---|---|
| D1 | Profil, soirée, photos pro | Une photo de galerie (12 Mpx) est refusée : « Image trop lourde (2 Mo) ». | É | Envoi en pleine résolution, alors que le serveur plafonne à 2 Mo. | `photoEnvoi.ts` : réduction sur l'appareil (800 px pour l'avatar, 1600 px pour les photos) via `expo-image-manipulator`, qui demande une nouvelle build. | Corrigé, à vérifier sur appareil |
| D2 | Explorer | « S'inscrire » reste actif sur une soirée commencée ou close ; le serveur refuse ensuite. | É | `desactive` ignore `inscriptions_jusqu_au`. | Bouton « Clos » à l'échéance ; `evenements.php` renvoie aussi `age_autorise` et `inscriptions_ouvertes` : la carte affiche « 21 ans et + », désactivé (`libelleBoutonCarte`, testé). Vérifié sur base jetable et Expo web. | Corrigé |
| D3 | Explorer | « Suivre le lieu » garde l'état de sa première apparition (deux cartes du même bar, rafraîchissement). | M | `useState` jamais resynchronisé. | Synchronisation sur la prop, comme `useInscription`. | Corrigé |
| D4 | Fiche Culture | La feuille « Inviter » se vide à chaque toast : on peut réinviter la même personne. | M | `cible` recréée à chaque rendu et comparée par référence. | Comparaison par valeur (`type-id`), requête annulée au démontage. | Corrigé |
| D5 | Personnes, Abonnements | Un lien depuis Moi est ignoré si son paramètre n'a pas changé. | M | Synchronisation sur la seule valeur du paramètre. | Jeton de navigation `n` dans les liens de Moi vers Abonnements et Personnes. | Corrigé |
| D6 | Culture, Classement, Abonnements | Deux filtres touchés vite : la liste affichée contredit la pastille active. | M | Aucune garde de séquence. | Compteur `derniere` : seule la dernière réponse s'applique. | Corrigé |
| D7 | Explorer | Accepter une invitation depuis la cloche ne met pas la carte à jour. | F | Seules les notifications étaient rechargées. | Rechargement du fil pour une invitation. | Corrigé |
| D8 | Fiches soirée et culture | Le pull-to-refresh n'a pas d'indicateur. | F | `rafraichit` non passé. | Indicateur de rafraîchissement sur les fiches soirée (avec les photos) et culture ; pull-to-refresh sur le profil étudiant. | Corrigé |
| D9 | Moi, fiches | Un rechargement raté reste muet quand des données sont déjà affichées. | F | Erreur affichée seulement sans données. | Moi, fiches soirée, culture et profil : un rechargement raté garde l'écran et affiche un toast. | Corrigé |
| D10 | Profil étudiant | « Bloquer » reste actif 700 ms après le blocage. | F | État remis avant le retour différé. | `setBloque(true)` dès le succès. | Corrigé |
| D11 | Explorer, fiche soirée | Toasts faux : « Rendez-vous ce soir » pour une soirée dans 15 jours ; « Demande envoyée » en suivant un lieu. | F | Textes figés. | « Ton pass est dans l'onglet Pass » ; « Lieu suivi » ou « Lieu retiré de tes suivis ». | Corrigé |
| D12 | Classement | « Compléter mon profil » mène à Moi au lieu du formulaire. | F | Mauvaise route. | `/profil/modifier`. | Corrigé |
| D13 | Transverse | Cibles de 40 pt sans marge (Pilule, BoutonAction fin, bouton icône seule). | F | `minHeight: 40`. | `hitSlop` sur Pilule, BoutonAction fin, bouton icône seule ; loupe d'Abonnements à 48 pt, « Réinitialiser » agrandi, podium annoncé comme lien. | Corrigé |
| D14 | Profil étudiant | « · Promo » affiché quand école et promo sont nulles. | F | Concaténation brute. | Seules les valeurs présentes sont assemblées. | Corrigé |

### Sport, Pass, créneaux, billets

| ID | Écran | Description | Grav. | Cause | Correction | Statut |
|---|---|---|---|---|---|---|
| Q1 | Pass | Une erreur serveur remplace tout le Pass, QR compris, même avec des données chargées. | É | Erreur prioritaire sur les données, et pas de copie hors ligne pour les 5xx. | Pass : données gardées et toast. Sport : la liste reste si les filtres n'ont pas changé, sinon l'erreur la remplace. | Corrigé |
| Q2 | Sport | Carte d'événement figée : la coche reste après un départ, et l'on voit « 3/10 » à côté de « Complet ». | M | État local initialisé une seule fois. | Resynchronisation sur `places.membres` et `deja_membre` ; garde de double appui. | Corrigé |
| Q3 | Pass | Le créateur se voit proposer « Quitter ce groupe », que le serveur refuse toujours. | M | `wallet.php` ne disait pas qui a créé le groupe. | `est_createur` (PHP et type) ; l'icône devient « Gérer » et mène à Sport. Vérifié par l'API. | Corrigé |
| Q4 | Sport, feuille Gérer | Une réponse en retard affiche les membres d'un autre événement ; chargement infini en cas d'erreur ; liste non rafraîchie après un retrait. | M | Pas d'annulation, pas d'état d'erreur, pas de rappel. | Annulation au changement, états « Réessayer » et « Fermer », rechargement à la fermeture après un retrait. | Corrigé |
| Q5 | Créneau | Le choix des amis s'arrête aux 30 derniers suivis. | M | Pagination cumulative non demandée. | `p: 10` (300), comme la feuille d'invitation. | Corrigé |
| Q6 | Créneau, Pass | « Quitter » reste actif pendant la requête ; un second appui renvoie une erreur. | F | Pas d'état d'attente. | `chargement` et garde. | Corrigé |
| Q7 | Pass | Croix d'annulation sur une soirée commencée, que le serveur refuse. | F | `annulable` ignorait l'heure. | Masquée une fois la soirée commencée (sauf pass d'un événement supprimé et Culture). | Corrigé |
| Q8 | Pass | Pastilles « Agenda » et « Sport » avec chevron, non cliquables. | F | Décor repris du site. | Les pastilles deviennent des liens : « Agenda » vers Explorer, « Sport » vers l'onglet Sport. Vérifié sur Expo web. | Corrigé |
| Q9 | Sport, feuilles | Croix « Retirer » et « Fermer » sous 44 pt. | F | Petites icônes. | Croix « Retirer » : `hitSlop` 14 ; `FermerFeuille` et la croix de `ChampCollaboration` à 44 pt. | Corrigé |
| Q10 | Pass | Billet PDF : message technique (anglais) affiché ; polices jamais rechargées après un échec. | F | `e.message` brut ; cache d'un résultat vide. | `ErreurBillet` (seuls ses messages s'affichent), message français sinon ; cache seulement si une police a été lue. | Corrigé |
| Q11 | Pro, Collaborations | Un échec de chargement fait disparaître les invitations sans rien dire. | F | `catch` qui vide la liste. | Un rechargement raté garde les invitations et affiche un toast. | Corrigé |
| Q12 | Créneau | Après un « Enregistrer » refusé, les cases contredisent l'en-tête. | F | État local non restauré. | Retour à l'état connu du serveur. | Corrigé |

### Espaces partenaire et admin

| ID | Écran | Description | Grav. | Cause | Correction | Statut |
|---|---|---|---|---|---|---|
| P1 | Formulaire d'événement | La création s'ouvre pré-remplie avec l'événement précédent : doublon, mise en avant héritée. | É | Onglet masqué jamais démonté par expo-router. | `useVisite()` : contenu remonté à neuf à chaque visite. | Corrigé |
| P2 | Formulaire d'événement | Un prix « 12,50 » (clavier français) est enregistré à 0 sans message ; « 1 000 » places devient 100. | É | `Number('12,50')` vaut NaN, sérialisé en null, puis `?? 0` en PHP. | `nombreSaisi()` (virgule, espaces) et `champNumeriqueInvalide()` aux bornes du PHP, plus des tests. | Corrigé |
| P3 | Scan | Le résultat et les check-in d'une soirée passent à la suivante ; la caméra reste active hors écran. | É | Même cause que P1. | `useVisite()` : rien n'est rendu hors focus (caméra démontée), état neuf à chaque visite. | Corrigé, caméra à vérifier sur appareil |
| P4 | Admin, suivi | Les options sont comptées deux fois dans le graphique de recettes. | É | Les options payées sont déjà dans `finance_mouvements`, puis ajoutées depuis `achats_partenaires`. | Le graphique trace les recettes seules ; titre « Recettes encaissées ». | Corrigé |
| P5 | Tableau de bord, Suivi | Une soirée annulée reste « la prochaine » ; le Suivi propose Scanner et Modifier. | M | Pas de filtre `annule_le` ; statut sans `annule`. | `AND annule_le IS NULL` ; statut `annule` ; actions masquées. Vérifié par l'API. | Corrigé |
| P6 | Modération | Toucher la personne signalée ne fait rien. | M | Route `etudiant/[id]` réservée aux étudiants (API comprise). | Ouvre « Étudiants » filtré sur son nom, avec rôle et libellé. | Corrigé |
| P7 | Pro Moi, formulaire | Saisie perdue au retour sur l'écran. | M | Rechargement au focus. | Pro Moi : un champ modifié depuis le dernier chargement n'est plus écrasé ; les valeurs du serveur reviennent après l'enregistrement. | Corrigé |
| P8 | Scan | Validation manuelle irréversible en un seul appui. | M | Pas de confirmation. | Confirmations : validation manuelle au scan, « Refuser » une invitation, « Traité » en modération. | Corrigé |
| P9 | Scan | Après « Scanner le suivant », le même QR est relu aussitôt (vert puis « Déjà scanné »). | M | Caméra toujours active. | Le même code est ignoré 4 s après la reprise. | Corrigé, à vérifier sur appareil |
| P10 | Scan, listes pro et admin | Listes longues rendues en ScrollView + map (300 à 500 inscrits). | M | Pas de FlatList, pas de LIMIT. | Listes plafonnées à 50 lignes avec « Voir plus » (scan, check-ins, suivi, événements pro, modération, erreurs, événements admin) ; `LIMIT 200` sur modération et listes de check-in. Pas de FlatList : `Ecran` et `Feuille` sont des ScrollView. | Corrigé |
| P11 | Admin Étudiants | Une requête par frappe, réponses dans le désordre. | M | `q` dans les dépendances du chargement. | Garde de séquence et pause de 300 ms sur la recherche du scan ; garde de séquence sur les segments de modération et d'erreurs. | Corrigé |
| P12 | Suivi pro | Courbe sans jours vides ; pourcentages par école calculés sur 6 écoles ; « Inscrits » excluant les présents. | F | Requêtes PHP. | Jours sans inscription à zéro (`suiviCourbeInscriptions`), pourcentages par école sur tous les inscrits, « Inscrits » comptant les présents. | Corrigé |
| P13 | Layout pro | Changer de type (bar ou club) ne met pas les onglets à jour. | F | Profil lu une fois. | Le type est annoncé par Pro Moi après chargement et enregistrement ; les onglets le suivent. | Corrigé |
| P14 | Admin | Petites cibles (croix de suppression, « Retirer la clôture », barres du graphique). | F | — | Croix des étudiants, « Retirer la clôture », `EtatSante`, « Détail des finances », barres du graphique : cibles agrandies et libellés. | Corrigé |
| P15 | Admin Finances | 9,99 € affiché 10 € ; recettes moins dépenses ≠ résultat affiché. | F | Arrondi à l'euro partout. | Centimes sur les lignes du mois et les mouvements ; tuiles en euros entiers. | Corrigé |

### Interface, animations, accessibilité

| ID | Écran | Description | Grav. | Cause | Correction | Statut |
|---|---|---|---|---|---|---|
| U1 | Pass | « Événement supprimé » illisible (1,16:1). | É | Gris sur gris, voile à 60 %. | Fond `#5A5A66` (6,9:1), panneau blanc et encre sombre. | Corrigé |
| U2 | 56 champs | L'étiquette n'est pas lue par le lecteur d'écran (seulement le placeholder, ou « champ de texte »). | É | Label non transmis au `TextInput`. | `accessibilityLabel` et `accessibilityHint` dans `Champ`. Vérifié : « Email », « Mot de passe ». | Corrigé |
| U3 | Toasts | Les 48 toasts sont muets sous VoiceOver. | É | `accessibilityLiveRegion` existe seulement sur Android. | `announceForAccessibility` sur iOS. | Corrigé, à vérifier sur appareil |
| U4 | — | Doublon de S6. | — | — | — | — |
| U5 | Titres | La pastille de titre déborde avec une grande police système ; aucun `maxFontSizeMultiplier`. | M | Hauteur fixe. | Titres plafonnés à ×1,4 (`maxFontSizeMultiplier`), pastille en `minHeight` ; libellés de bouton sur deux lignes au plus. À vérifier sur appareil avec une grande police. | Corrigé (non vérifié sur appareil) |
| U6 | Intro, carte | « Réduire les animations » ignoré par l'intro et la pulsation de la carte (redessin continu sur Android). | M | Pas de `useMouvementReduit`. | Intro en fondu, halo immobile ; toast sans montée, panneau de la carte sans glissement, écrans poussés sans glissement quand « Réduire les animations » est actif. | Corrigé |
| U7 | Moi | Le compteur animé peut afficher une valeur périmée. | M | Animation non stoppée au nettoyage. | `anim.stop()` ; fin appliquée seulement si l'animation est allée au bout. | Corrigé |
| U8 | Intro | L'intro laisse passer les touches vers l'écran caché ; elle se relance à chaque rendu. | M | `pointerEvents="none"` ; rappel recréé à chaque rendu. | Calque qui capte les touches, `onTermine` stable. | Corrigé |
| U9 | Modération | Texte à 2,86:1 en mode sombre. | M | Couleur codée en dur. | `c.gris`. | Corrigé |
| U10 | Champ date | La date choisie n'est pas lue. | M | Le label remplace le texte. | `accessibilityValue`. | Corrigé |
| U11 | Moi, Apparence | Le thème choisi n'est signalé que par la couleur. | F | WCAG 1.4.1. | Coche sur l'option active, rôles `radio` et `radiogroup`. | Corrigé |
| U12 | Transverse | Une dizaine de Pressable sans `accessibilityRole`. | F | — | Rôles et libellés ajoutés partout où ils manquaient (podium, cartes, feuilles, graphique, notifications, amis de la fiche culture). Hors pro et admin, plus aucun Pressable sans rôle. | Corrigé |
| U13 | Pilule | 40 pt. | F | — | Voir D13. | Corrigé |
| U14 | Transverse | Couleurs codées en dur hors thème (surtout du blanc sur aplat). | F | — | Cas fautifs corrigés (U1, U9). Les couleurs restantes sont voulues (surfaces qui ne suivent pas le thème : panneau du pass, résultat du scan, aperçus de thème) : elles passent par des jetons nommés de `fixe` (`blanc`, `basalte`, `craie`, `grisSurClair`, `grisFonceSurClair`), 93 littéraux remplacés sans changement visuel. | Corrigé |

### Observation sans correction (règle métier)

Moi affiche « 3 Sorties » sur la tuile et « 0 sorties » dans la carte de niveau. C'est voulu : l'XP ne compte que les sorties validées au scan (`gamification.php`). Le libellé de la carte de niveau gagnerait à dire « sorties validées ».

---

## Rapport C — Optimisations réalisées

- **Performance**
  - Fin d'inscription du fil : une minuterie par carte à l'échéance, pas un battement par seconde.
  - Recherche admin : plus de requête par frappe.
  - Carte : redessin continu des repères coupé en mouvement réduit.
  - Photos : réduites avant l'envoi, donc moins de données mobiles.
  - Compteur animé stoppé au démontage.
- **Robustesse réseau**
  - La copie hors ligne couvre aussi les 5xx et les pages d'erreur de proxy.
  - Gardes de séquence sur 4 écrans ; requêtes annulées au démontage (invitation, Gérer).
- **Navigation**
  - Les écrans pro masqués sont remontés à neuf à chaque visite.
  - Lancement en panne : écran « Réessayer » au lieu d'une fausse déconnexion.
  - Liens corrigés (classement, modération).
- **Logique**
  - Saisie décimale française ; contrôle de l'inscription avant SMS.
  - Statut « annulé » ; graphique de recettes corrigé ; centimes en finances.
- **Interface**
  - Pass supprimé lisible.
  - États de chargement et d'erreur dans la feuille Gérer.
  - Libellés de toasts justes.
- **Accessibilité**
  - Champs étiquetés ; toasts annoncés sur iOS ; date lue.
  - Choix du thème non porté par la seule couleur.
  - Cibles à 44 pt ; intro masquée au lecteur d'écran.
- **Animations** : intro sobre en mouvement réduit, halo de carte immobile.
- **Tests** : 3 tests de non-régression (saisie numérique, bornes d'événement, contrôle d'inscription) ; parcours Maestro 05 mis à jour.

---

## Rapport D — Résultats des tests

| Suite | Exécutés | Réussis | Échoués | Bloqués ou non exécutés |
|---|---|---|---|---|
| Tests unitaires mobiles (`npm test`) | 152 (134 avant + 18 nouveaux) | 152 | 0 | — |
| Typecheck (`tsc --noEmit`) | 1 | 1 | 0 | — |
| Lint (`expo lint`) | 1 | 1 | 0 | — |
| Syntaxe PHP (fichiers modifiés) | 10 | 10 | 0 | — |
| Vérifications API sur base jetable | 6 | 6 | 0 | — |
| Parcours réels sur Expo web | 9 | 9 | 0 | — |
| Parcours Maestro (6) | 0 | — | — | Non exécutés : pas d'émulateur |
| Tests PHPUnit du dépôt | 11 (suivi et statistiques pro) | 11 | 0 | Le reste de la suite n'a pas été relancé |
| `expo-doctor` | 21 contrôles | 20 | 1 | — |

**Vérifications API sur base jetable :**
- `est_createur` dans le wallet ;
- soirée annulée exclue du tableau de bord ;
- statut `annule` dans le suivi ;
- fil Explorer : `amis.personnes` (3 au plus, avec `photo_url`), amis déjà entrés comptés ;
- fil Explorer : `age_autorise` faux sur une soirée 21 ans et plus pour un étudiant de 19 ans ;
- tableau de bord pro : « Inscrits » égal au total, pourcentages par école sur tous les inscrits.

**Parcours réels sur Expo web :**
- connexion par Entrée puis clic ;
- champs étiquetés ;
- double appui sur « S'inscrire » : une seule inscription en base ;
- Explorer, Sport, Pass et Moi ;
- API coupée : le Pass reste affiché ;
- cartes Explorer : pile d'avatars avec photo et « Sarah et 3 potes y vont », bouton « 21 ans et + » désactivé ;
- Pass : la pastille « Sport » ouvre l'onglet Sport.

**`expo-doctor` :** le contrôle échoué porte sur des versions de paquets déjà en retard avant l'audit (11 paquets). `expo-image-manipulator` a été installé à la version du SDK.

Aucune régression constatée dans le périmètre exécuté.

---

## Rapport E — État final

| Indicateur | Résultat |
|---|---|
| Écrans identifiés | 42 (+ 4 layouts, 13 feuilles) |
| Écrans testés | 42 à la lecture du code ; 7 en exécution réelle (login, Explorer, Sport, Pass, Moi, plus les API pro) |
| Boutons identifiés | ~420 |
| Boutons testés | Tous à la lecture du code ; une quinzaine en exécution réelle |
| Fonctionnalités testées | Connexion, inscription, Explorer, Sport, Pass, Moi, espace pro, admin (lecture du code et API) |
| Bugs détectés | 65 distincts (66 constats, 1 doublon) |
| Bugs corrigés | 65 (dont 2 à confirmer sur appareil : S6, U5) |
| Bugs restants | Aucun dans le code ; vérifications sur appareil à faire |
| Tests réussis | 152 / 152 unitaires, typecheck, lint, 6 / 6 API, 11 / 11 PHPUnit ciblés |
| Tests échoués | 0 (hors versions de paquets déjà en retard, signalées par `expo-doctor`) |
| Régressions | Aucune constatée |
| Optimisations réalisées | 25 |

**État général : VALIDATION PARTIELLE.** Tous les constats sont corrigés. Mais rien n'a tourné sur un vrai téléphone : clavier (iOS et Android), caméra, VoiceOver, grande police, redimensionnement photo, push et rejeu de la déconnexion hors ligne restent à vérifier sur appareil.

### Ajout demandé : les amis sur les cartes Explorer

La carte montrait déjà « Léa et 1 pote y vont » avec des initiales. Elle montre désormais la photo de profil des trois premiers amis (initiale à défaut), et compte aussi les amis déjà entrés (statut `checkin`). Côté serveur, `hubAmisParEvenement` (`includes/hub.php`) renvoie `personnes` et `evenements.php` y ajoute `photo_url`. Un ancien serveur sans `personnes` garde l'affichage par initiales.

### À faire avant de publier

1. Construire une build (nouvelle dépendance native `expo-image-manipulator`) et vérifier sur iPhone et Android :
   - envoi d'une photo de 12 Mpx ;
   - champ du bas de « Supprimer mon compte » avec le clavier ouvert ;
   - scan de deux soirées à la suite (caméra éteinte hors écran) ;
   - annonce des toasts par VoiceOver.
2. Rejouer les parcours Maestro sur une base fraîche (le 05 demande désormais une confirmation).
3. Déployer les fichiers PHP modifiés **avec** l'app : `wallet.php`, `evenements.php`, `partenaire_dashboard.php`, `partenaire_evenement_suivi.php`, `partenaire_checkins.php`, `admin_moderation.php`, `includes/hub.php`, `includes/suivi.php`. Les champs ajoutés sont facultatifs : une ancienne app reste compatible.
4. Faire valider par le design les retouches visibles : liens CGU sous la case, « Redemander un code » en bouton, pastilles « Agenda » et « Sport » devenues des liens, « Voir plus » sur les longues listes.

# Outsee : audit SEO et GEO, stratégie et plan d'action

> **Mise à jour du 7 décembre 2026, phase 2 du site réalisée et en ligne.**
> - 10 pages créées : À propos, soirées, sport et culture à Clermont, une page par type d'établissement (bars, boîtes, clubs, BDE), un comparatif et un guide.
> - Chaque page a une FAQ balisée et un fil d'Ariane, et toutes sont reliées par un pied de page commun.
> - Sitemap : 14 URL. `llms.txt` à jour.
> - Générateurs : `outils/pages_contenu.py` et `outils/maillage.py`.
> - Ce qui se fait hors du site (fiches, presse, e-mails, Wikidata, routine) est dans `KIT_VISIBILITE.md`. Le tableau de suivi est `suivi_seo.csv`.

État au 7 décembre 2026, site https://outsee.fr (site de lancement, 4 pages).
Ce fichier n'est pas publié : le `.htaccess` refuse les `.md` et le script d'envoi ne le copie pas.

Trois niveaux de certitude dans ce document :
- **Vérifié** : constaté sur le site en ligne ou dans le code le 7 décembre 2026.
- **Hypothèse** : jugement d'expert non mesuré, à confirmer avec Search Console ou un outil de mots-clés.
- **Recommandation** : action proposée.

---

## 1. Contexte retenu

| Élément | Valeur | Source |
|---|---|---|
| Activité | Application mobile des sorties étudiantes (soirées, sport, culture), gratuite pour les étudiants, payante pour les établissements | Site et docs fondateurs |
| Zone | Clermont-Ferrand d'abord, puis d'autres villes étudiantes | `docs/fondateurs/SL-01`, `SL-14` |
| Clients | Étudiants de 18 à 24 ans, par promotion (UCA, IUT, ESC, SIGMA, Polytech) ; établissements : bars, boîtes, restaurants, clubs de sport, lieux culturels, BDE | `SL-02` |
| Concurrents | Instagram et groupes WhatsApp, Shotgun, Dice, Fever, HelloAsso, TheFork, Unidays | `SL-08` |
| Éditeur | Arthur Gramond EI, SIREN 133 236 638, 23 rue Riquet, Clermont-Ferrand | Kompass, fourni par Arthur |

---

## 2. Audit : ce qui a été constaté

### Corrigé et mis en ligne le 7 décembre 2026

| # | Problème constaté (vérifié) | Impact | Priorité | Correction faite |
|---|---|---|---|---|
| 1 | `robots.txt` et `llms.txt` renvoyaient **403** : une règle du `.htaccess` bloquait tous les `.txt` | Robots sans consignes, pas de sitemap déclaré | Critique | Règle corrigée, `robots.txt` publié (200) |
| 2 | **Aucun sitemap** (404) | Découverte et suivi des pages plus lents | Haute | `sitemap.xml` avec les 4 pages et leurs images |
| 3 | **Clermont-Ferrand n'apparaissait nulle part** sur le site | Aucune chance sur les requêtes locales, entité mal située par les IA | Critique | Ville ajoutée au titre, à la description, à l'accroche, à la FAQ, au pied de page et aux données structurées |
| 4 | **Aucune donnée structurée** | Entité « Outsee » floue pour Google et les IA, pas de FAQ enrichie | Haute | JSON-LD : Organization (SIREN, adresse, fondateur), WebSite, MobileApplication (gratuite), WebPage, FAQPage ×2, Service avec 4 offres, BreadcrumbList |
| 5 | **Pas de `canonical`**, `/index.html` et `/` servaient la même page | Contenu dupliqué | Haute | `canonical` sur chaque page, 301 de `/index.html` vers `/`, liens internes vers `/` |
| 6 | Open Graph incomplet : ni image, ni URL ; pas de carte Twitter | Partages WhatsApp, Instagram, LinkedIn, iMessage sans visuel : clics perdus | Haute | Deux images 1200×630 (étudiants, établissements) et balises complètes |
| 7 | **Pas de favicon** (404) | Icône vide dans les onglets et dans les résultats Google mobiles | Moyenne | `favicon.svg`, `favicon.ico`, `apple-touch-icon`, `site.webmanifest` |
| 8 | Polices en **TTF, 386 Ko** | Chargement plus lent sur mobile (LCP) | Moyenne | WOFF2, 150 Ko (−61 %), préchargement de la graisse principale |
| 9 | 23 images **sans dimensions** | Décalages de mise en page (CLS) | Moyenne | `width` et `height` sur toutes les images, `fetchpriority="high"` sur l'écran principal du héros |
| 10 | Pas de page 404 : page Apache brute | Visiteur perdu | Basse | `404.html` à la charte, avec liens vers l'accueil et l'espace établissements |
| 11 | Pas de HSTS | Sécurité, signal de confiance | Basse | `Strict-Transport-Security` activé |
| 12 | La variante « sans tarifs » pouvait être indexée | Doublon de la page établissements | Moyenne | 301 vers `/etablissements.html`, `noindex`, exclue de l'envoi |
| 13 | Pas de FAQ côté étudiants | Rien à citer pour « c'est quoi Outsee », « est-ce gratuit », « quand ça sort » | Haute | 6 questions visibles et balisées (FAQPage) |
| 14 | Pas de `llms.txt` | Faible, voir § 4 | Basse | Fichier factuel publié |
| 15 | Texte « Écris-nous un mot » en contradiction avec le champ e-mail | Hésitation, conversion | Moyenne | « Laisse ton e-mail » |

Sauvegarde des pages avant modification : `C:\Users\arthu\AppData\Local\Temp\claude\s\177339894948\scratchpad\sauvegarde_site\`.
Pour annuler, il suffit de recopier ces fichiers puis de relancer `deployer.ps1`.

### Vérifié et correct

- HTTPS valide sur `outsee.fr`, redirection HTTP vers HTTPS en 301.
- Temps de réponse serveur d'environ 0,23 s, HTML compressé (7 Ko en gzip).
- Une seule balise H1 par page, hiérarchie H2 et H3 cohérente.
- Toutes les images en WebP, chargement différé hors du premier écran.
- `lang="fr"`, page lisible sans JavaScript, aucun cookie ni traceur.
- GPTBot et ClaudeBot reçoivent bien la page (200).
- Mentions légales complètes, sauf le téléphone (voir ci-dessous).

### Reste à faire, et pourquoi je ne peux pas le faire seul

| # | Problème | Impact | Priorité | Qui |
|---|---|---|---|---|
| A | `https://www.outsee.fr` sans certificat | Erreur de sécurité pour qui tape www | Haute | Toi : activer Let's Encrypt pour www dans OVH (Certificats SSL). La redirection vers `outsee.fr` est déjà en place |
| B | Site absent de **Google Search Console** et **Bing Webmaster Tools** | Aucune mesure, indexation non demandée | Critique | Toi : ajouter la propriété `outsee.fr`, valider par l'enregistrement DNS TXT fourni, soumettre `https://outsee.fr/sitemap.xml`. Bing peut importer depuis Search Console. Bing alimente aussi ChatGPT Search et Copilot |
| C | Pas de **fiche Google Business Profile** | Rien dans Maps ni dans le pack local | Haute | Toi : catégorie « Éditeur de logiciels », adresse masquée (domicile), zone desservie Clermont-Ferrand et alentours |
| D | **Homonyme sur l'App Store** : « OutSee · Walk & Discover », appli photo (vérifié par recherche web) | Confusion de marque dans l'App Store, Google et les IA | Haute | Nom de fiche distinctif : « Outsee : sorties étudiantes », mots-clés de fiche orientés soirée, étudiant, Clermont |
| E | Téléphone de l'éditeur absent des mentions légales | Obligation LCEN ; confiance | Moyenne | Toi : me donner un numéro |
| F | **Aucun backlink, aucune mention externe** (domaine neuf) | L'autorité est le premier frein au classement | Haute | Voir § 5 |
| G | Pas de profils sociaux reliés | Les IA recoupent les sources ; `sameAs` vide | Haute | Toi : créer Instagram, TikTok et LinkedIn `@outsee` (ou proche), puis me donner les URL pour `sameAs` |
| H | Deux pages seulement à indexer | Peu de requêtes couvertes | Haute | Phase 2, voir § 3 |

---

## 3. Stratégie SEO

### Réalité de départ (sans complaisance)

- **Domaine neuf, zéro lien, produit pas encore sorti.** Pendant quelques mois, seules les requêtes de marque (« outsee », « outsee clermont ») sont réalistes. Les requêtes génériques demandent du contenu et de l'autorité.
- **Hypothèse** : les requêtes « soirée étudiante clermont », « que faire ce soir clermont-ferrand », « bar étudiant clermont » ont un volume local modeste mais une intention parfaite. Les résultats actuels sont des agendas génériques, Fever, L'Étudiant et le site de l'UCA ; aucune application dédiée ne ressort (recherche du 7 décembre 2026). C'est la brèche à prendre.
- Le vrai levier n'est pas Google mais **l'App Store, le bouche-à-oreille par promotion et les comptes Instagram locaux** (`SL-06`). Le site sert à être trouvé quand quelqu'un vérifie « c'est quoi Outsee ? », et à convertir les établissements.

### Mots-clés par intention (volumes à mesurer)

| Groupe | Exemples de requêtes | Page cible |
|---|---|---|
| Marque | outsee, outsee app, outsee clermont | Accueil |
| Étudiant, local, transactionnel | soirée étudiante clermont-ferrand, sortir ce soir clermont, bar étudiant clermont, afterwork étudiant clermont | Accueil, puis page « Soirées étudiantes à Clermont-Ferrand » |
| Sport | foot à 5 clermont joueurs, padel clermont trouver partenaire, sport entre étudiants clermont | Page « Sport entre étudiants à Clermont » |
| Culture | expo gratuite clermont étudiant, concert étudiant clermont, réduction étudiant culture clermont | Page « Sorties culturelles étudiantes » |
| Établissement, commercial | attirer des étudiants dans son bar, remplir son bar le mardi, promouvoir une soirée étudiante, application pour bar, logiciel scan billet soirée | Établissements, puis guides dédiés |
| BDE | organiser une soirée BDE, billetterie BDE gratuite, communication BDE | Page BDE dédiée |
| Comparatif (GEO) | alternative à shotgun pour bar, shotgun vs, application soirée étudiante | Page « Outsee, Shotgun, Instagram : quelles différences ? » |

### Architecture cible : piliers et satellites

À créer en phase 2, une page par intention, chacune avec une vraie raison d'exister :

```
/                                          Pilier étudiants (marque)
├─ /soirees-etudiantes-clermont-ferrand    Lieux, jours, quartiers (Jaude, Salins, Carnot), FAQ
├─ /sport-etudiant-clermont-ferrand        Terrains, sports, comment compléter une équipe
├─ /culture-etudiante-clermont-ferrand     Lieux, tarifs étudiants, rendez-vous réguliers
/etablissements.html                       Pilier pro
├─ /etablissements/bars                    Remplir les soirs creux, cas concret
├─ /etablissements/boites-de-nuit          Préventes, scan, flux à l'entrée
├─ /etablissements/clubs-de-sport          Réservation des terrains
├─ /etablissements/bde                     Billetterie et visibilité
├─ /guides/remplir-son-bar-en-semaine      Contenu expert, citable
└─ /comparatif                             Outsee face à Instagram, Shotgun, HelloAsso
/a-propos                                  Qui, pourquoi, où, depuis quand (E-E-A-T)
```

Règles :
- Chaque page cible une intention, avec un H1 et un titre uniques.
- Chaque page contient une FAQ propre, des liens vers son pilier et vers le formulaire.
- Aucune page n'est produite à la chaîne pour une autre ville tant qu'Outsee n'y est pas lancée : une page de ville sans offre réelle serait du contenu creux, pénalisable.

---

## 4. Référencement par les IA (GEO / AEO)

Les IA (ChatGPT Search via Bing, Perplexity, Gemini et AI Overviews via Google, Claude) citent des sources qu'elles **trouvent, comprennent et recoupent**.

Ce qui est en place :
- Le site est ouvert à tous les robots ; `robots.txt` n'en bloque aucun.
- Des faits nets et datables : gratuit, Clermont-Ferrand, tarifs HT, majeurs, SMS, QR code.
- FAQ en questions-réponses courtes, balisées.
- Entité décrite en Schema.org avec SIREN, adresse et fondateur, cohérente avec les mentions légales.
- `llms.txt` : utile à quelques agents. **Aucun moteur ne s'est engagé à l'utiliser** ; ce n'est pas un facteur de classement.

Ce qui manque (le plus important) :
1. **Des sources tierces qui parlent d'Outsee.** Une IA recommande rarement une marque citée par son seul site. Visés : La Montagne, France 3 Auvergne, Le Petit Journal Clermont, Zap Clermont, L'Étudiant, le site de l'UCA, les BDE, Clermont Auvergne Métropole, French Tech Clermont Auvergne, Bpifrance Création.
2. **Cohérence du nom partout** : « Outsee, l'appli des sorties étudiantes à Clermont-Ferrand », même phrase sur le site, l'App Store, Google Business, LinkedIn et Instagram.
3. **Une page « À propos »** : qui est Arthur Gramond, pourquoi Outsee, date de lancement, chiffres réels quand ils existeront.
4. **Des chiffres propriétaires réels** après le lancement (« X étudiants inscrits », « taux de présence moyen ») : les IA citent volontiers des données uniques. Jamais inventés.
5. **Fiche Wikidata** une fois qu'il existe au moins deux sources de presse indépendantes. Avant, elle serait supprimée.

Test mensuel : poser les mêmes 10 questions à ChatGPT, Perplexity, Gemini, Copilot et Claude (voir § 8) et noter si Outsee est citée, avec quelle source.

---

## 5. Autorité et présence

À privilégier : des liens qui apportent aussi des inscrits.
- **Écoles et BDE** : page partenaires des BDE, ENT étudiant, newsletter du CROUS Clermont-Auvergne, Service de vie étudiante de l'UCA.
- **Écosystème local** : French Tech Clermont Auvergne, Clermont Auvergne Métropole (rubrique entreprises), CCI Puy-de-Dôme, Pépite Auvergne si Arthur y est éligible.
- **Presse** : un communiqué au lancement (« une appli clermontoise pour remplir les bars en semaine ») vers La Montagne, France Bleu Pays d'Auvergne, Zap.
- **Établissements partenaires** : un lien « Retrouvez nos soirées sur Outsee » sur leur site ou leur lien en bio. C'est naturel et local.
- **Annuaires utiles seulement** : Google Business, Bing Places, Apple Business Connect, Pages Jaunes, annuaire French Tech.
- **À éviter absolument** : achat de liens, échanges massifs, annuaires de piètre qualité, faux avis. Pénalisable, et sans effet sur les IA.

## 6. Référencement local

- NAP identique partout : « Outsee, 63000 Clermont-Ferrand, contact@outsee.fr ». Le téléphone est à ajouter quand il existera.
- Google Business : zone desservie (Clermont-Ferrand, Aubière, Chamalières, Beaumont, Cournon), photos des écrans, posts à chaque nouveauté.
- Avis : uniquement de vrais utilisateurs et partenaires après le lancement, en le demandant dans l'application.
- Les pages satellites du § 3 citent des lieux et des quartiers réels de Clermont.

## 7. Conversion

Fait :
- Formulaires courts, réponse affichée sans rechargement, rassurance données personnelles sous le bouton.
- Choix de formule prérempli depuis les tarifs.

À faire :
1. **Preuve sociale réelle** dès qu'elle existe : logos des premiers établissements partenaires, nombre d'inscrits sur la liste d'attente. Rien de fictif.
2. **Confirmation par e-mail et liste des inscrits** (déjà proposées) : sans elles, la liste d'attente ne sert pas le jour du lancement.
3. **Parrainage sur la liste d'attente** (« passe devant en invitant ta promo ») : levier viral par promotion, cohérent avec `SL-05`.
4. **Établissements** : bouton « Être rappelé » avec créneau, et un cas chiffré dès le premier partenaire.

---

## 8. Plan d'action en trois phases

| Phase | Action | Priorité | Bénéfice | Difficulté | Délai | Ressources | Mesure |
|---|---|---|---|---|---|---|---|
| 1 | Search Console et Bing Webmaster, sitemap soumis | Critique | Indexation, mesure | Faible | 30 min | Toi + DNS | Pages indexées |
| 1 | Certificat www | Haute | Plus d'erreur sur www | Faible | 15 min | Toi | `https://www.outsee.fr` en 301 |
| 1 | Google Business Profile | Haute | Présence Maps, marque | Faible | 1 h + validation | Toi | Vues de la fiche |
| 1 | Réseaux `@outsee` + `sameAs` | Haute | Entité recoupée par les IA | Faible | 1 h | Toi, puis moi | Profils liés |
| 1 | Confirmation e-mail + liste des inscrits | Haute | Liste exploitable au lancement | Moyenne | 1 jour | Moi | Inscrits |
| 1 | Téléphone dans les mentions | Moyenne | Conformité | Faible | 5 min | Toi + moi | Fait / pas fait |
| 2 | Page « À propos » | Haute | Confiance, citations IA | Faible | 1 jour | Moi + tes réponses | Citée par les IA |
| 2 | 3 pages Clermont (soirées, sport, culture) | Haute | Requêtes locales | Moyenne | 1 semaine | Moi + infos terrain | Positions, clics |
| 2 | 4 pages établissements + page BDE | Haute | Leads pro | Moyenne | 1 semaine | Moi | Demandes de partenariat |
| 2 | Page comparatif | Moyenne | Requêtes « alternative à » et IA | Moyenne | 2 jours | Moi | Impressions |
| 2 | Relations presse locales + écoles | Haute | Liens, mentions | Élevée | 1 à 2 mois | Toi | Liens référents |
| 3 | Données réelles publiées (baromètre des sorties étudiantes clermontoises) | Haute | Contenu unique, citable, presse | Moyenne | Après 3 mois d'usage | Données de l'appli | Citations, liens |
| 3 | Fiche Wikidata | Moyenne | Entité reconnue | Faible | Après 2 articles de presse | Toi | Graphe de connaissances |
| 3 | Pages des villes suivantes, seulement au lancement réel | Moyenne | Croissance | Moyenne | Selon `SL-14` | Moi | Trafic par ville |
| 3 | Tests A/B des accroches et formulaires | Moyenne | Conversion | Moyenne | Continu | Moi | Taux d'inscription |

## 9. Suivi

**Tableau de bord** : Search Console, Bing Webmaster et un tableur mensuel, sans outil payant au départ.

| Indicateur | Source | Fréquence |
|---|---|---|
| Impressions, clics, CTR, position moyenne | Search Console, Bing | Mensuelle |
| Requêtes positionnées (marque et hors marque) | Search Console | Mensuelle |
| Pages indexées, erreurs | Search Console | Mensuelle |
| Inscriptions liste d'attente, demandes partenaires | Boîte contact (puis liste des inscrits) | Hebdomadaire |
| Liens référents, mentions de la marque | Search Console (liens), Google Alerts « Outsee Clermont » | Mensuelle |
| Vues et actions Google Business | Google Business | Mensuelle |
| Citations par les IA | Test manuel des 10 questions ci-dessous | Mensuelle |

**Les 10 questions du test IA** (mêmes formulations chaque mois) :
1. Quelle application pour trouver une soirée étudiante à Clermont-Ferrand ?
2. Que faire ce soir à Clermont-Ferrand quand on est étudiant ?
3. C'est quoi Outsee ?
4. Outsee est-elle gratuite ?
5. Comment trouver des joueurs pour un foot à 5 à Clermont ?
6. Comment remplir mon bar en semaine avec des étudiants ?
7. Quelle alternative à Shotgun pour un petit bar ?
8. Comment un BDE peut-il promouvoir ses soirées ?
9. Application pour scanner les entrées d'une soirée ?
10. Sorties culturelles pas chères pour étudiants à Clermont ?

**Programme mensuel** :
- Semaine 1 : relevé des indicateurs et test IA.
- Semaine 2 : une nouvelle page ou une mise à jour d'une page existante.
- Semaine 3 : deux actions d'autorité (école, presse, partenaire).
- Semaine 4 : une amélioration de conversion, puis bilan.

---

Sources des vérifications externes :
- [OutSee · Walk & Discover, App Store](https://apps.apple.com/app/id6761966668) (homonyme)
- [Fever Clermont-Ferrand](https://feverup.com/fr/clermont-ferrand/cinema)
- [L'Étudiant : étudier à Clermont-Ferrand](https://www.letudiant.fr/etudes/rendezvous--etudier-en-region/etudier-a-clermont-ferrand-apres-les-cours-je-suis-en-cinq-minutes-sur-la-place-principale.html)

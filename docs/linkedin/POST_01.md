# LinkedIn : page Outsee et premier post

Ce dossier n'est pas publié avec le site. Les visuels se régénèrent depuis les fichiers HTML (Chrome ou Edge sans interface, voir plus bas).

| Fichier | Usage |
|---|---|
| `outsee-post-01.png` | Image du premier post, 1080 × 1350 (format portrait, le plus visible dans le fil) |
| `outsee-banniere.png` | Bannière de la page, 1128 × 191 |
| `../site_lancement/icone-512.png` | Logo de la page (carré, 300 × 300 minimum) |

---

## 1. Remplir la page entreprise

- **Nom** : Outsee
- **URL LinkedIn** : `linkedin.com/company/outsee` (à défaut `outsee-app` ou `outsee-clermont`, comme sur les autres réseaux)
- **Site web** : https://outsee.fr
- **Secteur** : Développement de logiciels
- **Taille** : 0-1 salarié
- **Type** : Entreprise individuelle (ou « Société privée non cotée » si la liste ne propose pas mieux)
- **Slogan** (120 caractères) :
  `L'appli des sorties étudiantes à Clermont-Ferrand. Pour les établissements : remplir et mesurer vos soirées.`
- **À propos** :
  > Outsee est l'appli des sorties étudiantes à Clermont-Ferrand. Elle réunit sur une carte les soirées, les parties de sport et les sorties culturelles de la ville : les étudiants voient où ça se passe, qui y va, et s'inscrivent en un geste avec un pass à QR code.
  >
  > Pour les bars, boîtes de nuit, clubs de sport, lieux culturels et BDE, Outsee est l'outil pour publier ses événements, suivre les inscrits en direct, scanner les pass à l'entrée et connaître la présence réelle.
  >
  > Gratuite pour les étudiants, sur abonnement mensuel sans engagement pour les établissements. Sur iPhone et Android en janvier 2027.
- **Lieu** : 23 rue Riquet, 63000 Clermont-Ferrand
- **Fondée en** : 2026
- **Bouton d'action** : « Visiter le site web » vers https://outsee.fr

Une fois la page créée, envoie-moi son URL : elle va dans le champ `sameAs` des données structurées du site.

---

## 2. Premier post

À publier **depuis la page Outsee**, puis **republié par Arthur et Etienne depuis leurs profils** avec une phrase perso : sur LinkedIn, ce sont les profils des fondateurs qui donnent la portée, pas la page.

Image : `outsee-post-01.png`. Ne pas mettre de lien dans le texte (LinkedIn réduit la portée) : le lien va en **premier commentaire**.

```
Les sorties étudiantes à Clermont se décident dans des stories qui disparaissent en 24 h.

Résultat :
→ les étudiants passent à côté de ce qui se passe à deux rues de chez eux ;
→ les bars ne savent jamais qui viendra le mardi soir ;
→ il manque toujours un joueur pour le padel.

Alors avec Etienne, on a fait une carte.

Outsee réunit les soirées, le sport et la culture étudiante de Clermont-Ferrand dans une seule appli. Tu vois où ça se passe, combien de personnes y vont, lesquels de tes potes sont inscrits. Tu t'inscris en un geste, tu montres ton pass à l'entrée.

Côté bars, boîtes, clubs et BDE : on publie sa soirée en deux minutes, on voit les inscrits arriver, et le soir même on sait combien de personnes sont vraiment venues.

Sortie sur iPhone et Android en janvier 2027.

On cherche nos premiers établissements partenaires à Clermont. Vous gérez un bar, un club ou un BDE ? Écrivez-nous en commentaire ou en message.

#Clermont #ClermontFerrand #VieEtudiante #Startup #Auvergne
```

**Premier commentaire** (à poster juste après) :

```
La page pour les établissements : https://outsee.fr/etablissements.html
```

**Quand publier** : un mardi, mercredi ou jeudi entre 8 h et 9 h. Rester disponible l'heure qui suit pour répondre à chaque commentaire : c'est ce qui fait décoller la portée.

**Tags** : identifier Arthur et Etienne dans le post (taper `@` puis le nom), et la French Tech Clermont Auvergne si la page existe.

---

## Régénérer les images

```powershell
$nav = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
& $nav --headless=new --hide-scrollbars --window-size=1080,1350 --screenshot="$PWD\outsee-post-01.png" "$PWD\post-01.html"
& $nav --headless=new --hide-scrollbars --window-size=1128,191 --screenshot="$PWD\outsee-banniere.png" "$PWD\banniere.html"
```

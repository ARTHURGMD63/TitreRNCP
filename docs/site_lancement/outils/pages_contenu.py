"""Génère les pages de contenu du site de lancement (phase 2 du plan SEO/GEO).

    python docs/site_lancement/outils/pages_contenu.py

Chaque page : une intention de recherche, un H1 unique,
des liens vers son pilier et vers les pages voisines. Les faits cités sont
ceux du produit et de l'entreprise : aucun chiffre ni avis inventé.
"""
import json
import os
import re

ICI = os.path.dirname(os.path.abspath(__file__))
SITE_DIR = os.path.dirname(ICI)
os.chdir(SITE_DIR)
SITE = 'https://outsee.fr'
MAJ = '2026-12-07'

ORG_ID = SITE + '/#organisation'


def tete(titre, description, chemin, image):
    url = SITE + chemin
    return f'''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{titre}</title>
<meta name="description" content="{description}">
<link rel="canonical" href="{url}">
<meta name="theme-color" content="#1D55F0">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/icone-192.png" sizes="192x192" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Outsee">
<meta property="og:locale" content="fr_FR">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{titre}">
<meta property="og:description" content="{description}">
<meta property="og:image" content="{SITE}/{image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/polices/Onest_700Bold.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css?v=14">
'''


def sprite():
    index = open('index.html', encoding='utf-8').read()
    return re.search(r'<!-- Icônes.*?</svg>\n', index, re.S).group(0)


NAV = '''<header class="nav" id="nav">
  <div class="nav__barre">
    <a class="marque" href="/" aria-label="Outsee, accueil">
      <svg aria-hidden="true"><use href="#logo"/></svg><span>Outs<span class="marque__ee">ee</span></span>
    </a>
    <nav class="nav__liens" aria-label="Pages">
      <a href="/#appli">L'appli</a>
      <a href="/soirees-etudiantes-clermont-ferrand.html">Soirées</a>
      <a href="/sport-etudiant-clermont-ferrand.html">Sport</a>
      <a href="/sorties-culturelles-etudiant-clermont-ferrand.html">Culture</a>
      <a class="nav__pro" href="/etablissements.html">Établissements <svg class="icone"><use href="#i-fleche"/></svg></a>
    </nav>
    <a class="pilule pilule--noire pilule--petite nav__cta" href="{cta_href}">{cta_label}</a>
    <button class="nav__menu" type="button" aria-expanded="false" aria-controls="nav" aria-label="Ouvrir le menu"><svg class="icone"><use href="#i-menu"/></svg></button>
  </div>
</header>
'''

PIED = '''<footer class="cadre pied pied--riche">
  <div class="pied__marque">
    <a class="marque" href="/"><svg aria-hidden="true"><use href="#logo"/></svg><span>Outs<span class="marque__ee">ee</span></span></a>
    <p>L'appli des sorties étudiantes à Clermont-Ferrand. Sur iPhone et Android en janvier 2027.</p>
    <span>© 2026 Outsee · Clermont-Ferrand</span>
  </div>
  <nav aria-label="Pour les étudiants">
    <strong>Étudiants</strong>
    <a href="/">L'application</a>
    <a href="/soirees-etudiantes-clermont-ferrand.html">Soirées étudiantes à Clermont</a>
    <a href="/sport-etudiant-clermont-ferrand.html">Sport entre étudiants</a>
    <a href="/sorties-culturelles-etudiant-clermont-ferrand.html">Sorties culturelles</a>
  </nav>
  <nav aria-label="Pour les établissements">
    <strong>Établissements</strong>
    <a href="/etablissements.html">Espace établissements</a>
    <a href="/outsee-pour-les-bars.html">Bars et afterworks</a>
    <a href="/outsee-pour-les-boites-de-nuit.html">Boîtes de nuit</a>
    <a href="/outsee-pour-les-clubs-de-sport.html">Clubs de sport</a>
    <a href="/outsee-pour-les-bde.html">BDE et associations</a>
    <a href="/remplir-son-bar-en-semaine.html">Remplir son bar en semaine</a>
    <a href="/comparatif-outils-soirees-etudiantes.html">Comparatif des outils</a>
  </nav>
  <nav aria-label="Outsee">
    <strong>Outsee</strong>
    <a href="/a-propos.html">À propos</a>
    <a href="mailto:contact@outsee.fr">contact@outsee.fr</a>
    <a href="/mentions-legales.html">Mentions légales</a>
    <a href="/confidentialite.html">Confidentialité</a>
  </nav>
</footer>
'''


def telephone(ecran, alt):
    return (f'<div class="tel" style="--taille:250px"><div class="tel__ecran"><div class="tel__ile"></div>'
            f'<div class="tel__statut" aria-hidden="true"><span data-heure="21:30"></span><span class="barres"><i></i><i></i></span></div>'
            f'<img width="600" height="1223" src="/ecrans/{ecran}" alt="{alt}"><div class="tel__reflet"></div></div></div>')


def page(p):
    pro = p['public'] == 'pro'
    cta = ('/etablissements.html#contact', 'Devenir partenaire') if pro else ('/#lancement', 'Être prévenu du lancement')
    fil = [('Outsee', '/')] + ([('Établissements', '/etablissements.html')] if pro and p['fichier'] != 'etablissements.html' else []) + [(p['fil'], '/' + p['fichier'])]
    graphe = [
        {'@type': 'Organization', '@id': ORG_ID, 'name': 'Outsee', 'url': SITE + '/', 'logo': SITE + '/icone-512.png'},
        {'@type': p.get('schema', 'WebPage'), '@id': SITE + '/' + p['fichier'] + '#page', 'url': SITE + '/' + p['fichier'],
         'name': p['titre'], 'headline': p['h1_texte'], 'description': p['description'], 'inLanguage': 'fr-FR',
         'datePublished': MAJ, 'dateModified': MAJ, 'isPartOf': {'@type': 'WebSite', '@id': SITE + '/#site', 'name': 'Outsee', 'url': SITE + '/'},
         'publisher': {'@id': ORG_ID}, 'image': SITE + '/' + p['image'],
         **({'author': [{'@type': 'Person', 'name': 'Arthur Gramond'}, {'@type': 'Person', 'name': 'Étienne Florentino'}]} if p.get('schema') == 'Article' else {}),
         **({'about': {'@type': 'City', 'name': 'Clermont-Ferrand'}} if p.get('ville') else {}),
         **({'mainEntity': {'@id': ORG_ID}} if p.get('schema') == 'AboutPage' else {}),
         'breadcrumb': {'@type': 'BreadcrumbList', 'itemListElement': [
             {'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': SITE + u} for i, (n, u) in enumerate(fil)]}},
    ]
    # Les questions fréquentes ne sont plus affichées (décision du 7 décembre 2026) :
    # les réponses restent dans PAGES, AFFICHER_FAQ les remet en ligne.
    if AFFICHER_FAQ and p['faq']:
        graphe.append({'@type': 'FAQPage', '@id': SITE + '/' + p['fichier'] + '#questions', 'mainEntity': [
            {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': re.sub(r'<[^>]+>', '', r)}} for q, r in p['faq']]})
    ld = '<script type="application/ld+json">\n' + json.dumps({'@context': 'https://schema.org', '@graph': graphe}, ensure_ascii=False, indent=1) + '\n</script>\n'

    fil_html = ' <span aria-hidden="true">/</span> '.join(
        f'<a href="{u}">{n}</a>' if i < len(fil) - 1 else f'<span aria-current="page">{n}</span>' for i, (n, u) in enumerate(fil))
    sections = '\n'.join(
        f'''    <section class="contenu__bloc" aria-labelledby="s{i}">
      <h2 id="s{i}">{t}</h2>
{corps}
    </section>''' for i, (t, corps) in enumerate(p['sections']))
    faq = '\n'.join(f'        <details><summary><h3>{q}</h3><svg class="icone"><use href="#i-fleche"/></svg></summary><p>{r}</p></details>' for q, r in p['faq'])
    bloc_faq = f'''
    <section class="contenu__bloc" id="questions" aria-labelledby="titre-faq">
      <h2 id="titre-faq">Questions fréquentes</h2>
      <div class="faq">
{faq}
      </div>
    </section>
''' if AFFICHER_FAQ and p['faq'] else ''
    liens = '\n'.join(f'      <a class="lien-page" href="{u}"><strong>{t}</strong> <span>{d}</span><svg class="icone"><use href="#i-fleche"/></svg></a>' for u, t, d in p['liens'])
    teinte = p.get('teinte', 'var(--bleu)')
    if pro:
        appel = f'''<div class="appel appel--pro">
      <h2>{p.get('appel_titre', 'Prêt à remplir vos soirées ?')}</h2>
      <p>{p.get('appel_texte', "Rejoignez Outsee avant le lancement : on vous aide à créer votre espace et à publier vos premiers événements.")}</p>
      <div class="appel__actions"><a class="pilule pilule--claire" href="/etablissements.html#contact">Devenir partenaire <svg class="icone"><use href="#i-fleche"/></svg></a><a class="appel__lien" href="/etablissements.html#tarifs">Voir les tarifs</a></div>
    </div>'''
    else:
        appel = '''<div class="appel">
      <h2>Outsee arrive en janvier à Clermont-Ferrand.</h2>
      <p>Gratuite, sur iPhone et Android. Laisse ton e-mail et tu seras prévenu le jour de la sortie.</p>
      <div class="appel__actions"><a class="pilule pilule--claire" href="/#lancement">Me prévenir du lancement <svg class="icone"><use href="#i-fleche"/></svg></a></div>
    </div>'''

    return (tete(p['titre'], p['description'], '/' + p['fichier'], p['image']) + ld + '</head>\n<body>\n\n' + sprite() + '\n'
            + NAV.format(cta_href=cta[0], cta_label=cta[1]) + f'''
<main class="contenu" id="haut" style="--teinte-page:{teinte}">
  <div class="cadre">
    <nav class="fil" aria-label="Fil d'Ariane">{fil_html}</nav>
    <header class="contenu__entete">
      <div class="contenu__texte">
        <span class="surtitre">{p['surtitre']}</span>
        <h1>{p['h1'].replace(' : ', ' : ').replace(' ?', ' ?')}</h1>
        <p class="contenu__chapo">{p['chapo']}</p>
        <p class="contenu__maj">Mis à jour le 7 décembre 2026</p>
      </div>
      <div class="contenu__visuel" aria-hidden="{'false' if p.get('ecran_alt') else 'true'}">{telephone(p['ecran'], p.get('ecran_alt', ''))}</div>
    </header>
  </div>
  <div class="cadre cadre--etroit contenu__corps">
{sections}
{bloc_faq}
    {appel}

    <section class="contenu__bloc" aria-labelledby="titre-liens">
      <h2 id="titre-liens">À lire aussi</h2>
      <div class="liens-pages">
{liens}
      </div>
    </section>
  </div>
</main>

''' + PIED + '''
<script src="/site.js?v=7" defer></script>
</body>
</html>
''')


def p(*paragraphes):
    return '\n'.join(f'      <p>{x}</p>' for x in paragraphes)


def ul(*items):
    return '      <ul class="points">\n' + '\n'.join(f'        <li>{x}</li>' for x in items) + '\n      </ul>'


def fondateurs(*personnes):
    """Cartes des fondateurs. La photo vient de equipe/<fichier>.webp quand elle
    existe ; sinon, les initiales sur une pastille de couleur."""
    cartes = []
    for nom, role, texte, fichier, couleur in personnes:
        photo = f'equipe/{fichier}.webp'
        if os.path.exists(photo):
            visuel = f'<img class="membre__photo" src="/{photo}" width="320" height="320" alt="{nom}" loading="lazy">'
        else:
            initiales = ''.join(m[0] for m in nom.split())
            visuel = f'<span class="membre__photo membre__initiales" style="--c:{couleur}" aria-hidden="true">{initiales}</span>'
        cartes.append(f'        <article class="membre">{visuel}<div><h3>{nom}</h3><p class="membre__role">{role}</p><p>{texte}</p></div></article>')
    return '      <div class="equipe">\n' + '\n'.join(cartes) + '\n      </div>'


def ol(*items):
    return '      <ol class="etapes-liste">\n' + '\n'.join(f'        <li>{x}</li>' for x in items) + '\n      </ol>'


def tableau(entetes, lignes):
    th = ''.join(f'<th scope="col">{e}</th>' for e in entetes)
    tr = '\n'.join('          <tr>' + ''.join((f'<th scope="row">{c}</th>' if i == 0 else f'<td>{c}</td>') for i, c in enumerate(l)) + '</tr>' for l in lignes)
    return f'      <div class="tableau"><table>\n        <thead><tr>{th}</tr></thead>\n        <tbody>\n{tr}\n        </tbody>\n      </table></div>'


L_SOIREES = ('/soirees-etudiantes-clermont-ferrand.html', 'Soirées étudiantes à Clermont', 'Bars, boîtes, afterworks et soirées de BDE')
L_SPORT = ('/sport-etudiant-clermont-ferrand.html', 'Sport entre étudiants', 'Padel, foot à 5, basket : complète ta partie')
L_CULTURE = ('/sorties-culturelles-etudiant-clermont-ferrand.html', 'Sorties culturelles', 'Expos, concerts, cinéma à Clermont')
L_APPLI = ('/', "L'application Outsee", 'Tout ce que fait l\'appli, en images')
L_PRO = ('/etablissements.html', 'Espace établissements', 'Fonctionnalités, statistiques et tarifs')
L_BARS = ('/outsee-pour-les-bars.html', 'Outsee pour les bars', 'Remplir les soirs creux')
L_BOITES = ('/outsee-pour-les-boites-de-nuit.html', 'Outsee pour les boîtes de nuit', 'Inscrits, scan et présence réelle')
L_CLUBS = ('/outsee-pour-les-clubs-de-sport.html', 'Outsee pour les clubs de sport', 'Vos créneaux libres réservés')
L_BDE = ('/outsee-pour-les-bde.html', 'Outsee pour les BDE', 'Vos soirées devant toute l\'école')
L_GUIDE = ('/remplir-son-bar-en-semaine.html', 'Remplir son bar en semaine', 'Le guide pas à pas')
L_COMPARATIF = ('/comparatif-outils-soirees-etudiantes.html', 'Comparatif des outils', 'Outsee, Instagram, Shotgun, HelloAsso')
L_APROPOS = ('/a-propos.html', 'À propos d\'Outsee', 'Qui sommes-nous, pourquoi Clermont')

# Les blocs « Questions fréquentes » sont retirés du site.
AFFICHER_FAQ = False

PAGES = [
    # ─── À propos ───────────────────────────────────────────────
    dict(fichier='a-propos.html', public='etudiant', schema='AboutPage', ville=True, fil='À propos',
         titre="À propos d'Outsee, l'appli née à Clermont-Ferrand",
         description="Qui fait Outsee, pourquoi l'application est née à Clermont-Ferrand, comment elle fonctionne et comment elle se finance.",
         surtitre='À propos', h1='Outsee, née à Clermont-Ferrand <span class="doux">pour faire sortir les étudiants.</span>',
         h1_texte="Outsee, née à Clermont-Ferrand pour faire sortir les étudiants.",
         chapo="Outsee est une application mobile qui réunit sur une carte les soirées, le sport et les sorties culturelles des étudiants, et qui aide les établissements à remplir leurs événements. Elle a été fondée en 2026 à Clermont-Ferrand par Arthur Gramond et Étienne Florentino.",
         image='partage.jpg', ecran='e01_explorer.webp', ecran_alt="Écran d'accueil d'Outsee : les bons plans étudiants du moment",
         sections=[
             ('Pourquoi Outsee existe', p(
                 "Aujourd'hui, les sorties étudiantes se décident dans des groupes de discussion et des stories qui disparaissent au bout de 24 heures. Un étudiant ne voit qu'une petite partie de ce qui se passe dans sa ville, et souvent trop tard.",
                 "De l'autre côté, un bar, une boîte ou un BDE publie son événement sans savoir combien de personnes viendront vraiment. Les réseaux sociaux donnent des vues, pas des présences.",
                 "Outsee met les deux au même endroit : les étudiants voient tout ce qui se passe et qui y va, les établissements voient qui s'inscrit et qui passe réellement la porte.")),
             ('Ce que fait Outsee', ul(
                 "<strong>Pour les étudiants</strong>, gratuitement : une carte des soirées, du sport et de la culture, l'inscription aux événements, un pass à QR code présenté à l'entrée, les amis qui y vont.",
                 "<strong>Pour les établissements</strong>, sur abonnement : publier ses événements depuis son téléphone, suivre les inscrits en direct, scanner les pass à l'entrée et lire ses statistiques de fréquentation.") +
                 '\n' + p('Le détail est sur la page <a href="/">de l\'application</a> et sur <a href="/etablissements.html">l\'espace établissements</a>.')),
             ('Qui est derrière Outsee', fondateurs(
                 ('Arthur Gramond', 'Fondateur', "Technique, produit et design de l'application.", 'arthur-gramond', 'var(--bleu)'),
                 ('Étienne Florentino', 'Fondateur', "Commercial : prospection des établissements, des BDE et des organisateurs d'événements de Clermont.", 'etienne-florentino-v2', 'var(--culture)')) + '\n' +
                 p("Outsee est éditée par Arthur Gramond, entrepreneur individuel, 23 rue Riquet, 63000 Clermont-Ferrand (SIREN 133 236 638). Les informations complètes sont dans les <a href=\"/mentions-legales.html\">mentions légales</a>.")),
             ("Pourquoi commencer à Clermont-Ferrand", p(
                 "Une application de sorties n'a de valeur que si elle est remplie : beaucoup d'événements, et des amis inscrits dessus. Plutôt que d'ouvrir dix villes à moitié vides, Outsee démarre dans une seule, où l'équipe connaît les lieux, les écoles et les associations.",
                 "Clermont-Ferrand compte plus de 40 000 étudiants, répartis entre le centre-ville et des campus comme celui des Cézeaux, à Aubière. C'est une ville à taille humaine, où une bonne soirée se sait vite : le terrain idéal pour construire un réseau utile, école par école.",
                 "D'autres villes étudiantes suivront, une à la fois, quand Clermont fonctionnera.")),
             ('Comment Outsee se finance', p(
                 "L'application est gratuite pour les étudiants et ne contient aucun achat. Outsee vit des abonnements mensuels payés par les établissements, sans engagement de durée. Les tarifs sont publics, sur <a href=\"/etablissements.html#tarifs\">la page des tarifs</a>.",
                 "Un établissement n'accède aux données des étudiants inscrits à ses propres événements que pour les gérer (accueil, contrôle à l'entrée), comme le prévoient nos conditions.")),
             ('Où en est Outsee', p(
                 "L'application est terminée et sort en janvier 2027 sur l'App Store et Google Play, d'abord à Clermont-Ferrand. Les établissements et les BDE peuvent déjà <a href=\"/etablissements.html#contact\">nous rejoindre</a> pour être visibles dès le premier jour.")),
         ],
         faq=[],
         liens=[L_APPLI, L_PRO, L_SOIREES, L_COMPARATIF]),

    # ─── Soirées ────────────────────────────────────────────────
    dict(fichier='soirees-etudiantes-clermont-ferrand.html', public='etudiant', ville=True, fil='Soirées étudiantes à Clermont-Ferrand',
         titre='Soirées étudiantes à Clermont-Ferrand : où sortir · Outsee',
         description="Bars, afterworks, boîtes et soirées de BDE à Clermont-Ferrand : comment trouver une soirée étudiante, voir qui y va et entrer avec ton pass.",
         surtitre='Sortir à Clermont-Ferrand', h1='Soirées étudiantes à Clermont-Ferrand : <span class="doux">tous les bons plans pour sortir.</span>',
         h1_texte='Soirées étudiantes à Clermont-Ferrand : tous les bons plans pour sortir.',
         chapo="Afterworks, soirées à thème, boîtes, soirées de BDE : à Clermont, il se passe quelque chose presque tous les soirs. Le plus dur, c'est de le savoir à temps. Outsee réunira toutes ces soirées sur une carte, avec les amis qui y vont.",
         image='partage.jpg', ecran='e11_evenement.webp', ecran_alt="Fiche d'une soirée étudiante dans Outsee, avec les inscrits et les amis qui y vont",
         sections=[
             ('Où sortir quand on est étudiant à Clermont', p(
                 "La vie nocturne clermontoise se concentre dans le centre-ville, autour de la place de Jaude et du centre historique, où se trouvent la plupart des bars et des boîtes. Le campus des Cézeaux, à Aubière, et les écoles du centre organisent aussi leurs propres soirées, souvent portées par les BDE.",
                 "Beaucoup de soirées étudiantes ont lieu en semaine, et le jeudi reste un grand classique. Le week-end, l'offre est plus large mais aussi plus chère : c'est là qu'un bon plan étudiant fait la différence.")),
             ('Comment Outsee te fera gagner du temps', ul(
                 "<strong>Tout sur une carte</strong> : les soirées autour de toi, filtrées par type (bars, boîtes, afterworks, BDE).",
                 "<strong>Qui y va</strong> : tu verras combien d'étudiants sont inscrits et lesquels de tes amis seront là.",
                 "<strong>Ta place en un geste</strong> : tu t'inscriras, et ton pass apparaîtra avec un QR code, scanné à l'entrée.",
                 "<strong>Les offres flash</strong> : certains établissements publieront des prix réservés aux étudiants, pour un soir seulement.",
                 "<strong>Ton classement</strong> : chaque sortie te rapportera de l'expérience, et tu verras qui sort le plus parmi tes amis.")),
             ('Les soirées que tu trouveras sur Outsee', tableau(
                 ['Type de soirée', 'Pour qui', 'Ce qu\'Outsee affichera'],
                 [['Afterwork', 'Après les cours, entre amis', 'Horaires, offre du moment, inscrits'],
                  ['Soirée à thème', 'Quiz, karaoké, soirée jeux', 'Le programme et le nombre de places'],
                  ['Boîte de nuit', 'Les grandes soirées du week-end', 'Inscription, pass et conditions d\'entrée'],
                  ['Soirée de BDE', 'Toute l\'école, parfois plusieurs écoles', 'Lieu, inscrits de ta promo, pass']])),
             ('Sortir malin', ol(
                 "Inscris-toi tôt : les soirées les plus suivies se remplissent vite, et l'inscription te garde une place.",
                 "Regarde qui y va avant de décider : une soirée vaut surtout par les gens qui y sont.",
                 "Guette les offres flash en début de soirée : ce sont les meilleurs prix de la semaine.",
                 "Garde ton pass à portée de main : pas de billet papier, le QR code suffit à l'entrée.")),
         ],
         faq=[("Comment trouver une soirée étudiante ce soir à Clermont-Ferrand ?", "Dès sa sortie, ouvre la carte d'Outsee : elle affichera toutes les soirées publiées autour de toi, avec l'heure, le lieu et les inscrits. L'application sort en janvier 2027, d'abord à Clermont-Ferrand."),
              ("Quel est le meilleur soir pour sortir quand on est étudiant ?", "Beaucoup de soirées étudiantes ont lieu en semaine, le jeudi en particulier. Le mieux est de regarder ce qui est publié et où vont tes amis."),
              ("Les soirées sur Outsee sont-elles payantes ?", "Cela dépend de l'établissement : beaucoup de soirées sont gratuites, d'autres ont un prix d'entrée ou des offres réservées aux étudiants. L'application, elle, est gratuite pour les étudiants."),
              ("Comment être sûr d'entrer ?", "Inscris-toi à l'événement : ton pass à QR code est scanné à l'entrée. L'établissement peut demander une pièce d'identité, comme pour tout billet nominatif."),
              ("Faut-il être majeur ?", "Oui, l'inscription à Outsee est réservée aux personnes majeures.")],
         liens=[L_SPORT, L_CULTURE, L_APPLI, L_BARS]),

    # ─── Sport ──────────────────────────────────────────────────
    dict(fichier='sport-etudiant-clermont-ferrand.html', public='etudiant', ville=True, teinte='var(--sport)', fil='Sport entre étudiants à Clermont-Ferrand',
         titre='Sport entre étudiants à Clermont-Ferrand · Outsee',
         description="Trouver des joueurs pour un padel, un foot à 5 ou un basket à Clermont-Ferrand : rejoins une partie, réserve un créneau et partage le prix du terrain.",
         surtitre='Sport à Clermont-Ferrand', h1='Sport entre étudiants à Clermont-Ferrand : <span class="doux">il ne manque plus que toi.</span>',
         h1_texte='Sport entre étudiants à Clermont-Ferrand : il ne manque plus que toi.',
         chapo="Un padel à quatre, un foot à 5, un basket : il manque toujours un ou deux joueurs, et le terrain coûte cher à réserver seul. L'espace Sport d'Outsee montre les parties qui cherchent encore du monde et les créneaux libres des clubs, avec le prix partagé.",
         image='partage.jpg', ecran='e03_sport.webp', ecran_alt="Espace Sport d'Outsee : parties à compléter et terrains libres",
         sections=[
             ('Les sports proposés', ul(
                 "<strong>Padel</strong> : le sport qui monte, à jouer à quatre.",
                 "<strong>Tennis</strong> : en simple ou en double.",
                 "<strong>Foot à 5</strong> : dix joueurs, une heure, un terrain couvert.",
                 "<strong>Basket</strong> et <strong>badminton</strong> : pour jouer entre amis ou rencontrer d'autres étudiants.") + '\n' +
                 p("La liste s'enrichit avec les clubs partenaires de chaque ville.")),
             ('Comment ça marche', ol(
                 "Ouvre l'espace Sport, en rouge dans l'application.",
                 "Choisis une partie qui cherche des joueurs, ou un créneau libre dans un club.",
                 "Rejoins la partie : le prix du terrain est partagé entre tous les participants.",
                 "Présente ton pass à l'arrivée, et joue.")),
             ("Pourquoi c'est plus simple", p(
                 "Plus besoin de relancer un groupe de discussion pour trouver le quatrième joueur. Les parties ouvertes sont visibles par les étudiants de ta ville, et tu vois tout de suite combien de places il reste.",
                 "Pour les clubs, c'est l'inverse : leurs créneaux vides deviennent visibles au moment où les étudiants cherchent à jouer. Ils peuvent en savoir plus sur <a href=\"/outsee-pour-les-clubs-de-sport.html\">la page dédiée aux clubs</a>.")),
         ],
         faq=[("Comment trouver des joueurs pour un padel à Clermont-Ferrand ?", "Dans l'espace Sport d'Outsee, crée ou rejoins une partie de padel : les étudiants qui cherchent à jouer la voient et complètent l'équipe."),
              ("Combien coûte une partie ?", "Le prix est celui du club, partagé entre les joueurs inscrits. L'application elle-même est gratuite."),
              ("Je joue seul, je peux quand même venir ?", "Oui, c'est justement le principe : rejoindre une partie qui cherche encore un joueur."),
              ("Quels sports sont disponibles ?", "Padel, tennis, foot à 5, basket et badminton, selon les clubs partenaires.")],
         liens=[L_SOIREES, L_CULTURE, L_CLUBS, L_APPLI]),

    # ─── Culture ────────────────────────────────────────────────
    dict(fichier='sorties-culturelles-etudiant-clermont-ferrand.html', public='etudiant', ville=True, teinte='var(--culture)', fil='Sorties culturelles à Clermont-Ferrand',
         titre='Sorties culturelles étudiantes à Clermont-Ferrand · Outsee',
         description="Expositions, concerts, cinéma et spectacles à Clermont-Ferrand : les sorties culturelles pour étudiants, réunies dans l'espace Culture d'Outsee.",
         surtitre='Culture à Clermont-Ferrand', h1='Sorties culturelles à Clermont-Ferrand : <span class="doux">la culture, en version étudiante.</span>',
         h1_texte='Sorties culturelles à Clermont-Ferrand : la culture, en version étudiante.',
         chapo="Expositions, concerts, cinéma, théâtre : Clermont-Ferrand a une vie culturelle riche, mais elle est dispersée entre des dizaines d'agendas. L'espace Culture d'Outsee les regroupe pour les étudiants, avec les amis qui y vont.",
         image='partage.jpg', ecran='e04_culture.webp', ecran_alt="Espace Culture d'Outsee : expositions et concerts en ville",
         sections=[
             ('Une ville de culture', p(
                 "Clermont-Ferrand accueille chaque année, en début d'année, le Festival international du court métrage, l'un des plus grands rendez-vous du court métrage au monde. La ville compte aussi une scène nationale, La Comédie de Clermont-Ferrand, une salle de concerts reconnue, La Coopérative de Mai, et des musées comme le MARQ, le musée d'art Roger-Quilliot.",
                 "Ces lieux sont cités pour situer la vie culturelle clermontoise : leur présence sur Outsee dépend de leur choix de rejoindre l'application.")),
             ("Ce que l'espace Culture t'apporte", ul(
                 "<strong>Un seul agenda</strong> : expos, concerts, cinéma et spectacles publiés par les lieux partenaires.",
                 "<strong>Les amis qui y vont</strong> : une expo se visite mieux à plusieurs.",
                 "<strong>Les bons plans étudiants</strong> : quand un lieu propose un tarif ou une offre réservée aux étudiants, elle s'affiche sur l'événement.",
                 "<strong>Ton pass</strong> : inscris-toi et présente ton QR code à l'entrée.")),
             ('Des idées de sorties culturelles', ol(
                 "Une avant-première ou une séance spéciale au cinéma, entre amis.",
                 "Un concert dans une petite salle, pour découvrir un groupe avant tout le monde.",
                 "Un vernissage d'exposition, souvent gratuit et ouvert à tous.",
                 "Une pièce de théâtre ou un spectacle, à tarif étudiant quand le lieu le propose.")),
         ],
         faq=[("Où trouver les sorties culturelles pour étudiants à Clermont-Ferrand ?", "Dans l'espace Culture d'Outsee, en violet dans l'application : il regroupe les expositions, concerts, séances de cinéma et spectacles publiés par les lieux partenaires."),
              ("Y a-t-il des tarifs étudiants ?", "Beaucoup de lieux culturels proposent des tarifs réduits pour les étudiants. Quand un lieu publie une offre étudiante sur Outsee, elle s'affiche directement sur l'événement."),
              ("Les lieux cités sont-ils partenaires d'Outsee ?", "Pas nécessairement : ils sont cités pour présenter la vie culturelle de Clermont-Ferrand. Seuls les lieux qui rejoignent Outsee publient leurs événements dans l'application."),
              ("L'application est-elle gratuite ?", "Oui, Outsee est gratuite pour les étudiants.")],
         liens=[L_SOIREES, L_SPORT, L_APPLI, L_APROPOS]),

    # ─── Bars ───────────────────────────────────────────────────
    dict(fichier='outsee-pour-les-bars.html', public='pro', ville=True, fil='Bars et afterworks',
         titre="Outsee pour les bars : remplir vos soirs creux d'étudiants",
         description="Bars et afterworks de Clermont-Ferrand : publiez vos soirées sur Outsee, attirez les étudiants les soirs creux et voyez combien sont vraiment venus.",
         surtitre='Pour les bars et afterworks', h1='Remplissez votre bar en semaine <span class="doux">avec les étudiants de Clermont.</span>',
         h1_texte='Remplissez votre bar en semaine avec les étudiants de Clermont.',
         chapo="Le vendredi se remplit tout seul. Le mardi, beaucoup moins. Outsee met vos afterworks, quiz et soirées à thème devant les étudiants de Clermont-Ferrand au moment où ils choisissent où sortir, et vous montre combien sont réellement venus.",
         image='partage-etablissements.jpg', ecran='b05_evenement_nouveau.webp', ecran_alt="Création d'un événement dans l'espace établissement d'Outsee",
         sections=[
             ('Le problème des soirs creux', p(
                 "Un soir de semaine à moitié vide coûte autant en personnel et en ouverture qu'un soir plein. Les stories Instagram touchent surtout vos habitués, disparaissent en 24 heures et ne disent pas combien de personnes viendront.",
                 "Les étudiants, eux, sortent en semaine. Ils ne savent simplement pas ce que vous proposez ce soir-là.")),
             ('Ce que fait Outsee pour un bar', ul(
                 "<strong>Publier un événement en deux minutes</strong>, depuis votre téléphone : afterwork, quiz, karaoké, match diffusé.",
                 "<strong>Être sur la carte</strong> des étudiants autour de vous, au moment où ils décident.",
                 "<strong>Suivre les inscrits en direct</strong> et prévoir votre personnel en conséquence.",
                 "<strong>Scanner les pass à l'entrée</strong> avec votre téléphone, sans matériel.",
                 "<strong>Lire vos statistiques</strong> : inscrits, présents, taux de présence, soirée après soirée.")),
             ('La formule adaptée', tableau(
                 ['Formule', 'Prix', 'Ce qui est inclus'],
                 [['Essentiel', '49,99 € HT / mois', '6 événements par mois, scan des pass, liste des inscrits, statistiques'],
                  ['Premium', '69,99 € HT / mois', '15 événements, 1 offre flash et 1 mise en avant offertes par mois, plusieurs lieux']]) + '\n' +
                 p("Abonnement mensuel, sans engagement de durée. Chaque événement au-delà du quota coûte 9 € HT. Détail sur <a href=\"/etablissements.html#tarifs\">la page des tarifs</a>.")),
             ('Par où commencer', ol(
                 "Choisissez votre soir le plus calme et faites-en un rendez-vous régulier.",
                 "Publiez-le sur Outsee quelques jours avant, avec une offre lisible.",
                 "Le soir venu, scannez les pass : vous savez exactement qui est venu.",
                 "Comparez d'une semaine sur l'autre et ajustez.") + '\n' +
                 p("La méthode complète est dans notre guide : <a href=\"/remplir-son-bar-en-semaine.html\">remplir son bar en semaine</a>.")),
         ],
         faq=[("Combien coûte Outsee pour un bar ?", "La formule Essentiel coûte 49,99 € HT par mois et comprend 6 événements. La formule Premium, à 69,99 € HT, en comprend 15 avec une offre flash et une mise en avant par mois. Sans engagement de durée."),
              ("Faut-il acheter du matériel ?", "Non. Vous publiez et scannez les pass depuis l'application Outsee, sur votre téléphone."),
              ("Les étudiants paient-ils pour venir ?", "C'est vous qui décidez du prix de vos soirées. L'application est gratuite pour les étudiants."),
              ("Puis-je continuer à publier sur Instagram ?", "Bien sûr. Outsee ne remplace pas vos réseaux : il ajoute l'inscription, le scan à l'entrée et le nombre réel de présents.")],
         liens=[L_GUIDE, L_BOITES, L_COMPARATIF, L_PRO]),

    # ─── Boîtes ─────────────────────────────────────────────────
    dict(fichier='outsee-pour-les-boites-de-nuit.html', public='pro', ville=True, fil='Boîtes de nuit',
         titre='Outsee pour les boîtes de nuit : inscrits, scan et présence',
         description="Boîtes de nuit de Clermont-Ferrand : publiez vos soirées étudiantes sur Outsee, suivez les inscrits en direct, scannez les pass et mesurez la présence réelle.",
         surtitre='Pour les boîtes de nuit', h1='Vos soirées étudiantes, <span class="doux">pleines et mesurées.</span>',
         h1_texte='Vos soirées étudiantes, pleines et mesurées.',
         chapo="Une boîte de nuit vit de ses grandes soirées. Outsee les met devant les étudiants de Clermont-Ferrand, vous montre en direct combien se sont inscrits, et vous dit le soir même combien sont vraiment entrés.",
         image='partage-etablissements.jpg', ecran='b07_evenement_suivi.webp', ecran_alt="Suivi d'une soirée en direct : inscrits, entrées et taux de présence",
         sections=[
             ('Savoir avant d\'ouvrir', p(
                 "Combien de personnes attendre, combien de personnel prévoir, faut-il relancer la communication ? Avec Outsee, les inscriptions arrivent en direct dans votre espace, et vous voyez la soirée se remplir avant d'ouvrir les portes.")),
             ("Ce que fait Outsee pour une boîte", ul(
                 "<strong>Vos soirées sur la carte</strong> des étudiants, avec le nombre d'inscrits et leurs amis qui y vont.",
                 "<strong>Le suivi en direct</strong> : inscrits, entrées scannées et taux de présence.",
                 "<strong>Le scan des pass</strong> à l'entrée, depuis un téléphone : chaque pass est nominatif et valable une seule fois.",
                 "<strong>Les offres flash</strong> pour relancer une soirée, et <strong>les mises en avant</strong> pour apparaître en tête.",
                 "<strong>Plusieurs lieux</strong> sous un même compte avec la formule Premium.")),
             ('La formule Premium', tableau(
                 ['Formule', 'Prix', 'Ce qui est inclus'],
                 [['Premium', '69,99 € HT / mois', '15 événements par mois, 1 offre flash, 1 mise en avant offerte, scan, statistiques, plusieurs lieux']]) + '\n' +
                 p("Sans engagement de durée. Événement supplémentaire : 9 € HT. Voir <a href=\"/etablissements.html#tarifs\">toutes les formules</a>.")),
         ],
         faq=[("Comment fonctionne le scan à l'entrée ?", "Chaque étudiant inscrit a un pass nominatif à QR code. Vous le scannez avec l'application Outsee sur votre téléphone : le pass n'est valable qu'une fois."),
              ("Peut-on gérer plusieurs établissements ?", "Oui, la formule Premium est prévue pour les groupes et les établissements qui ont plusieurs lieux."),
              ("Qu'est-ce qu'une offre flash ?", "Une offre limitée dans le temps, réservée aux étudiants, qui apparaît en avant dans l'application. La formule Premium en comprend une par mois."),
              ("Outsee vend-il des billets ?", "Outsee gère l'inscription et le contrôle à l'entrée. Le prix d'entrée de vos soirées reste fixé et encaissé par vous.")],
         liens=[L_BARS, L_BDE, L_COMPARATIF, L_PRO]),

    # ─── Clubs de sport ─────────────────────────────────────────
    dict(fichier='outsee-pour-les-clubs-de-sport.html', public='pro', ville=True, teinte='var(--sport)', fil='Clubs de sport',
         titre='Outsee pour les clubs de sport : créneaux libres réservés',
         description="Clubs de padel, tennis et foot à 5 de Clermont-Ferrand : publiez vos créneaux libres sur Outsee, les étudiants réservent et partagent le prix.",
         surtitre='Pour les clubs de sport', h1='Vos créneaux libres, <span class="doux">réservés par les étudiants.</span>',
         h1_texte='Vos créneaux libres, réservés par les étudiants.',
         chapo="Une piste vide à 15 heures ne rapporte rien. Avec Outsee, vos créneaux libres apparaissent dans l'espace Sport de l'application : les étudiants de Clermont-Ferrand réservent une piste ou complètent une partie, et le prix se partage entre eux.",
         image='partage-etablissements.jpg', ecran='c02_terrains.webp', ecran_alt="Gestion des terrains et des créneaux d'un club dans Outsee",
         sections=[
             ("Pourquoi les étudiants sont votre meilleur public en heures creuses", p(
                 "Les étudiants ont des emplois du temps souples : ils peuvent jouer en journée, quand vos terrains sont libres. Leur frein, c'est de trouver assez de joueurs et de payer le terrain seuls. Outsee règle les deux.")),
             ("Ce que fait Outsee pour un club", ul(
                 "<strong>Vos pistes et créneaux des 7 prochains jours</strong>, publiés en quelques gestes.",
                 "<strong>Les parties ouvertes</strong> : un étudiant réserve, d'autres complètent l'équipe.",
                 "<strong>Le prix partagé</strong> entre les joueurs, pour rendre le créneau accessible.",
                 "<strong>Vos tournois et événements</strong> mis en avant auprès des étudiants.",
                 "<strong>Le scan des pass</strong> à l'arrivée et vos statistiques de fréquentation.")),
             ('La formule Club', tableau(
                 ['Formule', 'Prix', 'Ce qui est inclus'],
                 [['Club', '49,99 € HT / mois', '12 événements par mois, créneaux de terrain illimités, scan, statistiques']]) + '\n' +
                 p("Sans engagement de durée. Voir <a href=\"/etablissements.html#tarifs\">toutes les formules</a>.")),
         ],
         faq=[("Quels sports peut-on proposer ?", "Padel, tennis, foot à 5, basket, badminton : tout sport qui se joue sur un terrain ou une piste réservable."),
              ("Combien de créneaux puis-je publier ?", "Avec la formule Club, les créneaux de terrain sont illimités, en plus de 12 événements par mois."),
              ("Comment le prix est-il partagé ?", "Le prix du créneau, fixé par vous, est réparti entre les joueurs inscrits à la partie."),
              ("Combien coûte la formule Club ?", "49,99 € HT par mois, sans engagement de durée.")],
         liens=[L_SPORT, L_BARS, L_BDE, L_PRO]),

    # ─── BDE ────────────────────────────────────────────────────
    dict(fichier='outsee-pour-les-bde.html', public='pro', ville=True, fil='BDE et associations',
         titre='Outsee pour les BDE : vos soirées devant toute l\'école',
         description="BDE et associations de Clermont-Ferrand : publiez vos soirées sur Outsee, gérez les inscriptions, scannez les pass et prouvez votre affluence.",
         surtitre='Pour les BDE et associations', h1='Vos soirées de BDE, <span class="doux">devant toute l\'école.</span>',
         h1_texte="Vos soirées de BDE, devant toute l'école.",
         chapo="Un BDE organise des soirées, des week-ends, des tournois, et doit prouver à ses partenaires que ça marche. Outsee publie vos événements auprès des étudiants de Clermont-Ferrand, gère les inscriptions et le contrôle à l'entrée, et vous donne les chiffres de présence.",
         image='partage-etablissements.jpg', ecran='b02_evenements.webp', ecran_alt="Liste des événements d'un organisateur dans Outsee",
         sections=[
             ('Ce qui change pour votre BDE', ul(
                 "<strong>Plus de visibilité</strong> : vos soirées apparaissent sur la carte de tous les étudiants de la ville, pas seulement dans le groupe de l'école.",
                 "<strong>Des inscriptions propres</strong> : une liste à jour en direct, sans tableur.",
                 "<strong>Un contrôle à l'entrée simple</strong> : pass nominatif à QR code, scanné avec un téléphone.",
                 "<strong>Des chiffres à montrer</strong> : inscrits, présents, taux de présence. Utile pour vos sponsors et pour l'école.")),
             ('La formule BDE', tableau(
                 ['Formule', 'Prix', 'Ce qui est inclus'],
                 [['BDE', '25,99 € HT / mois', '4 événements par mois, scan des pass, liste des inscrits, statistiques']]) + '\n' +
                 p("Sans engagement de durée : vous pouvez l'activer pour les mois de soirées et l'arrêter pendant les examens. Voir <a href=\"/etablissements.html#tarifs\">toutes les formules</a>.")),
             ('Travailler avec les bars et les boîtes', p(
                 "Beaucoup de soirées de BDE se passent chez un établissement partenaire. Sur Outsee, l'événement est visible par tous, et l'établissement voit lui aussi la soirée se remplir : c'est un argument de plus pour négocier vos conditions.")),
         ],
         faq=[("Combien coûte Outsee pour un BDE ?", "La formule BDE coûte 25,99 € HT par mois et comprend 4 événements, le scan des pass et les statistiques. Sans engagement de durée."),
              ("Les étudiants d'autres écoles verront-ils nos soirées ?", "Oui, vos événements apparaissent sur la carte de tous les étudiants de la ville, avec les amis de chacun qui y vont."),
              ("Peut-on limiter le nombre de places ?", "Oui, vous indiquez le nombre de places : les inscriptions s'arrêtent quand la soirée est complète."),
              ("Les associations qui ne sont pas des BDE peuvent-elles s'inscrire ?", "Oui, la formule est ouverte aux associations étudiantes.")],
         liens=[L_BARS, L_BOITES, L_GUIDE, L_PRO]),

    # ─── Comparatif ─────────────────────────────────────────────
    dict(fichier='comparatif-outils-soirees-etudiantes.html', public='pro', schema='Article', fil='Comparatif des outils',
         titre='Instagram, Shotgun, HelloAsso ou Outsee : quel outil ?',
         description="Comparatif honnête des outils pour une soirée étudiante : Instagram, Shotgun, HelloAsso et Outsee. Ce que fait chacun et comment ils se complètent.",
         surtitre='Comparatif', h1='Instagram, Shotgun, HelloAsso ou Outsee : <span class="doux">quel outil pour vos soirées étudiantes ?</span>',
         h1_texte='Instagram, Shotgun, HelloAsso ou Outsee : quel outil pour vos soirées étudiantes ?',
         chapo="Chaque outil répond à un besoin différent : faire connaître, vendre des billets, encaisser pour une association, ou remplir et mesurer une soirée. Ce comparatif explique ce que fait chacun, sans prétendre qu'un seul remplace tous les autres.",
         image='partage-etablissements.jpg', ecran='b07_evenement_suivi.webp', ecran_alt="Suivi d'une soirée dans Outsee : inscrits, entrées et présence",
         sections=[
             ('En résumé', tableau(
                 ['Outil', 'Rôle principal', 'Modèle', 'Bien adapté à'],
                 [['Instagram', 'Faire connaître, entretenir sa communauté', 'Gratuit, publicité payante en option', 'Toucher ses abonnés, montrer l\'ambiance'],
                  ['Shotgun', 'Billetterie en ligne', 'Frais prélevés sur les billets vendus', 'Soirées et festivals à entrée payante'],
                  ['HelloAsso', 'Paiements et billetterie des associations', 'Gratuit pour l\'association, contributions volontaires', 'BDE et associations qui encaissent'],
                  ['Outsee', 'Découverte, inscription, scan et mesure de la présence', 'Abonnement mensuel de l\'établissement', 'Remplir des soirées étudiantes, y compris gratuites']])),
             ('Instagram : la vitrine', p(
                 "Instagram est indispensable pour montrer l'ambiance et garder le lien avec vos habitués. Ses limites pour un événement : les stories disparaissent en 24 heures, la portée dépend de l'algorithme, et rien ne dit combien de personnes viendront ni combien sont venues.")),
             ('Shotgun : la billetterie', p(
                 "Shotgun est une billetterie très connue des 18-25 ans, pensée pour les soirées et festivals à entrée payante. Son modèle repose sur la vente de billets : il est moins adapté à un afterwork gratuit un soir de semaine.")),
             ('HelloAsso : les associations', p(
                 "HelloAsso permet aux associations d'encaisser adhésions et billets gratuitement, en se finançant par des contributions volontaires. C'est un outil de paiement : il ne fait pas découvrir l'événement à des étudiants qui ne le connaissent pas déjà.")),
             ('Outsee : remplir et mesurer', p(
                 "Outsee montre vos événements aux étudiants de la ville sur une carte, avec leurs amis inscrits, gère l'inscription et le scan du pass à l'entrée, et vous donne le nombre de présents. Il fonctionne aussi pour les soirées gratuites, que la billetterie ne sait pas valoriser.",
                 "En pratique, ces outils se complètent : Instagram pour l'image, une billetterie si l'entrée est payante, Outsee pour être découvert par les étudiants et mesurer la présence réelle.")),
         ],
         faq=[("Outsee remplace-t-il Instagram ?", "Non. Instagram reste votre vitrine. Outsee ajoute ce qu'Instagram ne fait pas : l'inscription, le contrôle à l'entrée et le nombre réel de présents."),
              ("Quelle différence entre Outsee et Shotgun ?", "Shotgun est une billetterie, rémunérée sur les billets vendus. Outsee est un abonnement qui sert à faire découvrir vos événements aux étudiants et à mesurer la présence, y compris pour des soirées gratuites."),
              ("Un BDE peut-il utiliser HelloAsso et Outsee ensemble ?", "Oui : HelloAsso pour encaisser, Outsee pour faire connaître la soirée à toute la ville et contrôler les entrées."),
              ("Ces informations sont-elles à jour ?", "Elles décrivent les outils d'après leurs informations publiques au 7 décembre 2026. Les offres de chaque service peuvent évoluer.")],
         liens=[L_BARS, L_BDE, L_GUIDE, L_PRO]),

    # ─── Guide ──────────────────────────────────────────────────
    dict(fichier='remplir-son-bar-en-semaine.html', public='pro', schema='Article', fil='Remplir son bar en semaine',
         titre='Remplir son bar en semaine avec des étudiants : le guide',
         description="Méthode pas à pas pour remplir un bar en semaine avec des étudiants : choisir le bon soir, construire l'offre, travailler avec les BDE, mesurer.",
         surtitre='Guide', h1='Comment remplir son bar en semaine <span class="doux">avec des étudiants.</span>',
         h1_texte='Comment remplir son bar en semaine avec des étudiants.',
         chapo="Les étudiants sortent en semaine, mais ils vont là où il se passe quelque chose et où leurs amis vont. Voici une méthode en sept étapes pour transformer un soir creux en rendez-vous, avec ou sans Outsee.",
         image='partage-etablissements.jpg', ecran='b01_tableau.webp', ecran_alt="Tableau de bord d'un établissement dans Outsee",
         sections=[
             ('1. Choisir un soir et s\'y tenir', p(
                 "Prenez votre soir le plus calme et faites-en un rendez-vous fixe, chaque semaine. Un étudiant retient « le quiz du mardi » ; il ne retient pas une soirée isolée. Vérifiez qu'il ne tombe pas le même soir que les grandes soirées de BDE de votre quartier.")),
             ('2. Donner une raison de venir', p(
                 "Une simple réduction ne suffit pas. Un concept se raconte : quiz, karaoké, blind test, soirée jeux, match diffusé, scène ouverte. Il se partage, et il donne une raison de venir à plusieurs.")),
             ('3. Une offre lisible en une ligne', p(
                 "« Pinte à prix étudiant jusqu'à 22 h », « planche offerte dès quatre inscrits » : si l'offre demande une explication, elle ne sera pas lue. Réservez-la aux étudiants pour qu'elle reste rentable.")),
             ('4. Publier tôt, puis relancer', p(
                 "Les étudiants s'organisent quelques jours à l'avance, puis décident le soir même. Publiez l'événement en début de semaine, puis relancez le jour J, en fin d'après-midi.")),
             ('5. Travailler avec les BDE', p(
                 "Un BDE amène une promotion entière d'un coup. Proposez-lui une soirée chez vous, avec une offre dédiée : il gagne une soirée facile à organiser, vous gagnez un public qui reviendra. Voir <a href=\"/outsee-pour-les-bde.html\">comment les BDE utilisent Outsee</a>.")),
             ('6. Faciliter l\'arrivée', p(
                 "Une file d'attente ou une liste papier introuvable refroidit un groupe. Un pass scanné à l'entrée rend l'arrivée rapide et vous dit, en temps réel, qui est là.")),
             ('7. Mesurer, puis ajuster', p(
                 "Notez chaque semaine le nombre d'inscrits, le nombre de présents et votre chiffre de la soirée. Au bout d'un mois, vous savez quel concept et quelle offre marchent. Sans mesure, on change tout trop vite, ou on ne change rien.") + '\n' +
                 p("Outsee calcule ces chiffres pour vous : inscrits, entrées scannées et taux de présence, soirée après soirée. <a href=\"/outsee-pour-les-bars.html\">Voir Outsee pour les bars</a>.")),
         ],
         faq=[("Quel soir choisir pour une soirée étudiante dans un bar ?", "Votre soir le plus calme, tant qu'il ne tombe pas en même temps que les grandes soirées de BDE du quartier. Le jeudi est un soir étudiant très suivi, mais aussi très concurrencé."),
              ("Faut-il faire une réduction ?", "Une offre aide, mais un concept régulier (quiz, karaoké, blind test) fidélise mieux qu'une réduction seule. Réservez l'offre aux étudiants pour la garder rentable."),
              ("Combien de temps avant faut-il publier l'événement ?", "En début de semaine pour que les groupes s'organisent, avec une relance le jour même en fin d'après-midi."),
              ("Comment savoir si ça marche ?", "En comparant chaque semaine les inscrits, les présents et le chiffre de la soirée. Un mois de mesures suffit pour décider quoi garder.")],
         liens=[L_BARS, L_BDE, L_COMPARATIF, L_PRO]),
]

for d in PAGES:
    open(d['fichier'], 'w', encoding='utf-8', newline='\n').write(page(d))
    print('ok', d['fichier'])

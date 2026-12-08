"""Relie les pages existantes aux pages de contenu : pied de page commun,
bandeau « Sortir à Clermont » sur l'accueil, liens par type d'établissement.
Régénère ensuite la variante sans tarifs. Relançable sans doublon."""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('PYTHONIOENCODING', 'utf-8')
import pages_contenu as pc  # noqa: E402  (régénère aussi les pages de contenu)

os.chdir(pc.SITE_DIR)


def lire(f):
    return open(f, encoding='utf-8').read()


def ecrire(f, t):
    open(f, 'w', encoding='utf-8', newline='\n').write(t)


# Pied de page commun partout.
for f in ['index.html', 'etablissements.html', 'mentions-legales.html', 'confidentialite.html', '404.html']:
    t = lire(f)
    t, n = re.subn(r'<footer class="cadre pied[^"]*">.*?</footer>\n', lambda _: pc.PIED, t, count=1, flags=re.S)
    assert n == 1, f
    ecrire(f, t)

# Accueil : bandeau vers les pages locales, juste avant l'inscription au lancement.
e = lire('index.html')
if 'id="clermont"' not in e:
    bandeau = '''  <!-- ─── Sortir à Clermont ─────────────────────────────────── -->
  <section class="section" id="clermont" aria-labelledby="titre-clermont" style="padding-top:40px;padding-bottom:0">
    <div class="cadre">
      <div class="entete-centre apparait">
        <span class="surtitre">Clermont-Ferrand</span>
        <h2 class="h2" id="titre-clermont">Sortir à Clermont, <span class="doux">version étudiante.</span></h2>
      </div>
      <div class="sortir apparait">
        <a class="lien-page" style="--c:var(--bleu)" href="/soirees-etudiantes-clermont-ferrand.html"><strong>Soirées étudiantes</strong> <span>Bars, boîtes, afterworks et soirées de BDE</span><svg class="icone"><use href="#i-fleche"/></svg></a>
        <a class="lien-page" style="--c:var(--sport)" href="/sport-etudiant-clermont-ferrand.html"><strong>Sport entre étudiants</strong> <span>Padel, foot à 5, basket : complète ta partie</span><svg class="icone"><use href="#i-fleche"/></svg></a>
        <a class="lien-page" style="--c:var(--culture)" href="/sorties-culturelles-etudiant-clermont-ferrand.html"><strong>Sorties culturelles</strong> <span>Expos, concerts, cinéma</span><svg class="icone"><use href="#i-fleche"/></svg></a>
      </div>
    </div>
  </section>

  <!-- ─── Lancement ───────────────────────────────────────────── -->'''
    e = e.replace('  <!-- ─── Lancement ───────────────────────────────────────────── -->', bandeau, 1)
    e = e.replace("Outsee sort en janvier 2027 sur l'App Store et Google Play, d'abord à Clermont-Ferrand. Laisse ton e-mail sur cette page pour être prévenu le jour de la sortie.</p>",
                  "Outsee sort en janvier 2027 sur l'App Store et Google Play, d'abord à Clermont-Ferrand. Laisse ton e-mail sur cette page pour être prévenu le jour de la sortie. <a href=\"/a-propos.html\">Qui est derrière Outsee ?</a></p>", 1)
    ecrire('index.html', e)

# Espace établissements : chaque type de lieu mène à sa page.
p = lire('etablissements.html')
for titre, url in [('Bars et afterworks', '/outsee-pour-les-bars.html'), ('Boîtes de nuit', '/outsee-pour-les-boites-de-nuit.html'),
                   ('Clubs de sport', '/outsee-pour-les-clubs-de-sport.html'), ('BDE et associations', '/outsee-pour-les-bde.html')]:
    p = p.replace(f'<h3>{titre}</h3>', f'<h3><a href="{url}">{titre}</a></h3>', 1)
if 'remplir-son-bar-en-semaine' not in p.split('<footer')[0]:
    p = p.replace('<p class="intro">Une seule application, pensée pour chaque type d\'établissement, avec une formule adaptée.</p>',
                  '<p class="intro">Une seule application, pensée pour chaque type d\'établissement, avec une formule adaptée. Lisez aussi notre guide pour <a href="/remplir-son-bar-en-semaine.html">remplir son bar en semaine</a> et notre <a href="/comparatif-outils-soirees-etudiantes.html">comparatif des outils</a>.</p>', 1)
# Les descriptions des offres reprennent celles de la grille de tarifs.
for ancien, nouveau in [('Bars, restaurants et lieux culturels', 'Bars, restaurants, afterworks'),
                        ('Boîtes de nuit et lieux à forte affluence', 'Discothèques, groupes, plusieurs lieux'),
                        ('Clubs de sport, avec réservation des terrains', 'Clubs et complexes sportifs'),
                        ('BDE et associations étudiantes', 'BDE et associations étudiantes')]:
    p = p.replace(f'"description": "{ancien}"', f'"description": "{nouveau}"')
ecrire('etablissements.html', p)

s = re.sub(r'<!--tarifs-->.*?<!--/tarifs-->\n?', '', p, flags=re.S)
s = s.replace('<input type="hidden" name="retour" value="etablissements.html">', '<input type="hidden" name="retour" value="etablissements-sans-tarifs.html">')
if 'name="robots"' not in s:
    s = s.replace('<link rel="canonical" href="https://outsee.fr/etablissements.html">', '<link rel="canonical" href="https://outsee.fr/etablissements.html">\n<meta name="robots" content="noindex">', 1)
ecrire('etablissements-sans-tarifs.html', s)

# Plan du site.
pages = [('/', '1.0'), ('/etablissements.html', '0.9')] + [('/' + d['fichier'], '0.7') for d in pc.PAGES] + \
        [('/mentions-legales.html', '0.2'), ('/confidentialite.html', '0.2')]
urls = '\n'.join(f'  <url>\n    <loc>{pc.SITE}{u}</loc>\n    <lastmod>{pc.MAJ}</lastmod>\n    <priority>{pr}</priority>\n  </url>' for u, pr in pages)
ecrire('sitemap.xml', f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}\n</urlset>\n')
print('maillage ok,', len(pages), 'URL dans le sitemap')

"""Génère la carte de visite Outsee (85 x 55 mm, fond perdu 3 mm) en HTML puis en PDF.

Usage : python generer_carte.py
Nécessite : segno (pip install segno) et Google Chrome.
"""
import pathlib
import subprocess

import segno

ICI = pathlib.Path(__file__).resolve().parent
RACINE = ICI.parent.parent
POLICES = (RACINE / "assets" / "fonts").as_uri()
IONICONS = (RACINE / "mobile" / "node_modules" / "@expo" / "vector-icons" / "build" / "vendor"
            / "react-native-vector-icons" / "Fonts" / "Ionicons.ttf").as_uri()
LOGOS = (RACINE / "docs" / "logos" / "svg").as_uri()
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

CONTACT = {
    "prenom": "Etienne",
    "nom": "Florentino",
    "telephone": "06 85 75 42 67",
    "email": "etienne.florentino@outsee.fr",
    "site": "outsee.fr",
    "instagram": "@outsee.fr",
    "reseaux": "@outsee",
    "qr": "https://outsee.fr/application.php",
}

qr = segno.make(CONTACT["qr"], error="q")
QR_SVG = qr.svg_inline(scale=1, border=0, dark="#111116", light=None,
                       omitsize=True, svgclass="qr")

CSS = f"""
@font-face {{ font-family: Onest; font-weight: 400; src: url('{POLICES}/Onest_400Regular.ttf'); }}
@font-face {{ font-family: Onest; font-weight: 500; src: url('{POLICES}/Onest_500Medium.ttf'); }}
@font-face {{ font-family: Onest; font-weight: 600; src: url('{POLICES}/Onest_600SemiBold.ttf'); }}
@font-face {{ font-family: Onest; font-weight: 700; src: url('{POLICES}/Onest_700Bold.ttf'); }}
@font-face {{ font-family: Ionicons; src: url('{IONICONS}'); }}
@page {{ size: 91mm 61mm; margin: 0; }}
* {{ box-sizing: border-box; margin: 0; padding: 0; }}
html, body {{ font-family: Onest, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
.page {{ width: 91mm; height: 61mm; position: relative; overflow: hidden; page-break-after: always; }}
.trim {{ position: absolute; left: 3mm; top: 3mm; width: 85mm; height: 55mm; }}
.i {{ font-family: Ionicons; font-style: normal; line-height: 1; }}

/* Recto */
.recto {{ background: #1D55F0; }}
.recto .anneaux {{ position: absolute; left: 50%; top: 23.5mm; width: 34mm; transform: translate(-50%, -50%); }}
.recto .site {{ position: absolute; left: 0; right: 0; bottom: 6.5mm; text-align: center;
  color: #F2F2F5; font-weight: 500; font-size: 6.5pt; letter-spacing: .14em; }}

/* Verso */
.verso {{ background: #111116; color: #F2F2F5; }}
.verso .logo {{ position: absolute; left: 6mm; top: 6mm; height: 5.6mm; }}
.verso .nom {{ position: absolute; left: 6mm; top: 16.5mm; font-weight: 700; font-size: 15pt;
  line-height: 1.04; letter-spacing: -.01em; }}
.verso .filet {{ position: absolute; left: 6mm; top: 30mm; width: 7mm; height: .7mm;
  background: #1D55F0; border-radius: .35mm; }}
.verso .contacts {{ position: absolute; left: 6mm; bottom: 5.5mm; display: grid; row-gap: 1.7mm; }}
.verso .ligne {{ display: flex; align-items: center; gap: 2mm; font-size: 6.6pt; font-weight: 500;
  white-space: nowrap; }}
.verso .ligne .pastille {{ width: 4.2mm; height: 4.2mm; border-radius: 50%; background: #1D55F0;
  display: flex; align-items: center; justify-content: center; flex: none; }}
.verso .ligne .pastille .i {{ font-size: 6.4pt; color: #FFFFFF; }}
.verso .ligne.tel {{ font-weight: 600; font-size: 7.6pt; letter-spacing: .02em; }}

.verso .carte-qr {{ position: absolute; right: 6mm; top: 6mm; width: 23mm; height: 23mm;
  background: #FFFFFF; border-radius: 2.4mm; padding: 2.2mm; }}
.verso .carte-qr svg {{ width: 100%; height: 100%; display: block; shape-rendering: crispEdges; }}
.verso .legende {{ position: absolute; right: 6mm; top: 30.6mm; width: 23mm; text-align: center;
  font-size: 5.6pt; font-weight: 500; color: #A7A7B3; }}
.verso .legende b {{ color: #F2F2F5; font-weight: 600; }}
.verso .reseaux {{ position: absolute; right: 6mm; bottom: 5.5mm; width: 23mm; text-align: center; }}
.verso .reseaux .icones {{ display: flex; justify-content: center; gap: 2.4mm; font-size: 8pt;
  color: #F2F2F5; margin-bottom: 1.3mm; }}
.verso .reseaux .pseudo {{ font-size: 6.2pt; font-weight: 600; color: #8FA9FF; }}
"""

c = CONTACT
HTML = f"""<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Carte de visite Outsee</title>
<style>{CSS}</style></head><body>

<section class="page recto"><div class="trim">
  <img class="anneaux" src="{LOGOS}/outsee-symbole-anneaux.svg" alt="">
  <div class="site">{c['site'].upper()}</div>
</div></section>

<section class="page verso"><div class="trim">
  <img class="logo" src="{LOGOS}/outsee-logo-bleu-fond-sombre.svg" alt="Outsee">
  <div class="nom">{c['prenom']}<br>{c['nom']}</div>
  <div class="filet"></div>
  <div class="contacts">
    <div class="ligne tel"><span class="pastille"><i class="i">&#xf1d8;</i></span>{c['telephone']}</div>
    <div class="ligne"><span class="pastille"><i class="i">&#xf430;</i></span>{c['email']}</div>
    <div class="ligne"><span class="pastille"><i class="i">&#xf34f;</i></span>{c['site']}</div>
  </div>
  <div class="carte-qr">{QR_SVG}</div>
  <div class="legende">Télécharge <b>l'app</b></div>
  <div class="reseaux">
    <div class="icones"><i class="i">&#xf3f9;</i><i class="i">&#xf3ed;</i><i class="i">&#xf3fe;</i><i class="i">&#xf418;</i></div>
    <div class="pseudo">{c['reseaux']}</div>
  </div>
</div></section>

</body></html>"""

html = ICI / "carte_outsee.html"
html.write_text(HTML, encoding="utf-8")
pdf = ICI / "Carte_de_visite_Outsee_impression.pdf"
subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--allow-file-access-from-files",
                "--no-pdf-header-footer", "--virtual-time-budget=3000",
                f"--print-to-pdf={pdf}", html.as_uri()], check=True)
print(pdf)

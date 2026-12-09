"""
Génère les logos Outsee dans tous les formats (SVG, PDF, PNG, JPEG, WebP, ICO).

Le dessin reprend mobile/src/composants/Marque.tsx cote pour cote : tuile
512 x 512 à coins arrondis (rx 112), deux anneaux entrelacés, logotype
« Outsee » en Onest Bold (« Outs » à l'encre, « ee » à la couleur).
Le texte est converti en tracés : les fichiers ne dépendent d'aucune police.

Usage (depuis la racine du dépôt) :  python docs/logos/generer_logos.py
"""
from pathlib import Path
import io

import fitz  # PyMuPDF
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont
from PIL import Image

RACINE = Path(__file__).resolve().parents[2]
SORTIE = Path(__file__).resolve().parent
POLICE = RACINE / "mobile/node_modules/@expo-google-fonts/onest/700Bold/Onest_700Bold.ttf"

BASALTE = "#111116"
CRAIE = "#F2F2F5"
COULEURS = {"bleu": "#1D55F0", "sport": "#E02D24", "culture": "#7B4DF2"}


# --- Le symbole -----------------------------------------------------------

def entrelacs() -> str:
    # L'arc bas de l'anneau basalte repasse devant l'anneau craie (équivalent
    # du clipPath « moitieBasse » de Marque.tsx, sans clipPath).
    return (
        f'<circle cx="196.5" cy="255.5" r="88.5" fill="none" stroke="{BASALTE}" stroke-width="43"/>'
        f'<circle cx="314.5" cy="255.5" r="88.5" fill="none" stroke="{CRAIE}" stroke-width="43"/>'
        f'<path d="M 285 255.5 A 88.5 88.5 0 0 1 108 255.5" fill="none" stroke="{BASALTE}" stroke-width="43"/>'
    )


def tuile(couleur: str, rx: float = 112) -> str:
    if not rx:
        return f'<rect x="0" y="0" width="512" height="512" fill="{couleur}"/>' + entrelacs()
    # Tracé explicite (arcs) : certains moteurs de rendu facettent rx.
    r, s = rx, 512
    d = (f"M {r} 0 H {s - r} A {r} {r} 0 0 1 {s} {r} V {s - r} A {r} {r} 0 0 1 {s - r} {s} "
         f"H {r} A {r} {r} 0 0 1 0 {s - r} V {r} A {r} {r} 0 0 1 {r} 0 Z")
    return f'<path d="{d}" fill="{couleur}"/>' + entrelacs()


# --- Le logotype ----------------------------------------------------------

police = TTFont(str(POLICE))
glyphes = police.getGlyphSet()
cmap = police.getBestCmap()
UPM = police["head"].unitsPerEm
CAP = police["OS/2"].sCapHeight or 700


def mot(texte_noir: str, texte_couleur: str, encre: str, couleur: str):
    """Renvoie (svg, largeur, hauteur_cap) du mot en unités de police (taille = UPM)."""
    espacement = -0.035 * UPM
    x = 0.0
    morceaux = []
    for partie, teinte in ((texte_noir, encre), (texte_couleur, couleur)):
        chemins = []
        for car in partie:
            nom = cmap[ord(car)]
            pen = SVGPathPen(glyphes)
            glyphes[nom].draw(pen)
            d = pen.getCommands()
            if d:
                chemins.append(f'<path transform="translate({x:.2f} 0) scale(1 -1)" d="{d}"/>')
            x += glyphes[nom].width + espacement
        morceaux.append(f'<g fill="{teinte}">{"".join(chemins)}</g>')
    x -= espacement
    # bord droit réel du dernier glyphe
    bp = BoundsPen(glyphes)
    glyphes[cmap[ord("e")]].draw(bp)
    largeur = x - glyphes[cmap[ord("e")]].width + bp.bounds[2]
    bp = BoundsPen(glyphes)
    glyphes[cmap[ord("O")]].draw(bp)
    gauche = bp.bounds[0]
    return "".join(morceaux), largeur, gauche


def svg(contenu: str, w: float, h: float, vb=None) -> str:
    vb = vb or f"0 0 {w:.2f} {h:.2f}"
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w:.0f}" height="{h:.0f}" '
            f'viewBox="{vb}">{contenu}</svg>')


def logotype(encre: str, couleur: str, marge: float = 0.0):
    corps, largeur, gauche = mot("Outs", "ee", encre, couleur)
    bp = BoundsPen(glyphes)
    glyphes[cmap[ord("O")]].draw(bp)
    haut, bas = bp.bounds[3], bp.bounds[1]  # dépassements de l'O
    h = haut - bas
    w = largeur - gauche
    contenu = f'<g transform="translate({marge - gauche:.2f} {marge + haut:.2f})">{corps}</g>'
    return svg(contenu, w + 2 * marge, h + 2 * marge)


def logo_complet(encre: str, couleur: str, marge: float = 0.0):
    """Tuile + « Outsee » : tuile = 1,6 x corps, espace = 0,4 x corps (Marque.tsx)."""
    corps, largeur, gauche = mot("Outs", "ee", encre, couleur)
    taille = UPM
    cote = 1.6 * taille
    espace = 0.4 * taille
    bp = BoundsPen(glyphes)
    glyphes[cmap[ord("O")]].draw(bp)
    haut, bas = bp.bounds[3], bp.bounds[1]
    # l'O est centré verticalement sur la tuile
    base = cote / 2 + (haut + bas) / 2
    contenu = (
        f'<g transform="translate({marge} {marge}) scale({cote / 512:.5f})">{tuile(couleur)}</g>'
        f'<g transform="translate({marge + cote + espace - gauche:.2f} {marge + base:.2f})">{corps}</g>'
    )
    w = cote + espace + (largeur - gauche)
    return svg(contenu, w + 2 * marge, cote + 2 * marge)


# --- Le catalogue ---------------------------------------------------------
# nom -> (svg, fond JPEG, tailles PNG en largeur)

catalogue = {}
for nom, c in COULEURS.items():
    catalogue[f"outsee-icone-{nom}"] = (svg(tuile(c), 512, 512), "#FFFFFF", [64, 128, 256, 512, 1024, 2048])
    catalogue[f"outsee-icone-app-{nom}"] = (svg(tuile(c, rx=0), 512, 512), c, [512, 1024])
    catalogue[f"outsee-logo-{nom}-fond-clair"] = (logo_complet(BASALTE, c, marge=80), "#FFFFFF", [600, 1200, 2400, 4800])
    catalogue[f"outsee-logo-{nom}-fond-sombre"] = (logo_complet(CRAIE, c, marge=80), BASALTE, [600, 1200, 2400, 4800])
catalogue["outsee-logotype-fond-clair"] = (logotype(BASALTE, COULEURS["bleu"], marge=60), "#FFFFFF", [600, 1200, 2400])
catalogue["outsee-logotype-fond-sombre"] = (logotype(CRAIE, COULEURS["bleu"], marge=60), BASALTE, [600, 1200, 2400])
catalogue["outsee-symbole-anneaux"] = (
    svg(entrelacs(), 352, 232, vb="80 140 352 232"), COULEURS["bleu"], [256, 512, 1024, 2048])


def rendu(code_svg: str, largeur: int) -> Image.Image:
    doc = fitz.open(stream=code_svg.encode(), filetype="svg")
    page = doc[0]
    zoom = largeur / page.rect.width
    pix = page.get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=True)
    return Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGBA")


def sur_fond(img: Image.Image, fond: str) -> Image.Image:
    plaque = Image.new("RGBA", img.size, fond)
    plaque.alpha_composite(img)
    return plaque.convert("RGB")


for dossier in ("svg", "pdf", "png", "jpg", "webp", "ico"):
    (SORTIE / dossier).mkdir(parents=True, exist_ok=True)

for nom, (code, fond, tailles) in catalogue.items():
    (SORTIE / "svg" / f"{nom}.svg").write_text(code, encoding="utf-8")
    # PDF vectoriel
    src = fitz.open(stream=code.encode(), filetype="svg")
    (SORTIE / "pdf" / f"{nom}.pdf").write_bytes(src.convert_to_pdf())
    for t in tailles:
        img = rendu(code, t)
        img.save(SORTIE / "png" / f"{nom}-{t}px.png", optimize=True)
        sur_fond(img, fond).save(SORTIE / "jpg" / f"{nom}-{t}px.jpg", quality=95, subsampling=0)
        img.save(SORTIE / "webp" / f"{nom}-{t}px.webp", lossless=True)

# Favicons
for nom in COULEURS:
    grand = rendu(catalogue[f"outsee-icone-{nom}"][0], 256)
    grand.save(SORTIE / "ico" / f"outsee-favicon-{nom}.ico",
               sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])

print(f"{len(catalogue)} logos générés dans {SORTIE}")

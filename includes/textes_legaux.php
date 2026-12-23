<?php
/**
 * Les textes légaux de Outsee — une seule source.
 *
 * Mentions légales, CGU, CGV, confidentialité et cookies : ces textes vivaient en
 * HTML dans les pages du site. L'application mobile doit les afficher elle-même (les
 * boutiques d'applications exigent qu'ils soient lisibles depuis l'app), et ne
 * peut pas en faire un écran à partir de HTML. Le texte vit donc ici, sous
 * forme de données, et sert les deux : api/v1/legal.php pour l'application,
 * legalCorpsHtml() pour les pages du site. Chaque document a son fichier dans
 * includes/textes_legaux/.
 *
 * Un document :
 *   titre     le titre de la page
 *   maj       date de dernière révision du TEXTE (AAAA-MM-JJ), à changer
 *             chaque fois qu'il change — elle s'affiche telle quelle
 *   sections  liste de { titre?, blocs[] }, la première pouvant n'avoir pas de
 *             titre (introduction)
 *   pied      mentions de fin de page, facultatif
 *
 * Un bloc est { type: 'p', texte } ou { type: 'liste', items[] }. Dans un
 * texte, **ainsi** met en gras : aucun HTML, aucun lien. Les deux
 * consommateurs savent le lire, ce qui n'est pas vrai d'un balisage libre.
 */

/** @return array<string,array<string,mixed>> slug => document */
function textesLegaux(): array
{
    static $textes = null;
    if ($textes === null) {
        $textes = [];
        foreach (['mentions-legales', 'cgu', 'cgv', 'confidentialite', 'cookies'] as $slug) {
            $textes[$slug] = require __DIR__ . '/textes_legaux/' . $slug . '.php';
        }
    }

    return $textes;
}

/**
 * Un texte à balisage minimal → HTML sûr.
 *
 * Le texte est d'abord échappé, puis seuls **gras** et les retours à la ligne
 * deviennent des balises : rien de ce qui est écrit dans les données ne peut
 * donc introduire de HTML.
 */
function legalInlineHtml(string $texte): string
{
    $html = htmlspecialchars($texte, ENT_QUOTES, 'UTF-8');
    $html = (string) preg_replace('/\*\*(.+?)\*\*/s', '<strong>$1</strong>', $html);

    return nl2br($html, false);
}

/** Date AAAA-MM-JJ → « 14/10/2026 ». */
function legalDateFr(string $iso): string
{
    $t = strtotime($iso);

    return $t === false ? $iso : date('d/m/Y', $t);
}

/**
 * Le corps d'un document (sections et pied), prêt à être inséré dans la page.
 *
 * @param array<string,mixed> $doc un élément de textesLegaux()
 */
function legalCorpsHtml(array $doc): string
{
    $sortie = '';

    foreach ($doc['sections'] as $section) {
        if (!empty($section['titre'])) {
            $sortie .= '<h2>' . htmlspecialchars((string) $section['titre'], ENT_QUOTES, 'UTF-8') . "</h2>\n";
        }
        foreach ($section['blocs'] as $bloc) {
            if ($bloc['type'] === 'liste') {
                $sortie .= "<ul>\n";
                foreach ($bloc['items'] as $item) {
                    $sortie .= '<li>' . legalInlineHtml((string) $item) . "</li>\n";
                }
                $sortie .= "</ul>\n";
            } else {
                $sortie .= '<p>' . legalInlineHtml((string) $bloc['texte']) . "</p>\n";
            }
        }
    }

    $pied = !empty($doc['pied']) ? htmlspecialchars((string) $doc['pied'], ENT_QUOTES, 'UTF-8') . '<br>' : '';

    return $sortie
        . '<p style="margin-top:40px;font-size:var(--fs-2);color:var(--gris);">'
        . $pied . 'Dernière mise à jour : ' . legalDateFr((string) $doc['maj']) . "</p>\n";
}

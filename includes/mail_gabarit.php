<?php
/**
 * Le gabarit HTML des e-mails d'Outsee (retour du 2026-12-09 : l'e-mail de
 * bienvenue d'un établissement partait en texte brut, sans marque ni bouton).
 *
 * Écrit pour les messageries, pas pour un navigateur :
 *  - mise en page en tableaux et styles en ligne : Gmail retire les <style>
 *    dans certains cas, Outlook ignore flex et grid ;
 *  - 600 px au plus, lisible sur téléphone sans media query ;
 *  - le bandeau tient sans image (couleur et nom en texte) : beaucoup de
 *    messageries bloquent les images au premier message ;
 *  - un texte d'aperçu caché (preheader), la ligne grise sous le sujet dans
 *    la liste des messages ;
 *  - aucun emoji (charte), aucune ressource tierce.
 *
 * Toute valeur venue d'un utilisateur passe par emailEchapper().
 */

/** Les couleurs de la charte, en dur : un e-mail n'a pas accès au thème. */
const EMAIL_BLEU     = '#1D55F0';
const EMAIL_BASALTE  = '#111116';
const EMAIL_CRAIE    = '#F2F2F5';
const EMAIL_GRIS     = '#55555C';
const EMAIL_POLICE   = "'Onest', -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

function emailEchapper(string $texte): string
{
    return htmlspecialchars($texte, ENT_QUOTES | ENT_HTML5, 'UTF-8');
}

/** Un paragraphe du corps (texte déjà échappé, balises <strong> permises). */
function emailParagraphe(string $html): string
{
    return '<p style="margin:0 0 16px;font-family:' . EMAIL_POLICE . ';font-size:16px;line-height:24px;color:' . EMAIL_BASALTE . ';">'
        . $html . '</p>';
}

/**
 * Une étape numérotée : la pastille bleue, un titre, une phrase.
 */
function emailEtape(int $numero, string $titre, string $texteHtml): string
{
    return '<tr><td style="padding:0 0 18px;">'
        . '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr>'
        . '<td width="44" valign="top" style="padding-top:1px;">'
        . '<div style="width:32px;height:32px;line-height:32px;border-radius:16px;background:' . EMAIL_BLEU . ';color:#FFFFFF;'
        . 'font-family:' . EMAIL_POLICE . ';font-size:15px;font-weight:700;text-align:center;">' . $numero . '</div></td>'
        . '<td valign="top" style="font-family:' . EMAIL_POLICE . ';">'
        . '<div style="font-size:16px;line-height:22px;font-weight:700;color:' . EMAIL_BASALTE . ';">' . emailEchapper($titre) . '</div>'
        . '<div style="font-size:15px;line-height:22px;color:' . EMAIL_GRIS . ';padding-top:2px;">' . $texteHtml . '</div>'
        . '</td></tr></table></td></tr>';
}

/** Un encart d'information (fond craie, filet bleu à gauche). */
function emailEncart(string $texteHtml): string
{
    return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:4px 0 22px;"><tr>'
        . '<td style="background:' . EMAIL_CRAIE . ';border-left:4px solid ' . EMAIL_BLEU . ';border-radius:8px;padding:14px 16px;'
        . 'font-family:' . EMAIL_POLICE . ';font-size:15px;line-height:22px;color:' . EMAIL_BASALTE . ';">' . $texteHtml . '</td>'
        . '</tr></table>';
}

/**
 * Le bouton d'action, « bulletproof » : un lien dans une cellule colorée,
 * que même Outlook affiche comme un bouton.
 */
function emailBouton(string $libelle, string $url): string
{
    $url = emailEchapper($url);

    return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 26px;"><tr>'
        . '<td align="center" bgcolor="' . EMAIL_BLEU . '" style="border-radius:14px;">'
        . '<a href="' . $url . '" target="_blank" style="display:inline-block;padding:15px 28px;font-family:' . EMAIL_POLICE . ';'
        . 'font-size:16px;font-weight:700;line-height:20px;color:#FFFFFF;text-decoration:none;border-radius:14px;">'
        . emailEchapper($libelle) . '</a></td></tr></table>';
}

/**
 * Le message complet.
 *
 * @param string $apercu  la ligne d'aperçu (texte brut)
 * @param string $titre   le grand titre (texte brut)
 * @param string $corps   le contenu, déjà en HTML (emailParagraphe, emailBouton...)
 * @param string $mention la petite ligne de bas de page : pourquoi on reçoit ce message
 */
function emailGabarit(string $apercu, string $titre, string $corps, string $mention): string
{
    require_once __DIR__ . '/config.php';
    $site = urlPublique('/');
    $logo = urlPublique('/Logo.png');
    $hote = (string) (parse_url($site, PHP_URL_HOST) ?: 'outsee.fr');

    return '<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">'
        . '<meta name="viewport" content="width=device-width, initial-scale=1">'
        . '<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">'
        . '<title>' . emailEchapper($titre) . '</title></head>'
        . '<body style="margin:0;padding:0;background:' . EMAIL_CRAIE . ';">'
        // Le texte d'aperçu, invisible dans le message lui-même.
        . '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">' . emailEchapper($apercu) . '</div>'
        . '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:' . EMAIL_CRAIE . ';"><tr>'
        . '<td align="center" style="padding:24px 12px;">'
        . '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:600px;">'

        // Le bandeau : bleu Outsee, le logo et le nom (en texte, lisible sans image).
        . '<tr><td style="background:' . EMAIL_BLEU . ';border-radius:20px 20px 0 0;padding:22px 28px;">'
        . '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>'
        . '<td style="padding-right:10px;"><img src="' . emailEchapper($logo) . '" width="36" height="36" alt="" '
        . 'style="display:block;border:0;border-radius:10px;"></td>'
        . '<td style="font-family:' . EMAIL_POLICE . ';font-size:22px;font-weight:700;letter-spacing:-0.4px;color:#FFFFFF;">Outsee</td>'
        . '</tr></table></td></tr>'

        // La carte blanche : le titre puis le contenu.
        . '<tr><td style="background:#FFFFFF;border-radius:0 0 20px 20px;padding:30px 28px 10px;">'
        . '<h1 style="margin:0 0 18px;font-family:' . EMAIL_POLICE . ';font-size:26px;line-height:32px;font-weight:700;'
        . 'letter-spacing:-0.6px;color:' . EMAIL_BASALTE . ';">' . emailEchapper($titre) . '</h1>'
        . $corps
        . '</td></tr>'

        // Le pied : contact, site, mention.
        . '<tr><td style="padding:22px 28px 8px;font-family:' . EMAIL_POLICE . ';font-size:13px;line-height:20px;color:' . EMAIL_GRIS . ';text-align:center;">'
        . 'Une question ? Écrivez-nous à <a href="mailto:contact@outsee.fr" style="color:' . EMAIL_BLEU . ';text-decoration:none;font-weight:600;">contact@outsee.fr</a><br>'
        . '<a href="' . emailEchapper($site) . '" style="color:' . EMAIL_GRIS . ';text-decoration:none;">' . emailEchapper($hote) . '</a>'
        . '</td></tr>'
        . '<tr><td style="padding:0 28px 12px;font-family:' . EMAIL_POLICE . ';font-size:12px;line-height:18px;color:#8A8A94;text-align:center;">'
        . emailEchapper($mention) . '</td></tr>'

        . '</table></td></tr></table></body></html>';
}

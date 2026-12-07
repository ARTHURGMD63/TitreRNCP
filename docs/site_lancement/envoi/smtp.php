<?php
/**
 * Envoi d'un message texte par un serveur SMTP authentifié.
 *
 * Version autonome du transport de includes/mail.php : le site de lancement
 * se déploie seul, sans le reste de l'application. Mêmes règles : en-têtes
 * encodés (RFC 2047), corps en quoted-printable, certificat vérifié, aucun
 * mot de passe dans les messages d'erreur.
 */

declare(strict_types=1);

function nettoyerEntete(string $valeur): string
{
    return trim(str_replace(["\r", "\n", "\0"], ' ', $valeur));
}

function encoderEntete(string $texte): string
{
    $texte = nettoyerEntete($texte);
    if (preg_match('/^[\x20-\x7E]*$/', $texte) === 1) {
        return $texte;
    }
    $morceaux = [];
    $courant = '';
    foreach (preg_split('//u', $texte, -1, PREG_SPLIT_NO_EMPTY) ?: [] as $lettre) {
        if (strlen(base64_encode($courant . $lettre)) > 45) {
            $morceaux[] = $courant;
            $courant = '';
        }
        $courant .= $lettre;
    }
    if ($courant !== '') {
        $morceaux[] = $courant;
    }

    return implode("\r\n ", array_map(
        static fn (string $m): string => '=?UTF-8?B?' . base64_encode($m) . '?=',
        $morceaux
    ));
}

/** @param resource $flux */
function smtpLire($flux, string $etape): string
{
    $reponse = '';
    while (($ligne = fgets($flux, 515)) !== false) {
        $reponse .= $ligne;
        if (strlen($ligne) < 4 || $ligne[3] !== '-') {
            break;
        }
    }
    if ($reponse === '') {
        throw new RuntimeException("SMTP : pas de réponse à l'étape « $etape ».");
    }

    return $reponse;
}

/**
 * @param resource  $flux
 * @param list<int> $codes
 */
function smtpCommande($flux, ?string $commande, array $codes, string $etape): void
{
    if ($commande !== null) {
        fwrite($flux, $commande . "\r\n");
    }
    $reponse = smtpLire($flux, $etape);
    if (!in_array((int) substr($reponse, 0, 3), $codes, true)) {
        throw new RuntimeException("SMTP : étape « $etape » refusée (" . trim($reponse) . ')');
    }
}

/**
 * @param array<string,mixed> $config  voir config.exemple.php
 */
function envoyerMessage(array $config, string $destinataire, string $sujet, string $corps, ?string $repondreA = null): void
{
    $expediteur = nettoyerEntete((string) $config['expediteur']);
    $domaine = substr(strrchr($expediteur, '@') ?: '@localhost', 1);

    $corps = str_replace(["\r\n", "\r"], "\n", $corps);
    $corpsQp = quoted_printable_encode(str_replace("\n", "\r\n", $corps));

    $entetes = [
        'Date'                      => date('r'),
        'From'                      => encoderEntete((string) $config['nom']) . ' <' . $expediteur . '>',
        'To'                        => nettoyerEntete($destinataire),
        'Reply-To'                  => $repondreA !== null ? nettoyerEntete($repondreA) : $expediteur,
        'Subject'                   => encoderEntete($sujet),
        'Message-ID'                => sprintf('<%s.%s@%s>', bin2hex(random_bytes(8)), time(), $domaine),
        'MIME-Version'              => '1.0',
        'Content-Type'              => 'text/plain; charset=UTF-8',
        'Content-Transfer-Encoding' => 'quoted-printable',
    ];
    $brut = '';
    foreach ($entetes as $nom => $valeur) {
        $brut .= $nom . ': ' . $valeur . "\r\n";
    }

    // Mode simulation (poste de développement) : rien ne part, le message est
    // écrit dans un fichier pour vérifier son contenu.
    if (!empty($config['simulation'])) {
        $fichier = sys_get_temp_dir() . '/outsee-lancement-mails.log';
        file_put_contents($fichier, "──── " . date('c') . "\r\n" . $brut . "\r\n" . $corps . "\r\n\r\n", FILE_APPEND | LOCK_EX);

        return;
    }

    $chiffrement = (string) $config['chiffrement'];
    $cible = ($chiffrement === 'ssl' ? 'ssl://' : 'tcp://') . $config['hote'] . ':' . (int) $config['port'];
    $contexte = stream_context_create(['ssl' => [
        'verify_peer' => true, 'verify_peer_name' => true, 'allow_self_signed' => false,
    ]]);
    $flux = @stream_socket_client($cible, $no, $erreur, 15, STREAM_CLIENT_CONNECT, $contexte);
    if ($flux === false) {
        throw new RuntimeException("SMTP : connexion à $cible impossible ($erreur).");
    }
    stream_set_timeout($flux, 15);

    try {
        smtpCommande($flux, null, [220], 'accueil');
        smtpCommande($flux, 'EHLO ' . $domaine, [250], 'EHLO');
        if ($chiffrement === 'tls') {
            smtpCommande($flux, 'STARTTLS', [220], 'STARTTLS');
            if (!stream_socket_enable_crypto($flux, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                throw new RuntimeException('SMTP : passage en TLS refusé.');
            }
            smtpCommande($flux, 'EHLO ' . $domaine, [250], 'EHLO après TLS');
        }
        if ((string) $config['utilisateur'] !== '') {
            smtpCommande($flux, 'AUTH LOGIN', [334], 'AUTH');
            smtpCommande($flux, base64_encode((string) $config['utilisateur']), [334], 'identifiant');
            smtpCommande($flux, base64_encode((string) $config['motdepasse']), [235], 'authentification');
        }
        smtpCommande($flux, 'MAIL FROM:<' . $expediteur . '>', [250], 'MAIL FROM');
        smtpCommande($flux, 'RCPT TO:<' . nettoyerEntete($destinataire) . '>', [250, 251], 'RCPT TO');
        smtpCommande($flux, 'DATA', [354], 'DATA');
        $corpsProtege = preg_replace('/^\./m', '..', $corpsQp) ?? $corpsQp;
        fwrite($flux, $brut . "\r\n" . $corpsProtege . "\r\n.\r\n");
        smtpCommande($flux, null, [250], 'remise');
        @fwrite($flux, "QUIT\r\n");
    } finally {
        fclose($flux);
    }
}

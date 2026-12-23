<?php

declare(strict_types=1);

namespace Tests\Integration;

/**
 * Le parcours sans application : un compte pro créé par l'équipe, activé par
 * la personne, puis des inscriptions depuis le lien de son événement.
 */
final class InscriptionPubliqueTest extends ApiHttpTestCase
{
    private string $cookie = '';

    /**
     * @param array<string, string>|null $champs
     * @return array{0:int, 1:string, 2:string} statut, corps, Location
     */
    private function page(string $chemin, ?array $champs = null): array
    {
        $contexte = stream_context_create(['http' => [
            'method'          => $champs === null ? 'GET' : 'POST',
            'header'          => "Content-Type: application/x-www-form-urlencoded\r\nCookie: {$this->cookie}\r\nOrigin: http://" . self::$adresse,
            'content'         => http_build_query($champs ?? []),
            'ignore_errors'   => true,
            'follow_location' => 0,
            'timeout'         => 20,
        ]]);
        $corps = (string) file_get_contents('http://' . self::$adresse . $chemin, false, $contexte);
        $lieu  = '';
        /** @var list<string> $http_response_header */
        foreach ($http_response_header as $ligne) {
            if (preg_match('/^Set-Cookie: ([^;]+)/i', $ligne, $m)) {
                $this->cookie = $m[1];
            }
            if (preg_match('/^Location: (.+)$/i', $ligne, $m)) {
                $lieu = trim($m[1]);
            }
        }
        preg_match('#^HTTP/\S+\s+(\d{3})#', $http_response_header[0], $m);

        return [(int) $m[1], $corps, $lieu];
    }

    /** @param array<string, string> $champs @return array{0:int, 1:string, 2:string} */
    private function envoyer(string $chemin, array $champs): array
    {
        [, $html] = $this->page($chemin);
        $this->assertSame(1, preg_match('/name="csrf_token" value="([^"]+)"/', $html, $m), substr($html, 0, 500));

        return $this->page($chemin, $champs + ['csrf_token' => $m[1]]);
    }

    /** @return array<string, string> */
    private function formulaire(string $email): array
    {
        return [
            'mode' => 'nouveau', 'prenom' => 'Lina', 'nom' => 'Web', 'email' => $email,
            'telephone' => '067' . random_int(1000000, 9999999), 'date_naissance' => '2003-05-10',
            'password' => 'motdepasse1', 'cgu' => '1',
        ];
    }

    private function evenement(int $quota = 50): int
    {
        $id = $this->creerEvenement($this->creerEtablissement($this->creerCompte('partenaire')), 'DATE_ADD(NOW(), INTERVAL 2 DAY)');
        $this->pdo->prepare('UPDATE evenements SET quota = ?, fin_effective = DATE_ADD(date_heure, INTERVAL 12 HOUR) WHERE id = ?')->execute([$quota, $id]);

        return $id;
    }

    private function suivreCompte(string $email): int
    {
        $id = (int) $this->valeur('SELECT id FROM users WHERE email = ?', [$email]);
        if ($id > 0) {
            $this->comptes[] = $id;
        }

        return $id;
    }

    public function testUnNouvelInscritRecoitSonBillet(): void
    {
        $ev    = $this->evenement();
        $email = 'web-' . bin2hex(random_bytes(5)) . '@outsee.test';
        [$statut, $html, $lieu] = $this->envoyer("/view_event.php?id=$ev", $this->formulaire($email));
        $uid = $this->suivreCompte($email);

        $this->assertSame(303, $statut, strip_tags($html));
        $code = (string) $this->valeur("SELECT qr_code FROM inscriptions WHERE user_id = ? AND evenement_id = ? AND statut = 'inscrit'", [$uid, $ev]);
        $this->assertStringEndsWith('/billet.php?code=' . $code, $lieu);

        [$statut, $html] = $this->page('/billet.php?code=' . $code);
        $this->assertSame(200, $statut);
        $this->assertStringContainsString('data-code="outsee:' . $code . '"', $html);
        $this->assertStringContainsString('noindex', $html);

        // Le compte sert aussi dans l'application, avec les mêmes identifiants.
        [$statut] = $this->appeler('POST', 'login.php', null, ['email' => $email, 'password' => 'motdepasse1']);
        $this->assertSame(200, $statut);

        // Revenir par « J'ai déjà un compte » rend le même billet.
        [$statut, , $lieu] = $this->envoyer("/view_event.php?id=$ev", ['mode' => 'compte', 'email' => $email, 'password' => 'motdepasse1']);
        $this->assertSame(303, $statut);
        $this->assertStringEndsWith($code, $lieu);

        // Et l'établissement le scanne comme un pass de l'application.
        $this->pdo->prepare('UPDATE evenements SET date_heure = NOW(), fin_effective = DATE_ADD(NOW(), INTERVAL 6 HOUR) WHERE id = ?')->execute([$ev]);
        $pro = (int) $this->valeur('SELECT et.user_id FROM evenements e JOIN etablissements et ON et.id = e.etablissement_id WHERE e.id = ?', [$ev]);
        [$statut] = $this->appeler('POST', 'partenaire_scan.php', $this->jeton($pro), ['qr_code' => 'outsee:' . $code, 'event_id' => $ev]);
        $this->assertSame(200, $statut);
        [, $html] = $this->page('/billet.php?code=' . $code);
        $this->assertStringContainsString('déjà été scanné', $html);
    }

    public function testLesRefusNeCreentPasDeCompte(): void
    {
        $ev    = $this->evenement();
        $email = 'web-' . bin2hex(random_bytes(5)) . '@outsee.test';
        foreach ([['cgu' => ''], ['date_naissance' => date('Y-m-d', strtotime('-17 years'))], ['password' => 'court'], ['telephone' => '12']] as $defaut) {
            [$statut, $html] = $this->envoyer("/view_event.php?id=$ev", $defaut + $this->formulaire($email));
            $this->assertSame(200, $statut);
            $this->assertStringContainsString('message--erreur', $html);
        }
        $this->pdo->prepare('UPDATE evenements SET age_minimum = 30 WHERE id = ?')->execute([$ev]);
        [, $html] = $this->envoyer("/view_event.php?id=$ev", $this->formulaire($email));
        $this->assertStringContainsString('30 ans et plus', $html);
        $this->assertSame(0, $this->suivreCompte($email));
    }

    public function testMauvaisMotDePasseEtCompteProRefuses(): void
    {
        $ev  = $this->evenement();
        $pro = (string) $this->valeur('SELECT email FROM users WHERE id = ?', [$this->creerCompte('partenaire')]);
        $etu = (string) $this->valeur('SELECT email FROM users WHERE id = ?', [$this->creerCompte()]);
        foreach ([[$pro, 'motdepasse1'], [$etu, 'mauvais-mdp']] as [$email, $mdp]) {
            [$statut, $html] = $this->envoyer("/view_event.php?id=$ev", ['mode' => 'compte', 'email' => $email, 'password' => $mdp]);
            $this->assertSame(200, $statut);
            $this->assertStringContainsString('E-mail ou mot de passe incorrect', $html);
        }
        $this->assertSame(0, (int) $this->valeur('SELECT COUNT(*) FROM inscriptions WHERE evenement_id = ?', [$ev]));
    }

    public function testCompletAnnuleOuInconnu(): void
    {
        $ev = $this->evenement(1);
        $code = $this->inscrire($this->creerCompte(), $ev);
        [, $html] = $this->page("/view_event.php?id=$ev");
        $this->assertStringContainsString('complet', $html);
        $this->assertStringNotContainsString('name="password"', $html);

        $code = str_pad($code, 64, 'a');
        $this->pdo->prepare('UPDATE inscriptions SET qr_code = ? WHERE evenement_id = ?')->execute([$code, $ev]);
        $this->pdo->prepare('UPDATE evenements SET annule_le = NOW() WHERE id = ?')->execute([$ev]);
        [, $html] = $this->page("/view_event.php?id=$ev");
        $this->assertStringContainsString('annulé', $html);
        [, $html] = $this->page("/billet.php?code=$code");
        $this->assertStringNotContainsString('data-code', $html);

        $this->assertSame(404, $this->page('/view_event.php?id=99999999')[0]);
        $this->assertSame(404, $this->page('/billet.php?code=' . str_repeat('0', 64))[0]);
    }

    public function testComptePro(): void
    {
        require_once __DIR__ . '/../../includes/invitations_pro.php';
        $admin = $this->creerCompte('admin');
        $email = 'pro-' . bin2hex(random_bytes(5)) . '@outsee.test';
        $d = ['etablissement' => 'BDE Essai', 'type' => 'bde', 'adresse' => '', 'prenom' => 'Paul', 'nom' => 'Pro',
              'email' => $email, 'offert_jusqu_au' => date('Y-m-d', strtotime('+2 months'))];
        $cree = invitationProCreer($this->pdo, $admin, $d);
        array_unshift($this->comptes, $cree['user_id']);

        $client = $this->pdo->query('SELECT statut, offre, mrr FROM crm_clients WHERE id = ' . $cree['client_id'])->fetch();
        $this->assertSame(['essai', 'bde', 0.0], [$client['statut'], $client['offre'], (float) $client['mrr']]);
        $this->assertSame('validee', $this->valeur('SELECT verification FROM etablissements WHERE id = ?', [$cree['etablissement_id']]));

        // Personne n'entre avant l'activation, pas même avec le marqueur.
        [$statut] = $this->appeler('POST', 'login.php', null, ['email' => $email, 'password' => MOT_DE_PASSE_INVITATION]);
        $this->assertSame(401, $statut);

        try {
            invitationProCreer($this->pdo, $admin, $d);
            $this->fail('Une adresse déjà prise doit être refusée.');
        } catch (\InvalidArgumentException $e) {
            $this->assertStringContainsString('existe déjà', $e->getMessage());
        }

        // Un lien relancé annule le précédent.
        $relance = invitationProRelancer($this->pdo, $cree['user_id']);
        $this->assertNotNull($relance);
        $this->assertNull(invitationProValide($this->pdo, $cree['token']));

        $champs = ['token' => $relance['token'], 'password' => 'motdepasse1', 'password_confirm' => 'motdepasse1', 'date_naissance' => '1995-02-03'];
        $url    = '/auth/activation.php?token=' . $relance['token'];
        [$statut, $html] = $this->envoyer($url, $champs);
        $this->assertSame(200, $statut);
        $this->assertStringContainsString('conditions générales pour continuer', $html);

        [$statut, , $lieu] = $this->envoyer($url, $champs + ['cgu' => '1']);
        $this->assertSame(302, $statut);
        $this->assertStringEndsWith('/partenaire/create_event.php', $lieu);
        [$statut, $html] = $this->page('/partenaire/create_event.php');
        $this->assertSame(200, $statut, 'La formule offerte ouvre la création sans paiement.');
        $this->assertStringContainsString('name="titre"', $html);
        $this->assertNotNull($this->valeur('SELECT cgu_acceptees_le FROM users WHERE id = ?', [$cree['user_id']]));
        $this->assertNull(invitationProValide($this->pdo, $relance['token']), 'Le lien ne sert qu\'une fois.');
    }

    /**
     * Un envoi multipart, comme le navigateur.
     *
     * @param array<string, string> $champs
     * @return array{0:int, 1:string}
     */
    private function envoyerImage(string $chemin, array $champs, string $image): array
    {
        [, $html] = $this->page($chemin);
        $this->assertSame(1, preg_match('/name="csrf_token" value="([^"]+)"/', $html, $m));
        $f     = 'f' . bin2hex(random_bytes(8));
        $corps = '';
        foreach ($champs + ['csrf_token' => $m[1]] as $nom => $valeur) {
            $corps .= "--$f\r\nContent-Disposition: form-data; name=\"$nom\"\r\n\r\n$valeur\r\n";
        }
        $corps .= "--$f\r\nContent-Disposition: form-data; name=\"image\"; filename=\"a.png\"\r\nContent-Type: image/png\r\n\r\n$image\r\n--$f--\r\n";
        $rep = (string) file_get_contents('http://' . self::$adresse . $chemin, false, stream_context_create(['http' => [
            'method' => 'POST', 'content' => $corps, 'ignore_errors' => true, 'follow_location' => 0, 'timeout' => 20,
            'header' => "Content-Type: multipart/form-data; boundary=$f\r\nCookie: {$this->cookie}\r\nOrigin: http://" . self::$adresse,
        ]]));
        /** @var list<string> $http_response_header */
        preg_match('#^HTTP/\S+\s+(\d{3})#', $http_response_header[0], $m);

        return [(int) $m[1], $rep];
    }

    public function testLImageDUnEvenementSurvitAUneErreurPuisSAffichePartout(): void
    {
        if (!function_exists('imagecreatetruecolor')) {
            $this->markTestSkipped('GD absente.');
        }
        require_once __DIR__ . '/../../includes/invitations_pro.php';
        require_once __DIR__ . '/../../includes/uploads.php';
        $email = 'pro-' . bin2hex(random_bytes(5)) . '@outsee.test';
        $cree  = invitationProCreer($this->pdo, $this->creerCompte('admin'), [
            'etablissement' => 'Bar Affiche', 'type' => 'boite', 'adresse' => '', 'prenom' => 'Paul', 'nom' => 'Pro',
            'email' => $email, 'offert_jusqu_au' => date('Y-m-d', strtotime('+2 months')),
        ]);
        array_unshift($this->comptes, $cree['user_id']);
        $this->envoyer('/auth/activation.php?token=' . $cree['token'], [
            'token' => $cree['token'], 'password' => 'motdepasse1', 'password_confirm' => 'motdepasse1', 'date_naissance' => '1995-02-03', 'cgu' => '1',
        ]);

        ob_start();
        imagepng(imagecreatetruecolor(400, 300));
        $png    = (string) ob_get_clean();
        $champs = ['titre' => '', 'date_heure' => date('Y-m-d\TH:i', strtotime('+3 days')), 'quota' => '20', 'age_minimum' => '18'];
        $lire   = fn (): ?string => $this->valeur('SELECT image FROM evenements WHERE etablissement_id = ?', [$cree['etablissement_id']]) ?: null;

        // Titre oublié : refusé, mais l'image reste proposée.
        [$statut, $html] = $this->envoyerImage('/partenaire/create_event.php', $champs, $png);
        $this->assertSame(200, $statut);
        $this->assertSame(1, preg_match('#uploads/etablissements/([a-f0-9]{32}\.png)#', $html, $m), 'L\'image refusée avec le formulaire est perdue.');
        $image = $m[1];
        $this->assertSame(1, preg_match('/name="csrf_token" value="([^"]+)"/', $html, $m));

        // Corrigé sans renvoyer le fichier : l'événement porte l'image.
        [$statut] = $this->page('/partenaire/create_event.php', ['titre' => 'Avec affiche', 'csrf_token' => $m[1]] + $champs);
        $this->assertSame(302, $statut);
        $this->assertSame($image, $lire());
        $ev = (int) $this->valeur('SELECT id FROM evenements WHERE etablissement_id = ?', [$cree['etablissement_id']]);

        [, $html] = $this->page("/view_event.php?id=$ev");
        $this->assertStringContainsString($image, $html);
        $jeton = $this->jeton($this->creerCompte());
        [, $fiche] = $this->appeler('GET', "evenement.php?id=$ev", $jeton);
        $this->assertStringContainsString($image, (string) json_encode($fiche));
        [, $fil] = $this->appeler('GET', 'evenements.php', $jeton);
        $this->assertStringContainsString($image, (string) json_encode($fil));

        // Un fichier qui n'est pas une image est refusé sans rien changer.
        [$statut, $html] = $this->envoyerImage("/partenaire/edit_event.php?id=$ev", ['titre' => 'Avec affiche'] + $champs, '<?php echo 1;');
        $this->assertSame(200, $statut);
        $this->assertStringContainsString('Format non supporté', $html);
        $this->assertSame($image, $lire());

        // Modifier sans y toucher la garde, la retirer efface le fichier.
        $this->envoyer("/partenaire/edit_event.php?id=$ev", ['titre' => 'Autre titre'] + $champs);
        $this->assertSame($image, $lire());
        $this->assertFileExists(venuePhotoDir() . '/' . $image);
        $this->envoyer("/partenaire/edit_event.php?id=$ev", ['titre' => 'Autre titre', 'retirer_image' => '1'] + $champs);
        $this->assertNull($lire());
        $this->assertFileDoesNotExist(venuePhotoDir() . '/' . $image);
    }

    public function testAnnulationParEmailSansAppareil(): void
    {
        require_once __DIR__ . '/../../includes/push.php';
        $ev  = $this->evenement();
        $uid = $this->creerCompte();
        foreach (["annulation:$ev", "autre:$ev"] as $cle) {
            pushNotifier($this->pdo, $uid, 'compte', $cle, 'Titre', 'Corps');
        }
        $this->pdo->prepare("UPDATE push_envois SET envoyer_apres = '2020-01-01' WHERE user_id = ?")->execute([$uid]);
        // En ligne de commande, envoyerEmail() écrit qu'il n'envoie rien à un domaine réservé.
        $this->expectOutputRegex('/non envoyé/');
        // Aucun appareil : Expo ne doit pas être appelé.
        pushTraiter($this->pdo, 200, fn (array $m): ?array => $this->fail('Aucun appareil à joindre.'));

        $statut = fn (string $cle): string => (string) $this->valeur('SELECT statut FROM push_envois WHERE user_id = ? AND cle = ?', [$uid, $cle]);
        $this->assertSame('envoye', $statut("annulation:$ev"));
        $this->assertSame('ignore', $statut("autre:$ev"));
    }
}

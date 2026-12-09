<?php

declare(strict_types=1);

namespace Tests\Integration;

/**
 * GET api/v1/wallet.php, appelé comme l'application.
 *
 * C'est l'écran qu'un étudiant ouvre à l'entrée d'un lieu : un pass absent,
 * le pass d'un autre ou un code resté sur un pass annulé se voient à la porte.
 */
final class WalletApiTest extends ApiHttpTestCase
{
    /** @var list<int> événements Culture créés, qui ne dépendent d'aucun compte */
    private array $cultures = [];

    protected function tearDown(): void
    {
        if (isset($this->pdo)) {
            foreach ($this->cultures as $id) {
                $this->pdo->prepare('DELETE FROM culture_inscriptions WHERE evenement_id = ?')->execute([$id]);
                $this->pdo->prepare('DELETE FROM culture_evenements WHERE id = ?')->execute([$id]);
            }
        }
        parent::tearDown();
    }

    /** @return array{0:int, 1:int} un étudiant et un lieu où il sort */
    private function etudiantEtLieu(): array
    {
        $pro = $this->creerCompte('partenaire');

        return [$this->creerCompte(), $this->creerEtablissement($pro)];
    }

    public function testLePortefeuilleEstReserveAuxEtudiants(): void
    {
        [$statut, $json] = $this->appeler('GET', 'wallet.php', $this->jeton($this->creerCompte('partenaire')));
        $this->assertSame(403, $statut);
        $this->assertSame('role', $json['code']);

        [$statut, $json] = $this->appeler('GET', 'wallet.php', 'jeton-qui-n-existe-pas');
        $this->assertSame(401, $statut);
        $this->assertSame('jeton_invalide', $json['code']);

        [$statut] = $this->appeler('POST', 'wallet.php', $this->jeton($this->creerCompte()));
        $this->assertSame(405, $statut);
    }

    public function testUnPassAVenirPorteSonCodeEtSonBillet(): void
    {
        [$uid, $lieu] = $this->etudiantEtLieu();
        $soiree = $this->creerEvenement($lieu, 'DATE_ADD(NOW(), INTERVAL 2 DAY)', 20.0, 25);
        $code   = $this->inscrire($uid, $soiree);
        $id     = (int) $this->valeur('SELECT id FROM inscriptions WHERE qr_code = ?', [$code]);

        [$statut, $json] = $this->appeler('GET', 'wallet.php', $this->jeton($uid));

        $this->assertSame(200, $statut);
        $this->assertCount(1, $json['pass_actifs']);
        $pass = $json['pass_actifs'][0];
        $this->assertSame('soiree', $pass['genre']);
        $this->assertSame($soiree, $pass['evenement_id']);
        $this->assertSame('outsee:' . $code, $pass['code_qr']);
        $this->assertSame('OS-' . str_pad((string) $id, 6, '0', STR_PAD_LEFT) . '-' . strtoupper(substr($code, 0, 4)), $pass['numero_billet']);
        $this->assertSame('1 rue d Essai, Clermont-Ferrand', $pass['adresse']);
        // 25 % de 20 € : calculé par le serveur, pas par l'application.
        $this->assertSame(5, (int) $pass['economie']);
        $this->assertSame([], $json['historique']);
    }

    public function testUneSoireeEnCoursGardeSonPass(): void
    {
        [$uid, $lieu] = $this->etudiantEtLieu();
        $soiree = $this->creerEvenement($lieu, 'DATE_SUB(NOW(), INTERVAL 1 HOUR)');
        $this->inscrire($uid, $soiree);

        [, $json] = $this->appeler('GET', 'wallet.php', $this->jeton($uid));

        $this->assertSame([$soiree], array_column($json['pass_actifs'], 'evenement_id'), 'commencée, pas finie : le pass reste à présenter');
    }

    public function testUnPassAnnuleOuPasseNeMontrePlusDeCode(): void
    {
        [$uid, $lieu] = $this->etudiantEtLieu();
        $annulee = $this->creerEvenement($lieu, 'DATE_ADD(NOW(), INTERVAL 3 DAY)');
        $passee  = $this->creerEvenement($lieu, 'DATE_SUB(NOW(), INTERVAL 3 DAY)');
        $this->inscrire($uid, $annulee, 'annule');
        $this->inscrire($uid, $passee, 'checkin');

        [, $json] = $this->appeler('GET', 'wallet.php', $this->jeton($uid));

        $this->assertSame([], $json['pass_actifs']);
        $this->assertCount(2, $json['historique']);
        foreach ($json['historique'] as $pass) {
            $this->assertNull($pass['code_qr'], 'un code qui ne sert plus ne doit pas sortir');
            $this->assertNull($pass['numero_billet']);
        }
        // Du plus récent au plus ancien.
        $this->assertSame([$annulee, $passee], array_column($json['historique'], 'evenement_id'));
        $this->assertSame(['annule', 'checkin'], array_column($json['historique'], 'statut'));
    }

    public function testOnNeVoitJamaisLesPassDUnAutre(): void
    {
        [$moi, $lieu] = $this->etudiantEtLieu();
        $autre  = $this->creerCompte();
        $soiree = $this->creerEvenement($lieu, 'DATE_ADD(NOW(), INTERVAL 1 DAY)');
        $this->inscrire($autre, $soiree);

        [, $json] = $this->appeler('GET', 'wallet.php', $this->jeton($moi));

        $this->assertSame([], $json['pass_actifs']);
        $this->assertSame([], $json['historique']);
    }

    public function testLHistoriqueSeDeplieParTranchesDeDix(): void
    {
        [$uid, $lieu] = $this->etudiantEtLieu();
        for ($i = 1; $i <= 12; $i++) {
            $this->inscrire($uid, $this->creerEvenement($lieu, "DATE_SUB(NOW(), INTERVAL $i DAY)"), 'checkin');
        }
        $jeton = $this->jeton($uid);

        [, $json] = $this->appeler('GET', 'wallet.php', $jeton);
        $this->assertCount(10, $json['historique']);
        $this->assertSame(['page' => 1, 'a_suivre' => true, 'cumulative' => true], $json['pagination']);

        [, $json] = $this->appeler('GET', 'wallet.php?h=2', $jeton);
        $this->assertCount(12, $json['historique'], 'la page 2 reprend la première : la liste est cumulée');
        $this->assertFalse($json['pagination']['a_suivre']);

        // Une page absurde retombe sur la première, sans erreur.
        [$statut, $json] = $this->appeler('GET', 'wallet.php?h=-4', $jeton);
        $this->assertSame(200, $statut);
        $this->assertSame(1, $json['pagination']['page']);
    }

    public function testLesPassCultureSeRangentParDateAvecLesSoirees(): void
    {
        [$uid, $lieu] = $this->etudiantEtLieu();
        $loin = $this->creerEvenement($lieu, 'DATE_ADD(NOW(), INTERVAL 5 DAY)');
        $this->inscrire($uid, $loin);

        $this->pdo->exec(
            "INSERT INTO culture_evenements (titre, lieu, date_heure, prix)
             VALUES ('Expo d essai', 'Musée', DATE_ADD(NOW(), INTERVAL 1 DAY), 0)"
        );
        $culture = (int) $this->pdo->lastInsertId();
        $this->cultures[] = $culture;
        $this->pdo->prepare('INSERT INTO culture_inscriptions (user_id, evenement_id) VALUES (?, ?)')->execute([$uid, $culture]);

        [, $json] = $this->appeler('GET', 'wallet.php', $this->jeton($uid));

        $this->assertSame(['culture', 'soiree'], array_column($json['pass_actifs'], 'genre'), 'le plus proche en premier');
        $expo = $json['pass_actifs'][0];
        $this->assertSame($culture, $expo['evenement_id']);
        $this->assertNull($expo['code_qr'], "personne ne scanne l'entrée d'une expo municipale");
        $this->assertNull($expo['prix_normal'], 'gratuit : pas de prix affiché');
    }

    public function testLesEconomiesDuMoisEtDeLAnnee(): void
    {
        [$uid, $lieu] = $this->etudiantEtLieu();
        // Une économie par soirée (clé uniq_economie) : trois soirées.
        $soiree = fn (): int => $this->creerEvenement($lieu, 'DATE_SUB(NOW(), INTERVAL 1 DAY)');
        $ajout  = $this->pdo->prepare('INSERT INTO economies (user_id, evenement_id, montant, date_economie) VALUES (?, ?, ?, ?)');
        $ajout->execute([$uid, $soiree(), 4.5, date('Y-m-d')]);
        $ajout->execute([$uid, $soiree(), 3.25, date('Y-m-15')]);
        $ajout->execute([$uid, $soiree(), 100, ((int) date('Y') - 1) . '-06-01']); // l'an dernier : hors des deux totaux

        [, $json] = $this->appeler('GET', 'wallet.php', $this->jeton($uid));

        $this->assertEquals(7.75, $json['economies']['mois']);
        $this->assertEquals(7.75, $json['economies']['annee']);
    }
}

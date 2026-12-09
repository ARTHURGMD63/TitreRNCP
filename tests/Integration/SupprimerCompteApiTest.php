<?php

declare(strict_types=1);

namespace Tests\Integration;

/**
 * POST api/v1/supprimer_compte.php, appelé comme l'application.
 *
 * Ce que l'effacement retire, ligne par ligne, est vérifié par
 * CompteMysqlTest. Ici, c'est la porte : qui peut supprimer quoi, avec
 * quelle preuve, et ce que l'application reçoit en retour.
 */
final class SupprimerCompteApiTest extends ApiHttpTestCase
{
    public function testSansJetonLaSuppressionEstRefusee(): void
    {
        [$statut, $json] = $this->appeler('POST', 'supprimer_compte.php', null, ['mot_de_passe' => 'motdepasse1']);

        $this->assertSame(401, $statut);
        $this->assertSame('jeton_absent', $json['code']);
    }

    public function testUneLectureNeSupprimeRien(): void
    {
        $uid = $this->creerCompte();

        [$statut, $json] = $this->appeler('GET', 'supprimer_compte.php', $this->jeton($uid));

        $this->assertSame(405, $statut);
        $this->assertSame('methode', $json['code']);
        $this->assertSame('etudiant', $this->valeur('SELECT type FROM users WHERE id = ?', [$uid]));
    }

    public function testUnMauvaisMotDePasseLaisseLeCompteIntact(): void
    {
        $uid   = $this->creerCompte();
        $jeton = $this->jeton($uid);

        [$statut, $json] = $this->appeler('POST', 'supprimer_compte.php', $jeton, ['mot_de_passe' => 'pas-le-bon']);
        $this->assertSame(403, $statut);
        $this->assertSame('mot_de_passe', $json['code']);

        // Un téléphone resté ouvert ne suffit pas : sans mot de passe non plus.
        [$statut, $json] = $this->appeler('POST', 'supprimer_compte.php', $jeton, []);
        $this->assertSame(403, $statut);
        $this->assertSame('mot_de_passe', $json['code']);

        $this->assertSame('etudiant', $this->valeur('SELECT type FROM users WHERE id = ?', [$uid]));
        [$statut] = $this->appeler('GET', 'wallet.php', $jeton);
        $this->assertSame(200, $statut, 'le jeton reste valable après un refus');
    }

    public function testLesEssaisRepetesSontFreines(): void
    {
        $uid   = $this->creerCompte();
        $jeton = $this->jeton($uid);

        // Cinq essais faux par compte en quinze minutes, puis 429, même avec
        // le bon mot de passe : un jeton volé ne sert pas à en deviner un.
        for ($i = 0; $i < 5; $i++) {
            [$statut] = $this->appeler('POST', 'supprimer_compte.php', $jeton, ['mot_de_passe' => "faux-$i"]);
            $this->assertSame(403, $statut);
        }
        [$statut, $json] = $this->appeler('POST', 'supprimer_compte.php', $jeton, ['mot_de_passe' => 'motdepasse1']);

        $this->assertSame(429, $statut);
        $this->assertSame('trop_de_tentatives', $json['code']);
        $this->assertSame('etudiant', $this->valeur('SELECT type FROM users WHERE id = ?', [$uid]));
    }

    public function testUnEtudiantSupprimeSonCompteEtPerdSonAcces(): void
    {
        $uid   = $this->creerCompte();
        $jeton = $this->jeton($uid);
        $email = (string) $this->valeur('SELECT email FROM users WHERE id = ?', [$uid]);

        [$statut, $json] = $this->appeler('POST', 'supprimer_compte.php', $jeton, ['mot_de_passe' => 'motdepasse1']);

        $this->assertSame(200, $statut);
        $this->assertSame(['success' => true, 'supprime' => true], $json);

        $ligne = $this->pdo->query("SELECT type, email FROM users WHERE id = $uid")->fetch();
        $this->assertSame('supprime', $ligne['type']);
        $this->assertNotSame($email, $ligne['email'], "l'adresse ne doit plus figurer");

        [$statut, $json] = $this->appeler('GET', 'wallet.php', $jeton);
        $this->assertSame(401, $statut, 'le jeton du compte supprimé ne doit plus rien ouvrir');
        $this->assertSame('jeton_invalide', $json['code']);
    }

    public function testUnPartenaireSansAbonnementSupprimeSonCompteEtSonLieu(): void
    {
        $uid  = $this->creerCompte('partenaire');
        $etab = $this->creerEtablissement($uid);
        $this->creerEvenement($etab, 'DATE_ADD(NOW(), INTERVAL 2 DAY)');

        [$statut, $json] = $this->appeler('POST', 'supprimer_compte.php', $this->jeton($uid), ['mot_de_passe' => 'motdepasse1']);

        $this->assertSame(200, $statut);
        $this->assertTrue($json['supprime']);
        $this->assertSame(0, (int) $this->valeur('SELECT COUNT(*) FROM etablissements WHERE id = ?', [$etab]));
        $this->assertSame(0, (int) $this->valeur('SELECT COUNT(*) FROM evenements WHERE etablissement_id = ?', [$etab]));
        $this->assertSame(0, (int) $this->valeur('SELECT COUNT(*) FROM api_tokens WHERE user_id = ?', [$uid]));
    }

    public function testUnAdministrateurNeSeSupprimePasDepuisLeTelephone(): void
    {
        $uid = $this->creerCompte('admin');
        // Un jeton d'administrateur ne vaut rien sans double authentification.
        $this->pdo->prepare("INSERT INTO totp_comptes (user_id, secret) VALUES (?, 'JBSWY3DPEHPK3PXP')")->execute([$uid]);

        [$statut, $json] = $this->appeler('POST', 'supprimer_compte.php', $this->jeton($uid), ['mot_de_passe' => 'motdepasse1']);

        $this->assertSame(403, $statut);
        $this->assertSame('type_non_supprimable', $json['code']);
        $this->assertSame('admin', $this->valeur('SELECT type FROM users WHERE id = ?', [$uid]));
    }
}

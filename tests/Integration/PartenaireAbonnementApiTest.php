<?php

declare(strict_types=1);

namespace Tests\Integration;

/**
 * api/v1/partenaire_abonnement.php, appelé comme l'application.
 *
 * L'enjeu est commercial et réglementaire : l'application montre la formule
 * et ce qu'elle comprend, mais ne vend rien (règles Apple 3.1.1 et Google
 * Play Billing). La souscription se fait sur le site, par Stripe.
 */
final class PartenaireAbonnementApiTest extends ApiHttpTestCase
{
    public function testUnEtudiantNAPasAccesALaFormule(): void
    {
        [$statut, $json] = $this->appeler('GET', 'partenaire_abonnement.php', $this->jeton($this->creerCompte()));

        $this->assertSame(403, $statut);
        $this->assertSame('role', $json['code']);
    }

    public function testUnPartenaireSansLieuRecoitUneErreurClaire(): void
    {
        [$statut, $json] = $this->appeler('GET', 'partenaire_abonnement.php', $this->jeton($this->creerCompte('partenaire')));

        $this->assertSame(404, $statut);
        $this->assertSame('etablissement_absent', $json['code']);
    }

    public function testOnNeSouscritPasDepuisLApplication(): void
    {
        $uid  = $this->creerCompte('partenaire');
        $etab = $this->creerEtablissement($uid);

        [$statut, $json] = $this->appeler('POST', 'partenaire_abonnement.php', $this->jeton($uid), ['offre' => 'essentiel']);

        $this->assertSame(403, $statut);
        $this->assertSame('souscription_hors_app', $json['code']);
        // Refus neutre : ni lien vers le paiement, ni prix.
        $this->assertDoesNotMatchRegularExpression('/https?:|€|\d+[.,]\d{2}/u', (string) $json['message']);
        $this->assertSame(0, (int) $this->valeur('SELECT COUNT(*) FROM crm_clients WHERE etablissement_id = ?', [$etab]));
    }

    public function testUnBarSansFormuleVoitLesFormulesDeSortie(): void
    {
        $uid = $this->creerCompte('partenaire');
        $this->creerEtablissement($uid, 'bar');

        [$statut, $json] = $this->appeler('GET', 'partenaire_abonnement.php', $this->jeton($uid));

        $this->assertSame(200, $statut);
        $this->assertNull($json['client']);
        $this->assertFalse($json['est_club']);
        $this->assertSame('bar', $json['type_compte']);
        $this->assertSame(['requise' => false, 'statut' => 'non_requise', 'valide' => true, 'note' => null], $json['validation']);

        $codes = array_column($json['formules'], 'code');
        $this->assertContains('essentiel', $codes);
        $this->assertContains('premium', $codes);
        $this->assertNotContains('club', $codes, 'la formule Club est réservée aux clubs');
        $this->assertNotContains('bde', $codes);

        $this->assertTrue($json['changement']['possible']);
        $this->assertNull($json['changement']['prochain']);
        $this->assertGreaterThan(0, $json['achats']['evenement_supplementaire']);
        $this->assertNotEmpty($json['achats']['sponsoring']);
    }

    public function testUnClubNeVoitQueLaFormuleClub(): void
    {
        $uid = $this->creerCompte('partenaire');
        $this->creerEtablissement($uid, 'club');

        [$statut, $json] = $this->appeler('GET', 'partenaire_abonnement.php', $this->jeton($uid));

        $this->assertSame(200, $statut);
        $this->assertTrue($json['est_club']);
        $this->assertSame(['club'], array_column($json['formules'], 'code'));
    }

    public function testUnBdeNonValideNePeutRienChoisir(): void
    {
        $uid = $this->creerCompte('partenaire');
        $this->creerEtablissement($uid, 'bde', 'en_attente');

        [$statut, $json] = $this->appeler('GET', 'partenaire_abonnement.php', $this->jeton($uid));

        $this->assertSame(200, $statut);
        $this->assertSame([], $json['formules']);
        $this->assertTrue($json['validation']['requise']);
        $this->assertFalse($json['validation']['valide']);
        $this->assertSame('en_attente', $json['validation']['statut']);
    }

    public function testUnBdeValideVoitSaFormule(): void
    {
        $uid = $this->creerCompte('partenaire');
        $this->creerEtablissement($uid, 'bde', 'validee');

        [, $json] = $this->appeler('GET', 'partenaire_abonnement.php', $this->jeton($uid));

        $this->assertTrue($json['validation']['valide']);
        $this->assertSame(['bde'], array_column($json['formules'], 'code'));
    }

    public function testLaFormuleEnCoursEtLeChangementMensuel(): void
    {
        $uid  = $this->creerCompte('partenaire');
        $etab = $this->creerEtablissement($uid, 'bar');
        $this->pdo->prepare(
            "INSERT INTO crm_clients (etablissement_id, nom, categorie, statut, offre, mrr, offre_changee_le)
             VALUES (?, 'Lieu d essai', 'bar', 'actif', 'essentiel', 49.99, CURDATE())"
        )->execute([$etab]);

        [$statut, $json] = $this->appeler('GET', 'partenaire_abonnement.php', $this->jeton($uid));

        $this->assertSame(200, $statut);
        $this->assertSame('essentiel', $json['client']['offre']);
        $this->assertSame('Essentiel', $json['client']['offre_libelle']);
        $this->assertSame(49.99, $json['client']['mrr']);
        $this->assertSame('actif', $json['client']['statut']);

        // Déjà changée ce mois-ci : prochain changement le 1er du mois suivant.
        $this->assertFalse($json['changement']['possible']);
        $this->assertSame(date('Y-m-d', (int) strtotime('first day of next month')), $json['changement']['prochain']);
    }

    public function testUnChangementDUnMoisPasseNeBloquePlus(): void
    {
        $uid  = $this->creerCompte('partenaire');
        $etab = $this->creerEtablissement($uid, 'bar');
        $this->pdo->prepare(
            "INSERT INTO crm_clients (etablissement_id, nom, categorie, statut, offre, mrr, offre_changee_le)
             VALUES (?, 'Lieu d essai', 'bar', 'actif', 'premium', 69.99, DATE_SUB(CURDATE(), INTERVAL 40 DAY))"
        )->execute([$etab]);

        [, $json] = $this->appeler('GET', 'partenaire_abonnement.php', $this->jeton($uid));

        $this->assertTrue($json['changement']['possible']);
        $this->assertNull($json['changement']['prochain']);
    }
}

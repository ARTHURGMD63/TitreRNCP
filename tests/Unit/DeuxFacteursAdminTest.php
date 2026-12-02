<?php

declare(strict_types=1);

namespace Tests\Unit;

use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Double authentification obligatoire des administrateurs (audit MET-2, AUTH-7).
 *
 * Avant : opt-in par compte. Un administrateur sans secret TOTP se
 * connectait avec son seul mot de passe, et un jeton ouvert avant
 * l'activation restait valable indéfiniment (durée glissante).
 *
 * Vérifié en conditions réelles sur base jetable : connexion admin sans 2FA
 * → 403 totp_non_active ; ancien jeton admin → 401 ; pont jeton → session
 * refusé ; après activation, code TOTP → jeton valable, session web ouverte ;
 * rejeu du même code → refusé ; comptes étudiants inchangés.
 */
final class DeuxFacteursAdminTest extends TestCase
{
    private PDO $pdo;

    protected function setUp(): void
    {
        require_once __DIR__ . '/../../includes/totp.php';
        $this->pdo = new PDO('sqlite::memory:');
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->pdo->exec('CREATE TABLE totp_comptes (user_id INTEGER PRIMARY KEY, secret TEXT, dernier_pas INTEGER NOT NULL DEFAULT 0, codes_secours TEXT NULL)');
    }

    private function source(string $chemin): string
    {
        return (string) file_get_contents(__DIR__ . '/../../' . $chemin);
    }

    public function testUnAdministrateurSansSecretEstRefuse(): void
    {
        $this->assertTrue(totpManquant($this->pdo, ['id' => 1, 'type' => 'admin']));

        $this->pdo->exec("INSERT INTO totp_comptes (user_id, secret) VALUES (1, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')");
        $this->assertFalse(totpManquant($this->pdo, ['id' => 1, 'type' => 'admin']));
    }

    public function testLesAutresComptesNeSontPasConcernes(): void
    {
        foreach (['etudiant', 'partenaire', 'supprime'] as $type) {
            $this->assertFalse(totpManquant($this->pdo, ['id' => 2, 'type' => $type]), $type);
        }
    }

    public function testUnMemeCodeNeSertQuUneFoisMemeEnConcurrence(): void
    {
        $secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
        $this->pdo->exec("INSERT INTO totp_comptes (user_id, secret, dernier_pas) VALUES (1, '$secret', 0)");
        $code = totpCode($secret, intdiv(time(), TOTP_PERIODE));

        $this->assertTrue(totpAccepterConnexion($this->pdo, 1, $code));
        // Seconde connexion avec le même code : l'UPDATE conditionnel échoue.
        $this->assertFalse(totpAccepterConnexion($this->pdo, 1, $code));
    }

    public function testUnCodeDeSecoursNeSertQuUneFois(): void
    {
        $empreinte = totpEmpreinteSecours('abcd-1234');
        $this->pdo->prepare('INSERT INTO totp_comptes (user_id, secret, codes_secours) VALUES (1, ?, ?)')
            ->execute(['GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', json_encode([$empreinte])]);

        $this->assertTrue(totpAccepterConnexion($this->pdo, 1, 'ABCD-1234'));
        $this->assertFalse(totpAccepterConnexion($this->pdo, 1, 'ABCD-1234'));
    }

    public function testLaConnexionApiRefuseUnAdministrateurSansDeuxFacteurs(): void
    {
        $login = $this->source('api/v1/login.php');
        $garde = strpos($login, 'totpManquant(');
        $this->assertNotFalse($garde);
        $this->assertLessThan(strpos($login, 'apiCreerJeton('), $garde);
        $this->assertStringNotContainsString("=== 'admin' && totpActif(", $login, 'retour de l’opt-in');
    }

    public function testLaConnexionWebRefuseUnAdministrateurSansDeuxFacteurs(): void
    {
        $login = $this->source('auth/login.php');
        $this->assertStringContainsString('totpManquant($pdo, $user)', $login);
        $this->assertStringNotContainsString("=== 'admin' && totpActif(", $login, 'retour de l’opt-in');
        // La marque n'est posée que dans la branche du code TOTP accepté.
        $this->assertSame(1, substr_count($login, "\$_SESSION['deux_facteurs'] = true"));
    }

    public function testLesJetonsEtLePontRefusentUnAdministrateurSansDeuxFacteurs(): void
    {
        $api = $this->source('includes/api.php');
        $this->assertGreaterThanOrEqual(2, substr_count($api, 'totpManquant($pdo,'), 'apiUtilisateur() et apiSessionDepuisJeton()');
    }

    public function testToutesLesGardesAdministrateurExigentLaMarque(): void
    {
        $this->assertStringContainsString('sessionAdminValide()', $this->source('includes/auth_check.php'));
        foreach (glob(__DIR__ . '/../../api/admin_*.php') ?: [] as $fichier) {
            $code = (string) file_get_contents($fichier);
            $this->assertStringContainsString('sessionAdminValide()', $code, basename($fichier));
            $this->assertDoesNotMatchRegularExpression("/user_type'\\]\\s*!==\\s*'admin'/", $code, basename($fichier));
        }
    }

    public function testLaSessionAdministrateurSansMarqueNEstPasValide(): void
    {
        require_once __DIR__ . '/../../includes/auth_check.php';
        $avant = $_SESSION ?? [];
        try {
            $_SESSION = ['user_id' => 1, 'user_type' => 'admin'];
            $this->assertFalse(sessionAdminValide());
            $_SESSION['deux_facteurs'] = true;
            $this->assertTrue(sessionAdminValide());
            $_SESSION = ['user_id' => 2, 'user_type' => 'partenaire', 'deux_facteurs' => true];
            $this->assertFalse(sessionAdminValide());
        } finally {
            $_SESSION = $avant;
        }
    }

    public function testActiverLaDeuxFacteursRevoqueLesJetons(): void
    {
        $this->assertStringContainsString('DELETE FROM api_tokens WHERE user_id = ?', $this->source('outils/activer_2fa.php'));
    }
}

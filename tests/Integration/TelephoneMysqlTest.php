<?php

declare(strict_types=1);

namespace Tests\Integration;

use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Codes SMS de vérification du numéro (v43), joués contre MySQL/MariaDB :
 * ces fonctions parlent MySQL (DATE_ADD … INTERVAL). Même réglage que
 * CompteMysqlTest (TEST_MYSQL_DSN, schéma db_setup.sql déjà posé).
 */
final class TelephoneMysqlTest extends TestCase
{
    private PDO $pdo;

    private const NUMERO = '+33699999901';

    protected function setUp(): void
    {
        $dsn = getenv('TEST_MYSQL_DSN');
        if (!is_string($dsn) || $dsn === '') {
            $this->markTestSkipped('TEST_MYSQL_DSN absent : test joué contre MySQL en intégration continue.');
        }

        $this->pdo = new PDO($dsn, (string) getenv('TEST_MYSQL_USER'), (string) getenv('TEST_MYSQL_PASS'), [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);

        require_once __DIR__ . '/../../includes/telephone.php';
        $this->nettoyer();
    }

    protected function tearDown(): void
    {
        if (isset($this->pdo)) {
            $this->nettoyer();
        }
    }

    private function nettoyer(): void
    {
        $this->pdo->prepare('DELETE FROM verifications_telephone WHERE telephone = ?')->execute([self::NUMERO]);
        $this->pdo->prepare('DELETE FROM users WHERE telephone = ?')->execute([self::NUMERO]);
    }

    public function testLeBonCodeEstAccepteSansEtreConsomme(): void
    {
        $code = telephoneCodeDemander($this->pdo, self::NUMERO);
        $this->assertIsString($code);
        $this->assertMatchesRegularExpression('/^\d{6}$/', $code);

        $this->assertTrue(telephoneCodeVerifier($this->pdo, self::NUMERO, $code));
        // Toujours valable : l'inscription peut encore échouer après la vérification.
        $this->assertTrue(telephoneCodeVerifier($this->pdo, self::NUMERO, $code));

        telephoneCodeConsommer($this->pdo, self::NUMERO);
        $this->assertFalse(telephoneCodeVerifier($this->pdo, self::NUMERO, $code));
    }

    public function testUnSecondCodeAvantUneMinuteEstRefuse(): void
    {
        $this->assertNotNull(telephoneCodeDemander($this->pdo, self::NUMERO));
        $this->assertNull(telephoneCodeDemander($this->pdo, self::NUMERO));
    }

    public function testCinqErreursDetruisentLeCode(): void
    {
        $code = (string) telephoneCodeDemander($this->pdo, self::NUMERO);
        $faux = $code === '000000' ? '111111' : '000000';

        for ($i = 0; $i < TELEPHONE_CODE_ESSAIS_MAX; $i++) {
            $this->assertFalse(telephoneCodeVerifier($this->pdo, self::NUMERO, $faux));
        }
        // Le bon code ne passe plus : il faut en redemander un.
        $this->assertFalse(telephoneCodeVerifier($this->pdo, self::NUMERO, $code));
    }

    public function testUnCodeExpireEstRefuse(): void
    {
        $code = (string) telephoneCodeDemander($this->pdo, self::NUMERO);
        $this->pdo->prepare('UPDATE verifications_telephone SET expire_le = DATE_SUB(NOW(), INTERVAL 1 MINUTE) WHERE telephone = ?')
            ->execute([self::NUMERO]);

        $this->assertFalse(telephoneCodeVerifier($this->pdo, self::NUMERO, $code));
    }

    public function testUnNumeroNeSertQuAUnCompte(): void
    {
        $this->assertFalse(telephonePris($this->pdo, self::NUMERO));

        $this->pdo->prepare("INSERT INTO users (nom, prenom, email, telephone, password, type) VALUES ('T', 'T', ?, ?, 'x', 'etudiant')")
            ->execute(['tel-' . bin2hex(random_bytes(4)) . '@test.invalid', self::NUMERO]);
        $id = (int) $this->pdo->lastInsertId();

        $this->assertTrue(telephonePris($this->pdo, self::NUMERO));
        $this->assertFalse(telephonePris($this->pdo, self::NUMERO, $id), 'son propre numéro ne compte pas');

        $this->expectException(\PDOException::class);
        $this->pdo->prepare("INSERT INTO users (nom, prenom, email, telephone, password, type) VALUES ('U', 'U', ?, ?, 'x', 'etudiant')")
            ->execute(['tel-' . bin2hex(random_bytes(4)) . '@test.invalid', self::NUMERO]);
    }

    public function testLePlafondQuotidienGlobalCoupeLesEnvois(): void
    {
        require_once __DIR__ . '/../../includes/security.php';
        $avant = getenv('SMS_PLAFOND_JOUR');
        putenv('SMS_PLAFOND_JOUR=1');
        $this->pdo->exec("DELETE FROM login_attempts WHERE email LIKE '#sms-global:%'");
        try {
            enregistrerTentative($this->pdo, 'sms-global', '*');

            // Plafond atteint : aucun code créé, aucun SMS tenté.
            $this->assertSame(['statut' => 'plafond'], telephoneEnvoyerCode($this->pdo, self::NUMERO));
            $stmt = $this->pdo->prepare('SELECT COUNT(*) FROM verifications_telephone WHERE telephone = ?');
            $stmt->execute([self::NUMERO]);
            $this->assertSame(0, (int) $stmt->fetchColumn());
        } finally {
            $this->pdo->exec("DELETE FROM login_attempts WHERE email LIKE '#sms-global:%'");
            putenv($avant === false ? 'SMS_PLAFOND_JOUR' : 'SMS_PLAFOND_JOUR=' . $avant);
        }
    }

    /**
     * Une soirée de lancement : des centaines de personnes derrière le Wi-Fi
     * de la salle, donc une seule adresse IP. Ni l'inscription ni les codes
     * SMS ne doivent les bloquer ; la limite par numéro, elle, reste.
     */
    public function testUneFouleDerriereUneSeuleAdresseNEstPasBloquee(): void
    {
        require_once __DIR__ . '/../../includes/security.php';
        $ip = '203.0.113.77';
        $this->pdo->prepare('DELETE FROM login_attempts WHERE ip = ?')->execute([$ip]);
        try {
            for ($n = 0; $n < 100; $n++) {
                $numero = sprintf('+3369%07d', 5000000 + $n);
                $this->assertFalse(telephoneLimiteSmsAtteinte($this->pdo, $ip, $numero), "code SMS n°$n refusé");
                enregistrerTentative($this->pdo, 'sms', $ip, $numero);
                $this->assertFalse(inscriptionLimiteAtteinte($this->pdo, $ip), "inscription n°$n refusée");
                enregistrerTentative($this->pdo, 'inscription', $ip);
            }

            // Un même numéro reste limité à trois codes par heure.
            $numero = '+33695000000';
            enregistrerTentative($this->pdo, 'sms', $ip, $numero);
            enregistrerTentative($this->pdo, 'sms', $ip, $numero);
            $this->assertTrue(telephoneLimiteSmsAtteinte($this->pdo, $ip, $numero));
        } finally {
            $this->pdo->prepare('DELETE FROM login_attempts WHERE ip = ?')->execute([$ip]);
        }
    }

    public function testLesSeuilsParAdresseSeReglent(): void
    {
        require_once __DIR__ . '/../../includes/security.php';
        $ip = '203.0.113.78';
        $avant = [getenv('SMS_MAX_PAR_IP'), getenv('INSCRIPTION_MAX_PAR_IP')];
        putenv('SMS_MAX_PAR_IP=2');
        putenv('INSCRIPTION_MAX_PAR_IP=2');
        $this->pdo->prepare('DELETE FROM login_attempts WHERE ip = ?')->execute([$ip]);
        try {
            enregistrerTentative($this->pdo, 'sms', $ip, '+33695100001');
            enregistrerTentative($this->pdo, 'sms', $ip, '+33695100002');
            $this->assertTrue(telephoneLimiteSmsAtteinte($this->pdo, $ip, '+33695100003'));
            enregistrerTentative($this->pdo, 'inscription', $ip);
            enregistrerTentative($this->pdo, 'inscription', $ip);
            $this->assertTrue(inscriptionLimiteAtteinte($this->pdo, $ip));

            // 0 retire le seuil par adresse.
            putenv('SMS_MAX_PAR_IP=0');
            putenv('INSCRIPTION_MAX_PAR_IP=0');
            $this->assertFalse(telephoneLimiteSmsAtteinte($this->pdo, $ip, '+33695100003'));
            $this->assertFalse(inscriptionLimiteAtteinte($this->pdo, $ip));
        } finally {
            $this->pdo->prepare('DELETE FROM login_attempts WHERE ip = ?')->execute([$ip]);
            putenv($avant[0] === false ? 'SMS_MAX_PAR_IP' : 'SMS_MAX_PAR_IP=' . $avant[0]);
            putenv($avant[1] === false ? 'INSCRIPTION_MAX_PAR_IP' : 'INSCRIPTION_MAX_PAR_IP=' . $avant[1]);
        }
    }
}

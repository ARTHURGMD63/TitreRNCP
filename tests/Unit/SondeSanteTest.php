<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/** Audit INF-16 : la sonde publique est légère et bornée par nginx. */
final class SondeSanteTest extends TestCase
{
    public function testLaSondeNeParcourtPasLaTable(): void
    {
        $racine = dirname(__DIR__, 2);
        $sante  = (string) file_get_contents($racine . '/includes/sante.php');
        $this->assertStringContainsString("SELECT 1 FROM users LIMIT 1", $sante);
        $this->assertStringNotContainsString('SELECT COUNT(*) FROM users', $sante);

        $nginx = (string) file_get_contents($racine . '/deploy/nginx/outsee.conf');
        $this->assertMatchesRegularExpression('/location = \/sante\.php \{\s*limit_req zone=outsee_sante/', $nginx);
    }

    /** Une base neuve, sans aucun compte, n'est pas une base en panne. */
    public function testUneBaseSansCompteEstEnBonneSante(): void
    {
        require_once dirname(__DIR__, 2) . '/includes/sante.php';
        $pdo = new \PDO('sqlite::memory:', null, null, [\PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION]);
        $pdo->exec('CREATE TABLE users (id INTEGER PRIMARY KEY)');

        $this->assertTrue(santeBase($pdo));
    }

    public function testUneTableAbsenteEstUnePanne(): void
    {
        require_once dirname(__DIR__, 2) . '/includes/sante.php';
        $pdo = new \PDO('sqlite::memory:', null, null, [\PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION]);

        $this->assertFalse(santeBase($pdo));
    }
}

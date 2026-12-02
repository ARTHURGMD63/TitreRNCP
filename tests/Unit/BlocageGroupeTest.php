<?php

declare(strict_types=1);

namespace Tests\Unit;

use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Audit IDOR-3 : un blocage tient envers tous les membres d'une partie ou
 * d'un squad, pas seulement envers l'organisateur.
 */
final class BlocageGroupeTest extends TestCase
{
    private static function racine(): string
    {
        return dirname(__DIR__, 2);
    }

    public static function setUpBeforeClass(): void
    {
        require_once self::racine() . '/includes/social.php';
    }

    public function testBlocageDansLesDeuxSens(): void
    {
        $pdo = new PDO('sqlite::memory:');
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->exec('CREATE TABLE user_blocks (blocker_id INTEGER, blocked_id INTEGER)');
        $pdo->exec('INSERT INTO user_blocks VALUES (3, 2), (2, 5)');

        $this->assertTrue(blocageAvecUnMembre($pdo, 2, [1, 3]), 'bloqué par un membre');
        $this->assertTrue(blocageAvecUnMembre($pdo, 2, [5]), 'a bloqué un membre');
        $this->assertFalse(blocageAvecUnMembre($pdo, 2, [1, 4]));
        $this->assertFalse(blocageAvecUnMembre($pdo, 2, []));
        $this->assertFalse(blocageAvecUnMembre($pdo, 2, [2]), 'soi-même ne compte pas');
    }

    /** @return array<string, array{string}> */
    public static function entrees(): array
    {
        return [
            'partie (mobile)'        => ['api/v1/sport_creneau.php'],
            'squad (site et mobile)' => ['api/rejoindre_squad.php'],
            'invitation acceptée'    => ['api/inviter.php'],
        ];
    }

    /** @dataProvider entrees */
    public function testChaqueEntreeVerifieLesMembres(string $fichier): void
    {
        $source = (string) file_get_contents(self::racine() . '/' . $fichier);
        $this->assertStringContainsString('blocageAvecUnMembre(', $source);
    }

    public function testLaListeDesJoueursMasqueLesBloques(): void
    {
        $source = (string) file_get_contents(self::racine() . '/includes/creneaux.php');
        $this->assertMatchesRegularExpression('/function apiCreneaux[\s\S]*blockedIds\(\$pdo, \$uid\)/', $source);
    }
}

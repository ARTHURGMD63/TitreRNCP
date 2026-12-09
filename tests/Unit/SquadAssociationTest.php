<?php

declare(strict_types=1);

namespace Tests\Unit;

use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Audit IDOR-2 : le squad « créé par une association », visible de tous,
 * est réservé aux comptes marqués par un administrateur (v45). La case de
 * l'application n'est qu'un souhait que le serveur vérifie.
 */
final class SquadAssociationTest extends TestCase
{
    private static function racine(): string
    {
        return dirname(__DIR__, 2);
    }

    public static function setUpBeforeClass(): void
    {
        require_once self::racine() . '/includes/sports.php';
    }

    private function base(): PDO
    {
        $pdo = new PDO('sqlite::memory:');
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->exec("CREATE TABLE users (id INTEGER PRIMARY KEY, type TEXT, association_verifiee INTEGER NOT NULL DEFAULT 0)");
        $pdo->exec("INSERT INTO users VALUES (1, 'etudiant', 0), (2, 'etudiant', 1), (3, 'partenaire', 1)");
        return $pdo;
    }

    public function testSeulUnEtudiantMarqueEstUneAssociation(): void
    {
        $pdo = $this->base();
        $this->assertFalse(associationVerifiee($pdo, 1));
        $this->assertTrue(associationVerifiee($pdo, 2));
        $this->assertFalse(associationVerifiee($pdo, 3), 'un compte non étudiant ne publie pas de squad association');
        $this->assertFalse(associationVerifiee($pdo, 99));
    }

    public function testUneBaseSansLaColonneRefuse(): void
    {
        $pdo = new PDO('sqlite::memory:');
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->exec("CREATE TABLE users (id INTEGER PRIMARY KEY, type TEXT)");
        $this->assertFalse(associationVerifiee($pdo, 1));
    }

    /** @return array<string, array{string}> */
    public static function pointsDeCreation(): array
    {
        return [
            'api mobile' => ['api/v1/sport_squad.php'],
            'api web'    => ['api/create_squad.php'],
        ];
    }

    /** @dataProvider pointsDeCreation */
    public function testLaCaseDuClientNeSuffitPas(string $fichier): void
    {
        $source = (string) file_get_contents(self::racine() . '/' . $fichier);
        $this->assertMatchesRegularExpression(
            "/\\\$association\s*=\s*!empty\([^;]*cree_par_association[^;]*associationVerifiee\(/",
            $source,
            "$fichier doit croiser la case avec associationVerifiee()"
        );
    }

    public function testLaMigrationEstDeclareePartout(): void
    {
        $v45 = (string) file_get_contents(self::racine() . '/migrations/db_migrations_v45.sql');
        $this->assertStringContainsString('association_verifiee', $v45);
        foreach (['db_setup.sql', 'install_mutualise.sql'] as $schema) {
            $sql = (string) file_get_contents(self::racine() . '/' . $schema);
            $this->assertStringContainsString('association_verifiee', $sql, $schema);
            $this->assertStringContainsString("('v45')", $sql, $schema);
        }
    }
}

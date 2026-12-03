<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/** Audit ENT-4 : le numéro de page lu dans l'URL est toujours borné. */
final class NumeroPageTest extends TestCase
{
    public static function setUpBeforeClass(): void
    {
        require_once dirname(__DIR__, 2) . '/includes/config.php';
    }

    public function testBornes(): void
    {
        $this->assertSame(1, numeroPage(null));
        $this->assertSame(1, numeroPage(''));
        $this->assertSame(1, numeroPage('abc'));
        $this->assertSame(1, numeroPage('-5'));
        $this->assertSame(1, numeroPage('0'));
        $this->assertSame(1, numeroPage(['2']));
        $this->assertSame(1, numeroPage('99999999999999999999'));
        $this->assertSame(3, numeroPage('3'));
        $this->assertSame(100, numeroPage('250', 100));
    }

    /** @return array<string, array{string}> */
    public static function lecteurs(): array
    {
        return [
            'abonnements'        => ['api/v1/abonnements.php'],
            'admin api'          => ['api/v1/admin_utilisateurs.php'],
            'admin web'          => ['admin/utilisateurs.php'],
            'culture'            => ['includes/culture.php'],
        ];
    }

    /** @dataProvider lecteurs */
    public function testChaqueListeUtiliseLaBorne(string $fichier): void
    {
        $source = (string) file_get_contents(dirname(__DIR__, 2) . '/' . $fichier);
        $this->assertStringContainsString('numeroPage(', $source);
        $this->assertDoesNotMatchRegularExpression("/max\(1, \(int\) \(\\\$_?(GET|get)\['pe?'\]/", $source);
    }
}

<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/../../includes/hub.php';

/**
 * Le classement du fil, fait en PHP depuis que la liste des soirées ouvertes
 * est mise en cache : les clés de hubFilCandidat() doivent ranger les
 * soirées exactement comme l'ancien ORDER BY.
 */
final class FilClassementTest extends TestCase
{
    /** @param int|null ...$drapeaux en cours, sponsorisé, top, flash */
    private static function ligne(int $id, string $date, ?int ...$drapeaux): array
    {
        [$c, $s, $t, $f] = $drapeaux + [0, 0, 0, 0];

        return ['id' => $id, 'etab_id' => 1, 'k_en_cours' => $c, 'k_sponso' => $s, 'k_top' => $t, 'k_flash' => $f, 'k_date' => $date];
    }

    /** @param list<array<string,mixed>> $lignes @return list<int> */
    private static function classer(array $lignes, int $cle = 2): array
    {
        $ordre = array_column(array_map('hubFilCandidat', $lignes), $cle, 0);
        asort($ordre, SORT_STRING);

        return array_keys($ordre);
    }

    public function testLOrdreEstCeluiDuFil(): void
    {
        $lignes = [
            self::ligne(1, '2026-12-20 22:00:00'),
            self::ligne(2, '2026-12-19 22:00:00', 0, 0, 0, 1),           // flash
            self::ligne(3, '2026-12-25 22:00:00', 0, 1, null, 0),        // sponsorisé sans formule
            self::ligne(4, '2026-12-26 22:00:00', 0, 1, 1, 0),           // Top du fil
            self::ligne(5, '2026-12-11 20:00:00', 1, 0, 0, 0),           // en cours
            self::ligne(6, '2026-12-24 22:00:00', 0, 1, 0, 0),           // sponsorisé, autre formule
            self::ligne(7, '2026-12-20 22:00:00'),                       // même date que 1
        ];

        // En cours, Top, sponsorisé (0 avant NULL, comme ORDER BY … DESC),
        // flash, puis la date et l'identifiant.
        $this->assertSame([5, 4, 6, 3, 2, 1, 7], self::classer($lignes));
    }

    public function testLeTriParDateIgnoreLesMisesEnAvant(): void
    {
        $lignes = [
            self::ligne(10, '2026-12-20 22:00:00', 1, 1, 1, 1),
            self::ligne(9, '2026-12-20 22:00:00'),
            self::ligne(11, '2026-12-18 22:00:00'),
        ];

        $this->assertSame([11, 9, 10], self::classer($lignes, 3));
    }

    public function testUnGrandIdentifiantNePasseJamaisDevantUnPetit(): void
    {
        $lignes = [self::ligne(100, '2026-12-20 22:00:00'), self::ligne(99, '2026-12-20 22:00:00')];

        $this->assertSame([99, 100], self::classer($lignes));
    }
}

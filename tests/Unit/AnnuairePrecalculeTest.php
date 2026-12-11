<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/../../includes/hub.php';

/**
 * L'annuaire classé en PHP compare écoles et intérêts comme la collation de
 * la base (sans casse ni accent) : sinon « UCA » et « uca » cesseraient
 * d'être la même école pour les suggestions.
 */
final class AnnuairePrecalculeTest extends TestCase
{
    public function testLesTextesSeComparentSansCasseNiAccent(): void
    {
        $this->assertSame(hubTexteComparable('UCA'), hubTexteComparable(' uca '));
        $this->assertSame(hubTexteComparable('Boîtes'), hubTexteComparable('boites'));
        $this->assertSame(hubTexteComparable('École Centrale'), hubTexteComparable('ecole centrale'));
        $this->assertNotSame(hubTexteComparable('Bars'), hubTexteComparable('Boîtes'));
    }
}

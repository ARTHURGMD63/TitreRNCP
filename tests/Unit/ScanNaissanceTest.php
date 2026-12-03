<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * Audit IDOR-8 : validée par son identifiant (sans le QR), une inscription
 * ne livre que l'âge, pas la date de naissance exacte.
 */
final class ScanNaissanceTest extends TestCase
{
    public function testLaDateNePartQuAuScanDuQr(): void
    {
        $source = (string) file_get_contents(dirname(__DIR__, 2) . '/api/v1/partenaire_scan.php');
        $this->assertStringContainsString("'date_naissance' => \$inscriptionId ? null : \$naissance,", $source);
    }
}

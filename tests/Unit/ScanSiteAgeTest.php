<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/** Audit MET-4 : le scan depuis le site contrôle l'âge minimum, comme l'application. */
final class ScanSiteAgeTest extends TestCase
{
    public function testLeScanDuSiteRefuseSousLAge(): void
    {
        $source = (string) file_get_contents(dirname(__DIR__, 2) . '/partenaire/api_scan.php');
        $controle = strpos($source, 'ageMinimumAtteint(');
        $ecriture = strpos($source, "UPDATE inscriptions SET statut = 'checkin'");
        $this->assertNotFalse($controle);
        $this->assertNotFalse($ecriture);
        $this->assertLessThan($ecriture, $controle, "le contrôle précède l'enregistrement de l'entrée");
        $this->assertStringContainsString('e.age_minimum', $source);
        $this->assertStringContainsString('u.date_naissance', $source);
    }
}

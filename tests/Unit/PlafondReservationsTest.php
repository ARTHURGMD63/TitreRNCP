<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * Audit IDOR-4 : le plafond de terrains réservés se compte sous le verrou du
 * compte, sans quoi deux réservations de créneaux différents passent ensemble.
 */
final class PlafondReservationsTest extends TestCase
{
    public function testLeCompteEstVerrouilleAvantLeComptage(): void
    {
        $source = (string) file_get_contents(dirname(__DIR__, 2) . '/api/v1/sport_creneau.php');
        $verrou = strpos($source, "SELECT id FROM users WHERE id = ? FOR UPDATE");
        $compte = strpos($source, "SELECT COUNT(*) FROM creneaux WHERE organisateur_id = ?");
        $this->assertNotFalse($verrou);
        $this->assertNotFalse($compte);
        $this->assertLessThan($compte, $verrou);
    }
}

<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * Audit MET-5 : l'offre flash et la mise en avant offerte du mois se
 * relisent sous le verrou de l'établissement, au moment d'écrire.
 */
final class OffreDuMoisVerrouTest extends TestCase
{
    public function testRelectureSousLeVerrou(): void
    {
        $source = (string) file_get_contents(dirname(__DIR__, 2) . '/includes/evenement_pro.php');
        $debut  = strpos($source, 'function ecrireEvenementPro(');
        $this->assertNotFalse($debut);
        $corps  = substr($source, $debut);
        $verrou = strpos($corps, 'verrouillerEtablissement($pdo, $etabId)');
        $flash  = strpos($corps, 'flashDisponible(');
        $sponso = strpos($corps, 'resoudreSponsoring(');
        $insert = strpos($corps, 'INSERT INTO evenements');
        foreach ([$verrou, $flash, $sponso, $insert] as $position) {
            $this->assertNotFalse($position);
        }
        $this->assertLessThan($flash, $verrou);
        $this->assertLessThan($insert, $flash);
        $this->assertLessThan($insert, $sponso);
    }
}

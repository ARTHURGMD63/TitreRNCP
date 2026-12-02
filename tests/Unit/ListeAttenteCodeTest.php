<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/** Audit MET-7 : une adresse déjà inscrite ne fait pas renvoyer son code de parrainage. */
final class ListeAttenteCodeTest extends TestCase
{
    public function testLeStatutNePartQuAUneNouvelleInscription(): void
    {
        $source = (string) file_get_contents(dirname(__DIR__, 2) . '/api/liste_attente.php');
        $garde  = strpos($source, 'if (!$nouveau)');
        $statut = strpos($source, 'statutListeAttente(');
        $this->assertNotFalse($garde);
        $this->assertNotFalse($statut);
        $this->assertLessThan($statut, $garde);
    }
}

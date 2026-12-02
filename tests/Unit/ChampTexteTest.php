<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/** Audit ENT-5 : un champ envoyé en tableau ne fait plus tomber la page. */
final class ChampTexteTest extends TestCase
{
    public static function setUpBeforeClass(): void
    {
        require_once dirname(__DIR__, 2) . '/includes/config.php';
    }

    public function testNeRendQueDuTexte(): void
    {
        $this->assertSame('a@b.c', champTexte('a@b.c'));
        $this->assertSame('12', champTexte(12));
        $this->assertSame('', champTexte(['x']));
        $this->assertSame('', champTexte(null));
    }

    public function testAucuneLectureBruteSousTrim(): void
    {
        $racine = dirname(__DIR__, 2);
        $fichiers = array_merge(
            glob($racine . '/admin/*.php') ?: [],
            glob($racine . '/auth/*.php') ?: [],
        );
        foreach ($fichiers as $fichier) {
            $source = (string) file_get_contents($fichier);
            $this->assertDoesNotMatchRegularExpression(
                '/trim\(\$_(POST|GET)\[/',
                $source,
                basename($fichier) . ' : passer par champTexte()'
            );
        }
    }

    public function testLeJetonCsrfEstLuCommeTexte(): void
    {
        $source = (string) file_get_contents(dirname(__DIR__, 2) . '/includes/security.php');
        $this->assertStringContainsString("champTexte(\$_POST['csrf_token'] ?? '')", $source);
    }
}

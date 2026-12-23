<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * deploy/exclusions.txt est lu par rsync : un dossier sans « / » initial est
 * écarté à TOUTE profondeur. « vendor/ » privait ainsi la production de
 * assets/vendor/ : ni QR du billet, ni scan par caméra.
 */
final class ExclusionsDeploiementTest extends TestCase
{
    public function testLesBibliothequesDuNavigateurPartentSurLeServeur(): void
    {
        $racine = dirname(__DIR__, 2);
        $lignes = array_map('trim', (array) file($racine . '/deploy/exclusions.txt'));
        $regles = array_filter($lignes, static fn (string $l): bool => $l !== '' && !str_starts_with($l, '#'));

        $this->assertContains('/vendor/', $regles, 'Les dépendances Composer restent écartées.');
        foreach (glob($racine . '/assets/*', GLOB_ONLYDIR) ?: [] as $dossier) {
            $this->assertNotContains(basename($dossier) . '/', $regles, 'assets/' . basename($dossier) . ' serait écarté du serveur.');
        }
    }
}

<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * Audit ENT-3 : le texte d'un plantage d'application vient d'un point
 * d'entrée anonyme ; il ne doit pas devenir le corps de la notification
 * reçue par les administrateurs.
 */
final class AlerteAdminTest extends TestCase
{
    public function testLeCorpsDUnPlantageAppEstFixe(): void
    {
        $source = (string) file_get_contents(dirname(__DIR__, 2) . '/includes/journal_erreurs.php');
        $this->assertMatchesRegularExpression(
            "/\\\$corps\s*=\s*\\\$source === 'app'\s*\?\s*'[^'\$]+'\s*:/",
            $source
        );
    }
}

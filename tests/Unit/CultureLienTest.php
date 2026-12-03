<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/** Audit MOB-5 : le lien d'un événement Culture est une adresse web, à l'entrée comme à la sortie. */
final class CultureLienTest extends TestCase
{
    public static function setUpBeforeClass(): void
    {
        require_once dirname(__DIR__, 2) . '/includes/culture.php';
    }

    public function testSeulsLesLiensWebPassent(): void
    {
        $this->assertTrue(cultureLienSur('https://www.opera-clermont.fr/saison'));
        $this->assertTrue(cultureLienSur('http://exemple.fr'));
        $this->assertFalse(cultureLienSur('intent://scan/#Intent;end'));
        $this->assertFalse(cultureLienSur('javascript:alert(1)'));
        $this->assertFalse(cultureLienSur('https://'));
        $this->assertTrue(cultureLienSur('https://www.théâtre-x.fr/saison'), 'adresse accentuée légitime');
        $this->assertFalse(cultureLienSur('https://user@evil.fr'));
        $this->assertFalse(cultureLienSur("https://exemple.fr/\x07"));
        $this->assertFalse(cultureLienSur('outsee://compte'));
    }
}

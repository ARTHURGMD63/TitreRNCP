<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * Audit MET-8 : le badge « économies » ne compte que les entrées validées,
 * et le prix habituel saisi sur le site est borné comme sur le mobile.
 */
final class EconomiesBadgeTest extends TestCase
{
    public function testLeBadgeNeCompteQueLesCheckins(): void
    {
        $source = (string) file_get_contents(dirname(__DIR__, 2) . '/includes/gamification.php');
        $this->assertMatchesRegularExpression("/FROM economies ec\s+JOIN inscriptions i[\s\S]*i\.statut = 'checkin'/", $source);
    }

    public function testLePrixHabituelEstBorneSurLeSite(): void
    {
        $source = (string) file_get_contents(dirname(__DIR__, 2) . '/includes/evenement_pro.php');
        $this->assertStringContainsString("'prix_normal'   => max(0, min(10000,", $source);
    }
}

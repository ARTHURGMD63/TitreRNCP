<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/** Audit INF-14 : CSP resserrée et Permissions-Policy, dans PHP, nginx et Apache. */
final class EntetesSecuriteTest extends TestCase
{
    public function testLaCspFermeBaseObjetEtFormulaires(): void
    {
        $source = (string) file_get_contents(dirname(__DIR__, 2) . '/includes/security.php');
        foreach (["base-uri 'self'", "object-src 'none'", "form-action 'self' https://checkout.stripe.com https://billing.stripe.com", 'Permissions-Policy: camera=(self)'] as $attendu) {
            $this->assertStringContainsString($attendu, $source);
        }
    }

    public function testNginxEtApacheEnvoientPermissionsPolicy(): void
    {
        $racine = dirname(__DIR__, 2);
        $this->assertStringContainsString('Permissions-Policy', (string) file_get_contents($racine . '/deploy/nginx/outsee-entetes.conf'));
        $this->assertStringContainsString('Permissions-Policy', (string) file_get_contents($racine . '/.htaccess'));
    }
}

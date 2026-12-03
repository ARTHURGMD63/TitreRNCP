<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/** Audit INF-5 : HSTS est envoyé aussi derrière un proxy qui termine TLS. */
final class HstsProxyTest extends TestCase
{
    public function testHstsSuitXForwardedProto(): void
    {
        $source = (string) file_get_contents(dirname(__DIR__, 2) . '/includes/security.php');
        $this->assertMatchesRegularExpression(
            "/HTTP_X_FORWARDED_PROTO'\] \?\? ''\) === 'https'\)\) \{\s*header\('Strict-Transport-Security/",
            $source
        );
    }
}

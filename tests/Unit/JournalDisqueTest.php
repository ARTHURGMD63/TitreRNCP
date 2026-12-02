<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * Audit INF-11 : le journal d'erreurs sur disque ne garde ni la chaîne de
 * requête (jeton de réinitialisation) ni les adresses e-mail en clair.
 */
final class JournalDisqueTest extends TestCase
{
    public function testNiJetonNiEmailSurDisque(): void
    {
        require_once dirname(__DIR__, 2) . '/includes/log.php';
        $fichier = tempnam(sys_get_temp_dir(), 'journal');
        $avant   = [ini_get('error_log'), $_SERVER['REQUEST_URI'] ?? null];
        try {
            ini_set('error_log', $fichier);
            $_SERVER['REQUEST_URI'] = '/auth/reset.php?token=SECRETJETON0123456789';
            logErreur('Envoi impossible pour victime@exemple.fr');
            $ecrit = (string) file_get_contents($fichier);
        } finally {
            ini_set('error_log', (string) $avant[0]);
            if ($avant[1] === null) {
                unset($_SERVER['REQUEST_URI']);
            } else {
                $_SERVER['REQUEST_URI'] = $avant[1];
            }
            @unlink($fichier);
        }
        $this->assertStringContainsString('/auth/reset.php', $ecrit);
        $this->assertStringNotContainsString('SECRETJETON', $ecrit);
        $this->assertStringNotContainsString('victime@exemple.fr', $ecrit);
    }
}

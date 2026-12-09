<?php

declare(strict_types=1);

namespace Tests\Unit;

use PDO;
use PHPUnit\Framework\TestCase;

/** Audit IDOR-5 : chaque action sensible d'un administrateur laisse une trace. */
final class JournalAdminTest extends TestCase
{
    private static function racine(): string
    {
        return dirname(__DIR__, 2);
    }

    public static function setUpBeforeClass(): void
    {
        require_once self::racine() . '/includes/journal_admin.php';
    }

    public function testUneActionEstEcrite(): void
    {
        $pdo = new PDO('sqlite::memory:');
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->exec('CREATE TABLE journal_admin (id INTEGER PRIMARY KEY, admin_id INT, action TEXT, cible_type TEXT, cible_id INT, details TEXT, ip TEXT, cree_le TEXT)');

        journalAdmin($pdo, 16, 'compte_supprimer', 'utilisateur', 42, ['type' => 'etudiant']);

        $ligne = $pdo->query('SELECT admin_id, action, cible_type, cible_id, details FROM journal_admin')->fetch(PDO::FETCH_ASSOC);
        $this->assertSame(['admin_id' => 16, 'action' => 'compte_supprimer', 'cible_type' => 'utilisateur', 'cible_id' => 42, 'details' => '{"type":"etudiant"}'], $ligne);
    }

    public function testSansTableLActionContinue(): void
    {
        $pdo = new PDO('sqlite::memory:');
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $journal = ini_get('error_log');
        ini_set('error_log', (string) tempnam(sys_get_temp_dir(), 'ja'));
        try {
            journalAdmin($pdo, 16, 'bde_valider', 'etablissement', 1);
        } finally {
            ini_set('error_log', (string) $journal);
        }
        $this->addToAssertionCount(1);
    }

    /** @return array<string, array{string}> */
    public static function actions(): array
    {
        return [
            'BDE'                  => ['api/v1/admin_bde.php'],
            'Culture'              => ['api/v1/admin_culture.php'],
            'erreurs'              => ['api/v1/admin_erreurs.php'],
            'modération (mobile)'  => ['api/v1/admin_moderation.php'],
            'modération (site)'    => ['admin/moderation.php'],
            'trésorerie'           => ['admin/finances.php'],
            'annuler un événement' => ['api/admin_annuler_evenement.php'],
            'supprimer un événement' => ['api/admin_supprimer_evenement.php'],
            'supprimer un compte'  => ['api/admin_supprimer_utilisateur.php'],
        ];
    }

    /** @dataProvider actions */
    public function testChaqueActionEstJournalisee(string $fichier): void
    {
        $this->assertStringContainsString('journalAdmin(', (string) file_get_contents(self::racine() . '/' . $fichier));
    }

    public function testLaTableEstDansLesSchemas(): void
    {
        foreach (['migrations/db_migrations_v46.sql', 'db_setup.sql', 'install_mutualise.sql'] as $schema) {
            $this->assertStringContainsString('CREATE TABLE IF NOT EXISTS journal_admin', (string) file_get_contents(self::racine() . '/' . $schema), $schema);
        }
    }
}

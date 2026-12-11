<?php

declare(strict_types=1);

namespace Tests\Unit;

use InvalidArgumentException;
use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Invitations d'administrateurs depuis le back-office (migration v50).
 *
 * Le compte n'existe qu'au bout du parcours, avec sa 2FA ; le lien seul ne
 * suffit pas ; une invitation ne sert qu'une fois.
 */
final class InvitationAdminTest extends TestCase
{
    private PDO $pdo;

    protected function setUp(): void
    {
        require_once __DIR__ . '/../../includes/invitations_admin.php';
        $this->pdo = new PDO('sqlite::memory:');
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        $this->pdo->exec('CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, nom TEXT, prenom TEXT, email TEXT UNIQUE,
            password TEXT, type TEXT, cgu_acceptees_le TEXT, created_at TEXT)');
        $this->pdo->exec('CREATE TABLE totp_comptes (user_id INTEGER PRIMARY KEY, secret TEXT, dernier_pas INTEGER NOT NULL DEFAULT 0, codes_secours TEXT NULL)');
        $this->pdo->exec('CREATE TABLE invitations_admin (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT, prenom TEXT, nom TEXT,
            token_hash TEXT UNIQUE, code_hash TEXT, essais INTEGER NOT NULL DEFAULT 0, invite_par INTEGER NULL,
            expire_le TEXT, acceptee_le TEXT NULL, annulee_le TEXT NULL, cree_le TEXT)');
        $this->pdo->exec("INSERT INTO users (id, nom, prenom, email, password, type) VALUES (1, 'Gramond', 'Arthur', 'arthur@outsee.fr', 'x', 'admin')");
        $this->pdo->exec("INSERT INTO users (id, nom, prenom, email, password, type) VALUES (2, 'Dupont', 'Léa', 'lea@etu.fr', 'x', 'etudiant')");
    }

    /** @return array{id:int, token:string, code:string, expire_le:string} */
    private function inviter(string $email = 'etienne@outsee.fr'): array
    {
        return invitationAdminCreer($this->pdo, 1, 'Étienne', 'Florentino', $email);
    }

    private function finaliser(string $token): ?int
    {
        return invitationAdminFinaliser($this->pdo, $token, password_hash('un-mot-de-passe-long', PASSWORD_DEFAULT),
            'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 42, [totpEmpreinteSecours('abcd-1234')]);
    }

    public function testLeParcoursCreeUnAdministrateurAvecSaDoubleAuthentification(): void
    {
        $inv = $this->inviter();
        $this->assertMatchesRegularExpression('/^[A-Z2-9]{4}-[A-Z2-9]{4}$/', $inv['code']);

        $ligne = invitationAdminValide($this->pdo, $inv['token']);
        $this->assertNotNull($ligne);
        // Le code se tape comme il vient : minuscules, sans tiret.
        $this->assertTrue(invitationAdminVerifierCode($this->pdo, $ligne, strtolower(str_replace('-', ' ', $inv['code']))));

        $id = $this->finaliser($inv['token']);
        $this->assertNotNull($id);

        $user = $this->pdo->query("SELECT * FROM users WHERE id = $id")->fetch();
        $this->assertSame('admin', $user['type']);
        $this->assertSame('etienne@outsee.fr', $user['email']);
        $this->assertTrue(totpActif($this->pdo, (int) $id));
        $this->assertFalse(totpManquant($this->pdo, $user));
    }

    public function testRienNEstStockeEnClair(): void
    {
        $inv   = $this->inviter();
        $ligne = $this->pdo->query('SELECT * FROM invitations_admin')->fetch();
        $this->assertStringNotContainsString($inv['token'], implode('|', $ligne));
        $this->assertStringNotContainsString(str_replace('-', '', $inv['code']), implode('|', $ligne));
    }

    public function testUneInvitationNeSertQuUneFois(): void
    {
        $inv = $this->inviter();
        $this->assertNotNull($this->finaliser($inv['token']));
        $this->assertNull($this->finaliser($inv['token']));
        $this->assertNull(invitationAdminValide($this->pdo, $inv['token']));
        $this->assertSame(2, (int) $this->pdo->query("SELECT COUNT(*) FROM users WHERE type = 'admin'")->fetchColumn());
    }

    public function testCinqCodesFauxBloquentLInvitation(): void
    {
        $inv = $this->inviter();
        for ($i = 0; $i < INVITATION_ADMIN_ESSAIS; $i++) {
            $ligne = invitationAdminValide($this->pdo, $inv['token']);
            $this->assertNotNull($ligne);
            $this->assertFalse(invitationAdminVerifierCode($this->pdo, $ligne, 'AAAA-AAAA'));
        }
        $this->assertNull(invitationAdminValide($this->pdo, $inv['token']));
        $this->assertNull($this->finaliser($inv['token']));
    }

    public function testUneInvitationExpireeOuAnnuleeNeSOuvrePlus(): void
    {
        $expiree = $this->inviter('a@outsee.fr');
        $this->pdo->prepare('UPDATE invitations_admin SET expire_le = ? WHERE id = ?')
            ->execute([date('Y-m-d H:i:s', time() - 60), $expiree['id']]);
        $this->assertNull(invitationAdminValide($this->pdo, $expiree['token']));

        $annulee = $this->inviter('b@outsee.fr');
        $this->assertTrue(invitationAdminAnnuler($this->pdo, $annulee['id']));
        $this->assertNull(invitationAdminValide($this->pdo, $annulee['token']));
        $this->assertSame([], invitationsAdminEnAttente($this->pdo));
    }

    public function testUneNouvelleInvitationRemplaceLaPrecedente(): void
    {
        $premiere = $this->inviter();
        $seconde  = $this->inviter();
        $this->assertNull(invitationAdminValide($this->pdo, $premiere['token']));
        $this->assertNotNull(invitationAdminValide($this->pdo, $seconde['token']));
        $this->assertCount(1, invitationsAdminEnAttente($this->pdo));
    }

    public function testUneAdresseQuiADejaUnCompteEstRefusee(): void
    {
        foreach (['LEA@etu.fr', 'arthur@outsee.fr'] as $email) {
            try {
                $this->inviter($email);
                $this->fail("$email aurait dû être refusée");
            } catch (InvalidArgumentException) {
                $this->addToAssertionCount(1);
            }
        }
    }

    public function testUnLienMalFormeEstRefuseSansRequete(): void
    {
        $this->assertNull(invitationAdminValide($this->pdo, "' OR 1=1 --"));
        $this->assertNull(invitationAdminValide($this->pdo, ''));
    }

    public function testLaListeDesAdministrateursDitQuiASaDoubleAuthentification(): void
    {
        $this->pdo->exec("INSERT INTO totp_comptes (user_id, secret) VALUES (1, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')");
        $liste = administrateursListe($this->pdo);
        $this->assertCount(1, $liste);
        $this->assertSame(1, (int) $liste[0]['deux_facteurs']);
    }

    public function testLesPagesSontProtegees(): void
    {
        $admin = (string) file_get_contents(__DIR__ . '/../../admin/administrateurs.php');
        $this->assertStringContainsString('requireAdmin();', $admin);
        $this->assertStringContainsString('csrfVerify();', $admin);
        // L'inviteur confirme avec son propre code 2FA.
        $this->assertStringContainsString('totpAccepterConnexion($pdo, $moiId', $admin);

        $page = (string) file_get_contents(__DIR__ . '/../../auth/invitation_admin.php');
        $this->assertStringContainsString('csrfVerify();', $page);
        $this->assertStringContainsString('invitationAdminVerifierCode', $page);
        $this->assertStringContainsString('isRateLimited', $page);
    }
}

<?php

declare(strict_types=1);

namespace Tests\Unit;

use DateTimeImmutable;
use DateTimeZone;
use InvalidArgumentException;
use PDO;
use PDOStatement;
use PHPUnit\Framework\TestCase;

/**
 * SQLite ne connaît pas « INSERT IGNORE » (MySQL) : on le traduit, pour faire
 * tourner la vraie file (pushMettreEnFileLot) sur la base en mémoire.
 */
final class PdoSqliteMysql extends PDO
{
    public function prepare(string $query, array $options = []): PDOStatement|false
    {
        return parent::prepare(str_replace('INSERT IGNORE', 'INSERT OR IGNORE', $query), $options);
    }
}

/**
 * Annonces envoyées depuis le back-office (migration v51).
 */
final class CampagnesPushTest extends TestCase
{
    private PDO $pdo;
    private DateTimeImmutable $maintenant;

    protected function setUp(): void
    {
        require_once __DIR__ . '/../../includes/campagnes_push.php';
        $this->maintenant = new DateTimeImmutable('2026-12-15 14:00:00', new DateTimeZone('UTC'));

        $this->pdo = new PdoSqliteMysql('sqlite::memory:');
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        $this->pdo->exec('CREATE TABLE users (id INTEGER PRIMARY KEY, prenom TEXT, nom TEXT, type TEXT, ville TEXT, ecole TEXT)');
        $this->pdo->exec('CREATE TABLE appareils_push (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, jeton TEXT, actif INTEGER DEFAULT 1)');
        $this->pdo->exec('CREATE TABLE preferences_push (user_id INTEGER, categorie TEXT, actif INTEGER, PRIMARY KEY (user_id, categorie))');
        $this->pdo->exec("CREATE TABLE push_envois (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, categorie TEXT, cle TEXT,
            titre TEXT, corps TEXT, donnees TEXT, envoyer_apres TEXT, statut TEXT DEFAULT 'en_attente', tentatives INTEGER DEFAULT 0,
            envoye_le TEXT, UNIQUE (user_id, cle))");
        $this->pdo->exec("CREATE TABLE push_campagnes (id INTEGER PRIMARY KEY AUTOINCREMENT, titre TEXT, corps TEXT, url TEXT,
            cible TEXT, cible_valeur TEXT, envoyer_le TEXT, statut TEXT DEFAULT 'programmee', destinataires INTEGER,
            cree_par INTEGER, cree_le TEXT, partie_le TEXT)");

        // 1 admin, 2 et 3 à Clermont (3 a coupé les annonces), 4 à Lyon,
        // 5 sans téléphone, 6 établissement.
        $this->pdo->exec("INSERT INTO users VALUES
            (1, 'Arthur', 'G', 'admin', NULL, NULL),
            (2, 'Léa', 'D', 'etudiant', 'Clermont-Ferrand', 'UCA'),
            (3, 'Tom', 'M', 'etudiant', 'Clermont-Ferrand', 'ESC'),
            (4, 'Inès', 'B', 'etudiant', 'Lyon', 'UCA'),
            (5, 'Noé', 'R', 'etudiant', 'Clermont-Ferrand', 'UCA'),
            (6, 'Le Bar', 'X', 'partenaire', 'Clermont-Ferrand', NULL)");
        foreach ([1, 2, 3, 4, 6] as $uid) {
            $this->pdo->exec("INSERT INTO appareils_push (user_id, jeton) VALUES ($uid, 'ExponentPushToken[jeton$uid]')");
        }
        $this->pdo->exec("INSERT INTO preferences_push VALUES (3, 'annonces', 0)");
    }

    private function creer(string $cible = 'etudiants', ?string $valeur = null, ?DateTimeImmutable $quand = null, ?string $url = null): int
    {
        return campagneCreer($this->pdo, 1, 'Ce soir', 'Trois soirées à -50 %.', $url, $cible, $valeur, $quand, $this->maintenant);
    }

    /** @return list<int> */
    private function destinatairesEnFile(int $id): array
    {
        $s = $this->pdo->prepare('SELECT user_id FROM push_envois WHERE cle = ? ORDER BY user_id');
        $s->execute(['annonce:' . $id]);

        return array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN));
    }

    public function testLesCiblesRespectentTelephonesEtPreferences(): void
    {
        $this->assertSame([2, 4], campagneDestinataires($this->pdo, 'etudiants', null, 1));
        $this->assertSame([2], campagneDestinataires($this->pdo, 'ville', 'Clermont-Ferrand', 1));
        $this->assertSame([2, 4], campagneDestinataires($this->pdo, 'ecole', 'UCA', 1));
        $this->assertSame([1], campagneDestinataires($this->pdo, 'moi', null, 1));
        $this->assertSame([], campagneDestinataires($this->pdo, 'inconnue', null, 1));
    }

    public function testUnEnvoiImmediatPartDansLaFileUneSeuleFois(): void
    {
        $id = $this->creer('etudiants', null, null, '/evenement/42');
        $this->assertSame(2, campagnesPreparer($this->pdo, $this->maintenant));
        // Le cron repasse : rien de plus.
        $this->assertSame(0, campagnesPreparer($this->pdo, $this->maintenant));

        $this->assertSame([2, 4], $this->destinatairesEnFile($id));
        $ligne = $this->pdo->query('SELECT * FROM push_envois LIMIT 1')->fetch();
        $this->assertSame('annonces', $ligne['categorie']);
        $this->assertSame('{"url":"/evenement/42"}', $ligne['donnees']);

        $c = $this->pdo->query("SELECT * FROM push_campagnes WHERE id = $id")->fetch();
        $this->assertSame('envoyee', $c['statut']);
        $this->assertSame(2, (int) $c['destinataires']);
    }

    public function testUneAnnonceProgrammeeAttendSonHeure(): void
    {
        $quand = new DateTimeImmutable('2026-12-24 18:30', new DateTimeZone('Europe/Paris'));
        $id = $this->creer('moi', null, $quand);

        $this->assertSame(0, campagnesPreparer($this->pdo, $this->maintenant));
        $this->assertSame([], $this->destinatairesEnFile($id));

        $this->assertSame(1, campagnesPreparer($this->pdo, $quand->modify('+1 minute')));
        $this->assertSame([1], $this->destinatairesEnFile($id));
        // Stockée en UTC : 18 h 30 à Paris = 17 h 30 UTC.
        $this->assertSame('2026-12-24 17:30:00', $this->pdo->query("SELECT envoyer_le FROM push_campagnes WHERE id = $id")->fetchColumn());
    }

    public function testUnTestPartToutDeSuiteMemeLaNuitMaisPasLesEtudiants(): void
    {
        // 1 h 15 à Paris.
        $nuit = new DateTimeImmutable('2026-12-11 00:15:00', new DateTimeZone('UTC'));
        $test = campagneCreer($this->pdo, 1, 'Test', 'Texte', null, 'moi', null, null, $nuit);
        $tous = campagneCreer($this->pdo, 1, 'Tous', 'Texte', null, 'etudiants', null, null, $nuit);
        campagnesPreparer($this->pdo, $nuit);

        $quand = $this->pdo->prepare('SELECT DISTINCT envoyer_apres FROM push_envois WHERE cle = ?');
        $quand->execute(['annonce:' . $test]);
        $this->assertSame('2026-12-11 00:15:00', $quand->fetchColumn());
        $quand->execute(['annonce:' . $tous]);
        $this->assertSame('2026-12-11 07:00:00', $quand->fetchColumn(), '8 h à Paris pour les étudiants');
    }

    public function testUneAnnonceAnnuleeNePartPas(): void
    {
        $id = $this->creer('etudiants', null, $this->maintenant->modify('+1 day'));
        $this->assertTrue(campagneAnnuler($this->pdo, $id));
        $this->assertFalse(campagneAnnuler($this->pdo, $id));
        $this->assertSame(0, campagnesPreparer($this->pdo, $this->maintenant->modify('+2 days')));
    }

    public function testUneAnnonceDejaPartieNeSAnnulePlus(): void
    {
        $id = $this->creer();
        campagnesPreparer($this->pdo, $this->maintenant);
        $this->assertFalse(campagneAnnuler($this->pdo, $id));
    }

    public function testLaFileCompteCeQuiEstParti(): void
    {
        $id = $this->creer();
        campagnesPreparer($this->pdo, $this->maintenant);
        $this->pdo->exec("UPDATE push_envois SET statut = 'envoye' WHERE user_id = 2");

        $liste = campagnesListe($this->pdo);
        $this->assertSame($id, (int) $liste[0]['id']);
        $this->assertSame(1, $liste[0]['recus']);
        $this->assertSame(1, $liste[0]['en_attente']);
    }

    /** @return iterable<string, array{0:callable}> */
    public static function saisiesRefusees(): iterable
    {
        yield 'titre vide' => [fn (self $t) => campagneCreer($t->pdo, 1, ' ', 'Texte', null, 'etudiants', null, null, $t->maintenant)];
        yield 'message trop long' => [fn (self $t) => campagneCreer($t->pdo, 1, 'T', str_repeat('a', 181), null, 'etudiants', null, null, $t->maintenant)];
        yield 'page externe' => [fn (self $t) => campagneCreer($t->pdo, 1, 'T', 'C', 'https://pirate.example', 'etudiants', null, null, $t->maintenant)];
        yield 'ville manquante' => [fn (self $t) => campagneCreer($t->pdo, 1, 'T', 'C', null, 'ville', '', null, $t->maintenant)];
        yield 'cible inconnue' => [fn (self $t) => campagneCreer($t->pdo, 1, 'T', 'C', null, 'tout le monde', null, null, $t->maintenant)];
        yield 'heure passée' => [fn (self $t) => campagneCreer($t->pdo, 1, 'T', 'C', null, 'etudiants', null, $t->maintenant->modify('-1 hour'), $t->maintenant)];
        yield 'trop loin' => [fn (self $t) => campagneCreer($t->pdo, 1, 'T', 'C', null, 'etudiants', null, $t->maintenant->modify('+90 days'), $t->maintenant)];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('saisiesRefusees')]
    public function testLesSaisiesInvalidesSontRefusees(callable $creation): void
    {
        $this->expectException(InvalidArgumentException::class);
        $creation($this);
    }

    public function testSeulesLesPagesPrevuesPeuventSOuvrir(): void
    {
        foreach ([null, '', '/notifications', '/wallet', '/abonnement', '/evenement/12', '/culture/3'] as $ok) {
            $this->assertTrue(campagneUrlValide($ok), (string) $ok);
        }
        foreach (['/admin', 'https://x.fr', '/evenement/abc', '/evenement/1/../../x', '//x.fr'] as $ko) {
            $this->assertFalse(campagneUrlValide($ko), $ko);
        }
    }

    public function testLaNuitEstSignalee(): void
    {
        $paris = new DateTimeZone('Europe/Paris');
        $this->assertTrue(campagneTombeLaNuit(new DateTimeImmutable('2026-12-24 23:00', $paris)));
        $this->assertTrue(campagneTombeLaNuit(new DateTimeImmutable('2026-12-24 07:59', $paris)));
        $this->assertFalse(campagneTombeLaNuit(new DateTimeImmutable('2026-12-24 18:00', $paris)));
        $this->assertSame('2026-12-24 18:30', campagneLireDate('2026-12-24T18:30')?->format('Y-m-d H:i'));
        $this->assertNull(campagneLireDate('demain'));
    }

    public function testLaPageEstProtegee(): void
    {
        $page = (string) file_get_contents(__DIR__ . '/../../admin/notifications.php');
        $this->assertStringContainsString('requireAdmin();', $page);
        $this->assertStringContainsString('csrfVerify();', $page);
        $this->assertStringContainsString('campagnesPreparer', (string) file_get_contents(__DIR__ . '/../../cron/push.php'));
    }
}

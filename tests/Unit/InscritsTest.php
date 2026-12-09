<?php

declare(strict_types=1);

namespace Tests\Unit;

use PDO;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/../../includes/inscrits.php';

/**
 * « Qui y va » (retour du 2026-12-09) : on ne se voit jamais soi-même dans
 * l'aperçu ni dans la liste, mais on reste compté dans le total, et la liste
 * dit si l'on est inscrit.
 */
final class InscritsTest extends TestCase
{
    private PDO $pdo;

    protected function setUp(): void
    {
        $this->pdo = new PDO('sqlite::memory:');
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        $this->pdo->exec('CREATE TABLE users (id INTEGER PRIMARY KEY, prenom TEXT, nom TEXT, photo TEXT, ecole TEXT, promo TEXT,
                          type TEXT, compte_prive INTEGER DEFAULT 0)');
        $this->pdo->exec('CREATE TABLE inscriptions (id INTEGER PRIMARY KEY, evenement_id INTEGER, user_id INTEGER, statut TEXT, created_at TEXT)');
        $this->pdo->exec('CREATE TABLE follows_users (follower_id INTEGER, followed_id INTEGER, statut TEXT)');
        $this->pdo->exec('CREATE TABLE user_blocks (blocker_id INTEGER, blocked_id INTEGER)');

        // 1 = moi (compte public), 2 et 3 publics, 4 privé non suivi.
        foreach ([[1, 'Etienne', 0], [2, 'Léa', 0], [3, 'Hugo', 0], [4, 'Inès', 1]] as [$id, $prenom, $prive]) {
            $this->pdo->prepare("INSERT INTO users (id, prenom, nom, type, compte_prive) VALUES (?, ?, 'X', 'etudiant', ?)")
                ->execute([$id, $prenom, $prive]);
        }
        foreach ([1, 2, 3, 4] as $i => $uid) {
            $this->pdo->prepare("INSERT INTO inscriptions (evenement_id, user_id, statut, created_at) VALUES (7, ?, 'inscrit', ?)")
                ->execute([$uid, '2026-12-0' . ($i + 1)]);
        }
    }

    public function testLApercuNeMontrePasSoiMeme(): void
    {
        $apercu = inscritsApercu($this->pdo, 1, [7])[7];

        $this->assertSame(['Léa', 'Hugo'], array_column($apercu['personnes'], 'prenom'));
        $this->assertSame(2, $apercu['visibles']);
    }

    public function testLaListeNeMontrePasSoiMemeMaisDitQuOnEstInscrit(): void
    {
        $liste = inscritsListe($this->pdo, 1, 7);

        $this->assertSame(4, $liste['total']);
        $this->assertTrue($liste['moi']);
        $this->assertSame(['Léa', 'Hugo'], array_column($liste['personnes'], 'prenom'));
    }

    public function testQuelquUnQuiNyVaPasVoitTousLesComptesPublics(): void
    {
        $this->pdo->exec('DELETE FROM inscriptions WHERE user_id = 3');
        $liste = inscritsListe($this->pdo, 3, 7);

        $this->assertFalse($liste['moi']);
        $this->assertSame(['Etienne', 'Léa'], array_column($liste['personnes'], 'prenom'));
    }
}

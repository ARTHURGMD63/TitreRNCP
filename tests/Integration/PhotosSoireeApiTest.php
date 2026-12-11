<?php

declare(strict_types=1);

namespace Tests\Integration;

/**
 * GET api/v1/evenement_photos.php, appelé comme l'application.
 *
 * Les règles de visibilité (blocage, compte privé) sont posées dans la
 * requête depuis la pagination : ces tests vérifient qu'elles cachent bien
 * les mêmes photos qu'avant, et que les pages se suivent sans trou ni doublon.
 */
final class PhotosSoireeApiTest extends ApiHttpTestCase
{
    /** @return array{0:int, 1:int} un étudiant présent et une soirée en cours */
    private function soireeEnCours(): array
    {
        $lieu   = $this->creerEtablissement($this->creerCompte('partenaire'));
        $soiree = $this->creerEvenement($lieu, 'DATE_SUB(NOW(), INTERVAL 30 MINUTE)');
        $moi    = $this->creerCompte();
        $this->inscrire($moi, $soiree, 'checkin');

        return [$moi, $soiree];
    }

    private function auteur(bool $prive = false): int
    {
        $id = $this->creerCompte();
        $this->pdo->prepare('UPDATE users SET compte_prive = ? WHERE id = ?')->execute([$prive ? 1 : 0, $id]);

        return $id;
    }

    /** Une photo postée il y a $minutes minutes. */
    private function photo(int $soiree, int $auteur, int $minutes = 0, bool $masquee = false): int
    {
        $this->pdo->prepare(
            "INSERT INTO evenement_photos (evenement_id, user_id, fichier, masquee, created_at)
             VALUES (?, ?, 'essai.jpg', ?, DATE_SUB(NOW(), INTERVAL ? MINUTE))"
        )->execute([$soiree, $auteur, $masquee ? 1 : 0, $minutes]);

        return (int) $this->pdo->lastInsertId();
    }

    /** @return list<int> identifiants des photos de la page, dans l'ordre */
    private static function ids(array $json): array
    {
        return array_map(static fn (array $p): int => (int) $p['id'], $json['photos']);
    }

    public function testLesPhotosArriventParPagesSansTrouNiDoublon(): void
    {
        [$moi, $soiree] = $this->soireeEnCours();
        $attendues = [];
        for ($i = 0; $i < 30; $i++) {
            $attendues[] = $this->photo($soiree, $this->auteur(), $i); // de la plus récente à la plus ancienne
        }
        $jeton = $this->jeton($moi);

        [$statut, $page1] = $this->appeler('GET', "evenement_photos.php?id=$soiree", $jeton);
        $this->assertSame(200, $statut);
        $this->assertSame(1, $page1['page']);
        $this->assertTrue($page1['a_suivre']);
        $this->assertSame(array_slice($attendues, 0, 24), self::ids($page1));

        [, $page2] = $this->appeler('GET', "evenement_photos.php?id=$soiree&p=2", $jeton);
        $this->assertSame(2, $page2['page']);
        $this->assertFalse($page2['a_suivre']);
        $this->assertSame(array_slice($attendues, 24), self::ids($page2));
    }

    public function testLaRequeteCacheLesMemesPhotosQuAvant(): void
    {
        [$moi, $soiree] = $this->soireeEnCours();

        $publique   = $this->photo($soiree, $this->auteur(), 1);
        $privee     = $this->photo($soiree, $this->auteur(true), 2);
        $suivi      = $this->auteur(true);
        $deSuivi    = $this->photo($soiree, $suivi, 3);
        $enAttente  = $this->auteur(true);
        $deAttente  = $this->photo($soiree, $enAttente, 4);
        $bloque     = $this->auteur();
        $deBloque   = $this->photo($soiree, $bloque, 5);
        $bloqueur   = $this->auteur();
        $deBloqueur = $this->photo($soiree, $bloqueur, 6);
        $masquee    = $this->photo($soiree, $this->auteur(), 7, true);
        $this->pdo->prepare('UPDATE users SET compte_prive = 1 WHERE id = ?')->execute([$moi]);
        $mienne     = $this->photo($soiree, $moi, 8);

        $this->pdo->prepare("INSERT INTO follows_users (follower_id, followed_id, statut) VALUES (?, ?, 'accepted'), (?, ?, 'pending')")
            ->execute([$moi, $suivi, $moi, $enAttente]);
        $this->pdo->prepare('INSERT INTO user_blocks (blocker_id, blocked_id) VALUES (?, ?), (?, ?)')
            ->execute([$moi, $bloque, $bloqueur, $moi]);

        [$statut, $json] = $this->appeler('GET', "evenement_photos.php?id=$soiree", $this->jeton($moi));

        $this->assertSame(200, $statut);
        $this->assertFalse($json['a_suivre']);
        $this->assertSame([$publique, $deSuivi, $mienne], self::ids($json));
        foreach ([$privee, $deAttente, $deBloque, $deBloqueur, $masquee] as $cachee) {
            $this->assertNotContains($cachee, self::ids($json));
        }
        $this->assertTrue($json['photos'][2]['moi']);
    }
}

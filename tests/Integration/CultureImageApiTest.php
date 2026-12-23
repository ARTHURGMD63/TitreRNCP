<?php

declare(strict_types=1);

namespace Tests\Integration;

require_once __DIR__ . '/../../includes/config.php';
require_once __DIR__ . '/../../includes/uploads.php';

/**
 * L'image d'un événement Culture (v53), de l'envoi par l'administration
 * jusqu'au fil et à la fiche des étudiants.
 */
final class CultureImageApiTest extends ApiHttpTestCase
{
    /** @var list<int> */
    private array $evenements = [];

    protected function tearDown(): void
    {
        foreach ($this->evenements as $id) {
            $image = $this->image($id);
            if ($image !== null) {
                deleteStoredImage($image, venuePhotoDir());
            }
            $this->pdo->prepare('DELETE FROM culture_evenements WHERE id = ?')->execute([$id]);
        }
        parent::tearDown();
    }

    private function image(int $id): ?string
    {
        $v = $this->valeur('SELECT image FROM culture_evenements WHERE id = ?', [$id]);

        return is_string($v) ? $v : null;
    }

    /**
     * Le formulaire multipart de l'application, avec un fichier « image ».
     *
     * @param array<string, string> $champs
     * @return array{0:int, 1:array<string, mixed>}
     */
    private function envoyerFormulaire(string $jeton, array $champs, string $fichier): array
    {
        $f     = 'limite' . bin2hex(random_bytes(8));
        $corps = '';
        foreach ($champs as $cle => $valeur) {
            $corps .= "--$f\r\nContent-Disposition: form-data; name=\"$cle\"\r\n\r\n$valeur\r\n";
        }
        $corps .= "--$f\r\nContent-Disposition: form-data; name=\"image\"; filename=\"a.jpg\"\r\nContent-Type: image/jpeg\r\n\r\n$fichier\r\n--$f--\r\n";

        $brut = file_get_contents('http://' . self::$adresse . '/api/v1/admin_culture.php', false, stream_context_create(['http' => [
            'method'        => 'POST',
            'header'        => "Authorization: Bearer $jeton\r\nContent-Type: multipart/form-data; boundary=$f",
            'content'       => $corps,
            'ignore_errors' => true,
            'timeout'       => 20,
        ]]));
        /** @var list<string> $http_response_header */
        preg_match('#^HTTP/\S+\s+(\d{3})#', $http_response_header[0] ?? '', $m);
        $json = json_decode((string) $brut, true);
        $this->assertIsArray($json, 'Réponse non JSON : ' . substr((string) $brut, 0, 300));

        return [(int) ($m[1] ?? 0), $json];
    }

    /** Un administrateur avec sa double authentification, sans quoi l'API le refuse. */
    private function jetonAdmin(): string
    {
        $id = $this->creerCompte('admin');
        $this->pdo->prepare("INSERT INTO totp_comptes (user_id, secret) VALUES (?, 'JBSWY3DPEHPK3PXP')")->execute([$id]);

        return $this->jeton($id);
    }

    private function jpeg(): string
    {
        ob_start();
        imagejpeg(imagecreatetruecolor(1000, 600));

        return (string) ob_get_clean();
    }

    public function testLImageSuitLEvenement(): void
    {
        if (!function_exists('imagecreatetruecolor')) {
            $this->markTestSkipped('GD absente.');
        }
        $admin    = $this->jetonAdmin();
        $etudiant = $this->jeton($this->creerCompte());
        $champs   = [
            'action' => 'enregistrer', 'titre' => 'Expo d essai', 'categorie' => 'expo', 'lieu' => 'Musée',
            'date_heure' => date('Y-m-d H:i:s', time() + 86400), 'date_fin' => '', 'quota' => '12', 'prix' => '0',
            'mis_en_avant' => '', 'retirer_image' => '',
        ];

        // Création avec image.
        [$statut, $json] = $this->envoyerFormulaire($admin, $champs, $this->jpeg());
        $this->assertSame(200, $statut, (string) json_encode($json));
        $id = (int) $json['id'];
        $this->evenements[] = $id;
        $premiere = $this->image($id);
        $this->assertNotNull($premiere);
        $this->assertSame(0, (int) $this->valeur('SELECT mis_en_avant FROM culture_evenements WHERE id = ?', [$id]));

        // Le fil sert la miniature, la fiche l'image entière.
        [, $fil] = $this->appeler('GET', 'culture.php?q=' . rawurlencode('Expo d essai'), $etudiant);
        $ligne = array_column($fil['evenements'], null, 'id')[$id];
        $this->assertStringEndsWith("/mini/$premiere", $ligne['couverture']);
        [, $fiche] = $this->appeler('GET', "culture_evenement.php?id=$id", $etudiant);
        $this->assertStringEndsWith("/etablissements/$premiere", $fiche['evenement']['image']);

        // Modifier le texte en JSON, comme une ancienne application : l'image reste.
        [$statut] = $this->appeler('POST', 'admin_culture.php', $admin, ['id' => $id, 'titre' => 'Expo d essai bis'] + $champs);
        $this->assertSame(200, $statut);
        $this->assertSame($premiere, $this->image($id));

        // Un faux fichier est refusé sans rien changer.
        [$statut, $json] = $this->envoyerFormulaire($admin, ['id' => (string) $id] + $champs, 'pas une image');
        $this->assertSame(422, $statut);
        $this->assertSame('image', $json['code']);
        $this->assertSame($premiere, $this->image($id));

        // Remplacer efface l'ancien fichier.
        $this->envoyerFormulaire($admin, ['id' => (string) $id] + $champs, $this->jpeg());
        $seconde = $this->image($id);
        $this->assertNotNull($seconde);
        $this->assertNotSame($premiere, $seconde);
        $this->assertFileDoesNotExist(venuePhotoDir() . "/$premiere");
        $this->assertFileDoesNotExist(venuePhotoDir() . "/mini/$premiere");

        // Retirer, puis supprimer un événement illustré.
        $this->appeler('POST', 'admin_culture.php', $admin, ['id' => $id, 'retirer_image' => true] + $champs);
        $this->assertNull($this->image($id));
        $this->assertFileDoesNotExist(venuePhotoDir() . "/$seconde");
        [, $fiche] = $this->appeler('GET', "culture_evenement.php?id=$id", $etudiant);
        $this->assertNull($fiche['evenement']['image']);
        $this->assertNull($fiche['evenement']['couverture']);

        $this->envoyerFormulaire($admin, ['id' => (string) $id] + $champs, $this->jpeg());
        $derniere = (string) $this->image($id);
        $this->assertFileExists(venuePhotoDir() . "/$derniere");
        $this->appeler('POST', 'admin_culture.php', $admin, ['action' => 'supprimer', 'id' => $id]);
        $this->assertFileDoesNotExist(venuePhotoDir() . "/$derniere");
    }

    public function testModifierUnEvenementDisparuNeLaisseAucunFichier(): void
    {
        $admin = $this->jetonAdmin();
        $avant = count(glob(venuePhotoDir() . '/*') ?: []);
        [$statut] = $this->envoyerFormulaire($admin, [
            'action' => 'enregistrer', 'id' => '999999999', 'titre' => 'X', 'categorie' => 'expo', 'lieu' => 'Y', 'date_heure' => '2030-01-01 10:00',
        ], $this->jpeg());
        $this->assertSame(404, $statut);
        $this->assertCount($avant, glob(venuePhotoDir() . '/*') ?: []);
    }
}

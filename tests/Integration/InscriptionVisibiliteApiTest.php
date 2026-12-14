<?php

declare(strict_types=1);

namespace Tests\Integration;

/**
 * POST api/v1/inscription.php : l'étudiant choisit, à l'inscription, un
 * compte public ou privé. Une ancienne version de l'app n'envoie pas ce
 * choix : le compte reste alors privé, comme le défaut de la base.
 */
final class InscriptionVisibiliteApiTest extends ApiHttpTestCase
{
    /** @return array{0:int, 1:array<string, mixed>} */
    private function inscrireEtudiant(?bool $comptePrive): array
    {
        // Un numéro neuf et son code déjà « envoyé » : l'inscription passe
        // que l'envoi de SMS soit configuré sur ce poste ou non.
        $telephone = '+3367' . str_pad((string) random_int(0, 9999999), 7, '0', STR_PAD_LEFT);
        $this->pdo->prepare(
            'REPLACE INTO verifications_telephone (telephone, code_hash, essais, expire_le)
             VALUES (?, ?, 0, DATE_ADD(NOW(), INTERVAL 10 MINUTE))'
        )->execute([$telephone, hash('sha256', $telephone . '|123456')]);

        $corps = [
            'type'           => 'etudiant',
            'prenom'         => 'Essai',
            'nom'            => 'Visibilite',
            'email'          => 'insc-' . bin2hex(random_bytes(6)) . '@outsee.test',
            'password'       => 'motdepasse1',
            'date_naissance' => '2003-05-10',
            'telephone'      => $telephone,
            'code_telephone' => '123456',
            'cgu'            => true,
        ];
        if ($comptePrive !== null) {
            $corps['compte_prive'] = $comptePrive;
        }

        [$statut, $json] = $this->appeler('POST', 'inscription.php', null, $corps);
        $this->pdo->prepare('DELETE FROM verifications_telephone WHERE telephone = ?')->execute([$telephone]);
        if (isset($json['utilisateur']['id'])) {
            $this->comptes[] = (int) $json['utilisateur']['id'];
        }

        return [$statut, $json];
    }

    public function testCompteChoisiPublic(): void
    {
        [$statut, $json] = $this->inscrireEtudiant(false);

        $this->assertSame(201, $statut, json_encode($json) ?: '');
        $this->assertFalse($json['utilisateur']['compte_prive']);
        $this->assertSame(0, (int) $this->valeur('SELECT compte_prive FROM users WHERE id = ?', [$json['utilisateur']['id']]));
    }

    public function testCompteChoisiPrive(): void
    {
        [$statut, $json] = $this->inscrireEtudiant(true);

        $this->assertSame(201, $statut, json_encode($json) ?: '');
        $this->assertTrue($json['utilisateur']['compte_prive']);
    }

    public function testSansChoixLeCompteRestePrive(): void
    {
        [$statut, $json] = $this->inscrireEtudiant(null);

        $this->assertSame(201, $statut, json_encode($json) ?: '');
        $this->assertTrue($json['utilisateur']['compte_prive']);
    }
}

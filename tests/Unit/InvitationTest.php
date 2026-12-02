<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * Les invitations ne sont pas une porte dérobée (audit IDOR-1 / MET-3).
 *
 * Accepter une invitation inscrit à une soirée ou fait entrer dans un squad :
 * ce chemin doit tenir les mêmes règles que l'inscription directe
 * (api/inscrire.php) et que l'adhésion directe (api/rejoindre_squad.php).
 * Avant correction, il permettait d'entrer dans un squad « abonnés
 * seulement » invisible, de dépasser le plafond de 10 pass et de rejoindre
 * une soirée d'un BDE refusé.
 *
 * Vérifié en conditions réelles sur base jetable : invitation à un squad
 * invisible → refusée ; à un squad visible → acceptée ; acceptation au-delà
 * de 10 pass → refusée ; soirée d'un BDE refusé → refusée.
 */
final class InvitationTest extends TestCase
{
    private string $source;

    protected function setUp(): void
    {
        $this->source = (string) file_get_contents(__DIR__ . '/../../api/inviter.php');
    }

    /** Le texte entre deux repères du fichier. */
    private function entre(string $debut, string $fin): string
    {
        $a = strpos($this->source, $debut);
        $this->assertNotFalse($a, $debut);
        $b = strpos($this->source, $fin, $a);
        $this->assertNotFalse($b, $fin);

        return substr($this->source, $a, $b - $a);
    }

    public function testUneSoireeDUnEtablissementMasqueNEstPasUneCibleValide(): void
    {
        $cible = $this->entre('function cibleValide(', "} elseif (\$type === 'culture')");
        $this->assertStringContainsString('sqlEtablissementVisible(', $cible);
    }

    public function testOnNInviteQuAUnSquadQuOnVoitSoiMeme(): void
    {
        $envoi = $this->entre("if (\$action === 'send')", 'INSERT INTO invitations');
        $this->assertMatchesRegularExpression("/\\\$type === 'squad' && !squadVisiblePour\\(\\\$pdo, \\\$cible, \\\$moi\\)/", $envoi);
    }

    public function testLAcceptationReverifieLeSquadEtLePlafondDePass(): void
    {
        $acceptation = $this->entre("if (\$action === 'accept')", "UPDATE invitations SET statut = 'accepted'");

        $this->assertStringContainsString("squadVisiblePour(\$pdo, \$cibleId, (int) \$invite['from_user_id'])", $acceptation);
        $this->assertStringContainsString('isBlockedBetween(', $acceptation);

        $plafond = strpos($acceptation, 'inscriptionPlafondAtteint(');
        $verrou  = strpos($acceptation, "SELECT id FROM users WHERE id = ? FOR UPDATE");
        $insert  = strpos($acceptation, 'INSERT INTO inscriptions');
        $this->assertNotFalse($plafond, 'le plafond de pass n’est plus contrôlé à l’acceptation');
        $this->assertNotFalse($verrou, 'le plafond doit être compté sous le verrou de l’étudiant');
        $this->assertLessThan($plafond, $verrou);
        $this->assertLessThan($insert, $plafond);
    }

    public function testLesFonctionsUtiliseesSontChargees(): void
    {
        foreach (['comptes.php', 'sports.php', 'social.php', 'places.php'] as $fichier) {
            $this->assertStringContainsString("/../includes/$fichier'", $this->source, $fichier);
        }
    }
}

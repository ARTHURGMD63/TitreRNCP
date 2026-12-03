<?php

declare(strict_types=1);

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * Limiteurs, énumération et codes à usage unique (audit ENT-2, AUTH-1,
 * AUTH-2, AUTH-4, AUTH-5, AUTH-6).
 *
 * Vérifié en conditions réelles sur base jetable :
 *  - un appel anonyme à 15 minutes n'efface plus les traces d'une limite à
 *    une heure (ENT-2) ;
 *  - telephone_code.php répond 200 pour un numéro déjà pris (AUTH-1) ;
 *    l'inscription ne le dit qu'après le code, et compte l'échec ;
 *  - compte.php ne dit plus « adresse prise » et coupe à 10 demandes (AUTH-2) ;
 *  - douze « 000000 » d'un tiers ne bloquent plus la réinitialisation de la
 *    victime, qui passe avec son code (AUTH-4) ;
 *  - vingt échecs sur un vrai code en 24 h bloquent la voie par code (AUTH-5).
 */
final class LimiteursEtCodesTest extends TestCase
{
    private function source(string $chemin): string
    {
        return (string) file_get_contents(__DIR__ . '/../../' . $chemin);
    }

    /** Le corps d'une fonction, jusqu'à la suivante. */
    private function fonction(string $chemin, string $nom): string
    {
        $s = $this->source($chemin);
        $a = strpos($s, "function $nom(");
        $this->assertNotFalse($a, $nom);
        $b = strpos($s, "\nfunction ", $a + 10);

        return substr($s, $a, $b === false ? null : $b - $a);
    }

    public function testLaPurgeDesLimiteursNeDescendJamaisSousLaPlusLongueFenetre(): void
    {
        $s = $this->source('includes/security.php');
        $this->assertSame(1, substr_count($s, 'DELETE FROM login_attempts WHERE attempted_at'), 'une seule purge, dans limiteurPurger()');
        $this->assertStringContainsString('max($fenetre, LIMITEUR_RETENTION_S)', $this->fonction('includes/security.php', 'limiteurPurger'));
        require_once __DIR__ . '/../../includes/security.php';
        $this->assertGreaterThanOrEqual(86400, LIMITEUR_RETENTION_S);
    }

    public function testLeCodeSmsNeDitPasSiLeNumeroEstPris(): void
    {
        $this->assertStringNotContainsString('telephonePris(', $this->source('api/v1/telephone_code.php'));
    }

    public function testLInscriptionVerifieLeCodeAvantDeSignalerLeDoublonEtCompteLEchec(): void
    {
        $s = $this->source('api/v1/inscription.php');
        $code    = strpos($s, 'telephoneCodeVerifier(');
        $doublon = strpos($s, 'telephonePris(');
        $this->assertNotFalse($code);
        $this->assertLessThan($doublon, $code);
        $bloc = substr($s, $doublon, 220);
        $this->assertStringContainsString("enregistrerTentative(\$pdo, 'inscription'", $bloc);
    }

    public function testLeChangementDAdresseNeSertPlusDOracle(): void
    {
        $s = $this->source('api/v1/compte.php');
        $email = substr($s, (int) strpos($s, "if (\$action === 'email') {"), 1200);
        $this->assertStringNotContainsString('SELECT 1 FROM users WHERE email', $email);
        $this->assertStringContainsString("limiteAtteinte(\$pdo, 'compte_cible'", $s);
        $this->assertStringContainsString("enregistrerTentative(\$pdo, 'compte_cible'", $s);
    }

    public function testUnTiersNeBloquePlusLaReinitialisationDUneVictime(): void
    {
        $s = $this->source('api/v1/mot_de_passe_reinitialiser.php');
        // Plus de compteur par compte alimenté par n'importe quel essai.
        $this->assertDoesNotMatchRegularExpression("/limiteAtteinte\\(\\\$pdo, 'reinit', \\\$ip, \\d+, \\d+, \\\$email/", $s);
        $this->assertStringContainsString('if ($surUnVraiCode)', $s);
        // Plafond cumulé par compte.
        $this->assertStringContainsString('REINIT_FENETRE_COMPTE_S, $email, REINIT_ECHECS_PAR_COMPTE', $s);
        require_once __DIR__ . '/../../includes/compte.php';
        // Fenêtre courte : un tiers qui remplit le compteur ne bloque la
        // victime que quelques heures. Au plus ~2 % de chances par an de
        // deviner un code à six chiffres.
        $this->assertLessThanOrEqual(3 * 3600, REINIT_FENETRE_COMPTE_S);
        $parAn = REINIT_ECHECS_PAR_COMPTE * (365 * 86400 / REINIT_FENETRE_COMPTE_S);
        $this->assertLessThanOrEqual(0.03, $parAn / 1000000);

        $oubli = $this->source('api/v1/mot_de_passe_oublie.php');
        $this->assertStringContainsString("enregistrerTentative(\$pdo, 'oubli', \$ip, \$code !== null ? \$email : null)", $oubli);
    }

    /** @return array<string, array{string, string, string}> */
    public static function verificateursDeCode(): array
    {
        return [
            'SMS'              => ['includes/telephone.php', 'telephoneCodeVerifier', 'UPDATE verifications_telephone SET essais = essais + 1'],
            'changement e-mail' => ['includes/email_changement.php', 'emailChangementConfirmer', 'UPDATE changements_email SET essais = essais + 1'],
            'réinitialisation' => ['includes/compte.php', 'codeReinitialisationVerifier', 'UPDATE password_reset_codes SET essais = essais + 1'],
        ];
    }

    /**
     * L'essai est consommé par une écriture conditionnelle AVANT la
     * comparaison : N saisies simultanées ne donnent pas N essais.
     *
     * @dataProvider verificateursDeCode
     */
    public function testLEssaiEstConsommeAvantLaComparaison(string $fichier, string $fonction, string $increment): void
    {
        $corps = $this->fonction($fichier, $fonction);
        $inc = strpos($corps, $increment);
        $this->assertNotFalse($inc, 'incrément absent');
        $this->assertLessThan(strpos($corps, 'hash_equals('), $inc);
        $this->assertStringContainsString('rowCount() !== 1', $corps);
    }
}

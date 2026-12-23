<?php

declare(strict_types=1);

namespace Tests\Integration;

use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Socle des tests qui appellent l'API mobile par HTTP, comme l'application.
 *
 * Pourquoi un vrai serveur plutôt qu'un appel de fonction : un point de
 * `api/v1/` est un script qui lit ses en-têtes, interroge la base et termine
 * par `exit`. Le tester par morceaux validerait les morceaux, pas ce que
 * l'application reçoit : le code HTTP, l'étiquette d'erreur, la forme du JSON.
 *
 * Le serveur intégré de PHP sert le dépôt, branché sur la base de test
 * (TEST_MYSQL_DSN, la même que CompteMysqlTest). Sous Windows, `php -S` ne
 * transmet pas l'environnement aux scripts : la connexion passe donc par un
 * petit routeur qui la pose avec putenv() avant de laisser servir le fichier.
 *
 * Les données de test ne portent aucun identifiant Stripe : aucun de ces
 * tests ne peut atteindre Stripe, même sur un poste dont config.local.php
 * contient une clé.
 */
abstract class ApiHttpTestCase extends TestCase
{
    protected PDO $pdo;

    /** @var resource|null */
    private static $serveur = null;

    protected static string $adresse = '';

    private static string $routeur = '';

    /** @var list<int> comptes créés par le test, retirés à la fin */
    protected array $comptes = [];

    public static function setUpBeforeClass(): void
    {
        $dsn = getenv('TEST_MYSQL_DSN');
        if (!is_string($dsn) || $dsn === '' || self::$serveur !== null) {
            return;
        }

        $parties = [];
        foreach (explode(';', (string) preg_replace('/^mysql:/', '', $dsn)) as $morceau) {
            [$cle, $valeur] = array_pad(explode('=', $morceau, 2), 2, '');
            $parties[trim($cle)] = trim($valeur);
        }

        $env = [
            'MYSQLHOST'     => $parties['host'] ?? '127.0.0.1',
            'MYSQLPORT'     => $parties['port'] ?? '3306',
            'MYSQLDATABASE' => $parties['dbname'] ?? '',
            'MYSQLUSER'     => (string) getenv('TEST_MYSQL_USER'),
            'MYSQLPASSWORD' => (string) getenv('TEST_MYSQL_PASS'),
        ];
        $lignes = '';
        foreach ($env as $cle => $valeur) {
            $lignes .= 'putenv(' . var_export($cle . '=' . $valeur, true) . ");\n";
        }

        self::$routeur = tempnam(sys_get_temp_dir(), 'routeur') . '.php';
        file_put_contents(self::$routeur, "<?php\n{$lignes}return false;\n");

        $port = self::portLibre();
        self::$adresse = "127.0.0.1:$port";
        $racine = dirname(__DIR__, 2);

        $tuyaux = [];
        $serveur = proc_open(
            [PHP_BINARY, '-S', self::$adresse, '-t', $racine, self::$routeur],
            [0 => ['pipe', 'r'], 1 => ['file', self::nulle(), 'w'], 2 => ['file', self::nulle(), 'w']],
            $tuyaux,
            $racine,
            null,
            ['bypass_shell' => true]
        );
        if (!is_resource($serveur)) {
            self::fail('Le serveur PHP intégré ne démarre pas.');
        }
        self::$serveur = $serveur;

        // Prêt dès qu'il accepte une connexion.
        for ($essai = 0; $essai < 100; $essai++) {
            $sonde = @fsockopen('127.0.0.1', $port, $errno, $errstr, 0.1);
            if ($sonde !== false) {
                fclose($sonde);
                return;
            }
            usleep(100_000);
        }
        self::fail('Le serveur PHP intégré ne répond pas sur ' . self::$adresse . '.');
    }

    public static function tearDownAfterClass(): void
    {
        if (self::$serveur !== null) {
            proc_terminate(self::$serveur);
            proc_close(self::$serveur);
            self::$serveur = null;
        }
        if (self::$routeur !== '' && is_file(self::$routeur)) {
            unlink(self::$routeur);
        }
    }

    protected function setUp(): void
    {
        $dsn = getenv('TEST_MYSQL_DSN');
        if (!is_string($dsn) || $dsn === '') {
            $this->markTestSkipped('TEST_MYSQL_DSN absent : test joué contre MySQL en intégration continue.');
        }

        $this->pdo = new PDO($dsn, (string) getenv('TEST_MYSQL_USER'), (string) getenv('TEST_MYSQL_PASS'), [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
    }

    protected function tearDown(): void
    {
        if (!isset($this->pdo)) {
            return; // test sauté
        }
        foreach ($this->comptes as $id) {
            // Établissements d'abord : leurs événements et inscriptions
            // partent en cascade, puis le compte et ce qui en dépend.
            $this->pdo->prepare('DELETE FROM crm_clients WHERE etablissement_id IN (SELECT id FROM etablissements WHERE user_id = ?)')->execute([$id]);
            $this->pdo->prepare('DELETE FROM etablissements WHERE user_id = ?')->execute([$id]);
            $this->pdo->prepare('DELETE FROM users WHERE id = ?')->execute([$id]);
        }
        // Les essais de mot de passe faux comptent par adresse IP : sans ce
        // ménage, quelques passages de la suite finiraient par bloquer 127.0.0.1.
        $this->pdo->exec("DELETE FROM login_attempts WHERE ip = '127.0.0.1'");
    }

    /**
     * Appelle un point de l'API.
     *
     * @param array<string, mixed>|null $corps envoyé en JSON
     * @return array{0:int, 1:array<string, mixed>} code HTTP et réponse décodée
     */
    protected function appeler(string $methode, string $chemin, ?string $jeton = null, ?array $corps = null): array
    {
        $entetes = ['Accept: application/json'];
        if ($jeton !== null) {
            $entetes[] = 'Authorization: Bearer ' . $jeton;
        }
        if ($corps !== null) {
            $entetes[] = 'Content-Type: application/json';
        }

        $contexte = stream_context_create(['http' => [
            'method'        => $methode,
            'header'        => implode("\r\n", $entetes),
            'content'       => $corps !== null ? json_encode($corps) : '',
            'ignore_errors' => true,
            'timeout'       => 20,
        ]]);

        $brut = file_get_contents('http://' . self::$adresse . '/api/v1/' . $chemin, false, $contexte);
        $this->assertNotFalse($brut, "Aucune réponse de $chemin");

        /** @var list<string> $http_response_header */
        preg_match('#^HTTP/\S+\s+(\d{3})#', $http_response_header[0] ?? '', $m);
        $statut = (int) ($m[1] ?? 0);

        $json = json_decode((string) $brut, true);
        $this->assertIsArray($json, "Réponse non JSON de $chemin ($statut) : " . substr((string) $brut, 0, 300));

        return [$statut, $json];
    }

    // ─── Fabrique de données ────────────────────────────────────────────────

    protected function creerCompte(string $type = 'etudiant', string $motDePasse = 'motdepasse1'): int
    {
        $email = 'api-' . bin2hex(random_bytes(6)) . '@outsee.test';
        $this->pdo->prepare(
            "INSERT INTO users (nom, prenom, email, password, ecole, ville, date_naissance, type)
             VALUES ('Essai', 'Prenom', ?, ?, 'UCA', 'Clermont-Ferrand', '2002-04-12', ?)"
        )->execute([$email, password_hash($motDePasse, PASSWORD_DEFAULT), $type]);

        $id = (int) $this->pdo->lastInsertId();
        $this->comptes[] = $id;

        return $id;
    }

    /** Un jeton d'API valide pour ce compte, comme après une connexion. */
    protected function jeton(int $userId): string
    {
        $jeton = bin2hex(random_bytes(32));
        $this->pdo->prepare(
            'INSERT INTO api_tokens (user_id, token_hash, expire_le, derniere_utilisation)
             VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 1 DAY), NOW())'
        )->execute([$userId, hash('sha256', $jeton)]);

        return $jeton;
    }

    protected function creerEtablissement(int $userId, string $type = 'bar', string $verification = 'non_requise'): int
    {
        $this->pdo->prepare(
            "INSERT INTO etablissements (user_id, nom, type, verification, adresse, ville)
             VALUES (?, 'Lieu d essai', ?, ?, '1 rue d Essai', 'Clermont-Ferrand')"
        )->execute([$userId, $type, $verification]);

        return (int) $this->pdo->lastInsertId();
    }

    /** @param string $quand expression SQL, par exemple « DATE_ADD(NOW(), INTERVAL 2 DAY) » */
    protected function creerEvenement(int $etablissement, string $quand, ?float $prix = null, ?int $reduction = null): int
    {
        $this->pdo->prepare(
            "INSERT INTO evenements (etablissement_id, titre, type, date_heure, quota, prix_normal, reduction)
             VALUES (?, 'Soirée d essai', 'bar', $quand, 50, ?, ?)"
        )->execute([$etablissement, $prix, $reduction]);

        return (int) $this->pdo->lastInsertId();
    }

    protected function inscrire(int $userId, int $evenement, string $statut = 'inscrit'): string
    {
        $code = bin2hex(random_bytes(8));
        $this->pdo->prepare('INSERT INTO inscriptions (user_id, evenement_id, qr_code, statut) VALUES (?, ?, ?, ?)')
            ->execute([$userId, $evenement, $code, $statut]);

        return $code;
    }

    /** @param list<mixed> $params */
    protected function valeur(string $sql, array $params = []): mixed
    {
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);

        return $stmt->fetchColumn();
    }

    private static function portLibre(): int
    {
        $socket = stream_socket_server('tcp://127.0.0.1:0');
        if ($socket === false) {
            self::fail('Aucun port libre pour le serveur de test.');
        }
        $nom = (string) stream_socket_get_name($socket, false);
        fclose($socket);

        return (int) substr($nom, strrpos($nom, ':') + 1);
    }

    private static function nulle(): string
    {
        return DIRECTORY_SEPARATOR === '\\' ? 'NUL' : '/dev/null';
    }
}

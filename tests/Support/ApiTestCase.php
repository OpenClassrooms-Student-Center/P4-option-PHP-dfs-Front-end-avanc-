<?php

declare(strict_types=1);

namespace Tests\Support;

use PHPUnit\Framework\TestCase;

/**
 * Base des tests d'intégration HTTP : chaque test repart d'une base seedée
 * isolée et autonome (aucun état partagé entre tests), connexion des comptes
 * du seed et raccourcis d'assertions / fabriques de fixtures.
 */
abstract class ApiTestCase extends TestCase
{
    /** @var array<string, string> email => id */
    protected static array $userIds = [];

    /** @var array<string, string> localpart => token JWT */
    protected static array $tokens = [];

    /** @var array<string, string> nom du projet => id */
    protected static array $projectIds = [];

    protected static string $ecommerce = '';
    protected static string $rh = '';

    /** Projet dédié aux tests de la classe (propriétaire alice, bob admin, caroline contributrice). */
    protected static string $projectId = '';

    public static function setUpBeforeClass(): void
    {
        TestDatabase::reset();
        self::loadFixtures();

        $probe = self::request('GET', '/projects/' . self::$ecommerce, self::$tokens['alice']);
        if ($probe->status !== 200) {
            throw new \RuntimeException(
                "Le serveur de test n'utilise pas database/test.sqlite (HTTP {$probe->status}). " .
                'Lancez `DB_PATH=database/test.sqlite composer start` puis relancez les tests.'
            );
        }

        self::$projectId = self::createProjectFixture();
    }

    /**
     * Crée en base un projet isolé par classe : alice propriétaire, bob administrateur,
     * caroline contributrice, emma non-membre.
     */
    private static function createProjectFixture(): string
    {
        $projectId = 'proj-test-' . bin2hex(random_bytes(8));
        $now = \App\Support\Clock::now();
        $pdo = TestDatabase::pdo();
        $pdo->prepare(
            'INSERT INTO projects (id, name, description, ownerId, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)'
        )->execute([$projectId, 'Projet de test', null, self::userId('alice'), $now, $now]);

        $member = $pdo->prepare(
            'INSERT INTO project_members (id, role, joinedAt, userId, projectId) VALUES (?, ?, ?, ?, ?)'
        );
        $member->execute(['pm-test-' . bin2hex(random_bytes(8)), 'ADMIN', $now, self::userId('bob'), $projectId]);
        $member->execute(['pm-test-' . bin2hex(random_bytes(8)), 'CONTRIBUTOR', $now, self::userId('caroline'), $projectId]);

        return $projectId;
    }

    protected static function loadFixtures(): void
    {
        $pdo = TestDatabase::pdo();

        self::$userIds = [];
        foreach ($pdo->query('SELECT email, id FROM users') as $row) {
            self::$userIds[$row['email']] = $row['id'];
        }

        self::$projectIds = [];
        foreach ($pdo->query('SELECT name, id FROM projects') as $row) {
            self::$projectIds[$row['name']] = $row['id'];
        }
        self::$ecommerce = self::$projectIds['Application E-commerce'];
        self::$rh = self::$projectIds['Système de Gestion RH'];

        self::$tokens = [
            'alice' => self::login('alice@example.com'),
            'bob' => self::login('bob@example.com'),
            'caroline' => self::login('caroline@example.com'),
            'emma' => self::login('emma@example.com'),
        ];
    }

    protected static function userId(string $localpart): string
    {
        return self::$userIds[$localpart . '@example.com'];
    }

    protected static function login(string $email): string
    {
        $response = self::request('POST', '/auth/login', null, [
            'email' => $email,
            'password' => 'P@ssword123',
        ]);
        if ($response->status !== 200 || !isset($response->json['data']['token'])) {
            throw new \RuntimeException("Connexion impossible pour $email : HTTP {$response->status} — {$response->raw}");
        }

        return $response->json['data']['token'];
    }

    protected static function request(string $method, string $path, ?string $token = null, mixed $body = null): ApiResponse
    {
        $curl = curl_init(TestServer::baseUrl() . $path);
        $headers = ['Accept: application/json'];
        $options = [
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 10,
        ];
        if ($token !== null) {
            $headers[] = 'Authorization: Bearer ' . $token;
        }
        if ($body !== null) {
            $headers[] = 'Content-Type: application/json';
            $options[CURLOPT_POSTFIELDS] = json_encode($body, JSON_UNESCAPED_UNICODE);
        }
        $options[CURLOPT_HTTPHEADER] = $headers;
        curl_setopt_array($curl, $options);

        $raw = curl_exec($curl);
        if ($raw === false) {
            $error = curl_error($curl);
            curl_close($curl);
            throw new \RuntimeException("Échec cURL $method $path : $error");
        }
        $status = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
        curl_close($curl);

        $json = json_decode($raw, true);

        return new ApiResponse($status, is_array($json) ? $json : null, (string) $raw);
    }

    protected static function taskPath(string $taskId, ?string $projectId = null): string
    {
        return '/projects/' . ($projectId ?? self::$projectId) . '/tasks/' . $taskId;
    }

    protected static function commentsPath(string $taskId, ?string $projectId = null): string
    {
        return self::taskPath($taskId, $projectId) . '/comments';
    }

    /**
     * Crée une tâche via l'API et renvoie sa représentation complète.
     *
     * @param array<string, mixed> $payload
     * @return array<string, mixed>
     */
    protected static function createTask(string $token, array $payload, ?string $projectId = null): array
    {
        $response = self::request('POST', '/projects/' . ($projectId ?? self::$projectId) . '/tasks', $token, $payload);
        self::assertStatus(201, $response);

        return $response->json['data']['task'];
    }

    /**
     * Ajoute un commentaire via l'API et renvoie sa représentation complète.
     *
     * @return array<string, mixed>
     */
    protected static function createComment(string $taskId, string $token, string $content): array
    {
        $response = self::request('POST', self::commentsPath($taskId), $token, ['content' => $content]);
        self::assertStatus(201, $response);

        return $response->json['data']['comment'];
    }

    protected static function firstTaskId(string $projectId): string
    {
        $statement = TestDatabase::pdo()->prepare('SELECT id FROM tasks WHERE projectId = ? LIMIT 1');
        $statement->execute([$projectId]);

        return (string) $statement->fetchColumn();
    }

    protected static function assertStatus(int $expected, ApiResponse $response, string $context = ''): void
    {
        self::assertSame(
            $expected,
            $response->status,
            trim("$context HTTP inattendu : " . $response->raw),
        );
    }

    protected static function assertError(int $status, string $code, ApiResponse $response): void
    {
        self::assertSame($status, $response->status, 'HTTP inattendu : ' . $response->raw);
        self::assertFalse($response->json['success'] ?? null, 'success doit valoir false : ' . $response->raw);
        self::assertSame($code, $response->json['error'] ?? null, "Code d'erreur inattendu : " . $response->raw);
    }

    protected static function assertValidationError(ApiResponse $response, ?string $field = null): void
    {
        self::assertError(400, 'VALIDATION_ERROR', $response);
        $errors = $response->json['data']['errors'] ?? [];
        self::assertNotEmpty($errors, 'errors[] manquant : ' . $response->raw);
        if ($field !== null) {
            self::assertContains($field, array_column($errors, 'field'), 'Champ en erreur inattendu : ' . $response->raw);
        }
    }
}

<?php

declare(strict_types=1);

namespace Tests\Support;

use PHPUnit\Framework\TestCase;

/**
 * Base des tests d'intégration HTTP : serveur de test, base seedée isolée,
 * connexion des comptes du seed et raccourcis d'assertions.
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

    public static function setUpBeforeClass(): void
    {
        TestDatabase::reset();
        self::loadFixtures();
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

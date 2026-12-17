<?php

declare(strict_types=1);

namespace Tests\Support;

/**
 * Client du serveur local lancé par `composer start` (http://localhost:8000),
 * démarré avec la base de test : DB_PATH=database/test.sqlite composer start.
 */
final class TestServer
{
    private const DEFAULT_URL = 'http://localhost:8000';

    private static ?string $baseUrl = null;

    public static function start(): void
    {
        $url = rtrim((string) (getenv('TEST_API_URL') ?: self::DEFAULT_URL), '/');
        $health = @file_get_contents($url . '/health');

        if (!is_string($health) || !str_contains($health, '"success":true')) {
            throw new \RuntimeException(
                "Serveur de test introuvable sur $url : lancez `DB_PATH=database/test.sqlite composer start` puis relancez les tests."
            );
        }

        self::$baseUrl = $url;
    }

    public static function stop(): void
    {
        self::$baseUrl = null;
        TestDatabase::remove();
    }

    public static function baseUrl(): string
    {
        if (self::$baseUrl === null) {
            throw new \RuntimeException('Serveur de test non vérifié');
        }

        return self::$baseUrl;
    }
}

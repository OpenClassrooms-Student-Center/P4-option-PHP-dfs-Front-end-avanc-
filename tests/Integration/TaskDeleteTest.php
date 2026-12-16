<?php

declare(strict_types=1);

namespace Tests\Integration;

use Tests\Support\ApiTestCase;
use Tests\Support\TestDatabase;

/**
 * S3 — Suppression de tâche : 7 vérifications (#35 à #41).
 */
final class TaskDeleteTest extends ApiTestCase
{
    private static string $taskId = '';
    private static string $rhTaskId = '';

    public static function setUpBeforeClass(): void
    {
        parent::setUpBeforeClass();

        $response = self::request('POST', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['alice'], [
            'title' => 'Tâche à supprimer',
        ]);
        if ($response->status !== 201) {
            throw new \RuntimeException('Fixture tâche à supprimer impossible : ' . $response->raw);
        }
        self::$taskId = $response->json['data']['task']['id'];

        $statement = TestDatabase::pdo()->prepare('SELECT id FROM tasks WHERE projectId = ? LIMIT 1');
        $statement->execute([self::$rh]);
        self::$rhTaskId = (string) $statement->fetchColumn();
    }

    private static function taskPath(string $taskId): string
    {
        return '/projects/' . self::$ecommerce . '/tasks/' . $taskId;
    }

    public function test35SuppressionInconnue404(): void
    {
        $response = self::request('DELETE', self::taskPath('inconnu'), self::$tokens['alice']);
        self::assertError(404, 'TASK_NOT_FOUND', $response);
    }

    public function test36SuppressionTacheHorsProjet404(): void
    {
        $response = self::request('DELETE', self::taskPath(self::$rhTaskId), self::$tokens['alice']);
        self::assertError(404, 'TASK_NOT_FOUND', $response);
    }

    public function test37TacheHorsProjetNonSupprimee(): void
    {
        $statement = TestDatabase::pdo()->prepare('SELECT COUNT(*) FROM tasks WHERE id = ?');
        $statement->execute([self::$rhTaskId]);
        self::assertSame(1, (int) $statement->fetchColumn());
    }

    public function test38SuppressionNonMembre403(): void
    {
        $response = self::request('DELETE', self::taskPath(self::$taskId), self::$tokens['emma']);
        self::assertError(403, 'FORBIDDEN', $response);
    }

    public function test39Suppression200SansData(): void
    {
        $response = self::request('DELETE', self::taskPath(self::$taskId), self::$tokens['caroline']);
        self::assertStatus(200, $response);
        self::assertTrue($response->json['success']);
        self::assertArrayNotHasKey('data', $response->json);
    }

    public function test40GetApresSuppression404(): void
    {
        $response = self::request('GET', self::taskPath(self::$taskId), self::$tokens['caroline']);
        self::assertError(404, 'TASK_NOT_FOUND', $response);
    }

    public function test41ReSuppression404(): void
    {
        $response = self::request('DELETE', self::taskPath(self::$taskId), self::$tokens['caroline']);
        self::assertError(404, 'TASK_NOT_FOUND', $response);
    }
}

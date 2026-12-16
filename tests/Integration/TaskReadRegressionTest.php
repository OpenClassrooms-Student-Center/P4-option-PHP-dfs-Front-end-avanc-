<?php

declare(strict_types=1);

namespace Tests\Integration;

use App\Repositories\TaskRepository;
use Tests\Support\ApiTestCase;
use Tests\Support\CountingPdo;
use Tests\Support\TestDatabase;

/**
 * Non-régression des lectures de la PR #1 : 4 vérifications.
 */
final class TaskReadRegressionTest extends ApiTestCase
{
    public function testListeTrieeParUrgence(): void
    {
        $response = self::request('GET', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['caroline']);
        self::assertStatus(200, $response);
        $tasks = $response->json['data']['tasks'];

        self::assertSame(
            ['URGENT', 'HIGH', 'HIGH', 'MEDIUM', 'LOW'],
            array_column($tasks, 'priority'),
        );

        $ranks = ['URGENT' => 0, 'HIGH' => 1, 'MEDIUM' => 2, 'LOW' => 3];
        for ($i = 0; $i < count($tasks) - 1; $i++) {
            $current = $tasks[$i];
            $next = $tasks[$i + 1];
            $rankOrder = $ranks[$current['priority']] <=> $ranks[$next['priority']];
            self::assertLessThanOrEqual(0, $rankOrder);
            if ($rankOrder === 0) {
                self::assertLessThanOrEqual(
                    0,
                    ($current['dueDate'] ?? '9999') <=> ($next['dueDate'] ?? '9999'),
                    'À priorité égale, la tâche la plus proche doit passer en premier',
                );
            }
        }
    }

    public function testDetailTacheHorsProjet404(): void
    {
        $statement = TestDatabase::pdo()->prepare('SELECT id FROM tasks WHERE projectId = ? LIMIT 1');
        $statement->execute([self::$rh]);
        $rhTaskId = (string) $statement->fetchColumn();

        $response = self::request(
            'GET',
            '/projects/' . self::$ecommerce . '/tasks/' . $rhTaskId,
            self::$tokens['alice'],
        );
        self::assertError(404, 'TASK_NOT_FOUND', $response);
    }

    public function testListeNonMembre403(): void
    {
        $response = self::request('GET', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['emma']);
        self::assertError(403, 'FORBIDDEN', $response);
    }

    public function testLectureListeEnTroisRequetes(): void
    {
        $pdo = new CountingPdo('sqlite:' . TestDatabase::path());
        $repository = new TaskRepository($pdo);

        $tasks = $repository->findByProject(self::$ecommerce);

        self::assertCount(5, $tasks);
        self::assertSame(3, $pdo->queryCount, 'La liste doit être hydratée en 3 requêtes constantes (pas de N+1)');
    }
}

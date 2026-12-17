<?php

declare(strict_types=1);

namespace Tests\Integration;

use App\Repositories\TaskRepository;
use PDOException;
use Tests\Support\ApiTestCase;
use Tests\Support\TestDatabase;

/**
 * Atomicité des écritures de tâches et de leurs assignations (accès direct
 * aux repositories sur une base de test neuve).
 */
final class TransactionTest extends ApiTestCase
{
    /** @var array{title: string, description: ?string, status: string, priority: string, dueDate: ?string} */
    private const FIELDS = [
        'title' => 'Tâche transactionnelle',
        'description' => null,
        'status' => 'TODO',
        'priority' => 'MEDIUM',
        'dueDate' => null,
    ];

    /** Un assigné inexistant fait échouer la transaction : création et mise à jour sont intégralement annulées. */
    public function testTaskWritesRollBackOnInvalidAssignee(): void
    {
        $pdo = TestDatabase::pdo();
        $repository = new TaskRepository($pdo);

        $tasksBefore = (int) $pdo->query('SELECT COUNT(*) FROM tasks')->fetchColumn();
        $assigneesBefore = (int) $pdo->query('SELECT COUNT(*) FROM task_assignees')->fetchColumn();

        $createException = null;
        try {
            $repository->create(
                self::$ecommerce,
                self::userId('alice'),
                self::FIELDS,
                ['utilisateur-inexistant'],
            );
        } catch (PDOException $caught) {
            $createException = $caught;
        }
        self::assertInstanceOf(PDOException::class, $createException, 'La clé étrangère invalide doit faire échouer la transaction');
        self::assertSame($tasksBefore, (int) $pdo->query('SELECT COUNT(*) FROM tasks')->fetchColumn());
        self::assertSame($assigneesBefore, (int) $pdo->query('SELECT COUNT(*) FROM task_assignees')->fetchColumn());

        $taskId = self::firstTaskId(self::$ecommerce);
        $statement = $pdo->prepare('SELECT title, updatedAt FROM tasks WHERE id = ?');
        $statement->execute([$taskId]);
        $before = $statement->fetch();
        $statement->closeCursor();
        unset($statement);

        $updateException = null;
        try {
            $repository->update(
                self::$ecommerce,
                $taskId,
                ['title' => 'TITRE MODIFIÉ'],
                ['utilisateur-inexistant'],
            );
        } catch (PDOException $caught) {
            $updateException = $caught;
        }
        self::assertInstanceOf(PDOException::class, $updateException);
        $after = $pdo->prepare('SELECT title, updatedAt FROM tasks WHERE id = ?');
        $after->execute([$taskId]);
        $afterRow = $after->fetch();
        $after->closeCursor();
        unset($after);
        self::assertSame($before, $afterRow, 'Titre et updatedAt ne doivent pas avoir changé');

        $missing = $repository->update(
            self::$ecommerce,
            'tache-inexistante',
            ['title' => 'x'],
            ['utilisateur-inexistant'],
        );
        self::assertNull($missing);
    }
}

<?php

declare(strict_types=1);

namespace Tests\Integration;

use App\Repositories\TaskRepository;
use PDOException;
use Tests\Support\ApiTestCase;
use Tests\Support\TestDatabase;

/**
 * Atomicité des écritures de tâches : 3 vérifications sur les repositories.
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

    public function testRollbackCreationSiAssigneInvalide(): void
    {
        $pdo = TestDatabase::pdo();
        $repository = new TaskRepository($pdo);
        $tasksBefore = (int) $pdo->query('SELECT COUNT(*) FROM tasks')->fetchColumn();
        $assigneesBefore = (int) $pdo->query('SELECT COUNT(*) FROM task_assignees')->fetchColumn();

        $exception = null;
        try {
            $repository->create(
                self::$ecommerce,
                self::userId('alice'),
                self::FIELDS,
                ['utilisateur-inexistant'],
            );
        } catch (PDOException $caught) {
            $exception = $caught;
        }

        self::assertInstanceOf(PDOException::class, $exception, 'La clé étrangère invalide doit faire échouer la transaction');
        self::assertSame($tasksBefore, (int) $pdo->query('SELECT COUNT(*) FROM tasks')->fetchColumn());
        self::assertSame($assigneesBefore, (int) $pdo->query('SELECT COUNT(*) FROM task_assignees')->fetchColumn());
    }

    public function testRollbackMiseAJourSiAssigneInvalide(): void
    {
        $pdo = TestDatabase::pdo();
        $repository = new TaskRepository($pdo);
        $taskId = (string) $pdo->query("SELECT id FROM tasks WHERE projectId = '" . self::$ecommerce . "' LIMIT 1")->fetchColumn();

        $statement = $pdo->prepare('SELECT title, updatedAt FROM tasks WHERE id = ?');
        $statement->execute([$taskId]);
        $before = $statement->fetch();

        $exception = null;
        try {
            $repository->update(
                self::$ecommerce,
                $taskId,
                ['title' => 'TITRE MODIFIÉ'],
                ['utilisateur-inexistant'],
            );
        } catch (PDOException $caught) {
            $exception = $caught;
        }

        self::assertInstanceOf(PDOException::class, $exception);
        $statement->execute([$taskId]);
        self::assertSame($before, $statement->fetch(), 'Titre et updatedAt ne doivent pas avoir changé');
    }

    public function testMiseAJourTacheInexistanteRetourneNull(): void
    {
        $repository = new TaskRepository(TestDatabase::pdo());

        $result = $repository->update(
            self::$ecommerce,
            'tache-inexistante',
            ['title' => 'x'],
            ['utilisateur-inexistant'],
        );

        self::assertNull($result);
    }
}

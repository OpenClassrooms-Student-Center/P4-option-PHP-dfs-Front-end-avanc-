<?php

declare(strict_types=1);

namespace Tests\Integration;

use App\Repositories\TaskRepository;
use Tests\Support\ApiTestCase;
use Tests\Support\CountingPdo;
use Tests\Support\TestDatabase;

/**
 * Écritures et lecture des tâches : chaque test est autonome et prépare ses
 * propres fixtures sur une base seedée neuve.
 */
final class TaskTest extends ApiTestCase
{
    /** Création avec le seul titre : valeurs par défaut, normalisation et visibilité dans la liste. */
    public function testCreateMinimalTaskWithDefaults(): void
    {
        $listBefore = self::request('GET', '/projects/' . self::$projectId . '/tasks', self::$tokens['caroline']);
        self::assertStatus(200, $listBefore);
        $initialCount = count($listBefore->json['data']['tasks']);

        $task = self::createTask(self::$tokens['caroline'], ['title' => '  Tâche minimale  ']);

        self::assertSame('Tâche minimale', $task['title']);
        self::assertSame('TODO', $task['status']);
        self::assertSame('MEDIUM', $task['priority']);
        self::assertNull($task['description']);
        self::assertNull($task['dueDate']);
        self::assertSame(self::userId('caroline'), $task['creatorId']);
        self::assertSame('caroline@example.com', $task['creator']['email']);
        self::assertSame(self::$projectId, $task['projectId']);
        self::assertSame(self::$projectId, $task['project']['id']);
        self::assertSame('Projet de test', $task['project']['name']);
        self::assertSame([], $task['assignees']);
        self::assertSame([], $task['comments']);

        $listAfter = self::request('GET', '/projects/' . self::$projectId . '/tasks', self::$tokens['caroline']);
        self::assertStatus(200, $listAfter);
        self::assertCount($initialCount + 1, $listAfter->json['data']['tasks']);
        self::assertContains($task['id'], array_column($listAfter->json['data']['tasks'], 'id'));
    }

    /** Création complète : tous les champs persistés, date normalisée et doublons d'assignés dédupliqués. */
    public function testCreateCompleteTaskWithAssignees(): void
    {
        $task = self::createTask(self::$tokens['alice'], [
            'title' => 'Tâche complète',
            'description' => '  desc  ',
            'status' => 'IN_PROGRESS',
            'priority' => 'HIGH',
            'dueDate' => '2026-12-31',
            'assigneeIds' => [self::userId('alice'), self::userId('bob'), self::userId('alice')],
        ]);

        self::assertSame('desc', $task['description']);
        self::assertSame('IN_PROGRESS', $task['status']);
        self::assertSame('HIGH', $task['priority']);
        self::assertSame('2026-12-31T00:00:00.000Z', $task['dueDate']);
        self::assertSame(self::userId('alice'), $task['creatorId']);

        $assignees = array_column($task['assignees'], 'userId');
        self::assertCount(2, $assignees, 'Les doublons assigneeIds doivent être dédupliqués');
        self::assertEqualsCanonicalizing([self::userId('alice'), self::userId('bob')], $assignees);
    }

    /** Tous les cas de validation de création : champs invalides, corps vide et liste d'assignés trop longue. */
    public function testRejectInvalidTaskPayload(): void
    {
        $invalidPayloads = [
            'titre vide' => [['title' => ''], 'title'],
            'titre court' => [['title' => 'a'], 'title'],
            'statut inconnu' => [['title' => 'Titre valide', 'status' => 'OPEN'], 'status'],
            'priorité inconnue' => [['title' => 'Titre valide', 'priority' => 'HUGE'], 'priority'],
            'date invalide' => [['title' => 'Titre valide', 'dueDate' => 'pas-une-date'], 'dueDate'],
            'assigneeIds non liste' => [['title' => 'Titre valide', 'assigneeIds' => 'abc'], 'assigneeIds'],
            'assigneeIds id vide' => [['title' => 'Titre valide', 'assigneeIds' => ['']], 'assigneeIds[0]'],
            'assigneeIds id non chaîne' => [['title' => 'Titre valide', 'assigneeIds' => [123]], 'assigneeIds[0]'],
        ];

        foreach ($invalidPayloads as $label => [$payload, $field]) {
            $response = self::request('POST', '/projects/' . self::$projectId . '/tasks', self::$tokens['caroline'], $payload);
            self::assertValidationError($response, $field);
        }

        $emptyBody = self::request('POST', '/projects/' . self::$projectId . '/tasks', self::$tokens['caroline'], null);
        self::assertValidationError($emptyBody, 'title');

        $tooMany = self::request('POST', '/projects/' . self::$projectId . '/tasks', self::$tokens['caroline'], [
            'title' => "Trop d'assignés",
            'assigneeIds' => array_map(static fn (int $i): string => 'u' . $i, range(0, 50)),
        ]);
        self::assertValidationError($tooMany, 'assigneeIds');
    }

    /** Un assigné qui n'est pas membre du projet est refusé, seul ou mêlé à des membres valides. */
    public function testRejectAssigneesOutsideProject(): void
    {
        $single = self::request('POST', '/projects/' . self::$projectId . '/tasks', self::$tokens['caroline'], [
            'title' => 'Hors membre',
            'assigneeIds' => [self::userId('emma')],
        ]);
        self::assertError(400, 'INVALID_ASSIGNEES', $single);

        $mixed = self::request('POST', '/projects/' . self::$projectId . '/tasks', self::$tokens['caroline'], [
            'title' => 'Mixte',
            'assigneeIds' => [self::userId('alice'), self::userId('emma')],
        ]);
        self::assertError(400, 'INVALID_ASSIGNEES', $mixed);
    }

    /** Un non-membre ne peut ni créer, ni modifier, ni supprimer une tâche ; sans jeton, l'accès est refusé. */
    public function testRejectNonMemberForTaskWrites(): void
    {
        $task = self::createTask(self::$tokens['alice'], ['title' => 'Tâche protégée']);

        $create = self::request('POST', '/projects/' . self::$projectId . '/tasks', self::$tokens['emma'], ['title' => 'Intrusion']);
        self::assertError(403, 'FORBIDDEN', $create);

        $update = self::request('PUT', self::taskPath($task['id']), self::$tokens['emma'], ['title' => 'Intrusion']);
        self::assertError(403, 'FORBIDDEN', $update);

        $delete = self::request('DELETE', self::taskPath($task['id']), self::$tokens['emma']);
        self::assertError(403, 'FORBIDDEN', $delete);

        $anonymous = self::request('GET', '/projects/' . self::$projectId . '/tasks');
        self::assertError(401, 'UNAUTHORIZED', $anonymous);
    }

    /** Mise à jour partielle : seuls les champs fournis changent, les assignés sont conservés sans assigneeIds, un corps vide est sans effet. */
    public function testPreserveTaskFieldsOnPartialUpdate(): void
    {
        $task = self::createTask(self::$tokens['alice'], [
            'title' => 'Titre initial',
            'description' => 'desc initiale',
            'status' => 'IN_PROGRESS',
            'priority' => 'HIGH',
            'dueDate' => '2026-12-31',
            'assigneeIds' => [self::userId('alice'), self::userId('bob')],
        ]);

        $partial = self::request('PUT', self::taskPath($task['id']), self::$tokens['caroline'], ['title' => 'Titre modifié']);
        self::assertStatus(200, $partial);
        $updated = $partial->json['data']['task'];
        self::assertSame('Titre modifié', $updated['title']);
        self::assertSame('IN_PROGRESS', $updated['status']);
        self::assertSame('HIGH', $updated['priority']);
        self::assertSame('2026-12-31T00:00:00.000Z', $updated['dueDate']);
        self::assertSame('desc initiale', $updated['description']);
        self::assertEqualsCanonicalizing(
            [self::userId('alice'), self::userId('bob')],
            array_column($updated['assignees'], 'userId'),
        );

        $noop = self::request('PUT', self::taskPath($task['id']), self::$tokens['bob'], (object) []);
        self::assertStatus(200, $noop);
        self::assertSame('Titre modifié', $noop->json['data']['task']['title']);
        self::assertEqualsCanonicalizing(
            [self::userId('alice'), self::userId('bob')],
            array_column($noop->json['data']['task']['assignees'], 'userId'),
        );
    }

    /** Effacement des champs nullables, mise à jour des enums et remplacement complet de la liste d'assignés. */
    public function testClearFieldsAndReplaceAssignees(): void
    {
        $task = self::createTask(self::$tokens['alice'], [
            'title' => 'Tâche à faire évoluer',
            'description' => 'desc',
            'status' => 'IN_PROGRESS',
            'priority' => 'HIGH',
            'dueDate' => '2026-12-31',
            'assigneeIds' => [self::userId('alice'), self::userId('bob')],
        ]);

        $cleared = self::request('PUT', self::taskPath($task['id']), self::$tokens['caroline'], [
            'description' => null,
            'dueDate' => null,
            'status' => 'DONE',
            'priority' => 'LOW',
        ]);
        self::assertStatus(200, $cleared);
        $fields = $cleared->json['data']['task'];
        self::assertNull($fields['description']);
        self::assertNull($fields['dueDate']);
        self::assertSame('DONE', $fields['status']);
        self::assertSame('LOW', $fields['priority']);

        $replace = self::request('PUT', self::taskPath($task['id']), self::$tokens['bob'], [
            'assigneeIds' => [self::userId('caroline')],
        ]);
        self::assertStatus(200, $replace);
        self::assertSame([self::userId('caroline')], array_column($replace->json['data']['task']['assignees'], 'userId'));

        $multiple = self::request('PUT', self::taskPath($task['id']), self::$tokens['bob'], [
            'assigneeIds' => [self::userId('bob'), self::userId('alice')],
        ]);
        self::assertStatus(200, $multiple);
        self::assertEqualsCanonicalizing(
            [self::userId('bob'), self::userId('alice')],
            array_column($multiple->json['data']['task']['assignees'], 'userId'),
        );

        $empty = self::request('PUT', self::taskPath($task['id']), self::$tokens['bob'], ['assigneeIds' => []]);
        self::assertStatus(200, $empty);
        self::assertSame([], $empty->json['data']['task']['assignees']);
    }

    /** Validation d'une mise à jour : titre invalide, assigné hors projet et priorité de la validation sur le 404. */
    public function testRejectInvalidTaskUpdate(): void
    {
        $task = self::createTask(self::$tokens['alice'], ['title' => 'Tâche valide']);

        $emptyTitle = self::request('PUT', self::taskPath($task['id']), self::$tokens['bob'], ['title' => '']);
        self::assertValidationError($emptyTitle, 'title');

        $outsideAssignee = self::request('PUT', self::taskPath($task['id']), self::$tokens['bob'], [
            'assigneeIds' => [self::userId('emma')],
        ]);
        self::assertError(400, 'INVALID_ASSIGNEES', $outsideAssignee);

        $unknownInvalid = self::request('PUT', self::taskPath('inconnu'), self::$tokens['alice'], ['title' => '']);
        self::assertValidationError($unknownInvalid, 'title');
    }

    /** Toute écriture sur une tâche est bornée au projet de l'URL ; une suppression ne touche jamais un autre projet. */
    public function testScopeTaskWritesToProject(): void
    {
        $rhTaskId = self::firstTaskId(self::$rh);

        $updateOther = self::request('PUT', self::taskPath($rhTaskId), self::$tokens['alice'], ['title' => 'Détournement']);
        self::assertError(404, 'TASK_NOT_FOUND', $updateOther);

        $deleteOther = self::request('DELETE', self::taskPath($rhTaskId), self::$tokens['alice']);
        self::assertError(404, 'TASK_NOT_FOUND', $deleteOther);

        $stillThere = TestDatabase::pdo()->prepare('SELECT COUNT(*) FROM tasks WHERE id = ?');
        $stillThere->execute([$rhTaskId]);
        self::assertSame(1, (int) $stillThere->fetchColumn(), "La tâche d'un autre projet ne doit pas être supprimée");
        $stillThere->closeCursor();
        unset($stillThere);

        $updateUnknown = self::request('PUT', self::taskPath('inconnu'), self::$tokens['alice'], ['title' => 'Fantôme']);
        self::assertError(404, 'TASK_NOT_FOUND', $updateUnknown);

        $deleteUnknown = self::request('DELETE', self::taskPath('inconnu'), self::$tokens['alice']);
        self::assertError(404, 'TASK_NOT_FOUND', $deleteUnknown);

        $task = self::createTask(self::$tokens['alice'], ['title' => 'Tâche éphémère']);
        $firstDelete = self::request('DELETE', self::taskPath($task['id']), self::$tokens['caroline']);
        self::assertStatus(200, $firstDelete);

        $secondDelete = self::request('DELETE', self::taskPath($task['id']), self::$tokens['caroline']);
        self::assertError(404, 'TASK_NOT_FOUND', $secondDelete);
    }

    /** Suppression d'une tâche : réponse 200 sans data, disparition de la tâche et cascade sur assignations et commentaires. */
    public function testDeleteTaskCascadesRelations(): void
    {
        $task = self::createTask(self::$tokens['alice'], [
            'title' => 'Tâche commentée',
            'assigneeIds' => [self::userId('alice')],
        ]);
        self::createComment($task['id'], self::$tokens['caroline'], 'Premier');
        self::createComment($task['id'], self::$tokens['bob'], 'Deuxième');

        $pdo = TestDatabase::pdo();
        $count = static function (string $table) use ($pdo, $task): int {
            $statement = $pdo->prepare("SELECT COUNT(*) FROM $table WHERE taskId = ?");
            $statement->execute([$task['id']]);

            return (int) $statement->fetchColumn();
        };
        self::assertSame(1, $count('task_assignees'));
        self::assertSame(2, $count('comments'));

        $delete = self::request('DELETE', self::taskPath($task['id']), self::$tokens['alice']);
        self::assertStatus(200, $delete);
        self::assertTrue($delete->json['success']);
        self::assertArrayNotHasKey('data', $delete->json);

        self::assertSame(0, $count('task_assignees'));
        self::assertSame(0, $count('comments'));

        $after = self::request('GET', self::taskPath($task['id']), self::$tokens['alice']);
        self::assertError(404, 'TASK_NOT_FOUND', $after);
    }

    /** Non-régression lecture : tri par urgence, hydratation en 3 requêtes constantes, bornage au projet et aux membres. */
    public function testListTasksByUrgencyWithConstantQueries(): void
    {
        $response = self::request('GET', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['caroline']);
        self::assertStatus(200, $response);
        $tasks = $response->json['data']['tasks'];

        self::assertSame(['URGENT', 'HIGH', 'HIGH', 'MEDIUM', 'LOW'], array_column($tasks, 'priority'));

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

        $pdo = new CountingPdo('sqlite:' . TestDatabase::path());
        $repository = new TaskRepository($pdo);
        self::assertCount(5, $repository->findByProject(self::$ecommerce));
        self::assertSame(3, $pdo->queryCount, 'La liste doit être hydratée en 3 requêtes constantes (pas de N+1)');

        $rhTaskId = self::firstTaskId(self::$rh);
        $detailOther = self::request('GET', self::taskPath($rhTaskId), self::$tokens['alice']);
        self::assertError(404, 'TASK_NOT_FOUND', $detailOther);

        $nonMemberList = self::request('GET', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['emma']);
        self::assertError(403, 'FORBIDDEN', $nonMemberList);

        $nonMemberDetail = self::request('GET', self::taskPath($tasks[0]['id']), self::$tokens['emma']);
        self::assertError(403, 'FORBIDDEN', $nonMemberDetail);
    }

    /** Progression projet : _count expose le nombre total de tâches et celles terminées (DONE). */
    public function testProjectCountsExposeDoneTasks(): void
    {
        $before = self::request('GET', '/projects/' . self::$projectId, self::$tokens['caroline']);
        self::assertStatus(200, $before);
        $base = $before->json['data']['project']['_count'];
        self::assertIsInt($base['tasks']);
        self::assertIsInt($base['doneTasks']);

        $first = self::createTask(self::$tokens['alice'], ['title' => 'Première tâche']);
        $second = self::createTask(self::$tokens['alice'], [
            'title' => 'Deuxième tâche',
            'status' => 'DONE',
        ]);

        $expected = ['tasks' => $base['tasks'] + 2, 'doneTasks' => $base['doneTasks'] + 1];
        $detail = self::request('GET', '/projects/' . self::$projectId, self::$tokens['caroline']);
        self::assertStatus(200, $detail);
        self::assertSame($expected, $detail->json['data']['project']['_count']);

        $list = self::request('GET', '/projects', self::$tokens['alice']);
        self::assertStatus(200, $list);
        $projects = [];
        foreach ($list->json['data']['projects'] as $project) {
            $projects[$project['id']] = $project;
        }
        self::assertSame($expected, $projects[self::$projectId]['_count']);

        $finish = self::request('PUT', self::taskPath($first['id']), self::$tokens['alice'], ['status' => 'DONE']);
        self::assertStatus(200, $finish);

        $after = self::request('GET', '/projects/' . self::$projectId, self::$tokens['caroline']);
        self::assertStatus(200, $after);
        self::assertSame(
            ['tasks' => $base['tasks'] + 2, 'doneTasks' => $base['doneTasks'] + 2],
            $after->json['data']['project']['_count'],
        );
        self::assertSame('DONE', $second['status']);
    }
}

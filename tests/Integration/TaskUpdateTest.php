<?php

declare(strict_types=1);

namespace Tests\Integration;

use Tests\Support\ApiTestCase;
use Tests\Support\TestDatabase;

/**
 * S2 — Mise à jour de tâche : 15 vérifications (#20 à #34).
 */
final class TaskUpdateTest extends ApiTestCase
{
    private static string $taskId = '';
    private static string $otherTaskId = '';
    private static string $rhTaskId = '';

    /** @var array<string, mixed> */
    private static array $updatedTask = [];

    public static function setUpBeforeClass(): void
    {
        parent::setUpBeforeClass();

        $response = self::request('POST', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['alice'], [
            'title' => 'Tâche complète',
            'description' => 'desc initiale',
            'status' => 'IN_PROGRESS',
            'priority' => 'HIGH',
            'dueDate' => '2026-12-31',
            'assigneeIds' => [self::userId('alice'), self::userId('bob')],
        ]);
        if ($response->status !== 201) {
            throw new \RuntimeException('Fixture tâche à modifier impossible : ' . $response->raw);
        }
        self::$taskId = $response->json['data']['task']['id'];

        $list = self::request('GET', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['alice']);
        foreach ($list->json['data']['tasks'] as $task) {
            if ($task['id'] !== self::$taskId) {
                self::$otherTaskId = $task['id'];
                break;
            }
        }

        $pdo = TestDatabase::pdo();
        $statement = $pdo->prepare('SELECT id FROM tasks WHERE projectId = ? LIMIT 1');
        $statement->execute([self::$rh]);
        self::$rhTaskId = (string) $statement->fetchColumn();
    }

    private static function taskPath(string $taskId): string
    {
        return '/projects/' . self::$ecommerce . '/tasks/' . $taskId;
    }

    public function test20MiseAJourPartielle200(): void
    {
        $response = self::request('PUT', self::taskPath(self::$taskId), self::$tokens['caroline'], [
            'title' => 'Titre modifié',
        ]);
        self::assertStatus(200, $response);
        self::$updatedTask = $response->json['data']['task'];
    }

    public function test21MiseAJourPartielleConserveLeReste(): void
    {
        $task = self::$updatedTask;
        self::assertSame('Titre modifié', $task['title']);
        self::assertSame('IN_PROGRESS', $task['status']);
        self::assertSame('HIGH', $task['priority']);
        self::assertSame('2026-12-31T00:00:00.000Z', $task['dueDate']);
        self::assertSame('desc initiale', $task['description']);
        self::assertEqualsCanonicalizing(
            [self::userId('alice'), self::userId('bob')],
            array_column($task['assignees'], 'userId'),
        );
    }

    public function test22EffacementEtEnums(): void
    {
        $response = self::request('PUT', self::taskPath(self::$taskId), self::$tokens['caroline'], [
            'description' => null,
            'dueDate' => null,
            'status' => 'DONE',
            'priority' => 'LOW',
        ]);
        self::assertStatus(200, $response);
        $task = $response->json['data']['task'];
        self::assertNull($task['description']);
        self::assertNull($task['dueDate']);
        self::assertSame('DONE', $task['status']);
        self::assertSame('LOW', $task['priority']);
    }

    public function test23RemplaceAssignes(): void
    {
        $response = self::request('PUT', self::taskPath(self::$taskId), self::$tokens['bob'], [
            'assigneeIds' => [self::userId('caroline')],
        ]);
        self::assertStatus(200, $response);
        self::assertSame([self::userId('caroline')], array_column($response->json['data']['task']['assignees'], 'userId'));
    }

    public function test24SansAssigneeIdsConserve(): void
    {
        $response = self::request('PUT', self::taskPath(self::$taskId), self::$tokens['bob'], [
            'priority' => 'URGENT',
        ]);
        self::assertStatus(200, $response);
        self::assertSame([self::userId('caroline')], array_column($response->json['data']['task']['assignees'], 'userId'));
    }

    public function test25AssignesMultiples(): void
    {
        $response = self::request('PUT', self::taskPath(self::$taskId), self::$tokens['bob'], [
            'assigneeIds' => [self::userId('bob'), self::userId('alice')],
        ]);
        self::assertStatus(200, $response);
        self::assertEqualsCanonicalizing(
            [self::userId('bob'), self::userId('alice')],
            array_column($response->json['data']['task']['assignees'], 'userId'),
        );
    }

    public function test26VideAssignes(): void
    {
        $response = self::request('PUT', self::taskPath(self::$taskId), self::$tokens['bob'], [
            'assigneeIds' => [],
        ]);
        self::assertStatus(200, $response);
        self::assertSame([], $response->json['data']['task']['assignees']);
    }

    public function test27AssigneNonMembre400(): void
    {
        $response = self::request('PUT', self::taskPath(self::$taskId), self::$tokens['bob'], [
            'assigneeIds' => [self::userId('emma')],
        ]);
        self::assertError(400, 'INVALID_ASSIGNEES', $response);
    }

    public function test28Validation400(): void
    {
        $response = self::request('PUT', self::taskPath(self::$taskId), self::$tokens['bob'], [
            'title' => '',
        ]);
        self::assertValidationError($response, 'title');
    }

    public function test29CorpsVideSansEffet(): void
    {
        $response = self::request('PUT', self::taskPath(self::$taskId), self::$tokens['bob'], (object) []);
        self::assertStatus(200, $response);
        self::assertSame('Titre modifié', $response->json['data']['task']['title']);
    }

    public function test30MiseAJourAutreTache(): void
    {
        $response = self::request('PUT', self::taskPath(self::$otherTaskId), self::$tokens['caroline'], [
            'status' => 'CANCELLED',
        ]);
        self::assertStatus(200, $response);
        self::assertSame('CANCELLED', $response->json['data']['task']['status']);
    }

    public function test31TacheHorsProjet404(): void
    {
        $response = self::request('PUT', self::taskPath(self::$rhTaskId), self::$tokens['alice'], [
            'title' => 'Détournement',
        ]);
        self::assertError(404, 'TASK_NOT_FOUND', $response);
    }

    public function test32TacheInconnue404(): void
    {
        $response = self::request('PUT', self::taskPath('inconnu'), self::$tokens['alice'], [
            'title' => 'Fantôme',
        ]);
        self::assertError(404, 'TASK_NOT_FOUND', $response);
    }

    public function test33NonMembre403(): void
    {
        $response = self::request('PUT', self::taskPath(self::$taskId), self::$tokens['emma'], [
            'title' => 'Intrusion',
        ]);
        self::assertError(403, 'FORBIDDEN', $response);
    }

    public function test34InconnueEtCorpsInvalide400(): void
    {
        $response = self::request('PUT', self::taskPath('inconnu'), self::$tokens['alice'], [
            'title' => '',
        ]);
        self::assertValidationError($response, 'title');
    }
}

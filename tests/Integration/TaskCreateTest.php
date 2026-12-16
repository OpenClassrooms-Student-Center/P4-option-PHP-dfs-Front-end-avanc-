<?php

declare(strict_types=1);

namespace Tests\Integration;

use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\ApiTestCase;

/**
 * S1 — Création de tâche : 19 vérifications (#01 à #19).
 */
final class TaskCreateTest extends ApiTestCase
{
    private static int $initialCount = 0;

    /** @var array<string, mixed> */
    private static array $minimalTask = [];

    /** @var array<string, mixed> */
    private static array $fullTask = [];

    public function test01ListeInitiale(): void
    {
        $response = self::request('GET', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['caroline']);
        self::assertStatus(200, $response);
        $tasks = $response->json['data']['tasks'];
        self::assertCount(5, $tasks);
        self::$initialCount = count($tasks);
    }

    public function test02CreationMinimale201(): void
    {
        $response = self::request('POST', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['caroline'], [
            'title' => '  Tâche minimale  ',
        ]);
        self::assertStatus(201, $response);
        self::assertTrue($response->json['success']);
        self::$minimalTask = $response->json['data']['task'];
    }

    public function test03CreationMinimaleValeursParDefaut(): void
    {
        $task = self::$minimalTask;
        self::assertSame('Tâche minimale', $task['title']);
        self::assertSame('TODO', $task['status']);
        self::assertSame('MEDIUM', $task['priority']);
        self::assertNull($task['description']);
        self::assertNull($task['dueDate']);
        self::assertSame(self::userId('caroline'), $task['creatorId']);
        self::assertSame('caroline@example.com', $task['creator']['email']);
        self::assertSame(self::$ecommerce, $task['projectId']);
        self::assertSame(self::$ecommerce, $task['project']['id']);
        self::assertSame('Application E-commerce', $task['project']['name']);
        self::assertSame([], $task['assignees']);
        self::assertSame([], $task['comments']);
    }

    public function test04CreationComplete201(): void
    {
        $response = self::request('POST', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['alice'], [
            'title' => 'Tâche complète',
            'description' => '  desc  ',
            'status' => 'IN_PROGRESS',
            'priority' => 'HIGH',
            'dueDate' => '2026-12-31',
            'assigneeIds' => [self::userId('alice'), self::userId('bob'), self::userId('alice')],
        ]);
        self::assertStatus(201, $response);
        self::$fullTask = $response->json['data']['task'];
    }

    public function test05CreationCompleteValeurs(): void
    {
        $task = self::$fullTask;
        self::assertSame('desc', $task['description']);
        self::assertSame('IN_PROGRESS', $task['status']);
        self::assertSame('HIGH', $task['priority']);
        self::assertSame('2026-12-31T00:00:00.000Z', $task['dueDate']);
        $assignees = array_column($task['assignees'], 'userId');
        self::assertCount(2, $assignees, 'Les doublons assigneeIds doivent être dédupliqués');
        self::assertEqualsCanonicalizing([self::userId('alice'), self::userId('bob')], $assignees);
        self::assertSame(self::userId('alice'), $task['creatorId']);
    }

    public function test06AssigneNonMembre400(): void
    {
        $response = self::request('POST', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['caroline'], [
            'title' => 'Hors membre',
            'assigneeIds' => [self::userId('emma')],
        ]);
        self::assertError(400, 'INVALID_ASSIGNEES', $response);
    }

    public function test07AssignesMixtes400(): void
    {
        $response = self::request('POST', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['caroline'], [
            'title' => 'Mixte',
            'assigneeIds' => [self::userId('alice'), self::userId('emma')],
        ]);
        self::assertError(400, 'INVALID_ASSIGNEES', $response);
    }

    /**
     * @return array<string, array{0: array<string, mixed>, 1: string}>
     */
    public static function invalidTaskPayloads(): array
    {
        return [
            '08 titre vide' => [['title' => ''], 'title'],
            '09 titre court' => [['title' => 'a'], 'title'],
            '10 statut inconnu' => [['title' => 'Titre valide', 'status' => 'OPEN'], 'status'],
            '11 priorité inconnue' => [['title' => 'Titre valide', 'priority' => 'HUGE'], 'priority'],
            '12 date invalide' => [['title' => 'Titre valide', 'dueDate' => 'pas-une-date'], 'dueDate'],
            '13 assigneeIds non liste' => [['title' => 'Titre valide', 'assigneeIds' => 'abc'], 'assigneeIds'],
            '14 assigneeIds id vide' => [['title' => 'Titre valide', 'assigneeIds' => ['']], 'assigneeIds[0]'],
            '15 assigneeIds id non chaîne' => [['title' => 'Titre valide', 'assigneeIds' => [123]], 'assigneeIds[0]'],
        ];
    }

    /**
     * @param array<string, mixed> $payload
     */
    #[DataProvider('invalidTaskPayloads')]
    public function test08_15Validation(array $payload, string $field): void
    {
        $response = self::request(
            'POST',
            '/projects/' . self::$ecommerce . '/tasks',
            self::$tokens['caroline'],
            $payload,
        );
        self::assertValidationError($response, $field);
    }

    public function test16CorpsVide400(): void
    {
        $response = self::request('POST', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['caroline'], null);
        self::assertValidationError($response, 'title');
    }

    public function test17TropAssignes400(): void
    {
        $response = self::request('POST', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['caroline'], [
            'title' => "Trop d'assignés",
            'assigneeIds' => array_map(static fn (int $i): string => 'u' . $i, range(0, 50)),
        ]);
        self::assertValidationError($response, 'assigneeIds');
    }

    public function test18NonMembre403(): void
    {
        $response = self::request('POST', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['emma'], [
            'title' => 'Intrusion',
        ]);
        self::assertError(403, 'FORBIDDEN', $response);
    }

    public function test19ListeApresCreations(): void
    {
        $response = self::request('GET', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['caroline']);
        self::assertStatus(200, $response);
        $tasks = $response->json['data']['tasks'];
        self::assertCount(self::$initialCount + 2, $tasks);
        $ids = array_column($tasks, 'id');
        self::assertContains(self::$minimalTask['id'], $ids);
        self::assertContains(self::$fullTask['id'], $ids);
    }
}

<?php

declare(strict_types=1);

namespace Tests\Integration;

use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\ApiTestCase;
use Tests\Support\TestDatabase;

/**
 * S4 + S5 — Commentaires, chaîne projet → tâche → commentaire, cascades et
 * nettoyage final : 37 vérifications (#42 à #78).
 */
final class CommentTest extends ApiTestCase
{
    private static string $taskId = '';
    private static string $otherTaskId = '';
    private static string $rhTaskId = '';

    /** @var array<string, mixed> */
    private static array $c1 = [];

    /** @var array<string, mixed> */
    private static array $c2 = [];

    /** @var array<string, mixed> */
    private static array $c3 = [];

    /** @var array<string, mixed> */
    private static array $c4 = [];

    public static function setUpBeforeClass(): void
    {
        parent::setUpBeforeClass();

        $pdo = TestDatabase::pdo();
        $statement = $pdo->prepare('SELECT id FROM tasks WHERE projectId = ? ORDER BY id LIMIT 1');
        $statement->execute([self::$ecommerce]);
        self::$otherTaskId = (string) $statement->fetchColumn();

        $statement = $pdo->prepare('SELECT id FROM tasks WHERE projectId = ? LIMIT 1');
        $statement->execute([self::$rh]);
        self::$rhTaskId = (string) $statement->fetchColumn();
    }

    private static function commentsPath(?string $taskId = null): string
    {
        return '/projects/' . self::$ecommerce . '/tasks/' . ($taskId ?? self::$taskId) . '/comments';
    }

    public function test42CreationTacheSupport201(): void
    {
        $response = self::request('POST', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['alice'], [
            'title' => 'Support commentaires',
            'assigneeIds' => [self::userId('alice')],
        ]);
        self::assertStatus(201, $response);
        self::$taskId = $response->json['data']['task']['id'];
    }

    public function test43ListeCommentairesVide(): void
    {
        $response = self::request('GET', self::commentsPath(), self::$tokens['caroline']);
        self::assertStatus(200, $response);
        self::assertSame([], $response->json['data']['comments']);
    }

    public function test44AjoutCommentaire201(): void
    {
        $response = self::request('POST', self::commentsPath(), self::$tokens['caroline'], [
            'content' => '  Premier commentaire  ',
        ]);
        self::assertStatus(201, $response);
        self::$c1 = $response->json['data']['comment'];
    }

    public function test45ValeursCommentaire(): void
    {
        $comment = self::$c1;
        self::assertSame('Premier commentaire', $comment['content']);
        self::assertSame(self::userId('caroline'), $comment['authorId']);
        self::assertSame('caroline@example.com', $comment['author']['email']);
        self::assertSame(self::$taskId, $comment['taskId']);
        self::assertSame($comment['createdAt'], $comment['updatedAt']);
    }

    public function test46AjoutDeuxiemeCommentaire201(): void
    {
        $response = self::request('POST', self::commentsPath(), self::$tokens['bob'], [
            'content' => 'Deuxième commentaire',
        ]);
        self::assertStatus(201, $response);
        self::$c2 = $response->json['data']['comment'];
    }

    /**
     * @return array<string, array{0: array<string, mixed>, 1: string}>
     */
    public static function invalidCommentPayloads(): array
    {
        return [
            '47 contenu vide' => [['content' => ''], 'content'],
            '48 espaces' => [['content' => '   '], 'content'],
            '49 absent' => [[], 'content'],
            '50 trop long' => [['content' => str_repeat('a', 2001)], 'content'],
            '51 non chaîne' => [['content' => 42], 'content'],
        ];
    }

    /**
     * @param array<string, mixed> $payload
     */
    #[DataProvider('invalidCommentPayloads')]
    public function test47_51Validation(array $payload, string $field): void
    {
        $response = self::request('POST', self::commentsPath(), self::$tokens['alice'], $payload);
        self::assertValidationError($response, $field);
    }

    public function test52OrdreChronologique(): void
    {
        $response = self::request('GET', self::commentsPath(), self::$tokens['alice']);
        self::assertStatus(200, $response);
        self::assertSame(
            [self::$c1['id'], self::$c2['id']],
            array_column($response->json['data']['comments'], 'id'),
        );
    }

    public function test53AuteurCompletDansChaqueCommentaire(): void
    {
        $response = self::request('GET', self::commentsPath(), self::$tokens['alice']);
        foreach ($response->json['data']['comments'] as $comment) {
            self::assertArrayHasKey('email', $comment['author']);
            self::assertArrayHasKey('name', $comment['author']);
        }
    }

    public function test54DetailCommentaire(): void
    {
        $response = self::request('GET', self::commentsPath() . '/' . self::$c1['id'], self::$tokens['bob']);
        self::assertStatus(200, $response);
        self::assertSame(self::$c1['id'], $response->json['data']['comment']['id']);
    }

    public function test55CommentaireInconnu404(): void
    {
        $response = self::request('GET', self::commentsPath() . '/inconnu', self::$tokens['bob']);
        self::assertError(404, 'COMMENT_NOT_FOUND', $response);
    }

    public function test56ModificationParAdminNonAuteur403(): void
    {
        $response = self::request('PUT', self::commentsPath() . '/' . self::$c1['id'], self::$tokens['bob'], [
            'content' => 'Modération',
        ]);
        self::assertError(403, 'FORBIDDEN', $response);
    }

    public function test57ModificationParAuteur200(): void
    {
        $response = self::request('PUT', self::commentsPath() . '/' . self::$c1['id'], self::$tokens['caroline'], [
            'content' => '  Modifié  ',
        ]);
        self::assertStatus(200, $response);
        $comment = $response->json['data']['comment'];
        self::assertSame('Modifié', $comment['content']);
        self::assertSame(self::userId('caroline'), $comment['authorId']);
    }

    public function test58ValidationModification400(): void
    {
        $response = self::request('PUT', self::commentsPath() . '/' . self::$c1['id'], self::$tokens['caroline'], [
            'content' => '',
        ]);
        self::assertValidationError($response, 'content');
    }

    public function test59ModificationCommentaireInconnu404(): void
    {
        $response = self::request('PUT', self::commentsPath() . '/inconnu', self::$tokens['caroline'], [
            'content' => 'x',
        ]);
        self::assertError(404, 'COMMENT_NOT_FOUND', $response);
    }

    public function test60SuppressionParAdmin200(): void
    {
        $response = self::request('DELETE', self::commentsPath() . '/' . self::$c1['id'], self::$tokens['bob']);
        self::assertStatus(200, $response);
        self::assertTrue($response->json['success']);
    }

    public function test61SuppressionCommentaireDejaSupprime404(): void
    {
        $response = self::request('DELETE', self::commentsPath() . '/' . self::$c1['id'], self::$tokens['alice']);
        self::assertError(404, 'COMMENT_NOT_FOUND', $response);
    }

    public function test62ModificationParContributeurNonAuteur403(): void
    {
        $response = self::request('PUT', self::commentsPath() . '/' . self::$c2['id'], self::$tokens['caroline'], [
            'content' => 'usurpation',
        ]);
        self::assertError(403, 'FORBIDDEN', $response);
    }

    public function test63SuppressionParContributeurNonAuteur403(): void
    {
        $response = self::request('DELETE', self::commentsPath() . '/' . self::$c2['id'], self::$tokens['caroline']);
        self::assertError(403, 'FORBIDDEN', $response);
    }

    public function test64SuppressionParAuteur200(): void
    {
        $response = self::request('DELETE', self::commentsPath() . '/' . self::$c2['id'], self::$tokens['bob']);
        self::assertStatus(200, $response);
    }

    public function test65CommentairesRestantsDansLOrdre(): void
    {
        $first = self::request('POST', self::commentsPath(), self::$tokens['alice'], ['content' => 'un']);
        self::assertStatus(201, $first);
        self::$c3 = $first->json['data']['comment'];

        $second = self::request('POST', self::commentsPath(), self::$tokens['alice'], ['content' => 'deux']);
        self::assertStatus(201, $second);
        self::$c4 = $second->json['data']['comment'];

        $response = self::request('GET', self::commentsPath(), self::$tokens['alice']);
        self::assertStatus(200, $response);
        self::assertSame(['un', 'deux'], array_column($response->json['data']['comments'], 'content'));
    }

    public function test66ListeCommentairesTacheHorsProjet404(): void
    {
        $response = self::request('GET', self::commentsPath(self::$rhTaskId), self::$tokens['alice']);
        self::assertError(404, 'TASK_NOT_FOUND', $response);
    }

    public function test67AjoutCommentaireTacheHorsProjet404(): void
    {
        $response = self::request('POST', self::commentsPath(self::$rhTaskId), self::$tokens['alice'], [
            'content' => 'x',
        ]);
        self::assertError(404, 'TASK_NOT_FOUND', $response);
    }

    public function test68ListeCommentairesTacheInconnue404(): void
    {
        $response = self::request('GET', self::commentsPath('inconnu'), self::$tokens['alice']);
        self::assertError(404, 'TASK_NOT_FOUND', $response);
    }

    public function test69DetailCommentaireViaAutreTache404(): void
    {
        $response = self::request(
            'GET',
            self::commentsPath(self::$otherTaskId) . '/' . self::$c3['id'],
            self::$tokens['alice'],
        );
        self::assertError(404, 'COMMENT_NOT_FOUND', $response);
    }

    public function test70ModificationCommentaireViaAutreTache404(): void
    {
        $response = self::request(
            'PUT',
            self::commentsPath(self::$otherTaskId) . '/' . self::$c3['id'],
            self::$tokens['alice'],
            ['content' => 'x'],
        );
        self::assertError(404, 'COMMENT_NOT_FOUND', $response);
    }

    public function test71SuppressionCommentaireViaAutreTache404(): void
    {
        $response = self::request(
            'DELETE',
            self::commentsPath(self::$otherTaskId) . '/' . self::$c3['id'],
            self::$tokens['alice'],
        );
        self::assertError(404, 'COMMENT_NOT_FOUND', $response);
    }

    public function test72ListeCommentairesNonMembre403(): void
    {
        $response = self::request('GET', self::commentsPath(), self::$tokens['emma']);
        self::assertError(403, 'FORBIDDEN', $response);
    }

    public function test73AjoutCommentaireNonMembre403(): void
    {
        $response = self::request('POST', self::commentsPath(), self::$tokens['emma'], ['content' => 'x']);
        self::assertError(403, 'FORBIDDEN', $response);
    }

    public function test74EtatAvantCascade(): void
    {
        $pdo = TestDatabase::pdo();
        $assignees = $pdo->prepare('SELECT COUNT(*) FROM task_assignees WHERE taskId = ?');
        $assignees->execute([self::$taskId]);
        $comments = $pdo->prepare('SELECT COUNT(*) FROM comments WHERE taskId = ?');
        $comments->execute([self::$taskId]);
        self::assertSame(1, (int) $assignees->fetchColumn());
        self::assertSame(2, (int) $comments->fetchColumn());
    }

    public function test75SuppressionTacheCommentee200(): void
    {
        $response = self::request('DELETE', '/projects/' . self::$ecommerce . '/tasks/' . self::$taskId, self::$tokens['alice']);
        self::assertStatus(200, $response);
    }

    public function test76CascadeAssignationsEtCommentaires(): void
    {
        $pdo = TestDatabase::pdo();
        $assignees = $pdo->prepare('SELECT COUNT(*) FROM task_assignees WHERE taskId = ?');
        $assignees->execute([self::$taskId]);
        $comments = $pdo->prepare('SELECT COUNT(*) FROM comments WHERE taskId = ?');
        $comments->execute([self::$taskId]);
        self::assertSame(0, (int) $assignees->fetchColumn());
        self::assertSame(0, (int) $comments->fetchColumn());
    }

    public function test77NettoyageTacheDeTest(): void
    {
        $created = self::request('POST', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['alice'], [
            'title' => 'Tâche de nettoyage',
        ]);
        self::assertStatus(201, $created);
        $deleted = self::request(
            'DELETE',
            '/projects/' . self::$ecommerce . '/tasks/' . $created->json['data']['task']['id'],
            self::$tokens['alice'],
        );
        self::assertStatus(200, $deleted);
    }

    public function test78ListeFinale(): void
    {
        $response = self::request('GET', '/projects/' . self::$ecommerce . '/tasks', self::$tokens['caroline']);
        self::assertStatus(200, $response);
        self::assertCount(5, $response->json['data']['tasks']);
    }
}

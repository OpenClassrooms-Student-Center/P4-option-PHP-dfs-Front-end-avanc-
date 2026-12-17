<?php

declare(strict_types=1);

namespace Tests\Integration;

use Tests\Support\ApiTestCase;
use Tests\Support\TestDatabase;

/**
 * CRUD des commentaires et contrôle de la chaîne projet → tâche → commentaire :
 * chaque test prépare sa propre tâche et ses commentaires.
 */
final class CommentTest extends ApiTestCase
{
    /** Liste vide, ajout de commentaires, ordre chronologique, auteur complet et lecture du détail. */
    public function testListCommentsInChronologicalOrder(): void
    {
        $task = self::createTask(self::$tokens['alice'], ['title' => 'Support commentaires']);

        $empty = self::request('GET', self::commentsPath($task['id']), self::$tokens['caroline']);
        self::assertStatus(200, $empty);
        self::assertSame([], $empty->json['data']['comments']);

        $first = self::createComment($task['id'], self::$tokens['caroline'], '  Premier commentaire  ');
        self::assertSame('Premier commentaire', $first['content']);
        self::assertSame(self::userId('caroline'), $first['authorId']);
        self::assertSame('caroline@example.com', $first['author']['email']);
        self::assertSame($task['id'], $first['taskId']);
        self::assertSame($first['createdAt'], $first['updatedAt']);

        $second = self::createComment($task['id'], self::$tokens['bob'], 'Deuxième commentaire');

        $list = self::request('GET', self::commentsPath($task['id']), self::$tokens['alice']);
        self::assertStatus(200, $list);
        $comments = $list->json['data']['comments'];
        self::assertSame([$first['id'], $second['id']], array_column($comments, 'id'));
        foreach ($comments as $comment) {
            self::assertArrayHasKey('email', $comment['author']);
            self::assertArrayHasKey('name', $comment['author']);
        }

        $detail = self::request('GET', self::commentsPath($task['id']) . '/' . $first['id'], self::$tokens['bob']);
        self::assertStatus(200, $detail);
        self::assertSame($first['id'], $detail->json['data']['comment']['id']);

        $unknown = self::request('GET', self::commentsPath($task['id']) . '/inconnu', self::$tokens['bob']);
        self::assertError(404, 'COMMENT_NOT_FOUND', $unknown);
    }

    /** Contenu de commentaire invalide : vide, espaces, absent, trop long ou non chaîne. */
    public function testRejectInvalidCommentContent(): void
    {
        $task = self::createTask(self::$tokens['alice'], ['title' => 'Validation commentaires']);

        $invalidPayloads = [
            ['content' => ''],
            ['content' => '   '],
            [],
            ['content' => str_repeat('a', 2001)],
            ['content' => 42],
        ];
        foreach ($invalidPayloads as $payload) {
            $response = self::request('POST', self::commentsPath($task['id']), self::$tokens['alice'], $payload);
            self::assertValidationError($response, 'content');
        }
    }

    /** Seul l'auteur peut modifier son commentaire ; un admin ou un contributeur non-auteur reçoit 403. */
    public function testOnlyAuthorCanUpdateComment(): void
    {
        $task = self::createTask(self::$tokens['alice'], ['title' => 'Droits de modification']);
        $carolineComment = self::createComment($task['id'], self::$tokens['caroline'], 'A l\'origine');
        $bobComment = self::createComment($task['id'], self::$tokens['bob'], 'Commentaire de bob');

        $adminUpdate = self::request('PUT', self::commentsPath($task['id']) . '/' . $carolineComment['id'], self::$tokens['bob'], [
            'content' => 'Modération',
        ]);
        self::assertError(403, 'FORBIDDEN', $adminUpdate);

        $authorUpdate = self::request('PUT', self::commentsPath($task['id']) . '/' . $carolineComment['id'], self::$tokens['caroline'], [
            'content' => '  Modifié  ',
        ]);
        self::assertStatus(200, $authorUpdate);
        $updated = $authorUpdate->json['data']['comment'];
        self::assertSame('Modifié', $updated['content']);
        self::assertSame(self::userId('caroline'), $updated['authorId']);

        $invalidUpdate = self::request('PUT', self::commentsPath($task['id']) . '/' . $carolineComment['id'], self::$tokens['caroline'], [
            'content' => '',
        ]);
        self::assertValidationError($invalidUpdate, 'content');

        $contributorUpdate = self::request('PUT', self::commentsPath($task['id']) . '/' . $bobComment['id'], self::$tokens['caroline'], [
            'content' => 'Usurpation',
        ]);
        self::assertError(403, 'FORBIDDEN', $contributorUpdate);

        $unknown = self::request('PUT', self::commentsPath($task['id']) . '/inconnu', self::$tokens['caroline'], [
            'content' => 'x',
        ]);
        self::assertError(404, 'COMMENT_NOT_FOUND', $unknown);
    }

    /** Suppression d'un commentaire : autorisée à son auteur ou à un administrateur du projet, refusée aux autres. */
    public function testAuthorOrAdminCanDeleteComment(): void
    {
        $task = self::createTask(self::$tokens['alice'], ['title' => 'Droits de suppression']);
        $carolineComment = self::createComment($task['id'], self::$tokens['caroline'], 'A modérer');
        $bobComment = self::createComment($task['id'], self::$tokens['bob'], 'A supprimer par son auteur');
        $aliceComment = self::createComment($task['id'], self::$tokens['alice'], 'A supprimer par la propriétaire');

        $adminDelete = self::request('DELETE', self::commentsPath($task['id']) . '/' . $carolineComment['id'], self::$tokens['bob']);
        self::assertStatus(200, $adminDelete);

        $alreadyDeleted = self::request('DELETE', self::commentsPath($task['id']) . '/' . $carolineComment['id'], self::$tokens['alice']);
        self::assertError(404, 'COMMENT_NOT_FOUND', $alreadyDeleted);

        $contributorDelete = self::request('DELETE', self::commentsPath($task['id']) . '/' . $bobComment['id'], self::$tokens['caroline']);
        self::assertError(403, 'FORBIDDEN', $contributorDelete);

        $authorDelete = self::request('DELETE', self::commentsPath($task['id']) . '/' . $bobComment['id'], self::$tokens['bob']);
        self::assertStatus(200, $authorDelete);

        $contributorDeleteAdminComment = self::request('DELETE', self::commentsPath($task['id']) . '/' . $aliceComment['id'], self::$tokens['caroline']);
        self::assertError(403, 'FORBIDDEN', $contributorDeleteAdminComment);

        $ownerDelete = self::request('DELETE', self::commentsPath($task['id']) . '/' . $aliceComment['id'], self::$tokens['alice']);
        self::assertStatus(200, $ownerDelete);

        $remaining = self::request('GET', self::commentsPath($task['id']), self::$tokens['alice']);
        self::assertStatus(200, $remaining);
        self::assertSame([], $remaining->json['data']['comments']);
    }

    /** Chaîne projet → tâche → commentaire : une tâche ou un commentaire hors de son périmètre renvoie 404, un non-membre 403. */
    public function testCommentsAreScopedToTaskAndProject(): void
    {
        $task = self::createTask(self::$tokens['alice'], ['title' => 'Tâche porteuse']);
        $otherTask = self::createTask(self::$tokens['alice'], ['title' => 'Autre tâche']);
        $comment = self::createComment($task['id'], self::$tokens['caroline'], 'Commentaire ciblé');
        $rhTaskId = self::firstTaskId(self::$rh);

        $otherProjectList = self::request('GET', self::commentsPath($rhTaskId), self::$tokens['alice']);
        self::assertError(404, 'TASK_NOT_FOUND', $otherProjectList);

        $otherProjectCreate = self::request('POST', self::commentsPath($rhTaskId), self::$tokens['alice'], ['content' => 'x']);
        self::assertError(404, 'TASK_NOT_FOUND', $otherProjectCreate);

        $unknownTaskList = self::request('GET', self::commentsPath('inconnu'), self::$tokens['alice']);
        self::assertError(404, 'TASK_NOT_FOUND', $unknownTaskList);

        $wrongTaskDetail = self::request('GET', self::commentsPath($otherTask['id']) . '/' . $comment['id'], self::$tokens['alice']);
        self::assertError(404, 'COMMENT_NOT_FOUND', $wrongTaskDetail);

        $wrongTaskUpdate = self::request('PUT', self::commentsPath($otherTask['id']) . '/' . $comment['id'], self::$tokens['alice'], ['content' => 'x']);
        self::assertError(404, 'COMMENT_NOT_FOUND', $wrongTaskUpdate);

        $wrongTaskDelete = self::request('DELETE', self::commentsPath($otherTask['id']) . '/' . $comment['id'], self::$tokens['alice']);
        self::assertError(404, 'COMMENT_NOT_FOUND', $wrongTaskDelete);

        $commentStillExists = TestDatabase::pdo()->prepare('SELECT COUNT(*) FROM comments WHERE id = ?');
        $commentStillExists->execute([$comment['id']]);
        self::assertSame(1, (int) $commentStillExists->fetchColumn());

        $nonMemberList = self::request('GET', self::commentsPath($task['id']), self::$tokens['emma']);
        self::assertError(403, 'FORBIDDEN', $nonMemberList);

        $nonMemberCreate = self::request('POST', self::commentsPath($task['id']), self::$tokens['emma'], ['content' => 'x']);
        self::assertError(403, 'FORBIDDEN', $nonMemberCreate);
    }
}

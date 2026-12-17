<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Support\Clock;
use App\Support\Id;
use PDO;

/**
 * Accès aux données des commentaires (toujours renvoyés avec leur auteur).
 * Un commentaire n'est accessible que via sa tâche : chaque requête est filtrée
 * par taskId, la tâche étant elle-même rattachée au projet de l'URL.
 */
final class CommentRepository
{
    private const SELECT_COMMENT = '
        SELECT c.id, c.content, c.createdAt, c.updatedAt, c.taskId, c.authorId,
               u.email, u.name
        FROM comments c
        JOIN users u ON u.id = c.authorId';

    public function __construct(private readonly PDO $db)
    {
    }

    /**
     * Commentaires d'une tâche, dans l'ordre chronologique.
     */
    public function findByTask(string $taskId): array
    {
        // rowid départage les commentaires créés dans la même milliseconde (ordre d'insertion)
        $statement = $this->db->prepare(self::SELECT_COMMENT . ' WHERE c.taskId = ? ORDER BY c.createdAt, c.rowid');
        $statement->execute([$taskId]);

        return array_map([self::class, 'mapComment'], $statement->fetchAll());
    }

    /**
     * Commentaire rattaché à la tâche donnée (null s'il est absent ou appartient à une autre tâche).
     */
    public function findById(string $taskId, string $commentId): ?array
    {
        $statement = $this->db->prepare(self::SELECT_COMMENT . ' WHERE c.id = ? AND c.taskId = ?');
        $statement->execute([$commentId, $taskId]);
        $row = $statement->fetch();

        return $row === false ? null : self::mapComment($row);
    }

    public function create(string $taskId, string $authorId, string $content): array
    {
        $commentId = Id::generate();
        $now = Clock::now();

        $this->db->prepare(
            'INSERT INTO comments (id, content, createdAt, updatedAt, taskId, authorId) VALUES (?, ?, ?, ?, ?, ?)'
        )->execute([$commentId, $content, $now, $now, $taskId, $authorId]);

        return $this->findById($taskId, $commentId);
    }

    /**
     * @return array|null null si le commentaire n'appartient pas à la tâche
     */
    public function update(string $taskId, string $commentId, string $content): ?array
    {
        $statement = $this->db->prepare(
            'UPDATE comments SET content = ?, updatedAt = ? WHERE id = ? AND taskId = ?'
        );
        $statement->execute([$content, Clock::now(), $commentId, $taskId]);

        return $statement->rowCount() === 0 ? null : $this->findById($taskId, $commentId);
    }

    /**
     * @return bool false si le commentaire n'appartient pas à la tâche
     */
    public function delete(string $taskId, string $commentId): bool
    {
        $statement = $this->db->prepare('DELETE FROM comments WHERE id = ? AND taskId = ?');
        $statement->execute([$commentId, $taskId]);

        return $statement->rowCount() > 0;
    }

    /**
     * Format JSON d'un commentaire, à partir d'une ligne SQL jointe avec l'auteur (colonnes email et name).
     */
    public static function mapComment(array $row): array
    {
        return [
            'id' => $row['id'],
            'content' => $row['content'],
            'createdAt' => $row['createdAt'],
            'updatedAt' => $row['updatedAt'],
            'taskId' => $row['taskId'],
            'authorId' => $row['authorId'],
            'author' => ['id' => $row['authorId'], 'email' => $row['email'], 'name' => $row['name']],
        ];
    }
}

<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Core\Database;
use App\Support\Clock;
use App\Support\Id;
use App\Support\TaskSorter;
use PDO;

/**
 * Accès aux données des tâches.
 * Une tâche est renvoyée avec son créateur, son projet, ses assignations et ses commentaires.
 * Ces relations sont chargées en 3 requêtes au total, quel que soit le nombre de tâches (pas de N+1).
 */
final class TaskRepository
{
    private const SELECT_TASK = '
        SELECT t.id, t.title, t.description, t.status, t.priority, t.dueDate, t.createdAt, t.updatedAt,
               t.projectId, t.creatorId,
               c.email AS creatorEmail, c.name AS creatorName,
               p.name AS projectName
        FROM tasks t
        JOIN users c ON c.id = t.creatorId
        JOIN projects p ON p.id = t.projectId';

    public function __construct(private readonly PDO $db)
    {
    }

    /**
     * Tâches assignées à un utilisateur (tous projets confondus).
     */
    public function findAssignedTo(string $userId): array
    {
        $statement = $this->db->prepare(self::SELECT_TASK . '
            WHERE EXISTS (SELECT 1 FROM task_assignees a WHERE a.taskId = t.id AND a.userId = ?)');
        $statement->execute([$userId]);

        return $this->hydrate($statement->fetchAll());
    }

    /**
     * Tâches d'un projet avec leur créateur uniquement (vue détail d'un projet).
     */
    public function findWithCreatorByProject(string $projectId): array
    {
        $statement = $this->db->prepare(self::SELECT_TASK . ' WHERE t.projectId = ? ORDER BY t.createdAt DESC');
        $statement->execute([$projectId]);

        return array_map(fn (array $row) => $this->mapTask($row, withProject: false), $statement->fetchAll());
    }

    /**
     * Tâches d'un projet, les plus urgentes en premier.
     * Le tri métier (priorité puis échéance) est appliqué par TaskSorter : un
     * ORDER BY sur la colonne texte priority serait alphabétique.
     */
    public function findByProject(string $projectId): array
    {
        $statement = $this->db->prepare(self::SELECT_TASK . ' WHERE t.projectId = ?');
        $statement->execute([$projectId]);

        return TaskSorter::byUrgency($this->hydrate($statement->fetchAll()));
    }

    /**
     * Détail d'une tâche rattachée au projet donné (null si absente ou hors projet).
     */
    public function findById(string $projectId, string $taskId): ?array
    {
        $statement = $this->db->prepare(self::SELECT_TASK . ' WHERE t.id = ? AND t.projectId = ?');
        $statement->execute([$taskId, $projectId]);

        return $this->hydrate($statement->fetchAll())[0] ?? null;
    }

    /**
     * Vérifie qu'une tâche appartient au projet en une requête légère,
     * sans hydrater la tâche (contrairement à findById).
     */
    public function existsInProject(string $projectId, string $taskId): bool
    {
        $statement = $this->db->prepare('SELECT 1 FROM tasks WHERE id = ? AND projectId = ?');
        $statement->execute([$taskId, $projectId]);

        return (bool) $statement->fetchColumn();
    }

    /**
     * Crée la tâche et ses assignations dans une transaction (tout ou rien).
     *
     * @param array{title: string, description: ?string, status: string, priority: string, dueDate: ?string} $fields
     * @param list<string> $assigneeIds
     */
    public function create(string $projectId, string $creatorId, array $fields, array $assigneeIds): array
    {
        $taskId = Id::generate();
        $now = Clock::now();

        $this->db->beginTransaction();
        try {
            $this->db->prepare(
                'INSERT INTO tasks (id, title, description, status, priority, dueDate, createdAt, updatedAt, projectId, creatorId)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([
                $taskId,
                $fields['title'],
                $fields['description'],
                $fields['status'],
                $fields['priority'],
                $fields['dueDate'],
                $now,
                $now,
                $projectId,
                $creatorId,
            ]);

            $this->insertAssignees($taskId, $assigneeIds);
            $this->db->commit();
        } catch (\Throwable $exception) {
            $this->db->rollBack();
            throw $exception;
        }

        return $this->findById($projectId, $taskId);
    }

    /**
     * Met à jour la tâche et, si fournie, remplace la liste de ses assignations (transaction).
     *
     * @param array<string, mixed> $fields
     * @param list<string>|null $assigneeIds null : conserver les assignations existantes
     * @return array|null null si la tâche n'appartient pas au projet
     */
    public function update(string $projectId, string $taskId, array $fields, ?array $assigneeIds): ?array
    {
        $this->db->beginTransaction();
        try {
            $assignments = [];
            $values = [];
            foreach (['title', 'description', 'status', 'priority', 'dueDate'] as $column) {
                if (array_key_exists($column, $fields)) {
                    $assignments[] = "$column = ?";
                    $values[] = $fields[$column];
                }
            }
            $assignments[] = 'updatedAt = ?';
            $values[] = Clock::now();
            $values[] = $taskId;
            $values[] = $projectId;

            $statement = $this->db->prepare(
                'UPDATE tasks SET ' . implode(', ', $assignments) . ' WHERE id = ? AND projectId = ?'
            );
            $statement->execute($values);

            if ($statement->rowCount() === 0) {
                $this->db->rollBack();

                return null;
            }

            if ($assigneeIds !== null) {
                $this->db->prepare('DELETE FROM task_assignees WHERE taskId = ?')->execute([$taskId]);
                $this->insertAssignees($taskId, $assigneeIds);
            }

            $this->db->commit();
        } catch (\Throwable $exception) {
            $this->db->rollBack();
            throw $exception;
        }

        return $this->findById($projectId, $taskId);
    }

    /**
     * Supprime la tâche du projet ; assignations et commentaires suivent (ON DELETE CASCADE).
     * @return bool false si la tâche n'appartient pas au projet
     */
    public function delete(string $projectId, string $taskId): bool
    {
        $statement = $this->db->prepare('DELETE FROM tasks WHERE id = ? AND projectId = ?');
        $statement->execute([$taskId, $projectId]);

        return $statement->rowCount() > 0;
    }

    /**
     * Statistiques des tâches assignées à un utilisateur.
     */
    public function statsForAssignee(string $userId): array
    {
        $statement = $this->db->prepare(
            "SELECT
                COUNT(*) AS total,
                SUM(t.priority IN ('URGENT', 'HIGH')) AS urgent,
                SUM(t.dueDate < :now AND t.status NOT IN ('DONE', 'CANCELLED')) AS overdue,
                COUNT(DISTINCT t.projectId) AS projects
             FROM tasks t JOIN task_assignees a ON a.taskId = t.id
             WHERE a.userId = :userId"
        );
        $statement->execute(['userId' => $userId, 'now' => Clock::now()]);
        $totals = $statement->fetch();

        $byStatus = $this->db->prepare(
            'SELECT t.status, COUNT(*) AS count
             FROM tasks t JOIN task_assignees a ON a.taskId = t.id
             WHERE a.userId = ? GROUP BY t.status'
        );
        $byStatus->execute([$userId]);

        return [
            'tasks' => [
                'total' => (int) $totals['total'],
                'urgent' => (int) $totals['urgent'],
                'overdue' => (int) $totals['overdue'],
                // Cast en objet : un tableau vide doit être encodé {} et non [] en JSON
                'byStatus' => (object) array_map('intval', $byStatus->fetchAll(PDO::FETCH_KEY_PAIR)),
            ],
            'projects' => ['total' => (int) $totals['projects']],
        ];
    }

    // ---------- Écritures ----------

    /**
     * Insère les assignations d'une tâche (la liste doit avoir été validée).
     * @param list<string> $userIds
     */
    private function insertAssignees(string $taskId, array $userIds): void
    {
        if ($userIds === []) {
            return;
        }

        $now = Clock::now();
        $rows = [];
        $values = [];
        foreach ($userIds as $userId) {
            $rows[] = '(?, ?, ?, ?)';
            array_push($values, Id::generate(), $now, $taskId, $userId);
        }

        // Un seul INSERT multi-lignes, quel que soit le nombre d'assignés (pas de requête en boucle)
        $this->db->prepare(
            'INSERT INTO task_assignees (id, assignedAt, taskId, userId) VALUES ' . implode(', ', $rows)
        )->execute($values);
    }

    // ---------- Hydratation ----------

    /**
     * Ajoute assignations et commentaires à une liste de tâches (2 requêtes au total).
     */
    private function hydrate(array $rows): array
    {
        if ($rows === []) {
            return [];
        }

        $taskIds = array_column($rows, 'id');
        $placeholders = Database::placeholders($taskIds);

        $assignees = $this->db->prepare(
            "SELECT a.id, a.taskId, a.userId, a.assignedAt, u.email, u.name
             FROM task_assignees a JOIN users u ON u.id = a.userId
             WHERE a.taskId IN ($placeholders) ORDER BY a.assignedAt"
        );
        $assignees->execute($taskIds);
        $assigneesByTask = [];
        foreach ($assignees->fetchAll() as $row) {
            $assigneesByTask[$row['taskId']][] = [
                'id' => $row['id'],
                'taskId' => $row['taskId'],
                'userId' => $row['userId'],
                'assignedAt' => $row['assignedAt'],
                'user' => ['id' => $row['userId'], 'email' => $row['email'], 'name' => $row['name']],
            ];
        }

        $comments = $this->db->prepare(
            "SELECT c.id, c.content, c.createdAt, c.updatedAt, c.taskId, c.authorId, u.email, u.name
             FROM comments c JOIN users u ON u.id = c.authorId
             WHERE c.taskId IN ($placeholders) ORDER BY c.createdAt"
        );
        $comments->execute($taskIds);
        $commentsByTask = [];
        foreach ($comments->fetchAll() as $row) {
            $commentsByTask[$row['taskId']][] = CommentRepository::mapComment($row);
        }

        return array_map(function (array $row) use ($assigneesByTask, $commentsByTask): array {
            $task = $this->mapTask($row, withProject: true);
            $task['assignees'] = $assigneesByTask[$row['id']] ?? [];
            $task['comments'] = $commentsByTask[$row['id']] ?? [];

            return $task;
        }, $rows);
    }

    private function mapTask(array $row, bool $withProject): array
    {
        $task = [
            'id' => $row['id'],
            'title' => $row['title'],
            'description' => $row['description'],
            'status' => $row['status'],
            'priority' => $row['priority'],
            'dueDate' => $row['dueDate'],
            'createdAt' => $row['createdAt'],
            'updatedAt' => $row['updatedAt'],
            'projectId' => $row['projectId'],
            'creatorId' => $row['creatorId'],
            'creator' => ['id' => $row['creatorId'], 'email' => $row['creatorEmail'], 'name' => $row['creatorName']],
        ];
        if ($withProject) {
            $task['project'] = ['id' => $row['projectId'], 'name' => $row['projectName']];
        }

        return $task;
    }
}

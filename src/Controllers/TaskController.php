<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\HttpException;
use App\Core\JsonResponse;
use App\Core\Request;
use App\Repositories\ProjectRepository;
use App\Repositories\TaskRepository;
use App\Services\Validator;
use App\Support\Clock;

/*
 * Routes protégées par AuthMiddleware + ProjectAccessMiddleware :
 * l'utilisateur est membre du projet {id}.
 *
 * Règles métier à respecter : voir le README (section "Droits d'accès").
 */
final class TaskController extends Controller
{
    public function __construct(
        private readonly TaskRepository $tasks,
        private readonly ProjectRepository $projects,
    ) {
    }

    /** GET /projects/{id}/tasks */
    public function index(Request $request): JsonResponse
    {
        $tasks = $this->tasks->findByProject($request->param('id'));

        return JsonResponse::success('Tâches récupérées avec succès', ['tasks' => $tasks]);
    }

    /** GET /projects/{id}/tasks/{taskId} */
    public function show(Request $request): JsonResponse
    {
        $task = $this->tasks->findById($request->param('id'), $request->param('taskId'));

        if ($task === null) {
            throw HttpException::notFound('Tâche non trouvée', 'TASK_NOT_FOUND');
        }

        return JsonResponse::success('Tâche récupérée avec succès', ['task' => $task]);
    }

    /**
     * POST /projects/{id}/tasks
     * Tout membre du projet peut créer une tâche (cf. README, « Droits d'accès ») :
     * l'appartenance est garantie par ProjectAccessMiddleware.
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->body();
        $this->assertValid(Validator::createTask($data), 'Données de création de tâche invalides');

        $projectId = $request->param('id');
        $assigneeIds = $this->validateAssignees($projectId, $data['assigneeIds'] ?? []);
        $dueDate = $this->trimOrNull($data['dueDate'] ?? null);

        $task = $this->tasks->create(
            $projectId,
            $request->user()['id'],
            [
                'title' => trim($data['title']),
                'description' => $this->trimOrNull($data['description'] ?? null),
                'status' => $data['status'] ?? 'TODO',
                'priority' => $data['priority'] ?? 'MEDIUM',
                'dueDate' => $dueDate === null ? null : Clock::normalize($dueDate),
            ],
            $assigneeIds,
        );

        return JsonResponse::success('Tâche créée avec succès', ['task' => $task], 201);
    }

    /**
     * PUT /projects/{id}/tasks/{taskId} (mise à jour partielle)
     * Les clés absentes du corps ne sont pas modifiées ; assigneeIds fourni remplace la liste.
     */
    public function update(Request $request): JsonResponse
    {
        $data = $request->body();
        $this->assertValid(Validator::updateTask($data), 'Données de mise à jour invalides');

        $projectId = $request->param('id');
        $taskId = $request->param('taskId');

        $fields = [];
        if (array_key_exists('title', $data)) {
            $fields['title'] = trim($data['title']);
        }
        if (array_key_exists('description', $data)) {
            $fields['description'] = $this->trimOrNull($data['description']);
        }
        if (array_key_exists('status', $data)) {
            $fields['status'] = $data['status'];
        }
        if (array_key_exists('priority', $data)) {
            $fields['priority'] = $data['priority'];
        }
        if (array_key_exists('dueDate', $data)) {
            $dueDate = $this->trimOrNull($data['dueDate']);
            $fields['dueDate'] = $dueDate === null ? null : Clock::normalize($dueDate);
        }

        $assigneeIds = array_key_exists('assigneeIds', $data)
            ? $this->validateAssignees($projectId, $data['assigneeIds'])
            : null;

        $task = $this->tasks->update($projectId, $taskId, $fields, $assigneeIds);
        if ($task === null) {
            throw HttpException::notFound('Tâche non trouvée', 'TASK_NOT_FOUND');
        }

        return JsonResponse::success('Tâche mise à jour avec succès', ['task' => $task]);
    }

    /**
     * DELETE /projects/{id}/tasks/{taskId}
     * Assignations et commentaires suivent la suppression (ON DELETE CASCADE).
     */
    public function destroy(Request $request): JsonResponse
    {
        if (!$this->tasks->delete($request->param('id'), $request->param('taskId'))) {
            throw HttpException::notFound('Tâche non trouvée', 'TASK_NOT_FOUND');
        }

        return JsonResponse::success('Tâche supprimée avec succès');
    }

    /**
     * Vérifie en une requête que les assignés sont membres du projet (propriétaire inclus)
     * et déduplique la liste.
     *
     * @param mixed $assigneeIds valeur brute reçue, déjà contrôlée par Validator
     * @return list<string>
     */
    private function validateAssignees(string $projectId, mixed $assigneeIds): array
    {
        $ids = array_values(array_unique(array_map('trim', $assigneeIds)));

        if (count($this->projects->filterMemberIds($projectId, $ids)) !== count($ids)) {
            throw HttpException::badRequest(
                'Un ou plusieurs assignés ne sont pas membres de ce projet',
                'INVALID_ASSIGNEES',
            );
        }

        return $ids;
    }
}

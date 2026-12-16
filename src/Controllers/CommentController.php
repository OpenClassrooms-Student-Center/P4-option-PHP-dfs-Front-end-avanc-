<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\HttpException;
use App\Core\JsonResponse;
use App\Core\Request;
use App\Repositories\CommentRepository;
use App\Repositories\TaskRepository;
use App\Services\Validator;

/*
 * Routes protégées par AuthMiddleware + ProjectAccessMiddleware : l'utilisateur est membre du projet {id}.
 *
 * Règles métier à respecter :
 * - la tâche {taskId} doit appartenir au projet {id} (sinon 404 TASK_NOT_FOUND) ;
 * - le commentaire {commentId} doit appartenir à la tâche {taskId} (sinon 404 COMMENT_NOT_FOUND) ;
 * - tout membre du projet peut lire et ajouter des commentaires ;
 * - seul l'auteur peut modifier son commentaire ;
 * - l'auteur ou un administrateur du projet peut supprimer un commentaire.
 *
 * Validation du contenu : voir Validator::comment.
 */
final class CommentController extends Controller
{
    public function __construct(
        private readonly CommentRepository $comments,
        private readonly TaskRepository $tasks,
    ) {
    }

    /** GET /projects/{id}/tasks/{taskId}/comments — commentaires dans l'ordre chronologique */
    public function index(Request $request): JsonResponse
    {
        $taskId = $this->requireTask($request);

        return JsonResponse::success('Commentaires récupérés avec succès', [
            'comments' => $this->comments->findByTask($taskId),
        ]);
    }

    /** GET /projects/{id}/tasks/{taskId}/comments/{commentId} */
    public function show(Request $request): JsonResponse
    {
        $taskId = $this->requireTask($request);
        $comment = $this->comments->findById($taskId, $request->param('commentId'));

        if ($comment === null) {
            throw HttpException::notFound('Commentaire non trouvé', 'COMMENT_NOT_FOUND');
        }

        return JsonResponse::success('Commentaire récupéré avec succès', ['comment' => $comment]);
    }

    /** POST /projects/{id}/tasks/{taskId}/comments */
    public function store(Request $request): JsonResponse
    {
        $taskId = $this->requireTask($request);

        $data = $request->body();
        $this->assertValid(Validator::comment($data), 'Données de commentaire invalides');

        $comment = $this->comments->create($taskId, $request->user()['id'], trim($data['content']));

        return JsonResponse::success('Commentaire ajouté avec succès', ['comment' => $comment], 201);
    }

    /** PUT /projects/{id}/tasks/{taskId}/comments/{commentId} — auteur uniquement */
    public function update(Request $request): JsonResponse
    {
        $taskId = $this->requireTask($request);
        $comment = $this->comments->findById($taskId, $request->param('commentId'));

        if ($comment === null) {
            throw HttpException::notFound('Commentaire non trouvé', 'COMMENT_NOT_FOUND');
        }
        if ($comment['authorId'] !== $request->user()['id']) {
            throw HttpException::forbidden("Seul l'auteur peut modifier son commentaire");
        }

        $data = $request->body();
        $this->assertValid(Validator::comment($data), 'Données de commentaire invalides');

        $updated = $this->comments->update($taskId, $comment['id'], trim($data['content']));
        if ($updated === null) {
            throw HttpException::notFound('Commentaire non trouvé', 'COMMENT_NOT_FOUND');
        }

        return JsonResponse::success('Commentaire mis à jour avec succès', ['comment' => $updated]);
    }

    /** DELETE /projects/{id}/tasks/{taskId}/comments/{commentId} — auteur ou administrateur du projet */
    public function destroy(Request $request): JsonResponse
    {
        $taskId = $this->requireTask($request);
        $comment = $this->comments->findById($taskId, $request->param('commentId'));

        if ($comment === null) {
            throw HttpException::notFound('Commentaire non trouvé', 'COMMENT_NOT_FOUND');
        }

        $isAuthor = $comment['authorId'] === $request->user()['id'];
        if (!$isAuthor && !$this->projectAccess($request)->isAdmin()) {
            throw HttpException::forbidden(
                "Seul l'auteur ou un administrateur du projet peut supprimer ce commentaire"
            );
        }

        if (!$this->comments->delete($taskId, $comment['id'])) {
            throw HttpException::notFound('Commentaire non trouvé', 'COMMENT_NOT_FOUND');
        }

        return JsonResponse::success('Commentaire supprimé avec succès');
    }

    /**
     * Vérifie que la tâche {taskId} appartient bien au projet {id} (sinon 404 TASK_NOT_FOUND)
     * et renvoie son ID : aucun commentaire n'est accessible hors de sa tâche.
     */
    private function requireTask(Request $request): string
    {
        $taskId = $request->param('taskId');

        if ($this->tasks->findById($request->param('id'), $taskId) === null) {
            throw HttpException::notFound('Tâche non trouvée', 'TASK_NOT_FOUND');
        }

        return $taskId;
    }
}

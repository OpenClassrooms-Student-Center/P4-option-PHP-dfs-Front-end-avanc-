import { apiFetch } from "@/lib/api";
import type { Comment } from "@/lib/types";

/** Endpoints des commentaires, chaînés projet → tâche → commentaire. */

function base(projectId: string, taskId: string): string {
  return `/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}/comments`;
}

export async function listComments(
  projectId: string,
  taskId: string,
  signal?: AbortSignal,
): Promise<Comment[]> {
  const data = await apiFetch<{ comments: Comment[] }>(base(projectId, taskId), { signal });
  return data.comments;
}

export async function createComment(
  projectId: string,
  taskId: string,
  content: string,
): Promise<Comment> {
  const data = await apiFetch<{ comment: Comment }>(base(projectId, taskId), {
    method: "POST",
    body: { content },
  });
  return data.comment;
}

export async function updateComment(
  projectId: string,
  taskId: string,
  commentId: string,
  content: string,
): Promise<Comment> {
  const data = await apiFetch<{ comment: Comment }>(
    `${base(projectId, taskId)}/${encodeURIComponent(commentId)}`,
    { method: "PUT", body: { content } },
  );
  return data.comment;
}

export function deleteComment(
  projectId: string,
  taskId: string,
  commentId: string,
): Promise<void> {
  return apiFetch<void>(`${base(projectId, taskId)}/${encodeURIComponent(commentId)}`, {
    method: "DELETE",
  });
}

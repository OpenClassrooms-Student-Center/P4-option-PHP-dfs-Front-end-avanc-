import { apiFetch } from "@/lib/api";
import type { Task, TaskPriority, TaskStatus } from "@/lib/types";

/** Endpoints des tâches, toujours bornés au projet de l'URL. */

function base(projectId: string): string {
  return `/projects/${encodeURIComponent(projectId)}/tasks`;
}

export async function listProjectTasks(projectId: string, signal?: AbortSignal): Promise<Task[]> {
  const data = await apiFetch<{ tasks: Task[] }>(base(projectId), { signal });
  return data.tasks;
}

export type TaskInput = {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  assigneeIds?: string[];
};

export async function createTask(projectId: string, input: TaskInput): Promise<Task> {
  const data = await apiFetch<{ task: Task }>(base(projectId), { method: "POST", body: input });
  return data.task;
}

export async function updateTask(projectId: string, taskId: string, input: TaskInput): Promise<Task> {
  const data = await apiFetch<{ task: Task }>(`${base(projectId)}/${encodeURIComponent(taskId)}`, {
    method: "PUT",
    body: input,
  });
  return data.task;
}

export function deleteTask(projectId: string, taskId: string): Promise<void> {
  return apiFetch<void>(`${base(projectId)}/${encodeURIComponent(taskId)}`, { method: "DELETE" });
}

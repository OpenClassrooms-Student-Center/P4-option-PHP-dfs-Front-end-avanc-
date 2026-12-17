import { apiFetch } from "@/lib/api";
import type { ProjectWithTasks, Task } from "@/lib/types";

/** Endpoints du tableau de bord personnel. */

export async function getAssignedTasks(signal?: AbortSignal): Promise<Task[]> {
  const data = await apiFetch<{ tasks: Task[] }>("/dashboard/assigned-tasks", { signal });
  return data.tasks;
}

export async function getProjectsWithTasks(signal?: AbortSignal): Promise<ProjectWithTasks[]> {
  const data = await apiFetch<{ projects: ProjectWithTasks[] }>("/dashboard/projects-with-tasks", {
    signal,
  });
  return data.projects;
}

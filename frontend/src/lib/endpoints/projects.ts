import { apiFetch } from "@/lib/api";
import type { Project, ProjectMember, ProjectRole } from "@/lib/types";

/** Endpoints des projets et de leurs contributeurs. */

export async function listProjects(signal?: AbortSignal): Promise<Project[]> {
  const data = await apiFetch<{ projects: Project[] }>("/projects", { signal });
  return data.projects;
}

export async function getProject(id: string, signal?: AbortSignal): Promise<Project> {
  const data = await apiFetch<{ project: Project }>(`/projects/${encodeURIComponent(id)}`, { signal });
  return data.project;
}

export type ProjectInput = {
  name: string;
  description?: string | null;
  contributors?: string[];
};

export async function createProject(input: ProjectInput): Promise<Project> {
  const data = await apiFetch<{ project: Project }>("/projects", { method: "POST", body: input });
  return data.project;
}

export async function updateProject(
  id: string,
  fields: { name?: string; description?: string | null },
): Promise<Project> {
  const data = await apiFetch<{ project: Project }>(`/projects/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: fields,
  });
  return data.project;
}

export function deleteProject(id: string): Promise<void> {
  return apiFetch<void>(`/projects/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function addContributor(
  projectId: string,
  email: string,
  role: ProjectRole = "CONTRIBUTOR",
): Promise<ProjectMember> {
  const data = await apiFetch<{ member: ProjectMember }>(
    `/projects/${encodeURIComponent(projectId)}/contributors`,
    { method: "POST", body: { email, role } },
  );
  return data.member;
}

export function removeContributor(projectId: string, userId: string): Promise<void> {
  return apiFetch<void>(
    `/projects/${encodeURIComponent(projectId)}/contributors/${encodeURIComponent(userId)}`,
    { method: "DELETE" },
  );
}

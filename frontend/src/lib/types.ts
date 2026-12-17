/**
 * Types du contrat d'API PHP (voir docs/openapi.yaml).
 * Les noms de champs reprennent exactement les réponses du back-end.
 */

export type User = {
  id: string;
  email: string;
  name: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type PublicUser = {
  id: string;
  email: string;
  name: string | null;
};

export type ProjectRole = "ADMIN" | "CONTRIBUTOR";

export type ProjectMember = {
  id: string;
  role: ProjectRole;
  joinedAt: string;
  userId: string;
  projectId: string;
  user: PublicUser;
};

export type Project = {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  ownerId: string;
  owner: PublicUser;
  members?: ProjectMember[];
  userRole?: ProjectRole;
  _count?: { tasks: number; doneTasks?: number };
};

export type ProjectWithTasks = Project & { tasks: Task[] };

export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED";
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type Assignee = {
  id: string;
  taskId: string;
  userId: string;
  assignedAt: string;
  user: PublicUser;
};

export type Comment = {
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  taskId: string;
  authorId: string;
  author: PublicUser;
};

export type Task = {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  projectId: string;
  creatorId: string;
  creator: PublicUser;
  project?: { id: string; name: string };
  assignees?: Assignee[];
  comments?: Comment[];
};

export type DashboardStats = {
  tasks: {
    total: number;
    urgent: number;
    overdue: number;
    byStatus: Partial<Record<TaskStatus, number>>;
  };
  projects: { total: number };
};

export type ValidationIssue = { field: string; message: string };

export type AuthPayload = { user: User; token: string };

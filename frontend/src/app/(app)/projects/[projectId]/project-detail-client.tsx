"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ContributorBar } from "@/components/projects/contributor-bar";
import { ProjectEditModal } from "@/components/projects/project-edit-modal";
import { TaskCard } from "@/components/tasks/task-card";
import { TaskFilters, type StatusFilter } from "@/components/tasks/task-filters";
import { TaskFormModal } from "@/components/tasks/task-form-modal";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/feedback";
import { IconArrowLeft, IconEdit, IconPlus } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/ui/modal";
import type { MultiSelectOption } from "@/components/ui/multi-select";
import { useApiQuery } from "@/hooks/use-api-query";
import { canManageProject, isProjectOwner, useAuth } from "@/lib/auth";
import { getProject } from "@/lib/endpoints/projects";
import { deleteTask, listProjectTasks } from "@/lib/endpoints/tasks";
import { errorMessage, isForbidden, isNotFound } from "@/lib/errors";
import { displayName } from "@/lib/format";
import type { Comment, Task } from "@/lib/types";

function ProjectDetail() {
  const params = useParams<{ projectId: string }>();
  const projectId = params.projectId;
  const searchParams = useSearchParams();
  const taskParam = searchParams.get("task");
  const router = useRouter();
  const { user } = useAuth();

  const projectQuery = useApiQuery((signal) => getProject(projectId, signal), [projectId]);
  const tasksQuery = useApiQuery((signal) => listProjectTasks(projectId, signal), [projectId]);

  const [editOpen, setEditOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(taskParam ? [taskParam] : []),
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const scrolledRef = useRef(false);

  const project = projectQuery.data;
  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);

  // Ouvre et fait défiler jusqu'à la tâche ciblée par le bouton « Voir » du tableau de bord.
  useEffect(() => {
    if (scrolledRef.current || !taskParam || tasks.length === 0) {
      return;
    }
    const element = document.getElementById(`task-${taskParam}`);
    if (element) {
      scrolledRef.current = true;
      element.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [taskParam, tasks]);

  if (projectQuery.error) {
    if (isForbidden(projectQuery.error)) {
      return (
        <div className="state-block state-block-error" role="alert">
          <h1 className="page-title">Accès refusé</h1>
          <p>Vous n&apos;êtes pas membre de ce projet.</p>
          <Link href="/projects" className="btn btn-secondary btn-md">
            Retour à mes projets
          </Link>
        </div>
      );
    }
    if (isNotFound(projectQuery.error)) {
      return (
        <div className="state-block" role="alert">
          <h1 className="page-title">Projet introuvable</h1>
          <p className="muted">Ce projet n&apos;existe pas ou a été supprimé.</p>
          <Link href="/projects" className="btn btn-secondary btn-md">
            Retour à mes projets
          </Link>
        </div>
      );
    }
    return <ErrorState message={errorMessage(projectQuery.error)} onRetry={projectQuery.reload} />;
  }

  if (projectQuery.loading || !project) {
    return <LoadingBlock label="Chargement du projet…" />;
  }

  if (!user) {
    return <LoadingBlock label="Chargement de votre session…" />;
  }

  const canManage = canManageProject(project, user.id);
  const owner = isProjectOwner(project, user.id);

  const memberOptions: MultiSelectOption[] = [];
  const seen = new Set<string>();
  const people = [project.owner, ...(project.members ?? []).map((member) => member.user)];
  for (const person of people) {
    if (!seen.has(person.id)) {
      seen.add(person.id);
      memberOptions.push({ id: person.id, label: displayName(person), hint: person.email });
    }
  }

  const normalizedSearch = search.trim().toLowerCase();
  const visibleTasks = tasks.filter((task) => {
    const matchesStatus = statusFilter === "ALL" || task.status === statusFilter;
    const matchesSearch =
      normalizedSearch === "" ||
      task.title.toLowerCase().includes(normalizedSearch) ||
      (task.description ?? "").toLowerCase().includes(normalizedSearch);
    return matchesStatus && matchesSearch;
  });

  const toggleComments = (taskId: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  };

  const refreshAll = () => {
    tasksQuery.reload();
    projectQuery.reload();
  };

  const handleTaskSaved = (saved: Task) => {
    setCreateOpen(false);
    setEditingTask(null);
    setExpanded((current) => new Set(current).add(saved.id));
    refreshAll();
  };

  const handleDeleteTask = async () => {
    if (!deletingTask) {
      return;
    }
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await deleteTask(projectId, deletingTask.id);
      setDeletingTask(null);
      refreshAll();
    } catch (caught) {
      setDeleteError(errorMessage(caught));
      setDeletingTask(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const updateTaskComments = (taskId: string, updater: (comments: Comment[]) => Comment[]) => {
    tasksQuery.setData((current) =>
      (current ?? []).map((task) =>
        task.id === taskId ? { ...task, comments: updater(task.comments ?? []) } : task,
      ),
    );
  };

  return (
    <div className="page-stack">
      <header className="project-header">
        <div className="project-header__main">
          <Link href="/projects" className="back-button" aria-label="Retour à mes projets">
            <IconArrowLeft />
          </Link>
          <div>
            <div className="project-header__title-row">
              <h1 className="page-title">{project.name}</h1>
              {canManage && (
                <Button variant="link" size="sm" onClick={() => setEditOpen(true)}>
                  <IconEdit width={16} height={16} />
                  Modifier
                </Button>
              )}
            </div>
            <p className="page-subtitle">
              {project.description && project.description.trim() !== ""
                ? project.description
                : "Aucune description renseignée."}
            </p>
          </div>
        </div>
        <div className="project-header__actions">
          <Button onClick={() => setCreateOpen(true)}>
            <IconPlus width={18} height={18} />
            Créer une tâche
          </Button>
        </div>
      </header>

      <ContributorBar project={project} canManage={canManage} onManage={() => setEditOpen(true)} />

      {deleteError && (
        <p className="alert alert-error" role="alert">
          {deleteError}
        </p>
      )}

      <section className="panel" aria-labelledby="tasks-title">
        <div className="panel__header">
          <div>
            <h2 id="tasks-title" className="panel__title">
              Tâches
            </h2>
            <p className="muted">Par ordre de priorité</p>
          </div>
          <TaskFilters
            search={search}
            onSearch={setSearch}
            status={statusFilter}
            onStatus={setStatusFilter}
          />
        </div>

        {tasksQuery.loading && tasks.length === 0 ? (
          <LoadingBlock label="Chargement des tâches…" />
        ) : tasksQuery.error && tasks.length === 0 ? (
          <ErrorState message={errorMessage(tasksQuery.error)} onRetry={tasksQuery.reload} />
        ) : tasks.length === 0 ? (
          <EmptyState
            title="Aucune tâche dans ce projet"
            description="Créez une première tâche pour organiser le travail de l'équipe."
          >
            <Button onClick={() => setCreateOpen(true)}>
              <IconPlus width={18} height={18} />
              Créer une tâche
            </Button>
          </EmptyState>
        ) : visibleTasks.length === 0 ? (
          <EmptyState
            title="Aucune tâche ne correspond à vos filtres"
            description="Modifiez la recherche ou le statut sélectionné."
          />
        ) : (
          <div className="task-list">
            {visibleTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                projectId={projectId}
                currentUser={user}
                canModerate={canManage}
                commentsOpen={expanded.has(task.id)}
                onToggleComments={() => toggleComments(task.id)}
                onEdit={() => setEditingTask(task)}
                onDelete={() => setDeletingTask(task)}
                highlighted={taskParam === task.id}
                onCommentCreated={(comment) =>
                  updateTaskComments(task.id, (comments) =>
                    comments.some((item) => item.id === comment.id) ? comments : [...comments, comment],
                  )
                }
                onCommentUpdated={(comment) =>
                  updateTaskComments(task.id, (comments) =>
                    comments.map((item) => (item.id === comment.id ? comment : item)),
                  )
                }
                onCommentDeleted={(commentId) =>
                  updateTaskComments(task.id, (comments) =>
                    comments.filter((item) => item.id !== commentId),
                  )
                }
              />
            ))}
          </div>
        )}
      </section>

      {createOpen && (
        <TaskFormModal
          projectId={projectId}
          members={memberOptions}
          onClose={() => setCreateOpen(false)}
          onSaved={handleTaskSaved}
        />
      )}

      {editingTask && (
        <TaskFormModal
          projectId={projectId}
          members={memberOptions}
          task={editingTask}
          onClose={() => setEditingTask(null)}
          onSaved={handleTaskSaved}
        />
      )}

      {editOpen && (
        <ProjectEditModal
          project={project}
          userId={user.id}
          onClose={() => setEditOpen(false)}
          onUpdated={(updated) => projectQuery.setData(updated)}
          onDeleted={() => router.replace("/projects")}
        />
      )}

      <ConfirmDialog
        open={deletingTask !== null}
        title="Supprimer la tâche ?"
        message={`La tâche « ${deletingTask?.title ?? ""} », ses assignations et ses commentaires seront définitivement supprimés.`}
        loading={deleteBusy}
        onConfirm={handleDeleteTask}
        onClose={() => setDeletingTask(null)}
      />

      <p className="sr-only" aria-live="polite">
        {owner ? "Vous êtes propriétaire de ce projet." : "Votre rôle est défini par le bandeau des contributeurs."}
      </p>
    </div>
  );
}

export default function ProjectDetailPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Chargement du projet…" />}>
      <ProjectDetail />
    </Suspense>
  );
}

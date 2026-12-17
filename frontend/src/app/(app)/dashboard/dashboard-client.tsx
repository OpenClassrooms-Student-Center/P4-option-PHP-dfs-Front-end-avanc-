"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AssignedTaskList } from "@/components/dashboard/assigned-task-list";
import { DashboardTabs, type DashboardView } from "@/components/dashboard/dashboard-tabs";
import { MonthKanban } from "@/components/dashboard/month-kanban";
import { ProjectsWithTasks } from "@/components/dashboard/projects-with-tasks";
import { ProjectFormModal } from "@/components/projects/project-form-modal";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingBlock } from "@/components/ui/feedback";
import { IconPlus } from "@/components/ui/icons";
import { useApiQuery } from "@/hooks/use-api-query";
import { useAuth } from "@/lib/auth";
import { getAssignedTasks, getProjectsWithTasks } from "@/lib/endpoints/dashboard";
import { errorMessage } from "@/lib/errors";
import { displayName } from "@/lib/format";

const VIEWS: DashboardView[] = ["liste", "kanban", "projets"];

function parseView(value: string | null): DashboardView {
  return value !== null && (VIEWS as string[]).includes(value) ? (value as DashboardView) : "liste";
}

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [createOpen, setCreateOpen] = useState(false);

  const view = parseView(searchParams.get("vue"));
  const assignedQuery = useApiQuery((signal) => getAssignedTasks(signal), []);
  const projectsQuery = useApiQuery((signal) => getProjectsWithTasks(signal), []);

  const changeView = (next: DashboardView) => {
    router.replace(next === "liste" ? "/dashboard" : `/dashboard?vue=${next}`, { scroll: false });
  };

  const activeQuery = view === "projets" ? projectsQuery : assignedQuery;
  const loading = activeQuery.loading && activeQuery.data === null;
  const error = activeQuery.error && activeQuery.data === null ? activeQuery.error : null;

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <h1 className="page-title">Tableau de bord</h1>
          <p className="page-subtitle">
            Bonjour {displayName(user)}, voici un aperçu de vos projets et tâches
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <IconPlus width={18} height={18} />
          Créer un projet
        </Button>
      </header>

      <DashboardTabs view={view} onChange={changeView} />

      <div
        id={`dashboard-panel-${view}`}
        role="tabpanel"
        aria-labelledby={`dashboard-tab-${view}`}
        tabIndex={0}
        className="dashboard-panel-wrap"
      >
        {loading ? (
          <LoadingBlock label="Chargement de votre tableau de bord…" />
        ) : error ? (
          <ErrorState message={errorMessage(error)} onRetry={activeQuery.reload} />
        ) : view === "kanban" ? (
          <MonthKanban tasks={assignedQuery.data ?? []} />
        ) : view === "projets" ? (
          <ProjectsWithTasks projects={projectsQuery.data ?? []} />
        ) : (
          <AssignedTaskList tasks={assignedQuery.data ?? []} />
        )}
      </div>

      {createOpen && (
        <ProjectFormModal
          onClose={() => setCreateOpen(false)}
          onCreated={(project) => {
            setCreateOpen(false);
            router.push(`/projects/${project.id}`);
          }}
        />
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Chargement de votre tableau de bord…" />}>
      <DashboardContent />
    </Suspense>
  );
}

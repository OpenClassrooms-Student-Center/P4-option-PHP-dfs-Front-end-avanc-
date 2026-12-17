"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/feedback";
import { IconCalendar, IconComment, IconFolder } from "@/components/ui/icons";
import { SearchInput } from "@/components/ui/search-input";
import { formatDay } from "@/lib/format";
import type { Task } from "@/lib/types";

type AssignedTaskListProps = {
  tasks: Task[];
};

/** Panneau « Mes tâches assignées » : recherche locale et accès direct à la tâche. */
export function AssignedTaskList({ tasks }: AssignedTaskListProps) {
  const [search, setSearch] = useState("");
  const normalized = search.trim().toLowerCase();

  const visible = useMemo(
    () =>
      tasks.filter((task) => {
        if (normalized === "") {
          return true;
        }
        return (
          task.title.toLowerCase().includes(normalized) ||
          (task.description ?? "").toLowerCase().includes(normalized) ||
          (task.project?.name ?? "").toLowerCase().includes(normalized)
        );
      }),
    [tasks, normalized],
  );

  return (
    <section className="panel dashboard-panel" aria-labelledby="assigned-title">
      <div className="panel__header">
        <div>
          <h2 id="assigned-title" className="panel__title">
            Mes tâches assignées
          </h2>
          <p className="muted">Par ordre de priorité</p>
        </div>
        <div className="dashboard-panel__search">
          <SearchInput
            id="assigned-search"
            label="Rechercher une tâche"
            placeholder="Rechercher une tâche"
            value={search}
            onChange={setSearch}
          />
        </div>
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          title="Aucune tâche assignée"
          description="Les tâches qui vous sont assignées apparaîtront ici, les plus urgentes en premier."
        />
      ) : visible.length === 0 ? (
        <EmptyState title="Aucune tâche ne correspond à votre recherche" />
      ) : (
        <ul className="assigned-list">
          {visible.map((task) => {
            const comments = task.comments?.length ?? 0;
            return (
              <li key={task.id} className="assigned-card">
                <div className="assigned-card__body">
                  <div className="assigned-card__head">
                    <h3 className="assigned-card__title">{task.title}</h3>
                    <StatusBadge status={task.status} />
                  </div>
                  {task.description && <p className="assigned-card__description">{task.description}</p>}
                  <p className="task-meta">
                    <span className="task-meta__item">
                      <IconFolder width={16} height={16} />
                      <span>{task.project?.name ?? "Projet"}</span>
                    </span>
                    <span className="task-meta__sep" aria-hidden="true">
                      |
                    </span>
                    <span className="task-meta__item">
                      <IconCalendar width={16} height={16} />
                      <span>{task.dueDate ? formatDay(task.dueDate) : "Sans échéance"}</span>
                    </span>
                    <span className="task-meta__sep" aria-hidden="true">
                      |
                    </span>
                    <span className="task-meta__item">
                      <IconComment width={16} height={16} />
                      <span>
                        {comments} commentaire{comments > 1 ? "s" : ""}
                      </span>
                    </span>
                  </p>
                </div>
                <Link
                  href={`/projects/${task.projectId}?task=${encodeURIComponent(task.id)}`}
                  className="btn btn-primary btn-sm assigned-card__cta"
                >
                  Voir
                  <span className="sr-only"> la tâche {task.title}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

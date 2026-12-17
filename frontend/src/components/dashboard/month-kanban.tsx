"use client";

import { useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/feedback";
import { IconCalendar, IconChevronLeft, IconChevronRight, IconComment, IconFolder } from "@/components/ui/icons";
import { formatDay, formatMonth, isInMonth } from "@/lib/format";
import type { Task, TaskStatus } from "@/lib/types";

const COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: "TODO", label: "À faire" },
  { status: "IN_PROGRESS", label: "En cours" },
  { status: "DONE", label: "Terminées" },
  { status: "CANCELLED", label: "Annulées" },
];

/** Kanban des tâches assignées dont l'échéance tombe dans le mois sélectionné. */
export function MonthKanban({ tasks }: { tasks: Task[] }) {
  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });

  const shiftMonth = (delta: number) => {
    setCursor((current) => {
      const date = new Date(current.year, current.month + delta, 1);
      return { year: date.getFullYear(), month: date.getMonth() };
    });
  };

  const dated = tasks.filter((task) => task.dueDate !== null);
  const monthTasks = tasks.filter((task) => isInMonth(task.dueDate, cursor.year, cursor.month));
  const columns = COLUMNS.filter(
    (column) => column.status !== "CANCELLED" || monthTasks.some((task) => task.status === "CANCELLED"),
  );

  return (
    <section className="kanban-section" aria-labelledby="kanban-title">
      <div className="kanban-toolbar">
        <h2 id="kanban-title" className="panel__title">
          Tâches du mois
        </h2>
        <div className="month-nav" role="group" aria-label="Choisir le mois">
          <button
            type="button"
            className="icon-btn icon-btn-bordered"
            aria-label="Mois précédent"
            onClick={() => shiftMonth(-1)}
          >
            <IconChevronLeft />
          </button>
          <p className="month-nav__label" aria-live="polite">
            {formatMonth(cursor.year, cursor.month)}
          </p>
          <button
            type="button"
            className="icon-btn icon-btn-bordered"
            aria-label="Mois suivant"
            onClick={() => shiftMonth(1)}
          >
            <IconChevronRight />
          </button>
          {(cursor.year !== today.getFullYear() || cursor.month !== today.getMonth()) && (
            <button
              type="button"
              className="btn btn-link btn-sm"
              onClick={() => setCursor({ year: today.getFullYear(), month: today.getMonth() })}
            >
              Ce mois-ci
            </button>
          )}
        </div>
      </div>

      {dated.length === 0 ? (
        <EmptyState
          title="Aucune tâche avec échéance"
          description="Définissez une date d'échéance sur vos tâches pour les retrouver dans le kanban mensuel."
        />
      ) : monthTasks.length === 0 ? (
        <EmptyState
          title={`Aucune tâche assignée en ${formatMonth(cursor.year, cursor.month).toLowerCase()}`}
          description="Naviguez entre les mois ou choisissez « Ce mois-ci » pour retrouver vos échéances."
        />
      ) : (
        <div className="kanban-scroll" tabIndex={0} role="region" aria-label="Kanban des tâches du mois">
          <div className="kanban-board">
            {columns.map(({ status, label }) => {
              const columnTasks = monthTasks.filter((task) => task.status === status);
              return (
                <section
                  key={status}
                  className="kanban-column"
                  aria-labelledby={`kanban-col-${status}`}
                >
                  <header className="kanban-column__head">
                    <h3 id={`kanban-col-${status}`} className="kanban-column__title">
                      {label}
                    </h3>
                    <span className="kanban-count">{columnTasks.length}</span>
                  </header>
                  {columnTasks.length === 0 ? (
                    <p className="kanban-column__empty muted">Aucune tâche</p>
                  ) : (
                    <ul className="kanban-column__list">
                      {columnTasks.map((task) => {
                        const comments = task.comments?.length ?? 0;
                        return (
                          <li key={task.id} className="kanban-card">
                            <div className="kanban-card__head">
                              <h4 className="kanban-card__title">{task.title}</h4>
                              <StatusBadge status={task.status} />
                            </div>
                            {task.description && (
                              <p className="assigned-card__description">{task.description}</p>
                            )}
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
                                <span>{formatDay(task.dueDate)}</span>
                              </span>
                              <span className="task-meta__sep" aria-hidden="true">
                                |
                              </span>
                              <span className="task-meta__item">
                                <IconComment width={16} height={16} />
                                <span>{comments}</span>
                              </span>
                            </p>
                            <Link
                              href={`/projects/${task.projectId}?task=${encodeURIComponent(task.id)}`}
                              className="btn btn-primary btn-sm"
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
            })}
          </div>
        </div>
      )}
    </section>
  );
}

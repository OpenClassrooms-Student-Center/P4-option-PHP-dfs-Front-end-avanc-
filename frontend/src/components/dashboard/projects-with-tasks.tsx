import Link from "next/link";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/feedback";
import { IconCalendar } from "@/components/ui/icons";
import { formatDay } from "@/lib/format";
import type { ProjectWithTasks } from "@/lib/types";

/** Vue « Projets » du tableau de bord : projets où l'utilisateur a des tâches assignées. */
export function ProjectsWithTasks({ projects }: { projects: ProjectWithTasks[] }) {
  if (projects.length === 0) {
    return (
      <section className="panel dashboard-panel" aria-label="Projets avec tâches assignées">
        <EmptyState
          title="Aucun projet avec des tâches assignées"
          description="Dès qu'une tâche vous sera assignée dans un projet, celui-ci apparaîtra ici."
        />
      </section>
    );
  }

  return (
    <ul className="dashboard-projects">
      {projects.map((project) => (
        <li key={project.id} className="panel dashboard-project">
          <div className="dashboard-project__head">
            <div>
              <h2 className="panel__title">
                <Link href={`/projects/${project.id}`} className="dashboard-project__link">
                  {project.name}
                </Link>
              </h2>
              {project.description && <p className="muted">{project.description}</p>}
            </div>
            <Link href={`/projects/${project.id}`} className="btn btn-secondary btn-sm">
              Ouvrir le projet
              <span className="sr-only"> {project.name}</span>
            </Link>
          </div>

          <h3 className="dashboard-project__subtitle">
            Mes tâches assignées ({project.tasks.length})
          </h3>
          <ul className="dashboard-project__tasks">
            {project.tasks.map((task) => (
              <li key={task.id} className="dashboard-project__task">
                <div className="dashboard-project__task-main">
                  <Link
                    href={`/projects/${project.id}?task=${encodeURIComponent(task.id)}`}
                    className="dashboard-project__task-title"
                  >
                    {task.title}
                  </Link>
                  <p className="task-meta">
                    <span className="task-meta__item">
                      <IconCalendar width={16} height={16} />
                      <span>{task.dueDate ? formatDay(task.dueDate) : "Sans échéance"}</span>
                    </span>
                  </p>
                </div>
                <StatusBadge status={task.status} />
                <Link
                  href={`/projects/${project.id}?task=${encodeURIComponent(task.id)}`}
                  className="btn btn-link btn-sm"
                  aria-label={`Voir la tâche ${task.title} dans ${project.name}`}
                >
                  Voir
                </Link>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

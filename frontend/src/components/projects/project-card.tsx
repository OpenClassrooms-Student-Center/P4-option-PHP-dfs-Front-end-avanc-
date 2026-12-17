import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { RoleBadge } from "@/components/ui/badge";
import { completionPercent, displayName } from "@/lib/format";
import type { Project } from "@/lib/types";

/** Carte projet de la liste : progression, équipe et rôle. */
export function ProjectCard({ project }: { project: Project }) {
  const total = project._count?.tasks ?? 0;
  const done = project._count?.doneTasks ?? 0;
  const percent = completionPercent(done, total);
  const members = project.members ?? [];
  const teamSize = 1 + members.length;
  const teamNames = [displayName(project.owner), ...members.map((member) => displayName(member.user))];

  return (
    <Link href={`/projects/${project.id}`} className="project-card">
      <h2 className="project-card__title">{project.name}</h2>
      <p className="project-card__description">
        {project.description && project.description.trim() !== ""
          ? project.description
          : "Aucune description renseignée."}
      </p>

      <div className="project-card__progress">
        <div className="progress-head">
          <span>Progression</span>
          <span>{percent}%</span>
        </div>
        <div
          className="progress-bar"
          role="progressbar"
          aria-label={`Progression du projet ${project.name}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <span className="progress-bar__fill" style={{ width: `${percent}%` }} />
        </div>
        <p className="progress-caption">
          {done}/{total} tâche{total > 1 ? "s" : ""} terminée{done > 1 ? "s" : ""}
        </p>
      </div>

      <div className="project-card__team">
        <p className="team-head">
          <span>Équipe ({teamSize})</span>
        </p>
        <div className="team-row">
          <Avatar user={project.owner} size="sm" />
          <RoleBadge role="owner" />
          {members.slice(0, 4).map((member) => (
            <Avatar key={member.id} user={member.user} size="sm" />
          ))}
          {members.length > 4 && <span className="team-more">+{members.length - 4}</span>}
        </div>
        <p className="sr-only">Membres : {teamNames.join(", ")}</p>
        {project.userRole && project.userRole !== "ADMIN" && (
          <p className="project-card__role">
            Votre rôle : <RoleBadge role={project.userRole} />
          </p>
        )}
      </div>
    </Link>
  );
}

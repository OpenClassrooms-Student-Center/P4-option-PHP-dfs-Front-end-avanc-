"use client";

import { Avatar } from "@/components/ui/avatar";
import { RoleBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { displayName } from "@/lib/format";
import type { Project } from "@/lib/types";

type ContributorBarProps = {
  project: Project;
  canManage: boolean;
  onManage: () => void;
};

/** Bandeau des contributeurs du projet avec accès à la gestion (admin/propriétaire). */
export function ContributorBar({ project, canManage, onManage }: ContributorBarProps) {
  const members = project.members ?? [];
  const count = 1 + members.length;

  return (
    <section className="contributor-bar" aria-label="Contributeurs du projet">
      <div className="contributor-bar__heading">
        <h2 className="contributor-bar__title">Contributeurs</h2>
        <span className="muted">{count} personne{count > 1 ? "s" : ""}</span>
      </div>
      <ul className="contributor-bar__list">
        <li className="member-chip">
          <Avatar user={project.owner} size="sm" />
          <span className="member-chip__name">{displayName(project.owner)}</span>
          <RoleBadge role="owner" />
        </li>
        {members.map((member) => (
          <li key={member.id} className="member-chip">
            <Avatar user={member.user} size="sm" />
            <span className="member-chip__name">{displayName(member.user)}</span>
            {member.role === "ADMIN" && <RoleBadge role="ADMIN" />}
          </li>
        ))}
      </ul>
      {canManage && (
        <Button variant="ghost" size="sm" onClick={onManage}>
          Gérer les contributeurs
        </Button>
      )}
    </section>
  );
}

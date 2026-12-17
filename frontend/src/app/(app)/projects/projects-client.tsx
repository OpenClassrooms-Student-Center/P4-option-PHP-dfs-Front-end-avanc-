"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProjectCard } from "@/components/projects/project-card";
import { ProjectFormModal } from "@/components/projects/project-form-modal";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/feedback";
import { IconPlus } from "@/components/ui/icons";
import { SearchInput } from "@/components/ui/search-input";
import { useApiQuery } from "@/hooks/use-api-query";
import { listProjects } from "@/lib/endpoints/projects";
import { errorMessage } from "@/lib/errors";

/** Liste des projets dont l'utilisateur est propriétaire ou membre. */
export default function ProjectsPage() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const { data, error, loading, reload } = useApiQuery((signal) => listProjects(signal), []);

  const projects = data ?? [];
  const filtered = projects.filter((project) =>
    project.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <h1 className="page-title">Mes projets</h1>
          <p className="page-subtitle">Gérez vos projets</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <IconPlus width={18} height={18} />
          Créer un projet
        </Button>
      </header>

      {loading && projects.length === 0 ? (
        <LoadingBlock label="Chargement de vos projets…" />
      ) : error && projects.length === 0 ? (
        <ErrorState message={errorMessage(error)} onRetry={reload} />
      ) : projects.length === 0 ? (
        <EmptyState
          title="Aucun projet pour le moment"
          description="Créez votre premier projet pour commencer à organiser vos tâches."
        >
          <Button onClick={() => setCreateOpen(true)}>
            <IconPlus width={18} height={18} />
            Créer un projet
          </Button>
        </EmptyState>
      ) : (
        <>
          {projects.length > 3 && (
            <div className="toolbar">
              <SearchInput
                id="project-search"
                label="Rechercher un projet"
                placeholder="Rechercher un projet"
                value={search}
                onChange={setSearch}
              />
            </div>
          )}
          {filtered.length === 0 ? (
            <EmptyState title="Aucun projet ne correspond à votre recherche" />
          ) : (
            <div className="project-grid">
              {filtered.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          )}
        </>
      )}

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

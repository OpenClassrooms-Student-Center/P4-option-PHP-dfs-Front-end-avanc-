import ProjectsClient from "./projects-client";

// Liste des projets : données chargées côté client après validation de session.
export const instant = false;

export default function ProjectsPage() {
  return <ProjectsClient />;
}

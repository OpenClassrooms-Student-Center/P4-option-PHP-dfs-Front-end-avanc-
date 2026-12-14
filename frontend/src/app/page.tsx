import { ApiStatus } from "@/components/api-status";

export default function Home() {
  return (
    <main id="contenu" className="container">
      <header>
        <p className="eyebrow">Abricot.co</p>
        <h1>Gestion de projets collaboratifs</h1>
        <p className="muted">
          Socle front-end Next.js (App Router, TypeScript). Le choix du framework CSS sera arrêté
          après réception de la maquette Figma.
        </p>
      </header>

      <ApiStatus />

    </main>
  );
}

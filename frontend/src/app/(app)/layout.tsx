import { Suspense } from "react";
import { ProtectedShell } from "@/components/layout/protected-shell";
import { LoadingBlock } from "@/components/ui/feedback";

// Les pages protégées attendent la validation de session avant de rendre leur contenu :
// on désactive la validation « instant navigation » pour ce groupe de routes.
export const instant = false;

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <main id="contenu" className="page">
          <LoadingBlock label="Ouverture de l'application…" />
        </main>
      }
    >
      <ProtectedShell>{children}</ProtectedShell>
    </Suspense>
  );
}

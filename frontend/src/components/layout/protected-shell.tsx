"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { AppFooter } from "@/components/layout/app-footer";
import { AppHeader } from "@/components/layout/app-header";
import { LoadingBlock } from "@/components/ui/feedback";
import { useAuth } from "@/lib/auth";

/**
 * Coquille des pages protégées : redirige vers /login si la session n'est pas
 * valide, sinon affiche l'en-tête, le contenu et le pied de page.
 */
export function ProtectedShell({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (status === "anonymous") {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [status, pathname, router]);

  if (status !== "authenticated") {
    return (
      <main id="contenu" className="page">
        <LoadingBlock label="Vérification de votre session…" />
      </main>
    );
  }

  return (
    <>
      <AppHeader />
      <main id="contenu" className="page">
        {children}
      </main>
      <AppFooter />
    </>
  );
}

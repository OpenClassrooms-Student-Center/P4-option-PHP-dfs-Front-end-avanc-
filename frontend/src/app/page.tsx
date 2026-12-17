"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { LoadingBlock } from "@/components/ui/feedback";
import { useAuth } from "@/lib/auth";

/** Point d'entrée : redirige selon l'état de la session. */
export default function HomePage() {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/dashboard");
    } else if (status === "anonymous") {
      router.replace("/login");
    }
  }, [status, router]);

  return (
    <main id="contenu" className="page">
      <LoadingBlock label="Ouverture de l'application…" />
    </main>
  );
}

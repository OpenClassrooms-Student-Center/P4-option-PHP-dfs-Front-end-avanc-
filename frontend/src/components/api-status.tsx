"use client";

import { useEffect, useState } from "react";
import { API_URL, type Health } from "@/lib/api";

type State =
  | { status: "loading" }
  | { status: "up"; health: Health }
  | { status: "down"; reason: string };

/**
 * Vérifie depuis le navigateur que le front et l'API PHP communiquent
 * (valide du même coup la configuration CORS du back-end).
 */
export function ApiStatus() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    fetch(`${API_URL}/health`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const health = (await response.json()) as Health;
        setState({ status: "up", health });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        setState({
          status: "down",
          reason: error instanceof Error ? error.message : "Erreur réseau inconnue",
        });
      });

    return () => controller.abort();
  }, [attempt]);

  const retry = () => {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  };

  return (
    <section aria-labelledby="api-status-title" className="card">
      <h2 id="api-status-title">Connexion à l&apos;API</h2>
      <p className="muted">
        Endpoint interrogé : <code>{API_URL}/health</code>
      </p>

      <p role="status" aria-live="polite" className={`badge badge-${state.status}`}>
        {state.status === "loading" && "Vérification en cours…"}
        {state.status === "up" && `API en ligne — ${state.health.message}`}
        {state.status === "down" && `API injoignable — ${state.reason}`}
      </p>

      {state.status === "up" && (
        <p className="muted">Réponse reçue le {formatDate(state.health.timestamp)}</p>
      )}

      {state.status === "down" && (
        <p className="muted">
          Démarrez le back-end avec <code>composer start</code> depuis <code>APP/</code>.
        </p>
      )}

      <button type="button" className="button" onClick={retry}>
        Relancer la vérification
      </button>
    </section>
  );
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString("fr-FR");
}

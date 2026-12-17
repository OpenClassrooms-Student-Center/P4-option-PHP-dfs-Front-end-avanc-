import { useCallback, useEffect, useState } from "react";

type QueryState<T> = {
  data: T | null;
  error: unknown;
  key: string | null;
};

export type QueryResult<T> = {
  data: T | null;
  error: unknown;
  loading: boolean;
  reload: () => void;
  setData: (updater: T | ((current: T | null) => T)) => void;
};

/**
 * Charge une ressource asynchrone avec états chargement / erreur / rechargement,
 * et annule la requête précédente quand les dépendances changent ou au démontage.
 * L'état de chargement est dérivé de la clé de requête : aucun setState synchrone
 * n'est nécessaire dans l'effet.
 */
export function useApiQuery<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[],
): QueryResult<T> {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<QueryState<T>>({ data: null, error: null, key: null });
  const requestKey = JSON.stringify([...deps, version]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetcher(controller.signal)
      .then((data) => {
        if (active) {
          setState({ data, error: null, key: requestKey });
        }
      })
      .catch((error: unknown) => {
        if (!active || (error instanceof DOMException && error.name === "AbortError")) {
          return;
        }
        setState((previous) => ({ data: previous.data, error, key: requestKey }));
      });

    return () => {
      active = false;
      controller.abort();
    };
    // Le fetcher est volontairement exclu : sa nouvelle identité à chaque rendu ne doit
    // pas relancer la requête, seules les dépendances explicites et `reload` le font.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  const setData = useCallback((updater: T | ((current: T | null) => T)) => {
    setState((previous) => ({
      ...previous,
      data:
        typeof updater === "function"
          ? (updater as (current: T | null) => T)(previous.data)
          : updater,
    }));
  }, []);

  return {
    data: state.data,
    error: state.key === requestKey ? state.error : null,
    loading: state.key !== requestKey,
    reload,
    setData,
  };
}

"use client";

import { useEffect, useId, useState } from "react";
import { IconPlus } from "@/components/ui/icons";
import { useDebounce } from "@/hooks/use-debounce";
import { searchUsers } from "@/lib/endpoints/users";
import { errorMessage } from "@/lib/errors";
import { displayName } from "@/lib/format";
import type { PublicUser } from "@/lib/types";

type UserPickerProps = {
  label: string;
  selectedEmails: string[];
  onAdd: (email: string) => void;
  disabled?: boolean;
};

/**
 * Autocomplete d'utilisateurs (GET /users/search, 2 caractères minimum).
 * Sert à ajouter des contributeurs par email.
 */
export function UserPicker({ label, selectedEmails, onAdd, disabled = false }: UserPickerProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PublicUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const debounced = useDebounce(query.trim(), 300);

  useEffect(() => {
    if (debounced.length < 2) {
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);
      searchUsers(debounced, controller.signal)
        .then((users) => {
          setResults(users);
          setLoading(false);
        })
        .catch((caught: unknown) => {
          if (caught instanceof DOMException && caught.name === "AbortError") {
            return;
          }
          setError(errorMessage(caught));
          setResults([]);
          setLoading(false);
        });
    }, 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [debounced]);

  const visibleResults =
    debounced.length < 2 ? [] : results.filter((user) => !selectedEmails.includes(user.email));

  return (
    <div className="field user-picker">
      <label className="field__label" htmlFor={inputId}>
        {label}
      </label>
      <input
        id={inputId}
        type="search"
        className="input"
        placeholder="Rechercher par nom ou email (2 caractères min.)"
        value={query}
        disabled={disabled}
        onChange={(event) => {
          setQuery(event.target.value);
          if (event.target.value.trim().length < 2) {
            setResults([]);
            setError(null);
          }
        }}
        autoComplete="off"
        aria-describedby={error ? `${inputId}-error` : undefined}
      />
      {loading && (
        <p className="field__hint" role="status">
          Recherche…
        </p>
      )}
      {error && (
        <p className="field__error" id={`${inputId}-error`}>
          {error}
        </p>
      )}
      {debounced.length >= 2 && !loading && !error && (
        <ul className="user-picker__results" aria-label="Résultats de la recherche">
          {visibleResults.length === 0 ? (
            <li className="user-picker__empty muted">
              {results.length === 0 ? "Aucun utilisateur trouvé." : "Tous ces utilisateurs sont déjà ajoutés."}
            </li>
          ) : (
            visibleResults.map((user) => (
              <li key={user.id}>
                <button
                  type="button"
                  className="user-picker__item"
                  disabled={disabled}
                  onClick={() => {
                    onAdd(user.email);
                    setQuery("");
                    setResults([]);
                  }}
                >
                  <span>
                    <span className="user-picker__name">{displayName(user)}</span>
                    <span className="user-picker__email">{user.email}</span>
                  </span>
                  <IconPlus width={16} height={16} />
                  <span className="sr-only">Ajouter {user.email}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

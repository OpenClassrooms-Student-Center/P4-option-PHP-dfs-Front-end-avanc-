"use client";

import { SearchInput } from "@/components/ui/search-input";
import { STATUS_LABELS, STATUS_ORDER } from "@/lib/format";
import type { TaskStatus } from "@/lib/types";

export type StatusFilter = TaskStatus | "ALL";

type TaskFiltersProps = {
  search: string;
  onSearch: (value: string) => void;
  status: StatusFilter;
  onStatus: (value: StatusFilter) => void;
};

/** Recherche texte + filtre par statut de la liste des tâches d'un projet. */
export function TaskFilters({ search, onSearch, status, onStatus }: TaskFiltersProps) {
  return (
    <div className="task-filters" role="search" aria-label="Filtrer les tâches">
      <div className="task-filters__select">
        <label className="sr-only" htmlFor="task-status-filter">
          Filtrer par statut
        </label>
        <select
          id="task-status-filter"
          className="input select"
          value={status}
          onChange={(event) => onStatus(event.target.value as StatusFilter)}
        >
          <option value="ALL">Tous les statuts</option>
          {STATUS_ORDER.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABELS[value]}
            </option>
          ))}
        </select>
      </div>
      <SearchInput
        id="task-search"
        label="Rechercher une tâche"
        placeholder="Rechercher une tâche"
        value={search}
        onChange={onSearch}
      />
    </div>
  );
}

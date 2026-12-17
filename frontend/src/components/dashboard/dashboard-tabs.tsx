"use client";

import { useRef } from "react";
import { IconKanban, IconFolder, IconList } from "@/components/ui/icons";

export type DashboardView = "liste" | "kanban" | "projets";

export const DASHBOARD_VIEWS: { value: DashboardView; label: string; Icon: typeof IconList }[] = [
  { value: "liste", label: "Liste", Icon: IconList },
  { value: "kanban", label: "Kanban", Icon: IconKanban },
  { value: "projets", label: "Projets", Icon: IconFolder },
];

type DashboardTabsProps = {
  view: DashboardView;
  onChange: (view: DashboardView) => void;
};

/** Onglets de vue du tableau de bord, navigables aux flèches (motif ARIA tabs). */
export function DashboardTabs({ view, onChange }: DashboardTabsProps) {
  const buttonsRef = useRef<Array<HTMLButtonElement | null>>([]);

  const focusAndSelect = (index: number) => {
    const target = DASHBOARD_VIEWS[index];
    onChange(target.value);
    buttonsRef.current[index]?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = DASHBOARD_VIEWS.length - 1;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      focusAndSelect(index === last ? 0 : index + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusAndSelect(index === 0 ? last : index - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusAndSelect(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusAndSelect(last);
    }
  };

  return (
    <div className="dashboard-tabs" role="tablist" aria-label="Vues du tableau de bord">
      {DASHBOARD_VIEWS.map(({ value, label, Icon }, index) => {
        const selected = view === value;
        return (
          <button
            key={value}
            ref={(element) => {
              buttonsRef.current[index] = element;
            }}
            id={`dashboard-tab-${value}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`dashboard-panel-${value}`}
            tabIndex={selected ? 0 : -1}
            className={`dashboard-tab${selected ? " is-active" : ""}`}
            onClick={() => onChange(value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            <Icon width={18} height={18} />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

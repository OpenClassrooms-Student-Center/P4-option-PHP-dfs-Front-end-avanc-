import type { PublicUser, TaskPriority, TaskStatus, User } from "@/lib/types";

export const STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: "À faire",
  IN_PROGRESS: "En cours",
  DONE: "Terminée",
  CANCELLED: "Annulée",
};

export const STATUS_ORDER: TaskStatus[] = ["TODO", "IN_PROGRESS", "DONE", "CANCELLED"];

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: "Basse",
  MEDIUM: "Moyenne",
  HIGH: "Haute",
  URGENT: "Urgente",
};

export const PRIORITY_ORDER: TaskPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];

type Person = Pick<PublicUser, "name" | "email">;

/** Nom affiché : le nom s'il existe, sinon la partie locale de l'email. */
export function displayName(person: Person | User | null | undefined): string {
  if (!person) {
    return "Utilisateur";
  }
  const name = person.name?.trim();
  return name && name !== "" ? name : person.email.split("@")[0];
}

/** Initiales (2 lettres max) pour les avatars. */
export function initials(person: Person | User | null | undefined): string {
  if (!person) {
    return "?";
  }
  const name = person.name?.trim();
  if (name) {
    const words = name.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      return (words[0][0] + words[words.length - 1][0]).toUpperCase();
    }
    return words[0].slice(0, 2).toUpperCase();
  }
  return person.email.slice(0, 2).toUpperCase();
}

const dateFormatter = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" });

/** « 9 mars » (date sans année, fuseau local). */
export function formatDay(iso: string | null | undefined): string {
  if (!iso) {
    return "—";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return dateFormatter.format(date);
}

const dateTimeFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateTimeFormatter.format(date);
}

/** Valeur YYYY-MM-DD pour <input type="date">, ou chaîne vide. */
export function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) {
    return "";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** La date (YYYY-MM-DD) appartient-elle au mois (year, monthIndex 0-11) ? */
export function isInMonth(iso: string | null | undefined, year: number, monthIndex: number): boolean {
  if (!iso) {
    return false;
  }
  const date = new Date(iso);
  return !Number.isNaN(date.getTime()) && date.getFullYear() === year && date.getMonth() === monthIndex;
}

const monthFormatter = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });

export function formatMonth(year: number, monthIndex: number): string {
  const label = monthFormatter.format(new Date(year, monthIndex, 1));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Pourcentage de tâches terminées (0 si aucune tâche). */
export function completionPercent(done: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.round((done / total) * 100);
}

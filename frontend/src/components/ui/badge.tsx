import { PRIORITY_LABELS, STATUS_LABELS } from "@/lib/format";
import type { TaskPriority, TaskStatus } from "@/lib/types";

export function StatusBadge({ status }: { status: TaskStatus }) {
  return <span className={`badge badge-status badge-status-${status.toLowerCase()}`}>{STATUS_LABELS[status]}</span>;
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  return (
    <span className={`badge badge-priority badge-priority-${priority.toLowerCase()}`}>
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

export function RoleBadge({ role }: { role: "owner" | "ADMIN" | "CONTRIBUTOR" }) {
  if (role === "owner") {
    return <span className="badge badge-owner">Propriétaire</span>;
  }
  return (
    <span className={`badge badge-role badge-role-${role.toLowerCase()}`}>
      {role === "ADMIN" ? "Administrateur" : "Contributeur"}
    </span>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { CommentThread } from "@/components/tasks/comment-thread";
import { Avatar } from "@/components/ui/avatar";
import { PriorityBadge, StatusBadge } from "@/components/ui/badge";
import { IconCalendar, IconChevronDown, IconEdit, IconTrash } from "@/components/ui/icons";
import { PRIORITY_LABELS, displayName, formatDay } from "@/lib/format";
import type { Comment, Task, User } from "@/lib/types";

type TaskCardProps = {
  task: Task;
  projectId: string;
  currentUser: User;
  /** Propriétaire ou administrateur du projet (modération des commentaires). */
  canModerate: boolean;
  commentsOpen: boolean;
  onToggleComments: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onCommentCreated: (comment: Comment) => void;
  onCommentUpdated: (comment: Comment) => void;
  onCommentDeleted: (commentId: string) => void;
  highlighted?: boolean;
};

/** Carte d'une tâche dans la vue projet, avec accordéon de commentaires et menu d'actions. */
export function TaskCard({
  task,
  projectId,
  currentUser,
  canModerate,
  commentsOpen,
  onToggleComments,
  onEdit,
  onDelete,
  onCommentCreated,
  onCommentUpdated,
  onCommentDeleted,
  highlighted = false,
}: TaskCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const assignees = task.assignees ?? [];
  const comments = task.comments ?? [];
  const titleId = `task-title-${task.id}`;
  const panelId = `task-comments-${task.id}`;

  return (
    <article
      id={`task-${task.id}`}
      className={`task-card${highlighted ? " task-card--highlighted" : ""}`}
      aria-labelledby={titleId}
    >
      <div className="task-card__main">
        <div className="task-card__heading">
          <h3 id={titleId} className="task-card__title">
            {task.title}
          </h3>
          <StatusBadge status={task.status} />
          <span className="sr-only">Priorité : {PRIORITY_LABELS[task.priority]}</span>
        </div>

        <div className="task-card__menu" ref={menuRef}>
          <button
            ref={menuButtonRef}
            type="button"
            className="icon-btn"
            aria-label={`Actions pour la tâche ${task.title}`}
            aria-haspopup="true"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((value) => !value)}
          >
            <span aria-hidden="true">···</span>
          </button>
          {menuOpen && (
            <div className="task-card__menu-panel">
              <button
                type="button"
                className="menu-item"
                onClick={() => {
                  setMenuOpen(false);
                  onEdit();
                }}
              >
                <IconEdit width={16} height={16} />
                Modifier
              </button>
              <button
                type="button"
                className="menu-item menu-item-danger"
                onClick={() => {
                  setMenuOpen(false);
                  onDelete();
                }}
              >
                <IconTrash width={16} height={16} />
                Supprimer
              </button>
            </div>
          )}
        </div>

        <div className="task-card__details">
          {task.description && <p className="task-card__description">{task.description}</p>}

          <p className="task-card__meta">
            <span className="task-card__meta-item">
              <IconCalendar width={16} height={16} />
              <span>
                Échéance : {task.dueDate ? formatDay(task.dueDate) : "non définie"}
              </span>
            </span>
            <span className="task-card__meta-item">
              Priorité : <PriorityBadge priority={task.priority} />
            </span>
          </p>

          <div className="task-card__assignees">
            <span className="task-card__assignees-label">Assigné à :</span>
            {assignees.length === 0 ? (
              <span className="muted">Personne</span>
            ) : (
              <ul className="assignee-list">
                {assignees.map((assignee) => (
                  <li key={assignee.id} className="assignee-chip">
                    <Avatar user={assignee.user} size="sm" />
                    <span>{displayName(assignee.user)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="task-card__comments-toggle">
          <button
            type="button"
            className="comments-toggle"
            aria-expanded={commentsOpen}
            aria-controls={panelId}
            onClick={onToggleComments}
          >
            <span>
              Commentaires ({comments.length})
            </span>
            <IconChevronDown
              className={`comments-toggle__chevron${commentsOpen ? " is-open" : ""}`}
              width={18}
              height={18}
            />
          </button>
        </div>

        {commentsOpen && (
          <div id={panelId} className="task-card__comments">
            <CommentThread
              projectId={projectId}
              taskId={task.id}
              comments={comments}
              currentUserId={currentUser.id}
              canModerate={canModerate}
              onCreated={onCommentCreated}
              onUpdated={onCommentUpdated}
              onDeleted={onCommentDeleted}
            />
          </div>
        )}
      </div>
    </article>
  );
}

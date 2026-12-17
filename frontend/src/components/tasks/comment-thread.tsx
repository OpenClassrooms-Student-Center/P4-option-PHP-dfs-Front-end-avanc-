"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { ConfirmDialog } from "@/components/ui/modal";
import { createComment, deleteComment, updateComment } from "@/lib/endpoints/comments";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { displayName, formatDateTime } from "@/lib/format";
import type { Comment } from "@/lib/types";

type CommentThreadProps = {
  projectId: string;
  taskId: string;
  comments: Comment[];
  currentUserId: string;
  /** Propriétaire ou administrateur du projet : peut supprimer les commentaires des autres. */
  canModerate: boolean;
  onCreated: (comment: Comment) => void;
  onUpdated: (comment: Comment) => void;
  onDeleted: (commentId: string) => void;
};

/** Fil de commentaires d'une tâche : lecture, ajout, modification (auteur) et suppression (auteur ou admin). */
export function CommentThread({
  projectId,
  taskId,
  comments,
  currentUserId,
  canModerate,
  onCreated,
  onUpdated,
  onDeleted,
}: CommentThreadProps) {
  const [newContent, setNewContent] = useState("");
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Comment | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPostError(null);
    if (newContent.trim() === "") {
      setPostError("Le commentaire ne peut pas être vide.");
      return;
    }
    setPosting(true);
    try {
      const comment = await createComment(projectId, taskId, newContent.trim());
      onCreated(comment);
      setNewContent("");
    } catch (caught) {
      setPostError(fieldErrors(caught).content ?? errorMessage(caught));
    } finally {
      setPosting(false);
    }
  };

  const startEdit = (comment: Comment) => {
    setEditingId(comment.id);
    setEditContent(comment.content);
    setEditError(null);
  };

  const handleUpdate = async (event: React.FormEvent<HTMLFormElement>, commentId: string) => {
    event.preventDefault();
    setEditError(null);
    if (editContent.trim() === "") {
      setEditError("Le commentaire ne peut pas être vide.");
      return;
    }
    setSavingEdit(true);
    try {
      const updated = await updateComment(projectId, taskId, commentId, editContent.trim());
      onUpdated(updated);
      setEditingId(null);
    } catch (caught) {
      setEditError(fieldErrors(caught).content ?? errorMessage(caught));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteComment(projectId, taskId, deleteTarget.id);
      onDeleted(deleteTarget.id);
      setDeleteTarget(null);
    } catch (caught) {
      setDeleteError(errorMessage(caught));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="comment-thread">
      {comments.length === 0 ? (
        <p className="muted">Aucun commentaire pour le moment.</p>
      ) : (
        <ul className="comment-list">
          {comments.map((comment) => {
            const isAuthor = comment.authorId === currentUserId;
            const canEdit = isAuthor;
            const canDelete = isAuthor || canModerate;
            const editing = editingId === comment.id;
            return (
              <li key={comment.id} className="comment">
                <Avatar user={comment.author} size="sm" />
                <div className="comment__body">
                  <div className="comment__head">
                    <span className="comment__author">{displayName(comment.author)}</span>
                    <span className="comment__meta">
                      {formatDateTime(comment.createdAt)}
                      {comment.updatedAt !== comment.createdAt && " · modifié"}
                    </span>
                  </div>

                  {editing ? (
                    <form className="comment__edit" onSubmit={(event) => handleUpdate(event, comment.id)} noValidate>
                      {editError && <Alert tone="error">{editError}</Alert>}
                      <label className="sr-only" htmlFor={`edit-${comment.id}`}>
                        Modifier le commentaire
                      </label>
                      <textarea
                        id={`edit-${comment.id}`}
                        className="input textarea"
                        rows={3}
                        maxLength={2000}
                        value={editContent}
                        onChange={(event) => setEditContent(event.target.value)}
                      />
                      <div className="comment__actions">
                        <Button type="submit" size="sm" loading={savingEdit}>
                          Enregistrer
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setEditingId(null)} disabled={savingEdit}>
                          Annuler
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <p className="comment__content">{comment.content}</p>
                      {(canEdit || canDelete) && (
                        <div className="comment__actions">
                          {canEdit && (
                            <Button variant="link" size="sm" onClick={() => startEdit(comment)}>
                              Modifier
                            </Button>
                          )}
                          {canDelete && (
                            <Button variant="link" size="sm" onClick={() => setDeleteTarget(comment)}>
                              Supprimer
                            </Button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {deleteError && <Alert tone="error">{deleteError}</Alert>}

      <form className="comment-form" onSubmit={handleCreate} noValidate>
        <label className="sr-only" htmlFor={`new-comment-${taskId}`}>
          Ajouter un commentaire
        </label>
        {postError && <Alert tone="error">{postError}</Alert>}
        <textarea
          id={`new-comment-${taskId}`}
          className="input textarea"
          rows={3}
          maxLength={2000}
          placeholder="Ajouter un commentaire…"
          value={newContent}
          onChange={(event) => setNewContent(event.target.value)}
        />
        <div className="comment-form__actions">
          <Button type="submit" size="sm" loading={posting}>
            Envoyer
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Supprimer le commentaire ?"
        message="Cette action est définitive."
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

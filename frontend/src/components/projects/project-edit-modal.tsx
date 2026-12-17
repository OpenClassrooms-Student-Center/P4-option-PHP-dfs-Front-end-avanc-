"use client";

import { useState } from "react";
import { UserPicker } from "@/components/projects/user-picker";
import { Avatar } from "@/components/ui/avatar";
import { RoleBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { IconTrash } from "@/components/ui/icons";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import {
  addContributor,
  deleteProject,
  getProject,
  removeContributor,
  updateProject,
} from "@/lib/endpoints/projects";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { displayName } from "@/lib/format";
import type { Project } from "@/lib/types";

type ProjectEditModalProps = {
  project: Project;
  userId: string;
  onClose: () => void;
  onUpdated: (project: Project) => void;
  onDeleted: () => void;
};

/**
 * Modale d'édition du projet : nom, description, gestion immédiate des
 * contributeurs (ajout / retrait via l'API) et suppression réservée au propriétaire.
 */
export function ProjectEditModal({
  project,
  userId,
  onClose,
  onUpdated,
  onDeleted,
}: ProjectEditModalProps) {
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [managing, setManaging] = useState(false);
  const [contributorError, setContributorError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isOwner = project.ownerId === userId;

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (name.trim().length < 2) {
      setErrors({ name: "Le nom du projet doit contenir au moins 2 caractères" });
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const updated = await updateProject(project.id, {
        name: name.trim(),
        description: description.trim() === "" ? null : description.trim(),
      });
      onUpdated({ ...project, ...updated });
      setSuccess("Projet mis à jour.");
    } catch (caught) {
      setErrors(fieldErrors(caught));
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  const refreshProject = async () => {
    const fresh = await getProject(project.id);
    onUpdated(fresh);
  };

  const handleAddContributor = async (email: string) => {
    setContributorError(null);
    setManaging(true);
    try {
      await addContributor(project.id, email);
      await refreshProject();
    } catch (caught) {
      setContributorError(errorMessage(caught));
    } finally {
      setManaging(false);
    }
  };

  const handleRemoveContributor = async (memberUserId: string) => {
    setContributorError(null);
    setManaging(true);
    try {
      await removeContributor(project.id, memberUserId);
      await refreshProject();
    } catch (caught) {
      setContributorError(errorMessage(caught));
    } finally {
      setManaging(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteProject(project.id);
      onDeleted();
    } catch (caught) {
      setContributorError(errorMessage(caught));
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Modal open title="Modifier un projet" onClose={onClose}>
        <form className="form" onSubmit={handleSave} noValidate>
          {error && <Alert tone="error">{error}</Alert>}
          {success && <Alert tone="success">{success}</Alert>}

          <Field label="Titre" required error={errors.name}>
            {(props) => (
              <input
                {...props}
                className="input"
                value={name}
                maxLength={100}
                onChange={(event) => setName(event.target.value)}
                required
              />
            )}
          </Field>

          <Field label="Description" error={errors.description}>
            {(props) => (
              <textarea
                {...props}
                className="input textarea"
                rows={3}
                value={description}
                maxLength={500}
                onChange={(event) => setDescription(event.target.value)}
              />
            )}
          </Field>

          <Button type="submit" loading={submitting}>
            Enregistrer
          </Button>
        </form>

        <section className="modal-section" aria-labelledby="contributors-title">
          <h3 id="contributors-title" className="modal-section__title">
            Contributeurs ({project.members?.length ?? 0})
          </h3>
          {contributorError && <Alert tone="error">{contributorError}</Alert>}
          <ul className="member-list">
            <li className="member-list__item">
              <Avatar user={project.owner} />
              <span className="member-list__identity">
                <span className="member-list__name">{displayName(project.owner)}</span>
                <span className="member-list__email">{project.owner.email}</span>
              </span>
              <RoleBadge role="owner" />
            </li>
            {(project.members ?? []).map((member) => (
              <li key={member.id} className="member-list__item">
                <Avatar user={member.user} />
                <span className="member-list__identity">
                  <span className="member-list__name">{displayName(member.user)}</span>
                  <span className="member-list__email">{member.user.email}</span>
                </span>
                <RoleBadge role={member.role} />
                <button
                  type="button"
                  className="icon-btn icon-btn-danger"
                  aria-label={`Retirer ${displayName(member.user)} du projet`}
                  disabled={managing}
                  onClick={() => handleRemoveContributor(member.userId)}
                >
                  <IconTrash width={16} height={16} />
                </button>
              </li>
            ))}
          </ul>
          <UserPicker
            label="Ajouter un contributeur"
            selectedEmails={[
              project.owner.email,
              ...(project.members ?? []).map((member) => member.user.email),
            ]}
            onAdd={handleAddContributor}
            disabled={managing}
          />
        </section>

        {isOwner && (
          <section className="modal-section modal-section-danger" aria-labelledby="danger-title">
            <h3 id="danger-title" className="modal-section__title">
              Zone sensible
            </h3>
            <p className="muted">
              La suppression du projet entraîne celle de ses tâches, assignations et commentaires.
            </p>
            <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)}>
              <IconTrash width={16} height={16} />
              Supprimer le projet
            </Button>
          </section>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        title="Supprimer le projet ?"
        message={`Le projet « ${project.name} » et toutes ses tâches seront définitivement supprimés.`}
        confirmLabel="Supprimer définitivement"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );
}

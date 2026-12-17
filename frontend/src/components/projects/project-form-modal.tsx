"use client";

import { useState } from "react";
import { UserPicker } from "@/components/projects/user-picker";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { IconClose } from "@/components/ui/icons";
import { Modal } from "@/components/ui/modal";
import { createProject } from "@/lib/endpoints/projects";
import { errorMessage, fieldErrors } from "@/lib/errors";
import type { Project } from "@/lib/types";

type ProjectFormModalProps = {
  onClose: () => void;
  onCreated: (project: Project) => void;
};

/** Modale de création d'un projet (nom, description, contributeurs). */
export function ProjectFormModal({ onClose, onCreated }: ProjectFormModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [emails, setEmails] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setErrors({ name: "Le nom du projet doit contenir au moins 2 caractères" });
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const project = await createProject({
        name: name.trim(),
        description: description.trim() === "" ? null : description.trim(),
        contributors: emails,
      });
      onCreated(project);
    } catch (caught) {
      setErrors(fieldErrors(caught));
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open title="Créer un projet" onClose={onClose}>
      <form className="form" onSubmit={handleSubmit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}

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

        <div className="form__group">
          <span className="field__label">Contributeurs</span>
          {emails.length > 0 && (
            <ul className="chip-list" aria-label="Contributeurs sélectionnés">
              {emails.map((email) => (
                <li key={email} className="chip chip-removable">
                  <span>{email}</span>
                  <button
                    type="button"
                    className="chip__remove"
                    aria-label={`Retirer ${email}`}
                    onClick={() => setEmails((current) => current.filter((item) => item !== email))}
                  >
                    <IconClose width={14} height={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <UserPicker
            label="Ajouter un contributeur"
            selectedEmails={emails}
            onAdd={(email) => setEmails((current) => (current.includes(email) ? current : [...current, email]))}
            disabled={submitting}
          />
        </div>

        <div className="form-actions">
          <Button type="submit" loading={submitting}>
            Ajouter un projet
          </Button>
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            Annuler
          </Button>
        </div>
      </form>
    </Modal>
  );
}

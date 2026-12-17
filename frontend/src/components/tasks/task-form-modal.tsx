"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { MultiSelect, type MultiSelectOption } from "@/components/ui/multi-select";
import { Modal } from "@/components/ui/modal";
import { createTask, updateTask } from "@/lib/endpoints/tasks";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { PRIORITY_LABELS, PRIORITY_ORDER, STATUS_LABELS, STATUS_ORDER, toDateInputValue } from "@/lib/format";
import type { Task, TaskPriority, TaskStatus } from "@/lib/types";

type TaskFormModalProps = {
  projectId: string;
  members: MultiSelectOption[];
  /** Présente en mode modification ; absente en création. */
  task?: Task;
  onClose: () => void;
  onSaved: (task: Task) => void;
};

/** Modale de création / modification d'une tâche (statut, priorité, échéance, assignés). */
export function TaskFormModal({ projectId, members, task, onClose, onSaved }: TaskFormModalProps) {
  const editing = task !== undefined;

  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [dueDate, setDueDate] = useState(toDateInputValue(task?.dueDate ?? null));
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? "TODO");
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? "MEDIUM");
  const [assigneeIds, setAssigneeIds] = useState<string[]>(
    (task?.assignees ?? []).map((assignee) => assignee.userId),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (title.trim().length < 2) {
      setErrors({ title: "Le titre de la tâche doit contenir au moins 2 caractères" });
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() === "" ? null : description.trim(),
        status,
        priority,
        dueDate: dueDate === "" ? null : dueDate,
        assigneeIds,
      };
      const saved = editing
        ? await updateTask(projectId, task.id, payload)
        : await createTask(projectId, payload);
      onSaved(saved);
    } catch (caught) {
      setErrors(fieldErrors(caught));
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open title={editing ? "Modifier une tâche" : "Créer une tâche"} onClose={onClose}>
      <form className="form" onSubmit={handleSubmit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}

        <Field label="Titre" required error={errors.title}>
          {(props) => (
            <input
              {...props}
              className="input"
              value={title}
              maxLength={200}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
          )}
        </Field>

        <Field label="Description" error={errors.description}>
          {(props) => (
            <textarea
              {...props}
              className="input textarea"
              rows={4}
              value={description}
              maxLength={1000}
              onChange={(event) => setDescription(event.target.value)}
            />
          )}
        </Field>

        <div className="form-row">
          <Field label="Échéance" error={errors.dueDate}>
            {(props) => (
              <input
                {...props}
                type="date"
                className="input"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
              />
            )}
          </Field>
        </div>

        <MultiSelect
          label="Assigné à"
          options={members}
          selected={assigneeIds}
          onChange={setAssigneeIds}
          placeholder="Choisir un ou plusieurs collaborateurs"
          error={errors.assigneeIds}
          emptyMessage="Aucun membre disponible dans ce projet"
        />

        <fieldset className="chip-radio-group">
          <legend className="field__label">Statut</legend>
          <div className="chip-radio-row">
            {STATUS_ORDER.map((value) => (
              <label key={value} className={`chip-radio chip-radio-${value.toLowerCase()}`}>
                <input
                  type="radio"
                  name="status"
                  value={value}
                  checked={status === value}
                  onChange={() => setStatus(value)}
                  className="sr-only"
                />
                <span>{STATUS_LABELS[value]}</span>
              </label>
            ))}
          </div>
          {errors.status && <p className="field__error">{errors.status}</p>}
        </fieldset>

        <fieldset className="chip-radio-group">
          <legend className="field__label">Priorité</legend>
          <div className="chip-radio-row">
            {PRIORITY_ORDER.map((value) => (
              <label key={value} className={`chip-radio chip-radio-${value.toLowerCase()}`}>
                <input
                  type="radio"
                  name="priority"
                  value={value}
                  checked={priority === value}
                  onChange={() => setPriority(value)}
                  className="sr-only"
                />
                <span>{PRIORITY_LABELS[value]}</span>
              </label>
            ))}
          </div>
          {errors.priority && <p className="field__error">{errors.priority}</p>}
        </fieldset>

        <div className="form-actions">
          <Button type="submit" loading={submitting}>
            {editing ? "Enregistrer" : "Ajouter une tâche"}
          </Button>
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            Annuler
          </Button>
        </div>
      </form>
    </Modal>
  );
}

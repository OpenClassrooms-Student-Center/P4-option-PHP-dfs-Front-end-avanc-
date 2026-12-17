"use client";

import { useEffect, useId, useRef } from "react";
import { IconClose } from "@/components/ui/icons";

type ModalProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
};

/**
 * Modale basée sur l'élément natif <dialog> : focus piégé, fermeture par Échap,
 * retour du focus à l'élément déclencheur et voile cliquable.
 */
export function Modal({ open, title, onClose, children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose();
        }
      }}
    >
      <div className="modal__panel">
        <header className="modal__header">
          <h2 id={titleId} className="modal__title">
            {title}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer la fenêtre">
            <IconClose />
          </button>
        </header>
        <div className="modal__body">{children}</div>
      </div>
    </dialog>
  );
}

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

/** Confirmation d'une action destructrice, dans la modale accessible. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Supprimer",
  loading = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <p className="confirm-message">{message}</p>
      <div className="form-actions">
        <button type="button" className="btn btn-danger btn-md" onClick={onConfirm} disabled={loading}>
          {loading && <span className="btn__spinner" aria-hidden="true" />}
          {confirmLabel}
        </button>
        <button type="button" className="btn btn-ghost btn-md" onClick={onClose} disabled={loading}>
          Annuler
        </button>
      </div>
    </Modal>
  );
}

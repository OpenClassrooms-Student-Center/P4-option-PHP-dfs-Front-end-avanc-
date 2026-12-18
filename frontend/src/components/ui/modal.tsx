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
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();

  // Rend le focus à l'élément déclencheur. Appelé par l'événement DOM `close`
  // pour couvrir aussi la fermeture native (Échap), qui ne repasse pas par l'effet.
  const restoreFocus = () => {
    const target = returnFocusRef.current;
    returnFocusRef.current = null;
    if (target && target.isConnected) {
      // Différé d'un tour : pendant l'événement `close`, l'arrière-plan peut
      // encore être inerte, ce qui empêcherait la prise de focus.
      window.setTimeout(() => target.focus(), 0);
    }
  };

  // Le parent démonte souvent la modale à la fermeture (close -> démontage) :
  // l'événement DOM `close` ne peut alors pas servir de point de restauration.
  // Le nettoyage du démontage couvre Échap, le voile, les boutons et le démontage.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    dialog.addEventListener("close", restoreFocus);
    return () => {
      dialog.removeEventListener("close", restoreFocus);
      restoreFocus();
    };
    // restoreFocus ne lit que des refs : abonnement unique au montage.
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      // Mémorise l'élément déclencheur pour lui rendre le focus à la fermeture.
      returnFocusRef.current = document.activeElement as HTMLElement | null;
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

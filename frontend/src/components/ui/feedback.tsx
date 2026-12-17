import { Button } from "@/components/ui/button";
import { IconAlert } from "@/components/ui/icons";

export function Spinner({ label = "Chargement…" }: { label?: string }) {
  return (
    <span className="spinner-wrap" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

/** Bloc de chargement centré pour une page ou un panneau. */
export function LoadingBlock({ label = "Chargement en cours…" }: { label?: string }) {
  return (
    <div className="state-block" role="status" aria-live="polite">
      <span className="spinner spinner-lg" aria-hidden="true" />
      <p className="muted">{label}</p>
    </div>
  );
}

type ErrorStateProps = {
  message: string;
  onRetry?: () => void;
};

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="state-block state-block-error" role="alert">
      <IconAlert className="state-block__icon" />
      <p>{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Réessayer
        </Button>
      )}
    </div>
  );
}

type EmptyStateProps = {
  title: string;
  description?: string;
  children?: React.ReactNode;
};

export function EmptyState({ title, description, children }: EmptyStateProps) {
  return (
    <div className="state-block state-block-empty">
      <p className="state-block__title">{title}</p>
      {description && <p className="muted">{description}</p>}
      {children}
    </div>
  );
}

type AlertProps = {
  tone?: "success" | "error" | "info";
  children: React.ReactNode;
};

/** Message de retour annoncé aux lecteurs d'écran. */
export function Alert({ tone = "info", children }: AlertProps) {
  return (
    <p className={`alert alert-${tone}`} role={tone === "error" ? "alert" : "status"} aria-live="polite">
      {children}
    </p>
  );
}

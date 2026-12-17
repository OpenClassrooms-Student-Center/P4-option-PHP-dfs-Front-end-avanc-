import { initials, displayName } from "@/lib/format";
import type { PublicUser } from "@/lib/types";

type AvatarProps = {
  user: Pick<PublicUser, "name" | "email">;
  size?: "sm" | "md" | "lg";
  /** Variante visuelle : pastille claire (équipe) ou cercle plein (en-tête). */
  tone?: "soft" | "strong";
  className?: string;
};

export function Avatar({ user, size = "sm", tone = "soft", className = "" }: AvatarProps) {
  return (
    <span
      className={`avatar avatar-${size} avatar-${tone} ${className}`.trim()}
      title={displayName(user)}
      aria-hidden="true"
    >
      {initials(user)}
    </span>
  );
}

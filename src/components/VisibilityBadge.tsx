import type { DocumentVisibility } from "@/generated/prisma/client";
import { visibilityLabel } from "@/lib/permissions";
import { cn } from "@/lib/utils";

export function VisibilityBadge({
  visibility,
  className,
}: {
  visibility: DocumentVisibility;
  className?: string;
}) {
  return (
    <span
      className={cn(
        visibility === "PUBLIC" ? "vb-badge-public" : "vb-badge-internal",
        className,
      )}
    >
      {visibilityLabel(visibility)}
    </span>
  );
}

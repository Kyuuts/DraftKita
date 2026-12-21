import { STATUS_BADGE_CLASS, STATUS_LABEL, STATUS_MARK_CLASS } from "@/lib/status";
import { cn } from "@/lib/utils";
import type { ArticleStatus } from "@/types";

// Stempel status: chip persegi dengan titik warna di depan label.
export function StatusBadge({
  status,
  className,
}: {
  status: ArticleStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 w-fit shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap",
        STATUS_BADGE_CLASS[status],
        className,
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", STATUS_MARK_CLASS[status])} />
      {STATUS_LABEL[status]}
    </span>
  );
}

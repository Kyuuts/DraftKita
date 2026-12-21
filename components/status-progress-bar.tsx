import { PROGRESS_STEPS, STATUS_MARK_CLASS } from "@/lib/status";
import { cn } from "@/lib/utils";
import type { ArticleStatus } from "@/types";

// Trek progres bergaya garis ledger: tiap tahap punya garis tipis di atas
// label. Tahap aktif diberi garis berwarna status dan label tinta penuh.
export function StatusProgressBar({
  status,
  className,
}: {
  status: ArticleStatus;
  className?: string;
}) {
  return (
    <ol
      aria-label="Progres status artikel"
      className={cn("grid grid-cols-4 gap-x-2 gap-y-4 sm:gap-x-3 lg:grid-cols-7", className)}
    >
      {PROGRESS_STEPS.map((step) => {
        const active = step.key === status;
        return (
          <li key={step.key} aria-current={active ? "step" : undefined} className="flex flex-col gap-2">
            <span
              aria-hidden
              className={cn("h-0.5 w-full rounded-full", active ? STATUS_MARK_CLASS[step.key] : "bg-border")}
            />
            <span
              className={cn(
                "text-xs leading-tight",
                active ? "font-medium text-foreground" : "text-muted-foreground",
              )}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

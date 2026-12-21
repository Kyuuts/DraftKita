import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

// Pesan error yang jelas saat data halaman gagal dimuat.
export function ErrorState({
  title = "Gagal memuat data.",
  message,
  className,
}: {
  title?: string;
  message: string;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-3 rounded-xl border border-status-rejected bg-status-rejected/40 p-4",
        className,
      )}
    >
      <AlertTriangle
        className="mt-0.5 size-4 shrink-0 text-status-rejected-ink"
        strokeWidth={1.5}
      />
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      </div>
    </div>
  );
}

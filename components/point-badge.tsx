import { cn } from "@/lib/utils";

// Angka poin yang tenang. `signed` menampilkan "+10" untuk baris riwayat poin.
export function PointBadge({
  points,
  signed = false,
  className,
}: {
  points: number;
  signed?: boolean;
  className?: string;
}) {
  if (signed) {
    return (
      <span
        className={cn(
          "font-mono text-sm font-medium whitespace-nowrap text-primary tabular-nums",
          className,
        )}
      >
        {points >= 0 ? "+" : ""}
        {points}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-baseline gap-1 whitespace-nowrap text-xs text-muted-foreground",
        className,
      )}
    >
      <span className="font-mono text-sm font-medium text-foreground tabular-nums">{points}</span>
      poin
    </span>
  );
}

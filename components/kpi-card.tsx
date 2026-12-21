import { cn } from "@/lib/utils";

// Sel ringkasan angka. Label kecil di atas, angka besar tabular di bawah.
export function KpiCard({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: number;
  emphasis?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 bg-card p-4">
      <span className="text-[13px] text-muted-foreground">{label}</span>
      <span
        className={cn(
          "font-mono text-[26px] leading-none font-medium tabular-nums",
          emphasis && "text-primary",
        )}
      >
        {value}
      </span>
    </div>
  );
}

const STRIP_COLS = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-4",
  5: "sm:grid-cols-5 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1",
} as const;

// Satu permukaan berbingkai dengan garis pemisah tipis antarsel.
export function StatStrip({
  columns = 4,
  className,
  children,
}: {
  columns?: keyof typeof STRIP_COLS;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border",
        STRIP_COLS[columns],
        className,
      )}
    >
      {children}
    </div>
  );
}

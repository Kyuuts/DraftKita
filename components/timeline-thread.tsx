import {
  ArrowRight,
  BookOpen,
  Download,
  ExternalLink,
  FileText,
  History,
  MessageSquareText,
} from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ArticleStatus } from "@/types";

export interface TimelineItem {
  id: string;
  kind: "draft" | "feedback" | "status" | "source";
  title: string;
  actor: string;
  note: string | null;
  createdAt: string;
  url: string | null;
  fromStatus?: ArticleStatus | null;
  toStatus?: ArticleStatus;
}

const ICONS = {
  draft: FileText,
  feedback: MessageSquareText,
  status: History,
  source: BookOpen,
} as const;

// Aliran kronologis bergaya ledger: ikon kecil di rel kiri, garis tipis
// antarbaris, tanpa kartu di dalam kartu.
export function TimelineThread({ items }: { items: TimelineItem[] }) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-1.5 py-10 text-center">
        <History className="size-5 text-muted-foreground" strokeWidth={1.5} />
        <p className="text-sm font-medium">Belum ada aktivitas bimbingan</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Draft, feedback, referensi, dan perubahan status akan muncul di sini.
        </p>
      </div>
    );
  }

  return (
    <ol className="flex flex-col">
      {items.map((item, index) => {
        const Icon = ICONS[item.kind];
        const isLast = index === items.length - 1;

        return (
          <li key={`${item.kind}-${item.id}`} className={cn("flex gap-4", index > 0 && "pt-5")}>
            <div className="flex flex-col items-center">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground">
                <Icon className="size-4" strokeWidth={1.5} />
              </span>
              {!isLast && <span className="w-px flex-1 bg-border" aria-hidden />}
            </div>

            <div className={cn("min-w-0 flex-1", !isLast && "border-b border-border pb-5")}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {item.kind === "status" ? (
                    item.fromStatus ? (
                      <>
                        <StatusBadge status={item.fromStatus} />
                        <ArrowRight className="size-3.5 text-muted-foreground" strokeWidth={1.5} />
                        <StatusBadge status={item.toStatus!} />
                      </>
                    ) : (
                      <StatusBadge status={item.toStatus!} />
                    )
                  ) : (
                    <p className="text-sm font-medium">{item.title}</p>
                  )}
                </div>
                <span className="font-mono text-xs whitespace-nowrap text-muted-foreground">
                  {formatDateTime(item.createdAt)}
                </span>
              </div>

              <p className="mt-0.5 text-xs text-muted-foreground">{item.actor}</p>

              {item.note && (
                <p className="mt-2 text-sm leading-relaxed whitespace-pre-line">{item.note}</p>
              )}

              {item.url && (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  {item.kind === "source" ? (
                    <>
                      <ExternalLink className="size-3.5" strokeWidth={1.5} />
                      Buka referensi
                    </>
                  ) : (
                    <>
                      <Download className="size-3.5" strokeWidth={1.5} />
                      Unduh file
                    </>
                  )}
                </a>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

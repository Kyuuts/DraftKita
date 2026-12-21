"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { BookOpen, Download, ExternalLink, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";

export interface SourceItem {
  id: string;
  title: string;
  adder: string;
  addedBy: string;
  createdAt: string;
  isLink: boolean;
  url: string | null;
}

// Daftar referensi artikel. Tombol Hapus hanya muncul untuk penambahnya.
export function SourceList({
  articleId,
  items,
  currentUserId,
}: {
  articleId: string;
  items: SourceItem[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function onDelete(sourceId: string) {
    if (!window.confirm("Hapus referensi ini?")) return;

    setDeletingId(sourceId);
    try {
      const res = await fetch(`/api/articles/${articleId}/sources/${sourceId}`, {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => null)) as { error?: string } | null;

      if (!res.ok) {
        toast.error(json?.error ?? "Gagal menghapus referensi. Coba lagi.");
        return;
      }

      toast.success("Referensi dihapus.");
      router.refresh();
    } catch {
      toast.error("Tidak bisa terhubung ke server. Coba lagi.");
    } finally {
      setDeletingId(null);
    }
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-1.5 py-10 text-center">
        <BookOpen className="size-5 text-muted-foreground" strokeWidth={1.5} />
        <p className="text-sm font-medium">Belum ada referensi tersimpan</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Tambahkan link jurnal atau file PDF referensi pertama.
        </p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 md:flex-row md:items-center md:justify-between"
        >
          <div className="min-w-0">
            <p className="text-sm leading-snug font-medium">{item.title}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <span>Ditambahkan oleh {item.adder}</span>
              <span aria-hidden>·</span>
              <span className="font-mono">{formatDateTime(item.createdAt)}</span>
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {item.url ? (
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                {item.isLink ? (
                  <>
                    <ExternalLink className="size-3.5" strokeWidth={1.5} />
                    Buka tautan
                  </>
                ) : (
                  <>
                    <Download className="size-3.5" strokeWidth={1.5} />
                    Unduh file
                  </>
                )}
              </a>
            ) : (
              <span className="text-xs text-muted-foreground">Tautan tidak tersedia</span>
            )}
            {item.addedBy === currentUserId && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => onDelete(item.id)}
                disabled={deletingId !== null}
              >
                <Trash2 strokeWidth={1.5} />
                {deletingId === item.id ? "Menghapus..." : "Hapus"}
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

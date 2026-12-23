"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { acceptTitleSchema, rejectArticleSchema } from "@/lib/validators";

type Busy = "accept_title" | "reject_title" | null;

export function ApprovalActions({
  articleId,
  defaultTitle,
}: {
  articleId: string;
  defaultTitle: string;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(defaultTitle);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy>(null);

  async function send(action: "accept_title" | "reject_title") {
    let bodyNote: string | null = null;
    let bodyTitle: string | null = null;

    if (action === "accept_title") {
      const parsed = acceptTitleSchema.safeParse({ title });
      if (!parsed.success) {
        setTitleError(parsed.error.issues[0]?.message ?? "Judul tidak valid.");
        return;
      }
      bodyTitle = parsed.data.title;
      setTitleError(null);
    }

    if (action === "reject_title") {
      const parsed = rejectArticleSchema.safeParse({ note });
      if (!parsed.success) {
        setNoteError(parsed.error.issues[0]?.message ?? "Catatan tidak valid.");
        return;
      }
      bodyNote = parsed.data.note;
      setNoteError(null);
    }

    setBusy(action);
    try {
      const res = await fetch(`/api/articles/${articleId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note: bodyNote, title: bodyTitle }),
      });
      const json = (await res.json().catch(() => null)) as
        | { error?: string; status?: string }
        | null;

      if (!res.ok) {
        setBusy(null);
        toast.error(json?.error ?? "Gagal mengubah status pengajuan. Coba lagi.");
        return;
      }

      if (action === "accept_title") {
        toast.success("Pengajuan di-ACC. Penulis mendapat +10 poin.");
      } else {
        toast.success("Pengajuan ditolak. Catatan dikirim ke penulis.");
      }
      setBusy(null);
      setNote("");
      router.refresh();
    } catch {
      setBusy(null);
      toast.error("Tidak bisa terhubung ke server. Coba lagi.");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="accept_title">Judul Artikel</Label>
        <Input
          id="accept_title"
          placeholder="Judul artikel ilmiah"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-invalid={!!titleError}
          disabled={busy !== null}
        />
        <p className="text-xs text-muted-foreground">
          Judul dari penulis bisa diubah. Jika penulis meminta arahan judul, tulis judul
          yang Anda setujui di sini. Judul wajib diisi sebelum ACC.
        </p>
        {titleError && <p className="text-xs text-destructive">{titleError}</p>}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="reject_note">Catatan Penolakan</Label>
        <Textarea
          id="reject_note"
          rows={3}
          placeholder="Alasan penolakan dan saran perbaikan"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-invalid={!!noteError}
          disabled={busy !== null}
        />
        {noteError && <p className="text-xs text-destructive">{noteError}</p>}
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="destructive"
          disabled={busy !== null}
          onClick={() => send("reject_title")}
        >
          {busy === "reject_title" && <Loader2 className="animate-spin" />}
          {busy === "reject_title" ? "Mengirim..." : "Tolak Pengajuan"}
        </Button>
        <Button
          type="button"
          disabled={busy !== null}
          onClick={() => send("accept_title")}
        >
          {busy === "accept_title" && <Loader2 className="animate-spin" />}
          {busy === "accept_title" ? "Memproses..." : "ACC Pengajuan"}
        </Button>
      </div>
    </div>
  );
}

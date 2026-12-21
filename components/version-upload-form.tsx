"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { FileText, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FILE_ACCEPT, formatFileSize, isAllowedFile } from "@/lib/upload";
import { versionNotesSchema } from "@/lib/validators";

// Form unggah draft (penulis) atau feedback (dospem) di ruang bimbingan.
export function VersionUploadForm({
  articleId,
  mode,
}: {
  articleId: string;
  mode: "draft" | "feedback";
}) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isFeedback = mode === "feedback";

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0] ?? null;
    if (picked && !isAllowedFile(picked)) {
      setFile(null);
      setFileError("File harus PDF, DOC, atau DOCX maksimal 10 MB.");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    setFileError(null);
    setFile(picked);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const parsed = versionNotesSchema(mode).safeParse({ notes });
    if (!parsed.success) {
      setNoteError(parsed.error.issues[0]?.message ?? "Catatan tidak valid.");
      return;
    }
    setNoteError(null);

    if (!file) {
      setFileError("File wajib diunggah.");
      return;
    }
    if (!isAllowedFile(file)) {
      setFileError("File harus PDF, DOC, atau DOCX maksimal 10 MB.");
      return;
    }
    setFileError(null);

    const body = new FormData();
    body.set("file", file);
    body.set("notes", parsed.data.notes);

    setLoading(true);
    try {
      const res = await fetch(`/api/articles/${articleId}/versions`, {
        method: "POST",
        body,
      });
      const json = (await res.json().catch(() => null)) as
        | { error?: string; version_number?: number }
        | null;

      if (!res.ok || !json?.version_number) {
        toast.error(json?.error ?? "Gagal mengunggah file. Coba lagi.");
        return;
      }

      toast.success(
        isFeedback
          ? `Feedback V${json.version_number} terkirim. Status menjadi Perlu Revisi.`
          : `Draft V${json.version_number} diunggah. Status menjadi Bimbingan Aktif.`,
      );
      setFile(null);
      setNotes("");
      if (fileInput.current) fileInput.current.value = "";
      router.refresh();
    } catch {
      toast.error("Tidak bisa terhubung ke server. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor="version_notes">
          {isFeedback ? "Catatan Revisi" : "Catatan (opsional)"}
        </Label>
        <Textarea
          id="version_notes"
          rows={3}
          placeholder={
            isFeedback
              ? "Catatan revisi untuk penulis"
              : "Catatan perubahan draft bila perlu"
          }
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          aria-invalid={!!noteError}
          disabled={loading}
        />
        {noteError && <p className="text-xs text-destructive">{noteError}</p>}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="version_file">{isFeedback ? "File Feedback" : "File Draft"}</Label>
        <Input
          id="version_file"
          ref={fileInput}
          type="file"
          accept={FILE_ACCEPT}
          aria-invalid={!!fileError}
          disabled={loading}
          onChange={onFileChange}
        />
        <p className="text-xs text-muted-foreground">
          Format PDF, DOC, atau DOCX. Maksimal 10 MB.
        </p>
        {file && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <FileText className="size-3.5" strokeWidth={1.5} />
            <span className="truncate font-medium text-foreground">{file.name}</span>
            <span className="font-mono">{formatFileSize(file.size)}</span>
          </p>
        )}
        {fileError && <p className="text-xs text-destructive">{fileError}</p>}
      </div>

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Loader2 className="animate-spin" /> : <Upload strokeWidth={1.5} />}
        {loading ? "Mengunggah..." : isFeedback ? "Kirim Feedback" : "Unggah Draft"}
      </Button>
    </form>
  );
}

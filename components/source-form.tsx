"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { FileText, Link as LinkIcon, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FILE_ACCEPT, formatFileSize, isAllowedFile } from "@/lib/upload";
import { sourceTitleSchema, sourceUrlSchema } from "@/lib/validators";

// Form tambah referensi: judul + link URL atau file PDF.
export function SourceForm({ articleId }: { articleId: string }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"link" | "file">("link");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function switchMode(next: "link" | "file") {
    setMode(next);
    setUrlError(null);
    setFileError(null);
  }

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

    const titleCheck = sourceTitleSchema.safeParse(title);
    if (!titleCheck.success) {
      setTitleError(titleCheck.error.issues[0]?.message ?? "Judul tidak valid.");
      return;
    }
    setTitleError(null);

    const body = new FormData();
    body.set("title", titleCheck.data);

    if (mode === "link") {
      if (!url.trim()) {
        setUrlError("Link wajib diisi.");
        return;
      }
      const urlCheck = sourceUrlSchema.safeParse(url);
      if (!urlCheck.success) {
        setUrlError(urlCheck.error.issues[0]?.message ?? "Link tidak valid.");
        return;
      }
      setUrlError(null);
      body.set("url", urlCheck.data);
    } else {
      if (!file) {
        setFileError("File referensi wajib dipilih.");
        return;
      }
      if (!isAllowedFile(file)) {
        setFileError("File harus PDF, DOC, atau DOCX maksimal 10 MB.");
        return;
      }
      setFileError(null);
      body.set("file", file);
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/articles/${articleId}/sources`, {
        method: "POST",
        body,
      });
      const json = (await res.json().catch(() => null)) as
        | { error?: string; id?: string }
        | null;

      if (!res.ok || !json?.id) {
        toast.error(json?.error ?? "Gagal menambah referensi. Coba lagi.");
        return;
      }

      toast.success("Referensi ditambahkan.");
      setTitle("");
      setUrl("");
      setFile(null);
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
        <Label htmlFor="source_title">Judul Referensi</Label>
        <Input
          id="source_title"
          placeholder="Judul jurnal atau artikel"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-invalid={!!titleError}
          disabled={loading}
        />
        {titleError && <p className="text-xs text-destructive">{titleError}</p>}
      </div>

      <div className="flex flex-col gap-2">
        <Label>Jenis Referensi</Label>
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={mode === "link" ? "default" : "outline"}
            className="w-full"
            aria-pressed={mode === "link"}
            onClick={() => switchMode("link")}
            disabled={loading}
          >
            <LinkIcon strokeWidth={1.5} />
            Link URL
          </Button>
          <Button
            type="button"
            variant={mode === "file" ? "default" : "outline"}
            className="w-full"
            aria-pressed={mode === "file"}
            onClick={() => switchMode("file")}
            disabled={loading}
          >
            <FileText strokeWidth={1.5} />
            File PDF
          </Button>
        </div>
      </div>

      {mode === "link" ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="source_url">Link URL</Label>
          <Input
            id="source_url"
            type="url"
            placeholder="https://doi.org/..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            aria-invalid={!!urlError}
            disabled={loading}
          />
          {urlError && <p className="text-xs text-destructive">{urlError}</p>}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <Label htmlFor="source_file">File PDF</Label>
          <Input
            id="source_file"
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
      )}

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Loader2 className="animate-spin" /> : <Plus strokeWidth={1.5} />}
        {loading ? "Menyimpan..." : "Tambah Referensi"}
      </Button>
    </form>
  );
}

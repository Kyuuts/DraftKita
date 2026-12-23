"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { FileText, Loader2 } from "lucide-react";
import { newArticleSchema, type NewArticleInput } from "@/lib/validators";
import { FILE_ACCEPT, formatFileSize, isAllowedFile } from "@/lib/upload";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, selectClassName } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface DospemOption {
  id: string;
  name: string;
  email: string;
}

export function PengajuanForm({
  dospemList,
  defaultSupervisor,
}: {
  dospemList: DospemOption[];
  defaultSupervisor: string;
}) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [requestSupervisorTitle, setRequestSupervisorTitle] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<NewArticleInput>({
    resolver: zodResolver(newArticleSchema),
    defaultValues: {
      supervisor_id: defaultSupervisor,
      request_supervisor_title: false,
      title: "",
      theory_summary: "",
    },
  });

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

  async function onSubmit(values: NewArticleInput) {
    if (!file) {
      setFileError("File proposal wajib diunggah.");
      return;
    }

    setLoading(true);
    const body = new FormData();
    body.set("supervisor_id", values.supervisor_id);
    body.set("request_supervisor_title", String(values.request_supervisor_title));
    body.set("title", values.request_supervisor_title ? "" : values.title);
    body.set("theory_summary", values.theory_summary);
    body.set("file", file);

    try {
      const res = await fetch("/api/articles", { method: "POST", body });
      const json = (await res.json().catch(() => null)) as
        | { id?: string; error?: string }
        | null;

      if (!res.ok || !json?.id) {
        toast.error(json?.error ?? "Gagal mengirim pengajuan. Coba lagi.");
        return;
      }

      toast.success("Pengajuan terkirim. Menunggu persetujuan dospem.");
      router.replace("/penulis/dashboard");
      router.refresh();
    } catch {
      toast.error("Tidak bisa terhubung ke server. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Formulir Pengajuan</CardTitle>
        <CardDescription>
          Status artikel menjadi Menunggu Persetujuan setelah dikirim.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor="supervisor_id">Dosen Pembimbing</Label>
            <select
              id="supervisor_id"
              className={selectClassName}
              aria-invalid={!!errors.supervisor_id}
              {...register("supervisor_id")}
            >
              <option value="">Pilih dospem</option>
              {dospemList.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} — {d.email}
                </option>
              ))}
            </select>
            {errors.supervisor_id && (
              <p className="text-xs text-destructive">{errors.supervisor_id.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="theory_summary">Ringkasan Teori / Latar Belakang</Label>
            <Textarea
              id="theory_summary"
              rows={6}
              placeholder="Gambaran besar penelitian: teori utama, masalah, dan tujuan artikel"
              aria-invalid={!!errors.theory_summary}
              {...register("theory_summary")}
            />
            {errors.theory_summary && (
              <p className="text-xs text-destructive">{errors.theory_summary.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="title">Judul Artikel</Label>
              <Input
                id="title"
                placeholder="Judul artikel ilmiah"
                aria-invalid={!!errors.title}
                disabled={requestSupervisorTitle || loading}
                {...register("title")}
              />
              {errors.title && (
                <p className="text-xs text-destructive">{errors.title.message}</p>
              )}
            </div>
            <label className="flex items-start gap-2.5 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 accent-primary"
                checked={requestSupervisorTitle}
                disabled={loading}
                onChange={(e) => {
                  setRequestSupervisorTitle(e.target.checked);
                  setValue("request_supervisor_title", e.target.checked, {
                    shouldValidate: true,
                  });
                }}
              />
              <span>
                Judul belum ditentukan — minta arahan dospem
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  Kosongkan judul. Dospem akan mengisi judul saat ACC.
                </span>
              </span>
            </label>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="file">File Proposal Awal</Label>
            <Input
              id="file"
              ref={fileInput}
              type="file"
              accept={FILE_ACCEPT}
              aria-invalid={!!fileError}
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

          <Button type="submit" size="lg" className="mt-1 w-full" disabled={loading}>
            {loading && <Loader2 className="animate-spin" />}
            {loading ? "Mengunggah..." : "Kirim Pengajuan"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

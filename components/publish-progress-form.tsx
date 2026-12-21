"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, selectClassName } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SUBSTATUS_OPTIONS } from "@/lib/status";
import { publishFinalSchema, publishProgressSchema } from "@/lib/validators";
import type { PublishSubstatus } from "@/types";

// Form progres jurnal di sisi penulis. Sub-status PUBLISHED = artikel terbit.
export function PublishProgressForm({
  articleId,
  defaultJournal,
  defaultSubstatus,
  defaultLink,
}: {
  articleId: string;
  defaultJournal: string | null;
  defaultSubstatus: PublishSubstatus | null;
  defaultLink: string | null;
}) {
  const router = useRouter();
  const [journalTarget, setJournalTarget] = useState(defaultJournal ?? "");
  const [substatus, setSubstatus] = useState<PublishSubstatus>(
    defaultSubstatus && defaultSubstatus !== "PUBLISHED" ? defaultSubstatus : "SUBMITTED",
  );
  const [doiLink, setDoiLink] = useState(defaultLink ?? "");
  const [journalError, setJournalError] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isPublishing = substatus === "PUBLISHED";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const parsed = isPublishing
      ? publishFinalSchema.safeParse({
          journal_target: journalTarget,
          doi_link: doiLink,
        })
      : publishProgressSchema.safeParse({
          journal_target: journalTarget,
          substatus,
          doi_link: doiLink,
        });

    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      setJournalError(fieldErrors.journal_target?.[0] ?? null);
      setLinkError(fieldErrors.doi_link?.[0] ?? null);
      return;
    }
    setJournalError(null);
    setLinkError(null);

    setLoading(true);
    try {
      const res = await fetch(`/api/articles/${articleId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: isPublishing ? "mark_published" : "update_progress",
          journal_target: journalTarget,
          substatus,
          doi_link: doiLink || null,
        }),
      });
      const json = (await res.json().catch(() => null)) as { error?: string } | null;

      if (!res.ok) {
        toast.error(json?.error ?? "Gagal menyimpan progres. Coba lagi.");
        return;
      }

      toast.success(
        isPublishing
          ? "Artikel berhasil terbit. Penulis dan dospem masing-masing mendapat +100 poin."
          : "Progres jurnal diperbarui.",
      );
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
        <Label htmlFor="journal_target">Nama Jurnal Target</Label>
        <Input
          id="journal_target"
          placeholder="Nama jurnal tujuan"
          value={journalTarget}
          onChange={(e) => setJournalTarget(e.target.value)}
          aria-invalid={!!journalError}
          disabled={loading}
        />
        {journalError && <p className="text-xs text-destructive">{journalError}</p>}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="publish_substatus">Sub-status</Label>
        <select
          id="publish_substatus"
          className={selectClassName}
          value={substatus}
          onChange={(e) => setSubstatus(e.target.value as PublishSubstatus)}
          disabled={loading}
        >
          {SUBSTATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="doi_link">
          Link / DOI / LoA {isPublishing ? "" : "(opsional)"}
        </Label>
        <Input
          id="doi_link"
          type="url"
          placeholder="https://doi.org/..."
          value={doiLink}
          onChange={(e) => setDoiLink(e.target.value)}
          aria-invalid={!!linkError}
          disabled={loading}
        />
        <p className="text-xs text-muted-foreground">
          {isPublishing
            ? "Link http/https wajib diisi sebagai bukti terbit."
            : "Isi bila sudah ada. Link valid wajib saat memilih Terbit."}
        </p>
        {linkError && <p className="text-xs text-destructive">{linkError}</p>}
      </div>

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Loader2 className="animate-spin" /> : <Save strokeWidth={1.5} />}
        {loading
          ? "Menyimpan..."
          : isPublishing
            ? "Simpan & Terbitkan"
            : "Simpan Progres"}
      </Button>
    </form>
  );
}

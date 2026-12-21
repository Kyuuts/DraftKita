"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { selectClassName } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resubmitArticleSchema } from "@/lib/validators";

interface DospemOption {
  id: string;
  name: string;
  email: string;
}

export function ResubmitForm({
  articleId,
  dospemList,
  defaultSupervisor,
}: {
  articleId: string;
  dospemList: DospemOption[];
  defaultSupervisor: string;
}) {
  const router = useRouter();
  const [supervisorId, setSupervisorId] = useState(defaultSupervisor);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const parsed = resubmitArticleSchema.safeParse({ supervisor_id: supervisorId });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Dospem tidak valid.");
      return;
    }
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(`/api/articles/${articleId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resubmit", supervisor_id: parsed.data.supervisor_id }),
      });
      const json = (await res.json().catch(() => null)) as
        | { error?: string }
        | null;

      if (!res.ok) {
        toast.error(json?.error ?? "Gagal mengajukan ulang. Coba lagi.");
        return;
      }

      toast.success("Pengajuan dikirim ulang. Menunggu persetujuan dospem.");
      router.replace("/penulis/dashboard");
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
        <Label htmlFor="resubmit_supervisor">Dosen Pembimbing</Label>
        <select
          id="resubmit_supervisor"
          className={selectClassName}
          aria-invalid={!!error}
          value={supervisorId}
          onChange={(e) => setSupervisorId(e.target.value)}
          disabled={loading}
        >
          <option value="">Pilih dospem</option>
          {dospemList.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} — {d.email}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">
          Ajukan ulang ke dospem yang sama atau pilih dospem lain.
        </p>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>

      <Button type="submit" size="lg" className="w-full sm:w-auto sm:self-end" disabled={loading}>
        {loading && <Loader2 className="animate-spin" />}
        {loading ? "Mengirim..." : "Ajukan Ulang"}
      </Button>
    </form>
  );
}

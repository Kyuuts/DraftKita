import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PengajuanForm } from "./pengajuan-form";
import { ErrorState } from "@/components/error-state";

export const metadata: Metadata = { title: "Ajukan Artikel · DraftKita" };

interface DospemOption {
  id: string;
  name: string;
  email: string;
}

export default async function PengajuanBaruPage({
  searchParams,
}: {
  searchParams: Promise<{ dospem?: string }>;
}) {
  await requireRole("penulis");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("users")
    .select("id, name, email")
    .eq("role", "dospem")
    .order("name", { ascending: true });

  const dospemList = (data ?? []) as DospemOption[];
  const { dospem } = await searchParams;
  const defaultSupervisor = dospem && dospemList.some((d) => d.id === dospem) ? dospem : "";

  return (
    <main>
      <Link
        href="/penulis/dosen"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" strokeWidth={1.5} />
        Kembali ke daftar dospem
      </Link>
      <h1 className="mt-3 text-[26px] leading-tight font-medium tracking-tight">
        Ajukan Artikel
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Isi ringkasan teori dan unggah proposal awal. Judul boleh dikosongkan jika
        Anda minta arahan dospem. Dospem akan meninjau pengajuan Anda.
      </p>

      <div className="mt-6 max-w-2xl">
        {error ? (
          <ErrorState
            title="Daftar dospem gagal dimuat."
            message="Terjadi gangguan saat mengambil data dospem. Muat ulang halaman untuk mencoba lagi."
          />
        ) : dospemList.length === 0 ? (
          <ErrorState
            title="Belum ada dospem terdaftar."
            message="Minta dosen pembimbing Anda mendaftar sebagai Dospem terlebih dahulu, lalu kembali ke halaman ini."
          />
        ) : (
          <PengajuanForm dospemList={dospemList} defaultSupervisor={defaultSupervisor} />
        )}
      </div>
    </main>
  );
}

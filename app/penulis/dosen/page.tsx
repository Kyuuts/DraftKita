import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import { ErrorState } from "@/components/error-state";

export const metadata: Metadata = { title: "Cari Dospem · DraftKita" };

interface DospemRow {
  id: string;
  name: string;
  email: string;
}

export default async function DosenDirectoryPage() {
  await requireRole("penulis");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("users")
    .select("id, name, email")
    .eq("role", "dospem")
    .order("name", { ascending: true });

  const dospemList = (data ?? []) as DospemRow[];

  return (
    <main>
      <div>
        <h1 className="text-[26px] leading-tight font-medium tracking-tight">Cari Dospem</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pilih dosen pembimbing, lalu ajukan judul dan proposal artikel.
        </p>
      </div>

      {error ? (
        <ErrorState
          className="mt-6"
          title="Daftar dospem gagal dimuat."
          message="Terjadi gangguan saat mengambil data dospem. Muat ulang halaman untuk mencoba lagi."
        />
      ) : dospemList.length === 0 ? (
        <div className="mt-6 rounded-xl border border-border bg-card px-5 py-10">
          <p className="text-sm font-medium">Belum ada akun dospem terdaftar</p>
          <p className="mt-1 max-w-lg text-sm text-muted-foreground">
            Minta dosen pembimbing Anda mendaftar sebagai Dospem terlebih dahulu.
          </p>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-xl border border-border bg-card">
          <ul className="divide-y divide-border">
            {dospemList.map((d) => (
              <li
                key={d.id}
                className="flex items-center justify-between gap-3 px-5 py-4"
              >
                <div className="min-w-0">
                  <p className="font-medium">{d.name}</p>
                  <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
                    {d.email}
                  </p>
                </div>
                <Link
                  href={`/penulis/pengajuan/baru?dospem=${d.id}`}
                  className={buttonVariants({
                    variant: "outline",
                    size: "sm",
                    className: "shrink-0",
                  })}
                >
                  Pilih
                  <ArrowRight strokeWidth={1.5} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </main>
  );
}

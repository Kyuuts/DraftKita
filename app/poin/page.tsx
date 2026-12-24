import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { pointReasonLabel } from "@/lib/points";
import { KpiCard, StatStrip } from "@/components/kpi-card";
import { PointBadge } from "@/components/point-badge";
import { ErrorState } from "@/components/error-state";

export const metadata: Metadata = { title: "Riwayat Poin · DraftKita" };

interface PointLogRow {
  id: string;
  article_id: string;
  reason: string;
  amount: number;
  created_at: string;
  article: { title: string | null } | null;
}

export default async function RiwayatPoinPage() {
  const user = await requireUser();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("point_logs")
    .select(
      "id, article_id, reason, amount, created_at, article:articles!point_logs_article_id_fkey(title)",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const logs = (data ?? []) as unknown as PointLogRow[];
  const loadError = error
    ? "Terjadi gangguan saat mengambil riwayat poin. Muat ulang halaman untuk mencoba lagi."
    : null;
  const totalDariLog = logs.reduce((sum, log) => sum + log.amount, 0);
  const backHref = user.role === "dospem" ? "/dospem/dashboard" : "/penulis/dashboard";

  return (
    <main>
      <Link
        href={backHref}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" strokeWidth={1.5} />
        Kembali ke dashboard
      </Link>

      <div className="mt-3">
        <h1 className="text-[26px] leading-tight font-medium tracking-tight">Riwayat Poin</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Perolehan poin dari artikel yang Anda tangani.
        </p>
      </div>

      <StatStrip columns={2} className="mt-6">
        <KpiCard label="Total poin" value={user.points} emphasis />
        <KpiCard label="Jumlah catatan" value={logs.length} />
      </StatStrip>

      <section className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-medium">Daftar Perolehan</h2>
          <p className="text-xs text-muted-foreground">
            Total dari riwayat <span className="font-mono text-foreground">{totalDariLog}</span> poin
          </p>
        </div>
        <div className="mt-3 overflow-hidden rounded-xl border border-border bg-card">
          {loadError ? (
            <ErrorState
              title="Riwayat poin gagal dimuat."
              message={loadError}
              className="rounded-none border-transparent bg-transparent"
            />
          ) : logs.length === 0 ? (
            <div className="px-5 py-10">
              <p className="text-sm font-medium">Belum ada poin</p>
              <p className="mt-1 max-w-lg text-sm text-muted-foreground">
                Poin didapat saat judul di-ACC, saat memberi rekomendasi publish, dan saat
                artikel terbit.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {logs.map((log) => (
                <li
                  key={log.id}
                  className="flex flex-col gap-2 px-5 py-4 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{pointReasonLabel(log.reason)}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <span className="line-clamp-1">
                        {log.article
                          ? (log.article.title ?? "Judul belum ditentukan")
                          : "Artikel tidak tersedia"}
                      </span>
                      <span aria-hidden>·</span>
                      <span className="font-mono">{formatDateTime(log.created_at)}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <PointBadge points={log.amount} signed />
                    <Link
                      href={`/articles/${log.article_id}`}
                      aria-label={`Lihat artikel ${log.article?.title ?? "tanpa judul"}`}
                      className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <ArrowUpRight className="size-4" strokeWidth={1.5} />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}

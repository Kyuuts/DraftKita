import type { Metadata } from "next";
import Link from "next/link";
import { PlusCircle } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { KpiCard, StatStrip } from "@/components/kpi-card";
import { ErrorState } from "@/components/error-state";
import { LimitedArticleList, type ArticleRow } from "@/components/limited-article-list";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Artikel Saya · DraftKita" };

function sortByPublished(rows: ArticleRow[]) {
  return [...rows].sort((a, b) => {
    const aDate = a.published_at ?? a.updated_at;
    const bDate = b.published_at ?? b.updated_at;
    return bDate.localeCompare(aDate);
  });
}

export default async function PenulisDashboardPage() {
  const user = await requireRole("penulis");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("articles")
    .select(
      "id, title, status, updated_at, published_at, supervisor:users!articles_supervisor_id_fkey(name)",
    )
    .eq("author_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) {
    return (
      <main>
        <h1 className="text-[26px] leading-tight font-medium tracking-tight">Artikel Saya</h1>
        <ErrorState
          className="mt-6"
          title="Daftar artikel gagal dimuat."
          message="Terjadi gangguan saat mengambil data artikel. Muat ulang halaman untuk mencoba lagi."
        />
      </main>
    );
  }

  const articles = (data ?? []) as unknown as ArticleRow[];
  const history = sortByPublished(articles.filter((a) => a.status === "PUBLISHED"));
  const active = articles.filter((a) => a.status !== "PUBLISHED");
  const menungguRevisi = active.filter((a) => a.status === "REVISION_NEEDED").length;

  return (
    <main>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-tight font-medium tracking-tight">Artikel Saya</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {articles.length === 0
              ? "Belum ada artikel"
              : `${articles.length} artikel · ${menungguRevisi} perlu revisi`}
          </p>
        </div>
        <Link href="/penulis/pengajuan/baru" className={buttonVariants()}>
          <PlusCircle strokeWidth={1.5} />
          Ajukan Artikel
        </Link>
      </div>

      <StatStrip className="mt-6">
        <KpiCard label="Total artikel" value={articles.length} />
        <KpiCard label="Perlu revisi" value={menungguRevisi} />
        <KpiCard label="Selesai" value={history.length} />
        <KpiCard label="Total poin" value={user.points} emphasis />
      </StatStrip>

      <Tabs defaultValue="aktif" className="mt-8 gap-4">
        <TabsList>
          <TabsTrigger value="aktif">Aktif ({active.length})</TabsTrigger>
          <TabsTrigger value="riwayat">Riwayat ({history.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="aktif">
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            {active.length === 0 && articles.length === 0 ? (
              <div className="px-5 py-10">
                <p className="text-sm font-medium">Belum ada artikel yang diajukan</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Pilih dospem lalu kirim proposal pertama Anda.
                </p>
                <Link
                  href="/penulis/pengajuan/baru"
                  className={buttonVariants({ variant: "outline", size: "sm", className: "mt-4" })}
                >
                  Ajukan Artikel
                </Link>
              </div>
            ) : (
              <LimitedArticleList
                articles={active}
                hrefBase="/penulis/articles"
                metaField="supervisor"
                metaLabel="Dospem"
                dateLabel="Diperbarui"
                emptyTitle="Tidak ada artikel aktif"
                emptyMessage="Semua artikel Anda sudah terbit. Lihat tab Riwayat."
              />
            )}
          </div>
        </TabsContent>

        <TabsContent value="riwayat">
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <LimitedArticleList
              articles={history}
              hrefBase="/penulis/articles"
              metaField="supervisor"
              metaLabel="Dospem"
              dateLabel="Terbit"
              dateField="published_at"
              emptyTitle="Belum ada artikel terbit"
              emptyMessage="Artikel yang sudah terbit akan masuk ke riwayat ini."
            />
          </div>
        </TabsContent>
      </Tabs>
    </main>
  );
}

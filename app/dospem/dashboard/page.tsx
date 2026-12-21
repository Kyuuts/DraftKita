import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { KpiCard, StatStrip } from "@/components/kpi-card";
import { ErrorState } from "@/components/error-state";
import { LimitedArticleList, type ArticleRow } from "@/components/limited-article-list";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ArticleStatus } from "@/types";

export const metadata: Metadata = { title: "Bimbingan · DraftKita" };

function sortByPublished(rows: ArticleRow[]) {
  return [...rows].sort((a, b) => {
    const aDate = a.published_at ?? a.updated_at;
    const bDate = b.published_at ?? b.updated_at;
    return bDate.localeCompare(aDate);
  });
}

export default async function DospemDashboardPage() {
  const user = await requireRole("dospem");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("articles")
    .select(
      "id, title, status, updated_at, published_at, author:users!articles_author_id_fkey(name)",
    )
    .eq("supervisor_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) {
    return (
      <main>
        <h1 className="text-[26px] leading-tight font-medium tracking-tight">Bimbingan</h1>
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
  const nonPublished = articles.filter((a) => a.status !== "PUBLISHED");
  const pending = nonPublished.filter((a) => a.status === "PENDING_APPROVAL");
  const active = nonPublished.filter((a) => a.status !== "PENDING_APPROVAL");
  const bimbinganAktif = articles.filter(
    (a) =>
      a.status === "IN_PROGRESS" ||
      a.status === "REVISION_NEEDED" ||
      a.status === "READY_TO_PUBLISH",
  ).length;
  const siapPublish = articles.filter((a) => a.status === "READY_TO_PUBLISH").length;

  return (
    <main>
      <div>
        <h1 className="text-[26px] leading-tight font-medium tracking-tight">Bimbingan</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {pending.length === 0
            ? "Tidak ada pengajuan baru"
            : `${pending.length} pengajuan menunggu tinjauan`}
        </p>
      </div>

      <StatStrip className="mt-6" columns={5}>
        <KpiCard label="Pengajuan masuk" value={pending.length} />
        <KpiCard label="Bimbingan aktif" value={bimbinganAktif} />
        <KpiCard label="Siap publish" value={siapPublish} />
        <KpiCard label="Selesai" value={history.length} />
        <KpiCard label="Total poin" value={user.points} emphasis />
      </StatStrip>

      <Tabs defaultValue="aktif" className="mt-8 gap-4">
        <TabsList>
          <TabsTrigger value="aktif">Aktif ({nonPublished.length})</TabsTrigger>
          <TabsTrigger value="riwayat">Riwayat ({history.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="aktif">
          <section>
            <h2 className="text-base font-medium">Pengajuan Masuk</h2>
            <div className="mt-3 overflow-hidden rounded-xl border border-border bg-card">
              <LimitedArticleList
                articles={pending}
                hrefBase="/dospem/articles"
                metaField="author"
                metaLabel="Penulis"
                dateLabel="Diajukan"
                emptyTitle="Belum ada pengajuan masuk"
                emptyMessage="Pengajuan baru dari penulis akan muncul di sini."
              />
            </div>
          </section>

          <section className="mt-6">
            <h2 className="text-base font-medium">Artikel Bimbingan</h2>
            <div className="mt-3 overflow-hidden rounded-xl border border-border bg-card">
              <LimitedArticleList
                articles={active}
                hrefBase="/dospem/articles"
                metaField="author"
                metaLabel="Penulis"
                dateLabel="Diperbarui"
                emptyTitle="Belum ada artikel bimbingan"
                emptyMessage="Artikel yang sudah di-ACC atau ditolak akan tampil di sini."
              />
            </div>
          </section>
        </TabsContent>

        <TabsContent value="riwayat">
          <section>
            <h2 className="text-base font-medium">Artikel Terbit</h2>
            <div className="mt-3 overflow-hidden rounded-xl border border-border bg-card">
              <LimitedArticleList
                articles={history}
                hrefBase="/dospem/articles"
                metaField="author"
                metaLabel="Penulis"
                dateLabel="Terbit"
                dateField="published_at"
                emptyTitle="Belum ada artikel terbit"
                emptyMessage="Artikel yang sudah terbit akan masuk ke riwayat ini."
              />
            </div>
          </section>
        </TabsContent>
      </Tabs>
    </main>
  );
}

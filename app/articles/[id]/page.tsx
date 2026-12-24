import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { formatDate, formatDateTime } from "@/lib/format";
import { pointReasonLabel } from "@/lib/points";
import { StatusBadge } from "@/components/status-badge";
import { ErrorState } from "@/components/error-state";
import { StatusProgressBar } from "@/components/status-progress-bar";
import { PointBadge } from "@/components/point-badge";
import { TimelineThread, type TimelineItem } from "@/components/timeline-thread";
import { VersionUploadForm } from "@/components/version-upload-form";
import { ArticleTabs } from "@/components/article-tabs";
import { SourceForm } from "@/components/source-form";
import { SourceList, type SourceItem } from "@/components/source-list";
import { PublishButton } from "@/components/publish-button";
import { PublishPanel } from "@/components/publish-panel";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ArticleStatus, PublishSubstatus, VersionType } from "@/types";

export const metadata: Metadata = { title: "Ruang Bimbingan · DraftKita" };

interface ArticleDetail {
  id: string;
  author_id: string;
  supervisor_id: string;
  title: string | null;
  title_source: string | null;
  status: ArticleStatus;
  theory_summary: string;
  journal_target: string | null;
  publish_substatus: PublishSubstatus | null;
  doi_link: string | null;
  created_at: string;
  author: { name: string } | null;
  supervisor: { name: string } | null;
}

interface VersionRow {
  id: string;
  version_number: number;
  type: VersionType;
  file_url: string;
  notes: string | null;
  created_at: string;
  uploader: { name: string } | null;
}

interface HistoryRow {
  id: string;
  from_status: ArticleStatus | null;
  to_status: ArticleStatus;
  note: string | null;
  created_at: string;
  actor: { name: string } | null;
}

interface SourceRow {
  id: string;
  title: string;
  source_url_or_file: string;
  added_by: string;
  created_at: string;
  adder: { name: string } | null;
}

interface PointLogRow {
  id: string;
  reason: string;
  amount: number;
  created_at: string;
}

// Teks saat form upload tidak tampil. Form hanya muncul untuk aksi yang sah.
function idleHint(status: ArticleStatus): string {
  switch (status) {
    case "PENDING_APPROVAL":
      return "Ruang bimbingan aktif setelah dospem ACC pengajuan.";
    case "REJECTED":
      return "Pengajuan ditolak. Ajukan ulang pengajuan untuk melanjutkan bimbingan.";
    case "REVISION_NEEDED":
      return "Menunggu penulis mengunggah draft revisi.";
    case "IN_PROGRESS":
      return "Draft baru bisa diunggah setelah dospem mengirim catatan revisi.";
    default:
      return "Tahap bimbingan selesai. Artikel sudah masuk proses rekomendasi publish.";
  }
}

const UPLOAD_COPY = {
  draft: {
    title: "Unggah Draft Baru",
    description: "Draft baru diberi nomor otomatis. Versi lama tetap tersimpan.",
  },
  feedback: {
    title: "Kirim Feedback",
    description: "Versi feedback diberi nomor otomatis. Status menjadi Perlu Revisi.",
  },
} as const;

export default async function ArticleRoomPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  const supabase = await createClient();
  const { data, error: articleError } = await supabase
    .from("articles")
    .select(
      "id, author_id, supervisor_id, title, title_source, status, theory_summary, journal_target, publish_substatus, doi_link, created_at, author:users!articles_author_id_fkey(name), supervisor:users!articles_supervisor_id_fkey(name)",
    )
    .eq("id", id)
    .maybeSingle();

  if (articleError) {
    return (
      <main>
        <ErrorState
          title="Artikel gagal dimuat."
          message="Terjadi gangguan saat mengambil data artikel. Muat ulang halaman untuk mencoba lagi."
        />
      </main>
    );
  }
  if (!data) notFound();

  const article = data as unknown as ArticleDetail;

  // Cek akses: hanya penulis pemilik atau dospem tujuan.
  const isAuthor = article.author_id === user.id;
  const isSupervisor = article.supervisor_id === user.id;
  if (!isAuthor && !isSupervisor) notFound();

  // Signed URL dibuat server setelah cek akses. User tidak punya akses langsung ke storage.
  const admin = createAdminClient();

  const [versionsRes, historyRes, sourcesRes, pointLogsRes] = await Promise.all([
    supabase
      .from("article_versions")
      .select(
        "id, version_number, type, file_url, notes, created_at, uploader:users!article_versions_uploaded_by_fkey(name)",
      )
      .eq("article_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("article_status_history")
      .select(
        "id, from_status, to_status, note, created_at, actor:users!article_status_history_changed_by_fkey(name)",
      )
      .eq("article_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("article_sources")
      .select(
        "id, title, source_url_or_file, added_by, created_at, adder:users!article_sources_added_by_fkey(name)",
      )
      .eq("article_id", id)
      .order("created_at", { ascending: true }),
    // RLS hanya mengembalikan catatan poin milik user yang login.
    supabase
      .from("point_logs")
      .select("id, reason, amount, created_at")
      .eq("article_id", id)
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
  ]);

  const versions = (versionsRes.data ?? []) as unknown as VersionRow[];
  const history = (historyRes.data ?? []) as unknown as HistoryRow[];
  const sources = (sourcesRes.data ?? []) as unknown as SourceRow[];
  const pointLogs = (pointLogsRes.data ?? []) as unknown as PointLogRow[];
  const articlePoints = pointLogs.reduce((sum, log) => sum + log.amount, 0);

  // Signed URL untuk semua file lama dan file referensi (berlaku 10 menit).
  const versionItems: TimelineItem[] = await Promise.all(
    versions.map(async (v) => {
      const { data: signed } = await admin.storage
        .from("article-files")
        .createSignedUrl(v.file_url, 60 * 10);
      return {
        id: v.id,
        kind: v.type,
        title:
          v.type === "draft"
            ? `Draft V${v.version_number} (Penulis)`
            : `Feedback V${v.version_number} (Dospem)`,
        actor: v.uploader?.name ?? "-",
        note: v.notes,
        createdAt: v.created_at,
        url: signed?.signedUrl ?? null,
      };
    }),
  );

  const resolvedSources: SourceItem[] = await Promise.all(
    sources.map(async (s) => {
      const isLink = /^https?:\/\//i.test(s.source_url_or_file);
      let url: string | null = null;
      if (isLink) {
        url = s.source_url_or_file;
      } else {
        const { data: signed } = await admin.storage
          .from("article-sources")
          .createSignedUrl(s.source_url_or_file, 60 * 10);
        url = signed?.signedUrl ?? null;
      }
      return {
        id: s.id,
        title: s.title,
        adder: s.adder?.name ?? "-",
        addedBy: s.added_by,
        createdAt: s.created_at,
        isLink,
        url,
      };
    }),
  );

  const sourceItems: TimelineItem[] = resolvedSources.map((s) => ({
    id: s.id,
    kind: "source",
    title: s.title,
    actor: s.adder,
    note: null,
    createdAt: s.createdAt,
    url: s.url,
  }));

  const historyItems: TimelineItem[] = history.map((h) => ({
    id: h.id,
    kind: "status",
    title: "Perubahan status",
    actor: h.actor?.name ?? "-",
    note: h.note,
    createdAt: h.created_at,
    url: null,
    fromStatus: h.from_status,
    toStatus: h.to_status,
  }));

  const timeline = [...versionItems, ...historyItems, ...sourceItems].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  let uploadMode: "draft" | "feedback" | null = null;
  if (isAuthor && article.status === "REVISION_NEEDED") uploadMode = "draft";
  if (isSupervisor && article.status === "IN_PROGRESS") uploadMode = "feedback";
  const uploadCopy = uploadMode ? UPLOAD_COPY[uploadMode] : null;

  const showApprove = isAuthor && article.status === "READY_TO_PUBLISH";
  const showRecommend = isSupervisor && article.status === "IN_PROGRESS";

  const backHref = isAuthor ? "/penulis/dashboard" : "/dospem/dashboard";


  return (
    <main>
      <Link
        href={backHref}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Kembali ke dashboard
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-[26px] leading-tight font-medium tracking-tight">
          {article.title ?? "Judul belum ditentukan"}
        </h1>
        <StatusBadge status={article.status} />
      </div>
      {/* Setiap bagian meta utuh; di HP boleh turun baris tanpa memotong tanggal. */}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
        <span>Penulis: {article.author?.name ?? "-"}</span>
        <span>Dospem: {article.supervisor?.name ?? "-"}</span>
        <span className="whitespace-nowrap">
          Diajukan <span className="font-mono">{formatDate(article.created_at)}</span>
        </span>
        {article.title_source === "dospem" && <span>Judul dari dospem</span>}
        <span className="sm:ml-auto">
          <PointBadge points={user.points} />
        </span>
      </div>

      <div className="mt-6">
        <StatusProgressBar status={article.status} />
      </div>

      <div className="mt-6">
        <ArticleTabs
          timeline={
            /* Di HP: aksi upload di atas timeline. Di laptop: timeline kiri, aksi + teori kanan. */
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
              {/* Kartu aksi menempel di kanan saat timeline panjang digulir. */}
              <div className="lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-start">
              <Card className="lg:sticky lg:top-6">
                <CardHeader>
                  <CardTitle>
                    {uploadCopy?.title ?? (showApprove ? "Rekomendasi Publish" : "Langkah berikutnya")}
                  </CardTitle>
                  {uploadCopy ? (
                    <CardDescription>{uploadCopy.description}</CardDescription>
                  ) : (
                    showApprove && (
                      <CardDescription>
                        Dospem menilai artikel siap publish. Setujui untuk mulai submit ke jurnal.
                      </CardDescription>
                    )
                  )}
                </CardHeader>
                <CardContent>
                  {uploadMode ? (
                    <div className="flex flex-col gap-4">
                      <VersionUploadForm articleId={article.id} mode={uploadMode} />
                      {showRecommend && (
                        <div className="flex flex-col gap-2 border-t border-border pt-4">
                          <p className="text-sm text-muted-foreground">
                            Atau beri rekomendasi publish jika artikel sudah layak (+20 poin).
                          </p>
                          <PublishButton articleId={article.id} action="recommend_publish" />
                        </div>
                      )}
                    </div>
                  ) : showApprove ? (
                    <PublishButton articleId={article.id} action="approve_publish" />
                  ) : (
                    <div className="flex flex-col gap-3">
                      <p className="text-sm text-muted-foreground">
                        {idleHint(article.status)}
                      </p>
                      {isAuthor && article.status === "REJECTED" && (
                        <Link
                          href={`/penulis/articles/${article.id}`}
                          className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
                        >
                          Buka halaman pengajuan ulang
                        </Link>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
              </div>

              <Card className="lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-start">
                <CardHeader>
                  <CardTitle>Timeline Bimbingan</CardTitle>
                  <CardDescription>Draft, feedback, status, dan referensi.</CardDescription>
                </CardHeader>
                <CardContent>
                  <TimelineThread items={timeline} />
                </CardContent>
              </Card>

              <Card className="lg:col-start-1 lg:row-start-3 lg:self-start">
                <CardHeader>
                  <CardTitle>Ringkasan Teori</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                    {article.theory_summary}
                  </p>
                </CardContent>
              </Card>

              <Card className="lg:col-start-1 lg:row-start-4 lg:self-start">
                <CardHeader>
                  <CardTitle>Poin Artikel Ini</CardTitle>
                  <CardDescription>
                    Perolehan poin Anda untuk artikel ini: {articlePoints} poin.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {pointLogs.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Belum ada poin untuk artikel ini.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border text-sm">
                      {pointLogs.map((log) => (
                        <li
                          key={log.id}
                          className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <p className="font-medium">{pointReasonLabel(log.reason)}</p>
                            <p className="text-xs text-muted-foreground">
                              {formatDateTime(log.created_at)}
                            </p>
                          </div>
                          <span className="shrink-0 font-mono text-sm font-medium text-primary tabular-nums">
                            +{log.amount}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          }
          references={
            /* Di HP: form di atas daftar. Di laptop: daftar kiri, form kanan. */
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
              <Card className="lg:col-start-2 lg:row-start-1 lg:self-start">
                <CardHeader>
                  <CardTitle>Tambah Referensi</CardTitle>
                  <CardDescription>
                    Simpan link jurnal, DOI, atau file PDF referensi pendukung.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <SourceForm articleId={article.id} />
                </CardContent>
              </Card>

              <Card className="lg:col-start-1 lg:row-start-1">
                <CardHeader>
                  <CardTitle>Bank Referensi</CardTitle>
                  <CardDescription>
                    Referensi dari penulis dan dospem untuk artikel ini.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <SourceList
                    articleId={article.id}
                    items={resolvedSources}
                    currentUserId={user.id}
                  />
                </CardContent>
              </Card>
            </div>
          }
          progress={
            <PublishPanel
              articleId={article.id}
              status={article.status}
              journalTarget={article.journal_target}
              substatus={article.publish_substatus}
              doiLink={article.doi_link}
              isAuthor={isAuthor}
            />
          }
        />
      </div>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Download, FileText } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { ErrorState } from "@/components/error-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ArticleStatus, VersionType } from "@/types";
import { ApprovalActions } from "./approval-actions";

export const metadata: Metadata = { title: "Ruang Bimbingan · DraftKita" };

interface ArticleDetail {
  id: string;
  title: string | null;
  status: ArticleStatus;
  theory_summary: string;
  supervisor_note: string | null;
  created_at: string;
  updated_at: string;
  author: { name: string; email: string } | null;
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

export default async function DospemArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole("dospem");
  const { id } = await params;

  const supabase = await createClient();
  const { data, error: articleError } = await supabase
    .from("articles")
    .select(
      "id, title, status, theory_summary, supervisor_note, created_at, updated_at, author:users!articles_author_id_fkey(name, email)",
    )
    .eq("id", id)
    .eq("supervisor_id", user.id)
    .maybeSingle();

  if (articleError) {
    return (
      <main>
        <ErrorState
          title="Pengajuan gagal dimuat."
          message="Terjadi gangguan saat mengambil data pengajuan. Muat ulang halaman untuk mencoba lagi."
        />
      </main>
    );
  }
  if (!data) notFound();

  const article = data as unknown as ArticleDetail;

  // Artikel yang sudah di-ACC atau ditolak memakai ruang bimbingan bersama.
  if (article.status !== "PENDING_APPROVAL") redirect(`/articles/${article.id}`);

  // Pengajuan sudah dicek milik dospem ini. Signed URL dibuat server.
  const admin = createAdminClient();

  const { data: versionData } = await supabase
    .from("article_versions")
    .select(
      "id, version_number, type, file_url, notes, created_at, uploader:users!article_versions_uploaded_by_fkey(name)",
    )
    .eq("article_id", id)
    .order("created_at", { ascending: true });

  const versions = (versionData ?? []) as unknown as VersionRow[];
  const files = await Promise.all(
    versions.map(async (v) => {
      const { data: signed } = await admin.storage
        .from("article-files")
        .createSignedUrl(v.file_url, 60 * 10);
      return { ...v, url: signed?.signedUrl ?? null };
    }),
  );

  return (
    <main>
      <Link
        href="/dospem/dashboard"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" strokeWidth={1.5} />
        Kembali ke dashboard
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-[26px] leading-tight font-medium tracking-tight">
          {article.title ?? "Judul belum ditentukan"}
        </h1>
        <StatusBadge status={article.status} />
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Detail Pengajuan</CardTitle>
          <CardDescription>
            Penulis: {article.author?.name ?? "-"}
            {article.author?.email ? ` (${article.author.email})` : ""} · Diajukan{" "}
            {formatDate(article.created_at)}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div>
            <h2 className="text-sm font-medium">Ringkasan Teori / Latar Belakang</h2>
            <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-foreground">
              {article.theory_summary}
            </p>
          </div>

          <div>
            <h2 className="text-sm font-medium">File Awal</h2>
            {files.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                Belum ada file yang diunggah.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-border overflow-hidden rounded-lg border border-border">
                {files.map((f) => (
                  <li
                    key={f.id}
                    className="flex flex-col gap-2 p-3 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {f.type === "draft"
                            ? `Draft V${f.version_number} (Penulis)`
                            : `Feedback V${f.version_number} (Dospem)`}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {f.uploader?.name ?? "-"} · {formatDate(f.created_at)}
                        </p>
                      </div>
                    </div>
                    {f.url ? (
                      <a
                        href={f.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 shrink-0 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
                      >
                        <Download className="size-3.5" strokeWidth={1.5} />
                        Unduh file
                      </a>
                    ) : (
                      <span className="shrink-0 text-xs text-muted-foreground">
                        Tautan tidak tersedia
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {article.status !== "PENDING_APPROVAL" && article.supervisor_note && (
            <div>
              <h2 className="text-sm font-medium">Catatan Anda</h2>
              <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
                {article.supervisor_note}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Tinjau Pengajuan</CardTitle>
          <CardDescription>
            Periksa judul, lalu ACC untuk membuka ruang bimbingan (+10 poin penulis),
            atau tolak dengan catatan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ApprovalActions articleId={article.id} defaultTitle={article.title ?? ""} />
        </CardContent>
      </Card>
    </main>
  );
}

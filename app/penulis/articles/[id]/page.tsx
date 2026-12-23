import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, AlertCircle } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ArticleStatus } from "@/types";
import { ResubmitForm } from "./resubmit-form";
import { ErrorState } from "@/components/error-state";

export const metadata: Metadata = { title: "Ruang Bimbingan · DraftKita" };

interface DospemOption {
  id: string;
  name: string;
  email: string;
}

interface ArticleDetail {
  id: string;
  title: string | null;
  theory_summary: string;
  status: ArticleStatus;
  supervisor_id: string;
  supervisor_note: string | null;
  supervisor: { name: string } | null;
}

export default async function PenulisArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole("penulis");
  const { id } = await params;

  const supabase = await createClient();
  const { data, error: articleError } = await supabase
    .from("articles")
    .select(
      "id, title, theory_summary, status, supervisor_id, supervisor_note, supervisor:users!articles_supervisor_id_fkey(name)",
    )
    .eq("id", id)
    .eq("author_id", user.id)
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

  // Artikel aktif memakai ruang bimbingan bersama.
  if (article.status !== "REJECTED") redirect(`/articles/${article.id}`);

  const { data: dospemData, error: dospemError } = await supabase
    .from("users")
    .select("id, name, email")
    .eq("role", "dospem")
    .order("name", { ascending: true });
  const dospemList = (dospemData ?? []) as DospemOption[];

  return (
    <main>
      <Link
        href="/penulis/dashboard"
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
      <p className="mt-1 text-sm text-muted-foreground">
        Dospem: {article.supervisor?.name ?? "-"}
      </p>

      <Card className="mt-6 bg-status-rejected/30 ring-status-rejected">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="size-4 text-status-rejected-ink" strokeWidth={1.5} />
            Pengajuan Ditolak
          </CardTitle>
          <CardDescription>Catatan dari dospem</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="whitespace-pre-line text-sm leading-relaxed">
            {article.supervisor_note ?? "Tidak ada catatan."}
          </p>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Ajukan Ulang</CardTitle>
          <CardDescription>
            Perbaiki judul, ringkasan, dan file bila perlu. Lalu pilih dospem yang sama
            atau dospem lain untuk meninjau ulang pengajuan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {dospemError ? (
            <ErrorState
              title="Daftar dospem gagal dimuat."
              message="Terjadi gangguan saat mengambil data dospem. Muat ulang halaman untuk mencoba lagi."
              className="border-transparent bg-transparent p-0"
            />
          ) : dospemList.length === 0 ? (
            <ErrorState
              title="Belum ada dospem terdaftar."
              message="Minta dospem mendaftar terlebih dahulu sebelum mengajukan ulang artikel."
              className="border-transparent bg-transparent p-0"
            />
          ) : (
            <ResubmitForm
              articleId={article.id}
              dospemList={dospemList}
              defaultSupervisor={article.supervisor_id}
              defaultTitle={article.title ?? ""}
              defaultTheory={article.theory_summary}
            />
          )}
        </CardContent>
      </Card>
    </main>
  );
}

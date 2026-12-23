import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { canPerform } from "@/lib/state-machine";
import { articleIdParamsSchema, resubmitArticleSchema } from "@/lib/validators";
import {
  contentTypeFor,
  isAllowedFile,
  isValidFileSignature,
  sanitizeFileName,
} from "@/lib/upload";
import type { ArticleStatus, UserRole } from "@/types";

interface ArticleRow {
  id: string;
  author_id: string;
  supervisor_id: string;
  status: ArticleStatus;
}

interface ResubmitRpcResult {
  ok: boolean;
  error?: string;
  status?: ArticleStatus;
  version_id?: string | null;
  version_number?: number | null;
}

// Pesan untuk error yang dikembalikan resubmit_article.
const RPC_ERROR_RESPONSES: Record<string, { status: number; error: string }> = {
  NOT_FOUND: { status: 404, error: "Artikel tidak ditemukan." },
  FORBIDDEN: { status: 403, error: "Anda tidak berhak mengubah artikel ini." },
  INVALID_STATUS: {
    status: 400,
    error: "Pengajuan hanya bisa diajukan ulang saat status Ditolak.",
  },
  INVALID_SUPERVISOR: { status: 400, error: "Dosen pembimbing tidak ditemukan." },
  INVALID_DATA: { status: 400, error: "Data pengajuan tidak valid." },
};

// POST /api/articles/[id]/resubmit: penulis mengajukan ulang artikel yang ditolak.
// Judul, ringkasan, dospem, dan file (opsional) diperbarui dalam satu transaksi.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: rawId } = await params;
    const idParsed = articleIdParamsSchema.safeParse({ id: rawId });
    if (!idParsed.success) {
      return NextResponse.json(
        { error: idParsed.error.issues[0]?.message ?? "ID artikel tidak valid." },
        { status: 400 },
      );
    }
    const id = idParsed.data.id;

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Silakan masuk terlebih dahulu." },
        { status: 401 },
      );
    }

    const admin = createAdminClient();

    const { data: profile } = await admin
      .from("users")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile) {
      return NextResponse.json({ error: "Profil tidak ditemukan." }, { status: 403 });
    }
    const role = profile.role as UserRole;

    const { data: articleData } = await admin
      .from("articles")
      .select("id, author_id, supervisor_id, status")
      .eq("id", id)
      .maybeSingle();

    if (!articleData) {
      return NextResponse.json({ error: "Artikel tidak ditemukan." }, { status: 404 });
    }
    const article = articleData as ArticleRow;

    if (role !== "penulis" || article.author_id !== user.id) {
      return NextResponse.json(
        { error: "Anda tidak berhak mengubah artikel ini." },
        { status: 403 },
      );
    }

    if (!canPerform("resubmit", article.status, "penulis")) {
      return NextResponse.json(
        { error: "Pengajuan hanya bisa diajukan ulang saat status Ditolak." },
        { status: 400 },
      );
    }

    const form = await request.formData();
    const parsed = resubmitArticleSchema.safeParse({
      supervisor_id: form.get("supervisor_id"),
      request_supervisor_title: form.get("request_supervisor_title") === "true",
      title: form.get("title") ?? "",
      theory_summary: form.get("theory_summary"),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
        { status: 400 },
      );
    }

    const { supervisor_id, request_supervisor_title, title, theory_summary } = parsed.data;

    if (supervisor_id === user.id) {
      return NextResponse.json(
        { error: "Anda tidak bisa memilih diri sendiri sebagai dospem." },
        { status: 400 },
      );
    }

    const { data: supervisor } = await admin
      .from("users")
      .select("id, role")
      .eq("id", supervisor_id)
      .maybeSingle();

    if (!supervisor || supervisor.role !== "dospem") {
      return NextResponse.json(
        { error: "Dosen pembimbing tidak ditemukan." },
        { status: 400 },
      );
    }

    // File baru opsional. Tanpa file baru, file proposal lama tetap dipakai.
    let fileUrl: string | null = null;
    let uploadPath: string | null = null;
    const rawFile = form.get("file");
    if (rawFile instanceof File && rawFile.size > 0) {
      if (!isAllowedFile(rawFile)) {
        return NextResponse.json(
          { error: "File harus PDF, DOC, atau DOCX maksimal 10 MB." },
          { status: 400 },
        );
      }
      const fileBytes = new Uint8Array(await rawFile.arrayBuffer());
      if (!isValidFileSignature(fileBytes, rawFile.name)) {
        return NextResponse.json(
          { error: "Isi file tidak sesuai dengan format PDF, DOC, atau DOCX." },
          { status: 400 },
        );
      }

      const { data: lastVersion } = await admin
        .from("article_versions")
        .select("version_number")
        .eq("article_id", article.id)
        .eq("type", "draft")
        .order("version_number", { ascending: false })
        .limit(1)
        .maybeSingle();

      const nextNumber = ((lastVersion?.version_number as number | undefined) ?? 0) + 1;
      uploadPath = `${article.id}/draft/v${nextNumber}-${sanitizeFileName(rawFile.name)}`;

      const { error: uploadError } = await admin.storage
        .from("article-files")
        .upload(uploadPath, fileBytes, {
          contentType: contentTypeFor(rawFile.name),
          upsert: false,
        });

      if (uploadError) {
        return NextResponse.json(
          { error: "Gagal mengunggah file proposal. Coba lagi." },
          { status: 500 },
        );
      }
      fileUrl = uploadPath;
    }

    const { data: rpcData, error: rpcError } = await admin.rpc("resubmit_article", {
      p_article_id: article.id,
      p_actor_id: user.id,
      p_supervisor_id: supervisor_id,
      // String kosong = kosongkan judul (minta arahan dospem).
      p_title: request_supervisor_title ? "" : title,
      p_theory_summary: theory_summary,
      p_file_url: fileUrl,
      p_notes: null,
    });

    const result = rpcData as ResubmitRpcResult | null;

    if (rpcError || !result?.ok) {
      if (uploadPath) {
        await admin.storage.from("article-files").remove([uploadPath]);
      }
      const mapped = result?.error ? RPC_ERROR_RESPONSES[result.error] : undefined;
      return NextResponse.json(
        { error: mapped?.error ?? "Gagal mengajukan ulang. Coba lagi." },
        { status: mapped?.status ?? 409 },
      );
    }

    return NextResponse.json(
      { status: result.status, version_number: result.version_number ?? null },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server. Coba lagi." },
      { status: 500 },
    );
  }
}

import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { canPerform } from "@/lib/state-machine";
import { articleIdParamsSchema, versionNotesSchema } from "@/lib/validators";
import {
  contentTypeFor,
  isAllowedFile,
  isValidFileSignature,
  sanitizeFileName,
} from "@/lib/upload";
import type { ArticleStatus, UserRole, VersionType } from "@/types";

interface ArticleRow {
  id: string;
  author_id: string;
  supervisor_id: string;
  status: ArticleStatus;
}

interface VersionRpcResult {
  ok: boolean;
  error?: string;
  version_id?: string;
  version_number?: number;
  status?: ArticleStatus;
  from_status?: ArticleStatus;
  history_id?: string;
  file_url?: string;
}

// Pesan untuk error yang dikembalikan add_article_version.
const RPC_ERROR_RESPONSES: Record<string, { status: number; error: string }> = {
  FORBIDDEN: { status: 403, error: "Anda tidak berhak mengubah artikel ini." },
  INVALID_STATUS: {
    status: 400,
    error: "Status artikel sudah berubah. Muat ulang halaman lalu coba lagi.",
  },
  NOT_FOUND: { status: 404, error: "Artikel tidak ditemukan." },
};

// POST /api/articles/[id]/versions: unggah draft (penulis) atau feedback (dospem).
// Nomor versi dan perubahan status dihitung di database dalam satu transaksi.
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

    // Tipe versi ditentukan oleh role, bukan dari input client.
    const type: VersionType = role === "penulis" ? "draft" : "feedback";
    const action = type === "draft" ? "upload_draft" : "request_revision";

    const isOwner =
      role === "penulis"
        ? article.author_id === user.id
        : article.supervisor_id === user.id;
    if (!isOwner) {
      return NextResponse.json(
        { error: "Anda tidak berhak mengubah artikel ini." },
        { status: 403 },
      );
    }

    if (!canPerform(action, article.status, role)) {
      return NextResponse.json(
        {
          error:
            type === "draft"
              ? "Draft baru hanya bisa diunggah saat status Perlu Revisi."
              : "Feedback hanya bisa dikirim saat status Bimbingan Aktif.",
        },
        { status: 400 },
      );
    }

    const form = await request.formData();

    const parsed = versionNotesSchema(type).safeParse({ notes: form.get("notes") ?? "" });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Catatan tidak valid." },
        { status: 400 },
      );
    }
    const notes = parsed.data.notes || null;

    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File wajib diunggah." }, { status: 400 });
    }
    if (!isAllowedFile(file)) {
      return NextResponse.json(
        { error: "File harus PDF, DOC, atau DOCX maksimal 10 MB." },
        { status: 400 },
      );
    }

    const fileBytes = new Uint8Array(await file.arrayBuffer());
    if (!isValidFileSignature(fileBytes, file.name)) {
      return NextResponse.json(
        { error: "Isi file tidak sesuai dengan format PDF, DOC, atau DOCX." },
        { status: 400 },
      );
    }

    const fileName = sanitizeFileName(file.name);
    // Unggah dulu ke path sementara. Path akhir (v{n}) ditentukan database.
    const tmpPath = `${article.id}/${type}/tmp-${crypto.randomUUID()}-${fileName}`;
    const { error: uploadError } = await admin.storage
      .from("article-files")
      .upload(tmpPath, fileBytes, {
        contentType: contentTypeFor(file.name),
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: "Gagal mengunggah file. Coba lagi." },
        { status: 500 },
      );
    }

    const { data: rpcData, error: rpcError } = await admin.rpc("add_article_version", {
      p_article_id: article.id,
      p_actor_id: user.id,
      p_type: type,
      p_file_name: fileName,
      p_notes: notes,
    });

    const result = rpcData as VersionRpcResult | null;

    if (rpcError || !result?.ok) {
      await admin.storage.from("article-files").remove([tmpPath]);

      const mapped = result?.error ? RPC_ERROR_RESPONSES[result.error] : undefined;
      return NextResponse.json(
        { error: mapped?.error ?? "Gagal menyimpan versi baru. Coba lagi." },
        { status: mapped?.status ?? 409 },
      );
    }

    const finalPath = result.file_url!;
    const { error: moveError } = await admin.storage
      .from("article-files")
      .move(tmpPath, finalPath);

    if (moveError) {
      // Batalkan semua perubahan database jika file gagal dipindahkan.
      await admin.from("article_versions").delete().eq("id", result.version_id!);
      await admin.from("article_status_history").delete().eq("id", result.history_id!);
      await admin
        .from("articles")
        .update({ status: result.from_status! })
        .eq("id", article.id)
        .eq("status", result.status!);
      await admin.storage.from("article-files").remove([tmpPath]);
      return NextResponse.json(
        { error: "Gagal menyimpan file versi baru. Coba lagi." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      { version_number: result.version_number, status: result.status },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server. Coba lagi." },
      { status: 500 },
    );
  }
}

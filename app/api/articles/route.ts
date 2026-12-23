import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { newArticleSchema } from "@/lib/validators";
import {
  contentTypeFor,
  isAllowedFile,
  isValidFileSignature,
  sanitizeFileName,
} from "@/lib/upload";

// POST /api/articles: penulis mengajukan artikel baru + file proposal awal.
// Artikel dibuat dengan status PENDING_APPROVAL dan versi draft V1.
export async function POST(request: Request) {
  try {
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

    if (profile?.role !== "penulis") {
      return NextResponse.json(
        { error: "Hanya penulis yang bisa mengajukan artikel." },
        { status: 403 },
      );
    }

    const form = await request.formData();
    const parsed = newArticleSchema.safeParse({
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
    // Judul kosong = penulis minta arahan dospem.
    const finalTitle = request_supervisor_title ? null : title;

    if (supervisor_id === user.id) {
      return NextResponse.json(
        { error: "Anda tidak bisa memilih diri sendiri sebagai dospem." },
        { status: 400 },
      );
    }

    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File proposal wajib diunggah." },
        { status: 400 },
      );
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

    const { data: article, error: articleError } = await admin
      .from("articles")
      .insert({
        author_id: user.id,
        supervisor_id,
        title: finalTitle,
        title_source: finalTitle ? "penulis" : null,
        theory_summary,
      })
      .select("id")
      .single();

    if (articleError || !article) {
      return NextResponse.json(
        { error: "Gagal menyimpan pengajuan. Coba lagi." },
        { status: 500 },
      );
    }

    const filePath = `${article.id}/draft/v1-${sanitizeFileName(file.name)}`;
    const { error: uploadError } = await admin.storage
      .from("article-files")
      .upload(filePath, fileBytes, {
        contentType: contentTypeFor(file.name),
        upsert: false,
      });

    if (uploadError) {
      await admin.from("articles").delete().eq("id", article.id);
      return NextResponse.json(
        { error: "Gagal mengunggah file proposal. Coba lagi." },
        { status: 500 },
      );
    }

    const { error: versionError } = await admin.from("article_versions").insert({
      article_id: article.id,
      uploaded_by: user.id,
      version_number: 1,
      type: "draft",
      file_url: filePath,
    });

    if (versionError) {
      await admin.storage.from("article-files").remove([filePath]);
      await admin.from("articles").delete().eq("id", article.id);
      return NextResponse.json(
        { error: "Gagal menyimpan versi draft. Coba lagi." },
        { status: 500 },
      );
    }

    await admin.from("article_status_history").insert({
      article_id: article.id,
      from_status: null,
      to_status: "PENDING_APPROVAL",
      changed_by: user.id,
      note: "Pengajuan awal",
    });

    return NextResponse.json({ id: article.id }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server. Coba lagi." },
      { status: 500 },
    );
  }
}

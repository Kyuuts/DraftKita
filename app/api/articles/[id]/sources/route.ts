import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { articleIdParamsSchema, newSourceSchema } from "@/lib/validators";
import {
  contentTypeFor,
  isAllowedFile,
  isValidFileSignature,
  sanitizeFileName,
} from "@/lib/upload";

interface ArticleRow {
  id: string;
  author_id: string;
  supervisor_id: string;
}

// POST /api/articles/[id]/sources: tambah referensi (link URL atau file PDF).
// Penulis pemilik dan dospem tujuan sama-sama boleh menambah.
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

    const { data: articleData } = await admin
      .from("articles")
      .select("id, author_id, supervisor_id")
      .eq("id", id)
      .maybeSingle();

    if (!articleData) {
      return NextResponse.json({ error: "Artikel tidak ditemukan." }, { status: 404 });
    }
    const article = articleData as ArticleRow;

    if (article.author_id !== user.id && article.supervisor_id !== user.id) {
      return NextResponse.json(
        { error: "Anda tidak berhak menambah referensi di artikel ini." },
        { status: 403 },
      );
    }

    const form = await request.formData();
    const rawUrl = form.get("url");
    const parsed = newSourceSchema.safeParse({
      title: form.get("title"),
      url: typeof rawUrl === "string" && rawUrl.trim() ? rawUrl : undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data referensi tidak valid." },
        { status: 400 },
      );
    }

    const file = form.get("file");
    const hasFile = file instanceof File && file.size > 0;

    if (hasFile && parsed.data.url) {
      return NextResponse.json(
        { error: "Pilih salah satu: link URL atau file PDF." },
        { status: 400 },
      );
    }
    if (!hasFile && !parsed.data.url) {
      return NextResponse.json(
        { error: "Isi link URL atau unggah file referensi." },
        { status: 400 },
      );
    }
    if (hasFile && !isAllowedFile(file)) {
      return NextResponse.json(
        { error: "File harus PDF, DOC, atau DOCX maksimal 10 MB." },
        { status: 400 },
      );
    }

    let storedValue = parsed.data.url ?? "";
    if (hasFile) {
      const fileBytes = new Uint8Array(await file.arrayBuffer());
      if (!isValidFileSignature(fileBytes, file.name)) {
        return NextResponse.json(
          { error: "Isi file tidak sesuai dengan format PDF, DOC, atau DOCX." },
          { status: 400 },
        );
      }
      storedValue = `${article.id}/${crypto.randomUUID()}-${sanitizeFileName(file.name)}`;
      const { error: uploadError } = await admin.storage
        .from("article-sources")
        .upload(storedValue, fileBytes, {
          contentType: contentTypeFor(file.name),
          upsert: false,
        });

      if (uploadError) {
        return NextResponse.json(
          { error: "Gagal mengunggah file referensi. Coba lagi." },
          { status: 500 },
        );
      }
    }

    const { data: row, error: insertError } = await admin
      .from("article_sources")
      .insert({
        article_id: article.id,
        added_by: user.id,
        title: parsed.data.title,
        source_url_or_file: storedValue,
      })
      .select("id")
      .single();

    if (insertError || !row) {
      if (hasFile) {
        await admin.storage.from("article-sources").remove([storedValue]);
      }
      return NextResponse.json(
        { error: "Gagal menyimpan referensi. Coba lagi." },
        { status: 500 },
      );
    }

    return NextResponse.json({ id: row.id }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server. Coba lagi." },
      { status: 500 },
    );
  }
}

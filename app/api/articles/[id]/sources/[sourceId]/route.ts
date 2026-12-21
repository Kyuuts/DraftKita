import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { sourceParamsSchema } from "@/lib/validators";

// DELETE /api/articles/[id]/sources/[sourceId]: hanya penambah referensi
// yang boleh menghapus. File di storage ikut dihapus bila referensi berupa file.
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; sourceId: string }> },
) {
  try {
    const { id: rawId, sourceId: rawSourceId } = await params;
    const paramsParsed = sourceParamsSchema.safeParse({ id: rawId, sourceId: rawSourceId });
    if (!paramsParsed.success) {
      return NextResponse.json(
        { error: paramsParsed.error.issues[0]?.message ?? "ID tidak valid." },
        { status: 400 },
      );
    }
    const { id, sourceId } = paramsParsed.data;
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

    const { data: source } = await admin
      .from("article_sources")
      .select("id, added_by, source_url_or_file")
      .eq("id", sourceId)
      .eq("article_id", id)
      .maybeSingle();

    if (!source) {
      return NextResponse.json({ error: "Referensi tidak ditemukan." }, { status: 404 });
    }

    if (source.added_by !== user.id) {
      return NextResponse.json(
        { error: "Hanya penambah referensi yang bisa menghapusnya." },
        { status: 403 },
      );
    }

    const { error } = await admin.from("article_sources").delete().eq("id", sourceId);

    if (error) {
      return NextResponse.json(
        { error: "Gagal menghapus referensi. Coba lagi." },
        { status: 500 },
      );
    }

    const isFile = !/^https?:\/\//i.test(source.source_url_or_file);
    if (isFile) {
      await admin.storage.from("article-sources").remove([source.source_url_or_file]);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server. Coba lagi." },
      { status: 500 },
    );
  }
}

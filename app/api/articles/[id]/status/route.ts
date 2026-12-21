import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { canPerform, nextStatus, type ArticleAction } from "@/lib/state-machine";
import {
  articleIdParamsSchema,
  publishFinalSchema,
  publishProgressSchema,
  rejectArticleSchema,
  resubmitArticleSchema,
  statusActionSchema,
} from "@/lib/validators";
import type { ArticleStatus, PublishSubstatus, UserRole } from "@/types";

interface ArticleRow {
  id: string;
  author_id: string;
  supervisor_id: string;
  status: ArticleStatus;
}

// POST /api/articles/[id]/status: transisi status lewat state machine + fungsi SQL.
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

    const body = (await request.json().catch(() => null)) as
      | {
          action?: string;
          note?: string;
          supervisor_id?: string;
          journal_target?: string;
          substatus?: string;
          doi_link?: string | null;
        }
      | null;

    const actionParsed = statusActionSchema.safeParse(body?.action);
    if (!actionParsed.success) {
      return NextResponse.json({ error: "Aksi tidak dikenal." }, { status: 400 });
    }
    const action: ArticleAction = actionParsed.data;

    const { data: articleData } = await admin
      .from("articles")
      .select("id, author_id, supervisor_id, status")
      .eq("id", id)
      .maybeSingle();

    if (!articleData) {
      return NextResponse.json({ error: "Artikel tidak ditemukan." }, { status: 404 });
    }
    const article = articleData as ArticleRow;

    // Cek aktor dengan role yang sah untuk aksi ini.
    if (!canPerform(action, article.status, role)) {
      return NextResponse.json(
        { error: "Aksi ini tidak bisa dilakukan untuk status artikel saat ini." },
        { status: 400 },
      );
    }

    // Cek kepemilikan artikel.
    const isSupervisor = article.supervisor_id === user.id;
    const isAuthor = article.author_id === user.id;
    if ((role === "dospem" && !isSupervisor) || (role === "penulis" && !isAuthor)) {
      return NextResponse.json(
        { error: "Anda tidak berhak mengubah artikel ini." },
        { status: 403 },
      );
    }

    let note: string | null = null;

    if (action === "reject_title") {
      const parsed = rejectArticleSchema.safeParse({ note: body?.note });
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Catatan tidak valid." },
          { status: 400 },
        );
      }
      note = parsed.data.note;
    }

    let journalTarget: string | null = null;
    let substatus: PublishSubstatus | null = null;
    let doiLink: string | null = null;

    if (action === "update_progress") {
      const parsed = publishProgressSchema.safeParse({
        journal_target: body?.journal_target,
        substatus: body?.substatus,
        doi_link: body?.doi_link ?? "",
      });
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Data progres tidak valid." },
          { status: 400 },
        );
      }
      journalTarget = parsed.data.journal_target;
      substatus = parsed.data.substatus;
      doiLink = parsed.data.doi_link || null;
    }

    if (action === "mark_published") {
      // Link/DOI/LoA valid wajib sebagai bukti terbit.
      const parsed = publishFinalSchema.safeParse({
        journal_target: body?.journal_target,
        doi_link: body?.doi_link,
      });
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Bukti terbit tidak valid." },
          { status: 400 },
        );
      }
      journalTarget = parsed.data.journal_target;
      doiLink = parsed.data.doi_link;
      substatus = "PUBLISHED";
    }

    let newSupervisorId: string | null = null;
    if (action === "resubmit") {
      const parsed = resubmitArticleSchema.safeParse({
        supervisor_id: body?.supervisor_id,
      });
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Dospem tidak valid." },
          { status: 400 },
        );
      }
      newSupervisorId = parsed.data.supervisor_id;

      if (newSupervisorId === user.id) {
        return NextResponse.json(
          { error: "Anda tidak bisa memilih diri sendiri sebagai dospem." },
          { status: 400 },
        );
      }

      const { data: supervisor } = await admin
        .from("users")
        .select("id, role")
        .eq("id", newSupervisorId)
        .maybeSingle();

      if (!supervisor || supervisor.role !== "dospem") {
        return NextResponse.json(
          { error: "Dosen pembimbing tidak ditemukan." },
          { status: 400 },
        );
      }

      // Pindah dospem jika dipilih dospem lain. Kembalikan jika transisi gagal.
      if (newSupervisorId !== article.supervisor_id) {
        const { error: updateError } = await admin
          .from("articles")
          .update({ supervisor_id: newSupervisorId })
          .eq("id", article.id);
        if (updateError) {
          return NextResponse.json(
            { error: "Gagal memindahkan dospem. Coba lagi." },
            { status: 500 },
          );
        }
      }
    }

    const { data: ok, error: rpcError } = await admin.rpc("transition_article_status", {
      p_article_id: article.id,
      p_actor_id: user.id,
      p_action: action,
      p_note: note,
      p_journal_target: journalTarget,
      p_substatus: substatus,
      p_doi_link: doiLink,
    });

    if (rpcError || ok !== true) {
      if (newSupervisorId && newSupervisorId !== article.supervisor_id) {
        await admin
          .from("articles")
          .update({ supervisor_id: article.supervisor_id })
          .eq("id", article.id);
      }
      return NextResponse.json(
        { error: "Gagal mengubah status artikel. Muat ulang lalu coba lagi." },
        { status: 409 },
      );
    }

    return NextResponse.json({ status: nextStatus(action) });
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server. Coba lagi." },
      { status: 500 },
    );
  }
}


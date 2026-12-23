import { z } from "zod";
import type { VersionType } from "@/types";

export const loginSchema = z.object({
  email: z.email("Email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(100, "Nama terlalu panjang"),
  email: z.email("Email tidak valid"),
  password: z.string().min(8, "Password minimal 8 karakter"),
  role: z.enum(["penulis", "dospem"], "Pilih role"),
});

// Judul wajib diisi, kecuali penulis memilih minta arahan dospem.
const titleSchema = z
  .string()
  .trim()
  .min(5, "Judul minimal 5 karakter")
  .max(300, "Judul terlalu panjang");

const optionalTitleSchema = z.string().trim().max(300, "Judul terlalu panjang");

const theorySummarySchema = z
  .string()
  .trim()
  .min(10, "Ringkasan teori minimal 10 karakter")
  .max(5000, "Ringkasan terlalu panjang");

function refineTitle(
  value: { request_supervisor_title: boolean; title: string },
  ctx: z.RefinementCtx,
) {
  if (value.request_supervisor_title) return;
  const parsed = titleSchema.safeParse(value.title);
  if (!parsed.success) {
    ctx.addIssue({
      code: "custom",
      path: ["title"],
      message: parsed.error.issues[0]?.message ?? "Judul tidak valid",
    });
  }
}

export const newArticleSchema = z
  .object({
    supervisor_id: z.guid("Pilih dosen pembimbing"),
    request_supervisor_title: z.boolean(),
    title: optionalTitleSchema,
    theory_summary: theorySummarySchema,
  })
  .superRefine(refineTitle);

export const rejectArticleSchema = z.object({
  note: z
    .string()
    .trim()
    .min(3, "Catatan penolakan minimal 3 karakter")
    .max(1000, "Catatan terlalu panjang"),
});

// Dospem wajib punya judul final saat ACC (dari penulis atau diisi dospem).
export const acceptTitleSchema = z.object({ title: titleSchema });

export const resubmitArticleSchema = z
  .object({
    supervisor_id: z.guid("Pilih dosen pembimbing"),
    request_supervisor_title: z.boolean(),
    title: optionalTitleSchema,
    theory_summary: theorySummarySchema,
  })
  .superRefine(refineTitle);

// Catatan versi: feedback wajib minimal 3 karakter, draft opsional.
export function versionNotesSchema(type: VersionType) {
  const notes = z.string().trim().max(1000, "Catatan terlalu panjang");
  return z.object({
    notes: type === "feedback" ? notes.min(3, "Catatan revisi minimal 3 karakter") : notes,
  });
}

export const sourceTitleSchema = z
  .string()
  .trim()
  .min(3, "Judul referensi minimal 3 karakter")
  .max(200, "Judul terlalu panjang");

export const sourceUrlSchema = z
  .string("Link valid wajib diisi")
  .trim()
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }, "Link harus URL http/https yang valid");

// Referensi: judul + salah satu (link URL atau file). Cek salah satu di route.
export const newSourceSchema = z.object({
  title: sourceTitleSchema,
  url: sourceUrlSchema.optional(),
});

const journalTargetSchema = z
  .string()
  .trim()
  .min(2, "Nama jurnal target minimal 2 karakter")
  .max(200, "Nama jurnal terlalu panjang");

// Progres jurnal sebelum terbit: sub-status SUBMITTED/UNDER_REVIEW/LOA.
export const publishProgressSchema = z.object({
  journal_target: journalTargetSchema,
  substatus: z.enum(["SUBMITTED", "UNDER_REVIEW", "LOA"], "Pilih sub-status"),
  doi_link: sourceUrlSchema.optional().or(z.literal("")),
});

// Artikel terbit: link/DOI/LoA valid wajib sebagai bukti.
export const publishFinalSchema = z.object({
  journal_target: journalTargetSchema,
  doi_link: sourceUrlSchema,
});

// Validasi parameter route: ID artikel dan referensi harus UUID.
export const articleIdParamsSchema = z.object({ id: z.guid("ID artikel tidak valid") });
export const sourceParamsSchema = z.object({
  id: z.guid("ID artikel tidak valid"),
  sourceId: z.guid("ID referensi tidak valid"),
});

// Aksi transisi status yang sah. Harus sama dengan ArticleAction di state machine.
// Ajukan ulang punya route sendiri karena bisa mengunggah file baru.
export const statusActionSchema = z.enum([
  "accept_title",
  "reject_title",
  "recommend_publish",
  "approve_publish",
  "update_progress",
  "mark_published",
]);

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type NewArticleInput = z.infer<typeof newArticleSchema>;
export type RejectArticleInput = z.infer<typeof rejectArticleSchema>;
export type AcceptTitleInput = z.infer<typeof acceptTitleSchema>;
export type ResubmitArticleInput = z.infer<typeof resubmitArticleSchema>;
export type NewSourceInput = z.infer<typeof newSourceSchema>;
export type PublishProgressInput = z.infer<typeof publishProgressSchema>;

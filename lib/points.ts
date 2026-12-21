export const POINT_RULES = {
  TITLE_ACCEPTED: 10, // penulis, saat judul di-ACC
  READY_TO_PUBLISH: 20, // dospem, saat memberi rekomendasi publish
  ARTICLE_PUBLISHED: 100, // penulis dan dospem, saat artikel terbit
} as const;

export type PointReason = keyof typeof POINT_RULES;

// Label tampilan untuk alasan poin di riwayat.
export const POINT_REASON_LABEL: Record<string, string> = {
  TITLE_ACCEPTED: "Judul di-ACC",
  READY_TO_PUBLISH: "Rekomendasi publish",
  ARTICLE_PUBLISHED: "Artikel terbit",
};

export function pointReasonLabel(reason: string): string {
  return POINT_REASON_LABEL[reason] ?? reason;
}

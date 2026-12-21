import type { ArticleStatus, PublishSubstatus } from "@/types";

export const STATUS_LABEL: Record<ArticleStatus, string> = {
  PENDING_APPROVAL: "Menunggu Persetujuan",
  REJECTED: "Ditolak",
  IN_PROGRESS: "Bimbingan Aktif",
  REVISION_NEEDED: "Perlu Revisi",
  READY_TO_PUBLISH: "Siap Publish",
  SUBMITTED: "Submit Jurnal",
  PUBLISHED: "Terbit",
};

// Latar lembut + tinta gelap untuk chip status (lihat DESIGN.md).
export const STATUS_BADGE_CLASS: Record<ArticleStatus, string> = {
  PENDING_APPROVAL: "bg-status-pending text-status-pending-ink",
  REJECTED: "bg-status-rejected text-status-rejected-ink",
  IN_PROGRESS: "bg-status-progress text-status-progress-ink",
  REVISION_NEEDED: "bg-status-revision text-status-revision-ink",
  READY_TO_PUBLISH: "bg-status-ready text-status-ready-ink",
  SUBMITTED: "bg-status-submitted text-status-submitted-ink",
  PUBLISHED: "bg-status-published text-status-published-ink",
};

// Warna titik dan garis aksen untuk tiap status.
export const STATUS_MARK_CLASS: Record<ArticleStatus, string> = {
  PENDING_APPROVAL: "bg-status-pending-ink",
  REJECTED: "bg-status-rejected-ink",
  IN_PROGRESS: "bg-status-progress-ink",
  REVISION_NEEDED: "bg-status-revision-ink",
  READY_TO_PUBLISH: "bg-status-ready-ink",
  SUBMITTED: "bg-status-submitted-ink",
  PUBLISHED: "bg-status-published-ink",
};

export const SUBSTATUS_LABEL: Record<PublishSubstatus, string> = {
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under Review",
  LOA: "LoA",
  PUBLISHED: "Terbit",
};

// Pilihan sub-status di form progres jurnal (termasuk Terbit/PUBLISHED).
export const SUBSTATUS_OPTIONS: { value: PublishSubstatus; label: string }[] = [
  { value: "SUBMITTED", label: SUBSTATUS_LABEL.SUBMITTED },
  { value: "UNDER_REVIEW", label: SUBSTATUS_LABEL.UNDER_REVIEW },
  { value: "LOA", label: SUBSTATUS_LABEL.LOA },
  { value: "PUBLISHED", label: "Terbit (PUBLISHED)" },
];

// Langkah progress bar di halaman detail: 7 status artikel.
export const PROGRESS_STEPS: { key: ArticleStatus; label: string }[] = [
  { key: "PENDING_APPROVAL", label: "Pengajuan" },
  { key: "REJECTED", label: "Ditolak" },
  { key: "IN_PROGRESS", label: "Bimbingan" },
  { key: "REVISION_NEEDED", label: "Revisi" },
  { key: "READY_TO_PUBLISH", label: "Rekomendasi" },
  { key: "SUBMITTED", label: "Submit" },
  { key: "PUBLISHED", label: "Publish" },
];

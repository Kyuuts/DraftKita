import type { ArticleStatus } from "@/types";

export type ArticleAction =
  | "accept_title"
  | "reject_title"
  | "resubmit"
  | "request_revision"
  | "upload_draft"
  | "recommend_publish"
  | "approve_publish"
  | "update_progress"
  | "mark_published";

interface Transition {
  from: ArticleStatus[];
  to: ArticleStatus;
  actor: "penulis" | "dospem";
}

// Aturan transisi status. Sumber: ARCHITECTURE.md bagian 3 dan 5.
export const TRANSITIONS: Record<ArticleAction, Transition> = {
  accept_title: {
    from: ["PENDING_APPROVAL"],
    to: "IN_PROGRESS",
    actor: "dospem",
  },
  reject_title: {
    from: ["PENDING_APPROVAL"],
    to: "REJECTED",
    actor: "dospem",
  },
  resubmit: {
    from: ["REJECTED"],
    to: "PENDING_APPROVAL",
    actor: "penulis",
  },
  request_revision: {
    from: ["IN_PROGRESS"],
    to: "REVISION_NEEDED",
    actor: "dospem",
  },
  upload_draft: {
    from: ["REVISION_NEEDED"],
    to: "IN_PROGRESS",
    actor: "penulis",
  },
  recommend_publish: {
    from: ["IN_PROGRESS"],
    to: "READY_TO_PUBLISH",
    actor: "dospem",
  },
  approve_publish: {
    from: ["READY_TO_PUBLISH"],
    to: "SUBMITTED",
    actor: "penulis",
  },
  update_progress: {
    from: ["SUBMITTED"],
    to: "SUBMITTED",
    actor: "penulis",
  },
  mark_published: {
    from: ["SUBMITTED"],
    to: "PUBLISHED",
    actor: "penulis",
  },
};

export function canPerform(
  action: ArticleAction,
  from: ArticleStatus,
  actor: "penulis" | "dospem",
): boolean {
  const t = TRANSITIONS[action];
  return t.actor === actor && t.from.includes(from);
}

export function nextStatus(action: ArticleAction): ArticleStatus {
  return TRANSITIONS[action].to;
}

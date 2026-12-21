export type UserRole = "penulis" | "dospem";

export type ArticleStatus =
  | "PENDING_APPROVAL"
  | "REJECTED"
  | "IN_PROGRESS"
  | "REVISION_NEEDED"
  | "READY_TO_PUBLISH"
  | "SUBMITTED"
  | "PUBLISHED";

export type PublishSubstatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "LOA"
  | "PUBLISHED";

export type VersionType = "draft" | "feedback";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  points: number;
  quota_limit: number | null;
  created_at: string;
}

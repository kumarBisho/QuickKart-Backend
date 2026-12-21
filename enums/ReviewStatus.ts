export const REVIEW_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "HIDDEN",
] as const;

export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const REVIEW_STATUSES_REQUIRING_REASON: ReadonlySet<ReviewStatus> =
  new Set(["REJECTED", "HIDDEN"]);

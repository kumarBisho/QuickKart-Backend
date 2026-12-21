export const PAYMENT_STATUSES = [
  "PENDING",
  "PROCESSING",
  "SUCCESS",
  "FAILED",
  "CANCELLED",
  "PARTIALLY_REFUNDED",
  "REFUNDED",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const SUCCESSFUL_PAYMENT_STATUSES: ReadonlySet<PaymentStatus> =
  new Set(["SUCCESS", "PARTIALLY_REFUNDED", "REFUNDED"]);

export const REFUNDABLE_PAYMENT_STATUSES: ReadonlySet<PaymentStatus> =
  new Set(["SUCCESS", "PARTIALLY_REFUNDED"]);

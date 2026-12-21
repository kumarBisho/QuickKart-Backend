
import mongoose, {
  Schema,
  model,
  models,
  type Model,
  type HydratedDocument,
} from "mongoose";

import { randomBytes } from "crypto";
import { PAYMENT_CURRENCIES } from "../enums/PaymentCurrency";
import { PAYMENT_METHODS } from "../enums/PaymentMethod";
import { PAYMENT_MODES } from "../enums/PaymentMode";
import { PAYMENT_PROVIDERS } from "../enums/PaymentProvider";
import {
  PAYMENT_STATUSES,
  REFUNDABLE_PAYMENT_STATUSES,
  SUCCESSFUL_PAYMENT_STATUSES,
} from "../enums/PaymentStatus";

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type PaymentMode = (typeof PAYMENT_MODES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number];

export interface IPayment {
  paymentNumber: string;

  orderId: mongoose.Types.ObjectId;
  invoiceId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  shopId: mongoose.Types.ObjectId;

  amount: number;
  refundedAmount: number;
  currency: (typeof PAYMENT_CURRENCIES)[number];

  method: PaymentMethod;
  mode: PaymentMode;
  provider: PaymentProvider;
  status: PaymentStatus;

  transactionId?: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;

  idempotencyKey: string;

  isVerified: boolean;
  verifiedBy?: mongoose.Types.ObjectId | null;
  verifiedAt?: Date | null;

  failureReason?: string;
  refundReason?: string;
  notes?: string;

  initiatedAt: Date;
  paidAt?: Date | null;
  failedAt?: Date | null;
  refundedAt?: Date | null;

  createdAt?: Date;
  updatedAt?: Date;
}

export type PaymentDocument =
  HydratedDocument<IPayment>;

function generatePaymentNumber(): string {
  const date = new Date()
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, "");

  const random = randomBytes(5)
    .toString("hex")
    .toUpperCase();

  return `PAY-${date}-${random}`;
}

const PaymentSchema = new Schema<IPayment>(
  {
    paymentNumber: {
      type: String,
      required: true,
      default: generatePaymentNumber,
      immutable: true,
      trim: true,
      uppercase: true,
    },

    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      immutable: true,
      index: true,
    },

    invoiceId: {
      type: Schema.Types.ObjectId,
      ref: "Invoice",
      required: true,
      immutable: true,
      index: true,
    },

    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
      index: true,
    },

    shopId: {
      type: Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
      immutable: true,
      index: true,
    },

    amount: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
      immutable: true,
    },

    refundedAmount: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    currency: {
      type: String,
      enum: PAYMENT_CURRENCIES,
      default: "INR",
      immutable: true,
    },

    method: {
      type: String,
      enum: PAYMENT_METHODS,
      required: true,
      immutable: true,
    },

    mode: {
      type: String,
      enum: PAYMENT_MODES,
      default: "AT_SHOP",
      required: true,
      immutable: true,
    },

    provider: {
      type: String,
      enum: PAYMENT_PROVIDERS,
      default: "MANUAL",
      immutable: true,
    },

    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "PENDING",
      required: true,
    },

    transactionId: {
      type: String,
      trim: true,
    },

    gatewayOrderId: {
      type: String,
      trim: true,
    },

    gatewayPaymentId: {
      type: String,
      trim: true,
    },

    idempotencyKey: {
      type: String,
      required: true,
      immutable: true,
      trim: true,
      maxlength: 128,
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    verifiedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    failureReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    refundReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    notes: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    initiatedAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },

    paidAt: {
      type: Date,
      default: null,
    },

    failedAt: {
      type: Date,
      default: null,
    },

    refundedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "payments",
    optimisticConcurrency: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Unique payment number.
PaymentSchema.index(
  { paymentNumber: 1 },
  { unique: true }
);

// Prevent duplicate payment requests.
PaymentSchema.index(
  { shopId: 1, idempotencyKey: 1 },
  { unique: true }
);

// Prevent duplicate gateway payment records.
PaymentSchema.index(
  { provider: 1, gatewayPaymentId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      gatewayPaymentId: { $type: "string" },
    },
  }
);

// Invoice payment history.
PaymentSchema.index({
  invoiceId: 1,
  status: 1,
  createdAt: -1,
});

// Shop payment dashboard.
PaymentSchema.index({
  shopId: 1,
  status: 1,
  createdAt: -1,
});

// Customer payment history.
PaymentSchema.index({
  userId: 1,
  createdAt: -1,
});

// Actual amount received after refunds.
PaymentSchema.virtual("netAmount").get(
  function (this: PaymentDocument): number {
    if (
      !this.isVerified ||
      !SUCCESSFUL_PAYMENT_STATUSES.has(this.status)
    ) {
      return 0;
    }

    return this.amount - this.refundedAmount;
  }
);

// Remaining refundable amount.
PaymentSchema.virtual("refundableAmount").get(
  function (this: PaymentDocument): number {
    if (
      !this.isVerified ||
      !REFUNDABLE_PAYMENT_STATUSES.has(this.status)
    ) {
      return 0;
    }

    return this.amount - this.refundedAmount;
  }
);

// Cross-field validation.
PaymentSchema.pre("validate", function () {
  if (this.refundedAmount > this.amount) {
    this.invalidate(
      "refundedAmount",
      "Refund cannot exceed payment amount."
    );
  }

  if (
    this.method === "CASH" &&
    this.mode === "ONLINE"
  ) {
    this.invalidate(
      "mode",
      "Cash payments cannot use online mode."
    );
  }

  if (
    this.mode === "ONLINE" &&
    this.provider === "MANUAL"
  ) {
    this.invalidate(
      "provider",
      "Online payments require a payment provider."
    );
  }

  if (SUCCESSFUL_PAYMENT_STATUSES.has(this.status)) {
    if (!this.isVerified || !this.verifiedAt) {
      this.invalidate(
        "isVerified",
        "Successful payments must be verified."
      );
    }

    if (
      this.provider === "MANUAL" &&
      !this.verifiedBy
    ) {
      this.invalidate(
        "verifiedBy",
        "Manual payments require shopkeeper verification."
      );
    }

    if (
      this.mode === "ONLINE" &&
      !this.gatewayPaymentId
    ) {
      this.invalidate(
        "gatewayPaymentId",
        "Gateway payment ID is required."
      );
    }

    if (!this.paidAt) {
      this.paidAt = new Date();
    }

    if (this.refundedAmount === this.amount) {
      this.status = "REFUNDED";
    } else if (this.refundedAmount > 0) {
      this.status = "PARTIALLY_REFUNDED";
    } else {
      this.status = "SUCCESS";
    }
  } else if (this.refundedAmount > 0) {
    this.invalidate(
      "refundedAmount",
      "Unsuccessful payments cannot be refunded."
    );
  }

  if (this.status === "FAILED" && !this.failedAt) {
    this.failedAt = new Date();
  }
});

const Payment: Model<IPayment> =
  (models.Payment as Model<IPayment>) ||
  model<IPayment>("Payment", PaymentSchema);

export default Payment;

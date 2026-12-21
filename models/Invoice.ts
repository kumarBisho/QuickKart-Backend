
import mongoose, {
  Schema,
  model,
  models,
  type Model,
  type HydratedDocument,
} from "mongoose";

import { randomBytes } from "crypto";

export type InvoiceStatus =
  | "ISSUED"
  | "PARTIALLY_PAID"
  | "PAID"
  | "VOID"
  | "REFUNDED";

export interface IInvoiceItem {
  orderItemId: mongoose.Types.ObjectId;
  productId: mongoose.Types.ObjectId;

  productName: string;
  sku: string;
  unit: string;
  quantity: number;

  unitPrice: number;
  discountAmount: number;

  subtotal: number;
  taxableAmount: number;

  taxRate: number;
  taxAmount: number;

  totalAmount: number;
}

export interface IInvoice {
  invoiceNumber: string;

  orderId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  shopId: mongoose.Types.ObjectId;

  // Customer snapshot.
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;

  // Shop snapshot.
  shopName: string;
  shopAddress: string;
  shopGSTIN?: string;

  items: IInvoiceItem[];

  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  totalAmount: number;

  paidAmount: number;
  refundedAmount: number;

  currency: "INR";
  status: InvoiceStatus;

  issuedAt: Date;
  paidAt?: Date | null;
  voidedAt?: Date | null;

  voidReason?: string;
  notes?: string;

  createdAt?: Date;
  updatedAt?: Date;
}

export type InvoiceDocument = HydratedDocument<IInvoice>;

function generateInvoiceNumber(): string {
  const date = new Date()
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, "");

  const random = randomBytes(5)
    .toString("hex")
    .toUpperCase();

  return `INV-${date}-${random}`;
}

// Reusable validation for monetary values in paise.
const moneyField = {
  type: Number,
  required: true,
  min: 0,
  validate: Number.isSafeInteger,
};

// Embedded invoice item schema.
const InvoiceItemSchema = new Schema<IInvoiceItem>(
  {
    orderItemId: {
      type: Schema.Types.ObjectId,
      ref: "OrderItem",
      required: true,
    },

    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    productName: {
      type: String,
      required: true,
      trim: true,
    },

    sku: {
      type: String,
      required: true,
      trim: true,
    },

    unit: {
      type: String,
      enum: ["PIECE", "KG", "GRAM", "LITRE", "ML", "PACK"],
      required: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 0.001,
    },

    unitPrice: moneyField,

    discountAmount: moneyField,

    subtotal: moneyField,

    taxableAmount: moneyField,

    taxRate: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      max: 100,
    },

    taxAmount: moneyField,

    totalAmount: moneyField,
  },
  {
    _id: false,
  }
);

const InvoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: {
      type: String,
      required: true,
      default: generateInvoiceNumber,
      immutable: true,
      trim: true,
      uppercase: true,
    },

    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      immutable: true,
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

    // Customer billing information.

    customerName: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },

    customerPhone: {
      type: String,
      trim: true,
      immutable: true,
    },

    customerEmail: {
      type: String,
      trim: true,
      lowercase: true,
      immutable: true,
    },

    // Shop billing information.

    shopName: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },

    shopAddress: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },

    shopGSTIN: {
      type: String,
      trim: true,
      uppercase: true,
      immutable: true,
    },

    // Final product billing snapshots.

    items: {
      type: [InvoiceItemSchema],
      required: true,
      immutable: true,
      validate: {
        validator: (items: IInvoiceItem[]) =>
          items.length > 0,
        message: "Invoice must contain at least one item.",
      },
    },

    subtotal: {
      ...moneyField,
      immutable: true,
    },

    discountAmount: {
      ...moneyField,
      immutable: true,
    },

    taxableAmount: {
      ...moneyField,
      immutable: true,
    },

    taxAmount: {
      ...moneyField,
      immutable: true,
    },

    totalAmount: {
      ...moneyField,
      immutable: true,
    },

    paidAmount: {
      ...moneyField,
      default: 0,
    },

    refundedAmount: {
      ...moneyField,
      default: 0,
    },

    currency: {
      type: String,
      enum: ["INR"],
      default: "INR",
      immutable: true,
    },

    status: {
      type: String,
      enum: [
        "ISSUED",
        "PARTIALLY_PAID",
        "PAID",
        "VOID",
        "REFUNDED",
      ],
      default: "ISSUED",
      required: true,
    },

    issuedAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },

    paidAt: {
      type: Date,
      default: null,
    },

    voidedAt: {
      type: Date,
      default: null,
    },

    voidReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    notes: {
      type: String,
      trim: true,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
    collection: "invoices",
    optimisticConcurrency: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Unique invoice number.
InvoiceSchema.index(
  { invoiceNumber: 1 },
  { unique: true }
);

// One invoice per order.
InvoiceSchema.index(
  { orderId: 1 },
  { unique: true }
);

// Shopkeeper billing history.
InvoiceSchema.index({
  shopId: 1,
  status: 1,
  issuedAt: -1,
});

// Customer billing history.
InvoiceSchema.index({
  userId: 1,
  issuedAt: -1,
});

// Remaining payable amount.
InvoiceSchema.virtual("balanceAmount").get(
  function (this: InvoiceDocument): number {
    if (
      this.status === "VOID" ||
      this.status === "REFUNDED"
    ) {
      return 0;
    }

    return Math.max(
      0,
      this.totalAmount - this.paidAmount
    );
  }
);

// Net amount received after refunds.
InvoiceSchema.virtual("netPaidAmount").get(
  function (this: InvoiceDocument): number {
    return this.paidAmount - this.refundedAmount;
  }
);

// Associated payment records.
InvoiceSchema.virtual("payments", {
  ref: "Payment",
  localField: "_id",
  foreignField: "invoiceId",
});

// Cross-field billing validation.
InvoiceSchema.pre("validate", function () {
  let subtotal = 0;
  let discountAmount = 0;
  let taxableAmount = 0;
  let taxAmount = 0;
  let totalAmount = 0;

  for (const item of this.items) {
    const expectedSubtotal = Math.round(
      item.quantity * item.unitPrice
    );

    const expectedTaxableAmount =
      item.subtotal - item.discountAmount;

    const expectedTaxAmount = Math.round(
      (item.taxableAmount * item.taxRate) / 100
    );

    if (
      item.subtotal !== expectedSubtotal ||
      item.discountAmount > item.subtotal ||
      item.taxableAmount !== expectedTaxableAmount ||
      item.taxAmount !== expectedTaxAmount ||
      item.totalAmount !==
        item.taxableAmount + item.taxAmount
    ) {
      this.invalidate(
        "items",
        "Invoice item billing calculation is invalid."
      );
    }

    subtotal += item.subtotal;
    discountAmount += item.discountAmount;
    taxableAmount += item.taxableAmount;
    taxAmount += item.taxAmount;
    totalAmount += item.totalAmount;
  }

  if (
    this.subtotal !== subtotal ||
    this.discountAmount !== discountAmount ||
    this.taxableAmount !== taxableAmount ||
    this.taxAmount !== taxAmount ||
    this.totalAmount !== totalAmount
  ) {
    this.invalidate(
      "totalAmount",
      "Invoice totals do not match item totals."
    );
  }

  if (this.paidAmount > this.totalAmount) {
    this.invalidate(
      "paidAmount",
      "Paid amount cannot exceed invoice total."
    );
  }

  if (this.refundedAmount > this.paidAmount) {
    this.invalidate(
      "refundedAmount",
      "Refund cannot exceed paid amount."
    );
  }

  if (this.status === "VOID") {
    if (this.paidAmount > 0) {
      this.invalidate(
        "status",
        "An invoice with payments cannot be voided."
      );
    }

    if (!this.voidReason) {
      this.invalidate(
        "voidReason",
        "Void reason is required."
      );
    }

    return;
  }

  // Derive payment status from billing amounts.
  if (
    this.paidAmount > 0 &&
    this.refundedAmount === this.paidAmount
  ) {
    this.status = "REFUNDED";
  } else if (this.paidAmount === this.totalAmount) {
    this.status = "PAID";

    if (!this.paidAt) {
      this.paidAt = new Date();
    }
  } else if (this.paidAmount > 0) {
    this.status = "PARTIALLY_PAID";
  } else {
    this.status = "ISSUED";
  }
});

const Invoice: Model<IInvoice> =
  (models.Invoice as Model<IInvoice>) ||
  model<IInvoice>("Invoice", InvoiceSchema);

export default Invoice;

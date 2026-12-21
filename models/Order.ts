
import mongoose, {
  Schema,
  model,
  models,
  type Model,
  type HydratedDocument,
} from "mongoose";

import { randomBytes } from "crypto";

export const ORDER_STATUSES = [
  "PLACED",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
  "EXPIRED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface IOrder {
  orderNumber: string;

  userId: mongoose.Types.ObjectId;
  shopId: mongoose.Types.ObjectId;
  cartId: mongoose.Types.ObjectId;

  status: OrderStatus;

  estimatedSubtotal: number;
  estimatedDiscount: number;
  estimatedTax: number;
  estimatedTotal: number;

  finalSubtotal: number | null;
  finalDiscount: number | null;
  finalTax: number | null;
  finalTotal: number | null;

  currency: "INR";

  customerNote?: string;
  shopkeeperNote?: string;
  cancellationReason?: string;

  pickupScheduledAt?: Date | null;
  pickupExpiresAt?: Date | null;

  placedAt: Date;
  confirmedAt?: Date | null;
  preparingAt?: Date | null;
  readyAt?: Date | null;
  completedAt?: Date | null;
  cancelledAt?: Date | null;
  rejectedAt?: Date | null;
  expiredAt?: Date | null;

  createdAt?: Date;
  updatedAt?: Date;
}

export type OrderDocument = HydratedDocument<IOrder>;

function generateOrderNumber(): string {
  const date = new Date()
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, "");

  const random = randomBytes(5)
    .toString("hex")
    .toUpperCase();

  return `QK-${date}-${random}`;
}

const OrderSchema = new Schema<IOrder>(
  {
    orderNumber: {
      type: String,
      required: true,
      immutable: true,
      default: generateOrderNumber,
      uppercase: true,
      trim: true,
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

    cartId: {
      type: Schema.Types.ObjectId,
      ref: "ShoppingCart",
      required: true,
      immutable: true,
    },

    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: "PLACED",
      required: true,
    },

    // Estimated amount at checkout.

    estimatedSubtotal: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },

    estimatedDiscount: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    estimatedTax: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    estimatedTotal: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },

    // Final amount after the shopkeeper prepares the order.

    finalSubtotal: {
      type: Number,
      default: null,
      min: 0,
      validate: Number.isSafeInteger,
    },

    finalDiscount: {
      type: Number,
      default: null,
      min: 0,
      validate: Number.isSafeInteger,
    },

    finalTax: {
      type: Number,
      default: null,
      min: 0,
      validate: Number.isSafeInteger,
    },

    finalTotal: {
      type: Number,
      default: null,
      min: 0,
      validate: Number.isSafeInteger,
    },

    currency: {
      type: String,
      enum: ["INR"],
      default: "INR",
    },

    customerNote: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    shopkeeperNote: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    pickupScheduledAt: {
      type: Date,
      default: null,
    },

    pickupExpiresAt: {
      type: Date,
      default: null,
    },

    placedAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },

    confirmedAt: {
      type: Date,
      default: null,
    },

    preparingAt: {
      type: Date,
      default: null,
    },

    readyAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    rejectedAt: {
      type: Date,
      default: null,
    },

    expiredAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "orders",
    optimisticConcurrency: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Globally unique order number.
OrderSchema.index(
  { orderNumber: 1 },
  { unique: true }
);

// Prevent a cart from generating multiple orders.
OrderSchema.index(
  { cartId: 1 },
  { unique: true }
);

// Customer order history.
OrderSchema.index({
  userId: 1,
  status: 1,
  createdAt: -1,
});

// Shopkeeper order dashboard.
OrderSchema.index({
  shopId: 1,
  status: 1,
  createdAt: -1,
});

// Find orders awaiting pickup or expiration.
OrderSchema.index({
  status: 1,
  pickupExpiresAt: 1,
});

// Associated order items.
OrderSchema.virtual("items", {
  ref: "OrderItem",
  localField: "_id",
  foreignField: "orderId",
});

// Associated invoice.
OrderSchema.virtual("invoice", {
  ref: "Invoice",
  localField: "_id",
  foreignField: "orderId",
  justOne: true,
});

// Associated payments.
OrderSchema.virtual("payments", {
  ref: "Payment",
  localField: "_id",
  foreignField: "orderId",
});

// Amount payable.
OrderSchema.virtual("payableAmount").get(
  function (this: OrderDocument): number {
    return this.finalTotal ?? this.estimatedTotal;
  }
);

// Difference between estimated and final amount.
OrderSchema.virtual("priceDifference").get(
  function (this: OrderDocument): number | null {
    if (this.finalTotal == null) {
      return null;
    }

    return this.finalTotal - this.estimatedTotal;
  }
);

// Cross-field validation.
OrderSchema.pre("validate", function () {
  const expectedTotal =
    this.estimatedSubtotal -
    this.estimatedDiscount +
    this.estimatedTax;

  if (this.estimatedDiscount > this.estimatedSubtotal) {
    this.invalidate(
      "estimatedDiscount",
      "Discount cannot exceed subtotal."
    );
  }

  if (this.estimatedTotal !== expectedTotal) {
    this.invalidate(
      "estimatedTotal",
      "Estimated total does not match the calculated amount."
    );
  }

  const finalValues = [
    this.finalSubtotal,
    this.finalDiscount,
    this.finalTax,
    this.finalTotal,
  ];

  if (finalValues.some((value) => value != null)) {
    if (
      this.finalSubtotal == null ||
      this.finalDiscount == null ||
      this.finalTax == null ||
      this.finalTotal == null
    ) {
      this.invalidate(
        "finalTotal",
        "All final billing fields must be provided."
      );
    } else {
      const expectedFinalTotal =
        this.finalSubtotal -
        this.finalDiscount +
        this.finalTax;

      if (this.finalDiscount > this.finalSubtotal) {
        this.invalidate(
          "finalDiscount",
          "Final discount cannot exceed subtotal."
        );
      }

      if (this.finalTotal !== expectedFinalTotal) {
        this.invalidate(
          "finalTotal",
          "Final total does not match the calculated amount."
        );
      }
    }
  }

  if (
    this.pickupScheduledAt &&
    this.pickupExpiresAt &&
    this.pickupExpiresAt <= this.pickupScheduledAt
  ) {
    this.invalidate(
      "pickupExpiresAt",
      "Pickup expiration must be after scheduled pickup."
    );
  }

  if (
    ["READY_FOR_PICKUP", "COMPLETED"].includes(this.status) &&
    this.finalTotal == null
  ) {
    this.invalidate(
      "finalTotal",
      "Final billing is required before pickup."
    );
  }
});

const Order: Model<IOrder> =
  (models.Order as Model<IOrder>) ||
  model<IOrder>("Order", OrderSchema);

export default Order;

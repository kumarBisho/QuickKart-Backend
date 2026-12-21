
import mongoose, {
  Schema,
  model,
  models,
  type Model,
  type HydratedDocument,
} from "mongoose";
import { ORDER_ITEM_STATUSES } from "../enums/OrderItemStatus";
import {
  DISCRETE_PRODUCT_UNITS,
  PRODUCT_UNITS,
} from "../enums/ProductUnit";

export type ProductUnit = (typeof PRODUCT_UNITS)[number];
export type OrderItemStatus = (typeof ORDER_ITEM_STATUSES)[number];

export interface IOrderItem {
  orderId: mongoose.Types.ObjectId;
  productId: mongoose.Types.ObjectId;

  // Product snapshots.
  productName: string;
  sku: string;
  unit: ProductUnit;
  imageUrl?: string;

  // Quantity information.
  requestedQuantity: number;
  packedQuantity: number | null;

  // Price snapshots in paise.
  unitPrice: number;
  discountPrice: number | null;

  status: OrderItemStatus;

  customerNote?: string;
  shopkeeperNote?: string;

  packedAt?: Date | null;

  createdAt?: Date;
  updatedAt?: Date;
}

export type OrderItemDocument =
  HydratedDocument<IOrderItem>;

const OrderItemSchema = new Schema<IOrderItem>(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      immutable: true,
      index: true,
    },

    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      immutable: true,
      index: true,
    },

    // Product snapshots.

    productName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
      immutable: true,
    },

    sku: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      immutable: true,
    },

    unit: {
      type: String,
      enum: PRODUCT_UNITS,
      required: true,
      immutable: true,
    },

    imageUrl: {
      type: String,
      trim: true,
      immutable: true,
    },

    // Quantity information.

    requestedQuantity: {
      type: Number,
      required: true,
      min: 0.001,
      immutable: true,
    },

    packedQuantity: {
      type: Number,
      default: null,
      min: 0,
    },

    // Price information.

    unitPrice: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
      immutable: true,
    },

    discountPrice: {
      type: Number,
      default: null,
      min: 0,
      validate: Number.isSafeInteger,
      immutable: true,
    },

    status: {
      type: String,
      enum: ORDER_ITEM_STATUSES,
      default: "PENDING",
      required: true,
    },

    customerNote: {
      type: String,
      trim: true,
      maxlength: 250,
    },

    shopkeeperNote: {
      type: String,
      trim: true,
      maxlength: 250,
    },

    packedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "order_items",
    optimisticConcurrency: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Prevent duplicate products in the same order.
OrderItemSchema.index(
  { orderId: 1, productId: 1 },
  { unique: true }
);

// Retrieve items by packing status.
OrderItemSchema.index({
  orderId: 1,
  status: 1,
});

// Effective selling price.
OrderItemSchema.virtual("effectivePrice").get(
  function (this: OrderItemDocument): number {
    return this.discountPrice ?? this.unitPrice;
  }
);

// Estimated subtotal before discount.
OrderItemSchema.virtual("estimatedOriginalSubtotal").get(
  function (this: OrderItemDocument): number {
    return Math.round(
      this.requestedQuantity * this.unitPrice
    );
  }
);

// Estimated subtotal after discount.
OrderItemSchema.virtual("estimatedSubtotal").get(
  function (this: OrderItemDocument): number {
    const price = this.discountPrice ?? this.unitPrice;

    return Math.round(
      this.requestedQuantity * price
    );
  }
);

// Final subtotal before discount.
OrderItemSchema.virtual("finalOriginalSubtotal").get(
  function (this: OrderItemDocument): number | null {
    if (this.packedQuantity == null) {
      return null;
    }

    return Math.round(
      this.packedQuantity * this.unitPrice
    );
  }
);

// Final subtotal after discount.
OrderItemSchema.virtual("finalSubtotal").get(
  function (this: OrderItemDocument): number | null {
    if (this.packedQuantity == null) {
      return null;
    }

    const price = this.discountPrice ?? this.unitPrice;

    return Math.round(
      this.packedQuantity * price
    );
  }
);

// Difference between requested and packed quantity.
OrderItemSchema.virtual("quantityDifference").get(
  function (this: OrderItemDocument): number | null {
    if (this.packedQuantity == null) {
      return null;
    }

    return this.requestedQuantity - this.packedQuantity;
  }
);

// Estimated discount amount.
OrderItemSchema.virtual("estimatedDiscountAmount").get(
  function (this: OrderItemDocument): number {
    const price = this.discountPrice ?? this.unitPrice;

    return (
      Math.round(this.requestedQuantity * this.unitPrice) -
      Math.round(this.requestedQuantity * price)
    );
  }
);

// Final discount amount.
OrderItemSchema.virtual("finalDiscountAmount").get(
  function (this: OrderItemDocument): number | null {
    if (this.packedQuantity == null) {
      return null;
    }

    const price = this.discountPrice ?? this.unitPrice;

    return (
      Math.round(this.packedQuantity * this.unitPrice) -
      Math.round(this.packedQuantity * price)
    );
  }
);

// Cross-field validation and packing status.
OrderItemSchema.pre("validate", function () {
  if (
    this.discountPrice != null &&
    this.discountPrice >= this.unitPrice
  ) {
    this.invalidate(
      "discountPrice",
      "Discount price must be lower than unit price."
    );
  }

  if (
    this.packedQuantity != null &&
    this.packedQuantity > this.requestedQuantity
  ) {
    this.invalidate(
      "packedQuantity",
      "Packed quantity cannot exceed requested quantity."
    );
  }

  // Whole-number quantities for discrete products.
  if (DISCRETE_PRODUCT_UNITS.has(this.unit)) {
    if (!Number.isSafeInteger(this.requestedQuantity)) {
      this.invalidate(
        "requestedQuantity",
        "Quantity must be a whole number."
      );
    }

    if (
      this.packedQuantity != null &&
      !Number.isSafeInteger(this.packedQuantity)
    ) {
      this.invalidate(
        "packedQuantity",
        "Packed quantity must be a whole number."
      );
    }
  }

  // Automatically determine packing status.
  if (this.packedQuantity == null) {
    this.status = "PENDING";
    this.packedAt = null;
  } else {
    if (this.packedQuantity === 0) {
      this.status = "UNAVAILABLE";
    } else if (
      this.packedQuantity < this.requestedQuantity
    ) {
      this.status = "PARTIALLY_PACKED";
    } else {
      this.status = "PACKED";
    }

    if (this.isModified("packedQuantity") || !this.packedAt) {
      this.packedAt = new Date();
    }
  }
});

const OrderItem: Model<IOrderItem> =
  (models.OrderItem as Model<IOrderItem>) ||
  model<IOrderItem>("OrderItem", OrderItemSchema);

export default OrderItem;

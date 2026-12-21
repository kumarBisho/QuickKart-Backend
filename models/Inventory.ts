
import mongoose, { Schema, model, models } from "mongoose";

export interface IInventory {
  shopId: mongoose.Types.ObjectId;
  productId: mongoose.Types.ObjectId;
  availableQuantity: number;
  reservedQuantity: number;
  lowStockThreshold: number;
  lastRestockedAt?: Date;
  lastStockUpdatedAt: Date;
  isActive: boolean;
}

const InventorySchema = new Schema<IInventory>(
  {
    shopId: {
      type: Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
      index: true,
    },

    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },

    availableQuantity: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },

    reservedQuantity: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },

    lowStockThreshold: {
      type: Number,
      default: 5,
      min: 0,
    },

    lastRestockedAt: {
      type: Date,
      default: null,
    },

    lastStockUpdatedAt: {
      type: Date,
      default: Date.now,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: "inventory",
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// One inventory record per product per shop.
InventorySchema.index(
  { shopId: 1, productId: 1 },
  { unique: true }
);

// Shop inventory filtering.
InventorySchema.index({
  shopId: 1,
  isActive: 1,
  availableQuantity: 1,
});

// Total physical stock.
InventorySchema.virtual("totalQuantity").get(function () {
  return this.availableQuantity + this.reservedQuantity;
});

// Low-stock indicator.
InventorySchema.virtual("isLowStock").get(function () {
  return this.availableQuantity <= this.lowStockThreshold;
});

// Out-of-stock indicator.
InventorySchema.virtual("isOutOfStock").get(function () {
  return this.availableQuantity === 0;
});

const Inventory =
  models.Inventory ||
  model<IInventory>("Inventory", InventorySchema);

export default Inventory;

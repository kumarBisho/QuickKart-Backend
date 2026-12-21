
import mongoose, { Schema, model, models } from "mongoose";
import { CART_STATUSES } from "../enums/CartStatus";

export type CartStatus = (typeof CART_STATUSES)[number];

export interface IShoppingCart {
  userId: mongoose.Types.ObjectId;
  shopId: mongoose.Types.ObjectId;
  status: CartStatus;
  customerNote?: string;
  lastActivityAt: Date;
  expiresAt?: Date | null;
  convertedAt?: Date | null;
}

const ShoppingCartSchema = new Schema<IShoppingCart>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    shopId: {
      type: Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
      index: true,
    },

    status: {
      type: String,
      enum: CART_STATUSES,
      default: "ACTIVE",
      required: true,
    },

    customerNote: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    lastActivityAt: {
      type: Date,
      default: Date.now,
    },

    expiresAt: {
      type: Date,
      default: null,
    },

    convertedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "shopping_carts",
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Allow only one active cart per customer per shop.
ShoppingCartSchema.index(
  { userId: 1, shopId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: "ACTIVE",
    },
  }
);

// Retrieve customer carts efficiently.
ShoppingCartSchema.index({
  userId: 1,
  status: 1,
  updatedAt: -1,
});

// Find expired active carts.
ShoppingCartSchema.index({
  status: 1,
  expiresAt: 1,
});

// Retrieve associated cart items.
ShoppingCartSchema.virtual("items", {
  ref: "CartItem",
  localField: "_id",
  foreignField: "cartId",
});

const ShoppingCart =
  models.ShoppingCart ||
  model<IShoppingCart>("ShoppingCart", ShoppingCartSchema);

export default ShoppingCart;

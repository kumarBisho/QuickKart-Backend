
import mongoose, {
  Schema,
  model,
  models,
  Model,
  HydratedDocument,
} from "mongoose";

export interface ICartItem {
  cartId: mongoose.Types.ObjectId;
  productId: mongoose.Types.ObjectId;
  quantity: number;
  unitPrice: number;
  discountPrice?: number | null;
  customerNote?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type CartItemDocument = HydratedDocument<ICartItem>;

const CartItemSchema = new Schema<ICartItem>(
  {
    cartId: {
      type: Schema.Types.ObjectId,
      ref: "ShoppingCart",
      required: true,
      index: true,
    },

    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },

    quantity: {
      type: Number,
      required: true,
      default: 1,
      min: 0.001,
    },

    unitPrice: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },

    discountPrice: {
    type: Number,
    default: null,
    min: 0,
    validate: {
        validator: (value: number | null): boolean => {
        return value == null || Number.isSafeInteger(value);
        },
        message: "Discount price must be a valid integer.",
    },
    },

    customerNote: {
      type: String,
      trim: true,
      maxlength: 250,
    },
  },
  {
    timestamps: true,
    collection: "cart_items",
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Prevent duplicate products in the same cart.
CartItemSchema.index(
  { cartId: 1, productId: 1 },
  { unique: true }
);

// Effective selling price.
CartItemSchema.virtual("effectivePrice").get(
  function (this: CartItemDocument): number {
    return this.discountPrice ?? this.unitPrice;
  }
);

// Original subtotal.
CartItemSchema.virtual("originalSubtotal").get(
  function (this: CartItemDocument): number {
    return Math.round(this.quantity * this.unitPrice);
  }
);

// Final subtotal.
CartItemSchema.virtual("subtotal").get(
  function (this: CartItemDocument): number {
    const price = this.discountPrice ?? this.unitPrice;

    return Math.round(this.quantity * price);
  }
);

// Total discount.
CartItemSchema.virtual("discountAmount").get(
  function (this: CartItemDocument): number {
    const price = this.discountPrice ?? this.unitPrice;

    return (
      Math.round(this.quantity * this.unitPrice) -
      Math.round(this.quantity * price)
    );
  }
);

const CartItem: Model<ICartItem> =
  (models.CartItem as Model<ICartItem>) ||
  model<ICartItem>("CartItem", CartItemSchema);

export default CartItem;

import mongoose, { Schema, model, models } from "mongoose";
import { PRODUCT_UNITS } from "../enums/ProductUnit";

export interface IProduct {
  shopId: mongoose.Types.ObjectId;
  categoryId: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  sku: string;
  description?: string;
  price: number;
  discountPrice?: number | null;
  unit: (typeof PRODUCT_UNITS)[number];
  images: string[];
  isAvailable: boolean;
  isActive: boolean;
}

const ProductSchema = new Schema<IProduct>(
    {
        shopId: {
      type: Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
      index: true,
    },

    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "ProductCategory",
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 170,
    },

    sku: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 50,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 2000,
    },

    price: {
      type: Number,
      required: true,
      min: 0,
    },

    discountPrice: {
      type: Number,
      default: null,
      min: 0,
      validate: {
        validator: function (value) {
          const price =
            this instanceof mongoose.Query ? this.get("price") : this.price;
          return value == null || (typeof price === "number" && value < price);
        },
        message: "Discount price must be lower than regular price.",
      },
    },

    unit: {
      type: String,
      enum: PRODUCT_UNITS,
      default: "PIECE",
      required: true,
    },

    images: {
      type: [String],
      default: [],
      validate: {
        validator: (images: string[]) => images.length <= 10,
        message: "A product can have a maximum of 10 images.",
      },
    },

    isAvailable: {
      type: Boolean,
      default: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
    },
    {
    timestamps: true,
    collection: "products",
    }
);

// SKU must be unique within a shop.
ProductSchema.index(
  { shopId: 1, sku: 1 },
  { unique: true }
);

// Product slug must be unique within a shop.
ProductSchema.index(
  { shopId: 1, slug: 1 },
  { unique: true }
);

// Efficient shop and category filtering.
ProductSchema.index({
  shopId: 1,
  categoryId: 1,
  isActive: 1,
  isAvailable: 1,
});

const Product =
  models.Product ||
  model<IProduct>("Product", ProductSchema);

export default Product;
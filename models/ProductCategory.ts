import mongoose, { Schema, model, models } from "mongoose";

export interface IProductCategory {
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  parentId?: mongoose.Types.ObjectId | null;
  shopId?: mongoose.Types.ObjectId | null;
  isActive: boolean;
  displayOrder: number;
}

const ProductCategorySchema = new Schema<IProductCategory>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 120,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    imageUrl: {
      type: String,
      trim: true,
    },

    // Parent category for nested categories.
    parentId: {
      type: Schema.Types.ObjectId,
      ref: "ProductCategory",
      default: null,
      index: true,
    },

    // Null means this is a global category.
    shopId: {
      type: Schema.Types.ObjectId,
      ref: "Shop",
      default: null,
      index: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    displayOrder: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    collection: "product_categories",
  }
);

// Prevent duplicate slugs within the same shop and parent category.
// Global categories use shopId: null.
ProductCategorySchema.index(
  { shopId: 1, parentId: 1, slug: 1 },
  { unique: true }
);

ProductCategorySchema.index({
  shopId: 1,
  isActive: 1,
  displayOrder: 1,
});

const ProductCategory =
  models.ProductCategory ||
  model<IProductCategory>("ProductCategory", ProductCategorySchema);

export default ProductCategory;
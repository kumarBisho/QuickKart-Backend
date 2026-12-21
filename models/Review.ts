
import mongoose, {
  Schema,
  model,
  models,
  type Model,
  type HydratedDocument,
} from "mongoose";
import {
  REVIEW_STATUSES,
  REVIEW_STATUSES_REQUIRING_REASON,
} from "../enums/ReviewStatus";

export { REVIEW_STATUSES };
export type ReviewStatus =
  (typeof REVIEW_STATUSES)[number];

export interface IShopkeeperResponse {
  respondedBy: mongoose.Types.ObjectId;
  message: string;
  respondedAt: Date;
  updatedAt?: Date;
}

export interface IReview {
  userId: mongoose.Types.ObjectId;
  shopId: mongoose.Types.ObjectId;
  orderId: mongoose.Types.ObjectId;

  // Overall shop rating.
  rating: number;

  // Optional detailed ratings.
  productQualityRating?: number;
  packingQualityRating?: number;
  pickupExperienceRating?: number;
  customerServiceRating?: number;

  title?: string;
  comment?: string;

  images: string[];

  isVerifiedPurchase: boolean;

  status: ReviewStatus;

  // Shopkeeper response.
  shopkeeperResponse?: IShopkeeperResponse | null;

  // Moderation information.
  moderatedBy?: mongoose.Types.ObjectId | null;
  moderatedAt?: Date | null;
  moderationReason?: string;

  isEdited: boolean;
  editedAt?: Date | null;

  createdAt?: Date;
  updatedAt?: Date;
}

export type ReviewDocument =
  HydratedDocument<IReview>;

const ratingField = {
  type: Number,
  min: 1,
  max: 5,
  validate: Number.isSafeInteger,
};

const ShopkeeperResponseSchema =
  new Schema<IShopkeeperResponse>(
    {
      respondedBy: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },

      message: {
        type: String,
        required: true,
        trim: true,
        maxlength: 1000,
      },

      respondedAt: {
        type: Date,
        default: Date.now,
        required: true,
      },

      updatedAt: {
        type: Date,
      },
    },
    {
      _id: false,
    }
  );

const ReviewSchema = new Schema<IReview>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    shopId: {
      type: Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
      immutable: true,
    },

    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      immutable: true,
    },

    rating: {
      ...ratingField,
      required: true,
    },

    productQualityRating: {
      ...ratingField,
    },

    packingQualityRating: {
      ...ratingField,
    },

    pickupExperienceRating: {
      ...ratingField,
    },

    customerServiceRating: {
      ...ratingField,
    },

    title: {
      type: String,
      trim: true,
      maxlength: 150,
    },

    comment: {
      type: String,
      trim: true,
      maxlength: 2000,
    },

    images: {
      type: [String],
      default: [],
      validate: {
        validator: (images: string[]): boolean => {
          return images.length <= 5;
        },
        message: "A maximum of 5 images is allowed.",
      },
    },

    isVerifiedPurchase: {
      type: Boolean,
      default: false,
      immutable: true,
    },

    status: {
      type: String,
      enum: REVIEW_STATUSES,
      default: "PENDING",
      required: true,
    },

    shopkeeperResponse: {
      type: ShopkeeperResponseSchema,
      default: null,
    },

    moderatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    moderatedAt: {
      type: Date,
      default: null,
    },

    moderationReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    isEdited: {
      type: Boolean,
      default: false,
    },

    editedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "reviews",
    optimisticConcurrency: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Only one review per completed order.
ReviewSchema.index(
  { orderId: 1 },
  { unique: true }
);

// Public shop reviews.
ReviewSchema.index({
  shopId: 1,
  status: 1,
  createdAt: -1,
});

// Customer review history.
ReviewSchema.index({
  userId: 1,
  createdAt: -1,
});

// Rating-based filtering and aggregation.
ReviewSchema.index({
  shopId: 1,
  status: 1,
  rating: 1,
});

// Admin moderation dashboard.
ReviewSchema.index({
  status: 1,
  createdAt: -1,
});

// Average of optional detailed ratings.
ReviewSchema.virtual("averageDetailedRating").get(
  function (this: ReviewDocument): number | null {
    const ratings = [
      this.productQualityRating,
      this.packingQualityRating,
      this.pickupExperienceRating,
      this.customerServiceRating,
    ].filter(
      (rating): rating is number =>
        typeof rating === "number"
    );

    if (ratings.length === 0) {
      return null;
    }

    const total = ratings.reduce(
      (sum, rating) => sum + rating,
      0
    );

    return Math.round(
      (total / ratings.length) * 10
    ) / 10;
  }
);

// Whether the shopkeeper has responded.
ReviewSchema.virtual("hasShopkeeperResponse").get(
  function (this: ReviewDocument): boolean {
    return this.shopkeeperResponse != null;
  }
);

// Cross-field validation.
ReviewSchema.pre("validate", function () {
  if (!this.isVerifiedPurchase) {
    this.invalidate(
      "isVerifiedPurchase",
      "Only verified customers can submit reviews."
    );
  }

  if (
    REVIEW_STATUSES_REQUIRING_REASON.has(this.status) &&
    !this.moderationReason
  ) {
    this.invalidate(
      "moderationReason",
      "Moderation reason is required."
    );
  }

  if (this.isEdited && !this.editedAt) {
    this.editedAt = new Date();
  }
});

const Review: Model<IReview> =
  (models.Review as Model<IReview>) ||
  model<IReview>("Review", ReviewSchema);

export default Review;

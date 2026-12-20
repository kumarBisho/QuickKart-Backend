import { Schema, model, models } from "mongoose";
import { DAYS_OF_WEEK } from "../enums/DayOfWeek";
import { SHOP_LOCATION_TYPES } from "../enums/ShopLocationType";
import { SHOP_STATUSES } from "../enums/ShopStatus";

const ShopSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 1000,
    },

    // Shop owner reference
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    phone: {
      type: String,
      trim: true,
    },

    email: {
      type: String,
      lowercase: true,
      trim: true,
    },

    address: {
      addressLine: {
        type: String,
        required: true,
      },

      city: {
        type: String,
        required: true,
        index: true,
      },

      state: {
        type: String,
        required: true,
      },

      postalCode: {
        type: String,
        required: true,
      },

      location: {
        type: {
          type: String,
          enum: SHOP_LOCATION_TYPES,
          default: "Point",
        },
        coordinates: {
          type: [Number],
          validate: {
            validator: (value: number[]) =>
              value.length === 2 &&
              value.every(Number.isFinite) &&
              value[0] >= -180 &&
              value[0] <= 180 &&
              value[1] >= -90 &&
              value[1] <= 90,
            message: "Coordinates must be [longitude, latitude]",
          },
        },
      },
    },

    status: {
      type: String,
      enum: SHOP_STATUSES,
      default: "PENDING",
      required: true,
    },

    isOpen: {
      type: Boolean,
      default: false,
    },

    openingHours: [
      {
        day: {
          type: String,
          enum: DAYS_OF_WEEK,
          required: true,
        },

        open: String,
        close: String,

        closed: {
          type: Boolean,
          default: false,
        },
      },
    ],
  },
  {
    timestamps: true,
    collection: "shops",
  }
);

// GeoJSON index for nearby shop searches
ShopSchema.index({
  "address.location": "2dsphere",
});

// Search shops belonging to an owner
ShopSchema.index({ ownerId: 1, status: 1 });

const Shop = models.Shop || model("Shop", ShopSchema);

export default Shop;
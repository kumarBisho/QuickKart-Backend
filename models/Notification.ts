
import mongoose, {
  Schema,
  model,
  models,
  type Model,
  type HydratedDocument,
} from "mongoose";

import { NOTIFICATION_CHANNELS } from "../enums/NotificationChannel";
import { NOTIFICATION_PRIORITIES } from "../enums/NotificationPriority";
import { NOTIFICATION_STATUSES } from "../enums/NotificationStatus";
import { NOTIFICATION_TYPES } from "../enums/NotificationType";

export type NotificationType =
  (typeof NOTIFICATION_TYPES)[number];

export type NotificationChannel =
  (typeof NOTIFICATION_CHANNELS)[number];
export type NotificationStatus =
  (typeof NOTIFICATION_STATUSES)[number];
export type NotificationPriority =
  (typeof NOTIFICATION_PRIORITIES)[number];

export { NOTIFICATION_TYPES };

export interface INotification {
  // Notification recipient.
  userId: mongoose.Types.ObjectId;

  // Optional related entities.
  orderId?: mongoose.Types.ObjectId | null;
  shopId?: mongoose.Types.ObjectId | null;
  productId?: mongoose.Types.ObjectId | null;
  invoiceId?: mongoose.Types.ObjectId | null;
  paymentId?: mongoose.Types.ObjectId | null;

  type: NotificationType;

  title: string;
  message: string;

  channel: NotificationChannel;
  status: NotificationStatus;
  priority: NotificationPriority;

  // Read status.
  isRead: boolean;
  readAt?: Date | null;

  // Navigation and additional information.
  actionUrl?: string;
  metadata?: Record<string, unknown>;

  // Prevent duplicate notifications.
  deduplicationKey?: string;

  // Scheduling and delivery.
  scheduledAt: Date;
  sentAt?: Date | null;
  deliveredAt?: Date | null;
  failedAt?: Date | null;

  retryCount: number;
  maxRetries: number;

  providerMessageId?: string;
  failureReason?: string;

  // Optional automatic deletion.
  expiresAt?: Date | null;

  createdAt?: Date;
  updatedAt?: Date;
}

export type NotificationDocument =
  HydratedDocument<INotification>;

const NotificationSchema =
  new Schema<INotification>(
    {
      userId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
        immutable: true,
      },

      orderId: {
        type: Schema.Types.ObjectId,
        ref: "Order",
        default: null,
      },

      shopId: {
        type: Schema.Types.ObjectId,
        ref: "Shop",
        default: null,
      },

      productId: {
        type: Schema.Types.ObjectId,
        ref: "Product",
        default: null,
      },

      invoiceId: {
        type: Schema.Types.ObjectId,
        ref: "Invoice",
        default: null,
      },

      paymentId: {
        type: Schema.Types.ObjectId,
        ref: "Payment",
        default: null,
      },

      type: {
        type: String,
        enum: NOTIFICATION_TYPES,
        required: true,
        immutable: true,
      },

      title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 150,
      },

      message: {
        type: String,
        required: true,
        trim: true,
        maxlength: 2000,
      },

      channel: {
        type: String,
        enum: NOTIFICATION_CHANNELS,
        default: "IN_APP",
        required: true,
        immutable: true,
      },

      status: {
        type: String,
        enum: NOTIFICATION_STATUSES,
        default: "PENDING",
        required: true,
      },

      priority: {
        type: String,
        enum: NOTIFICATION_PRIORITIES,
        default: "NORMAL",
      },

      isRead: {
        type: Boolean,
        default: false,
      },

      readAt: {
        type: Date,
        default: null,
      },

      actionUrl: {
        type: String,
        trim: true,
        maxlength: 500,
      },

      metadata: {
        type: Schema.Types.Mixed,
        default: () => ({}),
      },

      deduplicationKey: {
        type: String,
        trim: true,
        maxlength: 200,
        immutable: true,
      },

      scheduledAt: {
        type: Date,
        default: Date.now,
        required: true,
      },

      sentAt: {
        type: Date,
        default: null,
      },

      deliveredAt: {
        type: Date,
        default: null,
      },

      failedAt: {
        type: Date,
        default: null,
      },

      retryCount: {
        type: Number,
        default: 0,
        min: 0,
        validate: Number.isSafeInteger,
      },

      maxRetries: {
        type: Number,
        default: 3,
        min: 0,
        max: 10,
        validate: Number.isSafeInteger,
      },

      providerMessageId: {
        type: String,
        trim: true,
      },

      failureReason: {
        type: String,
        trim: true,
        maxlength: 500,
      },

      expiresAt: {
        type: Date,
        default: null,
      },
    },
    {
      timestamps: true,
      collection: "notifications",
      optimisticConcurrency: true,
      toJSON: { virtuals: true },
      toObject: { virtuals: true },
    }
  );

// User notification history.
NotificationSchema.index({
  userId: 1,
  channel: 1,
  createdAt: -1,
});

// Retrieve unread notifications.
NotificationSchema.index({
  userId: 1,
  channel: 1,
  isRead: 1,
  status: 1,
  createdAt: -1,
});

// Notification delivery queue.
NotificationSchema.index({
  status: 1,
  scheduledAt: 1,
});

// Order-related notifications.
NotificationSchema.index({
  orderId: 1,
  type: 1,
});

// Shop-related notifications.
NotificationSchema.index({
  shopId: 1,
  createdAt: -1,
});

// Prevent duplicate notifications per channel.
NotificationSchema.index(
  {
    userId: 1,
    channel: 1,
    deduplicationKey: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      deduplicationKey: { $type: "string" },
    },
  }
);

// Automatically delete expired notifications.
NotificationSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

// Whether a notification can be retried.
NotificationSchema.virtual("canRetry").get(
  function (this: NotificationDocument): boolean {
    return (
      this.status === "FAILED" &&
      this.retryCount < this.maxRetries &&
      (
        !this.expiresAt ||
        this.expiresAt.getTime() > Date.now()
      )
    );
  }
);

// Whether a notification has expired.
NotificationSchema.virtual("isExpired").get(
  function (this: NotificationDocument): boolean {
    if (!this.expiresAt) {
      return false;
    }

    return this.expiresAt.getTime() <= Date.now();
  }
);

// Cross-field validation.
NotificationSchema.pre("validate", function () {
  if (this.isRead) {
    if (!this.readAt) {
      this.readAt = new Date();
    }
  } else {
    this.readAt = null;
  }

  if (this.isRead && this.channel !== "IN_APP") {
    this.invalidate(
      "isRead",
      "Read status is supported only for in-app notifications."
    );
  }

  if (this.retryCount > this.maxRetries) {
    this.invalidate(
      "retryCount",
      "Maximum retry limit exceeded."
    );
  }

  if (
    this.expiresAt &&
    this.expiresAt <= this.scheduledAt
  ) {
    this.invalidate(
      "expiresAt",
      "Expiration must be after scheduled delivery."
    );
  }

  if (
    this.status === "SENT" ||
    this.status === "DELIVERED"
  ) {
    if (!this.sentAt) {
      this.sentAt = new Date();
    }
  }

  if (
    this.status === "DELIVERED" &&
    !this.deliveredAt
  ) {
    this.deliveredAt = new Date();
  }

  if (this.status === "FAILED") {
    if (!this.failedAt) {
      this.failedAt = new Date();
    }

    if (!this.failureReason) {
      this.invalidate(
        "failureReason",
        "Failure reason is required."
      );
    }
  }
});

const Notification: Model<INotification> =
  (models.Notification as Model<INotification>) ||
  model<INotification>(
    "Notification",
    NotificationSchema
  );

export default Notification;

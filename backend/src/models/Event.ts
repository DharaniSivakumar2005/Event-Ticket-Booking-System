import mongoose, { Document, Schema } from 'mongoose';

export const EVENT_CATEGORIES = [
  'concert',
  'conference',
  'sports',
  'theatre',
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export interface IEvent extends Document {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  date: Date;
  price: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

const eventSchema = new Schema<IEvent>(
  {
    eventCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 50,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    category: {
      type: String,
      enum: EVENT_CATEGORIES,
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    seatsAvailable: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'seatsAvailable must be a whole number',
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

eventSchema.index({ date: 1 });
eventSchema.index({ category: 1, price: 1 });

export const Event = mongoose.model<IEvent>('Event', eventSchema);

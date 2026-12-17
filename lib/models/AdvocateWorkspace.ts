import mongoose, { Document, Model, Schema } from 'mongoose';

/**
 * MongoDB Advocate Workspace schema tracking Advocate Workspace Sign-In credentials,
 * Bar Council link verification, and live 24x7 duty roster availability.
 */
export interface IAdvocateWorkspaceDocument extends Document {
  advocateId: string;
  userId: string;
  email: string;
  barCouncilId: string;
  availableNow: boolean;
  locationConsent: boolean;
  serviceAreaNote: string;
  signInCount: number;
  lastSignedInAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AdvocateWorkspaceSchema = new Schema<IAdvocateWorkspaceDocument>(
  {
    advocateId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    userId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    barCouncilId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 64,
      index: true,
    },
    availableNow: {
      type: Boolean,
      default: true,
    },
    locationConsent: {
      type: Boolean,
      default: true,
    },
    serviceAreaNote: {
      type: String,
      trim: true,
      default: 'Active via Advocate Workspace',
      maxlength: 160,
    },
    signInCount: {
      type: Number,
      default: 1,
      min: 0,
    },
    lastSignedInAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: 'advocate_workspaces',
  }
);

AdvocateWorkspaceSchema.index({ advocateId: 1, availableNow: 1 });

export const AdvocateWorkspaceModel: Model<IAdvocateWorkspaceDocument> =
  mongoose.models.AdvocateWorkspace ||
  mongoose.model<IAdvocateWorkspaceDocument>('AdvocateWorkspace', AdvocateWorkspaceSchema);

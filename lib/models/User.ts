import mongoose, { Document, Model, Schema } from 'mongoose';
import { UserRole } from '@/lib/validation';

/**
 * MongoDB User Document representing Client Accounts (create account / sign in),
 * Verified Advocates (`role: 'advocate'`), Operations Coordinators, and Admins.
 */
export interface IUserDocument extends Document {
  uid: string;
  displayName: string;
  email: string;
  passwordHash: string;
  preferredLanguage: string;
  role: UserRole;
  linkedAdvocateId: string;
  barCouncilId: string;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUserDocument>(
  {
    uid: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    displayName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    // Stored strictly as server-side `scrypt` salt:hash; never exposed to client responses
    passwordHash: {
      type: String,
      default: '',
    },
    preferredLanguage: {
      type: String,
      trim: true,
      default: 'English',
      maxlength: 40,
    },
    role: {
      type: String,
      enum: ['client', 'advocate', 'coordinator', 'admin'],
      default: 'client',
      index: true,
    },
    // Links a verified advocate account to their Bar Council panel profile ID (e.g., adv_01)
    linkedAdvocateId: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    barCouncilId: {
      type: String,
      trim: true,
      default: '',
      maxlength: 64,
    },
    lastLoginAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: 'users',
  }
);

UserSchema.index({ role: 1, barCouncilId: 1 });

export const UserModel: Model<IUserDocument> =
  mongoose.models.User || mongoose.model<IUserDocument>('User', UserSchema);

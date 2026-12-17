import mongoose, { Document, Model, Schema } from 'mongoose';
import {
  EMERGENCY_ISSUE_TYPES,
  EMERGENCY_STATUSES,
  EmergencyIssueType,
  EmergencyStatus,
} from '@/lib/legal-data';

export interface IEmergencyActivityLog {
  id: string;
  authorId: string;
  actorRole: 'client' | 'advocate' | 'operations';
  status: string;
  note: string;
  createdAt: string;
}

export interface IEmergencyMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'client' | 'advocate' | 'operations';
  body: string;
  createdAt: string;
}

/**
 * MongoDB EmergencyCase Document representing Urgent Legal Help submissions,
 * crypto-generated unique `caseRef`, 6-stage progression, activity logs, and case messages.
 */
export interface IEmergencyCaseDocument extends Document {
  caseRef: string;
  userId: string;
  issueType: EmergencyIssueType;
  applicantName: string;
  mobile: string;
  preferredLanguage: string;
  city: string;
  state: string;
  policeStation: string;
  natureOfEmergency: string;
  description: string;
  locationConsent: boolean;
  locationSummary: string;
  status: EmergencyStatus;
  assignedAdvocateId: string;
  assignedAdvocateName: string;
  callbackRequested: boolean;
  estimatedResponseWindow: string;
  activityLogs: IEmergencyActivityLog[];
  messages: IEmergencyMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const ActivityLogSubSchema = new Schema<IEmergencyActivityLog>(
  {
    id: { type: String, required: true },
    authorId: { type: String, required: true },
    actorRole: {
      type: String,
      enum: ['client', 'advocate', 'operations'],
      required: true,
    },
    status: { type: String, required: true, maxlength: 60 },
    note: { type: String, required: true, maxlength: 600 },
    createdAt: { type: String, required: true },
  },
  { _id: false }
);

const CaseMessageSubSchema = new Schema<IEmergencyMessage>(
  {
    id: { type: String, required: true },
    senderId: { type: String, required: true },
    senderName: { type: String, required: true, maxlength: 120 },
    senderRole: {
      type: String,
      enum: ['client', 'advocate', 'operations'],
      required: true,
    },
    body: { type: String, required: true, maxlength: 1500 },
    createdAt: { type: String, required: true },
  },
  { _id: false }
);

const EmergencyCaseSchema = new Schema<IEmergencyCaseDocument>(
  {
    // Unique crypto-backed Case Reference (e.g. LS-EMG-261216-K9X2M7PQ)
    caseRef: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 6,
      maxlength: 48,
      match: /^[a-zA-Z0-9_-]+$/,
    },
    userId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    issueType: {
      type: String,
      required: [true, 'Urgent legal issue type is required'],
      enum: EMERGENCY_ISSUE_TYPES,
      default: 'Police Station Assistance',
      index: true,
    },
    applicantName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    mobile: {
      type: String,
      required: [true, '10-digit Indian mobile number is required'],
      trim: true,
      maxlength: 20,
      validate: {
        validator: (value: string) => {
          const digits = value.replace(/\D/g, '');
          return digits.length >= 10 && digits.length <= 13;
        },
        message: 'Valid 10-digit Indian mobile number is required',
      },
    },
    preferredLanguage: {
      type: String,
      required: true,
      trim: true,
      default: 'English',
      maxlength: 40,
    },
    city: {
      type: String,
      required: [true, 'Current city is required'],
      trim: true,
      minlength: 2,
      maxlength: 80,
      index: true,
    },
    state: {
      type: String,
      required: [true, 'State / UT is required'],
      trim: true,
      minlength: 2,
      maxlength: 80,
      default: 'Delhi',
      index: true,
    },
    policeStation: {
      type: String,
      trim: true,
      default: '',
      maxlength: 160,
    },
    natureOfEmergency: {
      type: String,
      required: [true, 'Nature of emergency is required'],
      trim: true,
      minlength: 3,
      maxlength: 160,
    },
    description: {
      type: String,
      required: [true, 'Brief description of facts is required'],
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },
    locationConsent: {
      type: Boolean,
      default: false,
    },
    locationSummary: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
    status: {
      type: String,
      required: true,
      enum: EMERGENCY_STATUSES,
      default: 'REQUEST RECEIVED',
      index: true,
    },
    assignedAdvocateId: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    assignedAdvocateName: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
    callbackRequested: {
      type: Boolean,
      default: false,
    },
    estimatedResponseWindow: {
      type: String,
      trim: true,
      default: '',
      maxlength: 80,
    },
    activityLogs: {
      type: [ActivityLogSubSchema],
      default: [],
    },
    messages: {
      type: [CaseMessageSubSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    collection: 'emergency_cases',
  }
);

EmergencyCaseSchema.index({ userId: 1, createdAt: -1 });
EmergencyCaseSchema.index({ assignedAdvocateId: 1, status: 1, createdAt: -1 });

export const EmergencyCaseModel: Model<IEmergencyCaseDocument> =
  mongoose.models.EmergencyCase ||
  mongoose.model<IEmergencyCaseDocument>('EmergencyCase', EmergencyCaseSchema);

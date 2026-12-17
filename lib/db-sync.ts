import { ADVOCATES } from '@/lib/advocates-data';
import {
  getStore,
  persistStore,
  sortDescByCreatedAt,
  StoredAdvocateStatus,
  StoredEmergencyCase,
  StoredUser,
} from '@/lib/app-store';
import { EmergencyIssueType, EmergencyStatus } from '@/lib/legal-data';
import { AdvocateWorkspaceModel } from '@/lib/models/AdvocateWorkspace';
import {
  EmergencyCaseModel,
  IEmergencyCaseDocument,
} from '@/lib/models/EmergencyCase';
import { IUserDocument, UserModel } from '@/lib/models/User';
import { connectMongo } from '@/lib/mongodb';
import { generateCaseRef, VALID_ID_REGEX } from '@/lib/validation';

/**
 * Converts a Mongoose User document into the unified `StoredUser` shape used
 * across API routes and `server-auth.ts`.
 */
function mapMongoUser(doc: IUserDocument): StoredUser {
  return {
    uid: doc.uid,
    displayName: doc.displayName,
    email: doc.email,
    passwordHash: doc.passwordHash || '',
    preferredLanguage: doc.preferredLanguage || 'English',
    role: doc.role,
    linkedAdvocateId: doc.linkedAdvocateId || '',
    barCouncilId: doc.barCouncilId || '',
    createdAt: doc.createdAt ? doc.createdAt.toISOString() : new Date().toISOString(),
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : new Date().toISOString(),
  };
}

/**
 * Converts a Mongoose EmergencyCase document into the unified `StoredEmergencyCase` shape.
 */
function mapMongoEmergencyCase(doc: IEmergencyCaseDocument): StoredEmergencyCase {
  return {
    id: doc.caseRef,
    caseRef: doc.caseRef,
    userId: doc.userId,
    issueType: doc.issueType as EmergencyIssueType,
    applicantName: doc.applicantName,
    mobile: doc.mobile,
    city: doc.city,
    state: doc.state,
    policeStation: doc.policeStation || '',
    natureOfEmergency: doc.natureOfEmergency,
    description: doc.description,
    preferredLanguage: doc.preferredLanguage || 'English',
    locationConsent: Boolean(doc.locationConsent),
    locationSummary: doc.locationSummary || '',
    status: doc.status as EmergencyStatus,
    assignedAdvocateId: doc.assignedAdvocateId || '',
    assignedAdvocateName: doc.assignedAdvocateName || '',
    callbackRequested: Boolean(doc.callbackRequested),
    estimatedResponseWindow: doc.estimatedResponseWindow || '',
    activityLogs: Array.isArray(doc.activityLogs)
      ? doc.activityLogs.map((l) => ({
          id: l.id,
          authorId: l.authorId,
          actorRole: l.actorRole,
          status: l.status,
          note: l.note,
          createdAt: l.createdAt,
        }))
      : [],
    messages: Array.isArray(doc.messages)
      ? doc.messages.map((m) => ({
          id: m.id,
          senderId: m.senderId,
          senderName: m.senderName,
          senderRole: m.senderRole,
          body: m.body,
          createdAt: m.createdAt,
        }))
      : [],
    createdAt: doc.createdAt ? doc.createdAt.toISOString() : new Date().toISOString(),
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : new Date().toISOString(),
  };
}

/**
 * Looks up a user by email (case-insensitive) in MongoDB first when configured,
 * mirroring into the in-memory/file fallback store for consistent hybrid operation.
 */
export async function findStoredUserByEmail(email: string): Promise<StoredUser | undefined> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return undefined;

  const mongo = await connectMongo();
  if (mongo) {
    // Query with an exact string literal (no raw object from client) to prevent operator injection
    const doc = await UserModel.findOne({ email: normalized }).exec();
    if (!doc) return undefined;
    const mapped = mapMongoUser(doc);
    const store = getStore();
    store.users[mapped.uid] = mapped;
    return mapped;
  }

  const store = getStore();
  return Object.values(store.users).find(
    (u) => u.email.trim().toLowerCase() === normalized
  );
}

/**
 * Looks up a user by `uid` in MongoDB first when connected, falling back to `app-store.ts`
 * only when MongoDB is not configured/connected.
 */
export async function findStoredUserByUid(uid: string): Promise<StoredUser | undefined> {
  const cleanUid = uid.trim();
  if (!cleanUid || !VALID_ID_REGEX.test(cleanUid)) return undefined;

  const mongo = await connectMongo();
  if (mongo) {
    const doc = await UserModel.findOne({ uid: cleanUid }).exec();
    if (!doc) return undefined;
    const mapped = mapMongoUser(doc);
    const store = getStore();
    store.users[mapped.uid] = mapped;
    return mapped;
  }

  const store = getStore();
  return store.users[cleanUid];
}

/**
 * Persists a user account (create or update) to MongoDB (when connected)
 * and synchronizes the fallback server store.
 */
export async function saveStoredUser(user: StoredUser): Promise<StoredUser> {
  const mongo = await connectMongo();
  let savedUser = user;

  if (mongo) {
    const doc = await UserModel.findOneAndUpdate(
      { uid: user.uid },
      {
        $set: {
          uid: user.uid,
          displayName: user.displayName,
          email: user.email.trim().toLowerCase(),
          passwordHash: user.passwordHash,
          preferredLanguage: user.preferredLanguage || 'English',
          role: user.role,
          linkedAdvocateId: user.linkedAdvocateId || '',
          barCouncilId: user.barCouncilId || '',
          lastLoginAt: new Date(),
        },
      },
      { upsert: true, new: true, runValidators: true }
    ).exec();
    if (doc) {
      savedUser = mapMongoUser(doc);
    }
  }

  const store = getStore();
  store.users[savedUser.uid] = savedUser;
  persistStore();

  return savedUser;
}

/**
 * Lists all registered users (for Admin RBAC views) from MongoDB when connected,
 * or from the fallback store otherwise.
 */
export async function listAllStoredUsers(): Promise<StoredUser[]> {
  const store = getStore();
  const mongo = await connectMongo();
  if (mongo) {
    const docs = await UserModel.find({}).sort({ createdAt: -1 }).limit(100).exec();
    return docs.map((doc) => {
      const mapped = mapMongoUser(doc);
      store.users[mapped.uid] = mapped;
      return mapped;
    });
  }

  return Object.values(store.users);
}

/**
 * Records an Advocate Workspace sign-in in MongoDB (`advocate_workspaces`) and returns
 * the advocate's current duty status & workspace metadata.
 */
export async function recordAdvocateWorkspaceSignIn(user: StoredUser): Promise<{
  advocateId: string;
  barCouncilId: string;
  availableNow: boolean;
  locationConsent: boolean;
  serviceAreaNote: string;
  signInCount: number;
}> {
  const advocateId = user.linkedAdvocateId || ADVOCATES[0].id;
  const matchedProfile = ADVOCATES.find((a) => a.id === advocateId) || ADVOCATES[0];
  const barCouncilId = user.barCouncilId || matchedProfile.barCouncilId;

  const store = getStore();
  const existingStatus = store.advocateStatuses[advocateId];
  const defaultNote = `${matchedProfile.city} — ${matchedProfile.officeLocation}`;

  const mongo = await connectMongo();
  if (mongo) {
    const workspaceDoc = await AdvocateWorkspaceModel.findOneAndUpdate(
      { userId: user.uid },
      {
        $set: {
          advocateId,
          email: user.email.trim().toLowerCase(),
          barCouncilId,
          lastSignedInAt: new Date(),
        },
        $setOnInsert: {
          availableNow: existingStatus?.availableNow ?? matchedProfile.availableNow,
          locationConsent: existingStatus?.locationConsent ?? matchedProfile.locationConsent,
          serviceAreaNote: existingStatus?.serviceAreaNote || defaultNote,
        },
        $inc: { signInCount: 1 },
      },
      { upsert: true, new: true, runValidators: true }
    ).exec();

    if (workspaceDoc) {
      store.advocateStatuses[advocateId] = {
        advocateId,
        availableNow: workspaceDoc.availableNow,
        locationConsent: workspaceDoc.locationConsent,
        serviceAreaNote: workspaceDoc.serviceAreaNote,
        updatedAt: workspaceDoc.updatedAt.toISOString(),
      };
      persistStore();

      return {
        advocateId,
        barCouncilId: workspaceDoc.barCouncilId,
        availableNow: workspaceDoc.availableNow,
        locationConsent: workspaceDoc.locationConsent,
        serviceAreaNote: workspaceDoc.serviceAreaNote,
        signInCount: workspaceDoc.signInCount,
      };
    }
  }

  return {
    advocateId,
    barCouncilId,
    availableNow: existingStatus?.availableNow ?? matchedProfile.availableNow,
    locationConsent: existingStatus?.locationConsent ?? matchedProfile.locationConsent,
    serviceAreaNote: existingStatus?.serviceAreaNote || defaultNote,
    signInCount: 1,
  };
}

/**
 * Syncs advocate duty status toggles between the Advocate Workspace, Operations Control Room,
 * MongoDB (`advocate_workspaces`), and `app-store.ts`.
 */
export async function syncAdvocateWorkspaceDutyStatus(
  status: StoredAdvocateStatus
): Promise<void> {
  const store = getStore();
  store.advocateStatuses[status.advocateId] = status;
  persistStore();

  const mongo = await connectMongo();
  if (mongo) {
    await AdvocateWorkspaceModel.updateMany(
      { advocateId: status.advocateId },
      {
        $set: {
          availableNow: status.availableNow,
          locationConsent: status.locationConsent,
          serviceAreaNote: status.serviceAreaNote,
        },
      }
    ).exec();
  }
}

/**
 * Generates or validates a unique crypto-backed `caseRef`.
 *
 * When a client pre-generates a guest `caseRef` (e.g. in `EmergencyDesk.tsx`),
 * this checks both MongoDB and the fallback store so an existing case can never
 * be overwritten by a duplicate or colliding `caseRef`. If a collision occurs
 * (or no valid client ref was supplied), it generates fresh crypto IDs until unique.
 */
export async function allocateUniqueEmergencyCaseRef(
  requestedRef?: string
): Promise<string> {
  const store = getStore();
  const mongo = await connectMongo();

  const isTaken = async (candidate: string): Promise<boolean> => {
    if (store.emergencyCases[candidate]) return true;
    if (mongo) {
      const exists = await EmergencyCaseModel.exists({ caseRef: candidate });
      if (exists) return true;
    }
    return false;
  };

  const trimmed = typeof requestedRef === 'string' ? requestedRef.trim() : '';
  if (
    trimmed &&
    VALID_ID_REGEX.test(trimmed) &&
    trimmed.length >= 6 &&
    trimmed.length <= 48 &&
    !(await isTaken(trimmed))
  ) {
    return trimmed;
  }

  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateCaseRef('EMG');
    if (!(await isTaken(candidate))) {
      return candidate;
    }
  }

  // Fallback with 12-char crypto suffix (~32^12 space)
  return generateCaseRef('EMG', 12);
}

/**
 * Persists a new EmergencyCase to MongoDB (with duplicate-key retry protection)
 * and synchronizes it into `app-store.ts`.
 */
export async function createEmergencyCaseRecord(
  record: StoredEmergencyCase
): Promise<StoredEmergencyCase> {
  const mongo = await connectMongo();
  let finalRecord = record;

  if (mongo) {
    // Attempt insert; on rare E11000 duplicate-key race condition, allocate a new crypto ref and retry
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const created = await EmergencyCaseModel.create({
          caseRef: finalRecord.caseRef,
          userId: finalRecord.userId,
          issueType: finalRecord.issueType as EmergencyIssueType,
          applicantName: finalRecord.applicantName,
          mobile: finalRecord.mobile,
          preferredLanguage: finalRecord.preferredLanguage,
          city: finalRecord.city,
          state: finalRecord.state,
          policeStation: finalRecord.policeStation,
          natureOfEmergency: finalRecord.natureOfEmergency,
          description: finalRecord.description,
          locationConsent: finalRecord.locationConsent,
          locationSummary: finalRecord.locationSummary,
          status: finalRecord.status,
          assignedAdvocateId: finalRecord.assignedAdvocateId,
          assignedAdvocateName: finalRecord.assignedAdvocateName,
          callbackRequested: finalRecord.callbackRequested,
          estimatedResponseWindow: finalRecord.estimatedResponseWindow,
          activityLogs: finalRecord.activityLogs,
          messages: finalRecord.messages,
        });
        finalRecord = mapMongoEmergencyCase(created);
        break;
      } catch (err: unknown) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? (err as { code?: number }).code
            : undefined;
        if (code === 11000 && attempt < 2) {
          const freshRef = await allocateUniqueEmergencyCaseRef();
          finalRecord = { ...finalRecord, id: freshRef, caseRef: freshRef };
          continue;
        }
        throw err;
      }
    }
  }

  const store = getStore();
  store.emergencyCases[finalRecord.caseRef] = finalRecord;
  persistStore();
  return finalRecord;
}

/**
 * Fetches a single EmergencyCase by `caseRef` from MongoDB or fallback store.
 */
export async function findEmergencyCaseByRef(
  caseRef: string
): Promise<StoredEmergencyCase | undefined> {
  const cleanRef = caseRef.trim();
  if (!cleanRef || !VALID_ID_REGEX.test(cleanRef)) return undefined;

  const mongo = await connectMongo();
  if (mongo) {
    const doc = await EmergencyCaseModel.findOne({ caseRef: cleanRef }).exec();
    if (doc) {
      const mapped = mapMongoEmergencyCase(doc);
      const store = getStore();
      store.emergencyCases[mapped.caseRef] = mapped;
      return mapped;
    }
  }

  const store = getStore();
  return store.emergencyCases[cleanRef];
}

/**
 * Lists EmergencyCases filtered by caller scope (`all`, `assigned`, or owner `uid`).
 */
export async function listEmergencyCases(filter: {
  scope: 'all' | 'assigned' | 'mine';
  userId?: string;
  assignedAdvocateId?: string;
}): Promise<StoredEmergencyCase[]> {
  const mongo = await connectMongo();
  if (mongo) {
    const query: Record<string, string> = {};
    if (filter.scope === 'assigned') {
      query.assignedAdvocateId = filter.assignedAdvocateId || '__none__';
    } else if (filter.scope === 'mine') {
      query.userId = filter.userId || '__none__';
    }
    const docs = await EmergencyCaseModel.find(query)
      .sort({ createdAt: -1 })
      .limit(50)
      .exec();
    return docs.map(mapMongoEmergencyCase);
  }

  const store = getStore();
  const allCases = Object.values(store.emergencyCases);
  let filtered = allCases;
  if (filter.scope === 'assigned') {
    filtered = filter.assignedAdvocateId
      ? allCases.filter((c) => c.assignedAdvocateId === filter.assignedAdvocateId)
      : [];
  } else if (filter.scope === 'mine') {
    filtered = allCases.filter((c) => c.userId === filter.userId);
  }
  return sortDescByCreatedAt(filtered).slice(0, 50);
}

/**
 * Persists mutations on an existing EmergencyCase (callback request, new message,
 * or status/advocate assignment) to both MongoDB and `app-store.ts`.
 */
export async function updateEmergencyCaseRecord(
  updatedCase: StoredEmergencyCase
): Promise<StoredEmergencyCase> {
  const store = getStore();
  store.emergencyCases[updatedCase.caseRef] = updatedCase;
  persistStore();

  const mongo = await connectMongo();
  if (mongo) {
    const saved = await EmergencyCaseModel.findOneAndUpdate(
      { caseRef: updatedCase.caseRef },
      {
        $set: {
          status: updatedCase.status,
          assignedAdvocateId: updatedCase.assignedAdvocateId,
          assignedAdvocateName: updatedCase.assignedAdvocateName,
          callbackRequested: updatedCase.callbackRequested,
          estimatedResponseWindow: updatedCase.estimatedResponseWindow,
          activityLogs: updatedCase.activityLogs,
          messages: updatedCase.messages,
        },
      },
      { new: true, runValidators: true }
    ).exec();
    if (saved) {
      return mapMongoEmergencyCase(saved);
    }
  }

  return updatedCase;
}

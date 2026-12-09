# Security Specification — LEGAL SHIELD (Multi-Role, API & Automation)

## 1. Data Invariants & Role-Based Access Control (RBAC)
1. **Four-Tier Authoritative Roles**:
   - `client`: Default self-registered role on `/users/{userId}`. Strictly blocked from setting `role` to anything other than `'client'` at creation or modifying `role`/`linkedAdvocateId` on update.
   - `advocate`: Verified via `/verifiedAdvocates/{uid}` grant document (written strictly by `isAdmin()`). Can read/update only `emergencyCases`, `consultations`, and `documentRequests` assigned to their `advocateId`, plus their own `advocateStatuses/{advocateId}`.
   - `coordinator`: Verified via `/coordinators/{uid}` grant document (written strictly by `isAdmin()`). Can view and triage `emergencyCases`, `consultations`, `documentRequests`, `advocateStatuses`, `automationRules` (read-only), and record `automationLogs`. Cannot modify RBAC grants (`/admins`, `/coordinators`, `/verifiedAdvocates`, `/users.role`) or `/apiWebhooks`.
   - `admin`: Bootstrapped email `legalshieldoffice24x7@gmail.com` (with `email_verified == true`) or `/admins/{uid}` grant. Full RBAC administration, Bar Council approval, automation rule configuration, and webhook management.
2. **PII & Profile Isolation**: `users/{userId}` contains sensitive PII (`email`, `phone`, `city`, `state`) and can ONLY be read or written by the authenticated verified owner (`request.auth.uid == userId`) or a verified Operations Admin.
3. **Case Ownership & Master Gate**: `emergencyCases/{caseId}` subcollections (`activityLogs`, `messages`) verify parent case existence and allow creation/reads strictly by case owner, assigned verified advocate, coordinator, or admin.
4. **Automation & Webhook Integrity**: `automationLogs` are append-only (`allow update, delete: if false`) with `triggeredByUid == request.auth.uid` and `createdAt == request.time`. `apiWebhooks` are strictly Admin-only and enforce `https://` URL strings `<= 320` chars, plus backend SSRF IP/loopback filtering before outbound delivery.
5. **Temporal & Structural Integrity**: `createdAt` and `updatedAt` equal `request.time`. All IDs match `^[a-zA-Z0-9_\\-]+$` with length `<= 128`. All strings and arrays have bounded `.size()` constraints.
6. **Pre-Portal Event Sessions & Attendee Isolation**: `eventSessions/{sessionId}` are writable strictly by `isCoordinator()` / `isAdmin()`. `sessionRegistrations/{registrationId}` contain attendee PII (`attendeeName`, `attendeeEmail`) and are isolated to `isOwner(userId) || isCoordinator()`, enforcing parent session existence (`BUILTIN_EVENT_SESSION_IDS` or `exists(/eventSessions/...)`) and immutable `userId`/`sessionId`/`registrationRef`.
7. **Advocates-Only Academy Access Control**: `academySessions/{sessionId}` are writable strictly by `isCoordinator()` / `isAdmin()`. `academyEnrollments/{enrollmentId}` reject all standard `client` accounts at the security rule level (`isAdvocate() || isCoordinator()` required for both reads and creates), enforce `barCouncilId`, and guarantee immutable ownership (`userId`, `enrollmentRef`, `sessionId`, `barCouncilId`).

## 2. "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Emergency Write**: `{ caseRef: "LS-1", userId: "anon", ... }` with `request.auth == null` -> DENIED.
2. **Unverified Email Write**: Valid payload with `request.auth.token.email_verified == false` -> DENIED.
3. **Self-Privilege Escalation on Profile Create**: Client creates `users/userA` with `role: "admin"` or `role: "coordinator"` -> DENIED (`incoming().role == 'client'`).
4. **Self-Privilege Escalation on Profile Update**: Client updates `users/userA` to `role: "advocate"` or writes `/verifiedAdvocates/userA` -> DENIED.
5. **Cross-Advocate Case Snooping**: Advocate A (`advocateId: "adv_meera_nair"`) reads `emergencyCases/c2` assigned to `"adv_rajeshwar_sharma"` -> DENIED.
6. **Coordinator Admin-Grant Tampering**: Coordinator attempts to write `/admins/userC` or `/apiWebhooks/wh1` -> DENIED.
7. **Shadow Ghost Field Injection**: Client creates `consultations/c1` with extra field `feeWaived: true` -> DENIED (`keys().hasOnly(...)` rejects shadow fields).
8. **Admin Email Spoofing without Verification**: Sign in with `legalshieldoffice24x7@gmail.com` where `email_verified: false` -> DENIED.
9. **PII Blanket Read**: Authenticated User B calls `get(/users/userA)` or `get(/sessionRegistrations/regUserA)` -> DENIED.
10. **Query Trust Bypass**: Authenticated User B runs `collection('emergencyCases')` list without `where('userId', '==', uid)` -> DENIED.
11. **Automation Log Forgery**: Client attempts to delete/update an `automationLogs` entry or forge `triggeredByUid: "admin_uid"` -> DENIED.
12. **Webhook SSRF / Non-HTTPS Injection**: Unauthenticated or non-admin attempts to create `apiWebhooks/w1` with `http://169.254.169.254/...` -> DENIED.
13. **Event Session Hijack**: Client attempts to create/edit `eventSessions/ses_fake` or register for non-existent `sessionId` -> DENIED.
14. **Non-Advocate Academy Enrollment Bypass**: Standard `client` account attempts to create or read `/academyEnrollments/LS-ACD-1` -> DENIED (`isAdvocate() || isCoordinator()` fails).



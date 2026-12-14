# Security Specification — LEGAL SHIELD (Multi-Role, API & Automation)

## 1. Data Invariants & Role-Based Access Control (RBAC)
1. **Four-Tier Authoritative Roles**:
   - `client`: Default self-registered role via `/api/auth` (`action: 'register'`). Strictly prevented from self-assigning `advocate`, `coordinator`, or `admin` roles at signup or profile read.
   - `advocate`: Provisioned strictly when an Operations Administrator approves Bar Council enrolment (`PATCH /api/v1/enrolments`) or assigns the role via `POST /api/v1/operations`. Can view and update only `emergencyCases`, `consultations`, and `documentRequests` assigned to their `linkedAdvocateId`, plus their own duty availability status.
   - `coordinator`: Provisioned strictly by Operations Admin via `POST /api/v1/operations`. Can triage `emergencyCases`, `consultations`, `documentRequests`, `advocateStatuses`, `eventSessions`, and `academySessions`, and execute auto-dispatch workflows. Cannot alter user RBAC grants or webhook configurations.
   - `admin`: Authenticated as `legalshieldoffice24x7@gmail.com` via scrypt-hashed passcode (`OPERATIONS_ADMIN_PASSCODE` env or one-time bootstrapped hash) or promoted user account. Full RBAC administration, Bar Council approval, automation rule configuration, and webhook management.
2. **Authentication & Password Security**:
   - User passwords and the Operations Admin passcode are salted and hashed with Node `crypto.scryptSync` and verified via `crypto.timingSafeEqual`.
   - Session Bearer tokens are signed server-side using HMAC-SHA256 (`SESSION_SECRET` env or process-stable fallback) and held strictly in client React memory (never persisted in `localStorage` or `sessionStorage`).
3. **Case Ownership & Master Gate**: `emergencyCases` messages, callbacks, and status changes validate ownership (`userId === caller.uid`), assigned advocate (`linkedAdvocateId`), or Coordinator/Admin clearance on every `GET`/`PATCH`.
4. **Automation & Webhook Integrity**: `automationLogs` are append-only server audit entries recording `triggeredByUid`. `apiWebhooks` are strictly Admin-only and enforce `https://` URLs (`<= 320` chars) alongside SSRF IP/loopback filtering before outbound HMAC-SHA256 delivery.
5. **Temporal & Structural Integrity**: All IDs match `^[a-zA-Z0-9_\\-]+$` with bounded lengths, and all text/array inputs are sanitized via `sanitizeString()`.
6. **Pre-Portal Event Sessions & Attendee Isolation**: Event session creation/updates require Coordinator/Admin clearance. Registrations isolate PII (`attendeeName`, `attendeeEmail`) to the owning `userId` or Coordinator/Admin.
7. **Advocates-Only Academy Access Control**: Academy session creation/updates require Coordinator/Admin clearance. Enrollments (`/api/v1/academy`) reject standard `client` accounts with HTTP `403`, require `barCouncilId`, and isolate records to the owning Advocate or Coordinator/Admin.

## 2. Adversarial Scenarios Enforced Server-Side
1. **Unauthenticated Emergency Write**: Missing or invalid `Authorization: Bearer` header -> HTTP `401 Unauthorized`.
2. **Self-Privilege Escalation on Registration**: Passing `role: "admin"` or `"advocate"` to `/api/auth` register -> ignored; role forced to `'client'`.
3. **Cross-Advocate Case Snooping**: Advocate A requests `/api/v1/cases?caseRef=EMG-...` assigned to Advocate B -> HTTP `403 Forbidden`.
4. **Coordinator Admin-Grant Tampering**: Coordinator posts `assign_role` or `create_webhook` to `/api/v1/operations` -> HTTP `403 Forbidden`.
5. **Webhook SSRF / Non-HTTPS Injection**: Webhook target targeting `http://`, `localhost`, or `169.254.169.254` -> HTTP `400 Bad Request`.
6. **Non-Advocate Academy Enrollment Bypass**: Standard `client` calls `POST /api/v1/academy` -> HTTP `403 Forbidden`.

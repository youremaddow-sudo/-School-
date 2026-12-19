# Fatuga School ERP — Firestore Security Specification

## 1. Data Invariants
1. **Default-Deny Safety Net**: Every path not explicitly matched is rejected (`allow read, write: if false`).
2. **Verified Identity**: All authenticated writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Tenant Ownership (Master Gate)**: Every subcollection under `/schools/{schoolId}` verifies parent existence and ownership (`get(/databases/$(database)/documents/schools/$(schoolId)).data.ownerId == request.auth.uid`) or bootstrapped/database Admin privilege.
4. **Bootstrapped Admin Integrity**: Only `museyusuf611@gmail.com` (verified) or existing `/admins/{uid}` documents qualify for `isAdmin()`. Users cannot self-assign `role == 'admin'` on `/users/{userId}` creation or escalate `role` on update.
5. **PII Isolation**: User email, phone, and street address live exclusively in `/users/{userId}/private/{infoId}` and are readable/writable only by the owning user or an admin.
6. **Immutable Anchors & Server Timestamps**: `ownerId`, `schoolId`, `uid`, and `createdAt` cannot be modified after creation; `createdAt` and `updatedAt` must equal `request.time`.
7. **Terminal State Locking**: Admission applications with `status == 'Rejected'` or `status == 'Accepted'` cannot be mutated by non-admin callers.
8. **ID & Payload Bounds**: Every document ID path variable is validated with `isValidId()` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars) and every string field has an explicit `.size()` upper bound.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Student Read**: Anonymous client attempts `getDoc('/schools/s1/students/st1')`.
2. **Unverified Email Admin Spoof**: Caller sets email claim to `museyusuf611@gmail.com` with `email_verified: false`.
3. **Self-Assigned Admin Role on Signup**: User creates `/users/u2` with `role: 'admin'` instead of allowed non-admin role or attempts updating `role` to `'admin'`.
4. **Cross-User PII Read**: Authenticated user `u2` attempts `getDoc('/users/u1/private/info')`.
5. **Orphaned Student Write**: Caller creates `/schools/nonexistent/students/st9` where parent `/schools/nonexistent` does not exist.
6. **Cross-Tenant Student Create**: User `u2` attempts creating `/schools/s1_owned_by_u1/students/st9` with `ownerId: 'u2'`.
7. **Shadow Field Injection**: Caller creates `/schools/s1/students/st2` adding ghost key `isVerified: true` alongside required fields.
8. **1.5KB Junk ID Poisoning**: Caller writes to `/schools/s1/students/${'x'.repeat(1500)}`.
9. **Client-Forged Timestamp**: Caller creates `/schools/s1` with `createdAt: new Date('2020-01-01')` instead of `serverTimestamp()`.
10. **Immutable Owner Tampering**: Caller updates `/schools/s1/students/st1` attempting to change `ownerId` or `createdAt`.
11. **Terminal Application Reopen**: Non-admin attempts updating `/schools/s1/applications/app1` after `status == 'Accepted'`.
12. **Unscoped List Scrape**: User `u2` runs `getDocs(collection(db, 'schools'))` without filtering `where('ownerId', '==', 'u2')`.

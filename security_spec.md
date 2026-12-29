# Ocean EDU v1.4 Cloud Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: All unspecified paths under `/databases/{database}/documents` are denied read/write.
2. **Verified Identity**: Every authenticated read/write requires `request.auth != null`, `request.auth.token.email is string`, and `request.auth.token.email_verified == true`.
3. **Zero-Trust Workspace Gate**: Only the bootstrapped admin (`projectmkel664@gmail.com`) or an active entry in `/cloudMembers/{emailToMemberId(email)}` (`active == true`) can read or write Ocean EDU operational collections.
4. **Tiered Admin Isolation**: Only a Cloud Admin (`isCloudAdmin()`) can create/update/delete `/cloudMembers/{memberId}` or write `/oceanAdminConfig/accounts`. Regular active cloud members cannot escalate roles or overwrite accounts/permissions.
5. **Path & Payload Integrity**: Every single-doc operation validates `isValidId(...)` (`^[a-zA-Z0-9_\-]+$`, length 1..128), enforces `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update, enforces `updatedByUid == request.auth.uid`, and enforces server timestamps (`createdAt == request.time` immutable after create, `updatedAt == request.time`).
6. **Secure List Queries**: Every `allow list` checks `isCloudMember()` (or `isCloudAdmin()`) AND `existing().workspaceId == 'ocean_default'`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read** on `/oceanClasses/cls_1`.
2. **Unverified Email Spoof** (`email: 'projectmkel664@gmail.com'`, `email_verified: false`) writing `/oceanModules/books`.
3. **Unauthorized Stranger Read/Write** (verified Google user not in `/cloudMembers`) accessing `/oceanClasses` or `/oceanModules/core`.
4. **Shadow Ghost Field Injection** on `/oceanClasses/cls_1` (`isSuperAdmin: true`).
5. **Privilege Escalation**: Non-admin cloud member attempting to write `/cloudMembers/hacker_gmail_com` with `role: 'admin'`.
6. **Admin Config Tampering**: Non-admin cloud member attempting to update `/oceanAdminConfig/accounts`.
7. **ID Poisoning**: Document ID containing invalid characters or >128 chars on `/oceanClasses/bad..id`.
8. **Identity Spoofing**: Setting `updatedByUid` to another user's UID on `/oceanClassRemarks/cls_1`.
9. **Immutable Field Mutation**: Attempting to alter `createdAt` or `workspaceId` on `/oceanModules/books`.
10. **Forged Client Timestamp**: Supplying client timestamp instead of `request.time` for `updatedAt` on `/oceanClasses/cls_1`.
11. **Invalid Enum / Segment Key**: Writing `/oceanModules/arbitrary_key` outside `['core', 'announcements', 'exams', 'books', 'care', 'lifecycle']`.
12. **Blanket List Without Workspace Filter**: Attempting `list` on `/oceanAdminConfig` (strictly `allow list: if false`) or unauthorized `list` on `/cloudMembers`.

# Wayfarer Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. `usernameClaims/{usernameLower}` cannot be listed, cannot be deleted, cannot change `uid`, and stores zero plaintext PII (`encryptedEmail` is AES-GCM ciphertext).
2. `publicProfiles/{userId}` never stores `email` or `phone`; `username` and `usernameLower` are immutable after creation; non-owners can only `get`/`list` profiles where `isDiscoverable == true`.
3. `privateProfiles/{userId}` stores `email`, `phone`, and reminder preferences, and is strictly readable/writable ONLY by `request.auth.uid == userId`; `email` is immutable after creation.
4. `friendships/{pairId}` strictly requires `memberUids.size() == 2`, `request.auth.uid in memberUids`, and `initiatorId == request.auth.uid` on creation.
5. `travelPlans/{planId}` strictly enforces `ownerId == request.auth.uid` on creation; only the owner can edit trip details, itinerary, checklist, remove collaborators, or delete the plan; a non-owner can ONLY join via a valid `tripShareTokens/{shareCode}` by appending their own `request.auth.uid` to `sharedWithUids` and entry to `sharedUsers`.
6. `tripShareTokens/{shareCode}` can only be created/deleted by the `ownerId` of the referenced `travelPlans/{planId}` (`exists()`/`get()` verified).

## 2. The "Dirty Dozen" Attack Payloads
1. **Username Hijack**: Create `usernameClaims/alex` with `uid: "victim_uid"` while signed in as `attacker_uid` -> DENIED.
2. **Username Enumeration**: Query `list` on `usernameClaims` -> DENIED.
3. **Public Profile PII Read**: Read `privateProfiles/victim_uid` while signed in as `attacker_uid` -> DENIED.
4. **Username Mutation**: Update `publicProfiles/attacker_uid` changing `username: "new_name"` -> DENIED.
5. **Email Mutation**: Update `privateProfiles/attacker_uid` changing `email: "spoof@evil.com"` -> DENIED.
6. **Shadow Field Injection**: Create `travelPlans/p1` with extra ghost field `isVerified: true` -> DENIED.
7. **Owner Spoofing**: Create `travelPlans/p2` with `ownerId: "victim_uid"` -> DENIED.
8. **Collaborator Edit Escalation**: Collaborator in `sharedWithUids` attempts to update `travelPlans/p1` `name` or `itinerary` -> DENIED.
9. **Unauthorized QR Join**: User attempts to append `other_uid` instead of `request.auth.uid` to `sharedWithUids` -> DENIED.
10. **Blanket List Scraping**: Query `travelPlans` without owner/shared filter -> DENIED by `resource.data` list gate.
11. **Oversized Base64 / Resource Poisoning**: Create `publicProfiles/attacker_uid` with `photoBase64` > 200KB or `id` with invalid characters `../etc` -> DENIED.
12. **Hidden Profile Scraping**: `list` or `get` `publicProfiles/private_user` where `isDiscoverable == false` -> DENIED.

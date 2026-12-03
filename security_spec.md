# Security Specification — North Pole Arcade Firestore

## 1. Data Invariants
1. A `CommunityGameRecord` (`/communityScores/{gameId}`) cannot be created without atomically creating the submitting user's `PlayerGameScore` (`/communityScores/{gameId}/playerScores/{userId}`).
2. `CommunityGameRecord.bestScore` is monotonically non-decreasing during normal play: no user may overwrite a higher community record with a lower score (except the current `holderUid` clearing their own record back to `0` via Konami `b s`, or a verified admin clearing all community records back to `0` via Konami `b d`).
3. `CommunityGameRecord.holderUid` may only change when `incoming.bestScore > existing.bestScore` (with `incoming.holderUid == request.auth.uid`), when the current `holderUid` clears their own record (`bestScore: 0`, `holderUid: ''`, `holderName: ''`), or when a verified admin resets a community record (`bestScore: 0`, `holderUid: ''`, `holderName: ''`, `playerCount: 0`). `CommunityGameRecord.holderName` may only be updated by the existing `holderUid` or when beating/clearing the record.
4. `CommunityGameRecord.playerCount` only increments by `+1` when the submitting user does not yet have a `PlayerGameScore` document for that `gameId`, and stays unchanged for repeat plays by the same user.
5. `PlayerGameScore` is strictly private to `request.auth.uid == userId`; no user can read, list, or modify another user's `PlayerGameScore`.
6. `UserProfile` (`/profiles/{userId}`) stores only non-PII custom `username` (2–24 chars) and is readable/writable solely by `request.auth.uid == userId` with `list` and `delete` disabled.
7. All timestamps (`updatedAt`) must equal `request.time`; all IDs and strings are strictly bounded in size and pattern.
8. Only Google-authenticated users with `request.auth.token.email_verified == true` may write score or profile documents; global community record clearing additionally requires `isAdmin()` (`email_verified == true` with the bootstrapped admin email or `/admins/{uid}`).

## 2. "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Write**: Anonymous client tries `setDoc` on `/communityScores/chimney-drop` or `/profiles/uid1`.
2. **Unverified Email Spoof**: Signed-in token with `email_verified: false` (even matching admin email) tries to create `/communityScores/chimney-drop`, `/profiles/uid1`, or reset another user's community record.
3. **Record Sabotage (Lower Score / Non-Admin Wipe)**: Non-admin User B tries to update `bestScore` from `5000` down to `100` or reset User A's community record to `0`.
4. **Record Theft / Non-Holder Rename**: User B tries to change `holderName` on a record held by User A without strictly beating `existing.bestScore`.
5. **Identity Spoofing**: User A sets `holderUid: "userB"` when submitting a new high score, or writes `/profiles/userB` or `/admins/userA`.
6. **Shadow / Ghost Field Injection**: Payload includes `{ ..., isAdmin: true }` or `{ ..., verifiedBadge: true }`.
7. **Orphaned Community Record**: User creates `/communityScores/chimney-drop` without atomically writing `/communityScores/chimney-drop/playerScores/{uid}` in the same transaction/batch.
8. **Fake PlayerCount Inflation**: Repeat user increments `playerCount` by `+10` (or `+1` when their `playerScores` doc already exists).
9. **Oversized String / Resource Poisoning**: `holderName` exceeds 60 chars, `username` is < 2 or > 24 chars, `gameId` exceeds 64 chars, or `gameId` contains uppercase/special characters (`"../admin"`).
10. **Client Timestamp Forgery**: `updatedAt` set to a client `Date` instead of `request.time`.
11. **Cross-User Profile / PlayerScore Snooping**: User A attempts `getDoc` or `getDocs` on `/profiles/userB` or `/communityScores/chimney-drop/playerScores/userB`.
12. **Play Count Manipulation / Score Deletion**: User attempts `deleteDoc` on a community record or profile, or resets `plays` back to `1`.

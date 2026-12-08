# Firestore Security Specification

## 1. Data Invariants
1. **Identity Isolation**: Every `/users/{userId}` document and `/users/{userId}/sessions/{sessionId}` sub-document belongs exclusively to the verified user whose `request.auth.uid == userId`. No other user may read, list, create, update, or delete another user's private profile or typing sessions.
2. **PII Isolation**: User email addresses exist strictly inside `/users/{userId}` and are never stored in or exposed via `/leaderboard/{userId}`.
3. **Master Gate**: Typing session sub-documents at `/users/{userId}/sessions/{sessionId}` can only be created when the parent `/users/{userId}` document exists (`exists(...)`), preventing orphaned records.
4. **Immortal Identity & Temporal Integrity**: `uid`, `userId`, and `createdAt` are immutable once written; `createdAt` and `updatedAt` must equal `request.time`.
5. **Bounded Telemetry & Anti-Cheat Bounds**: WPM values are bounded (`0 <= wpm <= 400`), accuracy is bounded (`0 <= accuracy <= 100`), badge arrays are bounded (`<= 30`), key maps are bounded (`<= 80`), and all string fields enforce `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on UserProfile**: Create `/users/u1` with extra `isAdmin: true` -> rejected by `hasOnly`.
2. **UID Spoofing on UserProfile**: Create `/users/u2` while signed in as `u1` -> rejected by `isOwner(userId)` and `incoming().uid == request.auth.uid`.
3. **Unverified Email Write**: Attempt write with `request.auth.token.email_verified == false` -> rejected by `isVerifiedUser()`.
4. **PII Scraping on Users**: Signed-in user `u2` reads `/users/u1` -> rejected by `isOwner(userId)`.
5. **Client Timestamp Forgery**: Create session with backdated `createdAt` (`Timestamp.fromMillis(1000)`) -> rejected by `incoming().createdAt == request.time`.
6. **Orphaned Session Write**: Create `/users/u1/sessions/s1` when `/users/u1` does not exist -> rejected by parent `exists()` Master Gate.
7. **WPM Overflow Cheat**: Submit `bestWpm: 9999` on `/leaderboard/u1` -> rejected by `isValidLeaderboardEntry()`.
8. **Leaderboard Impersonation**: User `u1` updates `/leaderboard/u2` -> rejected by `isOwner(userId)`.
9. **Immutable Field Mutation**: Update `createdAt` or `uid` on `/users/u1` or `/leaderboard/u1` -> rejected by immutability and `affectedKeys().hasOnly(...)`.
10. **ID Poisoning**: Write to `/users/u1/sessions/` with a 200-char ID or invalid characters (`$bad!id`) -> rejected by `isValidId(sessionId)`.
11. **Array Exhaustion**: Write `unlockedBadges` with 50 items or non-string first element `[123]` -> rejected by `size() <= 30` and `[0] is string`.
12. **Shadow Update on Leaderboard**: Update `/leaderboard/u1` adding undocumented key `verifiedPro: true` -> rejected by `isValidLeaderboardEntry()` and `affectedKeys().hasOnly(...)`.

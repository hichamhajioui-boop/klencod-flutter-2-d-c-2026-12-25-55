# Security Specification & Threat Model — قانوني (Qanouni)

## 1. Data Invariants
1. **Public Legal Reference Corpus (`categories`, `laws`, `articles`, `legal_updates`)**:
   - Readable by all users (authenticated or guest) to support browsing Moroccan laws and offline caching.
   - Writable strictly by verified admins (`isAdmin()`).
   - Every `article` references an existing `law_id`; every `law` references an existing `category_id`; every `legal_update` references an existing `law_id`.
2. **Private User Bookmarks (`saved_articles`, `followed_laws`)**:
   - Strictly isolated per user: `user_id` MUST equal `request.auth.uid` on create, read, list, and delete.
   - Users can never read, list, modify, or delete another user's saved articles or followed laws.
   - `created_at` MUST equal `request.time` (server timestamp).
   - No shadow fields allowed (`keys().hasOnly(...)`).
3. **Private Assistant Threads (`assistant_conversations`, `assistant_messages`)**:
   - Strictly isolated per user: `user_id` MUST equal `request.auth.uid`.
   - Every `assistant_messages` create MUST verify that the referenced `conversation_id` exists and belongs to `request.auth.uid` via `get()`.
   - `cited_article_ids` is strictly bounded (`size() <= 15`) and type-checked.
   - `role` is strictly restricted to `'user'` or `'assistant'`.
   - `created_at` is strictly `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Saved Article Write**: Anonymous client attempts `create` on `/saved_articles/s1` -> DENIED.
2. **Cross-User Saved Article Spoofing**: User A attempts `create` on `/saved_articles/s2` with `user_id: "user_B"` -> DENIED.
3. **Cross-User Saved Article Read/List**: User A attempts `get` on `/saved_articles/b1` owned by User B or `list` without `user_id == auth.uid` -> DENIED.
4. **Shadow Field Injection on Saved Article**: User A includes `isVerified: true` in `/saved_articles/s3` -> DENIED.
5. **Client-Forged Timestamp**: User A sets `created_at` to a past string/timestamp instead of `request.time` -> DENIED.
6. **Oversized Document ID Poisoning**: Client uses a 300-char ID or invalid characters (`../hack`) -> DENIED.
7. **Unverified / Non-Admin Law Tampering**: Regular signed-in user attempts to `create` or `update` `/laws/law_1` or `/articles/art_1` -> DENIED.
8. **Spoofed Admin Email Without Verification**: Attacker signs in with `email_verified: false` claiming admin email -> DENIED.
9. **Cross-User Conversation Hijack**: User A attempts to create an `assistant_messages` document referencing User B's `conversation_id` -> DENIED.
10. **Unbounded Array Exhaustion**: User A sends `cited_article_ids` with 50 items (`> 15`) -> DENIED.
11. **Invalid Role Injection**: User A sends `role: "system"` in `assistant_messages` -> DENIED.
12. **Blanket List on Conversations**: User A queries `/assistant_conversations` without `where('user_id', '==', auth.uid)` -> DENIED.

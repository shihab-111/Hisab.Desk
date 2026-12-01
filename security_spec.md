# Security Specification — HisabDesk BD Firestore Rules

## 1. Data Invariants
1. **User Isolation**: `/users/{userId}` can only be read or written by the authenticated owner (`request.auth.uid == userId`) with verified email (`request.auth.token.email_verified == true`).
2. **Business Ownership**: Every `/businesses/{businessId}` document must have `ownerId == request.auth.uid` on create, and `ownerId` + `createdAt` are immutable on update.
3. **Master Gate on Subcollections**: Every document inside `/businesses/{businessId}/orders/{orderId}`, `/expenses/{expenseId}`, `/expenseCategories/{categoryId}`, `/products/{productId}`, and `/partners/{partnerId}` must:
   - Have `ownerId == request.auth.uid` and `businessId == businessId`
   - Verify parent business exists and is owned by `request.auth.uid` via `get(/databases/$(database)/documents/businesses/$(businessId)).data.ownerId == request.auth.uid` on `get`, `create`, `update`, `delete`.
   - Enforce `resource.data.ownerId == request.auth.uid` on `allow list` without expensive `get()` calls.
4. **Strict Payload Validation**: Every `create` and `update` passes `isValid[Entity](incoming())`, verifying exact required + allowed keys (`hasAll` & `hasOnly`), string length bounds, numeric bounds, enum values, array size bounds (`receiptImages.size() <= 10`), and server timestamps (`createdAt == request.time`, `updatedAt == request.time`).

## 2. "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on Business**: `{ ...validBusiness, isAdmin: true }` -> Blocked by `hasOnly(...)`.
2. **Identity Spoofing on Order**: `{ ...validOrder, ownerId: "victim_uid" }` -> Blocked by `data.ownerId == request.auth.uid`.
3. **Cross-Business Orphan Write**: Write to `/businesses/other_biz/orders/o1` with `businessId: "other_biz"` when `other_biz.ownerId != auth.uid` -> Blocked by Master Gate `get(...)`.
4. **Oversized Document ID Poisoning**: Write to `/businesses/aaaa...200chars/orders/o1` -> Blocked by `isValidId(businessId)` (`size() <= 128`).
5. **Unverified Email Bypass**: Authenticated user with `email_verified: false` attempting `create` -> Blocked by `isVerifiedUser()`.
6. **Negative Price / Quantity Poisoning**: Order with `unitPrice: -500` or `quantity: 0` -> Blocked by numeric bounds (`quantity >= 1`, `unitPrice >= 0`).
7. **Invalid Status Injection**: Order with `status: "FreeGift"` -> Blocked by status enum check.
8. **Receipt Array Overflow**: Expense with `receiptImages` array of 11 items -> Blocked by `data.receiptImages.size() <= 10`.
9. **Client Timestamp Forgery**: Create with `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` -> Blocked by `incoming().createdAt == request.time`.
10. **Immutable Owner Tampering on Update**: Update business changing `ownerId` -> Blocked by `incoming().ownerId == existing().ownerId`.
11. **Blanket List Query Scraping**: List `/businesses` without `where('ownerId', '==', uid)` -> Blocked by `allow list: if isSignedIn() && resource.data.ownerId == request.auth.uid`.
12. **PII / Order Cross-User Read**: User B attempting `get` on User A's `/businesses/{bizId}/orders/{orderId}` -> Blocked by `isBusinessOwner(businessId) && resource.data.ownerId == request.auth.uid`.

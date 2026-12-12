# PhoneMatch AI Firestore Security Specification

## 1. Data Invariants
1. **Owner-Isolated Profiles & PII**: `users/{userId}` contains email and shipping addresses. Only the verified authenticated owner (`request.auth.uid == userId` and `email_verified == true`) may read, create, or update their profile.
2. **Parent-Scoped Subcollections**: `users/{userId}/wishlist/{phoneId}` and `users/{userId}/searches/{searchId}` strictly require the parent `userId` document to exist (`exists(/databases/$(database)/documents/users/$(userId))`) or match `request.auth.uid == userId` and enforce `incoming().userId == request.auth.uid`.
3. **Order Integrity & Terminal State Locking**: `orders/{orderId}` can only be created with `status == 'Confirmed'`, `userId == request.auth.uid`, server timestamp `request.time`, non-negative financial totals, and 1–10 items. Once an order reaches `status == 'Delivered'`, updates are permanently locked.
4. **Public Reviews Without PII**: `reviews/{reviewId}` contains no email, phone, or address fields. Reads require valid `phoneId` string; writes require verified authentication, `userId == request.auth.uid`, rating in `[1, 5]`, and bounded strings.
5. **No Shadow Fields**: Every collection uses `keys().hasAll(...) && keys().hasOnly(...)` on `create` and `affectedKeys().hasOnly(...)` on `update`.

## 2. Dirty Dozen Adversarial Payloads
1. **Unverified Email Spoof**: Signed-in token with `email_verified: false` attempts to create `/users/u1`. Expected: `PERMISSION_DENIED`.
2. **Cross-User Profile Read**: User `u2` reads `/users/u1`. Expected: `PERMISSION_DENIED`.
3. **Shadow Field Injection on Profile**: User `u1` creates `/users/u1` with extra `isAdmin: true`. Expected: `PERMISSION_DENIED`.
4. **Forged User ID in Wishlist**: User `u1` creates `/users/u1/wishlist/pixel-9` with `userId: "u2"`. Expected: `PERMISSION_DENIED`.
5. **Oversized ID Poisoning**: User `u1` writes `/users/u1/wishlist/` with a 200-char invalid ID containing spaces. Expected: `PERMISSION_DENIED`.
6. **Unbounded Saved Addresses**: User `u1` updates `/users/u1` with 6 addresses in `savedAddresses`. Expected: `PERMISSION_DENIED`.
7. **Order Price Manipulation via Update**: User `u1` updates `total` or `subtotal` on `/orders/ord1`. Expected: `PERMISSION_DENIED`.
8. **Order Status Shortcut on Create**: User `u1` creates `/orders/ord1` with `status: "Delivered"`. Expected: `PERMISSION_DENIED`.
9. **Terminal State Mutation**: User `u1` updates `/orders/ord1` after `status == "Delivered"`. Expected: `PERMISSION_DENIED`.
10. **Blanket Order List Scraping**: User `u2` queries `/orders` without scoping to `userId == "u2"`. Expected: `PERMISSION_DENIED`.
11. **Backdated Timestamp Forgery**: User `u1` creates `/orders/ord1` with `createdAt` not equal to `request.time`. Expected: `PERMISSION_DENIED`.
12. **Review Rating Out of Bounds / Cross-User Delete**: User `u1` submits `rating: 10` or deletes `u2`'s review. Expected: `PERMISSION_DENIED`.

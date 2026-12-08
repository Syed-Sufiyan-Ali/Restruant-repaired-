# Pizza Town Sukkur — Security Specification (Phase 0)

## 1. Access Control & Roles

- **Verified User (`isVerifiedUser()`)**: `request.auth != null && request.auth.token.email_verified == true`. Required for all user-authenticated writes (`users`, `addresses`, `carts`, `reservations`, `reviews`, user-owned `orders`).
- **Admin (`isAdmin()`)**:
  `isVerifiedUser() && (request.auth.token.email == 'syedsufiyanali2007890@gmail.com' || request.auth.token.email == 'syedsufiyanali636@gmail.com' || exists(/databases/$(database)/documents/admins/$(request.auth.uid)))`.
- **Global Catch-All**: `match /{document=**} { allow read, write: if false; }`.

## 2. Collection Data Invariants

| Collection | Read (`get` / `list`) | Create | Update | Delete | Key Invariants |
|---|---|---|---|---|---|
| `/test/connection` | `get`: public, `list`: deny | deny | deny | deny | Used only for `getDocFromServer` health check |
| `/admins/{adminId}` | `get`: owner or admin; `list`: admin | admin | admin | admin | `uid == adminId`, `role in ['SUPER_ADMIN','ADMIN','MANAGER']`, `createdAt == request.time` |
| `/users/{userId}` | `get`: owner or admin; `list`: admin | owner (verified, `role == 'CUSTOMER'`, `isActive == true`, `totalOrders == 0`, `totalSpent == 0`, `email == token.email`) or admin | owner (`name, phone, avatarUrl, updatedAt` only) or admin | admin | Owner cannot self-elevate `role`, mutate `totalOrders`/`totalSpent`, or forge `email` |
| `/users/{userId}/addresses/{addressId}` | `get`, `list`: owner or admin | owner (verified) or admin | owner (verified, immutable `userId`/`createdAt`) or admin | owner (verified) or admin | `userId == userId`, `street` 5..200 chars, `area` 2..100 chars, `city` 2..80 chars |
| `/categories/{categoryId}` | `get`, `list`: public | admin | admin | admin | `sortOrder >= 0`, `isActive is bool`, `name` 1..80 chars, `slug` 1..80 chars |
| `/menuItems/{itemId}` | `get`, `list`: public | admin | admin | admin | `basePrice >= 0`, `sortOrder >= 0`, `sizes.size() <= 15`, `addons.size() <= 30`, `images.size() <= 10` |
| `/coupons/{couponId}` | `get`: public (exact uppercase code doc); `list`: admin | admin | admin | admin | Prevents list scraping; `code == couponId`, `value > 0`, `minOrderAmount >= 0`, `usedCount >= 0` |
| `/carts/{userId}` | `get`: owner or admin; `list`: admin | owner (verified) or admin | owner (verified) or admin | owner (verified) or admin | `userId == userId`, `items.size() <= 50`, `subtotal >= 0`, `deliveryFee >= 0`, `totalAmount >= 0` |
| `/orders/{orderId}` | `get`, `list`: admin or owner (`resource.data.userId == auth.uid`) | verified owner (`userId == auth.uid`) OR unauthenticated guest (`userId == null`) | admin (`DELIVERED`/`CANCELLED` terminal locked) OR verified owner cancelling `PENDING`/`CONFIRMED`/`PREPARING` -> `CANCELLED` | admin | `orderId == orderNumber`, `status == 'PENDING'`, `paymentStatus == 'UNPAID'`, `items.size()` 1..50, `totalAmount >= 0`, `createdAt == request.time` |
| `/orderTrackings/{orderNumber}` | `get`: public exact `orderNumber`; `list`: admin | public/verified matching initial `PENDING` shape (`orderNumber == orderNumber`, zero PII fields) | admin OR verified order owner cancelling | admin | Zero PII (`guestPhone`, `guestAddress`, `guestName`, `email` disallowed by `hasOnly`) |
| `/reservations/{reservationId}` | `get`, `list`: admin or owner (`resource.data.userId == auth.uid`) | verified user (`userId == auth.uid`, `status == 'PENDING'`) | admin (`COMPLETED`/`CANCELLED` terminal locked) OR verified owner cancelling `PENDING` -> `CANCELLED` | admin OR verified owner when `status == 'PENDING'` | `partySize` 1..20, `date` string, `time` string, `createdAt == request.time` |
| `/reviews/{reviewId}` | `get`, `list`: `isApproved == true` or admin or owner | verified user (`userId == auth.uid`, `isApproved == false`) | admin | admin or verified owner | `rating` int 1..5, `comment` <= 500 chars, user cannot self-approve (`isApproved == false`) |
| `/contactMessages/{messageId}` | `get`, `list`: admin | public (`isRead == false`, `createdAt == request.time`) | admin | admin | Strictly admin-only read to protect submitter PII |
| `/settings/{settingId}` | `get`: `settingId == 'default'` or admin; `list`: admin | admin | admin | admin | `deliveryFee >= 0`, `freeDeliveryThreshold >= 0`, `taxRate` 0..50 |

## 3. Adversarial Test Vectors ("The Dirty Dozen")

1. **Privilege Escalation on Signup**: Unverified or customer user creates `/users/{uid}` with `role: "ADMIN"` -> **DENY** (`role == 'CUSTOMER'` enforced).
2. **Self-Role Update**: Customer updates `/users/{uid}` changing `role` to `"SUPER_ADMIN"` or `totalOrders` to `999` -> **DENY** (`affectedKeys().hasOnly(['name','phone','avatarUrl','updatedAt'])`).
3. **Unverified Admin Email Spoof**: User with unverified email token (`email_verified: false`) matching admin email attempts admin write -> **DENY** (`email_verified == true` enforced).
4. **PII List Scraping (`/users`, `/orders`, `/reservations`, `/contactMessages`, `/coupons`)**: Unauthenticated or non-admin client calls `list` without owner filter (or at all on `/users`, `/contactMessages`, `/coupons`) -> **DENY**.
5. **Cross-User Address / Cart Theft**: User A reads/writes `/users/{userB}/addresses/{id}` or `/carts/{userB}` -> **DENY**.
6. **Guest Order Status Injection**: Guest creates `/orders/{id}` with `status: "DELIVERED"` or `paymentStatus: "PAID"` or fake `userId` -> **DENY** (`status == 'PENDING'`, `paymentStatus == 'UNPAID'`, `userId == null`).
7. **Terminal Status Reversal**: Admin or owner attempts to mutate an order after `DELIVERED` or `CANCELLED` back to `PENDING` -> **DENY**.
8. **Review Self-Approval**: Customer creates `/reviews/{id}` with `isApproved: true` -> **DENY** (`isApproved == false` enforced on create).
9. **Hidden Review Snooping**: Customer A queries unapproved review owned by Customer B -> **DENY**.
10. **Contact Inbox Harvesting**: Logged-in customer calls `get`/`list` on `/contactMessages` -> **DENY**.
11. **Malformed Document ID**: Client writes to `/orders/..bad..id` or `/coupons/lowercase` -> **DENY** (`isValidId` + `code == couponId`).
12. **Timestamp / Schema Forgery**: Client backdates `createdAt`, omits `updatedAt`, or injects arbitrary extra fields (`isAdmin: true`) -> **DENY** (`hasAll`, `hasOnly`, `request.time`).

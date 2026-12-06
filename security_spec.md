# JMDA Sneakers Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Identity Ownership**: A user profile (`/users/{userId}`), cart item (`/users/{userId}/cartItems/{itemId}`), and wishlist entry (`/users/{userId}/wishlist/{productId}`) may only be read or written by the authenticated user matching `userId` (or an admin for profile read/support).
2. **No Self-Assigned Admin Roles**: On `/users/{userId}` creation, a non-admin user MUST pass `role == 'customer'`. Non-admins can never update `role`.
3. **Order Integrity**: An order (`/orders/{orderId}`) cannot be created with another user's `userId`, cannot start in any status other than `'Pending'`, and cannot have a client-forged timestamp (`createdAt == request.time`).
4. **Terminal Order Locking**: Once an order reaches `'Delivered'` or `'Cancelled'`, non-admins can never modify it. Regular customers can only transition `'Pending'` -> `'Cancelled'`.
5. **Catalog Protection**: Only verified admins may create, edit, or delete `/products/{productId}`, `/offers/{offerId}`, or `/storeConfig/{configId}`. Verified customers may only perform a bounded stock decrement (`<= 10` units per transaction) alongside an active purchase.
6. **PII Isolation**: `/users/{userId}`, `/orders/{orderId}`, and `/supportTickets/{ticketId}` contain PII (`email`, `phone`, `shippingAddress`) and forbid blanket `isSignedIn()` reads or list queries.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Privilege Escalation on Profile Create**: Non-admin creates `/users/{uid}` with `{ ..., "role": "admin" }`.
2. **Privilege Escalation on Profile Update**: Non-admin updates `/users/{uid}` with `{ "role": "admin" }`.
3. **PII Blanket Read**: User A attempts `get` on `/users/{userB}` or `list` on `/users`.
4. **Shadow Field Injection on Product**: User attempts to write `{ ..., "isVerified": true }` to `/products/p1`.
5. **Forged Order Owner**: User A creates `/orders/o1` with `{ ..., "userId": "userB" }`.
6. **Status Shortcutting on Order Create**: User A creates `/orders/o1` with `{ ..., "status": "Delivered" }`.
7. **Timestamp Forgery**: User A creates `/orders/o1` with `{ ..., "createdAt": "2020-01-01T00:00:00Z" }`.
8. **Unauthorized Order Status Tampering**: User A updates `/orders/o1` from `'Pending'` to `'Confirmed'` or `'Shipped'`.
9. **Terminal State Violation**: User A updates a `'Delivered'` order to `'Cancelled'`.
10. **ID Poisoning**: Attacker writes to `/orders/` with a 200-char ID or invalid characters (`../hack`).
11. **Unverified Email Spoof**: User with `email: 'mfeshmeny2@gmail.com'` and `email_verified: false` attempts admin write on `/products/p1`.
12. **Query Scraping**: User A runs `list` on `/orders` without filtering by `userId == request.auth.uid`.

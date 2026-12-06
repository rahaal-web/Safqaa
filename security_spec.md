# Safqa (صفقة) Multi-Category Commerce Security Specification

## 1. Data Invariants
1. **Strict Identity Ownership**: A user profile (`/users/{userId}`), cart item (`/users/{userId}/cartItems/{itemId}`), and wishlist entry (`/users/{userId}/wishlist/{productId}`) may only be read or written by the verified authenticated user matching `userId` (or a permitted admin for profile read/support).
2. **RBAC Role & Granular Permissions**:
   - Roles are `customer`, `admin`, and `super_admin`.
   - `/admins/{userId}` is the source of truth for administrative privilege (`role` + `permissions[]`), modifiable strictly by `super_admin` (`mfeshmeny2@gmail.com` or an explicitly granted `super_admin`).
   - On `/users/{userId}` creation, non-admins MUST pass `role == 'customer'` and cannot include `permissions`. Regular customers can never update `role` or `permissions`.
   - Delegated admins only perform operations authorized by their permission flags (`manageProducts`, `manageCategories`, `manageOffers`, `manageOrders`, `manageCustomers`, `manageCountries`, `manageWebsiteSettings`, `manageAdmins`).
3. **Order Integrity**: An order (`/orders/{orderId}`) cannot be created with another user's `userId`, cannot start in any status other than `'Pending'`, and cannot have a client-forged timestamp (`createdAt == request.time`). Verified users may sign in via verified email (Google / Email+Password) OR verified phone OTP (`phone_number != null`).
4. **Terminal Order Locking**: Once an order reaches `'Delivered'` or `'Cancelled'`, non-admins can never modify it. Regular customers can only transition `'Pending'` -> `'Cancelled'`.
5. **Catalog, Categories & Countries Protection**: Only permitted verified admins may create, edit, or delete `/products/{productId}`, `/categories/{categoryId}`, `/offers/{offerId}`, `/countries/{countryId}`, or `/storeConfig/{configId}`. Verified customers may only perform a bounded stock decrement (`<= 20` units per transaction) alongside an active purchase.
6. **PII Isolation**: `/users/{userId}`, `/orders/{orderId}`, `/admins/{userId}`, and `/supportTickets/{ticketId}` contain PII (`email`, `phone`, `shippingAddress`, GPS coordinates) and forbid blanket `isSignedIn()` reads or list queries.

## 2. Attack Payloads Blocked (Expected: PERMISSION_DENIED)
1. **Privilege Escalation on Profile Create**: Non-admin creates `/users/{uid}` with `{ ..., "role": "admin" }` or `"role": "super_admin"`.
2. **Privilege Escalation on Profile Update**: Customer or limited Admin updates `/users/{uid}` or `/admins/{uid}` to elevate `role` or `permissions`.
3. **PII Blanket Read**: User A attempts `get` on `/users/{userB}` or `list` on `/users`.
4. **Shadow Field Injection on Product/Category/Country**: User attempts to write unexpected fields (`"isVerified": true`) to `/products/p1`.
5. **Forged Order Owner**: User A creates `/orders/o1` with `{ ..., "userId": "userB" }`.
6. **Status Shortcutting on Order Create**: User A creates `/orders/o1` with `{ ..., "status": "Delivered" }`.
7. **Timestamp Forgery**: User A creates `/orders/o1` with `{ ..., "createdAt": "2020-01-01T00:00:00Z" }`.
8. **Unauthorized Order Status Tampering**: User A or unpermitted admin updates `/orders/o1` from `'Pending'` to `'Confirmed'`.
9. **Terminal State Violation**: User A updates a `'Delivered'` order to `'Cancelled'`.
10. **ID Poisoning**: Attacker writes to `/orders/` with a 200-char ID or path traversal characters (`../hack`).
11. **Unverified Email Spoof**: User with `email: 'mfeshmeny2@gmail.com'` and `email_verified: false` attempts admin write on `/products/p1`.
12. **Query Scraping**: User A runs `list` on `/orders` without filtering by `userId == request.auth.uid`.

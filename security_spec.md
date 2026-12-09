# Security & Architecture Specification (`صفقة | Safqah`)

1. **Identity & Authentication**: Real Firebase Auth (`Google`, `Email/Password`, `Phone/Password`). Bootstrapped super-admins are restricted to verified tokens (`mfeshmeny2@gmail.com`, `voar44@gmail.com`, `cicadac03@gmail.com`), and secondary admins are controlled strictly by `/admins/{uid}` (`role` + `permissions`).
2. **RBAC Immutability**: Users cannot promote themselves to `admin`, `super_admin`, or `merchant`, nor mutate `permissions`, `isMerchant`, or `merchantStatus` on `/users/{uid}`. Authoritative merchant status lives in `/merchants/{uid}` and is writable only by admins with `manageMerchants` or `super_admin`.
3. **Merchant Isolation & Moderation**:
   - Merchants can apply via `/merchantApplications/{uid}` (`status: 'pending'` on submit; admin-only approve/reject with reason).
   - Active merchants (`/merchants/{uid}.status == 'active'`) can create products ONLY in `allowedCategoryIds`, forced to `approvalStatus: 'pending'` and `active: false`.
   - When a merchant edits an already-approved product, `firestore.rules` blocks mutating any live field and permits ONLY writing `pendingEdit` + `hasPendingEdit: true` so the approved public version remains unchanged until Admin review.
   - Merchants can delete ONLY their own products (`existing().merchantId == request.auth.uid`).
   - Suspended/revoked merchants have `merchantActive: false` stamped on their products and cannot create/edit products.
4. **Order Isolation & Payment Receipts**:
   - `/orders/{orderId}` allows initial `Pending` or `AwaitingConfirmation` (for manual transfer methods requiring receipt upload) and is readable only by the buyer or admins with `manageOrders`.
   - `/merchantOrders/{merchantOrderId}` isolates only that merchant's line items (`merchantId == request.auth.uid`) created atomically inside checkout batches and synced on status changes.
   - Payment receipt uploads (`storeAssets` with `folder: 'receipts'`) include `ownerId` and are readable ONLY by the uploader or admins (`manageOrders` / admin). Zero secret payment keys exist in client code.
5. **User Notifications**: Stored under `/users/{uid}/notifications/{notifId}`; readable by owner, creatable by admins/moderation workflows, and owner updates are restricted strictly to `read`.
6. **Public Catalog & Settings Integrity**: `categories`, `countries`, `products`, `offers`, and `storeConfig` (including `primaryColor`, `logoUrl`, `paymentMethods`, display grid defaults, banner carousel settings, and `demoSeeded`) are publicly readable with strict schema validation and admin-only writes.
7. **Offer Banners Isolation & Validation**: `/banners/{bannerId}` restricts public reads (`get`/`list`) to `active == true` while authorized Admins (`manageOffers` / `manageWebsiteSettings`) can read all banners and create/update/delete with strict type, length, color, destination enum, and timestamp validation.


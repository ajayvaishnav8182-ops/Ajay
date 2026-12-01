# Security Specification — Akshat Jyoti Heritage Storefront

## 1. Data Invariants
1. **Strict Ownership & Verified Accounts**: Customer profiles (`/users/{userId}`), saved delivery addresses (`/users/{userId}/addresses/{addressId}`), monthly pooja subscriptions (`/users/{userId}/poojaSubscriptions/{subscriptionId}`), orders (`/orders/{orderId}`), payment transactions (`/transactions/{transactionId}`), and cloud newsletter preferences (`/newsletterSubscribers/{subscriberId}`) require a verified Google/Firebase Auth account (`request.auth.token.email_verified == true`) and bind `userId == request.auth.uid` with parent Master Gate `exists(/databases/$(database)/documents/users/$(userId))`.
2. **PII Isolation**: Customer email, phone, and shipping address in `/users`, `/users/{userId}/addresses`, `/orders`, and `/transactions` are readable strictly by the owning patron (`userId == request.auth.uid`) or a verified Store Admin (`ajayvaishnav8182@gmail.com` or `/admins/{uid}`). No blanket `isSignedIn()` read or list rules exist.
3. **Immutable Order & Transaction Financials**: On `/orders/{orderId}` and `/transactions/{transactionId}`, `userId`, `merchantOrderId`, `orderNumber`, `totalAmount`/`amount`, and `createdAt` cannot be modified after creation. New orders must start in `fulfillmentStage == "ORDER_RECEIVED"`, and new transactions must reference an existing `/orders/{merchantOrderId}` owned by the same user (`exists()` + `get()`).
4. **Tiered Order & Transaction Updates**:
   - Store Admin can advance `fulfillmentStage`, `courierNote`, `paymentStatus`, `paymentMethod`, gateway IDs, and refund metadata (`refundId`, `refundStatus`, `refundedAmount`, `updatedAt`).
   - Owning customer can only record gateway payment transitions when the order/transaction is not already `PAID`, `CAPTURED`, `REFUNDED`, or `DELIVERED`, and customers can never self-issue refunds (`refundId`, `refundStatus`, `refundedAmount` are admin-only).
5. **Server Timestamp Integrity**: Every `create` checks `incoming().createdAt == request.time && incoming().updatedAt == request.time`, and every `update` checks `incoming().createdAt == existing().createdAt && incoming().updatedAt == request.time`.
6. **Privilege Escalation Block**: `/admins/{adminUid}` denies all client writes (`allow write: if false`). Customers cannot add ghost fields (`keys().hasOnly(...)` + `affectedKeys().hasOnly(...)`) or mutate `planName`/`estimatedTotal` on active `poojaSubscriptions`.
7. **Immutable Loyalty Ledger & Non-PII Referrals**: `/users/{userId}/loyaltyLedger/{entryId}` allows only verified owning user create under Master Gate with bounded `pointsDelta` (`[-500, 500]`) and forbids updates/deletes (`allow update, delete: if false`). `/referrals/{referralCode}` stores zero PII (only `code`, `ownerUid`, `ownerFirstName`, `usesCount`) so `get` lookups never leak emails/addresses and list queries remain restricted to `ownerUid == request.auth.uid` or admin.


## 2. Dirty Dozen Adversarial Test Payloads (Must All Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: Signed-in user with `email: "ajayvaishnav8182@gmail.com"`, `email_verified: false` attempts `list /orders`.
2. **Identity Spoofing on Order Create**: Patron A (`uid: "userA"`) creates `/orders/AJ_1001` with `userId: "userB"`.
3. **PII Cross-User Read**: Patron A attempts `get /orders/AJ_userB_order` owned by `userB`.
4. **Blanket List Scraping**: Patron A attempts unrestricted `collection('orders')` query without `where('userId', '==', 'userA')`.
5. **Ghost Field / Shadow Write**: Patron A creates `/users/userA` with extra field `isAdmin: true`.
6. **Financial Tampering on Update**: Patron A updates their own order to change `totalAmount: 1`.
7. **Fulfillment Stage Bypass on Create**: Patron A creates an order directly with `fulfillmentStage: "DELIVERED"`.
8. **Customer Unauthorized Fulfillment Update**: Patron A updates their own order's `fulfillmentStage: "DISPATCHED"`.
9. **Post-Paid Tampering**: Patron A tries to update an order after `paymentStatus == "PAID"`.
10. **Self-Assigned Admin**: Patron A writes `/admins/userA` with `{ uid: "userA", email: "a@example.com" }`.
11. **Timestamp Forgery**: Patron A creates `/orders/AJ_1002` with hardcoded past client date string instead of `request.time`.
12. **Resource Poisoning / Invalid ID**: Patron A attempts write to `/orders/bad..path..id` or oversized `itemSummary` (> 600 chars) or `wishlistIds.size() > 50`.
13. **Loyalty Point Inflation Attack**: Patron A creates `/users/userA/loyaltyLedger/loy_hack` with `pointsDelta: 999999` or tries to mutate an existing ledger entry.
14. **Referral Registry Hijack / Scraping**: Patron A lists `/referrals` without `ownerUid` filter or overwrites `/referrals/AJREFUSERB` owned by `userB`.

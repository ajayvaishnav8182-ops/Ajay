/**
 * Adversarial Security Rules Specification (Dirty Dozen)
 * Documents every attack vector verified against DRAFT_firestore.rules / firestore.rules.
 * Run against Firebase Rules Unit Testing when local Firestore Emulator is active.
 */

export const DIRTY_DOZEN_SECURITY_CASES = [
  {
    id: 1,
    name: 'Unverified admin email spoof blocked on list /orders',
    auth: { uid: 'spoof-uid', token: { email: 'ajayvaishnav8182@gmail.com', email_verified: false } },
    operation: 'list /orders',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Identity spoofing on /orders create (userId != auth.uid)',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'create /orders/AJ_1001 { userId: "userB" }',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-user PII order read blocked',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'get /orders/AJ_userB',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Blanket list query without userId equality filter blocked',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'list /orders (unfiltered)',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Ghost field injection on /users/{uid} create blocked',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'create /users/userA { ..., isAdmin: true }',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Order financial totalAmount tampering on update blocked',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'update /orders/AJ_1001 { totalAmount: 1 }',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Order creation bypassing initial ORDER_RECEIVED stage blocked',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'create /orders/AJ_1003 { fulfillmentStage: "DELIVERED" }',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Non-admin customer fulfillmentStage elevation blocked',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'update /orders/AJ_1001 { fulfillmentStage: "DISPATCHED" }',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Customer modification of already PAID order blocked',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'update /orders/AJ_PAID { paymentStatus: "REFUNDED" }',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Self-assigned admin write to /admins/{uid} blocked',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'create /admins/userA',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Client-provided createdAt timestamp forgery blocked',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'create /orders/AJ_1004 { createdAt: "2020-01-01" }',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Resource poisoning via oversized wishlistIds or malformed document ID blocked',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'create /orders/bad.id..poison or /users/userA with 60 wishlistIds',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Customer cannot self-issue refund fields on /orders or /transactions',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'create/update /transactions/pay_123 { refundId: "rfnd_1", refundStatus: "PROCESSED" }',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Orphan transaction without matching user-owned order blocked',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'create /transactions/pay_orphan { merchantOrderId: "AJ_userB" }',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 15,
    name: 'Cross-user saved address create/read or orphan address without /users parent blocked',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'get/create /users/userB/addresses/addr_1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 16,
    name: 'Subscription price tampering on update blocked via affectedKeys().hasOnly',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'update /users/userA/poojaSubscriptions/sub_1 { estimatedTotal: 1 }',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 17,
    name: 'Loyalty point inflation and ledger mutation blocked',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'create /users/userA/loyaltyLedger/loy_1 { pointsDelta: 50000 } or update existing entry',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 18,
    name: 'Referral code cross-owner hijack or blanket list scraping blocked',
    auth: { uid: 'userA', token: { email: 'a@example.com', email_verified: true } },
    operation: 'list /referrals (unfiltered) or overwrite /referrals/AJREFUSERB',
    expected: 'PERMISSION_DENIED',
  },
];


import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addToCartState,
  buildGiftNoteText,
  buildOrderTrackingSteps,
  calculateCartTotals,
  calculateGSTBreakdown,
  calculateInvoiceSummary,
  createOrderRecord,
  evaluatePromoCode,
  filterAndSortProducts,
  formatINR,
  formatINRPaise,
  getDiscountPercent,
  getEffectiveMerchantOrderId,
  reconstructItemsFromSummary,
  removeCartItem,
  resolveCartItemsFromCatalog,
  sanitizeOrderForFirestore,
  sanitizePoojaSubscriptionForFirestore,
  sanitizeSavedAddressForFirestore,
  sanitizeTransactionForFirestore,
  sanitizeWishlistIds,
  updateCartItemQuantity,
  validateCheckoutForm,
  validateNewsletterEmail,
} from './commerce';
import { CATALOG_PRODUCTS } from '../data/catalog';
import type { Product } from '../types/store';

const sampleProducts: Product[] = [
  {
    id: 'thali-7pc',
    name: 'Brass Puja Thali Set (7 Pcs)',
    subtitle: 'Traditional Jaipur temple brassware',
    category: 'Puja & Spiritual',
    origin: 'Jaipur',
    artisanGuild: 'Johari Brass Collective',
    price: 2499,
    originalPrice: 3199,
    rating: 4.9,
    reviewCount: 128,
    badge: 'Bestseller',
    image: '/assets/akshat/prod-thali.jpg',
    imageAlt: 'Brass Puja Thali Set',
    description: 'Complete 7-piece solid brass puja set.',
    materials: 'Solid heavy brass',
    dimensions: '28 cm diameter',
    variants: [
      { id: 'std', label: '7-Piece Set', inStock: true },
      { id: 'deluxe', label: '9-Piece Kalash Set', priceOffset: 700, inStock: true },
    ],
  },
  {
    id: 'meenakari-box',
    name: 'Rajasthani Meenakari Storage Box',
    subtitle: 'Hand-painted floral enamel box',
    category: 'Rajasthani Handicrafts',
    origin: 'Bikaner',
    artisanGuild: 'Bikaner Meena Atelier',
    price: 799,
    originalPrice: 999,
    rating: 4.8,
    reviewCount: 64,
    badge: 'New Arrival',
    image: '/assets/akshat/prod-meenakari.jpg',
    imageAlt: 'Meenakari Storage Box',
    description: 'Hand-enamelled keepsake box.',
    materials: 'Wood & brass foil Meenakari',
    dimensions: '18 × 12 × 10 cm',
    variants: [{ id: 'std', label: 'Standard Box', inStock: true }],
  },
];

test('formatINR and getDiscountPercent compute clean Indian pricing', () => {
  assert.equal(formatINR(2499), '₹2,499');
  assert.equal(getDiscountPercent(2499, 3199), 22);
  assert.equal(getDiscountPercent(1199, 1499), 20);
  assert.equal(getDiscountPercent(1599, 2099), 24);
});

test('filterAndSortProducts filters by category, festive mode, and search query', () => {
  const puja = filterAndSortProducts(sampleProducts, {
    category: 'Puja & Spiritual',
    query: '',
    sortBy: 'featured',
  });
  assert.equal(puja.length, 1);
  assert.equal(puja[0].id, 'thali-7pc');

  const search = filterAndSortProducts(sampleProducts, {
    category: 'All',
    query: 'Meenakari',
    sortBy: 'featured',
  });
  assert.equal(search.length, 1);
  assert.equal(search[0].id, 'meenakari-box');
});

test('cart mutations and ₹999 free shipping threshold work accurately', () => {
  let cart = addToCartState([], sampleProducts[1], sampleProducts[1].variants[0], 1);
  const lowTotals = calculateCartTotals(cart);
  assert.equal(lowTotals.subtotal, 799);
  assert.equal(lowTotals.shipping, 99);
  assert.equal(lowTotals.freeShippingRemaining, 200);
  assert.equal(lowTotals.total, 898);

  cart = addToCartState(cart, sampleProducts[0], sampleProducts[0].variants[1], 1);
  const promoTotals = calculateCartTotals(cart, 'AKSHAT10');
  assert.equal(promoTotals.subtotal, 799 + 3199);
  assert.equal(promoTotals.discount, 400);
  assert.equal(promoTotals.shipping, 0);
  assert.equal(promoTotals.total, 3998 - 400);

  cart = updateCartItemQuantity(cart, 'meenakari-box', 'std', -1);
  assert.equal(cart.length, 1);
  cart = removeCartItem(cart, 'thali-7pc', 'deluxe');
  assert.equal(cart.length, 0);
});

test('validateCheckoutForm and createOrderRecord validate and build #AJ receipt', () => {
  const invalid = validateCheckoutForm({
    fullName: '',
    email: 'not-an-email',
    phone: '99',
    address: 'Abc',
    city: '',
    state: '',
    pinCode: '302',
    paymentMethod: 'cod',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.email);

  const validForm = {
    fullName: 'Asha Shekhawat',
    email: 'asha@example.com',
    phone: '9829012345',
    address: '21 Johari Bazaar, Near Hawa Mahal',
    city: 'Jaipur',
    state: 'Rajasthan',
    pinCode: '302003',
    paymentMethod: 'cashfree' as const,
  };
  assert.equal(validateCheckoutForm(validForm).valid, true);

  const cart = addToCartState([], sampleProducts[0], sampleProducts[0].variants[0], 1);
  const totals = calculateCartTotals(cart);
  const order = createOrderRecord(cart, validForm, totals, 2048, {
    merchantOrderId: 'AJ_170000_ab12cd',
    cfOrderId: '9876543',
    paymentStatus: 'PAID',
    environment: 'sandbox',
  });
  assert.equal(order.orderNumber, 'AJ-2048');
  assert.equal(order.merchantOrderId, 'AJ_170000_ab12cd');
  assert.equal(getEffectiveMerchantOrderId(order), 'AJ_170000_ab12cd');
  assert.equal(order.totals.shipping, 0);
  assert.equal(order.cashfree?.paymentStatus, 'PAID');
});

test('validateNewsletterEmail normalizes valid addresses and rejects invalid ones', () => {
  const good = validateNewsletterEmail('  Asha.Craft@Example.COM ');
  assert.equal(good.valid, true);
  assert.equal(good.normalized, 'asha.craft@example.com');

  assert.equal(validateNewsletterEmail('').valid, false);
  assert.equal(validateNewsletterEmail('invalid-email').valid, false);
  assert.equal(validateNewsletterEmail('no-domain@localhost').valid, false);
});

test('resolveCartItemsFromCatalog resolves authoritative prices and ignores invalid SKUs', () => {
  const resolved = resolveCartItemsFromCatalog(
    [
      { productId: 'thali-7pc', variantId: 'deluxe', quantity: 2 },
      { productId: 'fake-item', variantId: 'std', quantity: 5 },
      { productId: 'meenakari-box', variantId: 'std', quantity: 99 },
    ],
    sampleProducts
  );

  assert.equal(resolved.length, 2);
  assert.equal(resolved[0].unitPrice, 3199);
  assert.equal(resolved[0].quantity, 2);
  assert.equal(resolved[1].unitPrice, 799);
  assert.equal(resolved[1].quantity, 10);
});

test('buildOrderTrackingSteps transitions cleanly through payment, admin fulfillment, and dispatch milestones', () => {
  const awaiting = buildOrderTrackingSteps({
    paymentMethod: 'cashfree',
    paymentStatus: 'ACTIVE',
    ageSeconds: 45,
  });
  assert.equal(awaiting.fulfillmentStatus, 'Awaiting Online Payment Confirmation');
  assert.equal(awaiting.steps[1].completed, false);

  const codPacking = buildOrderTrackingSteps({
    paymentMethod: 'cod',
    paymentStatus: 'COD_PENDING',
    ageSeconds: 10,
  });
  assert.equal(codPacking.fulfillmentStatus, 'Hand-Packing at Jaipur Studio');
  assert.equal(codPacking.steps[1].completed, true);
  assert.equal(codPacking.steps[2].completed, true);
  assert.equal(codPacking.steps[3].completed, false);

  const paidDispatched = buildOrderTrackingSteps({
    paymentMethod: 'cashfree',
    paymentStatus: 'PAID',
    ageSeconds: 60,
  });
  assert.equal(paidDispatched.fulfillmentStatus, 'Dispatched from Jaipur Studio');
  assert.equal(paidDispatched.steps[3].completed, true);

  const delivered = buildOrderTrackingSteps({
    paymentMethod: 'cashfree',
    paymentStatus: 'PAID',
    ageSeconds: 2,
    fulfillmentStage: 'DELIVERED',
    courierNote: 'BlueDart AWB #882194 delivered safely.',
  });
  assert.equal(delivered.fulfillmentStatus, 'Delivered to Patron');
  assert.equal(delivered.steps[3].label, 'Delivered to Your Doorstep');
  assert.equal(delivered.steps[3].detail, 'BlueDart AWB #882194 delivered safely.');
  assert.equal(delivered.steps[3].completed, true);
});

test('sanitizeWishlistIds and sanitizeOrderForFirestore enforce schema bounds', () => {
  const manyIds = Array.from({ length: 65 }, (_, i) => `item-${i}`);
  manyIds.unshift('item-0');
  const cleanIds = sanitizeWishlistIds(manyIds);
  assert.equal(cleanIds.length, 50);

  const cart = addToCartState([], sampleProducts[0], sampleProducts[0].variants[0], 1);
  const totals = calculateCartTotals(cart);
  const order = createOrderRecord(
    cart,
    {
      fullName: 'Asha',
      email: 'ASHA@EXAMPLE.COM',
      phone: '+91 98290-12345',
      address: '21 Johari Bazaar, Jaipur',
      city: 'Jaipur',
      state: 'Rajasthan',
      pinCode: '302003',
      paymentMethod: 'cod',
    },
    totals,
    9912
  );
  const sanitized = sanitizeOrderForFirestore(order, 'user_123');
  assert.equal(sanitized.customerPhone, '9829012345');
  assert.equal(sanitized.customerEmail, 'asha@example.com');
  assert.equal(sanitized.shippingPinCode, '302003');
  assert.equal(sanitized.fulfillmentStage, 'ORDER_RECEIVED');
});

test('calculateGSTBreakdown computes CGST, SGST, and taxable value cleanly', () => {
  const gst = calculateGSTBreakdown(2499);
  assert.equal(gst.taxableValue + gst.cgst + gst.sgst, 2499);
  assert.equal(gst.cgst + gst.sgst, gst.totalTax);
  assert.ok(gst.totalTax > 0);
});

test('calculateInvoiceSummary reconciles line items, discounts, GST, shipping, and grand total to the exact paisa', () => {
  let cart = addToCartState([], sampleProducts[0], sampleProducts[0].variants[0], 2);
  cart = addToCartState(cart, sampleProducts[1], sampleProducts[1].variants[0], 1);
  const cartTotals = calculateCartTotals(cart, 'AKSHAT10');
  const invoice = calculateInvoiceSummary(cart, cartTotals);

  assert.equal(invoice.itemsSubtotal, 2499 * 2 + 799);
  assert.equal(invoice.discount, cartTotals.discount);
  assert.equal(invoice.shipping, 0);
  assert.equal(
    Math.round((invoice.taxableAmount + invoice.gstTotal) * 100),
    Math.round(invoice.taxableSubtotal * 100)
  );
  assert.equal(
    Math.round((invoice.cgst + invoice.sgst) * 100),
    Math.round(invoice.gstTotal * 100)
  );
  assert.equal(
    Math.round((invoice.itemsSubtotal - invoice.discount + invoice.shipping) * 100),
    Math.round(invoice.grandTotal * 100)
  );
  assert.equal(invoice.grandTotal, cartTotals.total);
  assert.equal(formatINRPaise(invoice.grandTotal), `₹${cartTotals.total.toLocaleString('en-IN')}.00`);

  const smallCart = addToCartState([], sampleProducts[1], sampleProducts[1].variants[0], 1);
  const smallTotals = calculateCartTotals(smallCart);
  const smallInvoice = calculateInvoiceSummary(smallCart, smallTotals);
  assert.equal(smallInvoice.itemsSubtotal, 799);
  assert.equal(smallInvoice.shipping, 99);
  assert.equal(smallInvoice.grandTotal, 898);
});

test('reconstructItemsFromSummary restores real catalog items and quantities from cloud summary text', () => {
  const recovered = reconstructItemsFromSummary(
    'Brass Puja Thali Set (7 Pcs) (9-Piece Kalash Set) x2, Rajasthani Meenakari Storage Box (Standard Box) x1',
    7197,
    sampleProducts
  );
  assert.equal(recovered.items.length, 2);
  assert.equal(recovered.items[0].name, 'Brass Puja Thali Set (7 Pcs)');
  assert.equal(recovered.items[0].variantLabel, '9-Piece Kalash Set');
  assert.equal(recovered.items[0].unitPrice, 3199);
  assert.equal(recovered.items[0].quantity, 2);
  assert.equal(recovered.items[1].name, 'Rajasthani Meenakari Storage Box');
  assert.equal(recovered.items[1].unitPrice, 799);
  assert.equal(recovered.totals.subtotal, 7197);
  assert.equal(recovered.totals.total, 7197);
});

test('createOrderRecord, buildOrderTrackingSteps, and Firestore sanitizers support Razorpay and refunds cleanly', () => {
  const cart = addToCartState([], sampleProducts[0], sampleProducts[0].variants[0], 1);
  const totals = calculateCartTotals(cart);
  const form = {
    fullName: 'Rohan Sharma',
    email: 'rohan@example.com',
    phone: '9876543210',
    address: 'A-104, Suraj Apartments, Vaishali Nagar',
    city: 'Jaipur',
    state: 'Rajasthan',
    pinCode: '302021',
    paymentMethod: 'razorpay' as const,
  };

  const rzpOrder = createOrderRecord(
    cart,
    form,
    totals,
    4321,
    undefined,
    'AJ_170000_rzp1',
    {
      merchantOrderId: 'AJ_170000_rzp1',
      razorpayOrderId: 'order_TestRzp123',
      razorpayPaymentId: 'pay_TestRzp456',
      paymentStatus: 'PAID',
      method: 'upi',
      methodDetail: 'UPI (rohan@okicici)',
      captured: true,
      signatureVerified: true,
      environment: 'test',
    }
  );
  assert.equal(rzpOrder.orderNumber, 'AJ-4321');
  assert.equal(getEffectiveMerchantOrderId(rzpOrder), 'AJ_170000_rzp1');
  assert.equal(rzpOrder.status, 'Paid via Razorpay (PAID)');

  const sanitizedOrder = sanitizeOrderForFirestore(rzpOrder, 'uid_rohan');
  assert.equal(sanitizedOrder.paymentMethod, 'razorpay');
  assert.equal(sanitizedOrder.razorpayOrderId, 'order_TestRzp123');
  assert.equal(sanitizedOrder.razorpayPaymentId, 'pay_TestRzp456');
  assert.equal(sanitizedOrder.paymentGatewayMethod, 'UPI (rohan@okicici)');
  assert.equal(sanitizedOrder.environment, 'test');

  const sanitizedTx = sanitizeTransactionForFirestore({
    transactionId: 'pay_TestRzp456',
    merchantOrderId: 'AJ_170000_rzp1',
    orderNumber: 'AJ-4321',
    userId: 'uid_rohan',
    razorpayOrderId: 'order_TestRzp123',
    razorpayPaymentId: 'pay_TestRzp456',
    amount: totals.total,
    status: 'captured',
    method: 'upi',
    methodDetail: 'UPI (rohan@okicici)',
    signatureVerified: true,
    captured: true,
    environment: 'test',
  });
  assert.equal(sanitizedTx.transactionId, 'pay_TestRzp456');
  assert.equal(sanitizedTx.captured, true);
  assert.equal(sanitizedTx.signatureVerified, true);

  const failedSteps = buildOrderTrackingSteps({
    paymentMethod: 'razorpay',
    paymentStatus: 'FAILED',
    ageSeconds: 10,
  });
  assert.equal(failedSteps.fulfillmentStatus, 'Payment Failed — Retry Available');
  assert.equal(failedSteps.steps[1].completed, false);

  const partialRefundSteps = buildOrderTrackingSteps({
    paymentMethod: 'razorpay',
    paymentStatus: 'PARTIALLY_REFUNDED',
    ageSeconds: 100,
  });
  assert.equal(partialRefundSteps.fulfillmentStatus, 'Partially Refunded via Razorpay');
  assert.equal(partialRefundSteps.steps[1].label, 'Payment Partially Refunded (Razorpay)');

  const fullRefundSteps = buildOrderTrackingSteps({
    paymentMethod: 'razorpay',
    paymentStatus: 'REFUNDED',
    ageSeconds: 100,
  });
  assert.equal(fullRefundSteps.fulfillmentStatus, 'Refunded via Razorpay');
});

test('CATALOG_PRODUCTS contains curated devotional & Rajasthani craft items including Ghee, Pooja Kits, and Gift Packaging', () => {
  assert.ok(CATALOG_PRODUCTS.length >= 30);
  assert.equal(CATALOG_PRODUCTS.length, 31);

  const ids = new Set(CATALOG_PRODUCTS.map((p) => p.id));
  assert.equal(ids.size, CATALOG_PRODUCTS.length);

  const ghee = CATALOG_PRODUCTS.find((p) => p.id === 'a2-bilona-cow-ghee-jar');
  assert.ok(ghee);
  assert.equal(ghee.category, 'Puja & Spiritual');
  assert.ok(ghee.variants.length >= 2);

  const poojaKit = CATALOG_PRODUCTS.find((p) => p.id === 'sampoorna-pooja-samagri-kit');
  assert.ok(poojaKit);
  assert.equal(poojaKit.category, 'Puja & Spiritual');

  const giftWrap = CATALOG_PRODUCTS.find((p) => p.id === 'heritage-gift-box-wrap');
  assert.ok(giftWrap);
  assert.equal(giftWrap.category, 'Gifts & Festive');
  assert.equal(giftWrap.variants.length, 2);

  for (const product of CATALOG_PRODUCTS) {
    assert.ok(product.price > 0, `${product.id} price must be positive`);
    assert.ok(product.originalPrice >= product.price, `${product.id} MRP >= price`);
    assert.ok(product.variants.length >= 1, `${product.id} needs >= 1 variant`);
    assert.ok(product.image.startsWith('/'), `${product.id} image should be a local asset path`);
  }
});

test('POOJA10 promo, Shubh Sandesh gift notes, saved addresses, and pooja subscription sanitizers work cleanly', () => {
  const poojaDiscount = evaluatePromoCode('pooja10', 2000);
  assert.equal(poojaDiscount.valid, true);
  assert.equal(poojaDiscount.discount, 200);

  const giftNote = buildGiftNoteText('Maa & Babuji', 'Shubh Deepavali blessings.');
  assert.equal(giftNote, 'For Maa & Babuji: Shubh Deepavali blessings.');

  const cart = addToCartState([], sampleProducts[0], sampleProducts[0].variants[0], 1);
  const totals = calculateCartTotals(cart, 'POOJA10');
  const order = createOrderRecord(
    cart,
    {
      fullName: 'Asha',
      email: 'asha@example.com',
      phone: '9829012345',
      address: '21 Johari Bazaar, Jaipur',
      city: 'Jaipur',
      state: 'Rajasthan',
      pinCode: '302003',
      paymentMethod: 'cod',
      giftWrap: 'trunk',
      giftRecipient: 'Maa & Babuji',
      giftMessage: 'Shubh Deepavali blessings.',
    },
    totals,
    8080
  );
  assert.equal(order.giftNote, 'For Maa & Babuji: Shubh Deepavali blessings.');
  const sanitizedOrder = sanitizeOrderForFirestore(order, 'uid_test');
  assert.equal(sanitizedOrder.giftNote, 'For Maa & Babuji: Shubh Deepavali blessings.');

  const cleanAddr = sanitizeSavedAddressForFirestore(
    {
      addressId: 'addr 1',
      label: 'Temple / Mandir',
      fullName: 'Pt. Ramesh Sharma',
      email: 'RAMESH@EXAMPLE.COM',
      phone: '+91 98290-55555',
      address: '14 Govind Dev Ji Marg',
      city: 'Jaipur',
      state: 'Rajasthan',
      pinCode: '302002',
      isDefault: true,
    },
    'uid_test'
  );
  assert.equal(cleanAddr.addressId, 'addr_1');
  assert.equal(cleanAddr.label, 'Temple / Mandir');
  assert.equal(cleanAddr.phone, '9829055555');
  assert.equal(cleanAddr.pinCode, '302002');
  assert.equal(cleanAddr.isDefault, true);

  const cleanSub = sanitizePoojaSubscriptionForFirestore(
    {
      subscriptionId: 'sub_daily_1',
      planName: 'Daily Aarti Refill Box',
      frequency: 'monthly',
      preferredDay: 'purnima',
      status: 'ACTIVE',
      itemSummary: 'A2 Desi Bilona Cow Ghee x1',
      itemsSpec: [{ productId: 'a2-bilona-cow-ghee-jar', variantId: '500ml-jar', quantity: 1 }],
      estimatedTotal: 1169,
      createdAtIso: new Date().toISOString(),
      updatedAtIso: new Date().toISOString(),
    },
    'uid_test'
  );
  assert.equal(cleanSub.frequency, 'monthly');
  assert.equal(cleanSub.preferredDay, 'purnima');
  assert.equal(cleanSub.status, 'ACTIVE');
  assert.equal(cleanSub.estimatedTotal, 1169);
});

import {
  buildDefaultReferralCode,
  sanitizeLoyaltyEntryForFirestore,
  sanitizeReferralForFirestore,
} from './commerce';
import {
  ASTHA_SUTRA_ENTRIES,
  calculatePanchangForDate,
  HINDU_FESTIVALS,
} from '../data/devotional';
import {
  buildSerialForProduct,
  FEATURED_AUTHENTICITY_SERIALS,
  resolveAuthenticityRecord,
} from '../data/authenticity';

test('KIT12, JYOTI10, AJREF referral codes, and PUNYA100 loyalty vouchers evaluate accurately', () => {
  const kitPromo = evaluatePromoCode('KIT12', 2000);
  assert.equal(kitPromo.valid, true);
  assert.equal(kitPromo.discount, 240);

  const jyotiPromo = evaluatePromoCode('jyoti10', 1500);
  assert.equal(jyotiPromo.valid, true);
  assert.equal(jyotiPromo.discount, 150);

  const personalRef = evaluatePromoCode('AJREFJAIPUR9', 1500);
  assert.equal(personalRef.valid, true);
  assert.equal(personalRef.discount, 150);

  const lowPunya = evaluatePromoCode('PUNYA100', 500);
  assert.equal(lowPunya.valid, false);
  const okPunya = evaluatePromoCode('PUNYA100', 999);
  assert.equal(okPunya.valid, true);
  assert.equal(okPunya.discount, 100);
});

test('loyalty and referral Firestore sanitizers enforce schema bounds cleanly', () => {
  const refCode = buildDefaultReferralCode('B5qKNS2zjxdzy2GWaA8');
  assert.ok(refCode.startsWith('AJREF'));
  assert.ok(refCode.length >= 6);

  const cleanLoyalty = sanitizeLoyaltyEntryForFirestore(
    {
      entryId: 'panchang 2026-12-01',
      type: 'EARN_PANCHANG',
      pointsDelta: 25,
      description: 'Daily Panchang check-in',
      referenceId: '2026-12-01',
      createdAtIso: new Date().toISOString(),
    },
    'uid_test_1'
  );
  assert.equal(cleanLoyalty.entryId, 'panchang_2026-12-01');
  assert.equal(cleanLoyalty.pointsDelta, 25);

  const cleanReferral = sanitizeReferralForFirestore({
    code: 'ajref-1234',
    ownerUid: 'uid_test_1',
    ownerFirstName: 'Asha',
    usesCount: 3,
  });
  assert.equal(cleanReferral.code, 'AJREF-1234');
  assert.equal(cleanReferral.usesCount, 3);
});

test('Panchang calculator, Hindu festivals, Astha Sutra, and QR authenticity align cleanly with catalog SKUs', () => {
  const catalogIds = new Set(CATALOG_PRODUCTS.map((p) => p.id));

  const panchang = calculatePanchangForDate('2026-11-08');
  assert.ok(panchang.vikramSamvatYear >= 2082);
  assert.ok(panchang.tithiName.length > 0);
  assert.ok(panchang.nakshatra.length > 0);
  assert.ok(panchang.recommendedProductIds.length > 0);
  for (const id of panchang.recommendedProductIds) {
    assert.ok(catalogIds.has(id), `Panchang recommended ID ${id} must exist in catalog`);
  }

  for (const fest of HINDU_FESTIVALS) {
    for (const id of fest.recommendedProductIds) {
      assert.ok(catalogIds.has(id), `Festival ${fest.id} ID ${id} must exist in catalog`);
    }
  }

  assert.ok(ASTHA_SUTRA_ENTRIES.length >= 5);
  for (const sutra of ASTHA_SUTRA_ENTRIES) {
    assert.ok(sutra.sanskritLines.length > 0);
    assert.ok(sutra.transliterationLines.length > 0);
    for (const id of sutra.essentialProductIds) {
      assert.ok(catalogIds.has(id), `Sutra ${sutra.id} ID ${id} must exist in catalog`);
    }
  }

  for (const preset of FEATURED_AUTHENTICITY_SERIALS) {
    assert.ok(
      catalogIds.has(preset.productId),
      `Authenticity preset ${preset.serialCode} productId ${preset.productId} must exist in catalog`
    );
    const cert = resolveAuthenticityRecord(preset.serialCode, CATALOG_PRODUCTS);
    assert.ok(cert);
    assert.equal(cert.verified, true);
    assert.equal(cert.productId, preset.productId);
  }

  const skuSerial = buildSerialForProduct('brass-shankh-garud-stand', 1);
  const skuCert = resolveAuthenticityRecord(
    `https://akshatjyoti.in/?verify=${skuSerial}`,
    CATALOG_PRODUCTS
  );
  assert.ok(skuCert);
  assert.equal(skuCert.verified, true);
  assert.equal(skuCert.productId, 'brass-shankh-garud-stand');
});



import type {
  CartItem,
  CartTotals,
  CheckoutFormState,
  FulfillmentStage,
  LoyaltyEntry,
  OrderRecord,
  OrderTrackingStep,
  PaymentMethod,
  PoojaSubscription,
  Product,
  ProductCategory,
  ProductVariant,
  RazorpayPaymentMetadata,
  ReferralProfile,
  SavedAddress,
  SortOption,
} from '../types/store.ts';

export const FREE_SHIPPING_THRESHOLD = 999;
export const STANDARD_SHIPPING_FEE = 99;

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function getDiscountPercent(price: number, originalPrice: number): number {
  if (originalPrice <= price || originalPrice <= 0) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

export function getVariantPrice(product: Product, variant: ProductVariant): number {
  return Math.max(0, product.price + (variant.priceOffset ?? 0));
}

export interface FilterCriteria {
  category: ProductCategory;
  query: string;
  sortBy: SortOption;
  wishlistOnly?: boolean;
  wishlistIds?: string[];
  festiveOnly?: boolean;
}

export function filterAndSortProducts(
  products: Product[],
  criteria: FilterCriteria
): Product[] {
  const normalizedQuery = criteria.query.trim().toLowerCase();
  const wishlistSet = new Set(criteria.wishlistIds ?? []);

  const filtered = products.filter((product) => {
    if (criteria.wishlistOnly && !wishlistSet.has(product.id)) {
      return false;
    }
    if (
      criteria.festiveOnly &&
      product.category !== 'Puja & Spiritual' &&
      product.category !== 'Gifts & Festive' &&
      product.category !== 'Idols & Statues'
    ) {
      return false;
    }
    if (criteria.category !== 'All' && product.category !== criteria.category) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const searchable = [
      product.name,
      product.subtitle,
      product.category,
      product.origin,
      product.artisanGuild,
      product.materials,
      product.description,
    ]
      .join(' ')
      .toLowerCase();
    return searchable.includes(normalizedQuery);
  });

  if (criteria.sortBy === 'price-asc') {
    return [...filtered].sort((a, b) => a.price - b.price);
  }
  if (criteria.sortBy === 'price-desc') {
    return [...filtered].sort((a, b) => b.price - a.price);
  }
  if (criteria.sortBy === 'rating-desc') {
    return [...filtered].sort((a, b) => b.reviewCount - a.reviewCount);
  }
  return filtered;
}

export function addToCartState(
  items: CartItem[],
  product: Product,
  variant: ProductVariant,
  quantity = 1
): CartItem[] {
  const safeQty = Math.max(1, Math.min(10, Math.floor(quantity)));
  const unitPrice = getVariantPrice(product, variant);
  const existingIndex = items.findIndex(
    (item) => item.productId === product.id && item.variantId === variant.id
  );

  if (existingIndex >= 0) {
    return items.map((item, idx) =>
      idx === existingIndex
        ? { ...item, quantity: Math.min(10, item.quantity + safeQty) }
        : item
    );
  }

  return [
    ...items,
    {
      productId: product.id,
      variantId: variant.id,
      variantLabel: variant.label,
      name: product.name,
      origin: product.origin,
      unitPrice,
      quantity: safeQty,
      image: product.image,
    },
  ];
}

export function updateCartItemQuantity(
  items: CartItem[],
  productId: string,
  variantId: string,
  delta: number
): CartItem[] {
  return items
    .map((item) => {
      if (item.productId !== productId || item.variantId !== variantId) {
        return item;
      }
      return { ...item, quantity: Math.min(10, item.quantity + delta) };
    })
    .filter((item) => item.quantity > 0);
}

export function removeCartItem(
  items: CartItem[],
  productId: string,
  variantId: string
): CartItem[] {
  return items.filter(
    (item) => !(item.productId === productId && item.variantId === variantId)
  );
}

export function evaluatePromoCode(
  code: string,
  subtotal: number
): { discount: number; label: string | null; valid: boolean } {
  const normalized = code.trim().toUpperCase();
  if (!normalized || subtotal <= 0) {
    return { discount: 0, label: null, valid: false };
  }
  if (normalized === 'AKSHAT10' || normalized === 'PADHARO10') {
    const discount = Math.round(subtotal * 0.1);
    return { discount, label: `${normalized} (10% Royal Blessing)`, valid: true };
  }
  if (normalized === 'POOJA10') {
    const discount = Math.round(subtotal * 0.1);
    return { discount, label: 'POOJA10 (10% Monthly Ritual Blessing)', valid: true };
  }
  if (normalized === 'KIT12') {
    const discount = Math.round(subtotal * 0.12);
    return { discount, label: 'KIT12 (12% Custom Pooja Kit Blessing)', valid: true };
  }
  if (normalized === 'JYOTI10' || /^AJREF[A-Z0-9]{4,16}$/.test(normalized) || /^AJ-REF-[A-Z0-9]{4,16}$/.test(normalized)) {
    const discount = Math.round(subtotal * 0.1);
    return { discount, label: `${normalized} (10% Friend Referral Blessing)`, valid: true };
  }
  if (normalized === 'PUNYA100' && subtotal >= 799) {
    return { discount: 100, label: 'PUNYA100 (₹100 Loyalty Points Reward)', valid: true };
  }
  if (normalized === 'FESTIVE500' && subtotal >= 2999) {
    return { discount: 500, label: 'FESTIVE500 (₹500 Off)', valid: true };
  }
  return { discount: 0, label: null, valid: false };
}

export function calculateCartTotals(items: CartItem[], promoCode = ''): CartTotals {
  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const promo = evaluatePromoCode(promoCode, subtotal);
  const discountedSubtotal = Math.max(0, subtotal - promo.discount);
  const shipping =
    subtotal === 0 || discountedSubtotal >= FREE_SHIPPING_THRESHOLD
      ? 0
      : STANDARD_SHIPPING_FEE;
  const freeShippingRemaining =
    subtotal === 0
      ? FREE_SHIPPING_THRESHOLD
      : Math.max(0, FREE_SHIPPING_THRESHOLD - discountedSubtotal);

  return {
    subtotal,
    discount: promo.discount,
    discountLabel: promo.label,
    shipping,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    freeShippingRemaining,
    total: discountedSubtotal + shipping,
    itemCount,
  };
}

export type CheckoutFieldErrors = Partial<Record<keyof CheckoutFormState, string>>;

export function validateNewsletterEmail(email: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = email.trim().toLowerCase();
  if (!normalized) {
    return { valid: false, normalized, error: 'Please enter your email address.' };
  }
  if (normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Enter a valid email address (e.g. name@example.com).',
    };
  }
  return { valid: true, normalized };
}

export interface RequestedCartItemInput {
  productId: string;
  variantId: string;
  quantity: number;
}

export function resolveCartItemsFromCatalog(
  requestedItems: RequestedCartItemInput[],
  catalog: Product[]
): CartItem[] {
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    return [];
  }

  let resolved: CartItem[] = [];
  for (const entry of requestedItems) {
    if (!entry || typeof entry.productId !== 'string' || typeof entry.variantId !== 'string') {
      continue;
    }
    const product = catalog.find((p) => p.id === entry.productId);
    if (!product) continue;
    const variant = product.variants.find((v) => v.id === entry.variantId && v.inStock);
    if (!variant) continue;
    const qty = Number.isFinite(entry.quantity)
      ? Math.max(1, Math.min(10, Math.floor(entry.quantity)))
      : 1;
    resolved = addToCartState(resolved, product, variant, qty);
  }
  return resolved;
}

export function validateCheckoutForm(form: CheckoutFormState): {
  valid: boolean;
  errors: CheckoutFieldErrors;
} {
  const errors: CheckoutFieldErrors = {};
  if (form.fullName.trim().length < 2) {
    errors.fullName = 'Please enter your full name.';
  }
  const emailCheck = validateNewsletterEmail(form.email ?? '');
  if (!emailCheck.valid) {
    errors.email = emailCheck.error;
  }
  const digits = form.phone.replace(/\D/g, '');
  if (digits.length !== 10) {
    errors.phone = 'Enter a valid 10-digit mobile number.';
  }
  if (form.address.trim().length < 8) {
    errors.address = 'Enter house number, street, or locality.';
  }
  if (form.city.trim().length < 2) {
    errors.city = 'Please enter your city.';
  }
  if (form.state.trim().length < 2) {
    errors.state = 'Please enter your state.';
  }
  const pinDigits = form.pinCode.trim();
  if (!/^\d{6}$/.test(pinDigits)) {
    errors.pinCode = 'Enter a valid 6-digit PIN code.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function getEffectiveMerchantOrderId(order: OrderRecord): string {
  if (order.merchantOrderId && order.merchantOrderId.trim().length > 0) {
    return order.merchantOrderId.trim();
  }
  if (order.razorpay?.merchantOrderId) {
    return order.razorpay.merchantOrderId;
  }
  if (order.cashfree?.merchantOrderId) {
    return order.cashfree.merchantOrderId;
  }
  const cleanNum = order.orderNumber.replace(/[^A-Za-z0-9]/g, '');
  return `AJ_${cleanNum || '0000'}`;
}

export function buildGiftNoteText(
  recipient?: string,
  message?: string
): string | undefined {
  const cleanRecipient = (recipient ?? '').trim().slice(0, 60);
  const cleanMessage = (message ?? '').trim().slice(0, 170);
  if (!cleanRecipient && !cleanMessage) return undefined;
  const combined =
    cleanRecipient && cleanMessage
      ? `For ${cleanRecipient}: ${cleanMessage}`
      : cleanRecipient
        ? `For ${cleanRecipient}`
        : cleanMessage;
  return combined.slice(0, 240);
}

export function createOrderRecord(
  items: CartItem[],
  form: CheckoutFormState,
  totals: CartTotals,
  seedNumber?: number,
  cashfree?: OrderRecord['cashfree'],
  merchantOrderIdOverride?: string,
  razorpay?: RazorpayPaymentMetadata
): OrderRecord {
  const suffix = seedNumber ?? Math.floor(1000 + Math.random() * 9000);
  const generatedMerchantId =
    razorpay?.merchantOrderId ??
    cashfree?.merchantOrderId ??
    merchantOrderIdOverride ??
    `AJ_${Date.now()}_${suffix}`;

  const status = razorpay
    ? `Paid via Razorpay (${razorpay.paymentStatus})`
    : cashfree
      ? `Paid via Cashfree (${cashfree.paymentStatus})`
      : 'Confirmed — Preparing Shipment';

  const giftNote = buildGiftNoteText(form.giftRecipient, form.giftMessage);

  return {
    orderNumber: `AJ-${suffix}`,
    merchantOrderId: generatedMerchantId,
    createdAt: new Date().toISOString(),
    items: items.map((item) => ({ ...item })),
    totals: { ...totals },
    customer: { ...form },
    status,
    ...(giftNote ? { giftNote } : {}),
    cashfree,
    razorpay,
  };
}

export function getFulfillmentStageLabel(stage: FulfillmentStage): string {
  switch (stage) {
    case 'PACKING_JAIPUR':
      return 'Hand-Packing at Jaipur Studio';
    case 'DISPATCHED':
      return 'Dispatched from Jaipur Studio';
    case 'DELIVERED':
      return 'Delivered to Patron';
    default:
      return 'Confirmed — Preparing Shipment';
  }
}

export function buildOrderTrackingSteps(params: {
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  ageSeconds: number;
  fulfillmentStage?: FulfillmentStage;
  courierNote?: string;
}): {
  fulfillmentStatus: string;
  steps: OrderTrackingStep[];
} {
  const normalizedStatus = params.paymentStatus.toUpperCase();
  const isPaid = normalizedStatus === 'PAID' || normalizedStatus === 'CAPTURED';
  const isRefunded =
    normalizedStatus === 'REFUNDED' || normalizedStatus === 'PARTIALLY_REFUNDED';
  const isFailed = normalizedStatus === 'FAILED';
  const isCod = params.paymentMethod === 'cod';
  const paymentReady = isPaid || isCod;
  const gatewayLabel = params.paymentMethod === 'cashfree' ? 'Cashfree' : 'Razorpay';

  const explicitStage = params.fulfillmentStage;
  const isDelivered = explicitStage === 'DELIVERED';
  const isDispatched =
    isDelivered ||
    explicitStage === 'DISPATCHED' ||
    (!explicitStage && paymentReady && params.ageSeconds >= 30);
  const isPackingDone =
    isDispatched ||
    explicitStage === 'PACKING_JAIPUR' ||
    (!explicitStage && paymentReady && params.ageSeconds >= 5);

  const fulfillmentStatus = isRefunded
    ? normalizedStatus === 'PARTIALLY_REFUNDED'
      ? 'Partially Refunded via Razorpay'
      : 'Refunded via Razorpay'
    : isFailed
      ? 'Payment Failed — Retry Available'
      : !paymentReady
        ? 'Awaiting Online Payment Confirmation'
        : explicitStage
          ? getFulfillmentStageLabel(explicitStage)
          : isDispatched
            ? 'Dispatched from Jaipur Studio'
            : isPackingDone
              ? 'Hand-Packing at Jaipur Studio'
              : 'Confirmed — Preparing Shipment';

  const steps: OrderTrackingStep[] = [
    {
      key: 'placed',
      label: 'Order Received',
      detail: 'Your Akshat Jyoti order details are registered.',
      completed: true,
      current: !paymentReady && !isRefunded,
    },
    {
      key: 'payment',
      label: isRefunded
        ? `Payment ${normalizedStatus === 'PARTIALLY_REFUNDED' ? 'Partially Refunded' : 'Refunded'} (${gatewayLabel})`
        : isPaid
          ? `Payment Verified (${gatewayLabel})`
          : isFailed
            ? `Payment Failed (${gatewayLabel})`
            : isCod
              ? 'Cash on Delivery Confirmed'
              : `Awaiting ${gatewayLabel} Payment`,
      detail: isRefunded
        ? 'Refund has been initiated/processed back to your original payment method.'
        : isPaid
          ? `Instant online payment captured and verified by ${gatewayLabel}.`
          : isFailed
            ? `Last payment attempt did not succeed. Retry online via ${gatewayLabel}.`
            : isCod
              ? 'Payable in cash or UPI upon doorstep arrival.'
              : `Complete payment via ${gatewayLabel} to confirm and prioritize dispatch.`,
      completed: paymentReady || isRefunded,
      current: paymentReady && !isPackingDone && !isRefunded,
    },
    {
      key: 'packing',
      label: 'Artisan Craft Inspection & Packing',
      detail: 'Protective heritage wrapping by our Johari Bazaar team.',
      completed: isPackingDone && !isRefunded,
      current: isPackingDone && !isDispatched && !isRefunded,
    },
    {
      key: 'dispatched',
      label: isDelivered ? 'Delivered to Your Doorstep' : 'Dispatched from Jaipur',
      detail:
        params.courierNote && params.courierNote.trim().length > 0
          ? params.courierNote.trim()
          : isDelivered
            ? 'Delivered safely by our heritage logistics partner.'
            : 'Expected arrival within 3–5 business days across India.',
      completed: isDispatched && !isRefunded,
      current: isDispatched && !isRefunded,
    },
  ];

  return { fulfillmentStatus, steps };
}

export function sanitizeWishlistIds(ids: string[]): string[] {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    if (typeof id !== 'string') continue;
    const trimmed = id.trim().slice(0, 80);
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    unique.push(trimmed);
    if (unique.length >= 50) break;
  }
  return unique;
}

export function sanitizeOrderForFirestore(order: OrderRecord, userId: string) {
  const merchantOrderId = getEffectiveMerchantOrderId(order)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
  const rawPin = (order.customer.pinCode ?? '').replace(/\D/g, '').slice(0, 6).padEnd(6, '0');
  const rawPhone = (order.customer.phone ?? '').replace(/\D/g, '').slice(-10) || '0000000000';
  const itemCount = Math.max(
    1,
    Math.min(
      50,
      order.items.reduce((sum, item) => sum + Math.max(1, Math.floor(item.quantity)), 0)
    )
  );
  const itemSummary = order.items
    .map((item) => `${item.name} (${item.variantLabel}) x${item.quantity}`)
    .join(', ')
    .slice(0, 600);

  const normalizedPaymentMethod: PaymentMethod =
    order.customer.paymentMethod === 'razorpay'
      ? 'razorpay'
      : order.customer.paymentMethod === 'cashfree'
        ? 'cashfree'
        : 'cod';

  const paymentStatus = (
    order.razorpay?.paymentStatus ||
    order.cashfree?.paymentStatus ||
    (normalizedPaymentMethod === 'cod' ? 'COD_CONFIRMED' : 'ACTIVE')
  ).slice(0, 40);

  const environment =
    order.razorpay?.environment ?? order.cashfree?.environment ?? undefined;
  const giftNote =
    (order.giftNote || buildGiftNoteText(order.customer.giftRecipient, order.customer.giftMessage))?.slice(
      0,
      240
    );

  return {
    merchantOrderId: merchantOrderId.length >= 4 ? merchantOrderId : `AJ_${merchantOrderId}`.padEnd(6, '0'),
    orderNumber: (order.orderNumber || 'AJ-0000').slice(0, 24),
    userId: userId.slice(0, 128),
    customerName: (order.customer.fullName || 'Patron').trim().slice(0, 100),
    customerEmail: (order.customer.email || 'patron@akshatjyoti.in').trim().toLowerCase().slice(0, 254),
    customerPhone: rawPhone.slice(0, 15),
    shippingCity: (order.customer.city || 'Jaipur').trim().slice(0, 80),
    shippingState: (order.customer.state || 'Rajasthan').trim().slice(0, 80),
    shippingPinCode: rawPin,
    shippingAddress: (order.customer.address || 'Johari Bazaar').trim().slice(0, 300),
    itemCount,
    itemSummary: itemSummary || 'Heritage Craft Item',
    totalAmount: Math.max(1, Math.min(1000000, Math.round(order.totals.total))),
    paymentMethod: normalizedPaymentMethod,
    paymentStatus,
    fulfillmentStage: order.fulfillmentStage ?? ('ORDER_RECEIVED' as FulfillmentStage),
    ...(order.courierNote ? { courierNote: order.courierNote.slice(0, 300) } : {}),
    ...(giftNote ? { giftNote } : {}),
    ...(order.cashfree?.cfOrderId ? { cfOrderId: order.cashfree.cfOrderId.slice(0, 64) } : {}),
    ...(order.razorpay?.razorpayOrderId
      ? { razorpayOrderId: order.razorpay.razorpayOrderId.slice(0, 64) }
      : {}),
    ...(order.razorpay?.razorpayPaymentId
      ? { razorpayPaymentId: order.razorpay.razorpayPaymentId.slice(0, 64) }
      : {}),
    ...(order.razorpay?.methodDetail || order.razorpay?.method
      ? {
          paymentGatewayMethod: (
            order.razorpay.methodDetail ||
            order.razorpay.method ||
            ''
          ).slice(0, 120),
        }
      : {}),
    ...(order.razorpay?.refundId ? { refundId: order.razorpay.refundId.slice(0, 64) } : {}),
    ...(order.razorpay?.refundStatus
      ? { refundStatus: order.razorpay.refundStatus.slice(0, 40) }
      : {}),
    ...(typeof order.razorpay?.refundedAmount === 'number' && order.razorpay.refundedAmount > 0
      ? { refundedAmount: roundINR(order.razorpay.refundedAmount) }
      : {}),
    ...(environment ? { environment } : {}),
  };
}

export function sanitizeSavedAddressForFirestore(addr: SavedAddress, userId: string) {
  const cleanId = (addr.addressId || `addr_${Date.now()}`)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
  const rawPin = (addr.pinCode ?? '').replace(/\D/g, '').slice(0, 6).padEnd(6, '0');
  const rawPhone = (addr.phone ?? '').replace(/\D/g, '').slice(-10) || '0000000000';
  const validLabel =
    addr.label === 'Temple / Mandir' || addr.label === 'Office' || addr.label === 'Family'
      ? addr.label
      : 'Home';

  return {
    addressId: cleanId.length >= 2 ? cleanId : `addr_${cleanId}`.padEnd(4, '0'),
    userId: userId.slice(0, 128),
    label: validLabel,
    fullName: (addr.fullName || 'Patron').trim().slice(0, 100),
    email: (addr.email || 'patron@akshatjyoti.in').trim().toLowerCase().slice(0, 254),
    phone: rawPhone.slice(0, 15),
    address: (addr.address || 'Johari Bazaar').trim().slice(0, 300),
    city: (addr.city || 'Jaipur').trim().slice(0, 80),
    state: (addr.state || 'Rajasthan').trim().slice(0, 80),
    pinCode: rawPin,
    isDefault: Boolean(addr.isDefault),
  };
}

export function sanitizePoojaSubscriptionForFirestore(
  sub: PoojaSubscription,
  userId: string
) {
  const cleanId = (sub.subscriptionId || `sub_${Date.now()}`)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
  const frequency =
    sub.frequency === 'biweekly' || sub.frequency === 'bimonthly' ? sub.frequency : 'monthly';
  const preferredDay =
    sub.preferredDay === 'purnima' || sub.preferredDay === '15th' ? sub.preferredDay : '1st';
  const status =
    sub.status === 'PAUSED' || sub.status === 'CANCELLED' ? sub.status : 'ACTIVE';

  return {
    subscriptionId: cleanId.length >= 4 ? cleanId : `sub_${cleanId}`.padEnd(6, '0'),
    userId: userId.slice(0, 128),
    planName: (sub.planName || 'Monthly Mandir Pooja Box').trim().slice(0, 120),
    frequency,
    preferredDay,
    status,
    itemSummary: (sub.itemSummary || 'Monthly Pooja Essentials').trim().slice(0, 600),
    itemsSpec: JSON.stringify(sub.itemsSpec ?? []).slice(0, 600),
    estimatedTotal: Math.max(1, Math.min(1000000, Math.round(sub.estimatedTotal || 1))),
  };
}

export function sanitizeTransactionForFirestore(params: {
  transactionId: string;
  merchantOrderId: string;
  orderNumber: string;
  userId: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  amount: number;
  status: string;
  method?: string;
  methodDetail?: string;
  signatureVerified: boolean;
  captured: boolean;
  environment: 'test' | 'live';
  refundId?: string;
  refundStatus?: string;
  refundedAmount?: number;
  errorDescription?: string;
}) {
  const safeTxId = params.transactionId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  const safeMerchantId = params.merchantOrderId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);

  return {
    transactionId: safeTxId.length >= 4 ? safeTxId : `tx_${safeTxId}`.padEnd(6, '0'),
    merchantOrderId: safeMerchantId.length >= 4 ? safeMerchantId : `AJ_${safeMerchantId}`.padEnd(6, '0'),
    orderNumber: (params.orderNumber || 'AJ-0000').slice(0, 24),
    userId: params.userId.slice(0, 128),
    gateway: 'razorpay' as const,
    razorpayOrderId: params.razorpayOrderId.slice(0, 64),
    ...(params.razorpayPaymentId
      ? { razorpayPaymentId: params.razorpayPaymentId.slice(0, 64) }
      : {}),
    amount: Math.max(1, Math.min(1000000, roundINR(params.amount))),
    currency: 'INR',
    status: params.status.slice(0, 40),
    method: (params.method || 'online').slice(0, 40),
    methodDetail: (params.methodDetail || 'Razorpay Checkout').slice(0, 120),
    signatureVerified: Boolean(params.signatureVerified),
    captured: Boolean(params.captured),
    environment: params.environment === 'live' ? ('live' as const) : ('test' as const),
    ...(params.refundId ? { refundId: params.refundId.slice(0, 64) } : {}),
    ...(params.refundStatus ? { refundStatus: params.refundStatus.slice(0, 40) } : {}),
    ...(typeof params.refundedAmount === 'number' && params.refundedAmount > 0
      ? { refundedAmount: roundINR(params.refundedAmount) }
      : {}),
    ...(params.errorDescription
      ? { errorDescription: params.errorDescription.slice(0, 300) }
      : {}),
  };
}

export function calculateGSTBreakdown(inclusiveTotal: number, gstRate = 0.12): {
  taxableValue: number;
  cgst: number;
  sgst: number;
  totalTax: number;
} {
  if (inclusiveTotal <= 0 || gstRate <= 0) {
    return { taxableValue: 0, cgst: 0, sgst: 0, totalTax: 0 };
  }
  const taxableValue = Math.round(inclusiveTotal / (1 + gstRate));
  const totalTax = Math.max(0, Math.round(inclusiveTotal) - taxableValue);
  const cgst = Math.floor(totalTax / 2);
  const sgst = totalTax - cgst;
  return { taxableValue, cgst, sgst, totalTax };
}

export function roundINR(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function formatINRPaise(amount: number): string {
  const safe = roundINR(amount);
  return `₹${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export interface InvoiceSummary {
  itemsSubtotal: number;
  discount: number;
  discountLabel: string | null;
  taxableSubtotal: number;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  gstTotal: number;
  shipping: number;
  grandTotal: number;
}

export function calculateInvoiceSummary(
  items: CartItem[],
  totals: Partial<CartTotals>,
  gstRate = 0.12
): InvoiceSummary {
  const computedSubtotal = items.reduce(
    (sum, item) => sum + roundINR(item.unitPrice) * Math.max(1, Math.floor(item.quantity)),
    0
  );
  const itemsSubtotal = roundINR(
    items.length > 0 ? computedSubtotal : Math.max(0, totals.subtotal ?? totals.total ?? 0)
  );
  const rawDiscount = roundINR(Math.max(0, totals.discount ?? 0));
  const discount = roundINR(Math.min(itemsSubtotal, rawDiscount));
  const taxableSubtotal = roundINR(Math.max(0, itemsSubtotal - discount));
  const shipping = roundINR(Math.max(0, totals.shipping ?? 0));

  const taxableAmount =
    taxableSubtotal > 0 && gstRate > 0 ? roundINR(taxableSubtotal / (1 + gstRate)) : 0;
  const gstTotal = roundINR(Math.max(0, taxableSubtotal - taxableAmount));
  const cgst = roundINR(gstTotal / 2);
  const sgst = roundINR(gstTotal - cgst);
  const grandTotal = roundINR(taxableSubtotal + shipping);

  return {
    itemsSubtotal,
    discount,
    discountLabel: totals.discountLabel ?? null,
    taxableSubtotal,
    taxableAmount,
    cgst,
    sgst,
    gstTotal,
    shipping,
    grandTotal,
  };
}

export function reconstructItemsFromSummary(
  itemSummary: string,
  totalAmount: number,
  catalog: Product[]
): { items: CartItem[]; totals: CartTotals } {
  const cleanedSummary = (itemSummary || '').trim();
  const segments = cleanedSummary
    .split(/,\s*(?=[^,()]+\([^()]+\)\s*x\d+)/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const parsedItems: CartItem[] = [];
  for (const segment of segments) {
    const match = segment.match(/^(.+?)\s*\(([^()]+)\)\s*x(\d+)$/i);
    if (!match) continue;
    const rawName = match[1].trim().toLowerCase();
    const rawVariant = match[2].trim().toLowerCase();
    const qty = Math.max(1, Math.min(10, Number.parseInt(match[3], 10) || 1));

    const product = catalog.find((p) => p.name.toLowerCase() === rawName);
    if (!product) continue;
    const variant =
      product.variants.find((v) => v.label.toLowerCase() === rawVariant) ??
      product.variants[0];
    if (!variant) continue;

    parsedItems.push({
      productId: product.id,
      variantId: variant.id,
      variantLabel: variant.label,
      name: product.name,
      origin: product.origin,
      unitPrice: getVariantPrice(product, variant),
      quantity: qty,
      image: product.image,
    });
  }

  if (parsedItems.length > 0 && parsedItems.length === segments.length) {
    const subtotal = parsedItems.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0
    );
    const itemCount = parsedItems.reduce((sum, item) => sum + item.quantity, 0);
    const safeTotal = Math.max(0, Math.round(totalAmount));
    const discount = subtotal > safeTotal ? subtotal - safeTotal : 0;
    const shipping = safeTotal > subtotal ? safeTotal - subtotal : 0;

    return {
      items: parsedItems,
      totals: {
        subtotal,
        discount,
        discountLabel: discount > 0 ? 'Applied Promo' : null,
        shipping,
        freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
        freeShippingRemaining: Math.max(0, FREE_SHIPPING_THRESHOLD - (subtotal - discount)),
        total: safeTotal > 0 ? safeTotal : subtotal - discount + shipping,
        itemCount,
      },
    };
  }

  const fallbackTotal = Math.max(1, Math.round(totalAmount));
  return {
    items: [
      {
        productId: 'cloud-summary',
        variantId: 'summary',
        variantLabel: 'Order Item',
        name: cleanedSummary || 'Heritage Craft Item',
        origin: 'Jaipur',
        unitPrice: fallbackTotal,
        quantity: 1,
        image: '/assets/akshat/prod-thali.jpg',
      },
    ],
    totals: {
      subtotal: fallbackTotal,
      discount: 0,
      discountLabel: null,
      shipping: 0,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
      freeShippingRemaining: 0,
      total: fallbackTotal,
      itemCount: 1,
    },
  };
}

export function buildDefaultReferralCode(seed: string): string {
  const clean = seed.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
  const suffix = clean.padEnd(4, '9');
  return `AJREF${suffix}`.slice(0, 14);
}

export function sanitizeLoyaltyEntryForFirestore(
  entry: LoyaltyEntry,
  userId: string
) {
  const cleanId = (entry.entryId || `loy_${Date.now()}`)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
  const rawDelta = Math.trunc(Number(entry.pointsDelta) || 0);
  const clampedDelta =
    rawDelta === 0 ? 1 : Math.max(-500, Math.min(500, rawDelta));
  const validType =
    entry.type === 'EARN_WELCOME' ||
    entry.type === 'EARN_PANCHANG' ||
    entry.type === 'EARN_ORDER' ||
    entry.type === 'EARN_REFERRAL' ||
    entry.type === 'REDEEM_PROMO'
      ? entry.type
      : 'EARN_ORDER';

  return {
    entryId: cleanId.length >= 4 ? cleanId : `loy_${cleanId}`.padEnd(6, '0'),
    userId: userId.slice(0, 128),
    type: validType,
    pointsDelta: clampedDelta,
    description: (entry.description || 'Jyoti Punya Points Update').trim().slice(0, 200),
    ...(entry.referenceId
      ? { referenceId: entry.referenceId.trim().slice(0, 80) }
      : {}),
  };
}

export function sanitizeReferralForFirestore(
  referral: ReferralProfile
) {
  const cleanCode = (referral.code || 'AJREFJAIPUR')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .toUpperCase()
    .slice(0, 32);
  return {
    code: cleanCode.length >= 6 ? cleanCode : `${cleanCode}JAIPUR`.slice(0, 12),
    ownerUid: referral.ownerUid.slice(0, 128),
    ownerFirstName: (referral.ownerFirstName || 'Patron').trim().slice(0, 40),
    usesCount: Math.max(0, Math.min(10000, Math.trunc(referral.usesCount || 0))),
  };
}


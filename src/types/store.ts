export type ProductCategory =
  | 'All'
  | 'Puja & Spiritual'
  | 'Idols & Statues'
  | 'Rajasthani Handicrafts'
  | 'Decor & Living'
  | 'Gifts & Festive'
  | 'Textiles & More';

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating-desc';

export type PaymentMethod = 'razorpay' | 'cod' | 'cashfree';

export type NewsletterInterest = 'all' | 'artisans' | 'festive';

export interface NewsletterSubscription {
  email: string;
  interest: NewsletterInterest;
  subscribedAt: string;
}

export interface ProductVariant {
  id: string;
  label: string;
  priceOffset?: number;
  inStock: boolean;
}

export interface Product {
  id: string;
  name: string;
  subtitle: string;
  category: Exclude<ProductCategory, 'All'>;
  origin: string;
  artisanGuild: string;
  price: number;
  originalPrice: number;
  rating: number;
  reviewCount: number;
  badge?: 'Bestseller' | 'New Arrival' | 'Limited Edition';
  image: string;
  imageAlt: string;
  hasBakedHeader?: boolean;
  description: string;
  materials: string;
  dimensions: string;
  variants: ProductVariant[];
}

export interface CartItem {
  productId: string;
  variantId: string;
  variantLabel: string;
  name: string;
  origin: string;
  unitPrice: number;
  quantity: number;
  image: string;
}

export interface CartTotals {
  subtotal: number;
  discount: number;
  discountLabel: string | null;
  shipping: number;
  freeShippingThreshold: number;
  freeShippingRemaining: number;
  total: number;
  itemCount: number;
}

export type GiftWrapTier = 'none' | 'potli' | 'trunk';

export type SavedAddressLabel = 'Home' | 'Temple / Mandir' | 'Office' | 'Family';

export interface SavedAddress {
  addressId: string;
  label: SavedAddressLabel;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  isDefault: boolean;
  updatedAtIso?: string;
}

export type PoojaFrequency = 'monthly' | 'biweekly' | 'bimonthly';
export type PoojaPreferredDay = '1st' | 'purnima' | '15th';
export type PoojaSubscriptionStatus = 'ACTIVE' | 'PAUSED' | 'CANCELLED';

export interface PoojaSubscriptionItemSpec {
  productId: string;
  variantId: string;
  quantity: number;
}

export interface PoojaSubscription {
  subscriptionId: string;
  planName: string;
  frequency: PoojaFrequency;
  preferredDay: PoojaPreferredDay;
  status: PoojaSubscriptionStatus;
  itemSummary: string;
  itemsSpec: PoojaSubscriptionItemSpec[];
  estimatedTotal: number;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface CheckoutFormState {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  paymentMethod: PaymentMethod;
  giftWrap?: GiftWrapTier;
  giftRecipient?: string;
  giftMessage?: string;
}

export interface CashfreePaymentMetadata {
  merchantOrderId: string;
  cfOrderId?: string;
  paymentStatus: string;
  environment: 'sandbox' | 'production';
}

export interface RazorpayPaymentMetadata {
  merchantOrderId: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  paymentStatus: string;
  method?: string;
  methodDetail?: string;
  captured?: boolean;
  signatureVerified?: boolean;
  environment: 'test' | 'live';
  refundId?: string;
  refundStatus?: string;
  refundedAmount?: number;
}

export type FulfillmentStage =
  | 'ORDER_RECEIVED'
  | 'PACKING_JAIPUR'
  | 'DISPATCHED'
  | 'DELIVERED';

export interface OrderRecord {
  orderNumber: string;
  merchantOrderId: string;
  createdAt: string;
  items: CartItem[];
  totals: CartTotals;
  customer: CheckoutFormState;
  status: string;
  fulfillmentStage?: FulfillmentStage;
  courierNote?: string;
  giftNote?: string;
  syncedToCloud?: boolean;
  cashfree?: CashfreePaymentMetadata;
  razorpay?: RazorpayPaymentMetadata;
}

export interface ServerTransactionRecord {
  id: string;
  merchantOrderId: string;
  orderNumber?: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  gateway: PaymentMethod;
  amountPaise: number;
  amountInr: number;
  currency: string;
  status: string;
  method?: string;
  methodDetail?: string;
  signatureVerified: boolean;
  captured: boolean;
  errorCode?: string;
  errorDescription?: string;
  refundId?: string;
  refundAmountPaise: number;
  refundedInr: number;
  refundStatus?: string;
  environment: 'test' | 'live' | 'sandbox' | 'production';
  customerName?: string;
  customerEmail?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderTrackingStep {
  key: string;
  label: string;
  detail: string;
  completed: boolean;
  current: boolean;
}

export interface OrderTrackingResponse {
  merchantOrderId: string;
  orderNumber?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  fulfillmentStage?: FulfillmentStage;
  fulfillmentStatus: string;
  courierNote?: string;
  environment?: 'test' | 'live' | 'sandbox' | 'production';
  cfOrderId?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paymentGatewayMethod?: string;
  refundId?: string;
  refundStatus?: string;
  refundedAmount?: number;
  amount: number;
  canPayOnline: boolean;
  updatedAt: string;
  steps: OrderTrackingStep[];
  items?: CartItem[];
  shippingDestination?: {
    fullName?: string;
    address?: string;
    city?: string;
    state?: string;
    pinCode?: string;
  };
  note?: string;
}

export interface ShiprocketCourierOption {
  courierCompanyId: number;
  courierName: string;
  rate: number;
  freightCharge: number;
  codCharges: number;
  totalCharge: number;
  estimatedDeliveryDays: string;
  etd: string;
  etdHours?: number;
  isSurface: boolean;
  rating: number;
  codAvailable: boolean;
  prepaidAvailable: boolean;
  recommended: boolean;
}

export interface ShiprocketServiceabilityResponse {
  ok: boolean;
  demoMode: true;
  source: 'shiprocket_api';
  pickupPostcode: string;
  deliveryPostcode: string;
  weightKg: number;
  serviceable: boolean;
  prepaidAvailable: boolean;
  codAvailable: boolean;
  recommendedCourierId: number | null;
  fastestCourier: ShiprocketCourierOption | null;
  cheapestCourier: ShiprocketCourierOption | null;
  couriers: ShiprocketCourierOption[];
  codCouriers?: ShiprocketCourierOption[];
  checkedAt: string;
  error?: string;
}

export type DemoShipmentStage =
  | 'MANIFESTED'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED';

export interface DemoTrackingActivity {
  date: string;
  status: string;
  activity: string;
  location: string;
}

export interface DemoShipmentTracking {
  isDemoData: true;
  demoLabel: string;
  merchantOrderId: string;
  orderNumber?: string;
  awbCode: string;
  courierCompanyId?: number;
  courierName: string;
  stage: DemoShipmentStage;
  currentStatus: string;
  pickupPostcode: string;
  destinationCity: string;
  destinationPostcode: string;
  estimatedDeliveryDate: string;
  shippingChargeEstimate?: number;
  activities: DemoTrackingActivity[];
  updatedAt: string;
}

export interface AdminShippingOverview {
  ok: boolean;
  demoMode: true;
  noWalletDeduction: true;
  configured: boolean;
  hasEmail: boolean;
  hasPassword: boolean;
  pickupPostcode: string;
  tokenCached: boolean;
  tokenExpiresAt: string | null;
  lastRefreshedAt: string | null;
  lastAuthError: string | null;
  orders: Array<{
    merchantOrderId: string;
    orderNumber?: string;
    customerName: string;
    destinationCity: string;
    destinationPostcode: string;
    paymentMethod: PaymentMethod;
    paymentStatus: string;
    amountInr: number;
    createdAt: string;
    demoShipment: DemoShipmentTracking | null;
  }>;
}

export type ThreeModelKind =
  | 'thali-diya'
  | 'idol-shrine'
  | 'jali-lantern'
  | 'meenakari-box'
  | 'kalash-lota'
  | 'ghee-urn'
  | 'textile-scroll';

export interface PanchangDay {
  dateIso: string;
  gregorianLabel: string;
  vikramSamvatYear: number;
  hinduMonth: string;
  paksha: 'Shukla Paksha' | 'Krishna Paksha';
  tithiNumber: number;
  tithiName: string;
  nakshatra: string;
  yoga: string;
  karana: string;
  vara: string;
  varaDeity: string;
  sunrise: string;
  sunset: string;
  brahmaMuhurat: string;
  abhijitMuhurat: string;
  rahuKaal: string;
  auspiciousNote: string;
  recommendedProductIds: string[];
  matchingFestivals: FestivalEvent[];
}

export interface FestivalEvent {
  id: string;
  name: string;
  hindiName: string;
  dateIso: string;
  tithiLabel: string;
  deity: string;
  significance: string;
  ritualTip: string;
  recommendedProductIds: string[];
}

export interface AsthaSutraEntry {
  id: string;
  title: string;
  hindiTitle: string;
  category: 'Aarti' | 'Mantra' | 'Chalisa' | 'Vidhi';
  deity: string;
  bestTime: string;
  sanskritLines: string[];
  transliterationLines: string[];
  meaning: string;
  benefits: string;
  essentialProductIds: string[];
}

export interface AuthenticityCertificate {
  verified: boolean;
  serialCode: string;
  batchCode: string;
  productId: string;
  productName: string;
  category: Exclude<ProductCategory, 'All'>;
  origin: string;
  artisanGuild: string;
  masterCraftsman: string;
  craftTechnique: string;
  materialAssay: string;
  craftedDate: string;
  hallmarkDigest: string;
  qrPayload: string;
}

export type LoyaltyTransactionType =
  | 'EARN_WELCOME'
  | 'EARN_PANCHANG'
  | 'EARN_ORDER'
  | 'EARN_REFERRAL'
  | 'REDEEM_PROMO';

export interface LoyaltyEntry {
  entryId: string;
  type: LoyaltyTransactionType;
  pointsDelta: number;
  description: string;
  referenceId?: string;
  createdAtIso: string;
}

export interface ReferralProfile {
  code: string;
  ownerUid: string;
  ownerFirstName: string;
  usesCount: number;
  createdAtIso?: string;
}

export interface JyotiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestedProductIds?: string[];
  timestampIso: string;
}

export interface SeoHealthStatus {
  ok: boolean;
  canonicalUrl: string;
  googleSiteVerificationConfigured: boolean;
  googleSiteVerificationPreview: string | null;
  robotsTxtPresent: boolean;
  sitemapXmlPresent: boolean;
  sitemapUrlCount: number;
  jsonLdPresent: boolean;
  openGraphPresent: boolean;
}


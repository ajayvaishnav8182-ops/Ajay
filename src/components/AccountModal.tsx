import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Heart,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  Package,
  PackageCheck,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  Shield,
  ShieldCheck,
  Star,
  Trash2,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { type BackendHealthStatus, fetchApiJson } from '../lib/api';
import { loadRazorpayCheckout } from '../lib/razorpay';
import type {
  CashfreePaymentMetadata,
  DemoShipmentTracking,
  OrderRecord,
  OrderTrackingResponse,
  PoojaSubscription,
  PoojaSubscriptionStatus,
  Product,
  RazorpayPaymentMetadata,
  SavedAddress,
  SavedAddressLabel,
} from '../types/store';
import {
  buildOrderTrackingSteps,
  formatINR,
  getEffectiveMerchantOrderId,
  validateNewsletterEmail,
} from '../utils/commerce';

export type AccountTab = 'overview' | 'tracking' | 'addresses';

export type OrderPaymentConfirmedPayload =
  | { gateway: 'razorpay'; razorpay: RazorpayPaymentMetadata }
  | { gateway: 'cashfree'; cashfree: CashfreePaymentMetadata };

interface AccountModalProps {
  isOpen: boolean;
  authUser: User | null;
  authReady: boolean;
  isAdmin: boolean;
  wishlistProducts: Product[];
  recentOrders: OrderRecord[];
  savedAddresses: SavedAddress[];
  poojaSubscriptions: PoojaSubscription[];
  loyaltyBalance?: number;
  referralCode?: string;
  initialTab?: AccountTab;
  initialTrackingOrderId?: string | null;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenAdmin: () => void;
  onOpenLoyalty?: () => void;
  onRemoveWishlist: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
  onViewOrder: (order: OrderRecord) => void;
  onOrderPaymentConfirmed: (
    merchantOrderId: string,
    payment: OrderPaymentConfirmedPayload
  ) => void;
  onSaveAddress: (addr: Omit<SavedAddress, 'addressId'>, existingId?: string) => void;
  onSetDefaultAddress: (addressId: string) => void;
  onDeleteAddress: (addressId: string) => void;
  onUpdatePoojaSubscriptionStatus: (
    subscriptionId: string,
    status: PoojaSubscriptionStatus
  ) => void;
  onReorderPoojaSubscription: (sub: PoojaSubscription) => void;
  onOpenPoojaBuilder: () => void;
}

export function AccountModal({
  isOpen,
  authUser,
  authReady,
  isAdmin,
  wishlistProducts,
  recentOrders,
  savedAddresses,
  poojaSubscriptions,
  loyaltyBalance = 0,
  referralCode = 'JYOTI10',
  initialTab = 'overview',
  initialTrackingOrderId = null,
  onClose,
  onSignIn,
  onSignOut,
  onOpenAdmin,
  onOpenLoyalty,
  onRemoveWishlist,
  onQuickAdd,
  onViewOrder,
  onOrderPaymentConfirmed,
  onSaveAddress,
  onSetDefaultAddress,
  onDeleteAddress,
  onUpdatePoojaSubscriptionStatus,
  onReorderPoojaSubscription,
  onOpenPoojaBuilder,
}: AccountModalProps) {
  const [activeTab, setActiveTab] = useState<AccountTab>(initialTab);
  const [trackingIdInput, setTrackingIdInput] = useState('');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [trackingData, setTrackingData] = useState<OrderTrackingResponse | null>(null);
  const [demoShipment, setDemoShipment] = useState<DemoShipmentTracking | null>(null);
  const [demoShipmentError, setDemoShipmentError] = useState<string | null>(null);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [isPayingOnline, setIsPayingOnline] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState<string | null>(null);
  const [authActionBusy, setAuthActionBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'ready' | 'unavailable'>('checking');
  const [backendError, setBackendError] = useState<string | null>(null);
  const [isAddingAddress, setIsAddingAddress] = useState(false);
  const [addrLabel, setAddrLabel] = useState<SavedAddressLabel>('Home');
  const [addrFullName, setAddrFullName] = useState('');
  const [addrEmail, setAddrEmail] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('Rajasthan');
  const [addrPinCode, setAddrPinCode] = useState('');
  const [addrIsDefault, setAddrIsDefault] = useState(true);
  const [addrError, setAddrError] = useState<string | null>(null);

  const checkBackendHealth = useCallback(async () => {
    setBackendStatus((prev) => (prev === 'ready' ? 'ready' : 'checking'));
    try {
      const healthRes = await fetchApiJson<BackendHealthStatus>('/api/health');
      if (
        !healthRes.ok ||
        !healthRes.isJson ||
        !healthRes.data ||
        healthRes.data.status !== 'ok' ||
        healthRes.data.backendReady !== true
      ) {
        setBackendStatus('unavailable');
        setBackendError(
          healthRes.error ??
            `Backend health check failed (HTTP ${healthRes.status}).`
        );
        return false;
      }
      setBackendStatus('ready');
      setBackendError(null);
      return true;
    } catch {
      setBackendStatus('unavailable');
      setBackendError('Unable to reach backend /api/health.');
      return false;
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void checkBackendHealth();
  }, [isOpen, checkBackendHealth]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPayingOnline) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, isPayingOnline, onClose]);

  const fetchOrderStatus = useCallback(
    async (merchantIdRaw: string) => {
      const cleanedInput = merchantIdRaw.trim();
      if (!cleanedInput) {
        setTrackingError('Please select or enter an Order Number (#AJ-...) or Merchant Order ID.');
        return;
      }

      const normalizedOrderLookup = cleanedInput.replace(/^#/, '').toUpperCase();
      const matchedByOrderNumber = recentOrders.find(
        (o) =>
          o.orderNumber.toUpperCase() === normalizedOrderLookup ||
          o.orderNumber.replace(/^AJ-/i, '') === normalizedOrderLookup ||
          getEffectiveMerchantOrderId(o) === cleanedInput
      );
      const merchantId = matchedByOrderNumber
        ? getEffectiveMerchantOrderId(matchedByOrderNumber)
        : cleanedInput;

      setIsLoadingStatus(true);
      setTrackingError(null);
      setDemoShipmentError(null);
      setPaymentMessage(null);

      try {
        let res = await fetchApiJson<{
          tracking?: OrderTrackingResponse;
          error?: string;
        }>(`/api/orders/${encodeURIComponent(merchantId)}/status`);

        // If the order exists locally (e.g. after server restart), register it on the server first
        if (res.status === 404 && res.isJson) {
          const localMatch = recentOrders.find(
            (o) => getEffectiveMerchantOrderId(o) === merchantId
          );
          if (localMatch) {
            await fetchApiJson('/api/orders', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                merchantOrderId: merchantId,
                orderNumber: localMatch.orderNumber,
                items: localMatch.items.map((item) => ({
                  productId: item.productId,
                  variantId: item.variantId,
                  quantity: item.quantity,
                })),
                paymentMethod: localMatch.customer.paymentMethod,
                paymentStatus:
                  localMatch.razorpay?.paymentStatus ?? localMatch.cashfree?.paymentStatus,
                cfOrderId: localMatch.cashfree?.cfOrderId,
                razorpayOrderId: localMatch.razorpay?.razorpayOrderId,
                razorpayPaymentId: localMatch.razorpay?.razorpayPaymentId,
                customer: localMatch.customer,
                createdAt: localMatch.createdAt,
              }),
            });
            res = await fetchApiJson<{
              tracking?: OrderTrackingResponse;
              error?: string;
            }>(`/api/orders/${encodeURIComponent(merchantId)}/status`);
          }
        }

        const payload = res.data ?? {};

        if (!res.ok || !payload.tracking) {
          setTrackingData(null);
          setTrackingError(
            res.error ?? payload.error ?? `Unable to fetch live status for ${merchantId}.`
          );
          return;
        }

        const matchedCloudOrder = recentOrders.find(
          (o) => getEffectiveMerchantOrderId(o) === payload.tracking?.merchantOrderId
        );

        let mergedTracking = payload.tracking;
        if (matchedCloudOrder?.fulfillmentStage) {
          const rebuilt = buildOrderTrackingSteps({
            paymentMethod: mergedTracking.paymentMethod,
            paymentStatus: mergedTracking.paymentStatus,
            ageSeconds: Math.max(
              0,
              Math.floor((Date.now() - Date.parse(matchedCloudOrder.createdAt)) / 1000)
            ),
            fulfillmentStage: matchedCloudOrder.fulfillmentStage,
            courierNote: matchedCloudOrder.courierNote,
          });
          mergedTracking = {
            ...mergedTracking,
            fulfillmentStage: matchedCloudOrder.fulfillmentStage,
            fulfillmentStatus: rebuilt.fulfillmentStatus,
            courierNote: matchedCloudOrder.courierNote,
            steps: rebuilt.steps,
          };
        }

        setTrackingData(mergedTracking);
        setTrackingIdInput(mergedTracking.merchantOrderId);

        try {
          const demoRes = await fetchApiJson<{
            ok?: boolean;
            tracking?: DemoShipmentTracking;
            error?: string;
          }>(
            `/api/shipping/shiprocket/demo-tracking/${encodeURIComponent(
              mergedTracking.merchantOrderId
            )}`
          );
          const demoPayload = demoRes.data ?? {};
          if (demoRes.ok && demoPayload.tracking) {
            setDemoShipment(demoPayload.tracking);
            setDemoShipmentError(null);
          } else {
            setDemoShipment(null);
            setDemoShipmentError(demoRes.error ?? demoPayload.error ?? null);
          }
        } catch {
          setDemoShipment(null);
        }

        const upperStatus = mergedTracking.paymentStatus.toUpperCase();
        const localPayStatus = (
          matchedCloudOrder?.razorpay?.paymentStatus ??
          matchedCloudOrder?.cashfree?.paymentStatus ??
          ''
        ).toUpperCase();
        const alreadyRecordedPaid =
          (localPayStatus === 'PAID' || localPayStatus === 'CAPTURED') &&
          (mergedTracking.paymentMethod !== 'razorpay' ||
            !mergedTracking.razorpayPaymentId ||
            matchedCloudOrder?.razorpay?.razorpayPaymentId ===
              mergedTracking.razorpayPaymentId);

        if (!alreadyRecordedPaid && (upperStatus === 'PAID' || upperStatus === 'CAPTURED')) {
          if (mergedTracking.paymentMethod === 'cashfree' && mergedTracking.cfOrderId) {
            onOrderPaymentConfirmed(mergedTracking.merchantOrderId, {
              gateway: 'cashfree',
              cashfree: {
                merchantOrderId: mergedTracking.merchantOrderId,
                cfOrderId: mergedTracking.cfOrderId,
                paymentStatus: 'PAID',
                environment:
                  mergedTracking.environment === 'production' ? 'production' : 'sandbox',
              },
            });
          } else if (mergedTracking.razorpayOrderId || mergedTracking.razorpayPaymentId) {
            onOrderPaymentConfirmed(mergedTracking.merchantOrderId, {
              gateway: 'razorpay',
              razorpay: {
                merchantOrderId: mergedTracking.merchantOrderId,
                razorpayOrderId:
                  mergedTracking.razorpayOrderId || mergedTracking.merchantOrderId,
                razorpayPaymentId: mergedTracking.razorpayPaymentId,
                paymentStatus: 'PAID',
                methodDetail: mergedTracking.paymentGatewayMethod,
                captured: true,
                signatureVerified: true,
                environment: mergedTracking.environment === 'live' ? 'live' : 'test',
              },
            });
          }
        }
      } catch {
        setTrackingError('Network error while checking order status.');
      } finally {
        setIsLoadingStatus(false);
      }
    },
    [recentOrders, onOrderPaymentConfirmed]
  );

  const handleOpenTrackingForOrder = (order: OrderRecord) => {
    const id = getEffectiveMerchantOrderId(order);
    setActiveTab('tracking');
    setTrackingIdInput(id);
    void fetchOrderStatus(id);
  };

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    if (initialTrackingOrderId) {
      setTrackingIdInput(initialTrackingOrderId);
      void fetchOrderStatus(initialTrackingOrderId);
    } else if (initialTab === 'tracking' && recentOrders.length > 0) {
      const latestId = getEffectiveMerchantOrderId(recentOrders[0]);
      setTrackingIdInput(latestId);
      void fetchOrderStatus(latestId);
    }
  }, [isOpen, initialTab, initialTrackingOrderId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isOpen) return;
    if (activeTab === 'tracking' && !trackingData && !trackingIdInput && recentOrders.length > 0) {
      const latestId = getEffectiveMerchantOrderId(recentOrders[0]);
      setTrackingIdInput(latestId);
      void fetchOrderStatus(latestId);
    }
  }, [isOpen, activeTab, trackingData, trackingIdInput, recentOrders, fetchOrderStatus]);

  if (!isOpen) return null;

  const matchedLocalOrder = trackingData
    ? recentOrders.find(
        (o) => getEffectiveMerchantOrderId(o) === trackingData.merchantOrderId
      )
    : undefined;

  const trackedItems =
    matchedLocalOrder?.items && matchedLocalOrder.items.length > 0
      ? matchedLocalOrder.items
      : trackingData?.items ?? [];

  const trackedDestination =
    trackingData?.shippingDestination ??
    (matchedLocalOrder
      ? {
          fullName: matchedLocalOrder.customer.fullName,
          address: matchedLocalOrder.customer.address,
          city: matchedLocalOrder.customer.city,
          state: matchedLocalOrder.customer.state,
          pinCode: matchedLocalOrder.customer.pinCode,
        }
      : undefined);

  const latestOrder = recentOrders[0];

  const handlePayTrackedOrderViaRazorpay = async () => {
    if (!trackingData || !matchedLocalOrder) return;
    if (backendStatus !== 'ready') {
      const readyNow = await checkBackendHealth();
      if (!readyNow) {
        setPaymentMessage(
          backendError ?? 'Backend /api/health is not ready yet. Payment paused.'
        );
        return;
      }
    }
    setIsPayingOnline(true);
    setPaymentMessage(null);
    setTrackingError(null);

    try {
      const createRes = await fetchApiJson<{
        error?: string;
        statusCode?: number;
        code?: string;
        alreadyPaid?: boolean;
        mode?: 'test' | 'live';
        keyId?: string;
        merchantOrderId?: string;
        orderNumber?: string;
        razorpayOrderId?: string;
        amountPaise?: number;
        currency?: string;
      }>('/api/payments/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          existingMerchantOrderId: trackingData.merchantOrderId,
          orderNumber: matchedLocalOrder.orderNumber,
          items: matchedLocalOrder.items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
          customer: {
            ...matchedLocalOrder.customer,
            email: matchedLocalOrder.customer.email || 'patron@akshatjyoti.in',
          },
        }),
      });

      const createPayload = createRes.data ?? {};

      if (createRes.isStartupHtml) {
        setBackendStatus('unavailable');
        setBackendError(createRes.error ?? 'Backend returned HTML instead of JSON.');
      }

      if (createRes.status === 409 && createPayload.alreadyPaid) {
        setPaymentMessage(createPayload.error ?? 'This order is already paid.');
        await fetchOrderStatus(trackingData.merchantOrderId);
        return;
      }

      if (
        !createRes.ok ||
        !createPayload.razorpayOrderId ||
        !createPayload.keyId ||
        !createPayload.amountPaise
      ) {
        setPaymentMessage(
          createRes.error ||
            createPayload.error ||
            `HTTP ${createRes.status} (${createRes.statusText || 'Order API error'})`
        );
        return;
      }

      const scriptReady = await loadRazorpayCheckout();
      if (!scriptReady || !window.Razorpay) {
        setPaymentMessage('Failed to load Razorpay Standard Checkout SDK.');
        return;
      }

      const cleanPhone = matchedLocalOrder.customer.phone.replace(/\D/g, '').slice(-10);
      const rzp = new window.Razorpay({
        key: createPayload.keyId,
        amount: createPayload.amountPaise,
        currency: createPayload.currency ?? 'INR',
        name: 'Akshat Jyoti',
        description: `Order ${matchedLocalOrder.orderNumber}`,
        order_id: createPayload.razorpayOrderId,
        prefill: {
          name: matchedLocalOrder.customer.fullName,
          email: matchedLocalOrder.customer.email || 'patron@akshatjyoti.in',
          contact: cleanPhone,
        },
        notes: {
          merchantOrderId: trackingData.merchantOrderId,
          orderNumber: matchedLocalOrder.orderNumber,
        },
        theme: { color: '#6D1B23' },
        method: { upi: true, card: true, netbanking: true, wallet: true },
        retry: { enabled: true, max_count: 3 },
        modal: {
          confirm_close: true,
          ondismiss: () => {
            setPaymentMessage('Razorpay checkout was dismissed before completion.');
            setIsPayingOnline(false);
          },
        },
        handler: async (response) => {
          setIsPayingOnline(true);
          try {
            const verifyRes = await fetchApiJson<{
              confirmed?: boolean;
              pending?: boolean;
              paymentStatus?: string;
              razorpayPaymentId?: string;
              method?: string;
              methodDetail?: string;
              mode?: 'test' | 'live';
              error?: string;
            }>('/api/payments/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                merchantOrderId: trackingData.merchantOrderId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            const verifyPayload = verifyRes.data ?? {};

            if (verifyRes.ok && verifyPayload.confirmed) {
              onOrderPaymentConfirmed(trackingData.merchantOrderId, {
                gateway: 'razorpay',
                razorpay: {
                  merchantOrderId: trackingData.merchantOrderId,
                  razorpayOrderId: createPayload.razorpayOrderId!,
                  razorpayPaymentId:
                    verifyPayload.razorpayPaymentId ?? response.razorpay_payment_id,
                  paymentStatus: 'PAID',
                  method: verifyPayload.method,
                  methodDetail: verifyPayload.methodDetail,
                  captured: true,
                  signatureVerified: true,
                  environment: verifyPayload.mode ?? createPayload.mode ?? 'test',
                },
              });
              await fetchOrderStatus(trackingData.merchantOrderId);
            } else if (verifyPayload.pending) {
              setPaymentMessage(
                'Payment authorized and pending capture confirmation. Click Fetch Live Status in a moment.'
              );
            } else {
              setPaymentMessage(
                verifyRes.error ??
                  verifyPayload.error ??
                  `Payment status: ${verifyPayload.paymentStatus ?? 'PENDING'}`
              );
            }
          } catch {
            setPaymentMessage('Network error verifying Razorpay payment capture.');
          } finally {
            setIsPayingOnline(false);
          }
        },
      });

      rzp.on('payment.failed', (failure) => {
        const errInfo = failure.error ?? {};
        const desc =
          errInfo.description || errInfo.reason || 'Payment failed at gateway.';
        fetch('/api/payments/razorpay/payment-failed', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            merchantOrderId: trackingData.merchantOrderId,
            razorpay_order_id:
              errInfo.metadata?.order_id ?? createPayload.razorpayOrderId,
            razorpay_payment_id: errInfo.metadata?.payment_id,
            error_code: errInfo.code,
            error_description: desc,
          }),
        }).catch(() => {});
        setPaymentMessage(`${desc} You can retry safely.`);
        setIsPayingOnline(false);
      });

      rzp.open();
    } catch {
      setPaymentMessage('Network error while launching Razorpay payment.');
      setIsPayingOnline(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!isPayingOnline) onClose();
      }}
    >
      <div
        className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-2 border-[#D4A64A]/65 bg-[#FBF5E9] p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={isPayingOnline}
          aria-label="Close account modal"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#A67926]">
          Akshat Jyoti Patron Corner
        </p>
        <h2
          id="account-heading"
          className="mt-1 font-display text-3xl font-bold text-[#5C141B]"
        >
          Saved Treasures &amp; Orders
        </h2>

        {/* Google Cloud Sync & Admin Access Banner */}
        <div className="mt-4 rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4">
          {authUser ? (
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#6D1B23] text-[#FFF7E8]">
                  <UserCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#2D1610]">
                    {authUser.displayName || 'Akshat Jyoti Patron'}
                  </p>
                  <p className="truncate text-xs text-[#6B4D40]">
                    {authUser.email} · Cloud Synced
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdmin();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#A67926] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#8C641D] cursor-pointer"
                  >
                    <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Store Admin Console</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={authActionBusy}
                  onClick={async () => {
                    setAuthActionBusy(true);
                    setAuthError(null);
                    try {
                      await onSignOut();
                    } finally {
                      setAuthActionBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#C9AD82] px-3 py-1.5 text-xs font-semibold text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-bold text-[#5C141B]">
                  Sign in with Google to Save Across Devices
                </p>
                <p className="mt-0.5 text-xs text-[#6B4D40]">
                  Sync your wishlist, orders, and Jaipur dispatch tracking in the cloud.
                </p>
              </div>
              <button
                type="button"
                disabled={!authReady || authActionBusy}
                onClick={async () => {
                  setAuthActionBusy(true);
                  setAuthError(null);
                  try {
                    await onSignIn();
                  } catch {
                    setAuthError(
                      'Google sign-in window was closed or blocked. Please allow popups and retry.'
                    );
                  } finally {
                    setAuthActionBusy(false);
                  }
                }}
                className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-2 rounded-md bg-[#6D1B23] px-4 py-2 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] disabled:opacity-60 cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{authActionBusy ? 'Signing In...' : 'Sign In with Google'}</span>
              </button>
            </div>
          )}
          {authError ? (
            <p role="alert" className="mt-2 text-xs font-medium text-[#6D1B23]">
              {authError}
            </p>
          ) : null}
        </div>

        {/* Account Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Account sections"
          className="mt-4 flex flex-wrap gap-2 border-b border-[#DFC9A6] pb-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overview'}
            onClick={() => setActiveTab('overview')}
            className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-[#6D1B23] text-[#FFF7E8]'
                : 'border border-[#C9AD82] bg-[#FCF8F0] text-[#5C141B] hover:bg-[#F3E2C3]'
            }`}
          >
            Wishlist &amp; Recent Orders
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tracking'}
            onClick={() => setActiveTab('tracking')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'tracking'
                ? 'bg-[#6D1B23] text-[#FFF7E8]'
                : 'border border-[#C9AD82] bg-[#FCF8F0] text-[#5C141B] hover:bg-[#F3E2C3]'
            }`}
          >
            <Truck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Track My Order{recentOrders.length > 0 ? ` (${recentOrders.length})` : ''}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'addresses'}
            onClick={() => setActiveTab('addresses')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'addresses'
                ? 'bg-[#6D1B23] text-[#FFF7E8]'
                : 'border border-[#C9AD82] bg-[#FCF8F0] text-[#5C141B] hover:bg-[#F3E2C3]'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Addresses &amp; Plans
              {savedAddresses.length + poojaSubscriptions.length > 0
                ? ` (${savedAddresses.length + poojaSubscriptions.length})`
                : ''}
            </span>
          </button>
        </div>

        {activeTab === 'addresses' ? (
          <div className="mt-5 space-y-6">
            {/* Saved Delivery Addresses */}
            <section aria-label="Saved Delivery Addresses">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#5C141B]">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  <h3>Saved Addresses for 1-Click Checkout ({savedAddresses.length})</h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAddrError(null);
                    setAddrFullName(authUser?.displayName || '');
                    setAddrEmail(authUser?.email || '');
                    setIsAddingAddress((prev) => !prev);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[#6D1B23] px-3 py-1.5 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isAddingAddress ? 'Cancel' : 'Add New Address'}</span>
                </button>
              </div>

              {isAddingAddress ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const cleanPhone = addrPhone.replace(/\D/g, '').slice(-10);
                    const cleanPin = addrPinCode.trim();
                    const emailCheck = validateNewsletterEmail(addrEmail);
                    if (addrFullName.trim().length < 2) {
                      setAddrError('Please enter recipient full name.');
                      return;
                    }
                    if (!emailCheck.valid) {
                      setAddrError(emailCheck.error ?? 'Enter a valid email address.');
                      return;
                    }
                    if (cleanPhone.length !== 10) {
                      setAddrError('Enter a valid 10-digit mobile number.');
                      return;
                    }
                    if (!/^\d{6}$/.test(cleanPin)) {
                      setAddrError('Enter a valid 6-digit PIN code.');
                      return;
                    }
                    if (addrStreet.trim().length < 8 || addrCity.trim().length < 2) {
                      setAddrError('Enter complete street address and city.');
                      return;
                    }
                    onSaveAddress({
                      label: addrLabel,
                      fullName: addrFullName.trim(),
                      email: emailCheck.normalized,
                      phone: cleanPhone,
                      address: addrStreet.trim(),
                      city: addrCity.trim(),
                      state: addrState.trim() || 'Rajasthan',
                      pinCode: cleanPin,
                      isDefault: addrIsDefault || savedAddresses.length === 0,
                    });
                    setAddrPhone('');
                    setAddrStreet('');
                    setAddrCity('');
                    setAddrPinCode('');
                    setAddrError(null);
                    setIsAddingAddress(false);
                  }}
                  className="mt-3 space-y-3 rounded-xl border border-[#D4A64A] bg-[#FCF8F0] p-4"
                >
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(['Home', 'Temple / Mandir', 'Office', 'Family'] as SavedAddressLabel[]).map(
                      (lbl) => (
                        <button
                          key={lbl}
                          type="button"
                          onClick={() => setAddrLabel(lbl)}
                          className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                            addrLabel === lbl
                              ? 'border-[#6D1B23] bg-[#6D1B23] text-[#FFF7E8]'
                              : 'border-[#C9AD82] bg-white text-[#5C141B]'
                          }`}
                        >
                          {lbl}
                        </button>
                      )
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={addrFullName}
                      onChange={(e) => setAddrFullName(e.target.value)}
                      placeholder="Full Name"
                      aria-label="Address Full Name"
                      className="h-9 rounded-md border border-[#C9AD82] bg-white px-3 text-xs text-[#2D1610] focus:border-[#6D1B23] focus:outline-none"
                    />
                    <input
                      type="email"
                      value={addrEmail}
                      onChange={(e) => setAddrEmail(e.target.value)}
                      placeholder="Email Address"
                      aria-label="Address Email"
                      className="h-9 rounded-md border border-[#C9AD82] bg-white px-3 text-xs text-[#2D1610] focus:border-[#6D1B23] focus:outline-none"
                    />
                    <input
                      type="tel"
                      value={addrPhone}
                      onChange={(e) => setAddrPhone(e.target.value)}
                      placeholder="10-Digit Mobile"
                      aria-label="Address Phone"
                      className="h-9 rounded-md border border-[#C9AD82] bg-white px-3 text-xs tabular-nums text-[#2D1610] focus:border-[#6D1B23] focus:outline-none"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={addrPinCode}
                      onChange={(e) => setAddrPinCode(e.target.value)}
                      placeholder="6-Digit PIN Code (e.g. 302003)"
                      aria-label="Address PIN Code"
                      className="h-9 rounded-md border border-[#C9AD82] bg-white px-3 text-xs tabular-nums text-[#2D1610] focus:border-[#6D1B23] focus:outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    value={addrStreet}
                    onChange={(e) => setAddrStreet(e.target.value)}
                    placeholder="Street Address, House No., Landmark"
                    aria-label="Address Street"
                    className="h-9 w-full rounded-md border border-[#C9AD82] bg-white px-3 text-xs text-[#2D1610] focus:border-[#6D1B23] focus:outline-none"
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={addrCity}
                      onChange={(e) => setAddrCity(e.target.value)}
                      placeholder="City"
                      aria-label="Address City"
                      className="h-9 rounded-md border border-[#C9AD82] bg-white px-3 text-xs text-[#2D1610] focus:border-[#6D1B23] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={addrState}
                      onChange={(e) => setAddrState(e.target.value)}
                      placeholder="State"
                      aria-label="Address State"
                      className="h-9 rounded-md border border-[#C9AD82] bg-white px-3 text-xs text-[#2D1610] focus:border-[#6D1B23] focus:outline-none"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#5C141B]">
                    <input
                      type="checkbox"
                      checked={addrIsDefault}
                      onChange={(e) => setAddrIsDefault(e.target.checked)}
                      className="h-4 w-4 accent-[#6D1B23]"
                    />
                    <span>Set as default 1-click delivery address</span>
                  </label>

                  {addrError ? (
                    <p role="alert" className="text-xs font-medium text-[#6D1B23]">
                      {addrError}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    className="min-h-[38px] rounded-md bg-[#6D1B23] px-4 py-2 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] cursor-pointer"
                  >
                    Save Delivery Address
                  </button>
                </form>
              ) : null}

              {savedAddresses.length === 0 ? (
                <p className="mt-2.5 rounded-lg border border-[#DFC9A6] bg-[#FCF8F0] p-4 text-sm text-[#6B4D40]">
                  No saved addresses yet. Add your Home or Mandir address for 1-click checkout.
                </p>
              ) : (
                <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {savedAddresses.map((addr) => (
                    <li
                      key={addr.addressId}
                      className="flex flex-col justify-between rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-3.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wide text-[#5C141B]">
                            {addr.label}
                          </span>
                          {addr.isDefault ? (
                            <span className="inline-flex items-center gap-1 rounded bg-[#F5DEAF] px-2 py-0.5 text-[10px] font-bold text-[#6D1B23]">
                              <Star className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                              Default
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-sm font-bold text-[#2D1610]">{addr.fullName}</p>
                        <p className="mt-0.5 text-xs text-[#5A3D31] leading-relaxed">
                          {addr.address}, {addr.city}, {addr.state} – {addr.pinCode}
                        </p>
                        <p className="mt-1 text-[11px] text-[#6B4D40] tabular-nums">
                          +91 {addr.phone} · {addr.email}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#DFC9A6] pt-2.5">
                        {!addr.isDefault ? (
                          <button
                            type="button"
                            onClick={() => onSetDefaultAddress(addr.addressId)}
                            className="text-xs font-semibold text-[#6D1B23] underline hover:text-[#541218] cursor-pointer"
                          >
                            Set as Default
                          </button>
                        ) : (
                          <span className="text-[11px] font-medium text-[#6B4D40]">
                            Auto-filled at checkout
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteAddress(addr.addressId)}
                          aria-label={`Delete ${addr.label} address`}
                          className="rounded p-1 text-[#6B4D40] hover:text-[#6D1B23] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Monthly Pooja Subscriptions */}
            <section aria-label="Monthly Pooja Subscriptions">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#5C141B]">
                  <Repeat className="h-4 w-4" aria-hidden="true" />
                  <h3>Monthly Pooja Subscriptions ({poojaSubscriptions.length})</h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPoojaBuilder();
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#6D1B23] bg-[#FCF8F0] px-3 py-1.5 text-xs font-semibold text-[#6D1B23] hover:bg-[#6D1B23] hover:text-[#FFF7E8] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>New Pooja Plan</span>
                </button>
              </div>

              {poojaSubscriptions.length === 0 ? (
                <p className="mt-2.5 rounded-lg border border-[#DFC9A6] bg-[#FCF8F0] p-4 text-sm text-[#6B4D40]">
                  No recurring mandir refill plans yet. Configure a Monthly Pooja Box for 10%
                  subscriber savings (POOJA10).
                </p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {poojaSubscriptions.map((sub) => {
                    const cadenceLabel =
                      sub.frequency === 'biweekly'
                        ? 'Every 15 Days'
                        : sub.frequency === 'bimonthly'
                          ? 'Every 2 Months'
                          : 'Monthly';
                    const dayLabel =
                      sub.preferredDay === 'purnima'
                        ? 'Purnima Tithi'
                        : sub.preferredDay === '15th'
                          ? '15th of Month'
                          : '1st of Month';

                    return (
                      <li
                        key={sub.subscriptionId}
                        className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-[#2D1610]">{sub.planName}</p>
                            <p className="text-[11px] font-medium text-[#6B4D40]">
                              {cadenceLabel} · Dispatches on {dayLabel}
                            </p>
                          </div>
                          <div className="text-right">
                            <span
                              className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                sub.status === 'ACTIVE'
                                  ? 'bg-[#E5F2E6] text-[#1E5E2A]'
                                  : sub.status === 'PAUSED'
                                    ? 'bg-[#FFF3CD] text-[#7A4F01]'
                                    : 'bg-[#FDECEB] text-[#6D1B23]'
                              }`}
                            >
                              {sub.status}
                            </span>
                            <p className="mt-1 text-sm font-bold text-[#6D1B23] tabular-nums">
                              {formatINR(sub.estimatedTotal)}
                            </p>
                          </div>
                        </div>

                        <p className="mt-2 text-xs text-[#5A3D31] leading-relaxed">
                          {sub.itemSummary}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#DFC9A6] pt-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              onReorderPoojaSubscription(sub);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1.5 rounded-md bg-[#6D1B23] px-3 py-1.5 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] cursor-pointer"
                          >
                            <Repeat className="h-3 w-3" aria-hidden="true" />
                            <span>Reorder Now</span>
                          </button>

                          {sub.status === 'ACTIVE' ? (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdatePoojaSubscriptionStatus(sub.subscriptionId, 'PAUSED')
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-[#C9AD82] bg-white px-3 py-1.5 text-xs font-semibold text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
                            >
                              <Pause className="h-3 w-3" aria-hidden="true" />
                              <span>Pause</span>
                            </button>
                          ) : sub.status === 'PAUSED' ? (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdatePoojaSubscriptionStatus(sub.subscriptionId, 'ACTIVE')
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-[#1E5E2A] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E5E2A] hover:bg-[#E5F2E6] cursor-pointer"
                            >
                              <Play className="h-3 w-3" aria-hidden="true" />
                              <span>Resume</span>
                            </button>
                          ) : null}

                          {sub.status !== 'CANCELLED' ? (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdatePoojaSubscriptionStatus(sub.subscriptionId, 'CANCELLED')
                              }
                              className="ml-auto text-xs font-semibold text-[#6D1B23] hover:underline cursor-pointer"
                            >
                              Cancel Plan
                            </button>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        ) : activeTab === 'overview' ? (
          <div className="mt-5 space-y-6">
            {latestOrder ? (
              <div className="rounded-xl border border-[#D4A64A] bg-gradient-to-r from-[#FFF7E6] to-[#FCF2D8] p-4 shadow-xs">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#A67926]">
                      <Truck className="h-3.5 w-3.5 text-[#6D1B23]" aria-hidden="true" />
                      Live Product &amp; Dispatch Tracking
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-[#2D1610] tabular-nums">
                      Latest Order #{latestOrder.orderNumber} · {formatINR(latestOrder.totals.total)}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[#6B4D40]">
                      {latestOrder.items
                        .map((i) => `${i.name} ×${i.quantity}`)
                        .join(', ')}{' '}
                      · {latestOrder.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenTrackingForOrder(latestOrder)}
                    className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-md bg-[#6D1B23] px-4 py-2 text-xs font-semibold text-[#FFF7E8] shadow-xs transition-colors hover:bg-[#541218] cursor-pointer"
                  >
                    <Truck className="h-4 w-4" aria-hidden="true" />
                    <span>Track My Order</span>
                  </button>
                </div>
              </div>
            ) : null}

            {onOpenLoyalty ? (
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#A67926]">
                    Jyoti Punya Loyalty &amp; Referral Wallet
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[#5C141B] tabular-nums">
                    {loyaltyBalance} Punya Points · Code: <code className="font-mono">{referralCode}</code>
                  </p>
                  <p className="mt-0.5 text-xs text-[#6B4D40]">
                    Redeem 200 pts for ₹100 off (PUNYA100) or share your referral code for 10% off.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLoyalty();
                  }}
                  className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-md border border-[#6D1B23] bg-white px-4 py-1.5 text-xs font-semibold text-[#6D1B23] hover:bg-[#6D1B23] hover:text-[#FFF7E8] cursor-pointer"
                >
                  Open Punya Rewards
                </button>
              </div>
            ) : null}

            <section>
              <div className="flex items-center gap-2 text-sm font-semibold text-[#5C141B]">
                <Heart className="h-4 w-4" aria-hidden="true" />
                <h3>Saved Wishlist ({wishlistProducts.length})</h3>
              </div>
              {wishlistProducts.length === 0 ? (
                <p className="mt-2 rounded-lg border border-[#DFC9A6] bg-[#FCF8F0] p-4 text-sm text-[#6B4D40]">
                  No saved items yet. Tap the heart icon on any craft card to save it here.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-[#DFC9A6] rounded-xl border border-[#DFC9A6] bg-[#FCF8F0]">
                  {wishlistProducts.map((product) => (
                    <li
                      key={product.id}
                      className="flex items-center justify-between gap-3 p-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={product.image}
                          alt={product.name}
                          className="h-12 w-14 rounded-md border border-[#DFC9A6] object-cover"
                        />
                        <div>
                          <p className="text-sm font-semibold text-[#2D1610]">
                            {product.name}
                          </p>
                          <p className="text-xs font-bold text-[#6D1B23] tabular-nums">
                            {formatINR(product.price)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onQuickAdd(product);
                            onClose();
                          }}
                          className="whitespace-nowrap rounded-md bg-[#6D1B23] px-3 py-1.5 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] cursor-pointer"
                        >
                          Add to Cart
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveWishlist(product.id)}
                          aria-label={`Remove ${product.name} from wishlist`}
                          className="rounded p-1.5 text-[#6B4D40] hover:text-[#6D1B23] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <div className="flex items-center gap-2 text-sm font-semibold text-[#5C141B]">
                <PackageCheck className="h-4 w-4" aria-hidden="true" />
                <h3>Recent Orders ({recentOrders.length})</h3>
              </div>
              {recentOrders.length === 0 ? (
                <p className="mt-2 rounded-lg border border-[#DFC9A6] bg-[#FCF8F0] p-4 text-sm text-[#6B4D40]">
                  You haven&apos;t placed an order yet.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-[#DFC9A6] rounded-xl border border-[#DFC9A6] bg-[#FCF8F0]">
                  {recentOrders.map((order) => {
                    const merchantId = getEffectiveMerchantOrderId(order);
                    return (
                      <li
                        key={`${order.orderNumber}-${merchantId}`}
                        className="flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#2D1610] tabular-nums">
                            Order #{order.orderNumber}
                          </p>
                          <p className="text-[11px] font-medium text-[#8A7061] tabular-nums">
                            Merchant ID: {merchantId}
                          </p>
                          <p className="mt-0.5 text-xs text-[#6B4D40]">{order.status}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="mr-1 text-sm font-bold text-[#6D1B23] tabular-nums">
                            {formatINR(order.totals.total)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleOpenTrackingForOrder(order)}
                            className="inline-flex items-center gap-1.5 rounded-md bg-[#6D1B23] px-3 py-1.5 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] cursor-pointer"
                          >
                            <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Track My Order</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onViewOrder(order);
                            }}
                            className="rounded-md border border-[#6D1B23] px-3 py-1.5 text-xs font-semibold text-[#6D1B23] hover:bg-[#6D1B23] hover:text-white cursor-pointer"
                          >
                            Receipt
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        ) : (
          <section aria-label="Order Status Tracking" className="mt-5 space-y-5">
            {/* Search by Merchant Order ID */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void fetchOrderStatus(trackingIdInput);
              }}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <label htmlFor="track-merchant-id" className="sr-only">
                Merchant Order ID
              </label>
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A7061]"
                  aria-hidden="true"
                />
                <input
                  id="track-merchant-id"
                  type="text"
                  value={trackingIdInput}
                  onChange={(e) => setTrackingIdInput(e.target.value)}
                  placeholder="Enter Order # (e.g. AJ-1234) or Merchant ID (AJ_...)"
                  className="h-10 w-full rounded-md border border-[#C9AD82] bg-white pl-9 pr-3 text-xs text-[#2D1610] tabular-nums focus:border-[#6D1B23] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isLoadingStatus}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-md bg-[#6D1B23] px-4 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] disabled:opacity-60 cursor-pointer"
              >
                {isLoadingStatus ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Fetch Live Status</span>
              </button>
            </form>

            {/* Quick Select Placed Orders */}
            {recentOrders.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6B4D40]">
                  Your Orders:
                </span>
                {recentOrders.slice(0, 5).map((ord) => {
                  const id = getEffectiveMerchantOrderId(ord);
                  const isSelected = trackingData?.merchantOrderId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => void fetchOrderStatus(id)}
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold tabular-nums cursor-pointer ${
                        isSelected
                          ? 'border-[#6D1B23] bg-[#6D1B23] text-[#FFF7E8]'
                          : 'border-[#C9AD82] bg-[#FCF8F0] text-[#5C141B] hover:bg-[#F3E2C3]'
                      }`}
                    >
                      #{ord.orderNumber}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {trackingError ? (
              <p
                role="alert"
                className="rounded-lg border border-[#6D1B23]/35 bg-[#FDECEB] p-3.5 text-xs font-medium text-[#6D1B23]"
              >
                {trackingError}
              </p>
            ) : null}

            {trackingData ? (
              <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DFC9A6] pb-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#A67926]">
                      Real-Time Dispatch Status
                    </p>
                    <h3 className="mt-0.5 font-display text-2xl font-bold text-[#5C141B]">
                      {trackingData.fulfillmentStatus}
                    </h3>
                    <p className="mt-1 text-xs text-[#6B4D40] tabular-nums">
                      Merchant ID: <strong>{trackingData.merchantOrderId}</strong>
                      {trackingData.razorpayPaymentId
                        ? ` · Payment #${trackingData.razorpayPaymentId}`
                        : trackingData.razorpayOrderId
                          ? ` · RZP #${trackingData.razorpayOrderId}`
                          : trackingData.cfOrderId
                            ? ` · CF #${trackingData.cfOrderId}`
                            : ''}
                    </p>
                    {trackingData.paymentGatewayMethod ? (
                      <p className="mt-0.5 text-[11px] font-medium text-[#5C141B]">
                        Method: {trackingData.paymentGatewayMethod}
                      </p>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <span className="inline-block rounded-full bg-[#F5DEAF] px-2.5 py-1 text-[11px] font-bold text-[#6D1B23]">
                      {trackingData.paymentStatus}
                    </span>
                    <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-[#6B4D40] tabular-nums">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      <span>
                        Updated{' '}
                        {new Date(trackingData.updatedAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </p>
                  </div>
                </div>

                {trackingData.refundedAmount && trackingData.refundedAmount > 0 ? (
                  <div className="mt-3 rounded-lg border border-[#D4A64A] bg-[#FFF7E8] px-3.5 py-2.5 text-xs text-[#5C141B]">
                    <strong>Refund Issued:</strong> {formatINR(trackingData.refundedAmount)}{' '}
                    ({trackingData.refundStatus ?? 'processed'})
                    {trackingData.refundId ? ` · Refund ID: ${trackingData.refundId}` : ''}
                  </div>
                ) : null}

                {trackingData.note ? (
                  <p className="mt-3 text-xs font-medium text-[#5C141B]">
                    {trackingData.note}
                  </p>
                ) : null}

                {/* 4-Step Real-Time Timeline */}
                <ol className="mt-4 space-y-3">
                  {trackingData.steps.map((step, index) => (
                    <li key={step.key} className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          step.completed
                            ? 'bg-[#6D1B23] text-[#FFF7E8]'
                            : 'border border-[#C9AD82] bg-white text-[#8A7061]'
                        }`}
                      >
                        {step.completed ? (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          index + 1
                        )}
                      </span>
                      <div className="flex-1">
                        <p
                          className={`text-sm font-semibold ${
                            step.completed ? 'text-[#2D1610]' : 'text-[#6B4D40]'
                          }`}
                        >
                          {step.label}
                        </p>
                        <p className="text-xs text-[#6B4D40]">{step.detail}</p>
                      </div>
                    </li>
                  ))}
                </ol>

                {/* Product Track System: Per-Product Itemized Tracking & Destination */}
                {trackedItems.length > 0 ? (
                  <div className="mt-5 rounded-xl border border-[#DFC9A6] bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFC9A6] pb-2.5">
                      <div className="flex items-center gap-2">
                        <Package className="h-4 w-4 text-[#6D1B23]" aria-hidden="true" />
                        <h4 className="font-display text-base font-bold text-[#5C141B]">
                          Products in This Order ({trackedItems.reduce((sum, i) => sum + i.quantity, 0)})
                        </h4>
                      </div>
                      {matchedLocalOrder ? (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onViewOrder(matchedLocalOrder);
                          }}
                          className="inline-flex items-center gap-1.5 rounded border border-[#6D1B23] px-2.5 py-1 text-[11px] font-semibold text-[#6D1B23] hover:bg-[#6D1B23] hover:text-[#FFF7E8] cursor-pointer"
                        >
                          <FileText className="h-3 w-3" aria-hidden="true" />
                          <span>View GST Bill</span>
                        </button>
                      ) : null}
                    </div>

                    <ul className="mt-3 divide-y divide-[#DFC9A6]/70">
                      {trackedItems.map((item, idx) => {
                        const imgKey = `${item.productId}-${item.variantId}-${idx}`;
                        const isBroken = Boolean(brokenImages[imgKey]);
                        const itemBadge =
                          trackingData.fulfillmentStage === 'DELIVERED'
                            ? 'Delivered'
                            : trackingData.fulfillmentStage === 'DISPATCHED'
                              ? 'In Transit'
                              : trackingData.fulfillmentStage === 'PACKING_JAIPUR'
                                ? 'Packing at Jaipur'
                                : 'Confirmed';
                        return (
                          <li
                            key={imgKey}
                            className="flex flex-col justify-between gap-2.5 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {isBroken || !item.image ? (
                                <div className="flex h-12 w-14 shrink-0 items-center justify-center rounded-md border border-[#DFC9A6] bg-[#F7E8CF] text-[10px] font-bold text-[#6D1B23]">
                                  AJ Craft
                                </div>
                              ) : (
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setBrokenImages((prev) => ({
                                      ...prev,
                                      [imgKey]: true,
                                    }))
                                  }
                                  className="h-12 w-14 shrink-0 rounded-md border border-[#DFC9A6] object-cover bg-[#F7E8CF]"
                                />
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-[#2D1610]">
                                  {item.name}
                                </p>
                                <p className="text-[11px] text-[#6B4D40]">
                                  {item.variantLabel}
                                  {item.origin ? ` · ${item.origin}` : ''} · Qty{' '}
                                  <span className="font-semibold tabular-nums">
                                    {item.quantity}
                                  </span>
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-3 sm:justify-end">
                              <span className="rounded-full border border-[#D4A64A]/70 bg-[#FFF7E8] px-2.5 py-0.5 text-[10px] font-bold text-[#5C141B]">
                                {itemBadge}
                              </span>
                              <span className="text-xs font-bold text-[#6D1B23] tabular-nums">
                                {formatINR(item.unitPrice * item.quantity)}
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>

                    {trackedDestination && trackedDestination.city ? (
                      <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#DFC9A6] bg-[#FCF8F0] px-3 py-2 text-[11px] text-[#5C141B]">
                        <MapPin
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A67926]"
                          aria-hidden="true"
                        />
                        <p>
                          <strong>Delivery Destination:</strong>{' '}
                          {trackedDestination.fullName ? `${trackedDestination.fullName}, ` : ''}
                          {trackedDestination.address ? `${trackedDestination.address}, ` : ''}
                          {trackedDestination.city}
                          {trackedDestination.state ? `, ${trackedDestination.state}` : ''}
                          {trackedDestination.pinCode ? ` – ${trackedDestination.pinCode}` : ''}
                        </p>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {/* Inline Razorpay Online Payment Option for COD / Pending / Failed Orders */}
                {trackingData.canPayOnline && matchedLocalOrder ? (
                  <div className="mt-5 rounded-lg border border-[#D4A64A]/70 bg-[#FFF7E8] p-4">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div>
                        <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5C141B]">
                          <ShieldCheck className="h-4 w-4 text-[#A67926]" aria-hidden="true" />
                          Pay Securely via Razorpay
                        </p>
                        <p className="mt-0.5 text-xs text-[#6B4D40]">
                          Settle {formatINR(matchedLocalOrder.totals.total)} via UPI,
                          Debit/Credit Card, or NetBanking for priority Jaipur dispatch.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isPayingOnline || backendStatus !== 'ready'}
                        onClick={handlePayTrackedOrderViaRazorpay}
                        className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-md bg-[#6D1B23] px-4 py-2 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] disabled:opacity-60 cursor-pointer"
                      >
                        <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {isPayingOnline
                            ? 'Launching Razorpay...'
                            : backendStatus === 'checking'
                              ? 'Checking Backend...'
                              : backendStatus === 'unavailable'
                                ? 'Backend Starting — Paused'
                                : `Pay ${formatINR(matchedLocalOrder.totals.total)} via Razorpay`}
                        </span>
                      </button>
                    </div>
                    {backendStatus === 'unavailable' && backendError ? (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded border border-[#6D1B23]/30 bg-[#FDECEB] px-3 py-2 text-xs font-medium text-[#6D1B23]">
                        <span>{backendError}</span>
                        <button
                          type="button"
                          onClick={() => void checkBackendHealth()}
                          className="font-bold underline cursor-pointer"
                        >
                          Retry
                        </button>
                      </div>
                    ) : null}
                    {paymentMessage ? (
                      <p
                        role="alert"
                        className="mt-2.5 rounded border border-[#6D1B23]/30 bg-[#FDECEB] px-3 py-2 text-xs font-medium text-[#6D1B23]"
                      >
                        {paymentMessage}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {/* Clearly Labeled Shiprocket Demo Shipment Tracking Interface */}
                {demoShipment ? (
                  <div className="mt-5 rounded-xl border border-[#DFC9A6] bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFC9A6] pb-3">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A67926]">
                          DEMO SHIPMENT TRACKING · SIMULATED PREVIEW
                        </p>
                        <h4 className="mt-0.5 font-display text-lg font-bold text-[#5C141B]">
                          {demoShipment.currentStatus}
                        </h4>
                      </div>
                      <span className="rounded bg-[#FFF3CD] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#7A4F01]">
                        Demo Data Only
                      </span>
                    </div>

                    <p className="mt-2.5 text-[11px] font-medium text-[#6B4D40]">
                      {demoShipment.demoLabel}
                    </p>

                    <dl className="mt-3 grid grid-cols-2 gap-3 rounded-lg border border-[#DFC9A6] bg-[#FCF8F0] p-3 text-xs sm:grid-cols-4">
                      <div>
                        <dt className="text-[10px] font-semibold uppercase text-[#6B4D40]">
                          Demo AWB
                        </dt>
                        <dd className="mt-0.5 font-mono font-semibold text-[#2D1610] tabular-nums">
                          {demoShipment.awbCode}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold uppercase text-[#6B4D40]">
                          Courier Partner
                        </dt>
                        <dd className="mt-0.5 font-semibold text-[#2D1610]">
                          {demoShipment.courierName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold uppercase text-[#6B4D40]">
                          Route
                        </dt>
                        <dd className="mt-0.5 font-semibold text-[#2D1610] tabular-nums">
                          {demoShipment.pickupPostcode} → {demoShipment.destinationCity} (
                          {demoShipment.destinationPostcode})
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold uppercase text-[#6B4D40]">
                          Est. Delivery (Demo)
                        </dt>
                        <dd className="mt-0.5 font-semibold text-[#6D1B23] tabular-nums">
                          {demoShipment.estimatedDeliveryDate}
                        </dd>
                      </div>
                    </dl>

                    <ol className="mt-3.5 space-y-2.5">
                      {demoShipment.activities.map((act, idx) => (
                        <li
                          key={`${act.status}-${idx}`}
                          className="flex flex-col justify-between gap-1 border-b border-[#DFC9A6]/70 pb-2 text-xs last:border-0 last:pb-0 sm:flex-row sm:items-center"
                        >
                          <div>
                            <p className="font-semibold text-[#2D1610]">{act.activity}</p>
                            <p className="text-[11px] text-[#6B4D40]">{act.location}</p>
                          </div>
                          <span className="shrink-0 text-[11px] font-medium text-[#8A7061] tabular-nums">
                            {act.date}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : demoShipmentError ? (
                  <p className="mt-4 text-xs text-[#6B4D40]">{demoShipmentError}</p>
                ) : null}
              </div>
            ) : !trackingError && !isLoadingStatus ? (
              <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-6 text-center text-sm text-[#6B4D40]">
                Enter a Merchant Order ID above or select one of your placed orders to view
                real-time Jaipur fulfillment and Razorpay payment status.
              </div>
            ) : null}
          </section>
        )}
      </div>
    </div>
  );
}

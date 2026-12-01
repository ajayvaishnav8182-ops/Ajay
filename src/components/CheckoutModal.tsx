import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Gift,
  Loader2,
  Lock,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type BackendHealthStatus, fetchApiJson } from '../lib/api';
import { loadRazorpayCheckout } from '../lib/razorpay';
import type {
  CartItem,
  CartTotals,
  CheckoutFormState,
  GiftWrapTier,
  OrderRecord,
  PaymentMethod,
  SavedAddress,
} from '../types/store';
import {
  type CheckoutFieldErrors,
  buildGiftNoteText,
  createOrderRecord,
  formatINR,
  validateCheckoutForm,
} from '../utils/commerce';
import { PincodeServiceabilityWidget } from './PincodeServiceabilityWidget';
import { TaxInvoiceReceipt } from './TaxInvoiceReceipt';

interface PendingRazorpayAttempt {
  merchantOrderId: string;
  orderNumber: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  itemsSnapshot: CartItem[];
  totalsSnapshot: CartTotals;
  customerSnapshot: CheckoutFormState;
}

interface CheckoutModalProps {
  isOpen: boolean;
  items: CartItem[];
  totals: CartTotals;
  promoCode: string;
  confirmedOrder: OrderRecord | null;
  defaultCustomer?: { fullName?: string; email?: string };
  savedAddresses?: SavedAddress[];
  defaultGiftWrap?: GiftWrapTier;
  defaultGiftRecipient?: string;
  defaultGiftMessage?: string;
  onSaveAddress?: (addr: Omit<SavedAddress, 'addressId'>) => void;
  onClose: () => void;
  onPlaceOrder: (order: OrderRecord) => void;
  onTrackOrder?: (order: OrderRecord) => void;
}

const INITIAL_FORM: CheckoutFormState = {
  fullName: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  state: 'Rajasthan',
  pinCode: '',
  paymentMethod: 'razorpay',
};

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `idem_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `idem_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

export function CheckoutModal({
  isOpen,
  items,
  totals,
  promoCode,
  confirmedOrder,
  defaultCustomer,
  savedAddresses = [],
  defaultGiftWrap = 'none',
  defaultGiftRecipient = '',
  defaultGiftMessage = '',
  onSaveAddress,
  onClose,
  onPlaceOrder,
  onTrackOrder,
}: CheckoutModalProps) {
  const [form, setForm] = useState<CheckoutFormState>(INITIAL_FORM);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [saveAddressForLater, setSaveAddressForLater] = useState(false);
  const [errors, setErrors] = useState<CheckoutFieldErrors>({});
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [gatewayStatus, setGatewayStatus] = useState<string | null>(null);
  const [pendingAttempt, setPendingAttempt] = useState<PendingRazorpayAttempt | null>(null);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'ready' | 'unavailable'>('checking');
  const [backendError, setBackendError] = useState<string | null>(null);
  const [razorpayReadyInfo, setRazorpayReadyInfo] = useState<{
    configured: boolean;
    diagnostic?: string;
  } | null>(null);

  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());
  const cartFingerprint = useMemo(
    () =>
      JSON.stringify({
        items: items.map((i) => `${i.productId}:${i.variantId}:${i.quantity}`),
        promoCode,
        total: totals.total,
      }),
    [items, promoCode, totals.total]
  );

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
            `Backend health check failed (HTTP ${healthRes.status}). Payment is paused until the server returns JSON.`
        );
        setRazorpayReadyInfo(null);
        return false;
      }

      setBackendStatus('ready');
      setBackendError(null);
      setRazorpayReadyInfo({
        configured: Boolean(healthRes.data.razorpayConfigured),
        diagnostic: healthRes.data.razorpayDiagnostic,
      });
      return true;
    } catch {
      setBackendStatus('unavailable');
      setBackendError(
        'Cannot reach backend /api/health endpoint. Payment is disabled until the server is running.'
      );
      setRazorpayReadyInfo(null);
      return false;
    }
  }, []);

  useEffect(() => {
    if (!isOpen || confirmedOrder) return;
    let cancelled = false;
    let retryTimer: number | undefined;

    const verifyHealthLoop = async () => {
      const ready = await checkBackendHealth();
      if (!ready && !cancelled) {
        retryTimer = window.setTimeout(() => {
          void verifyHealthLoop();
        }, 3000);
      }
    };

    void verifyHealthLoop();
    return () => {
      cancelled = true;
      if (retryTimer) window.clearTimeout(retryTimer);
    };
  }, [isOpen, confirmedOrder, checkBackendHealth]);

  useEffect(() => {
    idempotencyKeyRef.current = generateIdempotencyKey();
    setPendingAttempt(null);
    setPaymentError(null);
    setGatewayStatus(null);
  }, [cartFingerprint]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isProcessingPayment) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, isProcessingPayment, onClose]);

  useEffect(() => {
    if (!isOpen || confirmedOrder) return;
    setForm((prev) => {
      const nextGiftWrap = defaultGiftWrap !== 'none' ? defaultGiftWrap : prev.giftWrap;
      const nextRecipient = defaultGiftRecipient || prev.giftRecipient || '';
      const nextMessage = defaultGiftMessage || prev.giftMessage || '';
      const defaultSaved =
        savedAddresses.find((a) => a.isDefault) ?? savedAddresses[0] ?? null;
      const shouldPrefillAddress =
        Boolean(defaultSaved) && !prev.address && !prev.phone && !prev.pinCode;

      if (shouldPrefillAddress && defaultSaved) {
        setSelectedAddressId(defaultSaved.addressId);
        return {
          ...prev,
          fullName: defaultSaved.fullName || defaultCustomer?.fullName || prev.fullName,
          email: defaultSaved.email || defaultCustomer?.email || prev.email,
          phone: defaultSaved.phone,
          address: defaultSaved.address,
          city: defaultSaved.city,
          state: defaultSaved.state,
          pinCode: defaultSaved.pinCode,
          giftWrap: nextGiftWrap,
          giftRecipient: nextRecipient,
          giftMessage: nextMessage,
        };
      }

      return {
        ...prev,
        fullName: prev.fullName || defaultCustomer?.fullName || '',
        email: prev.email || defaultCustomer?.email || '',
        giftWrap: nextGiftWrap,
        giftRecipient: nextRecipient,
        giftMessage: nextMessage,
      };
    });
  }, [
    isOpen,
    confirmedOrder,
    defaultCustomer,
    savedAddresses,
    defaultGiftWrap,
    defaultGiftRecipient,
    defaultGiftMessage,
  ]);

  if (!isOpen) return null;

  const applySavedAddress = (addr: SavedAddress) => {
    setSelectedAddressId(addr.addressId);
    setSaveAddressForLater(false);
    setForm((prev) => ({
      ...prev,
      fullName: addr.fullName,
      email: addr.email,
      phone: addr.phone,
      address: addr.address,
      city: addr.city,
      state: addr.state,
      pinCode: addr.pinCode,
    }));
    setErrors({});
    setPaymentError(null);
  };

  const persistNewAddressIfRequested = (snapshot: CheckoutFormState) => {
    if (!saveAddressForLater || !onSaveAddress) return;
    onSaveAddress({
      label: 'Home',
      fullName: snapshot.fullName.trim(),
      email: snapshot.email.trim().toLowerCase(),
      phone: snapshot.phone.replace(/\D/g, '').slice(-10),
      address: snapshot.address.trim(),
      city: snapshot.city.trim(),
      state: snapshot.state.trim(),
      pinCode: snapshot.pinCode.trim(),
      isDefault: savedAddresses.length === 0,
    });
  };

  const updateField = <K extends keyof CheckoutFormState>(
    field: K,
    value: CheckoutFormState[K]
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (paymentError) {
      setPaymentError(null);
    }
  };

  const finalizeConfirmedRazorpayOrder = (params: {
    attempt: PendingRazorpayAttempt;
    razorpayPaymentId?: string;
    method?: string;
    methodDetail?: string;
    mode?: 'test' | 'live';
  }) => {
    const { attempt } = params;
    const seedNumeric = Number(attempt.orderNumber.replace(/[^0-9]/g, '')) || undefined;
    const confirmed = createOrderRecord(
      attempt.itemsSnapshot,
      attempt.customerSnapshot,
      attempt.totalsSnapshot,
      seedNumeric,
      undefined,
      attempt.merchantOrderId,
      {
        merchantOrderId: attempt.merchantOrderId,
        razorpayOrderId: attempt.razorpayOrderId,
        razorpayPaymentId: params.razorpayPaymentId ?? attempt.razorpayPaymentId,
        paymentStatus: 'PAID',
        method: params.method,
        methodDetail: params.methodDetail,
        captured: true,
        signatureVerified: true,
        environment: params.mode ?? 'test',
      }
    );

    idempotencyKeyRef.current = generateIdempotencyKey();
    setPendingAttempt(null);
    setGatewayStatus(null);
    setPaymentError(null);
    persistNewAddressIfRequested(attempt.customerSnapshot);
    onPlaceOrder(confirmed);
    setForm(INITIAL_FORM);
    setSelectedAddressId(null);
    setSaveAddressForLater(false);
    setErrors({});
  };

  const checkPendingPaymentStatus = async () => {
    if (!pendingAttempt) return;
    setIsProcessingPayment(true);
    setPaymentError(null);
    setGatewayStatus('Checking payment capture status with Razorpay...');

    try {
      const statusRes = await fetchApiJson<{
        confirmed?: boolean;
        paymentStatus?: string;
        razorpayPaymentId?: string;
        method?: string;
        methodDetail?: string;
        mode?: 'test' | 'live';
        error?: string;
      }>(`/api/payments/razorpay/status/${encodeURIComponent(pendingAttempt.merchantOrderId)}`);

      const data = statusRes.data ?? {};
      if (!statusRes.ok) {
        setPaymentError(statusRes.error ?? 'Could not check payment status right now.');
        setGatewayStatus(null);
        return;
      }

      if (data.confirmed) {
        finalizeConfirmedRazorpayOrder({
          attempt: pendingAttempt,
          razorpayPaymentId: data.razorpayPaymentId,
          method: data.method,
          methodDetail: data.methodDetail,
          mode: data.mode,
        });
        return;
      }

      if (data.paymentStatus === 'FAILED') {
        setPaymentError(
          'Your last payment attempt failed at the bank or UPI app. Click Pay via Razorpay below to retry safely.'
        );
        setGatewayStatus(null);
        return;
      }

      setGatewayStatus(
        'Payment is still awaiting bank/UPI capture confirmation. Wait a few seconds and check again, or retry.'
      );
    } catch {
      setPaymentError('Network error while checking Razorpay payment status.');
      setGatewayStatus(null);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessingPayment) return;

    setPaymentError(null);
    setGatewayStatus(null);

    const validation = validateCheckoutForm(form);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    if (form.paymentMethod === 'cod') {
      const order = createOrderRecord(items, form, totals);
      fetch('/api/orders', {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantOrderId: order.merchantOrderId,
          orderNumber: order.orderNumber,
          items: items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
          })),
          promoCode,
          paymentMethod: 'cod',
          customer: form,
          createdAt: order.createdAt,
        }),
      }).catch(() => {
        // Non-blocking server ledger sync
      });
      idempotencyKeyRef.current = generateIdempotencyKey();
      setPendingAttempt(null);
      persistNewAddressIfRequested(form);
      onPlaceOrder(order);
      setForm(INITIAL_FORM);
      setSelectedAddressId(null);
      setSaveAddressForLater(false);
      setErrors({});
      return;
    }

    if (backendStatus !== 'ready') {
      const readyNow = await checkBackendHealth();
      if (!readyNow) {
        setPaymentError(
          backendError ??
            'Backend server is not ready yet. Please wait for /api/health to return JSON.'
        );
        return;
      }
    }

    setIsProcessingPayment(true);
    setGatewayStatus('Creating secure Razorpay order on server...');

    try {
      const createRes = await fetchApiJson<{
        error?: string;
        statusCode?: number;
        code?: string;
        alreadyPaid?: boolean;
        fieldErrors?: CheckoutFieldErrors;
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
          existingMerchantOrderId: pendingAttempt?.merchantOrderId,
          idempotencyKey: idempotencyKeyRef.current,
          items: items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
          })),
          promoCode,
          customer: form,
        }),
      });

      const createPayload = createRes.data ?? {};

      if (createRes.isStartupHtml) {
        setBackendStatus('unavailable');
        setBackendError(createRes.error ?? 'Backend returned HTML startup page instead of JSON.');
      }

      if (createRes.status === 409 && createPayload.alreadyPaid) {
        setPaymentError(
          createPayload.error ?? 'This order has already been paid and confirmed.'
        );
        setGatewayStatus(null);
        setIsProcessingPayment(false);
        return;
      }

      if (
        !createRes.ok ||
        !createPayload.razorpayOrderId ||
        !createPayload.merchantOrderId ||
        !createPayload.keyId ||
        !createPayload.amountPaise
      ) {
        if (createPayload.fieldErrors) {
          setErrors(createPayload.fieldErrors);
        }
        setPaymentError(
          createRes.error ||
            createPayload.error ||
            `HTTP ${createRes.status} (${createRes.statusText || 'Order API error'})`
        );
        setGatewayStatus(null);
        setIsProcessingPayment(false);
        return;
      }

      const attemptSnapshot: PendingRazorpayAttempt = {
        merchantOrderId: createPayload.merchantOrderId,
        orderNumber: createPayload.orderNumber ?? `AJ-${Math.floor(1000 + Math.random() * 9000)}`,
        razorpayOrderId: createPayload.razorpayOrderId,
        itemsSnapshot: items.map((item) => ({ ...item })),
        totalsSnapshot: { ...totals },
        customerSnapshot: { ...form },
      };
      setPendingAttempt(attemptSnapshot);

      setGatewayStatus('Loading Razorpay Standard Checkout...');
      const scriptReady = await loadRazorpayCheckout();
      if (!scriptReady || !window.Razorpay) {
        setPaymentError('Razorpay Standard Checkout script failed to load. Please retry.');
        setGatewayStatus(null);
        setIsProcessingPayment(false);
        return;
      }

      const cleanPhone = form.phone.replace(/\D/g, '').slice(-10);
      const rzp = new window.Razorpay({
        key: createPayload.keyId,
        amount: createPayload.amountPaise,
        currency: createPayload.currency ?? 'INR',
        name: 'Akshat Jyoti',
        description: `Heritage Order ${attemptSnapshot.orderNumber}`,
        order_id: createPayload.razorpayOrderId,
        prefill: {
          name: form.fullName.trim(),
          email: form.email.trim().toLowerCase(),
          contact: cleanPhone,
        },
        notes: {
          merchantOrderId: attemptSnapshot.merchantOrderId,
          orderNumber: attemptSnapshot.orderNumber,
        },
        theme: {
          color: '#6D1B23',
        },
        method: {
          upi: true,
          card: true,
          netbanking: true,
          wallet: true,
        },
        retry: {
          enabled: true,
          max_count: 3,
        },
        modal: {
          confirm_close: true,
          ondismiss: () => {
            setGatewayStatus(null);
            setPaymentError(
              'Razorpay checkout was closed before payment completion. Click Pay via Razorpay to retry anytime.'
            );
            setIsProcessingPayment(false);
          },
        },
        handler: async (response) => {
          setIsProcessingPayment(true);
          setPaymentError(null);
          setGatewayStatus('Verifying payment signature and capture on server...');

          try {
            const verifyRes = await fetchApiJson<{
              ok?: boolean;
              confirmed?: boolean;
              pending?: boolean;
              failed?: boolean;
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
                merchantOrderId: attemptSnapshot.merchantOrderId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            const verifyPayload = verifyRes.data ?? {};

            if (verifyRes.ok && verifyPayload.confirmed) {
              finalizeConfirmedRazorpayOrder({
                attempt: attemptSnapshot,
                razorpayPaymentId:
                  verifyPayload.razorpayPaymentId ?? response.razorpay_payment_id,
                method: verifyPayload.method,
                methodDetail: verifyPayload.methodDetail,
                mode: verifyPayload.mode ?? createPayload.mode,
              });
              return;
            }

            if (verifyPayload.pending) {
              setPendingAttempt({
                ...attemptSnapshot,
                razorpayPaymentId: response.razorpay_payment_id,
              });
              setGatewayStatus(
                'Payment is pending confirmation from your bank or UPI app. Use "Check Capture Status" below once authorized.'
              );
              return;
            }

            setPaymentError(
              verifyRes.error ??
                verifyPayload.error ??
                'Payment could not be verified as captured. Please retry or check status.'
            );
            setGatewayStatus(null);
          } catch {
            setPaymentError(
              'Network error while verifying payment capture. Use "Check Capture Status" below.'
            );
            setGatewayStatus(null);
          } finally {
            setIsProcessingPayment(false);
          }
        },
      });

      rzp.on('payment.failed', (failure) => {
        const errInfo = failure.error ?? {};
        const desc =
          errInfo.description ||
          errInfo.reason ||
          'Payment failed at the bank or UPI app. Please retry.';
        fetch('/api/payments/razorpay/payment-failed', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            merchantOrderId: attemptSnapshot.merchantOrderId,
            razorpay_order_id: errInfo.metadata?.order_id ?? attemptSnapshot.razorpayOrderId,
            razorpay_payment_id: errInfo.metadata?.payment_id,
            error_code: errInfo.code,
            error_description: desc,
          }),
        }).catch(() => {
          // Non-blocking failure log
        });

        setPaymentError(`${desc} You can retry safely without creating a duplicate order.`);
        setGatewayStatus(null);
        setIsProcessingPayment(false);
      });

      setGatewayStatus('Awaiting payment inside Razorpay Standard Checkout...');
      rzp.open();
    } catch {
      setPaymentError('Network error while connecting to Razorpay. Please retry.');
      setGatewayStatus(null);
      setIsProcessingPayment(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!isProcessingPayment) onClose();
      }}
    >
      <div
        className={`relative max-h-[92vh] w-full overflow-y-auto rounded-2xl border-2 border-[#D4A64A]/65 bg-[#FBF5E9] shadow-2xl print:max-h-none print:overflow-visible print:border-0 print:bg-white print:p-0 print:shadow-none ${
          confirmedOrder ? 'max-w-4xl p-4 sm:p-6' : 'max-w-3xl p-6 sm:p-8'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={isProcessingPayment}
          aria-label="Close checkout"
          className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full text-[#5C141B] hover:bg-[#F3E2C3] disabled:opacity-40 cursor-pointer print:hidden"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        {confirmedOrder ? (
          <TaxInvoiceReceipt
            order={confirmedOrder}
            onClose={onClose}
            onTrackOrder={
              onTrackOrder ? () => onTrackOrder(confirmedOrder) : undefined
            }
          />
        ) : (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#A67926]">
              Secure Craft Dispatch
            </p>
            <h2
              id="checkout-heading"
              className="mt-1 font-display text-3xl font-bold text-[#5C141B]"
            >
              Complete Your Order
            </h2>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12"
            >
              <div className="space-y-4 lg:col-span-7">
                {savedAddresses.length > 0 ? (
                  <div className="rounded-xl border border-[#D4A64A]/70 bg-[#FCF8F0] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-[#5C141B]">
                        <MapPin className="h-3.5 w-3.5 text-[#A67926]" aria-hidden="true" />
                        <span>1-Click Saved Addresses</span>
                      </p>
                      <span className="text-[11px] text-[#6B4D40]">
                        Tap to auto-fill delivery details
                      </span>
                    </div>
                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {savedAddresses.map((addr) => {
                        const active = selectedAddressId === addr.addressId;
                        return (
                          <button
                            key={addr.addressId}
                            type="button"
                            onClick={() => applySavedAddress(addr)}
                            className={`flex items-start justify-between gap-2 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                              active
                                ? 'border-[#6D1B23] bg-[#FFF7E8] shadow-xs'
                                : 'border-[#DFC9A6] bg-white hover:border-[#6D1B23]'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#5C141B]">
                                {addr.label}
                                {addr.isDefault ? ' · Default' : ''}
                              </p>
                              <p className="truncate text-xs font-medium text-[#2D1610]">
                                {addr.fullName}
                              </p>
                              <p className="truncate text-[11px] text-[#6B4D40] tabular-nums">
                                {addr.city}, {addr.pinCode}
                              </p>
                            </div>
                            {active ? (
                              <CheckCircle2
                                className="mt-0.5 h-4 w-4 shrink-0 text-[#6D1B23]"
                                aria-hidden="true"
                              />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="checkout-name"
                      className="block text-xs font-semibold text-[#2D1610]"
                    >
                      Full Name
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      value={form.fullName}
                      onChange={(e) => updateField('fullName', e.target.value)}
                      placeholder="e.g. Asha Shekhawat"
                      className="mt-1.5 h-10 w-full rounded-md border border-[#C9AD82] bg-white px-3 text-sm focus:border-[#6D1B23] focus:outline-none"
                    />
                    {errors.fullName ? (
                      <p className="mt-1 text-xs text-[#6D1B23]">{errors.fullName}</p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-email"
                      className="block text-xs font-semibold text-[#2D1610]"
                    >
                      Email Address
                    </label>
                    <input
                      id="checkout-email"
                      type="email"
                      value={form.email}
                      onChange={(e) => updateField('email', e.target.value)}
                      placeholder="asha@example.com"
                      className="mt-1.5 h-10 w-full rounded-md border border-[#C9AD82] bg-white px-3 text-sm focus:border-[#6D1B23] focus:outline-none"
                    />
                    {errors.email ? (
                      <p className="mt-1 text-xs text-[#6D1B23]">{errors.email}</p>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="checkout-phone"
                      className="block text-xs font-semibold text-[#2D1610]"
                    >
                      10-Digit Mobile Number
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                      placeholder="9829012345"
                      className="mt-1.5 h-10 w-full rounded-md border border-[#C9AD82] bg-white px-3 text-sm tabular-nums focus:border-[#6D1B23] focus:outline-none"
                    />
                    {errors.phone ? (
                      <p className="mt-1 text-xs text-[#6D1B23]">{errors.phone}</p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-pin"
                      className="block text-xs font-semibold text-[#2D1610]"
                    >
                      PIN Code
                    </label>
                    <input
                      id="checkout-pin"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={form.pinCode}
                      onChange={(e) => updateField('pinCode', e.target.value)}
                      placeholder="302003"
                      className="mt-1.5 h-10 w-full rounded-md border border-[#C9AD82] bg-white px-3 text-sm tabular-nums focus:border-[#6D1B23] focus:outline-none"
                    />
                    {errors.pinCode ? (
                      <p className="mt-1 text-xs text-[#6D1B23]">{errors.pinCode}</p>
                    ) : null}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="checkout-address"
                    className="block text-xs font-semibold text-[#2D1610]"
                  >
                    Street Address / Landmark
                  </label>
                  <input
                    id="checkout-address"
                    type="text"
                    value={form.address}
                    onChange={(e) => updateField('address', e.target.value)}
                    placeholder="21 Johari Bazaar, Near Hawa Mahal"
                    className="mt-1.5 h-10 w-full rounded-md border border-[#C9AD82] bg-white px-3 text-sm focus:border-[#6D1B23] focus:outline-none"
                  />
                  {errors.address ? (
                    <p className="mt-1 text-xs text-[#6D1B23]">{errors.address}</p>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="checkout-city"
                      className="block text-xs font-semibold text-[#2D1610]"
                    >
                      City
                    </label>
                    <input
                      id="checkout-city"
                      type="text"
                      value={form.city}
                      onChange={(e) => updateField('city', e.target.value)}
                      placeholder="Jaipur"
                      className="mt-1.5 h-10 w-full rounded-md border border-[#C9AD82] bg-white px-3 text-sm focus:border-[#6D1B23] focus:outline-none"
                    />
                    {errors.city ? (
                      <p className="mt-1 text-xs text-[#6D1B23]">{errors.city}</p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-state"
                      className="block text-xs font-semibold text-[#2D1610]"
                    >
                      State
                    </label>
                    <input
                      id="checkout-state"
                      type="text"
                      value={form.state}
                      onChange={(e) => updateField('state', e.target.value)}
                      placeholder="Rajasthan"
                      className="mt-1.5 h-10 w-full rounded-md border border-[#C9AD82] bg-white px-3 text-sm focus:border-[#6D1B23] focus:outline-none"
                    />
                    {errors.state ? (
                      <p className="mt-1 text-xs text-[#6D1B23]">{errors.state}</p>
                    ) : null}
                  </div>
                </div>

                {onSaveAddress && !selectedAddressId ? (
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#DFC9A6] bg-[#FCF8F0] px-3 py-2 text-xs font-medium text-[#5C141B]">
                    <input
                      type="checkbox"
                      checked={saveAddressForLater}
                      onChange={(e) => setSaveAddressForLater(e.target.checked)}
                      className="h-4 w-4 accent-[#6D1B23]"
                    />
                    <span>Save this delivery address for 1-click checkout next time</span>
                  </label>
                ) : null}

                {form.pinCode.replace(/\D/g, '').length === 6 ? (
                  <PincodeServiceabilityWidget
                    hideInput
                    pinCode={form.pinCode}
                    weightKg={Math.max(0.5, totals.itemCount * 0.5)}
                    paymentMethod={form.paymentMethod}
                  />
                ) : (
                  <p className="text-[11px] text-[#6B4D40]">
                    Enter your 6-digit PIN code above to check live Shiprocket courier rates,
                    estimated delivery dates, and COD/Prepaid availability.
                  </p>
                )}

                <fieldset className="pt-2">
                  <legend className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5C141B]">
                    Payment Gateway &amp; Method
                  </legend>
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {(
                      [
                        {
                          id: 'razorpay',
                          title: 'Razorpay Online Payment',
                          subtitle: 'UPI, Debit/Credit Cards & NetBanking',
                        },
                        {
                          id: 'cod',
                          title: 'Cash on Delivery',
                          subtitle: 'Pay in cash at your doorstep',
                        },
                      ] as { id: PaymentMethod; title: string; subtitle: string }[]
                    ).map((option) => {
                      const active = form.paymentMethod === option.id;
                      return (
                        <label
                          key={option.id}
                          className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors ${
                            active
                              ? 'border-[#6D1B23] bg-[#6D1B23] text-[#FFF7E8]'
                              : 'border-[#C9AD82] bg-[#FCF8F0] text-[#2D1610] hover:border-[#6D1B23]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="paymentMethod"
                            value={option.id}
                            checked={active}
                            onChange={() => updateField('paymentMethod', option.id)}
                            className="sr-only"
                          />
                          {option.id === 'razorpay' ? (
                            <CreditCard className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          ) : (
                            <Truck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          )}
                          <div>
                            <p className="text-xs font-bold leading-tight">{option.title}</p>
                            <p
                              className={`mt-0.5 text-[11px] leading-snug ${
                                active ? 'text-[#F2D58B]' : 'text-[#6B4D40]'
                              }`}
                            >
                              {option.subtitle}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  {form.paymentMethod === 'razorpay' ? (
                    <div className="mt-3 rounded-lg border border-[#D4A64A]/65 bg-[#FCF8F0] p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#5C141B]">
                          <ShieldCheck className="h-4 w-4 text-[#A67926]" aria-hidden="true" />
                          Razorpay Standard Checkout
                        </span>
                        <span className="rounded bg-[#E5F2E6] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#1E5E2A]">
                          Test Mode
                        </span>
                      </div>
                      <p className="mt-1.5 leading-relaxed text-[#6B4D40]">
                        Supports GPay, PhonePe, Paytm UPI, RuPay/Visa/Mastercard Debit &amp; Credit
                        Cards, and Indian NetBanking. Orders confirm only after server signature
                        &amp; capture verification.
                      </p>
                      {backendStatus === 'checking' ? (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6B4D40]">
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                          <span>Verifying backend /api/health readiness...</span>
                        </p>
                      ) : backendStatus === 'unavailable' ? (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded border border-[#6D1B23]/30 bg-[#FDECEB] px-2.5 py-1.5 text-[11px] font-medium text-[#6D1B23]">
                          <span>{backendError ?? 'Backend server is not ready yet.'}</span>
                          <button
                            type="button"
                            onClick={() => void checkBackendHealth()}
                            className="font-bold underline cursor-pointer"
                          >
                            Retry
                          </button>
                        </div>
                      ) : razorpayReadyInfo && !razorpayReadyInfo.configured ? (
                        <p className="mt-2 rounded border border-[#D4A64A] bg-[#FFF7E8] px-2.5 py-1.5 text-[11px] font-medium text-[#6D1B23]">
                          Backend JSON ready · {razorpayReadyInfo.diagnostic}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </fieldset>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-5 lg:col-span-5">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#6B4D40]">
                    Order Summary
                  </h3>
                  <ul className="mt-3 max-h-48 space-y-2.5 overflow-y-auto border-b border-[#DFC9A6] pb-3 text-sm">
                    {items.map((item) => (
                      <li
                        key={`${item.productId}-${item.variantId}`}
                        className="flex justify-between gap-2"
                      >
                        <span className="text-[#2D1610]">
                          {item.name}{' '}
                          <span className="text-xs text-[#6B4D40]">× {item.quantity}</span>
                        </span>
                        <span className="shrink-0 font-semibold text-[#6D1B23] tabular-nums">
                          {formatINR(item.unitPrice * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <dl className="mt-3 space-y-2 text-sm">
                    <div className="flex justify-between text-[#6B4D40]">
                      <dt>Subtotal</dt>
                      <dd className="tabular-nums">{formatINR(totals.subtotal)}</dd>
                    </div>
                    {totals.discount > 0 ? (
                      <div className="flex justify-between text-[#5C141B]">
                        <dt>Discount</dt>
                        <dd className="tabular-nums">−{formatINR(totals.discount)}</dd>
                      </div>
                    ) : null}
                    <div className="flex justify-between text-[#6B4D40]">
                      <dt>Shipping</dt>
                      <dd className="tabular-nums">
                        {totals.shipping === 0 ? 'Free' : formatINR(totals.shipping)}
                      </dd>
                    </div>
                    <div className="flex justify-between border-t border-[#DFC9A6] pt-2.5 text-base font-bold text-[#2D1610]">
                      <dt>Payable Total</dt>
                      <dd className="text-[#6D1B23] tabular-nums">{formatINR(totals.total)}</dd>
                    </div>
                  </dl>

                  {buildGiftNoteText(form.giftRecipient, form.giftMessage) ? (
                    <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#D4A64A]/65 bg-[#FFF7E8] px-3 py-2 text-xs text-[#5C141B]">
                      <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A67926]" aria-hidden="true" />
                      <p className="leading-snug">
                        <strong>Shubh Sandesh:</strong>{' '}
                        {buildGiftNoteText(form.giftRecipient, form.giftMessage)}
                      </p>
                    </div>
                  ) : null}
                </div>

                <div className="mt-5 space-y-2.5">
                  {gatewayStatus ? (
                    <p className="flex items-center gap-2 rounded-md border border-[#D4A64A]/60 bg-[#FFF7E8] px-3 py-2 text-xs font-medium text-[#5C141B]">
                      {isProcessingPayment ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 shrink-0 text-[#A67926]" aria-hidden="true" />
                      )}
                      <span>{gatewayStatus}</span>
                    </p>
                  ) : null}

                  {paymentError ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-md border border-[#6D1B23]/35 bg-[#FDECEB] px-3 py-2 text-xs font-medium text-[#6D1B23]"
                    >
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{paymentError}</span>
                    </div>
                  ) : null}

                  {pendingAttempt && !isProcessingPayment ? (
                    <button
                      type="button"
                      onClick={() => void checkPendingPaymentStatus()}
                      className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-md border border-[#6D1B23] bg-[#FFF7E8] px-4 py-2 text-xs font-semibold text-[#6D1B23] transition-colors hover:bg-[#F3E2C3] cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Check Capture Status ({pendingAttempt.orderNumber})</span>
                    </button>
                  ) : null}

                  <button
                    type="submit"
                    disabled={
                      isProcessingPayment ||
                      (form.paymentMethod === 'razorpay' && backendStatus !== 'ready')
                    }
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md bg-[#6D1B23] px-5 py-3 text-sm font-semibold text-[#FFF7E8] transition-colors hover:bg-[#541218] disabled:opacity-65 cursor-pointer"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isProcessingPayment
                        ? 'Processing Payment...'
                        : form.paymentMethod === 'razorpay'
                          ? backendStatus === 'checking'
                            ? 'Verifying Backend Readiness...'
                            : backendStatus === 'unavailable'
                              ? 'Backend Starting — Payment Paused'
                              : pendingAttempt
                                ? `Retry ${formatINR(totals.total)} via Razorpay`
                                : `Pay ${formatINR(totals.total)} via Razorpay`
                          : `Place COD Order · ${formatINR(totals.total)}`}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Globe,
  Loader2,
  Mail,
  Package,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchApiJson } from '../lib/api';
import {
  auth,
  recordRefundInCloudAsAdmin,
  subscribeToAllOrdersAdmin,
  subscribeToNewsletterSubscribersAdmin,
  updateOrderFulfillmentAsAdmin,
  type CloudNewsletterEntry,
  type CloudOrderSummary,
} from '../lib/firebase';
import type {
  AdminShippingOverview,
  DemoShipmentStage,
  DemoShipmentTracking,
  FulfillmentStage,
  SeoHealthStatus,
  ServerTransactionRecord,
  ShiprocketServiceabilityResponse,
} from '../types/store';
import {
  formatINR,
  formatINRPaise,
  getFulfillmentStageLabel,
} from '../utils/commerce';

interface AdminDashboardModalProps {
  isOpen: boolean;
  adminEmail: string;
  onClose: () => void;
}

const STAGE_OPTIONS: { value: FulfillmentStage; label: string }[] = [
  { value: 'ORDER_RECEIVED', label: 'Order Received' },
  { value: 'PACKING_JAIPUR', label: 'Packing at Jaipur Studio' },
  { value: 'DISPATCHED', label: 'Dispatched' },
  { value: 'DELIVERED', label: 'Delivered' },
];

const DEMO_STAGE_OPTIONS: { value: DemoShipmentStage; label: string }[] = [
  { value: 'MANIFESTED', label: 'Manifest Generated (Demo)' },
  { value: 'PICKED_UP', label: 'Picked Up from Jaipur (Demo)' },
  { value: 'IN_TRANSIT', label: 'In Transit (Demo)' },
  { value: 'OUT_FOR_DELIVERY', label: 'Out for Delivery (Demo)' },
  { value: 'DELIVERED', label: 'Delivered (Demo)' },
];

export function AdminDashboardModal({
  isOpen,
  adminEmail,
  onClose,
}: AdminDashboardModalProps) {
  const [activeTab, setActiveTab] = useState<
    'orders' | 'transactions' | 'shipping' | 'newsletter' | 'seo'
  >('orders');
  const [stageFilter, setStageFilter] = useState<'ALL' | FulfillmentStage>('ALL');
  const [orders, setOrders] = useState<CloudOrderSummary[]>([]);
  const [transactions, setTransactions] = useState<ServerTransactionRecord[]>([]);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [transactionsError, setTransactionsError] = useState<string | null>(null);
  const [shippingOverview, setShippingOverview] = useState<AdminShippingOverview | null>(null);
  const [shippingLoading, setShippingLoading] = useState(false);
  const [seoStatus, setSeoStatus] = useState<SeoHealthStatus | null>(null);
  const [seoLoading, setSeoLoading] = useState(false);
  const [shippingAuthBusy, setShippingAuthBusy] = useState(false);
  const [shippingAuthResult, setShippingAuthResult] = useState<{
    ok: boolean;
    message: string;
    tokenExpiresAt?: string;
  } | null>(null);
  const [srPickupPin, setSrPickupPin] = useState('302003');
  const [srDeliveryPin, setSrDeliveryPin] = useState('110001');
  const [srWeight, setSrWeight] = useState('0.5');
  const [srMode, setSrMode] = useState<'both' | 'prepaid' | 'cod'>('both');
  const [srCheckLoading, setSrCheckLoading] = useState(false);
  const [srCheckError, setSrCheckError] = useState<string | null>(null);
  const [srCheckResult, setSrCheckResult] = useState<ShiprocketServiceabilityResponse | null>(
    null
  );
  const [demoStageDrafts, setDemoStageDrafts] = useState<Record<string, DemoShipmentStage>>({});
  const [demoCourierDrafts, setDemoCourierDrafts] = useState<Record<string, string>>({});
  const [demoBusyOrderId, setDemoBusyOrderId] = useState<string | null>(null);
  const [subscribers, setSubscribers] = useState<CloudNewsletterEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [draftStages, setDraftStages] = useState<Record<string, FulfillmentStage>>({});
  const [savingOrderId, setSavingOrderId] = useState<string | null>(null);
  const [refundTargetKey, setRefundTargetKey] = useState<string | null>(null);
  const [refundAmountInput, setRefundAmountInput] = useState('');
  const [refundReasonInput, setRefundReasonInput] = useState('');
  const [isRefunding, setIsRefunding] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorFeedback, setErrorFeedback] = useState<string | null>(null);

  const loadTransactions = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    setTransactionsLoading(true);
    setTransactionsError(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetchApiJson<{
        ok?: boolean;
        transactions?: ServerTransactionRecord[];
        error?: string;
      }>('/api/admin/transactions', {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });
      const payload = res.data ?? {};
      if (!res.ok) {
        setTransactionsError(res.error ?? payload.error ?? 'Failed to load server payment transactions.');
        return;
      }
      setTransactions(Array.isArray(payload.transactions) ? payload.transactions : []);
    } catch {
      setTransactionsError('Network error while fetching Razorpay transaction audit feed.');
    } finally {
      setTransactionsLoading(false);
    }
  }, []);

  const loadShippingOverview = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    setShippingLoading(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetchApiJson<Partial<AdminShippingOverview> & { error?: string }>(
        '/api/admin/shipping/overview',
        {
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
        }
      );
      const payload = res.data ?? {};
      if (res.ok && payload.ok) {
        setShippingOverview(payload as AdminShippingOverview);
        if (payload.pickupPostcode) {
          setSrPickupPin(payload.pickupPostcode);
        }
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setShippingLoading(false);
    }
  }, []);

  const loadSeoStatus = useCallback(async () => {
    setSeoLoading(true);
    try {
      const res = await fetchApiJson<SeoHealthStatus>('/api/seo/status');
      if (res.ok && res.data?.ok) {
        setSeoStatus(res.data);
      }
    } catch {
      // Ignore transient SEO fetch errors
    } finally {
      setSeoLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setIsLoading(true);
    setFeedback(null);
    setErrorFeedback(null);
    const unsubOrders = subscribeToAllOrdersAdmin((list) => {
      setOrders(list);
      setIsLoading(false);
    });
    const unsubNewsletter = subscribeToNewsletterSubscribersAdmin((list) => {
      setSubscribers(list);
    });
    void loadTransactions();
    void loadShippingOverview();
    void loadSeoStatus();
    return () => {
      unsubOrders();
      unsubNewsletter();
    };
  }, [isOpen, loadTransactions, loadShippingOverview, loadSeoStatus]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRefunding) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, isRefunding, onClose]);

  const metrics = useMemo(() => {
    const totalRevenue = orders.reduce((sum, ord) => sum + ord.totalAmount, 0);
    const pendingDispatch = orders.filter(
      (ord) => ord.fulfillmentStage === 'ORDER_RECEIVED' || ord.fulfillmentStage === 'PACKING_JAIPUR'
    ).length;
    const paidCount = orders.filter(
      (ord) =>
        ord.paymentStatus.toUpperCase() === 'PAID' ||
        ord.paymentStatus.toUpperCase() === 'CAPTURED'
    ).length;
    return { totalRevenue, pendingDispatch, paidCount };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (stageFilter === 'ALL') return orders;
    return orders.filter((ord) => ord.fulfillmentStage === stageFilter);
  }, [orders, stageFilter]);

  if (!isOpen) return null;

  const handleSaveOrder = async (order: CloudOrderSummary) => {
    const nextStage = draftStages[order.merchantOrderId] ?? order.fulfillmentStage;
    const nextNote = draftNotes[order.merchantOrderId] ?? order.courierNote ?? '';
    setSavingOrderId(order.merchantOrderId);
    setFeedback(null);
    setErrorFeedback(null);
    try {
      await updateOrderFulfillmentAsAdmin(order.merchantOrderId, nextStage, nextNote);
      setFeedback(`Updated #${order.orderNumber} to ${getFulfillmentStageLabel(nextStage)}.`);
    } catch {
      setErrorFeedback(`Could not update fulfillment status for #${order.orderNumber}.`);
    } finally {
      setSavingOrderId(null);
    }
  };

  const openRefundForm = (key: string, remainingInr: number) => {
    setRefundTargetKey(key);
    setRefundAmountInput(remainingInr.toFixed(2));
    setRefundReasonInput('');
    setFeedback(null);
    setErrorFeedback(null);
  };

  const handleIssueRefund = async (params: {
    merchantOrderId: string;
    razorpayPaymentId?: string;
    maxRefundableInr: number;
  }) => {
    const user = auth.currentUser;
    if (!user) {
      setErrorFeedback('Admin authentication session is required to issue refunds.');
      return;
    }

    const parsedAmount = Number(refundAmountInput);
    if (
      !Number.isFinite(parsedAmount) ||
      parsedAmount < 1 ||
      parsedAmount > params.maxRefundableInr + 0.001
    ) {
      setErrorFeedback(
        `Enter a valid refund amount between ₹1.00 and ₹${params.maxRefundableInr.toFixed(2)}.`
      );
      return;
    }

    setIsRefunding(true);
    setFeedback(null);
    setErrorFeedback(null);

    try {
      const idToken = await user.getIdToken();
      const res = await fetchApiJson<{
        ok?: boolean;
        refundId?: string;
        razorpayPaymentId?: string;
        merchantOrderId?: string;
        refundStatus?: string;
        refundAmountInr?: number;
        totalRefundedInr?: number;
        paymentStatus?: string;
        error?: string;
      }>('/api/payments/razorpay/refund', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          merchantOrderId: params.merchantOrderId,
          razorpayPaymentId: params.razorpayPaymentId,
          amountInr: Math.round(parsedAmount * 100) / 100,
          reason:
            refundReasonInput.trim() ||
            'Admin-authorized refund from Jaipur Operations Console',
        }),
      });

      const payload = res.data ?? {};

      if (!res.ok || !payload.ok || !payload.refundId) {
        setErrorFeedback(res.error ?? payload.error ?? 'Razorpay rejected the refund request.');
        return;
      }

      await recordRefundInCloudAsAdmin({
        merchantOrderId: payload.merchantOrderId ?? params.merchantOrderId,
        razorpayPaymentId: payload.razorpayPaymentId ?? params.razorpayPaymentId,
        paymentStatus: payload.paymentStatus ?? 'REFUNDED',
        refundId: payload.refundId,
        refundStatus: payload.refundStatus ?? 'processed',
        refundedAmount: payload.totalRefundedInr ?? parsedAmount,
      }).catch(() => {
        // Non-blocking cloud order mirror update if order wasn't created in Firestore
      });

      setFeedback(
        `Refund ${payload.refundId} processed for ₹${(payload.refundAmountInr ?? parsedAmount).toFixed(2)} (${payload.paymentStatus ?? 'REFUNDED'}).`
      );
      setRefundTargetKey(null);
      await loadTransactions();
    } catch {
      setErrorFeedback('Network error while processing Razorpay refund.');
    } finally {
      setIsRefunding(false);
    }
  };

  const handleTestShiprocketAuth = async () => {
    const user = auth.currentUser;
    if (!user) return;
    setShippingAuthBusy(true);
    setShippingAuthResult(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetchApiJson<{
        ok?: boolean;
        authenticated?: boolean;
        message?: string;
        error?: string;
        tokenExpiresAt?: string;
      }>('/api/admin/shipping/test-auth', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });
      const payload = res.data ?? {};
      if (res.ok && payload.ok) {
        setShippingAuthResult({
          ok: true,
          message:
            payload.message ?? 'Shiprocket API authentication succeeded and token refreshed.',
          tokenExpiresAt: payload.tokenExpiresAt,
        });
      } else {
        setShippingAuthResult({
          ok: false,
          message:
            res.error ?? payload.error ?? `Shiprocket authentication failed (HTTP ${res.status}).`,
        });
      }
      await loadShippingOverview();
    } catch {
      setShippingAuthResult({
        ok: false,
        message: 'Network error contacting Shiprocket authentication test endpoint.',
      });
    } finally {
      setShippingAuthBusy(false);
    }
  };

  const handleAdminServiceabilityCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setSrCheckLoading(true);
    setSrCheckError(null);
    try {
      const qs = new URLSearchParams({
        pickupPostcode: srPickupPin.trim(),
        deliveryPostcode: srDeliveryPin.trim(),
        weightKg: srWeight.trim() || '0.5',
        paymentMode: srMode,
      });
      const res = await fetchApiJson<
        Partial<ShiprocketServiceabilityResponse> & { error?: string }
      >(`/api/shipping/shiprocket/serviceability?${qs.toString()}`);
      const payload = res.data ?? {};
      if (!res.ok || payload.ok === false) {
        setSrCheckResult(null);
        setSrCheckError(
          res.error ?? payload.error ?? `Shiprocket serviceability error (HTTP ${res.status}).`
        );
        return;
      }
      setSrCheckResult(payload as ShiprocketServiceabilityResponse);
    } catch {
      setSrCheckResult(null);
      setSrCheckError('Network error while checking Shiprocket serviceability.');
    } finally {
      setSrCheckLoading(false);
    }
  };

  const handleUpdateDemoShipment = async (params: {
    merchantOrderId: string;
    orderNumber?: string;
    destinationCity: string;
    destinationPostcode: string;
  }) => {
    const user = auth.currentUser;
    if (!user) return;
    setDemoBusyOrderId(params.merchantOrderId);
    setFeedback(null);
    setErrorFeedback(null);

    const stage = demoStageDrafts[params.merchantOrderId] ?? 'MANIFESTED';
    const courierName =
      demoCourierDrafts[params.merchantOrderId] ||
      srCheckResult?.fastestCourier?.courierName ||
      'Delhivery Surface (Demo Preview)';

    const matchedCourier = srCheckResult?.couriers.find(
      (c) => c.courierName === courierName
    );

    try {
      const idToken = await user.getIdToken();
      const res = await fetchApiJson<{
        ok?: boolean;
        tracking?: DemoShipmentTracking;
        error?: string;
      }>('/api/admin/shipping/demo-shipment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          merchantOrderId: params.merchantOrderId,
          orderNumber: params.orderNumber,
          courierName,
          courierCompanyId: matchedCourier?.courierCompanyId,
          shippingChargeEstimate: matchedCourier?.rate,
          estimatedDeliveryDate: matchedCourier?.etd,
          stage,
          destinationCity: params.destinationCity,
          destinationPostcode: params.destinationPostcode,
        }),
      });
      const payload = res.data ?? {};
      if (!res.ok || !payload.ok || !payload.tracking) {
        setErrorFeedback(res.error ?? payload.error ?? 'Failed to save demo shipment tracking state.');
        return;
      }
      setFeedback(
        `Demo shipment updated for #${params.orderNumber ?? params.merchantOrderId}: ${payload.tracking.awbCode} (${payload.tracking.currentStatus}).`
      );
      await loadShippingOverview();
    } catch {
      setErrorFeedback('Network error updating demo shipment simulation.');
    } finally {
      setDemoBusyOrderId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-console-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!isRefunding) onClose();
      }}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border-2 border-[#D4A64A]/70 bg-[#FBF5E9] p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={isRefunding}
          aria-label="Close Store Admin Console"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded bg-[#6D1B23] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#F2D58B]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Jaipur Operations Console
          </span>
          <span className="text-xs font-medium text-[#6B4D40]">{adminEmail}</span>
        </div>

        <h2
          id="admin-console-heading"
          className="mt-2 font-display text-3xl font-bold text-[#5C141B]"
        >
          Akshat Jyoti Store Management
        </h2>

        {/* Key Metrics */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B4D40]">
              Cloud Orders
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-[#5C141B] tabular-nums">
              {orders.length}
            </p>
          </div>
          <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B4D40]">
              Gross Volume
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-[#6D1B23] tabular-nums">
              {formatINR(metrics.totalRevenue)}
            </p>
          </div>
          <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B4D40]">
              Awaiting Dispatch
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-[#A67926] tabular-nums">
              {metrics.pendingDispatch}
            </p>
          </div>
          <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B4D40]">
              Paid + Subscribers
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-[#2D1610] tabular-nums">
              {metrics.paidCount} / {subscribers.length}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#DFC9A6] pb-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold cursor-pointer ${
                activeTab === 'orders'
                  ? 'bg-[#6D1B23] text-[#FFF7E8]'
                  : 'border border-[#C9AD82] bg-[#FCF8F0] text-[#5C141B]'
              }`}
            >
              <Package className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Customer Orders ({orders.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('transactions')}
              className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold cursor-pointer ${
                activeTab === 'transactions'
                  ? 'bg-[#6D1B23] text-[#FFF7E8]'
                  : 'border border-[#C9AD82] bg-[#FCF8F0] text-[#5C141B]'
              }`}
            >
              <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Transactions &amp; Refunds ({transactions.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('shipping')}
              className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold cursor-pointer ${
                activeTab === 'shipping'
                  ? 'bg-[#6D1B23] text-[#FFF7E8]'
                  : 'border border-[#C9AD82] bg-[#FCF8F0] text-[#5C141B]'
              }`}
            >
              <Truck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Shipping &amp; Couriers</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('newsletter')}
              className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold cursor-pointer ${
                activeTab === 'newsletter'
                  ? 'bg-[#6D1B23] text-[#FFF7E8]'
                  : 'border border-[#C9AD82] bg-[#FCF8F0] text-[#5C141B]'
              }`}
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Newsletter Patrons ({subscribers.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('seo')}
              className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold cursor-pointer ${
                activeTab === 'seo'
                  ? 'bg-[#6D1B23] text-[#FFF7E8]'
                  : 'border border-[#C9AD82] bg-[#FCF8F0] text-[#5C141B]'
              }`}
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Search Console &amp; SEO</span>
            </button>
          </div>

          {activeTab === 'orders' ? (
            <div className="flex items-center gap-2">
              <label htmlFor="admin-stage-filter" className="text-xs font-medium text-[#6B4D40]">
                Stage:
              </label>
              <select
                id="admin-stage-filter"
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as 'ALL' | FulfillmentStage)}
                className="h-8 rounded border border-[#C9AD82] bg-white px-2 text-xs text-[#2D1610]"
              >
                <option value="ALL">All Orders</option>
                {STAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ) : activeTab === 'transactions' ? (
            <button
              type="button"
              disabled={transactionsLoading}
              onClick={() => void loadTransactions()}
              className="inline-flex h-8 items-center gap-1.5 rounded border border-[#C9AD82] bg-[#FCF8F0] px-3 text-xs font-semibold text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${transactionsLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh Ledger</span>
            </button>
          ) : activeTab === 'shipping' ? (
            <button
              type="button"
              disabled={shippingLoading}
              onClick={() => void loadShippingOverview()}
              className="inline-flex h-8 items-center gap-1.5 rounded border border-[#C9AD82] bg-[#FCF8F0] px-3 text-xs font-semibold text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${shippingLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh Shipping</span>
            </button>
          ) : activeTab === 'seo' ? (
            <button
              type="button"
              disabled={seoLoading}
              onClick={() => void loadSeoStatus()}
              className="inline-flex h-8 items-center gap-1.5 rounded border border-[#C9AD82] bg-[#FCF8F0] px-3 text-xs font-semibold text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${seoLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh SEO Status</span>
            </button>
          ) : null}
        </div>

        {feedback ? (
          <p className="mt-4 flex items-center gap-2 rounded-lg border border-[#D4A64A] bg-[#FFF7E8] px-3.5 py-2 text-xs font-semibold text-[#5C141B]">
            <CheckCircle2 className="h-4 w-4 text-[#A67926] shrink-0" aria-hidden="true" />
            <span>{feedback}</span>
          </p>
        ) : null}

        {errorFeedback ? (
          <p
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-lg border border-[#6D1B23]/40 bg-[#FDECEB] px-3.5 py-2 text-xs font-semibold text-[#6D1B23]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorFeedback}</span>
          </p>
        ) : null}

        {activeTab === 'orders' ? (
          <div className="mt-5 space-y-4">
            {isLoading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-[#6B4D40]">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Loading live cloud orders...</span>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-6 text-center text-sm text-[#6B4D40]">
                No cloud orders match this filter yet. Signed-in checkout orders appear here in real time.
              </div>
            ) : (
              filteredOrders.map((order) => {
                const selectedStage =
                  draftStages[order.merchantOrderId] ?? order.fulfillmentStage;
                const noteValue =
                  draftNotes[order.merchantOrderId] ?? order.courierNote ?? '';
                const isSaving = savingOrderId === order.merchantOrderId;

                const stUpper = order.paymentStatus.toUpperCase();
                const refundedSoFar = order.refundedAmount ?? 0;
                const remainingRefundable = Math.max(0, order.totalAmount - refundedSoFar);
                const canRefundOrder =
                  order.paymentMethod === 'razorpay' &&
                  Boolean(order.razorpayPaymentId) &&
                  (stUpper === 'PAID' ||
                    stUpper === 'CAPTURED' ||
                    stUpper === 'PARTIALLY_REFUNDED') &&
                  remainingRefundable >= 1;
                const orderRefundKey = `ord:${order.merchantOrderId}`;
                const isRefundFormOpen = refundTargetKey === orderRefundKey;

                return (
                  <div
                    key={order.merchantOrderId}
                    className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#5C141B] tabular-nums">
                          #{order.orderNumber} · {order.merchantOrderId}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-[#2D1610]">
                          {order.customerName} (+91 {order.customerPhone}) ·{' '}
                          {order.shippingCity}, {order.shippingState} {order.shippingPinCode}
                        </p>
                        <p className="mt-1 text-xs text-[#6B4D40]">{order.itemSummary}</p>
                        {order.razorpayPaymentId ? (
                          <p className="mt-1 text-[11px] font-medium text-[#5C141B] tabular-nums">
                            Razorpay Payment: {order.razorpayPaymentId}
                            {order.paymentGatewayMethod ? ` · ${order.paymentGatewayMethod}` : ''}
                            {order.refundStatus
                              ? ` · Refund ${order.refundStatus} (${formatINRPaise(refundedSoFar)})`
                              : ''}
                          </p>
                        ) : null}
                      </div>
                      <div className="text-right">
                        <p className="text-base font-bold text-[#6D1B23] tabular-nums">
                          {formatINR(order.totalAmount)}
                        </p>
                        <p className="text-[11px] font-semibold text-[#6B4D40]">
                          {order.paymentMethod.toUpperCase()} · {order.paymentStatus}
                        </p>
                        {canRefundOrder ? (
                          <button
                            type="button"
                            onClick={() =>
                              isRefundFormOpen
                                ? setRefundTargetKey(null)
                                : openRefundForm(orderRefundKey, remainingRefundable)
                            }
                            className="mt-1.5 inline-flex items-center gap-1 rounded border border-[#6D1B23] px-2.5 py-1 text-[11px] font-semibold text-[#6D1B23] hover:bg-[#6D1B23] hover:text-[#FFF7E8] cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            <span>{isRefundFormOpen ? 'Cancel Refund' : 'Issue Refund'}</span>
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {isRefundFormOpen ? (
                      <div className="mt-3 rounded-lg border border-[#D4A64A] bg-[#FFF7E8] p-3.5">
                        <p className="text-xs font-bold text-[#5C141B]">
                          Authorize Razorpay Refund · Max Refundable{' '}
                          {formatINRPaise(remainingRefundable)}
                        </p>
                        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-12">
                          <input
                            type="number"
                            min={1}
                            max={remainingRefundable}
                            step="0.01"
                            value={refundAmountInput}
                            onChange={(e) => setRefundAmountInput(e.target.value)}
                            placeholder="Amount (INR)"
                            className="h-9 rounded border border-[#C9AD82] bg-white px-2.5 text-xs tabular-nums sm:col-span-3"
                          />
                          <input
                            type="text"
                            maxLength={200}
                            value={refundReasonInput}
                            onChange={(e) => setRefundReasonInput(e.target.value)}
                            placeholder="Reason for refund (optional)"
                            className="h-9 rounded border border-[#C9AD82] bg-white px-2.5 text-xs sm:col-span-6"
                          />
                          <button
                            type="button"
                            disabled={isRefunding}
                            onClick={() =>
                              void handleIssueRefund({
                                merchantOrderId: order.merchantOrderId,
                                razorpayPaymentId: order.razorpayPaymentId,
                                maxRefundableInr: remainingRefundable,
                              })
                            }
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded bg-[#6D1B23] px-3 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] disabled:opacity-60 cursor-pointer sm:col-span-3"
                          >
                            {isRefunding ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>Confirm Refund</span>
                          </button>
                        </div>
                      </div>
                    ) : null}

                    <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-[#DFC9A6] pt-3 sm:grid-cols-12 sm:items-center">
                      <div className="sm:col-span-4">
                        <label
                          htmlFor={`stage-${order.merchantOrderId}`}
                          className="sr-only"
                        >
                          Fulfillment stage for {order.orderNumber}
                        </label>
                        <select
                          id={`stage-${order.merchantOrderId}`}
                          value={selectedStage}
                          onChange={(e) =>
                            setDraftStages((prev) => ({
                              ...prev,
                              [order.merchantOrderId]: e.target.value as FulfillmentStage,
                            }))
                          }
                          className="h-9 w-full rounded-md border border-[#C9AD82] bg-white px-2.5 text-xs font-medium text-[#2D1610]"
                        >
                          {STAGE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-5">
                        <label
                          htmlFor={`note-${order.merchantOrderId}`}
                          className="sr-only"
                        >
                          Courier tracking note for {order.orderNumber}
                        </label>
                        <input
                          id={`note-${order.merchantOrderId}`}
                          type="text"
                          maxLength={300}
                          value={noteValue}
                          onChange={(e) =>
                            setDraftNotes((prev) => ({
                              ...prev,
                              [order.merchantOrderId]: e.target.value,
                            }))
                          }
                          placeholder="Courier AWB or dispatch update..."
                          className="h-9 w-full rounded-md border border-[#C9AD82] bg-white px-3 text-xs text-[#2D1610]"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void handleSaveOrder(order)}
                          className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-[#6D1B23] px-3 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] disabled:opacity-60 cursor-pointer"
                        >
                          {isSaving ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>Update Status</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : activeTab === 'transactions' ? (
          <div className="mt-5 space-y-3">
            {transactionsLoading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-[#6B4D40]">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Verifying admin session &amp; loading Razorpay ledger...</span>
              </div>
            ) : transactionsError ? (
              <div className="rounded-xl border border-[#6D1B23]/35 bg-[#FDECEB] p-5 text-xs font-medium text-[#6D1B23]">
                {transactionsError}
              </div>
            ) : transactions.length === 0 ? (
              <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-6 text-center text-sm text-[#6B4D40]">
                No server-side Razorpay transactions recorded yet.
              </div>
            ) : (
              transactions.map((tx) => {
                const remainingRefundable = Math.max(0, tx.amountInr - tx.refundedInr);
                const canRefundTx =
                  tx.captured &&
                  Boolean(tx.razorpayPaymentId) &&
                  remainingRefundable >= 1 &&
                  tx.status !== 'refunded';
                const txRefundKey = `tx:${tx.id}`;
                const isRefundFormOpen = refundTargetKey === txRefundKey;

                return (
                  <div
                    key={tx.id}
                    className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#5C141B] tabular-nums">
                          {tx.razorpayPaymentId || tx.razorpayOrderId}
                          {tx.orderNumber ? ` · #${tx.orderNumber}` : ''}
                        </p>
                        <p className="mt-0.5 text-xs text-[#6B4D40] tabular-nums">
                          Merchant: {tx.merchantOrderId} · RZP Order: {tx.razorpayOrderId}
                        </p>
                        <p className="mt-1 text-xs font-medium text-[#2D1610]">
                          {tx.methodDetail || tx.method || 'Razorpay'}
                          {tx.customerName ? ` · ${tx.customerName}` : ''}
                          {tx.customerEmail ? ` (${tx.customerEmail})` : ''}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold uppercase tracking-wide">
                          <span
                            className={`rounded px-2 py-0.5 ${
                              tx.signatureVerified
                                ? 'bg-[#E5F2E6] text-[#1E5E2A]'
                                : 'bg-[#F5DEAF] text-[#6D1B23]'
                            }`}
                          >
                            {tx.signatureVerified ? 'Signature Verified' : 'Unverified'}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 ${
                              tx.captured
                                ? 'bg-[#E5F2E6] text-[#1E5E2A]'
                                : 'bg-[#F5DEAF] text-[#6D1B23]'
                            }`}
                          >
                            {tx.captured ? 'Captured' : tx.status}
                          </span>
                          <span className="rounded bg-[#F3E2C3] px-2 py-0.5 text-[#5C141B]">
                            {tx.environment === 'live' ? 'Live' : 'Test Mode'}
                          </span>
                          {tx.refundId ? (
                            <span className="rounded bg-[#FDECEB] px-2 py-0.5 text-[#6D1B23]">
                              Refund {tx.refundStatus ?? 'processed'}:{' '}
                              {formatINRPaise(tx.refundedInr)} ({tx.refundId})
                            </span>
                          ) : null}
                        </div>
                        {tx.errorDescription ? (
                          <p className="mt-1.5 text-xs text-[#6D1B23]">
                            {tx.errorCode ? `[${tx.errorCode}] ` : ''}
                            {tx.errorDescription}
                          </p>
                        ) : null}
                      </div>

                      <div className="text-right">
                        <p className="text-base font-bold text-[#6D1B23] tabular-nums">
                          {formatINRPaise(tx.amountInr)}
                        </p>
                        <p className="text-[11px] text-[#6B4D40] tabular-nums">
                          {new Date(tx.updatedAt).toLocaleString('en-IN')}
                        </p>
                        {canRefundTx ? (
                          <button
                            type="button"
                            onClick={() =>
                              isRefundFormOpen
                                ? setRefundTargetKey(null)
                                : openRefundForm(txRefundKey, remainingRefundable)
                            }
                            className="mt-2 inline-flex items-center gap-1 rounded border border-[#6D1B23] px-2.5 py-1 text-[11px] font-semibold text-[#6D1B23] hover:bg-[#6D1B23] hover:text-[#FFF7E8] cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            <span>{isRefundFormOpen ? 'Cancel Refund' : 'Refund Payment'}</span>
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {isRefundFormOpen ? (
                      <div className="mt-3 rounded-lg border border-[#D4A64A] bg-[#FFF7E8] p-3.5">
                        <p className="text-xs font-bold text-[#5C141B]">
                          Authorize Razorpay Refund · Max Refundable{' '}
                          {formatINRPaise(remainingRefundable)}
                        </p>
                        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-12">
                          <input
                            type="number"
                            min={1}
                            max={remainingRefundable}
                            step="0.01"
                            value={refundAmountInput}
                            onChange={(e) => setRefundAmountInput(e.target.value)}
                            placeholder="Amount (INR)"
                            className="h-9 rounded border border-[#C9AD82] bg-white px-2.5 text-xs tabular-nums sm:col-span-3"
                          />
                          <input
                            type="text"
                            maxLength={200}
                            value={refundReasonInput}
                            onChange={(e) => setRefundReasonInput(e.target.value)}
                            placeholder="Reason for refund (optional)"
                            className="h-9 rounded border border-[#C9AD82] bg-white px-2.5 text-xs sm:col-span-6"
                          />
                          <button
                            type="button"
                            disabled={isRefunding}
                            onClick={() =>
                              void handleIssueRefund({
                                merchantOrderId: tx.merchantOrderId,
                                razorpayPaymentId: tx.razorpayPaymentId,
                                maxRefundableInr: remainingRefundable,
                              })
                            }
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded bg-[#6D1B23] px-3 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] disabled:opacity-60 cursor-pointer sm:col-span-3"
                          >
                            {isRefunding ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>Confirm Refund</span>
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        ) : activeTab === 'shipping' ? (
          <div className="mt-5 space-y-5">
            {/* Shiprocket Auth Status & Demo Mode Safeguard */}
            <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-xl font-bold text-[#5C141B]">
                      Shiprocket Logistics Console
                    </h3>
                    <span className="rounded bg-[#FFF3CD] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#7A4F01]">
                      Demo Mode Active · Zero Wallet Deduction
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#6B4D40]">
                    Connected via server-side API credentials with automatic JWT token refresh.
                    Live pickups, real AWB creation, and wallet deductions remain disabled.
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#2D1610] tabular-nums">
                    <span>
                      Credentials:{' '}
                      <strong>
                        {shippingOverview?.configured ? 'Configured' : 'Missing in Secrets'}
                      </strong>
                    </span>
                    <span>
                      Token:{' '}
                      <strong>
                        {shippingOverview?.tokenCached ? 'Cached & Valid' : 'Awaiting Login'}
                      </strong>
                    </span>
                    {shippingOverview?.tokenExpiresAt ? (
                      <span>
                        Expires:{' '}
                        <strong>
                          {new Date(shippingOverview.tokenExpiresAt).toLocaleDateString('en-IN')}
                        </strong>
                      </span>
                    ) : null}
                    <span>
                      Pickup PIN: <strong>{shippingOverview?.pickupPostcode ?? srPickupPin}</strong>
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={shippingAuthBusy}
                  onClick={() => void handleTestShiprocketAuth()}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-[#6D1B23] px-4 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {shippingAuthBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Test Auth &amp; Refresh Token</span>
                </button>
              </div>

              {shippingAuthResult ? (
                <div
                  role={shippingAuthResult.ok ? 'status' : 'alert'}
                  className={`mt-3 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                    shippingAuthResult.ok
                      ? 'border-[#1E5E2A]/30 bg-[#E5F2E6] text-[#1E5E2A]'
                      : 'border-[#6D1B23]/35 bg-[#FDECEB] text-[#6D1B23]'
                  }`}
                >
                  {shippingAuthResult.message}
                  {shippingAuthResult.tokenExpiresAt
                    ? ` (Expires ${new Date(shippingAuthResult.tokenExpiresAt).toLocaleString('en-IN')})`
                    : ''}
                </div>
              ) : shippingOverview?.lastAuthError ? (
                <div
                  role="alert"
                  className="mt-3 rounded-lg border border-[#6D1B23]/35 bg-[#FDECEB] px-3.5 py-2 text-xs text-[#6D1B23]"
                >
                  Last Auth Error: {shippingOverview.lastAuthError}
                </div>
              ) : null}
            </div>

            {/* Live Serviceability & Courier Rate Matrix */}
            <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4 sm:p-5">
              <h4 className="text-sm font-bold text-[#5C141B]">
                Live Courier Serviceability &amp; Rate Calculator
              </h4>
              <form
                onSubmit={handleAdminServiceabilityCheck}
                className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-12"
              >
                <div className="sm:col-span-3">
                  <label
                    htmlFor="admin-sr-pickup"
                    className="block text-[11px] font-semibold text-[#6B4D40]"
                  >
                    Pickup PIN
                  </label>
                  <input
                    id="admin-sr-pickup"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={srPickupPin}
                    onChange={(e) => setSrPickupPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="mt-1 h-9 w-full rounded border border-[#C9AD82] bg-white px-2.5 text-xs tabular-nums"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label
                    htmlFor="admin-sr-delivery"
                    className="block text-[11px] font-semibold text-[#6B4D40]"
                  >
                    Delivery PIN
                  </label>
                  <input
                    id="admin-sr-delivery"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={srDeliveryPin}
                    onChange={(e) => setSrDeliveryPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="110001"
                    className="mt-1 h-9 w-full rounded border border-[#C9AD82] bg-white px-2.5 text-xs tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="admin-sr-weight"
                    className="block text-[11px] font-semibold text-[#6B4D40]"
                  >
                    Weight (kg)
                  </label>
                  <input
                    id="admin-sr-weight"
                    type="number"
                    min="0.1"
                    max="50"
                    step="0.1"
                    value={srWeight}
                    onChange={(e) => setSrWeight(e.target.value)}
                    className="mt-1 h-9 w-full rounded border border-[#C9AD82] bg-white px-2.5 text-xs tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="admin-sr-mode"
                    className="block text-[11px] font-semibold text-[#6B4D40]"
                  >
                    Mode
                  </label>
                  <select
                    id="admin-sr-mode"
                    value={srMode}
                    onChange={(e) =>
                      setSrMode(e.target.value as 'both' | 'prepaid' | 'cod')
                    }
                    className="mt-1 h-9 w-full rounded border border-[#C9AD82] bg-white px-2 text-xs"
                  >
                    <option value="both">Prepaid + COD</option>
                    <option value="prepaid">Prepaid Only</option>
                    <option value="cod">COD Only</option>
                  </select>
                </div>
                <div className="flex items-end sm:col-span-2">
                  <button
                    type="submit"
                    disabled={srCheckLoading}
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded bg-[#6D1B23] px-3 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    {srCheckLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Check Rates</span>
                  </button>
                </div>
              </form>

              {srCheckError ? (
                <p
                  role="alert"
                  className="mt-3 rounded-lg border border-[#6D1B23]/35 bg-[#FDECEB] px-3 py-2 text-xs text-[#6D1B23]"
                >
                  {srCheckError}
                </p>
              ) : null}

              {srCheckResult ? (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#2D1610]">
                    <span>
                      Serviceable:{' '}
                      <strong className={srCheckResult.serviceable ? 'text-[#1E5E2A]' : 'text-[#6D1B23]'}>
                        {srCheckResult.serviceable ? 'Yes' : 'No'}
                      </strong>
                    </span>
                    <span>
                      Prepaid:{' '}
                      <strong>{srCheckResult.prepaidAvailable ? 'Available' : 'No'}</strong>
                    </span>
                    <span>
                      COD: <strong>{srCheckResult.codAvailable ? 'Available' : 'No'}</strong>
                    </span>
                    <span>
                      Partners Found: <strong>{srCheckResult.couriers.length}</strong>
                    </span>
                  </div>

                  {srCheckResult.couriers.length > 0 ? (
                    <div className="overflow-x-auto rounded-lg border border-[#DFC9A6] bg-white">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#DFC9A6] bg-[#F3E2C3]/60 text-[11px] font-semibold uppercase text-[#5C141B]">
                          <tr>
                            <th className="px-3 py-2">Courier Partner</th>
                            <th className="px-3 py-2">Type</th>
                            <th className="px-3 py-2">Est. Delivery</th>
                            <th className="px-3 py-2 text-right">Freight</th>
                            <th className="px-3 py-2 text-right">COD Fee</th>
                            <th className="px-3 py-2 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#DFC9A6]">
                          {srCheckResult.couriers.slice(0, 12).map((c) => (
                            <tr
                              key={`${c.courierCompanyId}-${c.courierName}`}
                              className="hover:bg-[#FCF8F0]"
                            >
                              <td className="px-3 py-2 font-semibold text-[#2D1610]">
                                {c.courierName}
                                {c.recommended ? ' · Recommended' : ''}
                              </td>
                              <td className="px-3 py-2 text-[#6B4D40]">
                                {c.isSurface ? 'Surface' : 'Air'} · {c.rating}★
                              </td>
                              <td className="px-3 py-2 text-[#2D1610] tabular-nums">
                                {c.etd} ({c.estimatedDeliveryDays}d)
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums">
                                {formatINRPaise(c.freightCharge)}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums">
                                {formatINRPaise(c.codCharges)}
                              </td>
                              <td className="px-3 py-2 text-right font-bold text-[#6D1B23] tabular-nums">
                                {formatINRPaise(c.rate)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Demo Shipment Tracking Simulator */}
            <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-[#5C141B]">
                    Demo Shipment Simulator (Simulated Tracking Only)
                  </h4>
                  <p className="text-[11px] text-[#6B4D40]">
                    Assign demo AWB numbers and advance tracking milestones locally without calling
                    live Shiprocket order/pickup APIs.
                  </p>
                </div>
                <span className="rounded bg-[#FFF3CD] px-2 py-0.5 text-[10px] font-bold uppercase text-[#7A4F01]">
                  Demo Data
                </span>
              </div>

              {(() => {
                const combinedRows =
                  shippingOverview && shippingOverview.orders.length > 0
                    ? shippingOverview.orders
                    : orders.map((o) => ({
                        merchantOrderId: o.merchantOrderId,
                        orderNumber: o.orderNumber,
                        customerName: o.customerName,
                        destinationCity: o.shippingCity,
                        destinationPostcode: o.shippingPinCode,
                        paymentMethod: o.paymentMethod,
                        paymentStatus: o.paymentStatus,
                        amountInr: o.totalAmount,
                        createdAt: o.createdAtIso,
                        demoShipment: null as DemoShipmentTracking | null,
                      }));

                if (combinedRows.length === 0) {
                  return (
                    <p className="mt-3 text-xs text-[#6B4D40]">
                      Place a test order first to simulate demo Shiprocket shipment tracking.
                    </p>
                  );
                }

                return (
                  <div className="mt-3 space-y-3">
                    {combinedRows.slice(0, 15).map((ord) => {
                      const currentStage =
                        demoStageDrafts[ord.merchantOrderId] ??
                        ord.demoShipment?.stage ??
                        'MANIFESTED';
                      const currentCourier =
                        demoCourierDrafts[ord.merchantOrderId] ??
                        ord.demoShipment?.courierName ??
                        srCheckResult?.fastestCourier?.courierName ??
                        'Delhivery Surface (Demo Preview)';
                      const busy = demoBusyOrderId === ord.merchantOrderId;

                      return (
                        <div
                          key={ord.merchantOrderId}
                          className="rounded-lg border border-[#DFC9A6] bg-white p-3.5 text-xs"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="font-bold text-[#5C141B] tabular-nums">
                                #{ord.orderNumber ?? ord.merchantOrderId} · {ord.customerName}
                              </p>
                              <p className="text-[11px] text-[#6B4D40] tabular-nums">
                                {ord.destinationCity} ({ord.destinationPostcode}) ·{' '}
                                {ord.paymentMethod.toUpperCase()} ({ord.paymentStatus}) ·{' '}
                                {formatINR(ord.amountInr)}
                              </p>
                              {ord.demoShipment ? (
                                <p className="mt-1 font-medium text-[#2D1610] tabular-nums">
                                  Demo AWB: <strong>{ord.demoShipment.awbCode}</strong> ·{' '}
                                  {ord.demoShipment.currentStatus}
                                </p>
                              ) : null}
                            </div>
                          </div>

                          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-12">
                            <input
                              type="text"
                              value={currentCourier}
                              onChange={(e) =>
                                setDemoCourierDrafts((prev) => ({
                                  ...prev,
                                  [ord.merchantOrderId]: e.target.value,
                                }))
                              }
                              placeholder="Courier Partner (Demo)"
                              className="h-8 rounded border border-[#C9AD82] bg-[#FCF8F0] px-2.5 text-xs sm:col-span-5"
                            />
                            <select
                              value={currentStage}
                              onChange={(e) =>
                                setDemoStageDrafts((prev) => ({
                                  ...prev,
                                  [ord.merchantOrderId]: e.target.value as DemoShipmentStage,
                                }))
                              }
                              className="h-8 rounded border border-[#C9AD82] bg-[#FCF8F0] px-2 text-xs sm:col-span-4"
                            >
                              {DEMO_STAGE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleUpdateDemoShipment({
                                  merchantOrderId: ord.merchantOrderId,
                                  orderNumber: ord.orderNumber,
                                  destinationCity: ord.destinationCity,
                                  destinationPostcode: ord.destinationPostcode,
                                })
                              }
                              className="inline-flex h-8 items-center justify-center gap-1 rounded bg-[#6D1B23] px-3 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] disabled:opacity-60 cursor-pointer sm:col-span-3"
                            >
                              {busy ? (
                                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                              ) : (
                                <Truck className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span>Simulate Tracking</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        ) : activeTab === 'newsletter' ? (
          <div className="mt-5">
            {subscribers.length === 0 ? (
              <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-6 text-center text-sm text-[#6B4D40]">
                No signed-in Heritage Newsletter subscribers recorded in cloud yet.
              </div>
            ) : (
              <ul className="divide-y divide-[#DFC9A6] rounded-xl border border-[#DFC9A6] bg-[#FCF8F0]">
                {subscribers.map((sub) => (
                  <li
                    key={sub.userId}
                    className="flex flex-wrap items-center justify-between gap-2 p-3.5 text-sm"
                  >
                    <span className="font-semibold text-[#2D1610]">{sub.email}</span>
                    <span className="rounded bg-[#F5DEAF] px-2 py-0.5 text-xs font-semibold text-[#5C141B]">
                      {sub.interest}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#5C141B]">
                    Google Search Console &amp; Technical SEO Readiness
                  </h3>
                  <p className="mt-0.5 text-xs text-[#6B4D40]">
                    Canonical indexing signals, sitemap discovery, structured Schema.org markup,
                    and site ownership tag status.
                  </p>
                </div>
                <span
                  className={`rounded px-2.5 py-1 text-[11px] font-bold uppercase ${
                    seoStatus?.googleSiteVerificationConfigured
                      ? 'bg-[#E5F2E6] text-[#1E5E2A]'
                      : 'bg-[#FFF3CD] text-[#7A4F01]'
                  }`}
                >
                  {seoStatus?.googleSiteVerificationConfigured
                    ? 'HTML Verification Active'
                    : 'Awaiting GSC Verification Token'}
                </span>
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div className="rounded-lg border border-[#DFC9A6] bg-white p-3.5">
                  <dt className="text-[10px] font-bold uppercase text-[#A67926]">
                    Google Site Verification Tag
                  </dt>
                  <dd className="mt-1 font-mono font-semibold text-[#2D1610]">
                    {seoStatus?.googleSiteVerificationConfigured
                      ? `Active (${seoStatus.googleSiteVerificationPreview})`
                      : 'Not configured yet (set VITE_GOOGLE_SITE_VERIFICATION)'}
                  </dd>
                </div>
                <div className="rounded-lg border border-[#DFC9A6] bg-white p-3.5">
                  <dt className="text-[10px] font-bold uppercase text-[#A67926]">
                    Canonical Origin
                  </dt>
                  <dd className="mt-1 font-mono font-semibold text-[#2D1610] break-all">
                    {seoStatus?.canonicalUrl ?? window.location.origin + '/'}
                  </dd>
                </div>
                <div className="rounded-lg border border-[#DFC9A6] bg-white p-3.5">
                  <dt className="text-[10px] font-bold uppercase text-[#A67926]">
                    robots.txt &amp; sitemap.xml
                  </dt>
                  <dd className="mt-1 flex flex-wrap items-center gap-3 font-semibold text-[#1E5E2A]">
                    <span>
                      {seoStatus?.robotsTxtPresent ? 'robots.txt Active' : 'robots.txt Missing'}
                    </span>
                    <span>
                      {seoStatus?.sitemapXmlPresent
                        ? `sitemap.xml Active (${seoStatus.sitemapUrlCount} URLs)`
                        : 'sitemap.xml Missing'}
                    </span>
                  </dd>
                </div>
                <div className="rounded-lg border border-[#DFC9A6] bg-white p-3.5">
                  <dt className="text-[10px] font-bold uppercase text-[#A67926]">
                    Rich Results Markup
                  </dt>
                  <dd className="mt-1 font-semibold text-[#2D1610]">
                    Schema.org JSON-LD ({seoStatus?.jsonLdPresent ? 'Store + FAQPage Active' : 'Missing'}) · OpenGraph ({seoStatus?.openGraphPresent ? 'Active' : 'Missing'})
                  </dd>
                </div>
              </dl>

              <div className="mt-4 rounded-lg border border-[#D4A64A]/65 bg-[#FFF7E8] p-4 text-xs leading-relaxed text-[#5A3D31]">
                <p className="font-bold text-[#5C141B]">
                  How to Verify This Store in Google Search Console:
                </p>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                  <li>
                    Open Google Search Console and add your live URL prefix property, then select{' '}
                    <strong>HTML tag</strong> verification and copy the{' '}
                    <code className="font-mono">content="..."</code> token.
                  </li>
                  <li>
                    Add <code className="font-mono">VITE_GOOGLE_SITE_VERIFICATION</code> in AI
                    Studio Secrets with that token and restart the server—the{' '}
                    <code className="font-mono">&lt;meta name="google-site-verification"&gt;</code>{' '}
                    tag injects automatically into <code className="font-mono">index.html</code>.
                  </li>
                  <li>
                    Click Verify in Search Console and submit{' '}
                    <code className="font-mono">/sitemap.xml</code> under Sitemaps.
                  </li>
                </ol>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

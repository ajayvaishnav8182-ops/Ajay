import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  MapPin,
  Truck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { fetchApiJson } from '../lib/api';
import type {
  PaymentMethod,
  ShiprocketCourierOption,
  ShiprocketServiceabilityResponse,
} from '../types/store';
import { formatINRPaise } from '../utils/commerce';

interface PincodeServiceabilityWidgetProps {
  pinCode?: string;
  weightKg?: number;
  paymentMethod?: PaymentMethod;
  compact?: boolean;
  hideInput?: boolean;
  onPinCodeChange?: (pin: string) => void;
  onSelectCourierEstimate?: (courier: ShiprocketCourierOption) => void;
}

export function PincodeServiceabilityWidget({
  pinCode,
  weightKg = 0.5,
  paymentMethod,
  compact = false,
  hideInput = false,
  onPinCodeChange,
  onSelectCourierEstimate,
}: PincodeServiceabilityWidgetProps) {
  const [localPin, setLocalPin] = useState(pinCode ?? '');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ShiprocketServiceabilityResponse | null>(null);
  const [showAllCouriers, setShowAllCouriers] = useState(false);

  const activePin = pinCode !== undefined ? pinCode : localPin;

  const checkServiceability = useCallback(
    async (targetPinRaw: string) => {
      const cleaned = targetPinRaw.replace(/\D/g, '').slice(0, 6);
      if (!/^[1-9]\d{5}$/.test(cleaned)) {
        setError('Enter a valid 6-digit Indian PIN code (e.g. 302003 or 110001).');
        setResult(null);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const qs = new URLSearchParams({
          deliveryPostcode: cleaned,
          weightKg: String(Math.max(0.1, weightKg)),
          paymentMode: 'both',
        });
        const res = await fetchApiJson<
          Partial<ShiprocketServiceabilityResponse> & { error?: string }
        >(`/api/shipping/shiprocket/serviceability?${qs.toString()}`);
        const payload = res.data ?? {};

        if (!res.ok || payload.ok === false) {
          setResult(null);
          setError(
            res.error ??
              payload.error ??
              `Shiprocket serviceability check failed (HTTP ${res.status}).`
          );
          return;
        }

        const typed = payload as ShiprocketServiceabilityResponse;
        setResult(typed);
        if (typed.error && !typed.serviceable) {
          setError(typed.error);
        }
      } catch {
        setResult(null);
        setError('Network error while checking Shiprocket courier availability.');
      } finally {
        setIsLoading(false);
      }
    },
    [weightKg]
  );

  // Auto-check when parent passes a valid 6-digit PIN code (e.g. in CheckoutModal)
  useEffect(() => {
    if (pinCode === undefined) return;
    const cleaned = pinCode.replace(/\D/g, '');
    if (/^[1-9]\d{5}$/.test(cleaned)) {
      const timer = setTimeout(() => {
        void checkServiceability(cleaned);
      }, 350);
      return () => clearTimeout(timer);
    }
    setResult(null);
    setError(null);
    return undefined;
  }, [pinCode, checkServiceability]);

  const handlePinInput = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 6);
    if (onPinCodeChange) {
      onPinCodeChange(digits);
    } else {
      setLocalPin(digits);
    }
    if (error) setError(null);
  };

  const couriersToShow =
    paymentMethod === 'cod' && result?.codCouriers && result.codCouriers.length > 0
      ? result.codCouriers
      : result?.couriers ?? [];

  const visibleCouriers = showAllCouriers ? couriersToShow : couriersToShow.slice(0, 3);
  const topFastest = result?.fastestCourier;
  const topCheapest = result?.cheapestCourier;

  return (
    <div
      className={`rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] ${
        compact ? 'p-3.5' : 'p-4'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5C141B]">
          <MapPin className="h-3.5 w-3.5 text-[#A67926]" aria-hidden="true" />
          <span>Shiprocket Delivery &amp; Courier Estimate</span>
        </div>
        <span className="text-[11px] text-[#6B4D40]">
          Dispatch from Jaipur ({result?.pickupPostcode ?? '302003'}) · Demo Rate Check
        </span>
      </div>

      {!hideInput ? (
        <div className="mt-2.5 flex gap-2">
          <label htmlFor={`sr-pin-${compact ? 'pdp' : 'chk'}`} className="sr-only">
            Delivery PIN Code
          </label>
          <input
            id={`sr-pin-${compact ? 'pdp' : 'chk'}`}
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={activePin}
            onChange={(e) => handlePinInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void checkServiceability(activePin);
              }
            }}
            placeholder="Enter 6-digit PIN (e.g. 110001)"
            className="h-9 flex-1 rounded-md border border-[#C9AD82] bg-white px-3 text-xs text-[#2D1610] tabular-nums focus:border-[#6D1B23] focus:outline-none"
          />
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void checkServiceability(activePin)}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md bg-[#6D1B23] px-4 text-xs font-semibold text-[#FFF7E8] hover:bg-[#541218] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {isLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Truck className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Check</span>
          </button>
        </div>
      ) : isLoading ? (
        <div className="mt-2.5 flex items-center gap-2 text-xs text-[#6B4D40]">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6D1B23]" aria-hidden="true" />
          <span>Checking Shiprocket courier availability for {activePin}...</span>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#6D1B23]/30 bg-[#FDECEB] px-3 py-2 text-xs text-[#6D1B23]"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {result && !error ? (
        <div className="mt-3 space-y-2.5">
          {result.serviceable ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFC9A6] pb-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E5E2A]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Deliverable to {result.deliveryPostcode}
                    {topFastest ? ` · Est. ${topFastest.etd}` : ''}
                  </span>
                </span>
                {topCheapest ? (
                  <span className="font-semibold text-[#6D1B23] tabular-nums">
                    Courier from {formatINRPaise(topCheapest.rate)}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#2D1610]">
                <span className="inline-flex items-center gap-1">
                  <CalendarClock className="h-3.5 w-3.5 text-[#A67926]" aria-hidden="true" />
                  <span>
                    Delivery window:{' '}
                    <strong>{topFastest?.estimatedDeliveryDays ?? '3–5'} days</strong>
                  </span>
                </span>
                <span aria-hidden="true" className="text-[#C9AD82]">
                  ·
                </span>
                <span className={result.prepaidAvailable ? 'text-[#1E5E2A] font-medium' : 'text-[#6D1B23]'}>
                  Prepaid: {result.prepaidAvailable ? 'Available' : 'Unavailable'}
                </span>
                <span aria-hidden="true" className="text-[#C9AD82]">
                  ·
                </span>
                <span className={result.codAvailable ? 'text-[#1E5E2A] font-medium' : 'text-[#6D1B23]'}>
                  COD: {result.codAvailable ? 'Available' : 'Unavailable'}
                </span>
              </div>

              {paymentMethod === 'cod' && !result.codAvailable ? (
                <p className="rounded-md border border-[#D4A64A] bg-[#FFF7E8] px-2.5 py-1.5 text-[11px] font-medium text-[#6D1B23]">
                  Cash on Delivery is unavailable on this PIN via Shiprocket couriers. Please
                  select Razorpay Prepaid for dispatch.
                </p>
              ) : null}

              {visibleCouriers.length > 0 ? (
                <div className="divide-y divide-[#DFC9A6] rounded-lg border border-[#DFC9A6] bg-white">
                  {visibleCouriers.map((courier) => (
                    <div
                      key={`${courier.courierCompanyId}-${courier.courierName}`}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#2D1610] truncate">
                          {courier.courierName}
                          {courier.recommended ? (
                            <span className="ml-1.5 text-[10px] font-semibold text-[#A67926]">
                              · Recommended
                            </span>
                          ) : null}
                        </p>
                        <p className="text-[11px] text-[#6B4D40]">
                          {courier.isSurface ? 'Surface' : 'Air Express'} · ETD {courier.etd} (
                          {courier.estimatedDeliveryDays} days) · Rating {courier.rating}★
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right tabular-nums">
                          <p className="font-bold text-[#6D1B23]">
                            {formatINRPaise(courier.rate)}
                          </p>
                          {courier.codCharges > 0 ? (
                            <p className="text-[10px] text-[#6B4D40]">
                              incl. COD {formatINRPaise(courier.codCharges)}
                            </p>
                          ) : null}
                        </div>
                        {onSelectCourierEstimate ? (
                          <button
                            type="button"
                            onClick={() => onSelectCourierEstimate(courier)}
                            className="rounded border border-[#C9AD82] bg-[#FCF8F0] px-2 py-1 text-[11px] font-semibold text-[#5C141B] hover:border-[#6D1B23] cursor-pointer whitespace-nowrap"
                          >
                            Select
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {couriersToShow.length > 3 ? (
                <button
                  type="button"
                  onClick={() => setShowAllCouriers((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D1B23] hover:underline cursor-pointer"
                >
                  {showAllCouriers ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Show fewer couriers</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>View all {couriersToShow.length} courier partners</span>
                    </>
                  )}
                </button>
              ) : null}
            </>
          ) : (
            <p className="text-xs font-medium text-[#6D1B23]">
              No Shiprocket courier partners currently cover PIN {result.deliveryPostcode}.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

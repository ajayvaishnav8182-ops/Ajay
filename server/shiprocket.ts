import type {
  DemoShipmentStage,
  DemoShipmentTracking,
  DemoTrackingActivity,
  ShiprocketCourierOption,
  ShiprocketServiceabilityResponse,
} from '../src/types/store.ts';
import type { DbDemoShipmentRow, DbOrderRow } from './db.ts';

const SHIPROCKET_BASE_URL = 'https://apiv2.shiprocket.in/v1/external';
const TOKEN_SAFETY_BUFFER_MS = 60 * 60 * 1000; // Refresh 1 hour prior to expiry
const DEFAULT_TOKEN_TTL_MS = 9 * 24 * 60 * 60 * 1000; // 9 days (< 240h Shiprocket expiry)
const REQUEST_TIMEOUT_MS = 12000;

function readEnvVar(candidates: string[]): string {
  for (const name of candidates) {
    const raw = process.env[name];
    if (typeof raw === 'string' && raw.trim().length > 0) {
      return raw.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
    }
  }
  const lowerCandidates = new Set(candidates.map((c) => c.toLowerCase()));
  for (const key of Object.keys(process.env)) {
    if (lowerCandidates.has(key.toLowerCase())) {
      const raw = process.env[key];
      if (typeof raw === 'string' && raw.trim().length > 0) {
        return raw.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
      }
    }
  }
  return '';
}

export function getShiprocketConfig() {
  const email = readEnvVar(['SHIPROCKET_EMAIL', 'SHIPROCKET_API_EMAIL', 'SR_EMAIL']);
  const password = readEnvVar([
    'SHIPROCKET_PASSWORD',
    'SHIPROCKET_API_PASSWORD',
    'SR_PASSWORD',
  ]);
  const rawPickup = readEnvVar(['SHIPROCKET_PICKUP_PINCODE', 'SHIPROCKET_PICKUP_POSTCODE']);
  const pickupPostcode = /^\d{6}$/.test(rawPickup) ? rawPickup : '302003';

  return {
    configured: email.length > 0 && password.length > 0,
    hasEmail: email.length > 0,
    hasPassword: password.length > 0,
    email,
    password,
    pickupPostcode,
    demoMode: true as const,
  };
}

function parseJwtExpiryMs(token: string): number {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return Date.now() + DEFAULT_TOKEN_TTL_MS;
    const payloadJson = Buffer.from(parts[1], 'base64url').toString('utf8');
    const payload = JSON.parse(payloadJson) as { exp?: number };
    if (typeof payload.exp === 'number' && Number.isFinite(payload.exp)) {
      return payload.exp * 1000;
    }
  } catch {
    // Fallback to standard 9-day buffer if JWT payload cannot be decoded
  }
  return Date.now() + DEFAULT_TOKEN_TTL_MS;
}

function extractShiprocketErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') return fallback;
  const obj = payload as {
    message?: unknown;
    error?: unknown;
    errors?: unknown;
  };

  if (typeof obj.message === 'string' && obj.message.trim().length > 0) {
    return obj.message.trim();
  }
  if (typeof obj.error === 'string' && obj.error.trim().length > 0) {
    return obj.error.trim();
  }
  if (obj.errors && typeof obj.errors === 'object') {
    const firstVal = Object.values(obj.errors as Record<string, unknown>)[0];
    if (Array.isArray(firstVal) && typeof firstVal[0] === 'string') {
      return firstVal[0];
    }
    if (typeof firstVal === 'string') {
      return firstVal;
    }
  }
  return fallback;
}

interface RawShiprocketCourier {
  courier_company_id?: number | string;
  courier_name?: string;
  rate?: number | string;
  freight_charge?: number | string;
  cod_charges?: number | string;
  estimated_delivery_days?: number | string;
  etd?: string;
  etd_hours?: number | string;
  is_surface?: boolean | number;
  rating?: number | string;
  cod?: number | boolean;
}

function normalizeCouriers(
  rawList: RawShiprocketCourier[],
  recommendedId: number | null,
  isCodRequest: boolean
): ShiprocketCourierOption[] {
  const mapped: ShiprocketCourierOption[] = [];
  for (const item of rawList) {
    const id = Number(item.courier_company_id ?? 0);
    const name = String(item.courier_name ?? '').trim();
    if (!id || !name) continue;

    const rate = Number(item.rate ?? item.freight_charge ?? 0);
    const freightCharge = Number(item.freight_charge ?? rate);
    const codCharges = Number(item.cod_charges ?? 0);
    const etd = String(item.etd ?? '').trim() || 'Within 3–5 business days';
    const estimatedDeliveryDays =
      String(item.estimated_delivery_days ?? '').trim() || '3 - 5';
    const etdHours = Number(item.etd_hours ?? 0) || undefined;
    const isSurface =
      typeof item.is_surface === 'boolean'
        ? item.is_surface
        : Number(item.is_surface ?? 1) === 1;
    const rating = Math.round((Number(item.rating ?? 4.2) || 4.2) * 10) / 10;
    const codFlag =
      typeof item.cod === 'boolean'
        ? item.cod
        : item.cod !== undefined
          ? Number(item.cod) === 1
          : isCodRequest;

    mapped.push({
      courierCompanyId: id,
      courierName: name,
      rate: Math.round(rate * 100) / 100,
      freightCharge: Math.round(freightCharge * 100) / 100,
      codCharges: Math.round(codCharges * 100) / 100,
      totalCharge: Math.round(rate * 100) / 100,
      estimatedDeliveryDays,
      etd,
      etdHours,
      isSurface,
      rating,
      codAvailable: codFlag || isCodRequest,
      prepaidAvailable: !isCodRequest,
      recommended: recommendedId !== null && id === recommendedId,
    });
  }

  return mapped.sort((a, b) => {
    if (a.recommended !== b.recommended) return a.recommended ? -1 : 1;
    return a.rate - b.rate;
  });
}

export class ShiprocketApiError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = 'ShiprocketApiError';
    this.statusCode = statusCode;
  }
}

export type FetchLike = typeof fetch;

export function createShiprocketClient(fetchImpl: FetchLike = fetch) {
  let cachedToken: string | null = null;
  let tokenExpiresAtMs = 0;
  let lastRefreshedAtIso: string | null = null;
  let lastAuthError: string | null = null;
  let refreshPromise: Promise<string> | null = null;

  function isTokenFresh(): boolean {
    return (
      Boolean(cachedToken) &&
      Date.now() + TOKEN_SAFETY_BUFFER_MS < tokenExpiresAtMs
    );
  }

  async function authenticate(forceRefresh = false): Promise<{
    token: string;
    refreshed: boolean;
    expiresAt: string;
    refreshedAt: string;
  }> {
    const cfg = getShiprocketConfig();
    if (!cfg.configured) {
      const missing: string[] = [];
      if (!cfg.hasEmail) missing.push('SHIPROCKET_EMAIL');
      if (!cfg.hasPassword) missing.push('SHIPROCKET_PASSWORD');
      const msg = `Server environment is missing ${missing.join(' and ')} for Shiprocket API authentication.`;
      lastAuthError = msg;
      throw new ShiprocketApiError(msg, 503);
    }

    if (!forceRefresh && isTokenFresh() && cachedToken) {
      return {
        token: cachedToken,
        refreshed: false,
        expiresAt: new Date(tokenExpiresAtMs).toISOString(),
        refreshedAt: lastRefreshedAtIso ?? new Date().toISOString(),
      };
    }

    if (!refreshPromise) {
      refreshPromise = (async () => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
        try {
          const response = await fetchImpl(`${SHIPROCKET_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              email: cfg.email,
              password: cfg.password,
            }),
            signal: controller.signal,
          });

          const payload = (await response.json().catch(() => ({}))) as {
            token?: unknown;
            message?: unknown;
            error?: unknown;
            errors?: unknown;
          };

          if (!response.ok || typeof payload.token !== 'string' || !payload.token.trim()) {
            const upstreamMsg = extractShiprocketErrorMessage(
              payload,
              `Shiprocket authentication failed (HTTP ${response.status}).`
            );
            lastAuthError = upstreamMsg;
            cachedToken = null;
            tokenExpiresAtMs = 0;
            throw new ShiprocketApiError(
              upstreamMsg,
              response.status === 401 || response.status === 403 || response.status === 422
                ? response.status
                : 502
            );
          }

          cachedToken = payload.token.trim();
          tokenExpiresAtMs = parseJwtExpiryMs(cachedToken);
          lastRefreshedAtIso = new Date().toISOString();
          lastAuthError = null;
          return cachedToken;
        } catch (err) {
          if (err instanceof ShiprocketApiError) throw err;
          const netMsg =
            err instanceof Error && err.name === 'AbortError'
              ? 'Shiprocket authentication request timed out.'
              : 'Network error connecting to Shiprocket authentication endpoint.';
          lastAuthError = netMsg;
          throw new ShiprocketApiError(netMsg, 502);
        } finally {
          clearTimeout(timeout);
          refreshPromise = null;
        }
      })();
    }

    const token = await refreshPromise;
    return {
      token,
      refreshed: true,
      expiresAt: new Date(tokenExpiresAtMs).toISOString(),
      refreshedAt: lastRefreshedAtIso ?? new Date().toISOString(),
    };
  }

  async function authorizedGet<T>(pathWithQuery: string): Promise<T> {
    const attemptRequest = async (token: string) => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      try {
        const res = await fetchImpl(`${SHIPROCKET_BASE_URL}${pathWithQuery}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });
        const body = (await res.json().catch(() => ({}))) as unknown;
        return { res, body };
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          throw new ShiprocketApiError('Shiprocket API request timed out.', 504);
        }
        throw new ShiprocketApiError(
          'Network error communicating with Shiprocket API.',
          502
        );
      } finally {
        clearTimeout(timeout);
      }
    };

    const firstAuth = await authenticate(false);
    let { res, body } = await attemptRequest(firstAuth.token);

    // Automatic token refresh on 401 Unauthorized / expired JWT
    if (res.status === 401) {
      cachedToken = null;
      tokenExpiresAtMs = 0;
      const refreshedAuth = await authenticate(true);
      ({ res, body } = await attemptRequest(refreshedAuth.token));
    }

    if (!res.ok) {
      const msg = extractShiprocketErrorMessage(
        body,
        `Shiprocket serviceability request failed (HTTP ${res.status}).`
      );
      throw new ShiprocketApiError(
        msg,
        res.status >= 400 && res.status < 500 ? res.status : 502
      );
    }

    return body as T;
  }

  async function querySingleServiceability(params: {
    pickupPostcode: string;
    deliveryPostcode: string;
    weightKg: number;
    cod: 0 | 1;
  }) {
    const qs = new URLSearchParams({
      pickup_postcode: params.pickupPostcode,
      delivery_postcode: params.deliveryPostcode,
      weight: params.weightKg.toFixed(2),
      cod: String(params.cod),
    });

    const raw = await authorizedGet<{
      status?: number;
      message?: string;
      data?: {
        recommended_courier_company_id?: number | string | null;
        available_courier_companies?: RawShiprocketCourier[];
      };
    }>(`/courier/serviceability/?${qs.toString()}`);

    const recId = raw.data?.recommended_courier_company_id
      ? Number(raw.data.recommended_courier_company_id)
      : null;
    const rawList = Array.isArray(raw.data?.available_courier_companies)
      ? raw.data.available_courier_companies
      : [];

    const couriers = normalizeCouriers(rawList, recId, params.cod === 1);
    return {
      recommendedCourierId: recId,
      couriers,
      upstreamStatus: raw.status,
      upstreamMessage: raw.message,
    };
  }

  async function checkServiceability(params: {
    deliveryPostcode: string;
    pickupPostcode?: string;
    weightKg?: number;
    paymentMode?: 'prepaid' | 'cod' | 'both';
  }): Promise<ShiprocketServiceabilityResponse> {
    const cfg = getShiprocketConfig();
    const deliveryPostcode = params.deliveryPostcode.trim();
    const pickupPostcode =
      params.pickupPostcode && /^\d{6}$/.test(params.pickupPostcode.trim())
        ? params.pickupPostcode.trim()
        : cfg.pickupPostcode;
    const weightKg =
      typeof params.weightKg === 'number' && Number.isFinite(params.weightKg)
        ? Math.max(0.1, Math.min(50, Math.round(params.weightKg * 100) / 100))
        : 0.5;
    const mode = params.paymentMode ?? 'both';

    if (mode === 'prepaid') {
      const prepaid = await querySingleServiceability({
        pickupPostcode,
        deliveryPostcode,
        weightKg,
        cod: 0,
      });
      const codAvailable = prepaid.couriers.some((c) => c.codAvailable);
      const fastestCourier = pickFastestCourier(prepaid.couriers);
      const cheapestCourier = pickCheapestCourier(prepaid.couriers);

      return {
        ok: true,
        demoMode: true,
        source: 'shiprocket_api',
        pickupPostcode,
        deliveryPostcode,
        weightKg,
        serviceable: prepaid.couriers.length > 0,
        prepaidAvailable: prepaid.couriers.length > 0,
        codAvailable,
        recommendedCourierId: prepaid.recommendedCourierId,
        fastestCourier,
        cheapestCourier,
        couriers: prepaid.couriers,
        checkedAt: new Date().toISOString(),
        ...(prepaid.couriers.length === 0 && prepaid.upstreamMessage
          ? { error: prepaid.upstreamMessage }
          : {}),
      };
    }

    if (mode === 'cod') {
      const codRes = await querySingleServiceability({
        pickupPostcode,
        deliveryPostcode,
        weightKg,
        cod: 1,
      });
      const fastestCourier = pickFastestCourier(codRes.couriers);
      const cheapestCourier = pickCheapestCourier(codRes.couriers);
      return {
        ok: true,
        demoMode: true,
        source: 'shiprocket_api',
        pickupPostcode,
        deliveryPostcode,
        weightKg,
        serviceable: codRes.couriers.length > 0,
        prepaidAvailable: false,
        codAvailable: codRes.couriers.length > 0,
        recommendedCourierId: codRes.recommendedCourierId,
        fastestCourier,
        cheapestCourier,
        couriers: codRes.couriers,
        codCouriers: codRes.couriers,
        checkedAt: new Date().toISOString(),
        ...(codRes.couriers.length === 0 && codRes.upstreamMessage
          ? { error: codRes.upstreamMessage }
          : {}),
      };
    }

    // Check both Prepaid (cod=0) & COD (cod=1) availability accurately
    const [prepaidResult, codResult] = await Promise.all([
      querySingleServiceability({
        pickupPostcode,
        deliveryPostcode,
        weightKg,
        cod: 0,
      }),
      querySingleServiceability({
        pickupPostcode,
        deliveryPostcode,
        weightKg,
        cod: 1,
      }).catch(() => ({
        recommendedCourierId: null,
        couriers: [] as ShiprocketCourierOption[],
        upstreamStatus: undefined,
        upstreamMessage: undefined,
      })),
    ]);

    const codCourierIds = new Set(codResult.couriers.map((c) => c.courierCompanyId));
    const mergedPrepaid = prepaidResult.couriers.map((c) => ({
      ...c,
      prepaidAvailable: true,
      codAvailable: c.codAvailable || codCourierIds.has(c.courierCompanyId),
    }));

    const primaryList = mergedPrepaid.length > 0 ? mergedPrepaid : codResult.couriers;
    const codAvailable =
      codResult.couriers.length > 0 || primaryList.some((c) => c.codAvailable);
    const prepaidAvailable = mergedPrepaid.length > 0;
    const fastestCourier = pickFastestCourier(primaryList);
    const cheapestCourier = pickCheapestCourier(primaryList);

    return {
      ok: true,
      demoMode: true,
      source: 'shiprocket_api',
      pickupPostcode,
      deliveryPostcode,
      weightKg,
      serviceable: primaryList.length > 0,
      prepaidAvailable,
      codAvailable,
      recommendedCourierId:
        prepaidResult.recommendedCourierId ?? codResult.recommendedCourierId,
      fastestCourier,
      cheapestCourier,
      couriers: primaryList,
      codCouriers: codResult.couriers,
      checkedAt: new Date().toISOString(),
      ...(primaryList.length === 0 && prepaidResult.upstreamMessage
        ? { error: prepaidResult.upstreamMessage }
        : {}),
    };
  }

  function getAuthTelemetry() {
    const cfg = getShiprocketConfig();
    return {
      configured: cfg.configured,
      hasEmail: cfg.hasEmail,
      hasPassword: cfg.hasPassword,
      pickupPostcode: cfg.pickupPostcode,
      demoMode: true as const,
      noWalletDeduction: true as const,
      tokenCached: isTokenFresh(),
      tokenExpiresAt:
        tokenExpiresAtMs > 0 ? new Date(tokenExpiresAtMs).toISOString() : null,
      lastRefreshedAt: lastRefreshedAtIso,
      lastAuthError,
    };
  }

  return {
    authenticate,
    checkServiceability,
    getAuthTelemetry,
  };
}

function pickFastestCourier(
  couriers: ShiprocketCourierOption[]
): ShiprocketCourierOption | null {
  if (couriers.length === 0) return null;
  return [...couriers].sort((a, b) => {
    const aHours = a.etdHours ?? parseDaysLowerBound(a.estimatedDeliveryDays) * 24;
    const bHours = b.etdHours ?? parseDaysLowerBound(b.estimatedDeliveryDays) * 24;
    if (aHours !== bHours) return aHours - bHours;
    return a.rate - b.rate;
  })[0];
}

function pickCheapestCourier(
  couriers: ShiprocketCourierOption[]
): ShiprocketCourierOption | null {
  if (couriers.length === 0) return null;
  return [...couriers].sort((a, b) => a.rate - b.rate)[0];
}

function parseDaysLowerBound(raw: string): number {
  const match = raw.match(/(\d+)/);
  return match ? Number.parseInt(match[1], 10) : 5;
}

export function getDemoStageStatusLabel(stage: DemoShipmentStage): string {
  switch (stage) {
    case 'PICKED_UP':
      return 'Picked Up from Jaipur Studio (Demo)';
    case 'IN_TRANSIT':
      return 'In Transit to Destination Hub (Demo)';
    case 'OUT_FOR_DELIVERY':
      return 'Out for Delivery (Demo)';
    case 'DELIVERED':
      return 'Delivered (Demo)';
    default:
      return 'Manifest Generated — Ready for Pickup (Demo)';
  }
}

export function buildDemoActivitiesForStage(params: {
  stage: DemoShipmentStage;
  pickupPostcode: string;
  destinationCity: string;
  destinationPostcode: string;
  courierName: string;
  baseTimeIso: string;
}): DemoTrackingActivity[] {
  const baseMs = Date.parse(params.baseTimeIso) || Date.now();
  const fmt = (offsetHours: number) =>
    new Date(baseMs + offsetHours * 3600 * 1000).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const stageOrder: DemoShipmentStage[] = [
    'MANIFESTED',
    'PICKED_UP',
    'IN_TRANSIT',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
  ];
  const currentIdx = stageOrder.indexOf(params.stage);
  const destLabel = `${params.destinationCity || 'Destination'} (${params.destinationPostcode})`;

  const events: DemoTrackingActivity[] = [
    {
      date: fmt(0),
      status: 'MANIFESTED (DEMO)',
      activity: `Demo airway bill created for ${params.courierName} (No real pickup scheduled)`,
      location: `Akshat Jyoti Studio, Johari Bazaar, Jaipur (${params.pickupPostcode})`,
    },
  ];

  if (currentIdx >= 1) {
    events.unshift({
      date: fmt(3),
      status: 'PICKED_UP (DEMO)',
      activity: `Simulated pickup scan completed by ${params.courierName}`,
      location: `Jaipur Origin Sort Facility (${params.pickupPostcode})`,
    });
  }
  if (currentIdx >= 2) {
    events.unshift({
      date: fmt(18),
      status: 'IN_TRANSIT (DEMO)',
      activity: 'Simulated line-haul bag dispatched toward destination city hub',
      location: `Regional Transit Hub → ${destLabel}`,
    });
  }
  if (currentIdx >= 3) {
    events.unshift({
      date: fmt(44),
      status: 'OUT_FOR_DELIVERY (DEMO)',
      activity: 'Simulated delivery executive assigned for doorstep handoff',
      location: `${destLabel} Delivery Center`,
    });
  }
  if (currentIdx >= 4) {
    events.unshift({
      date: fmt(49),
      status: 'DELIVERED (DEMO)',
      activity: 'Simulated delivery completed — Demo tracking preview',
      location: destLabel,
    });
  }

  return events;
}

export function formatDemoShipmentTracking(
  row: DbDemoShipmentRow
): DemoShipmentTracking {
  return {
    isDemoData: true,
    demoLabel:
      'DEMO TRACKING DATA — Simulated preview only (No real Shiprocket shipment created or wallet deducted)',
    merchantOrderId: row.merchantOrderId,
    orderNumber: row.orderNumber,
    awbCode: row.awbCode,
    courierCompanyId: row.courierCompanyId,
    courierName: row.courierName,
    stage: row.stage,
    currentStatus: getDemoStageStatusLabel(row.stage),
    pickupPostcode: row.pickupPostcode,
    destinationCity: row.destinationCity,
    destinationPostcode: row.destinationPostcode,
    estimatedDeliveryDate: row.estimatedDeliveryDate,
    shippingChargeEstimate: row.shippingChargeEstimate,
    activities: row.activities,
    updatedAt: row.updatedAt,
  };
}

export function generateDefaultDemoShipment(
  order: DbOrderRow,
  pickupPostcode = '302003'
): DbDemoShipmentRow {
  const ageHours = Math.max(
    0,
    (Date.now() - Date.parse(order.createdAt)) / (1000 * 60 * 60)
  );
  const stage: DemoShipmentStage = !order.confirmed
    ? 'MANIFESTED'
    : ageHours >= 48
      ? 'DELIVERED'
      : ageHours >= 24
        ? 'OUT_FOR_DELIVERY'
        : ageHours >= 6
          ? 'IN_TRANSIT'
          : 'PICKED_UP';

  const destinationCity = order.customer.city?.trim() || 'Jaipur';
  const destinationPostcode =
    order.customer.pinCode && /^\d{6}$/.test(order.customer.pinCode.trim())
      ? order.customer.pinCode.trim()
      : '302003';
  const courierName = 'Delhivery Surface (Demo Preview)';
  const eddDate = new Date(
    (Date.parse(order.createdAt) || Date.now()) + 4 * 24 * 60 * 60 * 1000
  ).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const cleanNumeric = order.merchantOrderId.replace(/\D/g, '').slice(-8) || '10004201';
  const awbCode = `DEMO-SR-${cleanNumeric}`;
  const nowIso = new Date().toISOString();

  return {
    merchantOrderId: order.merchantOrderId,
    orderNumber: order.orderNumber,
    awbCode,
    courierName,
    stage,
    pickupPostcode,
    destinationCity,
    destinationPostcode,
    estimatedDeliveryDate: eddDate,
    shippingChargeEstimate: 68,
    activities: buildDemoActivitiesForStage({
      stage,
      pickupPostcode,
      destinationCity,
      destinationPostcode,
      courierName,
      baseTimeIso: order.createdAt || nowIso,
    }),
    createdAt: order.createdAt || nowIso,
    updatedAt: nowIso,
  };
}

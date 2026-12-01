import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import Razorpay from 'razorpay';
import {
  validatePaymentVerification,
  validateWebhookSignature,
} from 'razorpay/dist/utils/razorpay-utils.js';
import { createStoreDatabase, type DbOrderRow } from './server/db.ts';
import { askJyotiAssistant, getGeminiKeyStatus, type JyotiHistoryTurn } from './server/jyotiAi.ts';
import {
  buildDemoActivitiesForStage,
  createShiprocketClient,
  formatDemoShipmentTracking,
  generateDefaultDemoShipment,
  getShiprocketConfig,
  ShiprocketApiError,
} from './server/shiprocket.ts';
import {
  FEATURED_AUTHENTICITY_SERIALS,
  resolveAuthenticityRecord,
} from './src/data/authenticity.ts';
import { CATALOG_PRODUCTS } from './src/data/catalog.ts';
import type {
  CheckoutFormState,
  DemoShipmentStage,
  NewsletterInterest,
  OrderTrackingResponse,
  PaymentMethod,
} from './src/types/store.ts';
import {
  buildOrderTrackingSteps,
  calculateCartTotals,
  resolveCartItemsFromCatalog,
  validateCheckoutForm,
  validateNewsletterEmail,
  type RequestedCartItemInput,
} from './src/utils/commerce.ts';

interface RequestWithRawBody extends Request {
  rawBody?: string;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const CASHFREE_API_VERSION = '2025-01-01';
const STORE_ADMIN_EMAIL = 'ajayvaishnav8182@gmail.com';

function readFirebaseProjectId(): string {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
      projectId?: string;
    };
    return (parsed.projectId ?? '').trim();
  } catch {
    return '';
  }
}

const firebaseProjectId = readFirebaseProjectId();
const firebaseAdminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;

function readExactEnv(name: string): { value: string; matchedKey?: string } {
  const direct = process.env[name];
  if (typeof direct === 'string' && direct.trim().length > 0) {
    return {
      value: direct.trim().replace(/^(['"])(.*)\1$/, '$2').trim(),
      matchedKey: name,
    };
  }
  const upperTarget = name.toUpperCase();
  for (const key of Object.keys(process.env)) {
    if (key.toUpperCase() === upperTarget) {
      const raw = process.env[key];
      if (typeof raw === 'string' && raw.trim().length > 0) {
        return {
          value: raw.trim().replace(/^(['"])(.*)\1$/, '$2').trim(),
          matchedKey: key,
        };
      }
    }
  }
  return { value: '' };
}

export function sanitizeRazorpayErrorText(input: unknown): string {
  const raw = typeof input === 'string' ? input : '';
  return raw
    .replace(/Basic\s+[A-Za-z0-9+/=]+/gi, 'Basic [redacted]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/rzp_(?:test|live)_[A-Za-z0-9]+/gi, 'rzp_[redacted]')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 280);
}

export function getRazorpayConfig() {
  const keyIdMatch = readExactEnv('RAZORPAY_KEY_ID');
  const keySecretMatch = readExactEnv('RAZORPAY_KEY_SECRET');
  const webhookSecretMatch = readExactEnv('RAZORPAY_WEBHOOK_SECRET');

  const keyId = keyIdMatch.value;
  const keySecret = keySecretMatch.value;
  const webhookSecret = webhookSecretMatch.value;
  const isLiveKey = keyId.startsWith('rzp_live_');
  const isValidTestKeyId = keyId.startsWith('rzp_test_');
  const isSwappedSecret =
    keySecret.startsWith('rzp_test_') || keySecret.startsWith('rzp_live_');
  const mode: 'test' | 'live' = 'test';

  return {
    configured:
      keyId.length > 0 &&
      keySecret.length > 0 &&
      isValidTestKeyId &&
      !isLiveKey &&
      !isSwappedSecret,
    hasKeyId: keyId.length > 0,
    hasKeySecret: keySecret.length > 0,
    isLiveKey,
    isValidTestKeyId,
    isSwappedSecret,
    keyIdSource: keyIdMatch.matchedKey,
    keySecretSource: keySecretMatch.matchedKey,
    keyId,
    keySecret,
    webhookSecret,
    webhookConfigured: webhookSecret.length > 0,
    mode,
  };
}

function createRazorpayClient() {
  const cfg = getRazorpayConfig();
  if (!cfg.configured) return null;
  return {
    cfg,
    client: new Razorpay({
      key_id: cfg.keyId,
      key_secret: cfg.keySecret,
    }),
  };
}

export function getRazorpayConfigDiagnostic(cfg = getRazorpayConfig()): {
  status: number;
  code: string;
  message: string;
} {
  if (cfg.configured) {
    return {
      status: 200,
      code: 'READY',
      message: 'Razorpay Test Mode credentials configured.',
    };
  }
  const missingParts: string[] = [];
  if (!cfg.hasKeyId) missingParts.push('RAZORPAY_KEY_ID');
  if (!cfg.hasKeySecret) missingParts.push('RAZORPAY_KEY_SECRET');

  if (cfg.isLiveKey) {
    return {
      status: 400,
      code: 'LIVE_KEY_DISABLED',
      message:
        'Razorpay Live keys (rzp_live_*) are disabled. Please configure a Razorpay Test Mode Key ID (rzp_test_...).',
    };
  }
  if (cfg.isSwappedSecret) {
    return {
      status: 400,
      code: 'SWAPPED_CREDENTIALS',
      message:
        'RAZORPAY_KEY_SECRET appears to contain a Razorpay Key ID (rzp_*). Please configure the matching Test Mode RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
    };
  }
  if (cfg.hasKeyId && !cfg.isValidTestKeyId && cfg.hasKeySecret) {
    return {
      status: 400,
      code: 'INVALID_TEST_KEY_ID',
      message: 'Invalid Razorpay Key ID format. Test Mode Key ID must start with "rzp_test_".',
    };
  }
  if (cfg.hasKeyId && !cfg.isValidTestKeyId && !cfg.hasKeySecret) {
    return {
      status: 503,
      code: 'MISSING_SECRET_AND_INVALID_KEY_ID',
      message: `Server environment (${cfg.keyIdSource ?? 'RAZORPAY_KEY_ID'}) is missing RAZORPAY_KEY_SECRET, and the configured Key ID (${cfg.keyId.length} chars) does not start with "rzp_test_".`,
    };
  }
  return {
    status: 503,
    code: 'MISSING_RAZORPAY_SECRETS',
    message: `Server environment is missing ${missingParts.join(' and ')} for Razorpay Test Mode.`,
  };
}

function getCashfreeConfig() {
  const appId = (process.env.CASHFREE_APP_ID ?? '').trim();
  const secretKey = (process.env.CASHFREE_SECRET_KEY ?? '').trim();
  const rawEnv = (process.env.CASHFREE_ENV ?? 'sandbox').trim().toLowerCase();
  const environment: 'sandbox' | 'production' =
    rawEnv === 'production' ? 'production' : 'sandbox';
  const baseUrl =
    environment === 'production'
      ? 'https://api.cashfree.com/pg'
      : 'https://sandbox.cashfree.com/pg';

  return {
    configured: appId.length > 0 && secretKey.length > 0,
    appId,
    secretKey,
    environment,
    baseUrl,
  };
}

function resolvePublicOrigin(req: Request): string {
  const configuredAppUrl = (process.env.APP_URL ?? '').trim();
  if (configuredAppUrl && configuredAppUrl !== 'MY_APP_URL') {
    try {
      const parsed = new URL(configuredAppUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fall back to request headers below
    }
  }

  const forwardedHost = req.get('x-forwarded-host') ?? req.get('host') ?? `localhost:${PORT}`;
  const safeHost = /^[a-zA-Z0-9.-]+(:\d+)?$/.test(forwardedHost)
    ? forwardedHost
    : `localhost:${PORT}`;
  const forwardedProto = req.get('x-forwarded-proto') === 'https' ? 'https' : req.protocol;
  const proto = forwardedProto === 'https' ? 'https' : 'http';
  return `${proto}://${safeHost}`;
}

interface RazorpayPaymentLike {
  id?: string;
  order_id?: string;
  amount?: number | string;
  currency?: string;
  status?: string;
  method?: string;
  bank?: string | null;
  wallet?: string | null;
  vpa?: string | null;
  card?: {
    network?: string;
    type?: string;
    last4?: string;
  } | null;
  error_code?: string | null;
  error_description?: string | null;
}

function formatRazorpayMethodDetail(payment: RazorpayPaymentLike): {
  method: string;
  methodDetail: string;
} {
  const method = (payment.method ?? 'online').toLowerCase();
  if (method === 'upi') {
    const vpa = payment.vpa?.trim();
    return {
      method: 'upi',
      methodDetail: vpa ? `UPI (${vpa.slice(0, 64)})` : 'UPI',
    };
  }
  if (method === 'card') {
    const network = payment.card?.network ? `${payment.card.network} ` : '';
    const cardType =
      payment.card?.type === 'debit'
        ? 'Debit Card'
        : payment.card?.type === 'credit'
          ? 'Credit Card'
          : 'Card';
    const last4 = payment.card?.last4 ? ` •••• ${payment.card.last4}` : '';
    return {
      method: 'card',
      methodDetail: `${network}${cardType}${last4}`.trim(),
    };
  }
  if (method === 'netbanking') {
    return {
      method: 'netbanking',
      methodDetail: payment.bank ? `NetBanking (${payment.bank})` : 'NetBanking',
    };
  }
  if (method === 'wallet') {
    return {
      method: 'wallet',
      methodDetail: payment.wallet ? `Wallet (${payment.wallet})` : 'Wallet',
    };
  }
  return {
    method,
    methodDetail: `Razorpay (${method})`,
  };
}

function toTrackingResponse(order: DbOrderRow, note?: string): OrderTrackingResponse {
  const ageSeconds = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(order.createdAt)) / 1000)
  );
  const { fulfillmentStatus, steps } = buildOrderTrackingSteps({
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    ageSeconds,
  });

  const normalized = order.paymentStatus.toUpperCase();
  const isPaidOrRefunded =
    normalized === 'PAID' ||
    normalized === 'CAPTURED' ||
    normalized === 'REFUNDED' ||
    normalized === 'PARTIALLY_REFUNDED';

  return {
    merchantOrderId: order.merchantOrderId,
    orderNumber: order.orderNumber,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    fulfillmentStatus,
    environment: order.environment,
    cfOrderId: order.cfOrderId,
    razorpayOrderId: order.razorpayOrderId,
    razorpayPaymentId: order.razorpayPaymentId,
    paymentGatewayMethod: order.paymentGatewayMethod,
    refundId: order.refundId,
    refundStatus: order.refundStatus,
    refundedAmount: order.refundedPaise > 0 ? order.refundedPaise / 100 : undefined,
    amount: Math.round(order.amountPaise) / 100,
    canPayOnline: !isPaidOrRefunded,
    updatedAt: order.updatedAt,
    steps,
    items: Array.isArray(order.items) ? order.items : [],
    shippingDestination: order.customer
      ? {
          fullName: order.customer.fullName,
          address: order.customer.address,
          city: order.customer.city,
          state: order.customer.state,
          pinCode: order.customer.pinCode,
        }
      : undefined,
    note,
  };
}

async function requireVerifiedAdmin(
  req: Request,
  res: Response
): Promise<{ uid: string; email: string } | null> {
  const authHeader = req.get('authorization') ?? '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match?.[1]?.trim();

  if (!idToken) {
    res.status(401).json({ error: 'Admin authorization token is required.' });
    return null;
  }

  if (!firebaseAdminApp) {
    res.status(503).json({ error: 'Firebase project configuration missing on server.' });
    return null;
  }

  try {
    const decoded = await getAuth(firebaseAdminApp).verifyIdToken(idToken);
    const email = (decoded.email ?? '').toLowerCase();
    if (!decoded.email_verified || email !== STORE_ADMIN_EMAIL.toLowerCase()) {
      res.status(403).json({
        error: 'Forbidden: verified store administrator privileges are required.',
      });
      return null;
    }
    return { uid: decoded.uid, email };
  } catch {
    res.status(401).json({ error: 'Invalid or expired admin session token.' });
    return null;
  }
}

export interface CreateAppOptions {
  dbPath?: string;
  razorpayFactory?: () => {
    cfg: ReturnType<typeof getRazorpayConfig>;
    client: Razorpay;
  } | null;
  razorpayFetch?: typeof fetch;
  shiprocketFactory?: () => ReturnType<typeof createShiprocketClient>;
  adminVerifier?: (
    req: Request,
    res: Response
  ) => Promise<{ uid: string; email: string } | null>;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  const storeDb = createStoreDatabase(options.dbPath);
  const getRzpClient = options.razorpayFactory ?? createRazorpayClient;
  const rzpFetch = options.razorpayFetch ?? fetch;
  const shiprocket = options.shiprocketFactory
    ? options.shiprocketFactory()
    : createShiprocketClient();
  const verifyAdmin = options.adminVerifier ?? requireVerifiedAdmin;
  const verifiedCashfreeWebhookOrders = new Map<
    string,
    { status: string; cfOrderId: string }
  >();

  app.set('trust proxy', 1);

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    next();
  });

  app.use(
    express.json({
      limit: '200kb',
      verify: (req, _res, buf) => {
        (req as RequestWithRawBody).rawBody = buf.toString('utf8');
      },
    })
  );

  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });

  // Storefront Readiness & Health Probe
  app.get('/api/health', (_req: Request, res: Response) => {
    const rzpCfg = getRazorpayConfig();
    const rzpDiag = getRazorpayConfigDiagnostic(rzpCfg);
    const cfCfg = getCashfreeConfig();
    const srCfg = getShiprocketConfig();
    res.json({
      ok: true,
      backendReady: true,
      status: 'ok',
      service: 'akshat-jyoti-storefront',
      razorpayConfigured: rzpCfg.configured,
      razorpayMode: rzpCfg.mode,
      razorpayDiagnostic: rzpDiag.message,
      razorpayDiagnosticCode: rzpDiag.code,
      razorpayWebhookConfigured: rzpCfg.webhookConfigured,
      cashfreeConfigured: cfCfg.configured,
      cashfreeEnvironment: cfCfg.environment,
      shiprocketConfigured: srCfg.configured,
      shiprocketDemoMode: srCfg.demoMode,
      shiprocketPickupPostcode: srCfg.pickupPostcode,
      geminiConfigured: getGeminiKeyStatus().configured,
      timestamp: new Date().toISOString(),
    });
  });

  // Heritage Newsletter Subscription Endpoint
  app.post('/api/newsletter/subscribe', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { email?: unknown; interest?: unknown };
    const emailInput = typeof body.email === 'string' ? body.email : '';
    const check = validateNewsletterEmail(emailInput);

    if (!check.valid) {
      res.status(400).json({ error: check.error ?? 'Invalid email address.' });
      return;
    }

    const rawInterest = typeof body.interest === 'string' ? body.interest : 'all';
    const interest: NewsletterInterest =
      rawInterest === 'artisans' || rawInterest === 'festive' ? rawInterest : 'all';

    const subscription = storeDb.upsertNewsletterSubscriber(
      check.normalized,
      interest,
      new Date().toISOString()
    );

    res.status(201).json({
      ok: true,
      subscription,
    });
  });

  // Register COD / Existing Order for Real-Time Tracking
  app.post('/api/orders', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      merchantOrderId?: unknown;
      orderNumber?: unknown;
      items?: RequestedCartItemInput[];
      promoCode?: unknown;
      paymentMethod?: unknown;
      paymentStatus?: unknown;
      cfOrderId?: unknown;
      razorpayOrderId?: unknown;
      razorpayPaymentId?: unknown;
      customer?: Partial<CheckoutFormState>;
      createdAt?: unknown;
    };

    const rawId = typeof body.merchantOrderId === 'string' ? body.merchantOrderId.trim() : '';
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(rawId)) {
      res.status(400).json({ error: 'Invalid merchantOrderId.' });
      return;
    }

    const resolvedItems = resolveCartItemsFromCatalog(
      Array.isArray(body.items) ? body.items : [],
      CATALOG_PRODUCTS
    );
    if (resolvedItems.length === 0) {
      res.status(400).json({ error: 'Order must contain at least one valid catalog item.' });
      return;
    }

    const promoCode = typeof body.promoCode === 'string' ? body.promoCode.slice(0, 32) : '';
    const totals = calculateCartTotals(resolvedItems, promoCode);

    const existing = storeDb.getOrderByMerchantId(rawId);
    if (existing) {
      res.status(200).json({
        ok: true,
        tracking: toTrackingResponse(existing),
      });
      return;
    }

    const paymentMethod: PaymentMethod =
      body.paymentMethod === 'razorpay'
        ? 'razorpay'
        : body.paymentMethod === 'cashfree'
          ? 'cashfree'
          : 'cod';
    const nowIso = new Date().toISOString();
    const incomingCreatedAt =
      typeof body.createdAt === 'string' && !Number.isNaN(Date.parse(body.createdAt))
        ? body.createdAt
        : nowIso;

    const record = storeDb.upsertOrder({
      merchantOrderId: rawId,
      orderNumber:
        typeof body.orderNumber === 'string' ? body.orderNumber.slice(0, 24) : undefined,
      razorpayOrderId:
        typeof body.razorpayOrderId === 'string'
          ? body.razorpayOrderId.slice(0, 64)
          : undefined,
      razorpayPaymentId:
        typeof body.razorpayPaymentId === 'string'
          ? body.razorpayPaymentId.slice(0, 64)
          : undefined,
      cfOrderId: typeof body.cfOrderId === 'string' ? body.cfOrderId.slice(0, 32) : undefined,
      paymentMethod,
      paymentStatus:
        paymentMethod === 'cod'
          ? 'COD_CONFIRMED'
          : typeof body.paymentStatus === 'string' && body.paymentStatus === 'PAID'
            ? 'PAID'
            : 'ACTIVE',
      confirmed: paymentMethod === 'cod',
      amountPaise: Math.round(totals.total * 100),
      currency: 'INR',
      promoCode,
      items: resolvedItems,
      customer: body.customer ?? {},
      refundedPaise: 0,
      createdAt: incomingCreatedAt,
      updatedAt: nowIso,
    });

    res.status(201).json({
      ok: true,
      tracking: toTrackingResponse(record),
    });
  });

  // =========================================================================
  // RAZORPAY PAYMENT GATEWAY ENDPOINTS (Official SDK + Standard Checkout)
  // =========================================================================

  // Public Razorpay Gateway Configuration (ONLY public key_id & mode — NEVER secrets!)
  app.get('/api/payments/razorpay/config', (_req: Request, res: Response) => {
    const cfg = getRazorpayConfig();
    res.json({
      configured: cfg.configured,
      hasKeyId: cfg.hasKeyId,
      hasKeySecret: cfg.hasKeySecret,
      isLiveKey: cfg.isLiveKey,
      isValidTestKeyId: cfg.isValidTestKeyId,
      isSwappedSecret: cfg.isSwappedSecret,
      mode: cfg.mode,
      keyId: cfg.configured ? cfg.keyId : '',
      webhookConfigured: cfg.webhookConfigured,
    });
  });

  // Create Authoritative Razorpay Order (Server-Calculated Amount + Direct REST Basic Auth + Duplicate Prevention)
  app.post('/api/payments/razorpay/create-order', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      existingMerchantOrderId?: unknown;
      idempotencyKey?: unknown;
      orderNumber?: unknown;
      items?: RequestedCartItemInput[];
      promoCode?: unknown;
      customer?: Partial<CheckoutFormState>;
    };

    const resolvedItems = resolveCartItemsFromCatalog(
      Array.isArray(body.items) ? body.items : [],
      CATALOG_PRODUCTS
    );
    if (resolvedItems.length === 0) {
      res.status(400).json({ error: 'Your cart contains no valid items.' });
      return;
    }

    const promoCode = typeof body.promoCode === 'string' ? body.promoCode.slice(0, 32) : '';
    const totals = calculateCartTotals(resolvedItems, promoCode);
    const amountPaise = Math.round(Number(totals.total) * 100);
    if (!Number.isSafeInteger(amountPaise) || amountPaise < 100) {
      res.status(400).json({ error: 'Order payable amount must be at least ₹1.00.' });
      return;
    }

    const rawCustomer = body.customer ?? {};
    const customerForm: CheckoutFormState = {
      fullName: typeof rawCustomer.fullName === 'string' ? rawCustomer.fullName : '',
      email: typeof rawCustomer.email === 'string' ? rawCustomer.email : '',
      phone: typeof rawCustomer.phone === 'string' ? rawCustomer.phone : '',
      address: typeof rawCustomer.address === 'string' ? rawCustomer.address : '',
      city: typeof rawCustomer.city === 'string' ? rawCustomer.city : '',
      state: typeof rawCustomer.state === 'string' ? rawCustomer.state : '',
      pinCode: typeof rawCustomer.pinCode === 'string' ? rawCustomer.pinCode : '',
      paymentMethod: 'razorpay',
    };

    const validation = validateCheckoutForm(customerForm);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please check your shipping and contact details.',
        fieldErrors: validation.errors,
      });
      return;
    }

    const injectedRzpBundle = options.razorpayFactory ? options.razorpayFactory() : null;
    const cfg = injectedRzpBundle ? injectedRzpBundle.cfg : getRazorpayConfig();

    if (!cfg.configured) {
      const missingParts: string[] = [];
      if (!cfg.hasKeyId) missingParts.push('RAZORPAY_KEY_ID');
      if (!cfg.hasKeySecret) missingParts.push('RAZORPAY_KEY_SECRET');

      let errorMessage: string;
      let diagCode: string;
      let status = 503;
      if (cfg.isLiveKey) {
        status = 400;
        diagCode = 'LIVE_KEY_DISABLED';
        errorMessage =
          'Razorpay Live keys (rzp_live_*) are disabled. Please configure a Razorpay Test Mode Key ID (rzp_test_...).';
      } else if (cfg.isSwappedSecret) {
        status = 400;
        diagCode = 'SWAPPED_CREDENTIALS';
        errorMessage =
          'RAZORPAY_KEY_SECRET appears to contain a Razorpay Key ID (rzp_*). Please configure the matching Test Mode RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.';
      } else if (cfg.hasKeyId && !cfg.isValidTestKeyId && cfg.hasKeySecret) {
        status = 400;
        diagCode = 'INVALID_TEST_KEY_ID';
        errorMessage =
          'Invalid Razorpay Key ID format. Test Mode Key ID must start with "rzp_test_".';
      } else if (cfg.hasKeyId && !cfg.isValidTestKeyId && !cfg.hasKeySecret) {
        diagCode = 'MISSING_SECRET_AND_INVALID_KEY_ID';
        errorMessage = `Server environment (${cfg.keyIdSource ?? 'RAZORPAY_KEY_ID'}) is missing RAZORPAY_KEY_SECRET, and the configured Key ID (${cfg.keyId.length} chars) does not start with "rzp_test_".`;
      } else {
        diagCode = 'MISSING_RAZORPAY_SECRETS';
        errorMessage = `Server environment is missing ${missingParts.join(' and ')} for Razorpay Test Mode.`;
      }

      console.log('[Razorpay POST /api/payments/razorpay/create-order]', {
        httpStatus: status,
        code: diagCode,
        description: sanitizeRazorpayErrorText(errorMessage),
        keyIdSource: cfg.keyIdSource ?? null,
        keySecretSource: cfg.keySecretSource ?? null,
      });

      res.status(status).json({
        mode: cfg.mode,
        statusCode: status,
        code: diagCode,
        error: errorMessage,
      });
      return;
    }

    const requestedExistingId =
      typeof body.existingMerchantOrderId === 'string' &&
      /^[A-Za-z0-9_-]{4,48}$/.test(body.existingMerchantOrderId.trim())
        ? body.existingMerchantOrderId.trim()
        : null;

    const idempotencyKey =
      typeof body.idempotencyKey === 'string' &&
      /^[A-Za-z0-9_-]{8,80}$/.test(body.idempotencyKey.trim())
        ? body.idempotencyKey.trim()
        : null;

    // Prevent duplicate payments & duplicate orders
    const existingByMerchant = requestedExistingId
      ? storeDb.getOrderByMerchantId(requestedExistingId)
      : null;
    const existingByIdempotency = idempotencyKey
      ? storeDb.getOrderByIdempotencyKey(idempotencyKey)
      : null;
    const matchedExisting = existingByMerchant ?? existingByIdempotency;

    if (matchedExisting) {
      const st = matchedExisting.paymentStatus.toUpperCase();
      if (
        matchedExisting.confirmed &&
        (st === 'PAID' || st === 'CAPTURED' || st === 'REFUNDED' || st === 'PARTIALLY_REFUNDED')
      ) {
        res.status(409).json({
          error: 'This order has already been paid and confirmed. Duplicate payment blocked.',
          alreadyPaid: true,
          merchantOrderId: matchedExisting.merchantOrderId,
          razorpayOrderId: matchedExisting.razorpayOrderId,
        });
        return;
      }

      // Reuse open unpaid Razorpay order if amount matches (prevents duplicate Razorpay orders on retry/double-click)
      if (
        matchedExisting.razorpayOrderId &&
        matchedExisting.amountPaise === amountPaise &&
        (st === 'CREATED' || st === 'PENDING' || st === 'FAILED' || st === 'COD_CONFIRMED' || st === 'ACTIVE')
      ) {
        res.json({
          configured: true,
          reused: true,
          mode: cfg.mode,
          keyId: cfg.keyId,
          merchantOrderId: matchedExisting.merchantOrderId,
          orderNumber: matchedExisting.orderNumber,
          razorpayOrderId: matchedExisting.razorpayOrderId,
          amountPaise: matchedExisting.amountPaise,
          amount: Math.round(matchedExisting.amountPaise) / 100,
          currency: matchedExisting.currency,
          receipt: matchedExisting.merchantOrderId,
        });
        return;
      }
    }

    const suffix = Math.floor(1000 + Math.random() * 9000);
    const merchantOrderId =
      requestedExistingId ?? `AJ_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const orderNumber =
      existingByMerchant?.orderNumber ??
      (typeof body.orderNumber === 'string' && body.orderNumber.trim()
        ? body.orderNumber.trim().slice(0, 24)
        : `AJ-${suffix}`);

    const orderRequestPayload = {
      amount: amountPaise,
      currency: 'INR' as const,
      receipt: merchantOrderId.slice(0, 40),
      notes: {
        merchantOrderId,
        orderNumber,
        customerName: customerForm.fullName.trim().slice(0, 80),
        customerEmail: customerForm.email.trim().toLowerCase().slice(0, 120),
        promoCode: promoCode || 'none',
      },
    };

    try {
      let rzpOrder: { id: string; receipt?: string };

      if (injectedRzpBundle && !options.razorpayFetch) {
        rzpOrder = (await injectedRzpBundle.client.orders.create(orderRequestPayload)) as {
          id: string;
          receipt?: string;
        };
      } else {
        const basicCredentials = Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64');
        const upstreamRes = await rzpFetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${basicCredentials}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(orderRequestPayload),
        });

        const rawResponseText = await upstreamRes.text();
        let parsedBody: {
          id?: string;
          receipt?: string;
          error?: {
            code?: string;
            description?: string;
            reason?: string;
            field?: string;
          };
          message?: string;
        } = {};
        try {
          parsedBody = rawResponseText ? (JSON.parse(rawResponseText) as typeof parsedBody) : {};
        } catch {
          parsedBody = {};
        }

        if (!upstreamRes.ok || !parsedBody.id) {
          const upstreamStatus = upstreamRes.status || 502;
          const upstreamCode = parsedBody.error?.code;
          const rawDescription =
            parsedBody.error?.description ??
            parsedBody.error?.reason ??
            parsedBody.message ??
            (rawResponseText || upstreamRes.statusText || 'Razorpay rejected the order request.');
          const sanitizedDesc = sanitizeRazorpayErrorText(rawDescription);

          console.log('[Razorpay POST https://api.razorpay.com/v1/orders]', {
            httpStatus: upstreamStatus,
            code: upstreamCode ?? null,
            description: sanitizedDesc,
          });

          const responseStatus =
            upstreamStatus >= 400 && upstreamStatus < 500 ? upstreamStatus : 502;
          const userError =
            upstreamStatus === 401
              ? `Razorpay authentication failed (HTTP 401${upstreamCode ? ` · ${upstreamCode}` : ''}): ${sanitizedDesc}. Ensure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET belong to the same Test Mode key pair.`
              : `Razorpay order creation failed (HTTP ${upstreamStatus}${upstreamCode ? ` · ${upstreamCode}` : ''}): ${sanitizedDesc}`;

          res.status(responseStatus).json({
            mode: cfg.mode,
            statusCode: upstreamStatus,
            code: upstreamCode,
            error: userError,
          });
          return;
        }

        console.log('[Razorpay POST https://api.razorpay.com/v1/orders]', {
          httpStatus: upstreamRes.status,
          orderId: parsedBody.id,
          amountPaise,
          currency: 'INR',
        });

        rzpOrder = {
          id: parsedBody.id,
          receipt: parsedBody.receipt,
        };
      }

      const nowIso = new Date().toISOString();
      storeDb.upsertOrder({
        merchantOrderId,
        orderNumber,
        idempotencyKey: idempotencyKey ?? undefined,
        razorpayOrderId: rzpOrder.id,
        paymentMethod: 'razorpay',
        paymentStatus: 'CREATED',
        confirmed: false,
        amountPaise,
        currency: 'INR',
        promoCode,
        items: resolvedItems,
        customer: customerForm,
        environment: cfg.mode,
        refundedPaise: 0,
        createdAt: existingByMerchant?.createdAt ?? nowIso,
        updatedAt: nowIso,
      });

      storeDb.upsertTransaction({
        id: `rzp_ord_${rzpOrder.id}`,
        merchantOrderId,
        orderNumber,
        razorpayOrderId: rzpOrder.id,
        gateway: 'razorpay',
        amountPaise,
        currency: 'INR',
        status: 'created',
        method: 'pending',
        methodDetail: 'Awaiting Razorpay Checkout',
        signatureVerified: false,
        captured: false,
        environment: cfg.mode,
        customerName: customerForm.fullName.trim().slice(0, 100),
        customerEmail: customerForm.email.trim().toLowerCase().slice(0, 254),
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      res.status(201).json({
        configured: true,
        reused: false,
        mode: cfg.mode,
        keyId: cfg.keyId,
        merchantOrderId,
        orderNumber,
        razorpayOrderId: rzpOrder.id,
        amountPaise,
        amount: totals.total,
        currency: 'INR',
        receipt: rzpOrder.receipt ?? merchantOrderId,
      });
    } catch (err) {
      const errObj = (err && typeof err === 'object' ? err : {}) as {
        statusCode?: number;
        message?: string;
        error?: { code?: string; description?: string; reason?: string };
      };
      const upstreamStatus = typeof errObj.statusCode === 'number' ? errObj.statusCode : 502;
      const upstreamCode = errObj.error?.code;
      const rawMessage =
        errObj.error?.description ??
        errObj.error?.reason ??
        (err instanceof Error && err.message ? err.message : undefined) ??
        'Network or gateway error while contacting Razorpay Orders API.';
      const sanitizedDesc = sanitizeRazorpayErrorText(rawMessage);

      console.log('[Razorpay POST https://api.razorpay.com/v1/orders]', {
        httpStatus: upstreamStatus,
        code: upstreamCode ?? null,
        description: sanitizedDesc,
      });

      res.status(upstreamStatus >= 400 && upstreamStatus < 500 ? upstreamStatus : 502).json({
        mode: cfg.mode,
        statusCode: upstreamStatus,
        code: upstreamCode,
        error: `Razorpay order creation failed (HTTP ${upstreamStatus}${upstreamCode ? ` · ${upstreamCode}` : ''}): ${sanitizedDesc}`,
      });
    }
  });

  // Server-Side Payment Signature Verification + Authoritative Capture Check
  app.post('/api/payments/razorpay/verify', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      merchantOrderId?: unknown;
      razorpay_order_id?: unknown;
      razorpay_payment_id?: unknown;
      razorpay_signature?: unknown;
    };

    const razorpayOrderId =
      typeof body.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
    const razorpayPaymentId =
      typeof body.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
    const razorpaySignature =
      typeof body.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';
    const requestedMerchantId =
      typeof body.merchantOrderId === 'string' ? body.merchantOrderId.trim() : '';

    if (
      !/^order_[A-Za-z0-9]{6,48}$/.test(razorpayOrderId) ||
      !/^pay_[A-Za-z0-9]{6,48}$/.test(razorpayPaymentId) ||
      !/^[a-fA-F0-9]{32,128}$/.test(razorpaySignature)
    ) {
      res.status(400).json({ error: 'Invalid Razorpay verification payload.' });
      return;
    }

    const rzpBundle = getRzpClient();
    if (!rzpBundle) {
      res.status(503).json({ error: 'Razorpay credentials are not configured on the server.' });
      return;
    }
    const { cfg, client: razorpay } = rzpBundle;

    const storedOrder =
      (requestedMerchantId ? storeDb.getOrderByMerchantId(requestedMerchantId) : null) ??
      storeDb.getOrderByRazorpayOrderId(razorpayOrderId);

    if (!storedOrder || storedOrder.razorpayOrderId !== razorpayOrderId) {
      res.status(404).json({
        error: 'Matching Razorpay order record was not found on the server.',
      });
      return;
    }

    // Prevent the same payment ID from ever confirming a second/different order
    const existingPaymentTx = storeDb.getTransactionByPaymentId(razorpayPaymentId);
    if (existingPaymentTx && existingPaymentTx.merchantOrderId !== storedOrder.merchantOrderId) {
      res.status(409).json({
        error: 'This Razorpay payment ID is already bound to another order.',
      });
      return;
    }

    // Idempotent return if this order is already confirmed with this payment ID
    if (
      storedOrder.confirmed &&
      storedOrder.razorpayPaymentId === razorpayPaymentId &&
      (storedOrder.paymentStatus === 'PAID' || storedOrder.paymentStatus === 'CAPTURED')
    ) {
      res.json({
        ok: true,
        confirmed: true,
        duplicate: true,
        paymentStatus: 'PAID',
        merchantOrderId: storedOrder.merchantOrderId,
        orderNumber: storedOrder.orderNumber,
        razorpayOrderId,
        razorpayPaymentId,
        method: existingPaymentTx?.method,
        methodDetail: existingPaymentTx?.methodDetail,
        mode: cfg.mode,
      });
      return;
    }

    // Step 1: Cryptographic HMAC-SHA256 Signature Verification
    const signatureValid = validatePaymentVerification(
      { order_id: razorpayOrderId, payment_id: razorpayPaymentId },
      razorpaySignature,
      cfg.keySecret
    );

    const nowIso = new Date().toISOString();
    if (!signatureValid) {
      storeDb.upsertTransaction({
        id: razorpayPaymentId,
        merchantOrderId: storedOrder.merchantOrderId,
        orderNumber: storedOrder.orderNumber,
        razorpayOrderId,
        razorpayPaymentId,
        gateway: 'razorpay',
        amountPaise: storedOrder.amountPaise,
        currency: storedOrder.currency,
        status: 'signature_failed',
        signatureVerified: false,
        captured: false,
        errorCode: 'INVALID_SIGNATURE',
        errorDescription: 'Razorpay payment signature verification failed.',
        environment: cfg.mode,
        customerName: storedOrder.customer.fullName,
        customerEmail: storedOrder.customer.email,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      res.status(400).json({
        ok: false,
        confirmed: false,
        error: 'Payment signature verification failed. Order was not confirmed.',
      });
      return;
    }

    // Step 2: Fetch authoritative payment state from Razorpay & verify capture
    try {
      let payment = (await razorpay.payments.fetch(
        razorpayPaymentId
      )) as unknown as RazorpayPaymentLike;

      if (payment.order_id !== razorpayOrderId) {
        res.status(400).json({
          ok: false,
          confirmed: false,
          error: 'Payment order mismatch detected during server verification.',
        });
        return;
      }

      if (
        Number(payment.amount) !== storedOrder.amountPaise ||
        (payment.currency ?? 'INR').toUpperCase() !== 'INR'
      ) {
        res.status(400).json({
          ok: false,
          confirmed: false,
          error: 'Paid amount or currency does not match server order total.',
        });
        return;
      }

      // If authorized but not auto-captured yet, capture explicitly for the exact server amount
      if (payment.status === 'authorized') {
        try {
          payment = (await razorpay.payments.capture(
            razorpayPaymentId,
            storedOrder.amountPaise,
            'INR'
          )) as unknown as RazorpayPaymentLike;
        } catch {
          // If capture call fails or is pending, re-fetch latest state below
          payment = (await razorpay.payments.fetch(
            razorpayPaymentId
          )) as unknown as RazorpayPaymentLike;
        }
      }

      const { method, methodDetail } = formatRazorpayMethodDetail(payment);
      const rawStatus = (payment.status ?? 'created').toLowerCase();
      const isCaptured = rawStatus === 'captured';
      const isFailed = rawStatus === 'failed';

      const mappedPaymentStatus = isCaptured
        ? 'PAID'
        : isFailed
          ? 'FAILED'
          : 'PENDING';

      storeDb.upsertTransaction({
        id: razorpayPaymentId,
        merchantOrderId: storedOrder.merchantOrderId,
        orderNumber: storedOrder.orderNumber,
        razorpayOrderId,
        razorpayPaymentId,
        gateway: 'razorpay',
        amountPaise: storedOrder.amountPaise,
        currency: 'INR',
        status: rawStatus,
        method,
        methodDetail,
        signatureVerified: true,
        captured: isCaptured,
        errorCode: payment.error_code ?? undefined,
        errorDescription: payment.error_description ?? undefined,
        environment: cfg.mode,
        customerName: storedOrder.customer.fullName,
        customerEmail: storedOrder.customer.email,
        createdAt: existingPaymentTx?.createdAt ?? nowIso,
        updatedAt: nowIso,
      });

      storeDb.upsertOrder({
        ...storedOrder,
        paymentMethod: 'razorpay',
        paymentStatus: mappedPaymentStatus,
        confirmed: isCaptured,
        environment: cfg.mode,
        razorpayPaymentId,
        paymentGatewayMethod: methodDetail,
        updatedAt: nowIso,
      });

      if (isCaptured) {
        res.json({
          ok: true,
          confirmed: true,
          paymentStatus: 'PAID',
          merchantOrderId: storedOrder.merchantOrderId,
          orderNumber: storedOrder.orderNumber,
          razorpayOrderId,
          razorpayPaymentId,
          method,
          methodDetail,
          mode: cfg.mode,
          amount: Math.round(storedOrder.amountPaise) / 100,
        });
        return;
      }

      if (isFailed) {
        res.status(402).json({
          ok: false,
          confirmed: false,
          failed: true,
          paymentStatus: 'FAILED',
          merchantOrderId: storedOrder.merchantOrderId,
          razorpayOrderId,
          razorpayPaymentId,
          error:
            payment.error_description ??
            'Payment failed at the bank or UPI app. You can retry safely.',
        });
        return;
      }

      // Pending / Authorized awaiting capture — DO NOT confirm order yet
      res.status(202).json({
        ok: true,
        confirmed: false,
        pending: true,
        paymentStatus: 'PENDING',
        gatewayStatus: rawStatus,
        merchantOrderId: storedOrder.merchantOrderId,
        razorpayOrderId,
        razorpayPaymentId,
        method,
        methodDetail,
        mode: cfg.mode,
      });
    } catch {
      res.status(502).json({
        ok: false,
        confirmed: false,
        error: 'Unable to verify payment capture status with Razorpay right now. Please check status or retry.',
      });
    }
  });

  // Record Client-Side Checkout Payment Failure for Retry Tracking
  app.post('/api/payments/razorpay/payment-failed', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      merchantOrderId?: unknown;
      razorpay_order_id?: unknown;
      razorpay_payment_id?: unknown;
      error_code?: unknown;
      error_description?: unknown;
    };

    const razorpayOrderId =
      typeof body.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
    const razorpayPaymentId =
      typeof body.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
    const merchantOrderId =
      typeof body.merchantOrderId === 'string' ? body.merchantOrderId.trim() : '';

    const storedOrder =
      (merchantOrderId ? storeDb.getOrderByMerchantId(merchantOrderId) : null) ??
      (razorpayOrderId ? storeDb.getOrderByRazorpayOrderId(razorpayOrderId) : null);

    if (!storedOrder) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    if (storedOrder.confirmed) {
      res.json({ ok: true, alreadyConfirmed: true });
      return;
    }

    const nowIso = new Date().toISOString();
    const errorCode =
      typeof body.error_code === 'string' ? body.error_code.slice(0, 64) : 'PAYMENT_FAILED';
    const errorDescription =
      typeof body.error_description === 'string'
        ? body.error_description.slice(0, 300)
        : 'Payment could not be completed.';

    storeDb.upsertOrder({
      ...storedOrder,
      paymentStatus: 'FAILED',
      confirmed: false,
      updatedAt: nowIso,
    });

    const txId = /^pay_[A-Za-z0-9]{6,48}$/.test(razorpayPaymentId)
      ? razorpayPaymentId
      : `fail_${storedOrder.razorpayOrderId ?? storedOrder.merchantOrderId}_${Date.now()}`;

    storeDb.upsertTransaction({
      id: txId,
      merchantOrderId: storedOrder.merchantOrderId,
      orderNumber: storedOrder.orderNumber,
      razorpayOrderId: storedOrder.razorpayOrderId ?? razorpayOrderId,
      razorpayPaymentId: /^pay_[A-Za-z0-9]{6,48}$/.test(razorpayPaymentId)
        ? razorpayPaymentId
        : undefined,
      gateway: 'razorpay',
      amountPaise: storedOrder.amountPaise,
      currency: 'INR',
      status: 'failed',
      method: 'failed',
      methodDetail: 'Failed Attempt',
      signatureVerified: false,
      captured: false,
      errorCode,
      errorDescription,
      environment: getRazorpayConfig().mode,
      customerName: storedOrder.customer.fullName,
      customerEmail: storedOrder.customer.email,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    res.json({ ok: true, paymentStatus: 'FAILED' });
  });

  // Authoritative Razorpay Order Status Poll (resolves pending UPI / NetBanking captures)
  app.get('/api/payments/razorpay/status/:merchantOrderId', async (req: Request, res: Response) => {
    const merchantOrderId = String(req.params.merchantOrderId ?? '').trim();
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(merchantOrderId)) {
      res.status(400).json({ error: 'Invalid merchantOrderId.' });
      return;
    }

    const storedOrder = storeDb.getOrderByMerchantId(merchantOrderId);
    if (!storedOrder) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const rzpBundle = getRzpClient();
    if (
      rzpBundle &&
      storedOrder.razorpayOrderId &&
      !storedOrder.confirmed &&
      storedOrder.paymentStatus !== 'REFUNDED'
    ) {
      try {
        const paymentsResp = (await rzpBundle.client.orders.fetchPayments(
          storedOrder.razorpayOrderId
        )) as unknown as { items?: RazorpayPaymentLike[] };
        const items = Array.isArray(paymentsResp?.items) ? paymentsResp.items : [];
        const capturedPayment = items.find((p) => p.status === 'captured');
        const pendingPayment = items.find(
          (p) => p.status === 'authorized' || p.status === 'created'
        );
        const failedPayment = items.find((p) => p.status === 'failed');
        const target = capturedPayment ?? pendingPayment ?? failedPayment;

        if (target && target.id) {
          const { method, methodDetail } = formatRazorpayMethodDetail(target);
          const nowIso = new Date().toISOString();
          const isCaptured = target.status === 'captured';
          const isFailed = target.status === 'failed';
          const nextPaymentStatus = isCaptured
            ? 'PAID'
            : isFailed
              ? 'FAILED'
              : 'PENDING';

          storeDb.upsertTransaction({
            id: target.id,
            merchantOrderId: storedOrder.merchantOrderId,
            orderNumber: storedOrder.orderNumber,
            razorpayOrderId: storedOrder.razorpayOrderId,
            razorpayPaymentId: target.id,
            gateway: 'razorpay',
            amountPaise: storedOrder.amountPaise,
            currency: 'INR',
            status: target.status ?? 'pending',
            method,
            methodDetail,
            signatureVerified: isCaptured,
            captured: isCaptured,
            errorCode: target.error_code ?? undefined,
            errorDescription: target.error_description ?? undefined,
            environment: rzpBundle.cfg.mode,
            customerName: storedOrder.customer.fullName,
            customerEmail: storedOrder.customer.email,
            createdAt: nowIso,
            updatedAt: nowIso,
          });

          storeDb.upsertOrder({
            ...storedOrder,
            paymentMethod: 'razorpay',
            paymentStatus: nextPaymentStatus,
            confirmed: isCaptured,
            environment: rzpBundle.cfg.mode,
            razorpayPaymentId: target.id,
            paymentGatewayMethod: methodDetail,
            updatedAt: nowIso,
          });
        }
      } catch {
        // Return latest DB state if Razorpay network fetch temporarily fails
      }
    }

    const latestOrder = storeDb.getOrderByMerchantId(merchantOrderId)!;
    const latestTx = storeDb.getLatestTransactionByMerchantOrderId(merchantOrderId);

    res.json({
      ok: true,
      confirmed: latestOrder.confirmed,
      paymentStatus: latestOrder.paymentStatus,
      merchantOrderId: latestOrder.merchantOrderId,
      orderNumber: latestOrder.orderNumber,
      razorpayOrderId: latestOrder.razorpayOrderId,
      razorpayPaymentId: latestOrder.razorpayPaymentId,
      method: latestTx?.method,
      methodDetail: latestOrder.paymentGatewayMethod ?? latestTx?.methodDetail,
      refundId: latestOrder.refundId,
      refundStatus: latestOrder.refundStatus,
      refundedAmount: latestOrder.refundedPaise > 0 ? latestOrder.refundedPaise / 100 : undefined,
      mode: latestOrder.environment ?? getRazorpayConfig().mode,
      amount: Math.round(latestOrder.amountPaise) / 100,
    });
  });

  // Razorpay Server-to-Server Webhook Handler (HMAC-SHA256 Verified + Idempotent)
  app.post('/api/payments/razorpay/webhook', (req: Request, res: Response) => {
    const cfg = getRazorpayConfig();
    if (!cfg.webhookConfigured) {
      res.status(503).send('Razorpay webhook secret not configured');
      return;
    }

    const signature = req.get('x-razorpay-signature') ?? '';
    const eventId = req.get('x-razorpay-event-id') ?? '';
    const rawBody = (req as RequestWithRawBody).rawBody ?? '';

    if (!signature || !rawBody) {
      res.status(400).send('Missing webhook signature or payload');
      return;
    }

    const isValid = validateWebhookSignature(rawBody, signature, cfg.webhookSecret);
    if (!isValid) {
      res.status(401).send('Invalid Razorpay webhook signature');
      return;
    }

    if (eventId && storeDb.hasProcessedWebhookEvent(eventId)) {
      res.status(200).json({ ok: true, duplicate: true });
      return;
    }

    const payload = (req.body ?? {}) as {
      event?: string;
      payload?: {
        payment?: { entity?: RazorpayPaymentLike };
        order?: { entity?: { id?: string; receipt?: string; amount_paid?: number } };
        refund?: {
          entity?: {
            id?: string;
            payment_id?: string;
            amount?: number;
            currency?: string;
            status?: string;
          };
        };
      };
    };

    const eventType = payload.event ?? '';
    const paymentEntity = payload.payload?.payment?.entity;
    const orderEntity = payload.payload?.order?.entity;
    const refundEntity = payload.payload?.refund?.entity;

    const rzpOrderId = paymentEntity?.order_id ?? orderEntity?.id ?? '';
    const rzpPaymentId = paymentEntity?.id ?? refundEntity?.payment_id ?? '';
    const nowIso = new Date().toISOString();

    const matchedOrder =
      (rzpOrderId ? storeDb.getOrderByRazorpayOrderId(rzpOrderId) : null) ??
      (orderEntity?.receipt ? storeDb.getOrderByMerchantId(orderEntity.receipt) : null);

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      if (matchedOrder && paymentEntity?.id) {
        const { method, methodDetail } = formatRazorpayMethodDetail(paymentEntity);
        const amountOk =
          !paymentEntity.amount || Number(paymentEntity.amount) === matchedOrder.amountPaise;

        if (amountOk) {
          storeDb.upsertTransaction({
            id: paymentEntity.id,
            merchantOrderId: matchedOrder.merchantOrderId,
            orderNumber: matchedOrder.orderNumber,
            razorpayOrderId: rzpOrderId || matchedOrder.razorpayOrderId || '',
            razorpayPaymentId: paymentEntity.id,
            gateway: 'razorpay',
            amountPaise: matchedOrder.amountPaise,
            currency: 'INR',
            status: 'captured',
            method,
            methodDetail,
            signatureVerified: true,
            captured: true,
            environment: cfg.mode,
            customerName: matchedOrder.customer.fullName,
            customerEmail: matchedOrder.customer.email,
            createdAt: nowIso,
            updatedAt: nowIso,
          });

          storeDb.upsertOrder({
            ...matchedOrder,
            paymentMethod: 'razorpay',
            paymentStatus: 'PAID',
            confirmed: true,
            environment: cfg.mode,
            razorpayPaymentId: paymentEntity.id,
            paymentGatewayMethod: methodDetail,
            updatedAt: nowIso,
          });
        }
      }
    } else if (eventType === 'payment.authorized') {
      if (matchedOrder && paymentEntity?.id && !matchedOrder.confirmed) {
        const { method, methodDetail } = formatRazorpayMethodDetail(paymentEntity);
        storeDb.upsertTransaction({
          id: paymentEntity.id,
          merchantOrderId: matchedOrder.merchantOrderId,
          orderNumber: matchedOrder.orderNumber,
          razorpayOrderId: rzpOrderId || matchedOrder.razorpayOrderId || '',
          razorpayPaymentId: paymentEntity.id,
          gateway: 'razorpay',
          amountPaise: matchedOrder.amountPaise,
          currency: 'INR',
          status: 'authorized',
          method,
          methodDetail,
          signatureVerified: true,
          captured: false,
          environment: cfg.mode,
          customerName: matchedOrder.customer.fullName,
          customerEmail: matchedOrder.customer.email,
          createdAt: nowIso,
          updatedAt: nowIso,
        });

        storeDb.upsertOrder({
          ...matchedOrder,
          paymentStatus: 'PENDING',
          confirmed: false,
          razorpayPaymentId: paymentEntity.id,
          paymentGatewayMethod: methodDetail,
          updatedAt: nowIso,
        });
      }
    } else if (eventType === 'payment.failed') {
      if (matchedOrder && paymentEntity?.id && !matchedOrder.confirmed) {
        const { method, methodDetail } = formatRazorpayMethodDetail(paymentEntity);
        storeDb.upsertTransaction({
          id: paymentEntity.id,
          merchantOrderId: matchedOrder.merchantOrderId,
          orderNumber: matchedOrder.orderNumber,
          razorpayOrderId: rzpOrderId || matchedOrder.razorpayOrderId || '',
          razorpayPaymentId: paymentEntity.id,
          gateway: 'razorpay',
          amountPaise: matchedOrder.amountPaise,
          currency: 'INR',
          status: 'failed',
          method,
          methodDetail,
          signatureVerified: false,
          captured: false,
          errorCode: paymentEntity.error_code ?? 'PAYMENT_FAILED',
          errorDescription:
            paymentEntity.error_description ?? 'Payment failed at gateway.',
          environment: cfg.mode,
          customerName: matchedOrder.customer.fullName,
          customerEmail: matchedOrder.customer.email,
          createdAt: nowIso,
          updatedAt: nowIso,
        });

        storeDb.upsertOrder({
          ...matchedOrder,
          paymentStatus: 'FAILED',
          confirmed: false,
          updatedAt: nowIso,
        });
      }
    } else if (
      eventType === 'refund.created' ||
      eventType === 'refund.processed' ||
      eventType === 'refund.failed'
    ) {
      if (refundEntity?.id && refundEntity.payment_id) {
        const tx = storeDb.getTransactionByPaymentId(refundEntity.payment_id);
        const orderTarget = tx
          ? storeDb.getOrderByMerchantId(tx.merchantOrderId)
          : matchedOrder;
        if (orderTarget) {
          storeDb.recordRefund({
            refundId: refundEntity.id,
            merchantOrderId: orderTarget.merchantOrderId,
            razorpayPaymentId: refundEntity.payment_id,
            amountPaise: Number(refundEntity.amount ?? orderTarget.amountPaise),
            currency: refundEntity.currency ?? 'INR',
            status: refundEntity.status ?? (eventType === 'refund.failed' ? 'failed' : 'processed'),
            reason: `Webhook ${eventType}`,
            adminEmail: 'razorpay-webhook',
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }
      }
    }

    if (eventId) {
      storeDb.recordWebhookEvent({
        eventId,
        eventType,
        razorpayOrderId: rzpOrderId || undefined,
        razorpayPaymentId: rzpPaymentId || undefined,
      });
    }

    res.status(200).json({ ok: true });
  });

  // Admin-Authorized Transactions Audit Feed
  app.get('/api/admin/transactions', async (req: Request, res: Response) => {
    const admin = await verifyAdmin(req, res);
    if (!admin) return;
    const transactions = storeDb.listTransactions(150);
    res.json({ ok: true, transactions });
  });

  // Admin-Authorized Razorpay Refund Endpoint
  app.post('/api/payments/razorpay/refund', async (req: Request, res: Response) => {
    const admin = await verifyAdmin(req, res);
    if (!admin) return;

    const body = (req.body ?? {}) as {
      merchantOrderId?: unknown;
      razorpayPaymentId?: unknown;
      amountInr?: unknown;
      reason?: unknown;
    };

    const merchantOrderId =
      typeof body.merchantOrderId === 'string' ? body.merchantOrderId.trim() : '';
    const requestedPaymentId =
      typeof body.razorpayPaymentId === 'string' ? body.razorpayPaymentId.trim() : '';
    const reason =
      typeof body.reason === 'string' && body.reason.trim()
        ? body.reason.trim().slice(0, 200)
        : 'Admin-authorized refund from Jaipur Operations Console';

    const storedOrder = merchantOrderId
      ? storeDb.getOrderByMerchantId(merchantOrderId)
      : null;
    const tx =
      (requestedPaymentId ? storeDb.getTransactionByPaymentId(requestedPaymentId) : null) ??
      (merchantOrderId ? storeDb.getLatestTransactionByMerchantOrderId(merchantOrderId) : null);

    const paymentId = requestedPaymentId || tx?.razorpayPaymentId || storedOrder?.razorpayPaymentId || '';
    if (!/^pay_[A-Za-z0-9]{6,48}$/.test(paymentId)) {
      res.status(400).json({
        error: 'A captured Razorpay payment ID (pay_...) is required to issue a refund.',
      });
      return;
    }

    const totalPaise = storedOrder?.amountPaise ?? tx?.amountPaise ?? 0;
    const alreadyRefundedPaise = Math.max(
      storedOrder?.refundedPaise ?? 0,
      tx?.refundAmountPaise ?? 0
    );
    const remainingPaise = Math.max(0, totalPaise - alreadyRefundedPaise);

    if (totalPaise <= 0 || remainingPaise <= 0) {
      res.status(409).json({
        error: 'This payment has already been fully refunded.',
      });
      return;
    }

    const requestedPaise =
      typeof body.amountInr === 'number' && Number.isFinite(body.amountInr) && body.amountInr > 0
        ? Math.round(body.amountInr * 100)
        : remainingPaise;

    if (requestedPaise < 100 || requestedPaise > remainingPaise) {
      res.status(400).json({
        error: `Refund amount must be between ₹1.00 and remaining ₹${(remainingPaise / 100).toFixed(2)}.`,
      });
      return;
    }

    const rzpBundle = getRzpClient();
    if (!rzpBundle) {
      res.status(503).json({
        error: 'Razorpay credentials are not configured on the server.',
      });
      return;
    }

    try {
      const refund = (await rzpBundle.client.payments.refund(paymentId, {
        amount: requestedPaise,
        speed: 'normal',
        notes: {
          merchantOrderId: storedOrder?.merchantOrderId ?? tx?.merchantOrderId ?? merchantOrderId,
          reason,
          authorizedBy: admin.email,
        },
      })) as unknown as {
        id: string;
        payment_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
      };

      const nowIso = new Date().toISOString();
      const targetMerchantId =
        storedOrder?.merchantOrderId ?? tx?.merchantOrderId ?? merchantOrderId;
      const refundAmountPaise = Number(refund.amount ?? requestedPaise);
      const refundStatus = refund.status ?? 'processed';

      const summary = storeDb.recordRefund({
        refundId: refund.id,
        merchantOrderId: targetMerchantId,
        razorpayPaymentId: paymentId,
        amountPaise: refundAmountPaise,
        currency: refund.currency ?? 'INR',
        status: refundStatus,
        reason,
        adminEmail: admin.email,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      res.json({
        ok: true,
        refundId: refund.id,
        razorpayPaymentId: paymentId,
        merchantOrderId: targetMerchantId,
        refundStatus,
        refundAmountInr: refundAmountPaise / 100,
        totalRefundedInr: summary.totalRefundedPaise / 100,
        paymentStatus: summary.nextPaymentStatus,
      });
    } catch (err) {
      const message =
        err && typeof err === 'object' && 'error' in err
          ? String(
              (err as { error?: { description?: string } }).error?.description ??
                'Razorpay rejected the refund request.'
            )
          : 'Unable to process refund with Razorpay right now.';
      res.status(502).json({ error: message });
    }
  });

  // =========================================================================
  // SHIPROCKET LOGISTICS INTEGRATION (Demo Mode: Serviceability + Demo Tracking)
  // =========================================================================

  const handleShiprocketServiceability = async (req: Request, res: Response) => {
    const source = req.method === 'POST' ? (req.body ?? {}) : req.query;
    const rawPin = String(
      (source as Record<string, unknown>).deliveryPostcode ??
        (source as Record<string, unknown>).pinCode ??
        (source as Record<string, unknown>).pincode ??
        ''
    ).trim();
    const rawPickup = String(
      (source as Record<string, unknown>).pickupPostcode ?? ''
    ).trim();
    const rawWeight = Number(
      (source as Record<string, unknown>).weightKg ??
        (source as Record<string, unknown>).weight ??
        0.5
    );
    const rawMode = String(
      (source as Record<string, unknown>).paymentMode ?? 'both'
    )
      .trim()
      .toLowerCase();

    if (!/^[1-9]\d{5}$/.test(rawPin)) {
      res.status(400).json({
        ok: false,
        demoMode: true,
        error: 'Enter a valid 6-digit Indian delivery PIN code (cannot start with 0).',
      });
      return;
    }

    if (rawPickup && !/^[1-9]\d{5}$/.test(rawPickup)) {
      res.status(400).json({
        ok: false,
        demoMode: true,
        error: 'Pickup PIN code must be a valid 6-digit Indian PIN code.',
      });
      return;
    }

    const paymentMode: 'prepaid' | 'cod' | 'both' =
      rawMode === 'prepaid' || rawMode === 'cod' ? rawMode : 'both';

    try {
      const result = await shiprocket.checkServiceability({
        deliveryPostcode: rawPin,
        pickupPostcode: rawPickup || undefined,
        weightKg: Number.isFinite(rawWeight) ? rawWeight : 0.5,
        paymentMode,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof ShiprocketApiError) {
        res.status(err.statusCode).json({
          ok: false,
          demoMode: true,
          source: 'shiprocket_api',
          error: err.message,
        });
        return;
      }
      res.status(502).json({
        ok: false,
        demoMode: true,
        source: 'shiprocket_api',
        error: 'Unable to check Shiprocket courier serviceability right now.',
      });
    }
  };

  app.get('/api/shipping/shiprocket/serviceability', handleShiprocketServiceability);
  app.post('/api/shipping/shiprocket/serviceability', handleShiprocketServiceability);

  // Simulated Demo Shipment Tracking Preview (No real Shiprocket shipment/AWB created)
  app.get('/api/shipping/shiprocket/demo-tracking/:identifier', (req: Request, res: Response) => {
    const identifier = String(req.params.identifier ?? '').trim();
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(identifier)) {
      res.status(400).json({ error: 'Invalid order or demo AWB identifier.' });
      return;
    }

    const existingDemo =
      storeDb.getDemoShipmentByMerchantOrderId(identifier) ??
      storeDb.getDemoShipmentByAwb(identifier);

    if (existingDemo) {
      res.json({
        ok: true,
        tracking: formatDemoShipmentTracking(existingDemo),
      });
      return;
    }

    const existingOrder = storeDb.getOrderByMerchantId(identifier);
    if (existingOrder) {
      const generated = generateDefaultDemoShipment(
        existingOrder,
        getShiprocketConfig().pickupPostcode
      );
      res.json({
        ok: true,
        tracking: formatDemoShipmentTracking(generated),
      });
      return;
    }

    res.status(404).json({
      error: `No order or demo shipment found for "${identifier}".`,
    });
  });

  // Admin Shipping Dashboard Overview (Auth Status + Demo Shipments)
  app.get('/api/admin/shipping/overview', async (req: Request, res: Response) => {
    const admin = await verifyAdmin(req, res);
    if (!admin) return;

    const telemetry = shiprocket.getAuthTelemetry();
    const recentOrders = storeDb.listOrders(100);
    const demoRows = storeDb.listDemoShipments(100);
    const demoByMerchant = new Map(demoRows.map((d) => [d.merchantOrderId, d]));

    const orders = recentOrders.map((ord) => {
      const existingDemo = demoByMerchant.get(ord.merchantOrderId);
      return {
        merchantOrderId: ord.merchantOrderId,
        orderNumber: ord.orderNumber,
        customerName: ord.customer.fullName?.trim() || 'Patron',
        destinationCity: ord.customer.city?.trim() || 'Jaipur',
        destinationPostcode: ord.customer.pinCode?.trim() || '302003',
        paymentMethod: ord.paymentMethod,
        paymentStatus: ord.paymentStatus,
        amountInr: Math.round(ord.amountPaise) / 100,
        createdAt: ord.createdAt,
        demoShipment: existingDemo ? formatDemoShipmentTracking(existingDemo) : null,
      };
    });

    res.json({
      ok: true,
      ...telemetry,
      orders,
    });
  });

  // Admin-Only Live Shiprocket API Authentication & Token Refresh Test
  app.post('/api/admin/shipping/test-auth', async (req: Request, res: Response) => {
    const admin = await verifyAdmin(req, res);
    if (!admin) return;

    try {
      const authResult = await shiprocket.authenticate(true);
      res.json({
        ok: true,
        authenticated: true,
        demoMode: true,
        noWalletDeduction: true,
        tokenExpiresAt: authResult.expiresAt,
        refreshedAt: authResult.refreshedAt,
        message:
          'Shiprocket API authentication succeeded and bearer token refreshed on server.',
      });
    } catch (err) {
      if (err instanceof ShiprocketApiError) {
        res.status(err.statusCode).json({
          ok: false,
          authenticated: false,
          demoMode: true,
          error: err.message,
        });
        return;
      }
      res.status(502).json({
        ok: false,
        authenticated: false,
        demoMode: true,
        error: 'Unable to authenticate with Shiprocket API.',
      });
    }
  });

  // Admin-Only Demo Shipment Simulator (Strictly local SQLite; zero Shiprocket order/pickup/wallet calls)
  app.post('/api/admin/shipping/demo-shipment', async (req: Request, res: Response) => {
    const admin = await verifyAdmin(req, res);
    if (!admin) return;

    const body = (req.body ?? {}) as {
      merchantOrderId?: unknown;
      orderNumber?: unknown;
      courierName?: unknown;
      courierCompanyId?: unknown;
      stage?: unknown;
      destinationCity?: unknown;
      destinationPostcode?: unknown;
      shippingChargeEstimate?: unknown;
      estimatedDeliveryDate?: unknown;
    };

    const merchantOrderId =
      typeof body.merchantOrderId === 'string' ? body.merchantOrderId.trim() : '';
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(merchantOrderId)) {
      res.status(400).json({ error: 'Valid merchantOrderId is required.' });
      return;
    }

    const rawStage = typeof body.stage === 'string' ? body.stage.trim() : 'MANIFESTED';
    const validStages: DemoShipmentStage[] = [
      'MANIFESTED',
      'PICKED_UP',
      'IN_TRANSIT',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
    ];
    if (!validStages.includes(rawStage as DemoShipmentStage)) {
      res.status(400).json({ error: 'Invalid demo shipment stage.' });
      return;
    }
    const stage = rawStage as DemoShipmentStage;

    const existingOrder = storeDb.getOrderByMerchantId(merchantOrderId);
    const existingDemo = storeDb.getDemoShipmentByMerchantOrderId(merchantOrderId);
    const pickupPostcode = getShiprocketConfig().pickupPostcode;

    const destinationCity =
      typeof body.destinationCity === 'string' && body.destinationCity.trim()
        ? body.destinationCity.trim().slice(0, 80)
        : existingDemo?.destinationCity ??
          existingOrder?.customer.city?.trim() ??
          'Jaipur';

    const rawPin =
      typeof body.destinationPostcode === 'string' &&
      /^\d{6}$/.test(body.destinationPostcode.trim())
        ? body.destinationPostcode.trim()
        : existingDemo?.destinationPostcode ??
          existingOrder?.customer.pinCode?.trim() ??
          '302003';

    const courierName =
      typeof body.courierName === 'string' && body.courierName.trim()
        ? body.courierName.trim().slice(0, 100)
        : existingDemo?.courierName ?? 'Delhivery Surface (Demo Preview)';

    const courierCompanyId =
      typeof body.courierCompanyId === 'number' && Number.isFinite(body.courierCompanyId)
        ? Math.floor(body.courierCompanyId)
        : existingDemo?.courierCompanyId;

    const shippingChargeEstimate =
      typeof body.shippingChargeEstimate === 'number' &&
      Number.isFinite(body.shippingChargeEstimate) &&
      body.shippingChargeEstimate >= 0
        ? Math.round(body.shippingChargeEstimate * 100) / 100
        : existingDemo?.shippingChargeEstimate;

    const defaultEdd = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toLocaleDateString(
      'en-IN',
      { day: '2-digit', month: 'short', year: 'numeric' }
    );
    const estimatedDeliveryDate =
      typeof body.estimatedDeliveryDate === 'string' && body.estimatedDeliveryDate.trim()
        ? body.estimatedDeliveryDate.trim().slice(0, 80)
        : existingDemo?.estimatedDeliveryDate || defaultEdd;

    const cleanNum =
      merchantOrderId.replace(/\D/g, '').slice(-8) ||
      String(Date.now()).slice(-8);
    const awbCode = existingDemo?.awbCode ?? `DEMO-SR-${cleanNum}`;
    const nowIso = new Date().toISOString();
    const baseTimeIso = existingDemo?.createdAt ?? existingOrder?.createdAt ?? nowIso;

    const saved = storeDb.upsertDemoShipment({
      merchantOrderId,
      orderNumber:
        (typeof body.orderNumber === 'string' && body.orderNumber.trim().slice(0, 24)) ||
        existingDemo?.orderNumber ||
        existingOrder?.orderNumber,
      awbCode,
      courierCompanyId,
      courierName,
      stage,
      pickupPostcode,
      destinationCity,
      destinationPostcode: rawPin,
      estimatedDeliveryDate,
      shippingChargeEstimate,
      activities: buildDemoActivitiesForStage({
        stage,
        pickupPostcode,
        destinationCity,
        destinationPostcode: rawPin,
        courierName,
        baseTimeIso,
      }),
      createdAt: baseTimeIso,
      updatedAt: nowIso,
    });

    res.json({
      ok: true,
      demoMode: true,
      noWalletDeduction: true,
      tracking: formatDemoShipmentTracking(saved),
    });
  });

  // =========================================================================
  // REAL-TIME ORDER STATUS TRACKING (Supports Razorpay, COD, & Legacy Cashfree)
  // =========================================================================
  app.get('/api/orders/:merchantOrderId/status', async (req: Request, res: Response) => {
    const merchantOrderId = String(req.params.merchantOrderId ?? '').trim();
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(merchantOrderId)) {
      res.status(400).json({ error: 'Invalid Merchant Order ID format.' });
      return;
    }

    const existing = storeDb.getOrderByMerchantId(merchantOrderId);
    const cfWebhookState = verifiedCashfreeWebhookOrders.get(merchantOrderId);
    let note: string | undefined;

    // Live sync with Razorpay when the order uses Razorpay and is still awaiting capture
    const rzpBundle = getRzpClient();
    if (
      rzpBundle &&
      existing &&
      existing.paymentMethod === 'razorpay' &&
      existing.razorpayOrderId &&
      !existing.confirmed &&
      existing.paymentStatus !== 'REFUNDED'
    ) {
      try {
        const paymentsResp = (await rzpBundle.client.orders.fetchPayments(
          existing.razorpayOrderId
        )) as unknown as { items?: RazorpayPaymentLike[] };
        const items = Array.isArray(paymentsResp?.items) ? paymentsResp.items : [];
        const target =
          items.find((p) => p.status === 'captured') ??
          items.find((p) => p.status === 'authorized' || p.status === 'created') ??
          items.find((p) => p.status === 'failed');

        if (target?.id) {
          const { method, methodDetail } = formatRazorpayMethodDetail(target);
          const nowIso = new Date().toISOString();
          const isCaptured = target.status === 'captured';
          const isFailed = target.status === 'failed';
          const nextStatus = isCaptured ? 'PAID' : isFailed ? 'FAILED' : 'PENDING';

          storeDb.upsertTransaction({
            id: target.id,
            merchantOrderId: existing.merchantOrderId,
            orderNumber: existing.orderNumber,
            razorpayOrderId: existing.razorpayOrderId,
            razorpayPaymentId: target.id,
            gateway: 'razorpay',
            amountPaise: existing.amountPaise,
            currency: 'INR',
            status: target.status ?? 'pending',
            method,
            methodDetail,
            signatureVerified: isCaptured,
            captured: isCaptured,
            errorCode: target.error_code ?? undefined,
            errorDescription: target.error_description ?? undefined,
            environment: rzpBundle.cfg.mode,
            customerName: existing.customer.fullName,
            customerEmail: existing.customer.email,
            createdAt: nowIso,
            updatedAt: nowIso,
          });

          const updated = storeDb.upsertOrder({
            ...existing,
            paymentMethod: 'razorpay',
            paymentStatus: nextStatus,
            confirmed: isCaptured,
            environment: rzpBundle.cfg.mode,
            razorpayPaymentId: target.id,
            paymentGatewayMethod: methodDetail,
            updatedAt: nowIso,
          });
          res.json({
            ok: true,
            tracking: toTrackingResponse(
              updated,
              `Live status synced with Razorpay (${rzpBundle.cfg.mode})`
            ),
          });
          return;
        }
      } catch {
        note = 'Showing latest recorded status while Razorpay sync retries.';
      }
    }

    // Legacy Cashfree live sync for historical Cashfree orders
    const cfCfg = getCashfreeConfig();
    if (cfCfg.configured && existing?.paymentMethod === 'cashfree') {
      try {
        const cfResponse = await fetch(
          `${cfCfg.baseUrl}/orders/${encodeURIComponent(merchantOrderId)}`,
          {
            method: 'GET',
            headers: {
              'x-api-version': CASHFREE_API_VERSION,
              'x-client-id': cfCfg.appId,
              'x-client-secret': cfCfg.secretKey,
            },
          }
        );

        if (cfResponse.ok) {
          const cfData = (await cfResponse.json().catch(() => ({}))) as {
            cf_order_id?: string | number;
            order_id?: string;
            order_status?: string;
            order_amount?: number;
          };
          const liveStatus = cfData.order_status ?? cfWebhookState?.status ?? 'ACTIVE';
          const updated = storeDb.upsertOrder({
            ...existing,
            merchantOrderId: cfData.order_id ?? merchantOrderId,
            paymentMethod: liveStatus === 'PAID' ? 'cashfree' : existing.paymentMethod,
            paymentStatus: liveStatus,
            confirmed: liveStatus === 'PAID',
            cfOrderId: cfData.cf_order_id ? String(cfData.cf_order_id) : existing.cfOrderId,
            environment: cfCfg.environment,
            updatedAt: new Date().toISOString(),
          });
          res.json({
            ok: true,
            tracking: toTrackingResponse(
              updated,
              `Live status fetched from Cashfree (${cfCfg.environment})`
            ),
          });
          return;
        }
      } catch {
        note = 'Showing latest recorded status while gateway verification retries.';
      }
    }

    if (existing) {
      res.json({
        ok: true,
        tracking: toTrackingResponse(existing, note),
      });
      return;
    }

    if (cfWebhookState) {
      const nowIso = new Date().toISOString();
      const recovered = storeDb.upsertOrder({
        merchantOrderId,
        paymentMethod: 'cashfree',
        paymentStatus: cfWebhookState.status,
        confirmed: cfWebhookState.status === 'PAID',
        cfOrderId: cfWebhookState.cfOrderId,
        environment: cfCfg.environment,
        amountPaise: 0,
        currency: 'INR',
        items: [],
        customer: {},
        refundedPaise: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      res.json({
        ok: true,
        tracking: toTrackingResponse(recovered),
      });
      return;
    }

    res.status(404).json({
      error: `No order found with Merchant Order ID "${merchantOrderId}".`,
    });
  });

  // =========================================================================
  // LEGACY CASHFREE ROUTES (Preserved for existing orders compatibility)
  // =========================================================================
  app.get('/api/payments/cashfree/config', (_req: Request, res: Response) => {
    const cfg = getCashfreeConfig();
    res.json({
      configured: cfg.configured,
      environment: cfg.environment,
    });
  });

  app.post('/api/payments/cashfree/create-order', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      existingMerchantOrderId?: unknown;
      orderNumber?: unknown;
      items?: RequestedCartItemInput[];
      promoCode?: unknown;
      customer?: Partial<CheckoutFormState>;
    };

    const resolvedItems = resolveCartItemsFromCatalog(
      Array.isArray(body.items) ? body.items : [],
      CATALOG_PRODUCTS
    );

    if (resolvedItems.length === 0) {
      res.status(400).json({ error: 'Your cart contains no valid items.' });
      return;
    }

    const promoCode = typeof body.promoCode === 'string' ? body.promoCode.slice(0, 32) : '';
    const totals = calculateCartTotals(resolvedItems, promoCode);
    if (totals.total <= 0) {
      res.status(400).json({ error: 'Order payable amount must be greater than zero.' });
      return;
    }

    const rawCustomer = body.customer ?? {};
    const customerForm: CheckoutFormState = {
      fullName: typeof rawCustomer.fullName === 'string' ? rawCustomer.fullName : '',
      email: typeof rawCustomer.email === 'string' ? rawCustomer.email : '',
      phone: typeof rawCustomer.phone === 'string' ? rawCustomer.phone : '',
      address: typeof rawCustomer.address === 'string' ? rawCustomer.address : '',
      city: typeof rawCustomer.city === 'string' ? rawCustomer.city : '',
      state: typeof rawCustomer.state === 'string' ? rawCustomer.state : '',
      pinCode: typeof rawCustomer.pinCode === 'string' ? rawCustomer.pinCode : '',
      paymentMethod: 'cashfree',
    };

    const validation = validateCheckoutForm(customerForm);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please check your shipping and contact details.',
        fieldErrors: validation.errors,
      });
      return;
    }

    const cfg = getCashfreeConfig();
    if (!cfg.configured) {
      res.status(503).json({
        configured: false,
        environment: cfg.environment,
        error: 'Cashfree credentials are not configured. Please use Razorpay or Cash on Delivery.',
      });
      return;
    }

    const requestedExistingId =
      typeof body.existingMerchantOrderId === 'string' &&
      /^[A-Za-z0-9_-]{4,48}$/.test(body.existingMerchantOrderId.trim())
        ? body.existingMerchantOrderId.trim()
        : null;

    const merchantOrderId =
      requestedExistingId ?? `AJ_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const cleanPhone = customerForm.phone.replace(/\D/g, '').slice(-10);
    const cleanEmail = customerForm.email.trim().toLowerCase();
    const customerId = `cust_${crypto
      .createHash('sha256')
      .update(`${cleanEmail}:${cleanPhone}`)
      .digest('hex')
      .slice(0, 12)}`;
    const origin = resolvePublicOrigin(req);

    try {
      const cfResponse = await fetch(`${cfg.baseUrl}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-version': CASHFREE_API_VERSION,
          'x-client-id': cfg.appId,
          'x-client-secret': cfg.secretKey,
        },
        body: JSON.stringify({
          order_id: merchantOrderId,
          order_amount: Number(totals.total.toFixed(2)),
          order_currency: 'INR',
          customer_details: {
            customer_id: customerId,
            customer_name: customerForm.fullName.trim().slice(0, 80),
            customer_email: cleanEmail,
            customer_phone: cleanPhone,
          },
          order_meta: {
            return_url: `${origin}/?cf_order_id={order_id}`,
            notify_url: `${origin}/api/payments/cashfree/webhook`,
          },
          order_note: 'Akshat Jyoti Heritage Crafts Order',
        }),
      });

      const cfData = (await cfResponse.json().catch(() => ({}))) as {
        cf_order_id?: string | number;
        order_id?: string;
        order_status?: string;
        payment_session_id?: string;
        message?: string;
      };

      if (!cfResponse.ok || !cfData.payment_session_id) {
        res.status(502).json({
          configured: true,
          environment: cfg.environment,
          error: cfData.message ?? 'Cashfree gateway rejected the order session request.',
        });
        return;
      }

      const finalOrderId = cfData.order_id ?? merchantOrderId;
      const cfOrderId = cfData.cf_order_id ? String(cfData.cf_order_id) : undefined;
      const existingOrder = storeDb.getOrderByMerchantId(finalOrderId);
      const nowIso = new Date().toISOString();

      storeDb.upsertOrder({
        merchantOrderId: finalOrderId,
        orderNumber:
          existingOrder?.orderNumber ??
          (typeof body.orderNumber === 'string' ? body.orderNumber.slice(0, 24) : undefined),
        paymentMethod: 'cashfree',
        paymentStatus: cfData.order_status ?? 'ACTIVE',
        confirmed: false,
        cfOrderId,
        environment: cfg.environment,
        amountPaise: Math.round(totals.total * 100),
        currency: 'INR',
        promoCode,
        items: resolvedItems,
        customer: customerForm,
        refundedPaise: 0,
        createdAt: existingOrder?.createdAt ?? nowIso,
        updatedAt: nowIso,
      });

      res.json({
        configured: true,
        environment: cfg.environment,
        orderId: finalOrderId,
        cfOrderId,
        paymentSessionId: cfData.payment_session_id,
        orderAmount: totals.total,
      });
    } catch {
      res.status(502).json({
        configured: true,
        environment: cfg.environment,
        error: 'Unable to connect to Cashfree Payment Gateway.',
      });
    }
  });

  app.get('/api/payments/cashfree/verify/:orderId', async (req: Request, res: Response) => {
    const orderId = String(req.params.orderId ?? '');
    if (!/^[A-Za-z0-9_-]{6,48}$/.test(orderId)) {
      res.status(400).json({ error: 'Invalid Cashfree order identifier.' });
      return;
    }

    const cfg = getCashfreeConfig();
    if (!cfg.configured) {
      res.status(503).json({ error: 'Cashfree credentials are not configured on the server.' });
      return;
    }

    try {
      const cfResponse = await fetch(
        `${cfg.baseUrl}/orders/${encodeURIComponent(orderId)}`,
        {
          method: 'GET',
          headers: {
            'x-api-version': CASHFREE_API_VERSION,
            'x-client-id': cfg.appId,
            'x-client-secret': cfg.secretKey,
          },
        }
      );

      const cfData = (await cfResponse.json().catch(() => ({}))) as {
        cf_order_id?: string | number;
        order_id?: string;
        order_status?: string;
        order_amount?: number;
        message?: string;
      };

      if (!cfResponse.ok) {
        res.status(502).json({
          error: cfData.message ?? 'Could not verify Cashfree order status.',
        });
        return;
      }

      const webhookState = verifiedCashfreeWebhookOrders.get(orderId);
      const orderStatus = cfData.order_status ?? webhookState?.status ?? 'ACTIVE';
      const paid = orderStatus === 'PAID';
      const cfOrderId = cfData.cf_order_id
        ? String(cfData.cf_order_id)
        : webhookState?.cfOrderId;

      const existing = storeDb.getOrderByMerchantId(orderId);
      if (existing) {
        storeDb.upsertOrder({
          ...existing,
          paymentMethod: 'cashfree',
          paymentStatus: orderStatus,
          confirmed: paid,
          cfOrderId: cfOrderId ?? existing.cfOrderId,
          environment: cfg.environment,
          updatedAt: new Date().toISOString(),
        });
      }

      res.json({
        ok: true,
        paid,
        orderStatus,
        merchantOrderId: cfData.order_id ?? orderId,
        cfOrderId,
        orderAmount: cfData.order_amount,
        environment: cfg.environment,
      });
    } catch {
      res.status(502).json({ error: 'Failed to contact Cashfree verification service.' });
    }
  });

  app.post('/api/payments/cashfree/webhook', (req: Request, res: Response) => {
    const cfg = getCashfreeConfig();
    if (!cfg.configured) {
      res.status(503).send('Gateway not configured');
      return;
    }

    const signature = req.get('x-webhook-signature') ?? '';
    const timestamp = req.get('x-webhook-timestamp') ?? '';
    const rawBody = (req as RequestWithRawBody).rawBody ?? '';

    if (!signature || !timestamp || !rawBody) {
      res.status(400).send('Missing webhook headers or payload');
      return;
    }

    const tsNum = Number(timestamp);
    if (!Number.isFinite(tsNum) || Math.abs(Date.now() - tsNum) > 300000) {
      res.status(400).send('Stale webhook timestamp');
      return;
    }

    const expected = crypto
      .createHmac('sha256', cfg.secretKey)
      .update(`${timestamp}${rawBody}`)
      .digest('base64');

    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      res.status(401).send('Invalid webhook signature');
      return;
    }

    const payload = (req.body ?? {}) as {
      data?: {
        order?: {
          order_id?: string;
          cf_order_id?: string | number;
          order_status?: string;
        };
      };
    };

    const orderId = payload.data?.order?.order_id;
    const orderStatus = payload.data?.order?.order_status;
    if (orderId && orderStatus) {
      const cfOrderId = payload.data?.order?.cf_order_id
        ? String(payload.data.order.cf_order_id)
        : '';
      verifiedCashfreeWebhookOrders.set(orderId, {
        status: orderStatus,
        cfOrderId,
      });

      const existing = storeDb.getOrderByMerchantId(orderId);
      if (existing) {
        storeDb.upsertOrder({
          ...existing,
          paymentMethod: 'cashfree',
          paymentStatus: orderStatus,
          confirmed: orderStatus === 'PAID',
          cfOrderId: cfOrderId || existing.cfOrderId,
          updatedAt: new Date().toISOString(),
        });
      }
    }

    res.status(200).send('OK');
  });

  // =========================================================================
  // JYOTI AI CONCIERGE, QR AUTHENTICITY & GOOGLE SEARCH CONSOLE SEO
  // =========================================================================

  app.post('/api/ai/jyoti', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      message?: unknown;
      history?: unknown;
    };
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message || message.length > 800) {
      res.status(400).json({
        error: 'Please enter a concise question (1–800 characters) for Jyoti AI.',
      });
      return;
    }

    const rawHistory = Array.isArray(body.history) ? body.history : [];
    const history: JyotiHistoryTurn[] = rawHistory
      .filter(
        (item): item is { role: 'user' | 'assistant'; text: string } =>
          Boolean(item) &&
          typeof item === 'object' &&
          ((item as { role?: unknown }).role === 'user' ||
            (item as { role?: unknown }).role === 'assistant') &&
          typeof (item as { text?: unknown }).text === 'string'
      )
      .slice(-6);

    try {
      const result = await askJyotiAssistant({ message, history });
      res.json({
        ok: true,
        ...result,
      });
    } catch (err) {
      const errObj = err as Error & { statusCode?: number; status?: number };
      const status =
        typeof errObj?.statusCode === 'number'
          ? errObj.statusCode
          : typeof errObj?.status === 'number'
            ? errObj.status
            : 502;
      const sanitizedMsg = sanitizeRazorpayErrorText(
        err instanceof Error ? err.message : 'Unable to reach Jyoti AI right now.'
      );
      res.status(status >= 400 && status < 600 ? status : 502).json({
        ok: false,
        error: sanitizedMsg || 'Unable to process your Jyoti AI request right now.',
      });
    }
  });

  app.get('/api/authenticity/presets', (_req: Request, res: Response) => {
    const records = FEATURED_AUTHENTICITY_SERIALS.map((p) =>
      resolveAuthenticityRecord(p.serialCode, CATALOG_PRODUCTS)
    ).filter(Boolean);
    res.json({
      ok: true,
      records,
    });
  });

  app.get('/api/authenticity/verify/:code', (req: Request, res: Response) => {
    const rawCode = decodeURIComponent(String(req.params.code ?? '')).trim();
    if (!rawCode || rawCode.length > 160) {
      res.status(400).json({
        verified: false,
        error: 'Enter a valid Akshat Jyoti serial number or QR payload.',
      });
      return;
    }

    const certificate = resolveAuthenticityRecord(rawCode, CATALOG_PRODUCTS);
    if (!certificate) {
      res.status(404).json({
        verified: false,
        error: `Serial "${rawCode}" was not found in Akshat Jyoti's Johari Bazaar craft registry. Try AJ-AUTH-JAIPUR-001 or inspect any item's QR label.`,
      });
      return;
    }

    res.json({
      ok: true,
      certificate,
    });
  });

  app.get('/api/seo/status', (req: Request, res: Response) => {
    const publicDir = path.resolve(__dirname, 'public');
    const robotsExists = fs.existsSync(path.join(publicDir, 'robots.txt'));
    const sitemapPath = path.join(publicDir, 'sitemap.xml');
    const sitemapExists = fs.existsSync(sitemapPath);
    let sitemapUrlCount = 0;
    if (sitemapExists) {
      try {
        const xml = fs.readFileSync(sitemapPath, 'utf8');
        sitemapUrlCount = (xml.match(/<url>/g) ?? []).length;
      } catch {
        sitemapUrlCount = 0;
      }
    }

    let htmlContent = '';
    try {
      htmlContent = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
    } catch {
      htmlContent = '';
    }

    const gscToken = (
      process.env.VITE_GOOGLE_SITE_VERIFICATION ??
      process.env.GOOGLE_SITE_VERIFICATION ??
      ''
    ).trim();

    res.json({
      ok: true,
      canonicalUrl: resolvePublicOrigin(req) + '/',
      googleSiteVerificationConfigured: gscToken.length > 0,
      googleSiteVerificationPreview:
        gscToken.length > 8 ? `${gscToken.slice(0, 4)}…${gscToken.slice(-4)}` : gscToken || null,
      robotsTxtPresent: robotsExists,
      sitemapXmlPresent: sitemapExists,
      sitemapUrlCount,
      jsonLdPresent: htmlContent.includes('application/ld+json'),
      openGraphPresent: htmlContent.includes('property="og:title"'),
    });
  });

  // Ensure unmatched /api/* routes ALWAYS return JSON 404 before Vite or SPA HTML catch-all
  app.all('/api/*', (req: Request, res: Response) => {
    res.status(404).json({
      error: `API endpoint not found: ${req.method} ${req.path}`,
    });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    res.status(500).json({ error: 'Internal server error.' });
  });

  return { app, storeDb };
}

async function startServer() {
  const { app } = createApp();
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    let viteMiddleware:
      | ((req: Request, res: Response, next: NextFunction) => void)
      | null = null;
    let viteInitError: Error | null = null;

    const vitePromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            allowedHosts: true,
            ws: {
              server: httpServer,
            },
          },
          appType: 'spa',
        })
      )
      .then((vite) => {
        viteMiddleware = vite.middlewares as unknown as (
          req: Request,
          res: Response,
          next: NextFunction
        ) => void;
        console.log('Vite dev middleware initialized.');
      })
      .catch((err) => {
        viteInitError = err instanceof Error ? err : new Error(String(err));
        console.log('[Vite startup error]', viteInitError.message);
      });

    // Mounted AFTER all /api/* routes so /api/* never waits on or falls into Vite HTML
    app.use(async (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      if (!viteMiddleware && !viteInitError) {
        await vitePromise;
      }
      if (viteInitError) {
        res.status(500).send('Frontend dev server failed to initialize.');
        return;
      }
      if (viteMiddleware) {
        viteMiddleware(req, res, next);
        return;
      }
      next();
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  httpServer.on('error', (err) => {
    console.log('[Server listen error]', err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    const rzpDiag = getRazorpayConfigDiagnostic();
    console.log(`Akshat Jyoti server listening on http://0.0.0.0:${PORT}`, {
      razorpayCode: rzpDiag.code,
      shiprocketConfigured: getShiprocketConfig().configured,
    });
  });
}

const isEntrypoint =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint && process.env.AKSHAT_SKIP_LISTEN !== 'true') {
  void startServer().catch((err) => {
    console.log('[Server startup error]', err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
}

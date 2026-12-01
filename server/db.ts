import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  CartItem,
  CheckoutFormState,
  DemoShipmentStage,
  DemoTrackingActivity,
  NewsletterInterest,
  NewsletterSubscription,
  PaymentMethod,
  ServerTransactionRecord,
} from '../src/types/store.ts';

export interface DbDemoShipmentRow {
  merchantOrderId: string;
  orderNumber?: string;
  awbCode: string;
  courierCompanyId?: number;
  courierName: string;
  stage: DemoShipmentStage;
  pickupPostcode: string;
  destinationCity: string;
  destinationPostcode: string;
  estimatedDeliveryDate: string;
  shippingChargeEstimate?: number;
  activities: DemoTrackingActivity[];
  createdAt: string;
  updatedAt: string;
}

export interface DbOrderRow {
  merchantOrderId: string;
  orderNumber?: string;
  idempotencyKey?: string;
  razorpayOrderId?: string;
  cfOrderId?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  confirmed: boolean;
  amountPaise: number;
  currency: string;
  promoCode?: string;
  items: CartItem[];
  customer: Partial<CheckoutFormState>;
  environment?: 'test' | 'live' | 'sandbox' | 'production';
  razorpayPaymentId?: string;
  paymentGatewayMethod?: string;
  refundId?: string;
  refundStatus?: string;
  refundedPaise: number;
  createdAt: string;
  updatedAt: string;
}

export interface DbRefundRecord {
  refundId: string;
  merchantOrderId: string;
  razorpayPaymentId: string;
  amountPaise: number;
  currency: string;
  status: string;
  reason?: string;
  adminEmail: string;
  createdAt: string;
  updatedAt: string;
}

function resolveDbPath(): string {
  const override = (process.env.AKSHAT_SQLITE_PATH ?? '').trim();
  if (override) return override;
  const dataDir = path.resolve(process.cwd(), '.data');
  fs.mkdirSync(dataDir, { recursive: true });
  return path.join(dataDir, 'akshat_jyoti.sqlite');
}

export function createStoreDatabase(dbPathOverride?: string) {
  const dbPath = dbPathOverride ?? resolveDbPath();
  const db = new DatabaseSync(dbPath);
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      merchant_order_id TEXT PRIMARY KEY,
      order_number TEXT,
      idempotency_key TEXT UNIQUE,
      razorpay_order_id TEXT UNIQUE,
      cf_order_id TEXT,
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL,
      confirmed INTEGER NOT NULL DEFAULT 0,
      amount_paise INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      promo_code TEXT,
      items_json TEXT NOT NULL,
      customer_json TEXT NOT NULL,
      environment TEXT,
      razorpay_payment_id TEXT,
      payment_gateway_method TEXT,
      refund_id TEXT,
      refund_status TEXT,
      refunded_paise INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      merchant_order_id TEXT NOT NULL,
      order_number TEXT,
      razorpay_order_id TEXT NOT NULL,
      razorpay_payment_id TEXT UNIQUE,
      gateway TEXT NOT NULL DEFAULT 'razorpay',
      amount_paise INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL,
      method TEXT,
      method_detail TEXT,
      signature_verified INTEGER NOT NULL DEFAULT 0,
      captured INTEGER NOT NULL DEFAULT 0,
      error_code TEXT,
      error_description TEXT,
      refund_id TEXT,
      refund_amount_paise INTEGER NOT NULL DEFAULT 0,
      refund_status TEXT,
      environment TEXT NOT NULL DEFAULT 'test',
      customer_name TEXT,
      customer_email TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_merchant_order_id
      ON transactions (merchant_order_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_razorpay_order_id
      ON transactions (razorpay_order_id);

    CREATE TABLE IF NOT EXISTS refunds (
      refund_id TEXT PRIMARY KEY,
      merchant_order_id TEXT NOT NULL,
      razorpay_payment_id TEXT NOT NULL,
      amount_paise INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL,
      reason TEXT,
      admin_email TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS webhook_events (
      event_id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      razorpay_order_id TEXT,
      razorpay_payment_id TEXT,
      processed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      email TEXT PRIMARY KEY,
      interest TEXT NOT NULL,
      subscribed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS demo_shipments (
      merchant_order_id TEXT PRIMARY KEY,
      order_number TEXT,
      awb_code TEXT UNIQUE NOT NULL,
      courier_company_id INTEGER,
      courier_name TEXT NOT NULL,
      stage TEXT NOT NULL,
      pickup_postcode TEXT NOT NULL,
      destination_city TEXT NOT NULL,
      destination_postcode TEXT NOT NULL,
      estimated_delivery_date TEXT NOT NULL,
      shipping_charge_estimate REAL,
      activities_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  function mapOrderRow(row: Record<string, unknown> | undefined): DbOrderRow | null {
    if (!row) return null;
    let items: CartItem[] = [];
    let customer: Partial<CheckoutFormState> = {};
    try {
      items = JSON.parse(String(row.items_json ?? '[]')) as CartItem[];
    } catch {
      items = [];
    }
    try {
      customer = JSON.parse(String(row.customer_json ?? '{}')) as Partial<CheckoutFormState>;
    } catch {
      customer = {};
    }

    const rawMethod = String(row.payment_method ?? 'cod');
    const paymentMethod: PaymentMethod =
      rawMethod === 'razorpay'
        ? 'razorpay'
        : rawMethod === 'cashfree'
          ? 'cashfree'
          : 'cod';

    const rawEnv = typeof row.environment === 'string' ? row.environment : undefined;
    const environment =
      rawEnv === 'test' || rawEnv === 'live' || rawEnv === 'sandbox' || rawEnv === 'production'
        ? rawEnv
        : undefined;

    return {
      merchantOrderId: String(row.merchant_order_id),
      orderNumber: row.order_number ? String(row.order_number) : undefined,
      idempotencyKey: row.idempotency_key ? String(row.idempotency_key) : undefined,
      razorpayOrderId: row.razorpay_order_id ? String(row.razorpay_order_id) : undefined,
      cfOrderId: row.cf_order_id ? String(row.cf_order_id) : undefined,
      paymentMethod,
      paymentStatus: String(row.payment_status ?? 'CREATED'),
      confirmed: Number(row.confirmed ?? 0) === 1,
      amountPaise: Number(row.amount_paise ?? 0),
      currency: String(row.currency ?? 'INR'),
      promoCode: row.promo_code ? String(row.promo_code) : undefined,
      items,
      customer,
      environment,
      razorpayPaymentId: row.razorpay_payment_id ? String(row.razorpay_payment_id) : undefined,
      paymentGatewayMethod: row.payment_gateway_method
        ? String(row.payment_gateway_method)
        : undefined,
      refundId: row.refund_id ? String(row.refund_id) : undefined,
      refundStatus: row.refund_status ? String(row.refund_status) : undefined,
      refundedPaise: Number(row.refunded_paise ?? 0),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  function mapTransactionRow(
    row: Record<string, unknown> | undefined
  ): ServerTransactionRecord | null {
    if (!row) return null;
    const amountPaise = Number(row.amount_paise ?? 0);
    const refundAmountPaise = Number(row.refund_amount_paise ?? 0);
    const rawGw = String(row.gateway ?? 'razorpay');
    const gateway: PaymentMethod =
      rawGw === 'cashfree' ? 'cashfree' : rawGw === 'cod' ? 'cod' : 'razorpay';
    const rawEnv = String(row.environment ?? 'test');
    const environment =
      rawEnv === 'live' || rawEnv === 'sandbox' || rawEnv === 'production'
        ? rawEnv
        : 'test';

    return {
      id: String(row.id),
      merchantOrderId: String(row.merchant_order_id),
      orderNumber: row.order_number ? String(row.order_number) : undefined,
      razorpayOrderId: String(row.razorpay_order_id),
      razorpayPaymentId: row.razorpay_payment_id ? String(row.razorpay_payment_id) : undefined,
      gateway,
      amountPaise,
      amountInr: Math.round(amountPaise) / 100,
      currency: String(row.currency ?? 'INR'),
      status: String(row.status ?? 'created'),
      method: row.method ? String(row.method) : undefined,
      methodDetail: row.method_detail ? String(row.method_detail) : undefined,
      signatureVerified: Number(row.signature_verified ?? 0) === 1,
      captured: Number(row.captured ?? 0) === 1,
      errorCode: row.error_code ? String(row.error_code) : undefined,
      errorDescription: row.error_description ? String(row.error_description) : undefined,
      refundId: row.refund_id ? String(row.refund_id) : undefined,
      refundAmountPaise,
      refundedInr: Math.round(refundAmountPaise) / 100,
      refundStatus: row.refund_status ? String(row.refund_status) : undefined,
      environment,
      customerName: row.customer_name ? String(row.customer_name) : undefined,
      customerEmail: row.customer_email ? String(row.customer_email) : undefined,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  function mapDemoShipmentRow(
    row: Record<string, unknown> | undefined
  ): DbDemoShipmentRow | null {
    if (!row) return null;
    let activities: DemoTrackingActivity[] = [];
    try {
      activities = JSON.parse(String(row.activities_json ?? '[]')) as DemoTrackingActivity[];
    } catch {
      activities = [];
    }
    const rawStage = String(row.stage ?? 'MANIFESTED');
    const stage: DemoShipmentStage =
      rawStage === 'PICKED_UP' ||
      rawStage === 'IN_TRANSIT' ||
      rawStage === 'OUT_FOR_DELIVERY' ||
      rawStage === 'DELIVERED'
        ? rawStage
        : 'MANIFESTED';

    return {
      merchantOrderId: String(row.merchant_order_id),
      orderNumber: row.order_number ? String(row.order_number) : undefined,
      awbCode: String(row.awb_code),
      courierCompanyId:
        typeof row.courier_company_id === 'number' ? row.courier_company_id : undefined,
      courierName: String(row.courier_name ?? 'Shiprocket Surface (Demo)'),
      stage,
      pickupPostcode: String(row.pickup_postcode ?? '302003'),
      destinationCity: String(row.destination_city ?? 'Jaipur'),
      destinationPostcode: String(row.destination_postcode ?? '302003'),
      estimatedDeliveryDate: String(row.estimated_delivery_date ?? ''),
      shippingChargeEstimate:
        typeof row.shipping_charge_estimate === 'number'
          ? row.shipping_charge_estimate
          : undefined,
      activities,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  return {
    getOrderByMerchantId(merchantOrderId: string): DbOrderRow | null {
      const stmt = db.prepare('SELECT * FROM orders WHERE merchant_order_id = ?');
      return mapOrderRow(stmt.get(merchantOrderId) as Record<string, unknown> | undefined);
    },

    listOrders(limit = 100): DbOrderRow[] {
      const safeLimit = Math.max(1, Math.min(250, Math.floor(limit)));
      const stmt = db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT ?');
      const rows = stmt.all(safeLimit) as Record<string, unknown>[];
      return rows
        .map((row) => mapOrderRow(row))
        .filter((item): item is DbOrderRow => Boolean(item));
    },

    getOrderByRazorpayOrderId(razorpayOrderId: string): DbOrderRow | null {
      const stmt = db.prepare('SELECT * FROM orders WHERE razorpay_order_id = ?');
      return mapOrderRow(stmt.get(razorpayOrderId) as Record<string, unknown> | undefined);
    },

    getOrderByIdempotencyKey(idempotencyKey: string): DbOrderRow | null {
      const stmt = db.prepare('SELECT * FROM orders WHERE idempotency_key = ?');
      return mapOrderRow(stmt.get(idempotencyKey) as Record<string, unknown> | undefined);
    },

    upsertOrder(order: DbOrderRow): DbOrderRow {
      const stmt = db.prepare(`
        INSERT INTO orders (
          merchant_order_id, order_number, idempotency_key, razorpay_order_id, cf_order_id,
          payment_method, payment_status, confirmed, amount_paise, currency, promo_code,
          items_json, customer_json, environment, razorpay_payment_id, payment_gateway_method,
          refund_id, refund_status, refunded_paise, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(merchant_order_id) DO UPDATE SET
          order_number = COALESCE(excluded.order_number, orders.order_number),
          idempotency_key = COALESCE(excluded.idempotency_key, orders.idempotency_key),
          razorpay_order_id = COALESCE(excluded.razorpay_order_id, orders.razorpay_order_id),
          cf_order_id = COALESCE(excluded.cf_order_id, orders.cf_order_id),
          payment_method = excluded.payment_method,
          payment_status = excluded.payment_status,
          confirmed = MAX(orders.confirmed, excluded.confirmed),
          amount_paise = excluded.amount_paise,
          promo_code = COALESCE(excluded.promo_code, orders.promo_code),
          items_json = excluded.items_json,
          customer_json = excluded.customer_json,
          environment = COALESCE(excluded.environment, orders.environment),
          razorpay_payment_id = COALESCE(excluded.razorpay_payment_id, orders.razorpay_payment_id),
          payment_gateway_method = COALESCE(excluded.payment_gateway_method, orders.payment_gateway_method),
          refund_id = COALESCE(excluded.refund_id, orders.refund_id),
          refund_status = COALESCE(excluded.refund_status, orders.refund_status),
          refunded_paise = MAX(orders.refunded_paise, excluded.refunded_paise),
          updated_at = excluded.updated_at
      `);
      stmt.run(
        order.merchantOrderId,
        order.orderNumber ?? null,
        order.idempotencyKey ?? null,
        order.razorpayOrderId ?? null,
        order.cfOrderId ?? null,
        order.paymentMethod,
        order.paymentStatus,
        order.confirmed ? 1 : 0,
        order.amountPaise,
        order.currency,
        order.promoCode ?? null,
        JSON.stringify(order.items),
        JSON.stringify(order.customer),
        order.environment ?? null,
        order.razorpayPaymentId ?? null,
        order.paymentGatewayMethod ?? null,
        order.refundId ?? null,
        order.refundStatus ?? null,
        order.refundedPaise,
        order.createdAt,
        order.updatedAt
      );
      return this.getOrderByMerchantId(order.merchantOrderId)!;
    },

    getTransactionById(id: string): ServerTransactionRecord | null {
      const stmt = db.prepare('SELECT * FROM transactions WHERE id = ?');
      return mapTransactionRow(stmt.get(id) as Record<string, unknown> | undefined);
    },

    getTransactionByPaymentId(razorpayPaymentId: string): ServerTransactionRecord | null {
      const stmt = db.prepare('SELECT * FROM transactions WHERE razorpay_payment_id = ?');
      return mapTransactionRow(
        stmt.get(razorpayPaymentId) as Record<string, unknown> | undefined
      );
    },

    getLatestTransactionByMerchantOrderId(
      merchantOrderId: string
    ): ServerTransactionRecord | null {
      const stmt = db.prepare(`
        SELECT * FROM transactions
        WHERE merchant_order_id = ?
        ORDER BY captured DESC, updated_at DESC
        LIMIT 1
      `);
      return mapTransactionRow(stmt.get(merchantOrderId) as Record<string, unknown> | undefined);
    },

    upsertTransaction(tx: {
      id: string;
      merchantOrderId: string;
      orderNumber?: string;
      razorpayOrderId: string;
      razorpayPaymentId?: string;
      gateway?: PaymentMethod;
      amountPaise: number;
      currency?: string;
      status: string;
      method?: string;
      methodDetail?: string;
      signatureVerified?: boolean;
      captured?: boolean;
      errorCode?: string;
      errorDescription?: string;
      refundId?: string;
      refundAmountPaise?: number;
      refundStatus?: string;
      environment?: 'test' | 'live' | 'sandbox' | 'production';
      customerName?: string;
      customerEmail?: string;
      createdAt: string;
      updatedAt: string;
    }): ServerTransactionRecord {
      const stmt = db.prepare(`
        INSERT INTO transactions (
          id, merchant_order_id, order_number, razorpay_order_id, razorpay_payment_id,
          gateway, amount_paise, currency, status, method, method_detail,
          signature_verified, captured, error_code, error_description,
          refund_id, refund_amount_paise, refund_status, environment,
          customer_name, customer_email, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          order_number = COALESCE(excluded.order_number, transactions.order_number),
          razorpay_payment_id = COALESCE(excluded.razorpay_payment_id, transactions.razorpay_payment_id),
          status = excluded.status,
          method = COALESCE(excluded.method, transactions.method),
          method_detail = COALESCE(excluded.method_detail, transactions.method_detail),
          signature_verified = MAX(transactions.signature_verified, excluded.signature_verified),
          captured = MAX(transactions.captured, excluded.captured),
          error_code = excluded.error_code,
          error_description = excluded.error_description,
          refund_id = COALESCE(excluded.refund_id, transactions.refund_id),
          refund_amount_paise = MAX(transactions.refund_amount_paise, excluded.refund_amount_paise),
          refund_status = COALESCE(excluded.refund_status, transactions.refund_status),
          customer_name = COALESCE(excluded.customer_name, transactions.customer_name),
          customer_email = COALESCE(excluded.customer_email, transactions.customer_email),
          updated_at = excluded.updated_at
      `);
      stmt.run(
        tx.id,
        tx.merchantOrderId,
        tx.orderNumber ?? null,
        tx.razorpayOrderId,
        tx.razorpayPaymentId ?? null,
        tx.gateway ?? 'razorpay',
        tx.amountPaise,
        tx.currency ?? 'INR',
        tx.status,
        tx.method ?? null,
        tx.methodDetail ?? null,
        tx.signatureVerified ? 1 : 0,
        tx.captured ? 1 : 0,
        tx.errorCode ?? null,
        tx.errorDescription ?? null,
        tx.refundId ?? null,
        tx.refundAmountPaise ?? 0,
        tx.refundStatus ?? null,
        tx.environment ?? 'test',
        tx.customerName ?? null,
        tx.customerEmail ?? null,
        tx.createdAt,
        tx.updatedAt
      );
      if (tx.razorpayPaymentId && tx.id !== `rzp_ord_${tx.razorpayOrderId}`) {
        db.prepare('DELETE FROM transactions WHERE id = ? AND razorpay_payment_id IS NULL').run(
          `rzp_ord_${tx.razorpayOrderId}`
        );
      }
      return this.getTransactionById(tx.id)!;
    },

    listTransactions(limit = 100): ServerTransactionRecord[] {
      const safeLimit = Math.max(1, Math.min(250, Math.floor(limit)));
      const stmt = db.prepare(`
        SELECT * FROM transactions
        ORDER BY updated_at DESC
        LIMIT ?
      `);
      const rows = stmt.all(safeLimit) as Record<string, unknown>[];
      return rows
        .map((row) => mapTransactionRow(row))
        .filter((item): item is ServerTransactionRecord => Boolean(item));
    },

    recordRefund(refund: DbRefundRecord) {
      const insertRefund = db.prepare(`
        INSERT INTO refunds (
          refund_id, merchant_order_id, razorpay_payment_id, amount_paise,
          currency, status, reason, admin_email, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(refund_id) DO UPDATE SET
          status = excluded.status,
          updated_at = excluded.updated_at
      `);

      insertRefund.run(
        refund.refundId,
        refund.merchantOrderId,
        refund.razorpayPaymentId,
        refund.amountPaise,
        refund.currency,
        refund.status,
        refund.reason ?? null,
        refund.adminEmail,
        refund.createdAt,
        refund.updatedAt
      );

      const sumRow = db
        .prepare(
          "SELECT COALESCE(SUM(amount_paise), 0) AS total_refunded FROM refunds WHERE razorpay_payment_id = ? AND status != 'failed'"
        )
        .get(refund.razorpayPaymentId) as { total_refunded?: number } | undefined;
      const totalRefundedPaise = Number(sumRow?.total_refunded ?? refund.amountPaise);

      const order = this.getOrderByMerchantId(refund.merchantOrderId);
      const tx = this.getTransactionByPaymentId(refund.razorpayPaymentId);
      const orderAmountPaise = order?.amountPaise ?? tx?.amountPaise ?? refund.amountPaise;
      const isFullRefund = totalRefundedPaise >= orderAmountPaise;
      const nextPaymentStatus =
        refund.status === 'failed'
          ? 'PAID'
          : isFullRefund
            ? 'REFUNDED'
            : 'PARTIALLY_REFUNDED';

      db.prepare(`
        UPDATE orders
        SET refund_id = ?, refund_status = ?, refunded_paise = ?, payment_status = ?, updated_at = ?
        WHERE merchant_order_id = ?
      `).run(
        refund.refundId,
        refund.status,
        totalRefundedPaise,
        nextPaymentStatus,
        refund.updatedAt,
        refund.merchantOrderId
      );

      db.prepare(`
        UPDATE transactions
        SET refund_id = ?, refund_status = ?, refund_amount_paise = ?, status = ?, updated_at = ?
        WHERE razorpay_payment_id = ?
      `).run(
        refund.refundId,
        refund.status,
        totalRefundedPaise,
        nextPaymentStatus.toLowerCase(),
        refund.updatedAt,
        refund.razorpayPaymentId
      );

      return { totalRefundedPaise, isFullRefund, nextPaymentStatus };
    },

    hasProcessedWebhookEvent(eventId: string): boolean {
      const row = db
        .prepare('SELECT event_id FROM webhook_events WHERE event_id = ?')
        .get(eventId) as { event_id?: string } | undefined;
      return Boolean(row?.event_id);
    },

    recordWebhookEvent(params: {
      eventId: string;
      eventType: string;
      razorpayOrderId?: string;
      razorpayPaymentId?: string;
    }) {
      db.prepare(`
        INSERT OR IGNORE INTO webhook_events (
          event_id, event_type, razorpay_order_id, razorpay_payment_id, processed_at
        ) VALUES (?, ?, ?, ?, ?)
      `).run(
        params.eventId,
        params.eventType,
        params.razorpayOrderId ?? null,
        params.razorpayPaymentId ?? null,
        new Date().toISOString()
      );
    },

    upsertNewsletterSubscriber(
      email: string,
      interest: NewsletterInterest,
      subscribedAt: string
    ): NewsletterSubscription {
      db.prepare(`
        INSERT INTO newsletter_subscribers (email, interest, subscribed_at)
        VALUES (?, ?, ?)
        ON CONFLICT(email) DO UPDATE SET
          interest = excluded.interest,
          subscribed_at = excluded.subscribed_at
      `).run(email, interest, subscribedAt);
      return { email, interest, subscribedAt };
    },

    getDemoShipmentByMerchantOrderId(merchantOrderId: string): DbDemoShipmentRow | null {
      const stmt = db.prepare('SELECT * FROM demo_shipments WHERE merchant_order_id = ?');
      return mapDemoShipmentRow(stmt.get(merchantOrderId) as Record<string, unknown> | undefined);
    },

    getDemoShipmentByAwb(awbCode: string): DbDemoShipmentRow | null {
      const stmt = db.prepare('SELECT * FROM demo_shipments WHERE awb_code = ?');
      return mapDemoShipmentRow(stmt.get(awbCode) as Record<string, unknown> | undefined);
    },

    listDemoShipments(limit = 100): DbDemoShipmentRow[] {
      const safeLimit = Math.max(1, Math.min(250, Math.floor(limit)));
      const stmt = db.prepare('SELECT * FROM demo_shipments ORDER BY updated_at DESC LIMIT ?');
      const rows = stmt.all(safeLimit) as Record<string, unknown>[];
      return rows
        .map((row) => mapDemoShipmentRow(row))
        .filter((item): item is DbDemoShipmentRow => Boolean(item));
    },

    upsertDemoShipment(entry: DbDemoShipmentRow): DbDemoShipmentRow {
      db.prepare(`
        INSERT INTO demo_shipments (
          merchant_order_id, order_number, awb_code, courier_company_id, courier_name,
          stage, pickup_postcode, destination_city, destination_postcode,
          estimated_delivery_date, shipping_charge_estimate, activities_json,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(merchant_order_id) DO UPDATE SET
          order_number = COALESCE(excluded.order_number, demo_shipments.order_number),
          courier_company_id = excluded.courier_company_id,
          courier_name = excluded.courier_name,
          stage = excluded.stage,
          pickup_postcode = excluded.pickup_postcode,
          destination_city = excluded.destination_city,
          destination_postcode = excluded.destination_postcode,
          estimated_delivery_date = excluded.estimated_delivery_date,
          shipping_charge_estimate = excluded.shipping_charge_estimate,
          activities_json = excluded.activities_json,
          updated_at = excluded.updated_at
      `).run(
        entry.merchantOrderId,
        entry.orderNumber ?? null,
        entry.awbCode,
        entry.courierCompanyId ?? null,
        entry.courierName,
        entry.stage,
        entry.pickupPostcode,
        entry.destinationCity,
        entry.destinationPostcode,
        entry.estimatedDeliveryDate,
        entry.shippingChargeEstimate ?? null,
        JSON.stringify(entry.activities),
        entry.createdAt,
        entry.updatedAt
      );
      return this.getDemoShipmentByMerchantOrderId(entry.merchantOrderId)!;
    },

    close() {
      db.close();
    },
  };
}

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type Razorpay from 'razorpay';
import { createApp, getRazorpayConfig } from '../server.ts';

function signRazorpayPayment(orderId: string, paymentId: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

function signRazorpayWebhook(rawBody: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}

async function startTestServer(options?: {
  paymentStatus?: 'captured' | 'authorized' | 'failed';
  captureStatus?: 'captured' | 'authorized' | 'failed';
  adminMode?: 'allow' | 'deny' | 'unauth';
}) {
  const keyId = 'rzp_test_AkshatJyoti123';
  const keySecret = 'test_secret_never_expose_456';
  const webhookSecret = 'whsec_test_akshat_789';

  process.env.RAZORPAY_KEY_ID = keyId;
  process.env.RAZORPAY_KEY_SECRET = keySecret;
  process.env.RAZORPAY_WEBHOOK_SECRET = webhookSecret;
  process.env.RAZORPAY_MODE = 'test';

  let orderCounter = 0;
  let lastCreatedAmount = 0;
  let refundCalls = 0;
  const currentPaymentStatus = options?.paymentStatus ?? 'captured';
  const captureResultStatus = options?.captureStatus ?? 'captured';

  const mockClient = {
    orders: {
      create: async (params: { amount: number; currency: string; receipt?: string }) => {
        orderCounter += 1;
        lastCreatedAmount = params.amount;
        return {
          id: `order_Test${orderCounter}00001`,
          amount: params.amount,
          currency: params.currency,
          receipt: params.receipt,
          status: 'created',
        };
      },
      fetchPayments: async (orderId: string) => ({
        items: [
          {
            id: 'pay_TestFetch00001',
            order_id: orderId,
            amount: lastCreatedAmount,
            currency: 'INR',
            status: currentPaymentStatus,
            method: 'upi',
            vpa: 'patron@okicici',
          },
        ],
      }),
    },
    payments: {
      fetch: async (paymentId: string) => ({
        id: paymentId,
        order_id: `order_Test${orderCounter}00001`,
        amount: lastCreatedAmount,
        currency: 'INR',
        status: currentPaymentStatus,
        method: 'upi',
        vpa: 'patron@okicici',
        error_code: currentPaymentStatus === 'failed' ? 'BAD_REQUEST_ERROR' : null,
        error_description:
          currentPaymentStatus === 'failed' ? 'UPI transaction declined by bank.' : null,
      }),
      capture: async (paymentId: string, amount: number) => ({
        id: paymentId,
        order_id: `order_Test${orderCounter}00001`,
        amount,
        currency: 'INR',
        status: captureResultStatus,
        method: 'upi',
        vpa: 'patron@okicici',
      }),
      refund: async (paymentId: string, params: { amount: number }) => {
        refundCalls += 1;
        return {
          id: `rfnd_Test${refundCalls}00001`,
          payment_id: paymentId,
          amount: params.amount,
          currency: 'INR',
          status: 'processed',
        };
      },
    },
  } as unknown as Razorpay;

  const { app } = createApp({
    dbPath: ':memory:',
    razorpayFactory: () => ({
      cfg: {
        configured: true,
        hasKeyId: true,
        hasKeySecret: true,
        isLiveKey: false,
        isValidTestKeyId: true,
        isSwappedSecret: false,
        keyIdSource: 'RAZORPAY_KEY_ID',
        keySecretSource: 'RAZORPAY_KEY_SECRET',
        keyId,
        keySecret,
        webhookSecret,
        webhookConfigured: true,
        mode: 'test',
      },
      client: mockClient,
    }),
    adminVerifier: async (req, res) => {
      if (options?.adminMode === 'unauth') {
        res.status(401).json({ error: 'Unauthorized' });
        return null;
      }
      if (options?.adminMode === 'deny') {
        res.status(403).json({ error: 'Forbidden' });
        return null;
      }
      const authHeader = req.get('authorization') ?? '';
      if (!authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Missing token' });
        return null;
      }
      return { uid: 'admin_uid', email: 'ajayvaishnav8182@gmail.com' };
    },
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    baseUrl,
    keyId,
    keySecret,
    webhookSecret,
    getOrderCount: () => orderCounter,
    getRefundCount: () => refundCalls,
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      ),
  };
}

const VALID_CUSTOMER = {
  fullName: 'Asha Shekhawat',
  email: 'asha@example.com',
  phone: '9829012345',
  address: '21 Johari Bazaar, Near Hawa Mahal',
  city: 'Jaipur',
  state: 'Rajasthan',
  pinCode: '302003',
  paymentMethod: 'razorpay',
};

test('GET /api/payments/razorpay/config returns public keyId and never exposes secrets', async () => {
  const srv = await startTestServer();
  try {
    const res = await fetch(`${srv.baseUrl}/api/payments/razorpay/config`);
    assert.equal(res.status, 200);
    const bodyText = await res.text();
    const json = JSON.parse(bodyText) as Record<string, unknown>;
    assert.equal(json.configured, true);
    assert.equal(json.mode, 'test');
    assert.equal(json.keyId, srv.keyId);
    assert.equal(json.webhookConfigured, true);
    assert.equal(bodyText.includes(srv.keySecret), false);
    assert.equal(bodyText.includes(srv.webhookSecret), false);
  } finally {
    await srv.close();
  }
});

test('Razorpay create-order calculates authoritative price on server, enforces idempotency, verifies signature/capture, and supports admin refunds', async () => {
  const srv = await startTestServer({ paymentStatus: 'captured', adminMode: 'allow' });
  try {
    // 1. Create order: thali-7pc std costs ₹2499 -> 249900 paise (free shipping >= 999)
    // Sending tampered price/total from client must be ignored because server reads CATALOG_PRODUCTS
    const createRes1 = await fetch(`${srv.baseUrl}/api/payments/razorpay/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotencyKey: 'idem_test_order_0001',
        items: [{ productId: 'brass-puja-thali-7pc', variantId: '7-pcs', quantity: 1, unitPrice: 1 }],
        customer: VALID_CUSTOMER,
      }),
    });
    assert.equal(createRes1.status, 201);
    const created1 = (await createRes1.json()) as {
      merchantOrderId: string;
      razorpayOrderId: string;
      amountPaise: number;
      amount: number;
    };
    assert.equal(created1.amountPaise, 249900);
    assert.equal(created1.amount, 2499);
    assert.equal(srv.getOrderCount(), 1);

    // 2. Duplicate create-order with same idempotencyKey reuses existing order without calling Razorpay orders.create again
    const createRes2 = await fetch(`${srv.baseUrl}/api/payments/razorpay/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotencyKey: 'idem_test_order_0001',
        items: [{ productId: 'brass-puja-thali-7pc', variantId: '7-pcs', quantity: 1 }],
        customer: VALID_CUSTOMER,
      }),
    });
    assert.equal(createRes2.status, 200);
    const created2 = (await createRes2.json()) as {
      reused: boolean;
      razorpayOrderId: string;
    };
    assert.equal(created2.reused, true);
    assert.equal(created2.razorpayOrderId, created1.razorpayOrderId);
    assert.equal(srv.getOrderCount(), 1);

    // 3. Reject invalid HMAC signature
    const badVerify = await fetch(`${srv.baseUrl}/api/payments/razorpay/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        merchantOrderId: created1.merchantOrderId,
        razorpay_order_id: created1.razorpayOrderId,
        razorpay_payment_id: 'pay_InvalidSig0001',
        razorpay_signature: '0'.repeat(64),
      }),
    });
    assert.equal(badVerify.status, 400);

    // 4. Verify valid HMAC signature + captured payment -> confirms order
    const paymentId = 'pay_Captured0001';
    const validSig = signRazorpayPayment(created1.razorpayOrderId, paymentId, srv.keySecret);
    const verifyRes = await fetch(`${srv.baseUrl}/api/payments/razorpay/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        merchantOrderId: created1.merchantOrderId,
        razorpay_order_id: created1.razorpayOrderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: validSig,
      }),
    });
    assert.equal(verifyRes.status, 200);
    const verified = (await verifyRes.json()) as {
      confirmed: boolean;
      paymentStatus: string;
      methodDetail: string;
    };
    assert.equal(verified.confirmed, true);
    assert.equal(verified.paymentStatus, 'PAID');
    assert.equal(verified.methodDetail, 'UPI (patron@okicici)');

    // 5. Block re-initiating payment for an already confirmed/paid order (409)
    const dupPaidRes = await fetch(`${srv.baseUrl}/api/payments/razorpay/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        existingMerchantOrderId: created1.merchantOrderId,
        idempotencyKey: 'idem_test_order_0001',
        items: [{ productId: 'brass-puja-thali-7pc', variantId: '7-pcs', quantity: 1 }],
        customer: VALID_CUSTOMER,
      }),
    });
    assert.equal(dupPaidRes.status, 409);

    // 6. Admin transactions endpoint requires Bearer token & lists verified transaction
    const unauthTxRes = await fetch(`${srv.baseUrl}/api/admin/transactions`);
    assert.equal(unauthTxRes.status, 401);

    const authTxRes = await fetch(`${srv.baseUrl}/api/admin/transactions`, {
      headers: { Authorization: 'Bearer fake-valid-admin-token' },
    });
    assert.equal(authTxRes.status, 200);
    const txFeed = (await authTxRes.json()) as {
      transactions: Array<{
        razorpayPaymentId?: string;
        status: string;
        signatureVerified: boolean;
        captured: boolean;
        amountInr: number;
      }>;
    };
    const capturedTx = txFeed.transactions.find((t) => t.razorpayPaymentId === paymentId);
    const failedSigTx = txFeed.transactions.find(
      (t) => t.razorpayPaymentId === 'pay_InvalidSig0001'
    );
    assert.ok(capturedTx);
    assert.equal(capturedTx.captured, true);
    assert.equal(capturedTx.signatureVerified, true);
    assert.equal(capturedTx.amountInr, 2499);
    assert.ok(failedSigTx);
    assert.equal(failedSigTx.status, 'signature_failed');
    assert.equal(failedSigTx.signatureVerified, false);

    // 7. Partial refund (₹499) then remaining refund (₹2000), then block over-refund
    const unauthRefund = await fetch(`${srv.baseUrl}/api/payments/razorpay/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ merchantOrderId: created1.merchantOrderId, amountInr: 499 }),
    });
    assert.equal(unauthRefund.status, 401);

    const partialRefundRes = await fetch(`${srv.baseUrl}/api/payments/razorpay/refund`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer fake-valid-admin-token',
      },
      body: JSON.stringify({
        merchantOrderId: created1.merchantOrderId,
        amountInr: 499,
        reason: 'Partial goodwill refund',
      }),
    });
    assert.equal(partialRefundRes.status, 200);
    const partialJson = (await partialRefundRes.json()) as {
      paymentStatus: string;
      totalRefundedInr: number;
    };
    assert.equal(partialJson.paymentStatus, 'PARTIALLY_REFUNDED');
    assert.equal(partialJson.totalRefundedInr, 499);

    const overRefundRes = await fetch(`${srv.baseUrl}/api/payments/razorpay/refund`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer fake-valid-admin-token',
      },
      body: JSON.stringify({
        merchantOrderId: created1.merchantOrderId,
        amountInr: 2500,
      }),
    });
    assert.equal(overRefundRes.status, 400);

    const finalRefundRes = await fetch(`${srv.baseUrl}/api/payments/razorpay/refund`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer fake-valid-admin-token',
      },
      body: JSON.stringify({
        merchantOrderId: created1.merchantOrderId,
        amountInr: 2000,
      }),
    });
    assert.equal(finalRefundRes.status, 200);
    const finalJson = (await finalRefundRes.json()) as { paymentStatus: string };
    assert.equal(finalJson.paymentStatus, 'REFUNDED');
    assert.equal(srv.getRefundCount(), 2);
  } finally {
    await srv.close();
  }
});

test('Pending payment (authorized not yet captured) returns 202 and does not confirm order until webhook captures it', async () => {
  const srv = await startTestServer({
    paymentStatus: 'authorized',
    captureStatus: 'authorized',
  });
  try {
    const createRes = await fetch(`${srv.baseUrl}/api/payments/razorpay/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotencyKey: 'idem_pending_0001',
        items: [{ productId: 'brass-puja-thali-7pc', variantId: '7-pcs', quantity: 1 }],
        customer: VALID_CUSTOMER,
      }),
    });
    const created = (await createRes.json()) as {
      merchantOrderId: string;
      razorpayOrderId: string;
      amountPaise: number;
    };

    const paymentId = 'pay_Pending0001';
    const sig = signRazorpayPayment(created.razorpayOrderId, paymentId, srv.keySecret);
    const verifyRes = await fetch(`${srv.baseUrl}/api/payments/razorpay/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        merchantOrderId: created.merchantOrderId,
        razorpay_order_id: created.razorpayOrderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: sig,
      }),
    });
    assert.equal(verifyRes.status, 202);
    const pendingBody = (await verifyRes.json()) as {
      confirmed: boolean;
      pending: boolean;
      paymentStatus: string;
    };
    assert.equal(pendingBody.confirmed, false);
    assert.equal(pendingBody.pending, true);
    assert.equal(pendingBody.paymentStatus, 'PENDING');

    // Reject webhook with invalid signature
    const webhookBody = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: paymentId,
            order_id: created.razorpayOrderId,
            amount: created.amountPaise,
            currency: 'INR',
            status: 'captured',
            method: 'netbanking',
            bank: 'HDFC',
          },
        },
      },
    });
    const badWhRes = await fetch(`${srv.baseUrl}/api/payments/razorpay/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': 'invalid_sig',
        'x-razorpay-event-id': 'evt_test_001',
      },
      body: webhookBody,
    });
    assert.equal(badWhRes.status, 401);

    // Valid webhook confirms the order and deduplicates subsequent deliveries
    const validWhSig = signRazorpayWebhook(webhookBody, srv.webhookSecret);
    const goodWhRes = await fetch(`${srv.baseUrl}/api/payments/razorpay/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': validWhSig,
        'x-razorpay-event-id': 'evt_test_001',
      },
      body: webhookBody,
    });
    assert.equal(goodWhRes.status, 200);

    const dupWhRes = await fetch(`${srv.baseUrl}/api/payments/razorpay/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': validWhSig,
        'x-razorpay-event-id': 'evt_test_001',
      },
      body: webhookBody,
    });
    assert.equal(dupWhRes.status, 200);
    const dupWhJson = (await dupWhRes.json()) as { duplicate?: boolean };
    assert.equal(dupWhJson.duplicate, true);

    const statusRes = await fetch(
      `${srv.baseUrl}/api/payments/razorpay/status/${encodeURIComponent(created.merchantOrderId)}`
    );
    const statusJson = (await statusRes.json()) as {
      confirmed: boolean;
      paymentStatus: string;
      methodDetail: string;
    };
    assert.equal(statusJson.confirmed, true);
    assert.equal(statusJson.paymentStatus, 'PAID');
    assert.equal(statusJson.methodDetail, 'NetBanking (HDFC)');
  } finally {
    await srv.close();
  }
});

test('Payment failure records FAILED state cleanly and rejects non-admin refund requests with 403', async () => {
  const srv = await startTestServer({ paymentStatus: 'failed', adminMode: 'deny' });
  try {
    const createRes = await fetch(`${srv.baseUrl}/api/payments/razorpay/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotencyKey: 'idem_failed_0001',
        items: [{ productId: 'brass-puja-thali-7pc', variantId: '7-pcs', quantity: 1 }],
        customer: VALID_CUSTOMER,
      }),
    });
    const created = (await createRes.json()) as {
      merchantOrderId: string;
      razorpayOrderId: string;
    };

    const failRes = await fetch(`${srv.baseUrl}/api/payments/razorpay/payment-failed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        merchantOrderId: created.merchantOrderId,
        razorpay_order_id: created.razorpayOrderId,
        razorpay_payment_id: 'pay_Failed0001',
        error_code: 'BAD_REQUEST_ERROR',
        error_description: 'Insufficient funds',
      }),
    });
    assert.equal(failRes.status, 200);
    const failJson = (await failRes.json()) as { paymentStatus: string };
    assert.equal(failJson.paymentStatus, 'FAILED');

    const nonAdminRefund = await fetch(`${srv.baseUrl}/api/payments/razorpay/refund`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer non-admin-user-token',
      },
      body: JSON.stringify({
        merchantOrderId: created.merchantOrderId,
        amountInr: 100,
      }),
    });
    assert.equal(nonAdminRefund.status, 403);
  } finally {
    await srv.close();
  }
});

test('getRazorpayConfig reads exact RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET and enforces Test Mode only', async () => {
  const prev = {
    RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
    RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,
  };

  try {
    process.env.RAZORPAY_KEY_ID = '"rzp_test_ExactEnvKey123"';
    process.env.RAZORPAY_KEY_SECRET = 'exact_env_secret_456';

    const cfg = getRazorpayConfig();
    assert.equal(cfg.configured, true);
    assert.equal(cfg.mode, 'test');
    assert.equal(cfg.keyId, 'rzp_test_ExactEnvKey123');
    assert.equal(cfg.keyIdSource, 'RAZORPAY_KEY_ID');
    assert.equal(cfg.keySecretSource, 'RAZORPAY_KEY_SECRET');

    // Live keys must be rejected because Test Mode only is enforced
    process.env.RAZORPAY_KEY_ID = 'rzp_live_BlockedLiveKey123';
    const liveCfg = getRazorpayConfig();
    assert.equal(liveCfg.configured, false);
    assert.equal(liveCfg.isLiveKey, true);
    assert.equal(liveCfg.mode, 'test');

    // Missing RAZORPAY_KEY_SECRET returns clear 503 error without exposing secrets
    delete process.env.RAZORPAY_KEY_SECRET;
    process.env.RAZORPAY_KEY_ID = 'rzp_test_OnlyKeyId123';
    const { app } = createApp({ dbPath: ':memory:' });
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;

    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/payments/razorpay/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: 'idem_missing_secret_01',
          items: [{ productId: 'brass-puja-thali-7pc', variantId: '7-pcs', quantity: 1 }],
          customer: VALID_CUSTOMER,
        }),
      });
      assert.equal(res.status, 503);
      const body = (await res.json()) as { error: string };
      assert.match(body.error, /RAZORPAY_KEY_SECRET/);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  } finally {
    if (prev.RAZORPAY_KEY_ID === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = prev.RAZORPAY_KEY_ID;
    if (prev.RAZORPAY_KEY_SECRET === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = prev.RAZORPAY_KEY_SECRET;
  }
});

test('POST /api/payments/razorpay/create-order calls POST https://api.razorpay.com/v1/orders with Basic Auth, converts ₹3999 to 399900 integer paise, sets INR, and surfaces 401 mismatch cleanly', async () => {
  const prev = {
    RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
    RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,
  };

  try {
    const testKeyId = 'rzp_test_Akshat3999Key';
    const testKeySecret = 'secret_test_pair_987654';
    process.env.RAZORPAY_KEY_ID = testKeyId;
    process.env.RAZORPAY_KEY_SECRET = testKeySecret;

    let capturedUrl = '';
    let capturedMethod = '';
    let capturedAuthHeader = '';
    let capturedPayload: { amount?: number; currency?: string; receipt?: string } = {};
    let force401 = false;

    const fakeFetch: typeof fetch = async (input, init) => {
      capturedUrl = typeof input === 'string' ? input : input.toString();
      capturedMethod = init?.method ?? 'GET';
      const headers = new Headers(init?.headers);
      capturedAuthHeader = headers.get('Authorization') ?? '';
      capturedPayload = JSON.parse(String(init?.body ?? '{}')) as typeof capturedPayload;

      if (force401) {
        return new Response(
          JSON.stringify({
            error: {
              code: 'BAD_REQUEST_ERROR',
              description: 'Authentication failed',
            },
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          id: 'order_LiveRest399900',
          entity: 'order',
          amount: capturedPayload.amount,
          currency: capturedPayload.currency,
          receipt: capturedPayload.receipt,
          status: 'created',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const { app } = createApp({
      dbPath: ':memory:',
      razorpayFetch: fakeFetch,
    });
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;

    try {
      // Brass Krishna Idol (8 Inch) = ₹3999 -> 399900 integer paise, currency INR
      const res = await fetch(`http://127.0.0.1:${port}/api/payments/razorpay/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: 'idem_krishna_3999_test',
          items: [{ productId: 'brass-krishna-idol-8in', variantId: '8-inch', quantity: 1 }],
          customer: VALID_CUSTOMER,
        }),
      });

      assert.equal(res.status, 201);
      const body = (await res.json()) as {
        razorpayOrderId: string;
        amountPaise: number;
        amount: number;
        currency: string;
      };
      assert.equal(capturedUrl, 'https://api.razorpay.com/v1/orders');
      assert.equal(capturedMethod, 'POST');
      assert.equal(
        capturedAuthHeader,
        `Basic ${Buffer.from(`${testKeyId}:${testKeySecret}`).toString('base64')}`
      );
      assert.equal(capturedPayload.amount, 399900);
      assert.equal(Number.isInteger(capturedPayload.amount), true);
      assert.equal(capturedPayload.currency, 'INR');
      assert.equal(body.razorpayOrderId, 'order_LiveRest399900');
      assert.equal(body.amountPaise, 399900);
      assert.equal(body.amount, 3999);
      assert.equal(body.currency, 'INR');

      // Upstream 401 returns HTTP 401 + sanitized description without leaking secret
      force401 = true;
      const fail401Res = await fetch(`http://127.0.0.1:${port}/api/payments/razorpay/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: 'idem_krishna_3999_401',
          items: [{ productId: 'brass-krishna-idol-8in', variantId: '8-inch', quantity: 1 }],
          customer: VALID_CUSTOMER,
        }),
      });
      assert.equal(fail401Res.status, 401);
      const failText = await fail401Res.text();
      assert.equal(failText.includes(testKeySecret), false);
      const failJson = JSON.parse(failText) as {
        statusCode: number;
        code: string;
        error: string;
      };
      assert.equal(failJson.statusCode, 401);
      assert.equal(failJson.code, 'BAD_REQUEST_ERROR');
      assert.match(failJson.error, /HTTP 401/);
      assert.match(failJson.error, /Authentication failed/);

      // Swapped credentials (Key ID accidentally placed into RAZORPAY_KEY_SECRET)
      process.env.RAZORPAY_KEY_SECRET = 'rzp_test_SwappedIntoSecret';
      const swappedRes = await fetch(`http://127.0.0.1:${port}/api/payments/razorpay/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: 'idem_swapped_secret_01',
          items: [{ productId: 'brass-krishna-idol-8in', variantId: '8-inch', quantity: 1 }],
          customer: VALID_CUSTOMER,
        }),
      });
      assert.equal(swappedRes.status, 400);
      const swappedJson = (await swappedRes.json()) as { code: string; error: string };
      assert.equal(swappedJson.code, 'SWAPPED_CREDENTIALS');
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
  } finally {
    if (prev.RAZORPAY_KEY_ID === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = prev.RAZORPAY_KEY_ID;
    if (prev.RAZORPAY_KEY_SECRET === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = prev.RAZORPAY_KEY_SECRET;
  }
});

test('GET /api/health returns JSON readiness status and unmatched /api/* routes return JSON 404 (never HTML)', async () => {
  const { app } = createApp({ dbPath: ':memory:' });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  try {
    const healthRes = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.match(healthRes.headers.get('content-type') ?? '', /application\/json/i);
    const healthJson = (await healthRes.json()) as {
      ok: boolean;
      backendReady: boolean;
      status: string;
      razorpayMode: string;
      razorpayDiagnostic: string;
    };
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.backendReady, true);
    assert.equal(healthJson.status, 'ok');
    assert.equal(healthJson.razorpayMode, 'test');
    assert.equal(typeof healthJson.razorpayDiagnostic, 'string');

    const missingApiRes = await fetch(`http://127.0.0.1:${port}/api/nonexistent-route`);
    assert.equal(missingApiRes.status, 404);
    assert.match(missingApiRes.headers.get('content-type') ?? '', /application\/json/i);
    const missingJson = (await missingApiRes.json()) as { error: string };
    assert.match(missingJson.error, /API endpoint not found/);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});

test('POST /api/orders and GET /api/orders/:id/status return itemized products and shipping destination for Product Track System', async () => {
  const { app } = createApp({ dbPath: ':memory:' });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  try {
    const merchantOrderId = 'AJ_TRACK_TEST_001';
    const orderNumber = 'AJ-8891';

    const createRes = await fetch(`http://127.0.0.1:${port}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        merchantOrderId,
        orderNumber,
        items: [
          { productId: 'a2-bilona-cow-ghee-jar', variantId: '500ml-jar', quantity: 1 },
          { productId: 'sampoorna-pooja-samagri-kit', variantId: 'daily-kit', quantity: 2 },
        ],
        paymentMethod: 'cod',
        customer: {
          ...VALID_CUSTOMER,
          paymentMethod: 'cod',
        },
      }),
    });
    assert.equal(createRes.status, 201);

    const statusRes = await fetch(
      `http://127.0.0.1:${port}/api/orders/${encodeURIComponent(merchantOrderId)}/status`
    );
    assert.equal(statusRes.status, 200);
    const statusJson = (await statusRes.json()) as {
      tracking: {
        merchantOrderId: string;
        orderNumber?: string;
        items?: Array<{ productId: string; name: string; quantity: number; unitPrice: number }>;
        shippingDestination?: { fullName?: string; city?: string; pinCode?: string };
      };
    };

    assert.equal(statusJson.tracking.merchantOrderId, merchantOrderId);
    assert.equal(statusJson.tracking.orderNumber, orderNumber);
    assert.equal(statusJson.tracking.items?.length, 2);
    assert.equal(statusJson.tracking.items?.[0].productId, 'a2-bilona-cow-ghee-jar');
    assert.equal(statusJson.tracking.items?.[1].quantity, 2);
    assert.equal(statusJson.tracking.shippingDestination?.city, 'Jaipur');
    assert.equal(statusJson.tracking.shippingDestination?.pinCode, '302003');
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});


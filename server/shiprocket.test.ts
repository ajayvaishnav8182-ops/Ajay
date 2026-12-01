import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../server.ts';
import { createShiprocketClient } from './shiprocket.ts';

async function startTestServer(options: Parameters<typeof createApp>[0] = {}) {
  const { app, storeDb } = createApp({ dbPath: ':memory:', ...options });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Failed to bind test server port');
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;
  return {
    baseUrl,
    storeDb,
    close: async () => {
      storeDb.close();
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    },
  };
}

function makeFakeJwt(expOffsetSeconds = 240 * 3600): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString(
    'base64url'
  );
  const payload = Buffer.from(
    JSON.stringify({
      sub: 12345,
      exp: Math.floor(Date.now() / 1000) + expOffsetSeconds,
    })
  ).toString('base64url');
  return `${header}.${payload}.fakesig`;
}

test('Shiprocket client caches JWT token, auto-refreshes on 401, and normalizes Prepaid + COD serviceability', async () => {
  const prevEmail = process.env.SHIPROCKET_EMAIL;
  const prevPass = process.env.SHIPROCKET_PASSWORD;
  process.env.SHIPROCKET_EMAIL = 'api-user@akshatjyoti.in';
  process.env.SHIPROCKET_PASSWORD = 'super-secret-password-never-leak';

  let loginCalls = 0;
  let forceExpiredOnce = true;

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith('/auth/login')) {
      loginCalls += 1;
      const token = makeFakeJwt(240 * 3600);
      return new Response(JSON.stringify({ token }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.includes('/courier/serviceability/')) {
      const authHeader =
        init?.headers && !Array.isArray(init.headers)
          ? (init.headers as Record<string, string>).Authorization
          : '';
      if (forceExpiredOnce) {
        forceExpiredOnce = false;
        return new Response(JSON.stringify({ message: 'Token has expired' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      assert.ok(authHeader.startsWith('Bearer '));
      const parsedUrl = new URL(url);
      const isCod = parsedUrl.searchParams.get('cod') === '1';

      const payload = isCod
        ? {
            status: 200,
            data: {
              recommended_courier_company_id: 42,
              available_courier_companies: [
                {
                  courier_company_id: 42,
                  courier_name: 'Delhivery Surface',
                  rate: 94,
                  freight_charge: 64,
                  cod_charges: 30,
                  estimated_delivery_days: '4 - 5',
                  etd: 'Dec 05, 2026',
                  etd_hours: 108,
                  is_surface: true,
                  rating: 4.5,
                  cod: 1,
                },
              ],
            },
          }
        : {
            status: 200,
            data: {
              recommended_courier_company_id: 42,
              available_courier_companies: [
                {
                  courier_company_id: 42,
                  courier_name: 'Delhivery Surface',
                  rate: 64,
                  freight_charge: 64,
                  cod_charges: 0,
                  estimated_delivery_days: '4 - 5',
                  etd: 'Dec 05, 2026',
                  etd_hours: 108,
                  is_surface: true,
                  rating: 4.5,
                  cod: 1,
                },
                {
                  courier_company_id: 58,
                  courier_name: 'Bluedart Air',
                  rate: 112,
                  freight_charge: 112,
                  cod_charges: 0,
                  estimated_delivery_days: '2 - 3',
                  etd: 'Dec 03, 2026',
                  etd_hours: 60,
                  is_surface: false,
                  rating: 4.8,
                  cod: 0,
                },
              ],
            },
          };

      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    throw new Error(`Unexpected live shipment/wallet URL called in demo mode: ${url}`);
  };

  const server = await startTestServer({
    shiprocketFactory: () => createShiprocketClient(mockFetch),
    adminVerifier: async (req, res) => {
      if (req.get('authorization') === 'Bearer valid-admin') {
        return { uid: 'admin-1', email: 'ajayvaishnav8182@gmail.com' };
      }
      res.status(403).json({ error: 'Forbidden' });
      return null;
    },
  });

  try {
    const svcRes = await fetch(
      `${server.baseUrl}/api/shipping/shiprocket/serviceability?deliveryPostcode=110001&weightKg=0.8`
    );
    assert.equal(svcRes.status, 200);
    const svcBody = (await svcRes.json()) as {
      ok: boolean;
      demoMode: boolean;
      serviceable: boolean;
      prepaidAvailable: boolean;
      codAvailable: boolean;
      fastestCourier: { courierName: string; etd: string; rate: number };
      cheapestCourier: { courierName: string; rate: number };
      couriers: Array<{ courierName: string; rate: number }>;
    };
    assert.equal(svcBody.ok, true);
    assert.equal(svcBody.demoMode, true);
    assert.equal(svcBody.serviceable, true);
    assert.equal(svcBody.prepaidAvailable, true);
    assert.equal(svcBody.codAvailable, true);
    assert.equal(svcBody.couriers.length, 2);
    assert.equal(svcBody.fastestCourier.courierName, 'Bluedart Air');
    assert.equal(svcBody.cheapestCourier.courierName, 'Delhivery Surface');
    // Second check should reuse cached token without hitting /auth/login again
    const loginCountAfterFirst = loginCalls;
    assert.ok(loginCountAfterFirst >= 2); // initial + 401 refresh

    const svcRes2 = await fetch(
      `${server.baseUrl}/api/shipping/shiprocket/serviceability?deliveryPostcode=400001&weightKg=0.5`
    );
    assert.equal(svcRes2.status, 200);
    assert.equal(loginCalls, loginCountAfterFirst);

    // Invalid PIN returns 400
    const badPinRes = await fetch(
      `${server.baseUrl}/api/shipping/shiprocket/serviceability?deliveryPostcode=00012`
    );
    assert.equal(badPinRes.status, 400);

    // Place a COD order, check default demo tracking, and test Admin Shipping controls
    const orderRes = await fetch(`${server.baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        merchantOrderId: 'AJ_DEMO_ORDER_101',
        orderNumber: 'AJ-5101',
        items: [{ productId: 'brass-puja-thali-7pc', variantId: '7-pcs', quantity: 1 }],
        paymentMethod: 'cod',
        customer: {
          fullName: 'Meera Rathore',
          email: 'meera@example.com',
          phone: '9829012345',
          address: '14 Civil Lines',
          city: 'New Delhi',
          state: 'Delhi',
          pinCode: '110001',
        },
      }),
    });
    assert.equal(orderRes.status, 201);

    const demoTrackRes = await fetch(
      `${server.baseUrl}/api/shipping/shiprocket/demo-tracking/AJ_DEMO_ORDER_101`
    );
    assert.equal(demoTrackRes.status, 200);
    const demoTrackBody = (await demoTrackRes.json()) as {
      ok: boolean;
      tracking: {
        isDemoData: boolean;
        demoLabel: string;
        awbCode: string;
        activities: Array<{ status: string }>;
      };
    };
    assert.equal(demoTrackBody.ok, true);
    assert.equal(demoTrackBody.tracking.isDemoData, true);
    assert.match(demoTrackBody.tracking.demoLabel, /DEMO TRACKING DATA/i);
    assert.match(demoTrackBody.tracking.awbCode, /^DEMO-SR-/);

    // Unauthorized admin shipping overview fails with 403
    const unauthOverview = await fetch(`${server.baseUrl}/api/admin/shipping/overview`);
    assert.equal(unauthOverview.status, 403);

    // Authorized admin can test auth & simulate shipment progress
    const authTestRes = await fetch(`${server.baseUrl}/api/admin/shipping/test-auth`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(authTestRes.status, 200);
    const authTestText = await authTestRes.text();
    assert.equal(authTestText.includes('super-secret-password-never-leak'), false);
    assert.equal(authTestText.includes('api-user@akshatjyoti.in'), false);

    const simRes = await fetch(`${server.baseUrl}/api/admin/shipping/demo-shipment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-admin',
      },
      body: JSON.stringify({
        merchantOrderId: 'AJ_DEMO_ORDER_101',
        courierName: 'Bluedart Air',
        stage: 'IN_TRANSIT',
      }),
    });
    assert.equal(simRes.status, 200);
    const simBody = (await simRes.json()) as {
      ok: boolean;
      demoMode: boolean;
      noWalletDeduction: boolean;
      tracking: {
        isDemoData: boolean;
        stage: string;
        courierName: string;
        activities: Array<{ status: string }>;
      };
    };
    assert.equal(simBody.ok, true);
    assert.equal(simBody.demoMode, true);
    assert.equal(simBody.noWalletDeduction, true);
    assert.equal(simBody.tracking.isDemoData, true);
    assert.equal(simBody.tracking.stage, 'IN_TRANSIT');
    assert.equal(simBody.tracking.courierName, 'Bluedart Air');
    assert.equal(simBody.tracking.activities.length, 3);
  } finally {
    await server.close();
    if (prevEmail === undefined) delete process.env.SHIPROCKET_EMAIL;
    else process.env.SHIPROCKET_EMAIL = prevEmail;
    if (prevPass === undefined) delete process.env.SHIPROCKET_PASSWORD;
    else process.env.SHIPROCKET_PASSWORD = prevPass;
  }
});

test('Shiprocket API surfaces actual upstream auth errors without exposing credentials', async () => {
  const prevEmail = process.env.SHIPROCKET_EMAIL;
  const prevPass = process.env.SHIPROCKET_PASSWORD;
  process.env.SHIPROCKET_EMAIL = 'wrong-user@akshatjyoti.in';
  process.env.SHIPROCKET_PASSWORD = 'wrong-secret-password-999';

  const failingFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        message: 'Invalid email or password.',
        status_code: 403,
      }),
      { status: 403, headers: { 'Content-Type': 'application/json' } }
    );

  const server = await startTestServer({
    shiprocketFactory: () => createShiprocketClient(failingFetch),
  });

  try {
    const res = await fetch(
      `${server.baseUrl}/api/shipping/shiprocket/serviceability?deliveryPostcode=110001`
    );
    assert.equal(res.status, 403);
    const text = await res.text();
    const parsed = JSON.parse(text) as { ok: boolean; error: string };
    assert.equal(parsed.ok, false);
    assert.equal(parsed.error, 'Invalid email or password.');
    assert.equal(text.includes('wrong-secret-password-999'), false);
    assert.equal(text.includes('wrong-user@akshatjyoti.in'), false);
  } finally {
    await server.close();
    if (prevEmail === undefined) delete process.env.SHIPROCKET_EMAIL;
    else process.env.SHIPROCKET_EMAIL = prevEmail;
    if (prevPass === undefined) delete process.env.SHIPROCKET_PASSWORD;
    else process.env.SHIPROCKET_PASSWORD = prevPass;
  }
});

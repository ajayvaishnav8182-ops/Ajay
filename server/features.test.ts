import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server.ts';
import { askJyotiAssistant } from './jyotiAi.ts';

async function withServer(fn: (baseUrl: string) => Promise<void>) {
  const { app } = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('askJyotiAssistant grounds catalog products, strips tag markers, and rejects missing key cleanly', async () => {
  let capturedPrompt = '';
  const result = await askJyotiAssistant({
    message: 'Recommend a solid brass thali and pure A2 cow ghee for Griha Pravesh',
    history: [{ role: 'user', text: 'Namaste' }],
    customClient: {
      models: {
        generateContent: async (args: unknown) => {
          const a = args as { config?: { systemInstruction?: string } };
          capturedPrompt = a.config?.systemInstruction ?? '';
          return {
            text: 'For Shubh Griha Pravesh, start with Brass Puja Thali Set (7 Pcs) [brass-puja-thali-7pc] and A2 Desi Bilona Cow Ghee Jar [a2-bilona-cow-ghee-jar] using code KIT12.',
          };
        },
      },
    },
  });

  assert.ok(capturedPrompt.includes('brass-puja-thali-7pc'));
  assert.ok(capturedPrompt.includes('Vikram Samvat'));
  assert.equal(result.model, 'gemini-4-hydrogen');
  assert.ok(!result.reply.includes('[brass-puja-thali-7pc]'));
  assert.ok(result.suggestedProductIds.includes('brass-puja-thali-7pc'));
  assert.ok(result.suggestedProductIds.includes('a2-bilona-cow-ghee-jar'));

  const originalKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = '';
  try {
    await assert.rejects(
      () => askJyotiAssistant({ message: 'Suggest a brass diya' }),
      /GEMINI_API_KEY is not configured/
    );
  } finally {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  }
});

test('API routes /api/authenticity/presets, /verify/:code, /api/seo/status, and /api/ai/jyoti respond with valid JSON', async () => {
  await withServer(async (baseUrl) => {
    const presetsRes = await fetch(`${baseUrl}/api/authenticity/presets`);
    assert.equal(presetsRes.status, 200);
    const presetsJson = (await presetsRes.json()) as {
      ok: boolean;
      records: Array<{ serialCode: string; productId: string }>;
    };
    assert.equal(presetsJson.ok, true);
    assert.ok(presetsJson.records.length >= 5);

    const verifyRes = await fetch(`${baseUrl}/api/authenticity/verify/AJ-AUTH-NATH-002`);
    assert.equal(verifyRes.status, 200);
    const verifyJson = (await verifyRes.json()) as {
      ok: boolean;
      certificate: { verified: boolean; productId: string; serialCode: string };
    };
    assert.equal(verifyJson.ok, true);
    assert.equal(verifyJson.certificate.verified, true);
    assert.equal(verifyJson.certificate.productId, 'brass-krishna-idol-8in');

    const badVerifyRes = await fetch(`${baseUrl}/api/authenticity/verify/UNKNOWN-SERIAL-999`);
    assert.equal(badVerifyRes.status, 404);

    const seoRes = await fetch(`${baseUrl}/api/seo/status`);
    assert.equal(seoRes.status, 200);
    const seoJson = (await seoRes.json()) as {
      ok: boolean;
      robotsTxtPresent: boolean;
      sitemapXmlPresent: boolean;
      sitemapUrlCount: number;
      jsonLdPresent: boolean;
      openGraphPresent: boolean;
    };
    assert.equal(seoJson.ok, true);
    assert.equal(seoJson.robotsTxtPresent, true);
    assert.equal(seoJson.sitemapXmlPresent, true);
    assert.ok(seoJson.sitemapUrlCount >= 4);
    assert.equal(seoJson.jsonLdPresent, true);
    assert.equal(seoJson.openGraphPresent, true);

    const emptyAiRes = await fetch(`${baseUrl}/api/ai/jyoti`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    });
    assert.equal(emptyAiRes.status, 400);
  });
});

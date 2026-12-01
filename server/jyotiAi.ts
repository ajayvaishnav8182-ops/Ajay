import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { CATALOG_PRODUCTS } from '../src/data/catalog.ts';
import { calculatePanchangForDate, HINDU_FESTIVALS } from '../src/data/devotional.ts';

export interface JyotiHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface JyotiAiResponse {
  reply: string;
  suggestedProductIds: string[];
  model: string;
}

const JYOTI_MODEL = 'gemini-4-hydrogen';

function buildCatalogGroundingText(): string {
  return CATALOG_PRODUCTS.map(
    (p) =>
      `- [${p.id}] ${p.name} | ₹${p.price} | Category: ${p.category} | Origin: ${p.origin} | Materials: ${p.materials}`
  ).join('\n');
}

function extractSuggestedProductIds(replyText: string, queryText: string): string[] {
  const combinedLower = `${replyText} ${queryText}`.toLowerCase();
  const matched: string[] = [];

  for (const product of CATALOG_PRODUCTS) {
    if (
      replyText.includes(product.id) ||
      combinedLower.includes(product.name.toLowerCase()) ||
      (product.id === 'a2-bilona-cow-ghee-jar' && combinedLower.includes('ghee')) ||
      (product.id === 'sampoorna-pooja-samagri-kit' && combinedLower.includes('samagri')) ||
      (product.id === 'brass-puja-thali-7pc' && combinedLower.includes('thali')) ||
      (product.id === 'brass-krishna-idol-8in' && combinedLower.includes('krishna')) ||
      (product.id === 'makrana-marble-ganesh-laxmi-murti' &&
        (combinedLower.includes('ganesh') || combinedLower.includes('laxmi'))) ||
      (product.id === 'panchmukhi-hanuman-brass-idol' && combinedLower.includes('hanuman')) ||
      (product.id === 'shiva-parivar-nandi-brass-set' && combinedLower.includes('shiv')) ||
      (product.id === 'carved-jali-lantern' && combinedLower.includes('lantern')) ||
      (product.id === 'rajasthani-meenakari-box' && combinedLower.includes('meenakari'))
    ) {
      if (!matched.includes(product.id)) {
        matched.push(product.id);
      }
    }
    if (matched.length >= 3) break;
  }

  return matched;
}

export function getGeminiKeyStatus(): { configured: boolean } {
  const key = (process.env.GEMINI_API_KEY ?? '').trim();
  const isPlaceholder = !key || key === 'MY_GEMINI_API_KEY';
  return { configured: !isPlaceholder };
}

export async function askJyotiAssistant(params: {
  message: string;
  history?: JyotiHistoryTurn[];
  customClient?: {
    models: {
      generateContent: (args: unknown) => Promise<{ text?: string }>;
    };
  };
}): Promise<JyotiAiResponse> {
  const userMessage = params.message.trim().slice(0, 800);
  if (!userMessage) {
    throw new Error('Please enter a question for Jyoti AI.');
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const panchang = calculatePanchangForDate(todayIso);
  const upcomingFestivals = HINDU_FESTIVALS.slice(0, 5)
    .map((f) => `${f.name} (${f.dateIso}, ${f.tithiLabel})`)
    .join('; ');

  const systemInstruction = `You are Jyoti, the warm, respectful Rajasthani Heritage & Devotional Concierge for Akshat Jyoti (21 Johari Bazaar, Jaipur).
Speak calmly in clear, concise, helpful English (with warm Hindi/Sanskrit terms like Shubh, Samagri, Sankalp, Tilak, Abhijit Muhurat where natural).
Keep answers practical and structured (3–6 short sentences or concise bullet points).
Today's Panchang (${panchang.dateIso}): Vikram Samvat ${panchang.vikramSamvatYear}, ${panchang.hinduMonth} ${panchang.paksha} ${panchang.tithiName}, Nakshatra ${panchang.nakshatra}, ${panchang.vara}, Abhijit Muhurat ${panchang.abhijitMuhurat}, Rahu Kaal ${panchang.rahuKaal}.
Upcoming Festivals: ${upcomingFestivals}.
Active Promos: AKSHAT10 (10% off), POOJA10 (10% Monthly Ritual Box), KIT12 (12% Custom Pooja Kit), JYOTI10 (10% Referral), PUNYA100 (₹100 off >= ₹799), FESTIVE500 (₹500 off >= ₹2,999). Free shipping above ₹999.
ONLY recommend real products from the verified Akshat Jyoti Catalog below—include exact product names and prices when helpful, and include their exact [product-id] tag subtly or refer clearly by name:
${buildCatalogGroundingText()}
Never invent prices, order tracking records, or discounts not listed above.`;

  const priorTurns = (params.history ?? [])
    .slice(-6)
    .filter((t) => t.text && t.text.trim().length > 0)
    .map((t) => ({
      role: t.role === 'assistant' ? ('model' as const) : ('user' as const),
      parts: [{ text: t.text.trim().slice(0, 800) }],
    }));

  const contents = [
    ...priorTurns,
    {
      role: 'user' as const,
      parts: [{ text: userMessage }],
    },
  ];

  let client = params.customClient;
  if (!client) {
    const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      const err = new Error(
        'GEMINI_API_KEY is not configured in server secrets yet.'
      ) as Error & { statusCode?: number };
      err.statusCode = 503;
      throw err;
    }
    client = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    }) as unknown as NonNullable<typeof params.customClient>;
  }

  const response = await client.models.generateContent({
    model: JYOTI_MODEL,
    contents,
    config: {
      systemInstruction,
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.LOW,
      },
    },
  });

  const rawText = typeof response?.text === 'string' ? response.text.trim() : '';
  if (!rawText) {
    throw new Error('Jyoti AI returned an empty response. Please try again.');
  }

  const cleanReply = rawText.replace(/\s*\[([a-z0-9-]+)\]/gi, '').trim();
  const suggestedProductIds = extractSuggestedProductIds(rawText, userMessage);

  return {
    reply: cleanReply || rawText,
    suggestedProductIds,
    model: JYOTI_MODEL,
  };
}

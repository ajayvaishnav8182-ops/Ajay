import { Calendar, Check, Flame, Minus, Plus, Repeat, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CATALOG_PRODUCTS } from '../data/catalog';
import type {
  PoojaFrequency,
  PoojaPreferredDay,
  PoojaSubscription,
  PoojaSubscriptionItemSpec,
  Product,
  ProductVariant,
} from '../types/store';
import { formatINR, getVariantPrice } from '../utils/commerce';

interface PoojaSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmSubscription: (params: {
    subscription: PoojaSubscription;
    cartAdditions: Array<{ product: Product; variant: ProductVariant; quantity: number }>;
  }) => void;
}

interface PresetBoxConfig {
  id: string;
  name: string;
  subtitle: string;
  items: PoojaSubscriptionItemSpec[];
}

const PRESET_BOXES: PresetBoxConfig[] = [
  {
    id: 'daily-aarti',
    name: 'Daily Aarti Refill Box',
    subtitle: 'Bikaner A2 Bilona Ghee, 100 Cow-Ghee Battis & Vedic Hawan Dhoop',
    items: [
      { productId: 'a2-bilona-cow-ghee-jar', variantId: '500ml-jar', quantity: 1 },
      { productId: 'gir-cow-ghee-diya-battis-pack', variantId: '100-battis', quantity: 1 },
      { productId: 'hawan-dhoop-bhimseni-kapoor-kit', variantId: '3in1-pack', quantity: 1 },
    ],
  },
  {
    id: 'sampoorna-mandir',
    name: 'Sampoorna Temple Refill Box',
    subtitle: 'Complete monthly mandir replenishment with Samagri Kit & Chandan Tilak',
    items: [
      { productId: 'a2-bilona-cow-ghee-jar', variantId: '500ml-jar', quantity: 1 },
      { productId: 'sampoorna-pooja-samagri-kit', variantId: 'daily-kit', quantity: 1 },
      { productId: 'hawan-dhoop-bhimseni-kapoor-kit', variantId: '3in1-pack', quantity: 1 },
      { productId: 'pushkar-chandan-ashtagandha-tilak', variantId: '100g-katori', quantity: 1 },
    ],
  },
  {
    id: 'purnima-ekadashi',
    name: 'Purnima & Ekadashi Special Box',
    subtitle: '1L Bilona Ghee Mandir Pack, Bhimseni Kapoor Aarti & Copper Gangajal Lota',
    items: [
      { productId: 'a2-bilona-cow-ghee-jar', variantId: '1ltr-jar', quantity: 1 },
      { productId: 'gir-cow-ghee-diya-battis-pack', variantId: '100-battis', quantity: 1 },
      { productId: 'bhimseni-camphor-panchamrit-set', variantId: '250g-set', quantity: 1 },
      { productId: 'gangajal-kumbh-roli-akshat-box', variantId: 'single-set', quantity: 1 },
    ],
  },
];

const REFILLABLE_ESSENTIAL_IDS = [
  'a2-bilona-cow-ghee-jar',
  'sampoorna-pooja-samagri-kit',
  'gir-cow-ghee-diya-battis-pack',
  'hawan-dhoop-bhimseni-kapoor-kit',
  'pushkar-chandan-ashtagandha-tilak',
  'bhimseni-camphor-panchamrit-set',
];

export function PoojaSubscriptionModal({
  isOpen,
  onClose,
  onConfirmSubscription,
}: PoojaSubscriptionModalProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>('daily-aarti');
  const [selectedQuantities, setSelectedQuantities] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const item of PRESET_BOXES[0].items) {
      initial[`${item.productId}::${item.variantId}`] = item.quantity;
    }
    return initial;
  });
  const [frequency, setFrequency] = useState<PoojaFrequency>('monthly');
  const [preferredDay, setPreferredDay] = useState<PoojaPreferredDay>('1st');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const refillOptions = useMemo(() => {
    return REFILLABLE_ESSENTIAL_IDS.map((id) => {
      const product = CATALOG_PRODUCTS.find((p) => p.id === id);
      if (!product) return null;
      const defaultVariant = product.variants[0];
      return {
        product,
        variant: defaultVariant,
        unitPrice: getVariantPrice(product, defaultVariant),
      };
    }).filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
  }, []);

  const resolvedSelection = useMemo(() => {
    const chosen: Array<{
      product: Product;
      variant: ProductVariant;
      unitPrice: number;
      quantity: number;
    }> = [];

    for (const [key, qty] of Object.entries(selectedQuantities)) {
      if (qty <= 0) continue;
      const [productId, variantId] = key.split('::');
      const product = CATALOG_PRODUCTS.find((p) => p.id === productId);
      if (!product) continue;
      const variant = product.variants.find((v) => v.id === variantId) ?? product.variants[0];
      if (!variant) continue;
      chosen.push({
        product,
        variant,
        unitPrice: getVariantPrice(product, variant),
        quantity: qty,
      });
    }
    return chosen;
  }, [selectedQuantities]);

  if (!isOpen) return null;

  const retailSubtotal = resolvedSelection.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const subscriberDiscount = Math.round(retailSubtotal * 0.1);
  const netEstimatedTotal = Math.max(0, retailSubtotal - subscriberDiscount);
  const totalUnits = resolvedSelection.reduce((sum, item) => sum + item.quantity, 0);

  const applyPreset = (preset: PresetBoxConfig) => {
    setSelectedPresetId(preset.id);
    const next: Record<string, number> = {};
    for (const item of preset.items) {
      next[`${item.productId}::${item.variantId}`] = item.quantity;
    }
    setSelectedQuantities(next);
  };

  const adjustQuantity = (productId: string, variantId: string, delta: number) => {
    setSelectedPresetId('custom');
    const key = `${productId}::${variantId}`;
    setSelectedQuantities((prev) => {
      const current = prev[key] ?? 0;
      const next = Math.max(0, Math.min(3, current + delta));
      const updated = { ...prev, [key]: next };
      if (next === 0) delete updated[key];
      return updated;
    });
  };

  const handleConfirm = () => {
    if (resolvedSelection.length === 0) return;
    const presetObj = PRESET_BOXES.find((p) => p.id === selectedPresetId);
    const planName = presetObj ? presetObj.name : 'Custom Monthly Pooja Box';
    const itemsSpec: PoojaSubscriptionItemSpec[] = resolvedSelection.map((entry) => ({
      productId: entry.product.id,
      variantId: entry.variant.id,
      quantity: entry.quantity,
    }));
    const itemSummary = resolvedSelection
      .map((entry) => `${entry.product.name} (${entry.variant.label}) x${entry.quantity}`)
      .join(', ')
      .slice(0, 600);
    const nowIso = new Date().toISOString();
    const subscription: PoojaSubscription = {
      subscriptionId: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      planName,
      frequency,
      preferredDay,
      status: 'ACTIVE',
      itemSummary,
      itemsSpec,
      estimatedTotal: Math.max(1, netEstimatedTotal),
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    onConfirmSubscription({
      subscription,
      cartAdditions: resolvedSelection.map((entry) => ({
        product: entry.product,
        variant: entry.variant,
        quantity: entry.quantity,
      })),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pooja-sub-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border-2 border-[#D4A64A]/65 bg-[#FBF5E9] p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Monthly Pooja Subscription builder"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#A67926]">
          <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Monthly Mandir Refill · 10% Code POOJA10</span>
        </p>
        <h2
          id="pooja-sub-heading"
          className="mt-1 font-display text-3xl font-bold text-[#5C141B]"
        >
          Build Your Monthly Pooja Subscription
        </h2>
        <p className="mt-1.5 text-sm text-[#6B4D40]">
          Never run out of Bikaner A2 Bilona cow ghee, sattvik battis, samagri, or Bhimseni
          kapoor. Pause, adjust schedule, or cancel anytime inside your Account.
        </p>

        {/* Preset Refill Curations */}
        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5C141B]">
            1. Choose a Curated Temple Box
          </h3>
          <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {PRESET_BOXES.map((preset) => {
              const active = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#6D1B23] bg-[#6D1B23] text-[#FFF7E8]'
                      : 'border-[#DFC9A6] bg-[#FCF8F0] text-[#2D1610] hover:border-[#6D1B23]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-display text-base font-bold leading-snug">
                        {preset.name}
                      </span>
                      {active ? (
                        <Check className="h-4 w-4 shrink-0 text-[#F2D58B]" aria-hidden="true" />
                      ) : null}
                    </div>
                    <p
                      className={`mt-1 text-xs leading-relaxed ${
                        active ? 'text-[#F2DFC0]' : 'text-[#6B4D40]'
                      }`}
                    >
                      {preset.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Customize Individual Essentials */}
        <div className="mt-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#5C141B]">
              2. Customize Your Refill Essentials ({totalUnits} items selected)
            </h3>
          </div>
          <ul className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {refillOptions.map(({ product, variant, unitPrice }) => {
              const activeEntry = resolvedSelection.find((e) => e.product.id === product.id);
              const activeVariantId = activeEntry?.variant.id ?? variant.id;
              const activePrice = activeEntry?.unitPrice ?? unitPrice;
              const qty = selectedQuantities[`${product.id}::${activeVariantId}`] ?? 0;

              return (
                <li
                  key={product.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                    qty > 0
                      ? 'border-[#6D1B23]/70 bg-[#FFF7E8]'
                      : 'border-[#DFC9A6] bg-[#FCF8F0]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {brokenImages[product.id] ? (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-[#DFC9A6] bg-[#F1E2CA] text-[#6D1B23]">
                        <Flame className="h-4 w-4" aria-hidden="true" />
                      </div>
                    ) : (
                      <img
                        src={product.image}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [product.id]: true }))
                        }
                        className="h-12 w-12 shrink-0 rounded-md border border-[#DFC9A6] object-cover bg-[#F1E2CA]"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#2D1610]">{product.name}</p>
                      <p className="text-[11px] text-[#6B4D40]">
                        {(activeEntry?.variant ?? variant).label} ·{' '}
                        <span className="font-semibold text-[#6D1B23] tabular-nums">
                          {formatINR(activePrice)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex shrink-0 items-center rounded-md border border-[#C9AD82] bg-white">
                    <button
                      type="button"
                      onClick={() => adjustQuantity(product.id, activeVariantId, -1)}
                      aria-label={`Decrease ${product.name} in monthly box`}
                      className="flex h-9 w-8 items-center justify-center text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
                    >
                      <Minus className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <span className="w-6 text-center text-xs font-bold tabular-nums text-[#2D1610]">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => adjustQuantity(product.id, activeVariantId, 1)}
                      aria-label={`Increase ${product.name} in monthly box`}
                      className="flex h-9 w-8 items-center justify-center text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Cadence & Auspicious Dispatch Day */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#5C141B]">
              <Repeat className="h-3.5 w-3.5 text-[#A67926]" aria-hidden="true" />
              <span>Delivery Cadence</span>
            </p>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'monthly', label: 'Monthly' },
                  { id: 'biweekly', label: '15 Days' },
                  { id: 'bimonthly', label: '2 Months' },
                ] as { id: PoojaFrequency; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFrequency(opt.id)}
                  className={`min-h-[40px] rounded-md border px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    frequency === opt.id
                      ? 'border-[#6D1B23] bg-[#6D1B23] text-[#FFF7E8]'
                      : 'border-[#C9AD82] bg-white text-[#5C141B] hover:bg-[#F3E2C3]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#5C141B]">
              <Calendar className="h-3.5 w-3.5 text-[#A67926]" aria-hidden="true" />
              <span>Preferred Dispatch Tithi</span>
            </p>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {(
                [
                  { id: '1st', label: '1st of Month' },
                  { id: 'purnima', label: 'Purnima' },
                  { id: '15th', label: '15th of Month' },
                ] as { id: PoojaPreferredDay; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPreferredDay(opt.id)}
                  className={`min-h-[40px] rounded-md border px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    preferredDay === opt.id
                      ? 'border-[#6D1B23] bg-[#6D1B23] text-[#FFF7E8]'
                      : 'border-[#C9AD82] bg-white text-[#5C141B] hover:bg-[#F3E2C3]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Summary & CTA */}
        <div className="mt-6 flex flex-col justify-between gap-4 rounded-xl border border-[#D4A64A] bg-[#FCF2DC] p-4 sm:flex-row sm:items-center">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5C141B]">
              <Sparkles className="h-3.5 w-3.5 text-[#A67926]" aria-hidden="true" />
              <span>Subscriber Price with 10% Blessing (Code POOJA10)</span>
            </p>
            <div className="mt-1 flex items-baseline gap-2.5 tabular-nums">
              <span className="font-display text-2xl font-bold text-[#6D1B23]">
                {formatINR(netEstimatedTotal)}
              </span>
              {subscriberDiscount > 0 ? (
                <span className="text-xs font-medium text-[#6B4D40]">
                  <span className="line-through">{formatINR(retailSubtotal)}</span> · Save{' '}
                  {formatINR(subscriberDiscount)} per delivery
                </span>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            disabled={resolvedSelection.length === 0}
            onClick={handleConfirm}
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-md bg-[#6D1B23] px-5 py-3 text-sm font-semibold text-[#FFF7E8] transition-colors hover:bg-[#541218] disabled:opacity-55 whitespace-nowrap cursor-pointer"
          >
            <Repeat className="h-4 w-4" aria-hidden="true" />
            <span>Start Plan &amp; Add to Cart</span>
          </button>
        </div>
      </div>
    </div>
  );
}

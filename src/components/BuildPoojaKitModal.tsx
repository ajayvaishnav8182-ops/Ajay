import { Check, Minus, Plus, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CATALOG_PRODUCTS } from '../data/catalog';
import type { Product, ProductVariant } from '../types/store';
import { formatINR } from '../utils/commerce';

interface BuildPoojaKitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCustomKitToCart: (params: {
    items: Array<{ product: Product; variant: ProductVariant; quantity: number }>;
    occasionLabel: string;
  }) => void;
}

interface OccasionPreset {
  id: string;
  label: string;
  subtitle: string;
  defaultIds: string[];
}

const OCCASION_PRESETS: OccasionPreset[] = [
  {
    id: 'nitya',
    label: 'Nitya Sandhya Pooja',
    subtitle: 'Daily morning & evening temple essentials',
    defaultIds: [
      'a2-bilona-cow-ghee-jar',
      'gir-cow-ghee-diya-battis-pack',
      'hawan-dhoop-bhimseni-kapoor-kit',
      'pushkar-chandan-ashtagandha-tilak',
    ],
  },
  {
    id: 'satyanarayan',
    label: 'Satyanarayan Katha & Purnima',
    subtitle: 'Complete brass thali, kalash & sacred panchamrit',
    defaultIds: [
      'brass-puja-thali-7pc',
      'sampoorna-pooja-samagri-kit',
      'copper-kalash-tulsi-rudraksha-set',
      'a2-bilona-cow-ghee-jar',
    ],
  },
  {
    id: 'griha-pravesh',
    label: 'Griha Pravesh & Vastu',
    subtitle: 'Bless a new home with Ganesh-Laxmi, chowki & hawan',
    defaultIds: [
      'makrana-marble-ganesh-laxmi-murti',
      'jodhpur-sheesham-mandir-chowki',
      'sampoorna-pooja-samagri-kit',
      'gangajal-kumbh-roli-akshat-box',
    ],
  },
  {
    id: 'mahalaxmi',
    label: 'Diwali / Navratri Mahalaxmi',
    subtitle: 'Akhand jyoti, shankh, bell & festive lighting',
    defaultIds: [
      'akhand-jyoti-brass-diya',
      'brass-shankh-garud-stand',
      'panchdhatu-garud-ghanti-bell',
      'gir-cow-ghee-diya-battis-pack',
    ],
  },
];

const KIT_CANDIDATE_IDS = [
  'a2-bilona-cow-ghee-jar',
  'gir-cow-ghee-diya-battis-pack',
  'sampoorna-pooja-samagri-kit',
  'hawan-dhoop-bhimseni-kapoor-kit',
  'pushkar-chandan-ashtagandha-tilak',
  'bhimseni-camphor-panchamrit-set',
  'brass-puja-thali-7pc',
  'akhand-jyoti-brass-diya',
  'copper-kalash-tulsi-rudraksha-set',
  'gangajal-kumbh-roli-akshat-box',
  'panchdhatu-garud-ghanti-bell',
  'brass-shankh-garud-stand',
  'makrana-marble-ganesh-laxmi-murti',
  'brass-krishna-idol-8in',
  'jodhpur-sheesham-mandir-chowki',
  'jaipuri-bandhani-pooja-chunri',
];

export function BuildPoojaKitModal({
  isOpen,
  onClose,
  onAddCustomKitToCart,
}: BuildPoojaKitModalProps) {
  const [occasionId, setOccasionId] = useState<string>('nitya');
  const [selectedQuantities, setSelectedQuantities] = useState<Record<string, number>>(() => ({
    'a2-bilona-cow-ghee-jar': 1,
    'gir-cow-ghee-diya-battis-pack': 1,
    'hawan-dhoop-bhimseni-kapoor-kit': 1,
    'pushkar-chandan-ashtagandha-tilak': 1,
  }));

  const candidateProducts = useMemo(
    () =>
      KIT_CANDIDATE_IDS.map((id) => CATALOG_PRODUCTS.find((p) => p.id === id)).filter(
        (p): p is Product => Boolean(p)
      ),
    []
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const handleSelectOccasion = (preset: OccasionPreset) => {
    setOccasionId(preset.id);
    const next: Record<string, number> = {};
    for (const id of preset.defaultIds) {
      next[id] = 1;
    }
    setSelectedQuantities(next);
  };

  const toggleProduct = (productId: string) => {
    setSelectedQuantities((prev) => {
      const next = { ...prev };
      if (next[productId]) {
        delete next[productId];
      } else {
        next[productId] = 1;
      }
      return next;
    });
  };

  const adjustQty = (productId: string, delta: number) => {
    setSelectedQuantities((prev) => {
      const current = prev[productId] ?? 0;
      const updated = Math.max(0, Math.min(5, current + delta));
      const next = { ...prev };
      if (updated === 0) delete next[productId];
      else next[productId] = updated;
      return next;
    });
  };

  const selectedList = useMemo(() => {
    return candidateProducts
      .filter((p) => (selectedQuantities[p.id] ?? 0) > 0)
      .map((product) => ({
        product,
        variant: product.variants[0],
        quantity: selectedQuantities[product.id] ?? 1,
      }))
      .filter((item): item is { product: Product; variant: ProductVariant; quantity: number } =>
        Boolean(item.variant)
      );
  }, [candidateProducts, selectedQuantities]);

  const subtotal = selectedList.reduce(
    (sum, entry) => sum + entry.product.price * entry.quantity,
    0
  );
  const totalCount = selectedList.reduce((sum, entry) => sum + entry.quantity, 0);
  const kitDiscount = totalCount >= 3 ? Math.round(subtotal * 0.12) : 0;
  const finalTotal = Math.max(0, subtotal - kitDiscount);

  if (!isOpen) return null;

  const activeOccasion =
    OCCASION_PRESETS.find((o) => o.id === occasionId) ?? OCCASION_PRESETS[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="build-kit-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border-2 border-[#D4A64A]/70 bg-[#FBF5E9] p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Build Your Own Pooja Kit"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#A67926]">
          <Sparkles className="h-3.5 w-3.5 text-[#6D1B23]" aria-hidden="true" />
          <span>Custom Mandir Curation · Save 12% with KIT12</span>
        </p>
        <h2
          id="build-kit-title"
          className="mt-1 font-display text-3xl font-bold text-[#5C141B]"
        >
          Build Your Own Pooja Kit
        </h2>
        <p className="mt-1 text-xs text-[#6B4D40]">
          Select an auspicious occasion template or hand-pick samagri, ghee, brassware &amp; idols
          (3+ items automatically unlock 12% KIT12 bundle savings).
        </p>

        {/* Step 1: Occasion Presets */}
        <div className="mt-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#5C141B]">
            1. Choose Occasion Template
          </p>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {OCCASION_PRESETS.map((preset) => {
              const selected = preset.id === occasionId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectOccasion(preset)}
                  className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#6D1B23] bg-[#6D1B23] text-[#FFF7E8]'
                      : 'border-[#C9AD82] bg-[#FCF8F0] text-[#2D1610] hover:border-[#6D1B23]'
                  }`}
                >
                  <p className="text-xs font-bold">{preset.label}</p>
                  <p
                    className={`mt-0.5 text-[11px] leading-snug ${
                      selected ? 'text-[#F2D58B]' : 'text-[#6B4D40]'
                    }`}
                  >
                    {preset.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Customize Kit Items */}
        <div className="mt-6">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5C141B]">
              2. Customize Your Kit Items ({totalCount} selected)
            </p>
            <span className="text-xs font-medium text-[#6B4D40]">
              {totalCount >= 3
                ? '12% KIT12 Discount Unlocked'
                : `Select ${Math.max(1, 3 - totalCount)} more item(s) for 12% off`}
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {candidateProducts.map((product) => {
              const qty = selectedQuantities[product.id] ?? 0;
              const isSelected = qty > 0;
              return (
                <div
                  key={product.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                    isSelected
                      ? 'border-[#6D1B23] bg-[#FFF8EB]'
                      : 'border-[#DFC9A6] bg-[#FCF8F0]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleProduct(product.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                        isSelected
                          ? 'border-[#6D1B23] bg-[#6D1B23] text-white'
                          : 'border-[#C9AD82] bg-white'
                      }`}
                    >
                      {isSelected ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                    </span>
                    <img
                      src={product.image}
                      alt={product.name}
                      className="h-11 w-12 shrink-0 rounded border border-[#DFC9A6] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#2D1610]">{product.name}</p>
                      <p className="text-[11px] text-[#6B4D40]">
                        {product.origin} ·{' '}
                        <strong className="text-[#6D1B23] tabular-nums">
                          {formatINR(product.price)}
                        </strong>
                      </p>
                    </div>
                  </button>

                  {isSelected ? (
                    <div className="inline-flex shrink-0 items-center rounded border border-[#C9AD82] bg-white">
                      <button
                        type="button"
                        onClick={() => adjustQty(product.id, -1)}
                        aria-label={`Remove one ${product.name}`}
                        className="flex h-7 w-7 items-center justify-center text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
                      >
                        <Minus className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <span className="w-6 text-center text-xs font-bold tabular-nums">{qty}</span>
                      <button
                        type="button"
                        onClick={() => adjustQty(product.id, 1)}
                        aria-label={`Add one ${product.name}`}
                        className="flex h-7 w-7 items-center justify-center text-[#5C141B] hover:bg-[#F3E2C3] cursor-pointer"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        {/* Step 3: Summary Bar */}
        <div className="mt-6 flex flex-col justify-between gap-4 rounded-xl border border-[#D4A64A] bg-gradient-to-r from-[#FCF5E6] to-[#F3E2C3] p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold text-[#5C141B]">
              {activeOccasion.label} · {totalCount} Items
            </p>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-2 tabular-nums">
              <span className="text-xl font-bold text-[#6D1B23]">{formatINR(finalTotal)}</span>
              {kitDiscount > 0 ? (
                <span className="text-xs font-semibold text-[#1E5E2A]">
                  (You save {formatINR(kitDiscount)} with KIT12)
                </span>
              ) : null}
              <span className="text-[11px] text-[#6B4D40]">
                {finalTotal >= 999 ? '· Free Shipping Unlocked' : '· Standard Shipping applies under ₹999'}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={selectedList.length === 0}
            onClick={() =>
              onAddCustomKitToCart({
                items: selectedList,
                occasionLabel: activeOccasion.label,
              })
            }
            className="min-h-[44px] shrink-0 rounded-md bg-[#6D1B23] px-5 py-2.5 text-xs font-semibold text-[#FFF7E8] transition-colors hover:bg-[#541218] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            Add Custom Kit to Cart · {formatINR(finalTotal)}
          </button>
        </div>
      </div>
    </div>
  );
}
